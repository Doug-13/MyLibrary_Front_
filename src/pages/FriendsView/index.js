// screens/FriendsView/index.js
import React, { useEffect, useState, useContext, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Keyboard,
  TouchableWithoutFeedback,
  FlatList,
  StatusBar,
  useWindowDimensions,
} from 'react-native';
import { Card } from 'react-native-paper';
import { AuthContext } from '../../../context/AuthContext.js';
import { ThemeContext } from '../../../context/ThemeContext.js';
import { useNavigation } from '@react-navigation/native';
import { TabView, TabBar } from 'react-native-tab-view';
import LottieView from 'lottie-react-native';
import { API_BASE_URL } from '../../config/api.js';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import FollowButton from '../../components/FolowButton.js';

// ✅ Para levantar o FAB acima do Bottom Tab
import { useBottomTabBarHeight } from '@react-navigation/bottom-tabs';

// ✅ AdMob
import { BannerAd, BannerAdSize, TestIds } from 'react-native-google-mobile-ads';

const RADIUS = 12;
const ELEV = 2;

// Hook “seguro” (não quebra se a tela não estiver dentro de BottomTabs)
function useMaybeTabBarHeight() {
  try {
    return useBottomTabBarHeight();
  } catch {
    return 0;
  }
}

// ✅ “Item” de anúncio (para inserir no meio da FlatList)
const AdItem = React.memo(function AdItem({ styles }) {
  return (
    <View style={styles.adItemWrap}>
      <BannerAd
        unitId={__DEV__ ? TestIds.BANNER : 'ca-app-pub-2953229202202425/6587143312'}
        size={BannerAdSize.LARGE_BANNER}
        requestOptions={{ requestNonPersonalizedAdsOnly: true }}
        onAdLoaded={() => console.log('[AdMob] FriendsView mid loaded')}
        onAdFailedToLoad={(e) => console.log('[AdMob] FriendsView mid failed:', e)}
      />
    </View>
  );
});

// ✅ Rodapé fixo (opcional)
const AdFooter = React.memo(function AdFooter({ styles }) {
  return (
    <View style={styles.adFooter}>
      <BannerAd
        unitId={__DEV__ ? TestIds.BANNER : 'ca-app-pub-2953229202202425/6587143312'}
        size={BannerAdSize.BANNER}
        requestOptions={{ requestNonPersonalizedAdsOnly: true }}
        onAdLoaded={() => console.log('[AdMob] FriendsView footer loaded')}
        onAdFailedToLoad={(e) => console.log('[AdMob] FriendsView footer failed:', e)}
      />
    </View>
  );
});

const FriendsView = () => {
  const [friends, setFriends] = useState([]);
  const [followers, setFollowers] = useState([]);
  const [following, setFollowing] = useState([]);

  const [filteredFriends, setFilteredFriends] = useState([]);
  const [filteredFollowers, setFilteredFollowers] = useState([]);
  const [filteredFollowing, setFilteredFollowing] = useState([]);

  const [searchText, setSearchText] = useState('');
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(false);

  const [followingMap, setFollowingMap] = useState({});

  const { userMongoId, timeStamp } = useContext(AuthContext);
  const { theme, navTheme } = useContext(ThemeContext);
  const barStyle = navTheme.dark ? 'light-content' : 'dark-content';
  const navigation = useNavigation();

  const insets = useSafeAreaInsets();
  const tabBarHeight = useMaybeTabBarHeight();
  const { width } = useWindowDimensions();

  const isSmall = width < 360;
  const isTablet = width >= 768;

  const AVATAR = isSmall ? 44 : isTablet ? 56 : 50;
  const FAB_SIZE = isSmall ? 52 : isTablet ? 64 : 56;

  // ✅ anúncios
  const [showAdMid, setShowAdMid] = useState(true);        // anúncio no meio
  const [showAdFooter, setShowAdFooter] = useState(false); // rodapé fixo

  // ✅ Se existe BottomTab, use a altura dele. Se não, use o safe-area bottom.
  const baseBottom = tabBarHeight > 0 ? tabBarHeight : insets.bottom;
  const fabBottom = baseBottom + 16;

  // ✅ altura do rodapé do AdMob (aprox). BANNER costuma ~50px (+ padding)
  const adFooterHeight = showAdFooter ? 60 : 0;

  const styles = useMemo(
    () => createStyles(theme, { isSmall, isTablet, AVATAR, FAB_SIZE }),
    [theme, isSmall, isTablet, AVATAR, FAB_SIZE]
  );

  // Rotas base
  const baseRoutes = useMemo(
    () => [
      { key: 'friends', title: 'Amigos' },
      { key: 'followers', title: 'Seguidores' },
      { key: 'following', title: 'Seguindo' },
    ],
    []
  );

  // Rotas dinâmicas
  const [routes, setRoutes] = useState(baseRoutes);

  const handleAddFriend = () => navigation.navigate('SearchFriends');

  const removeDuplicatesById = useCallback((arr, keyPath) => {
    const seen = new Set();
    return (arr ?? []).filter((item) => {
      const id = keyPath.split('.').reduce((obj, key) => obj?.[key], item);
      if (!id || seen.has(id)) return false;
      seen.add(id);
      return true;
    });
  }, []);

  const totals = useMemo(() => {
    const uniq = (arr) => removeDuplicatesById(arr ?? [], 'user._id');
    const len = (arr) => Number(uniq(arr).length || 0);
    return {
      friends: len(friends),
      followers: len(followers),
      following: len(following),
    };
  }, [friends, followers, following, removeDuplicatesById]);

  useEffect(() => {
    setRoutes([
      { key: 'friends', title: `Amigos (${totals.friends})` },
      { key: 'followers', title: `Seguidores (${totals.followers})` },
      { key: 'following', title: `Seguindo (${totals.following})` },
    ]);
  }, [totals.friends, totals.followers, totals.following]);

  const fetchData = useCallback(async () => {
    if (!userMongoId) return;
    setLoading(true);
    try {
      const resp = await fetch(`${API_BASE_URL}/connections/${userMongoId}/followers-with-status`);
      const data = await resp.json();

      const followersData = (data ?? []).filter((it) => it?.user?.isFollowedByMe);
      const followingData = (data ?? []).filter((it) => it?.user?.isFollowing);
      const friendsData = (data ?? []).filter((it) => it?.user?.isFollowedByMe && it?.user?.isFollowing);

      setFollowers(followersData);
      setFollowing(followingData);
      setFriends(friendsData);

      const map = {};
      (data ?? []).forEach((it) => {
        const u = it?.user;
        if (u?._id) map[u._id] = !!u.isFollowing;
      });
      setFollowingMap(map);
    } catch (error) {
      console.error('Erro ao buscar conexões:', error?.message || error);
    } finally {
      setLoading(false);
    }
  }, [userMongoId]);

  useEffect(() => {
    fetchData();
  }, [fetchData, timeStamp]);

  useEffect(() => {
    const q = searchText.trim().toLowerCase();
    const norm = (s) => (s || '').toLowerCase();

    setFilteredFollowers((followers ?? []).filter((f) => norm(f?.user?.nome_completo).includes(q)));
    setFilteredFollowing((following ?? []).filter((f) => norm(f?.user?.nome_completo).includes(q)));
    setFilteredFriends((friends ?? []).filter((f) => norm(f?.user?.nome_completo).includes(q)));
  }, [searchText, followers, following, friends]);

  const renderUserCard = useCallback(
    ({ item }) => {
      const u = item?.user;
      if (!u) return null;

      const canOpen = u.visibilidade_biblioteca !== 'private';

      const onPress = () => {
        if (!canOpen) {
          alert('Esta biblioteca é privada, não é possível acessar seus livros.');
          return;
        }
        navigation.navigate('FriendsProfile', { friendId: u._id });
      };

      const visibilityStyle =
        u.visibilidade_biblioteca === 'public'
          ? styles.publicLibrary
          : u.visibilidade_biblioteca === 'private'
          ? styles.privateLibrary
          : styles.friendsLibrary;

      return (
        <TouchableOpacity onPress={onPress} activeOpacity={0.9}>
          <Card style={styles.friendCard}>
            <View style={styles.friendInfo}>
              <View style={styles.avatarWrap}>
                <Image
                  source={u.foto_perfil ? { uri: u.foto_perfil } : require('../../../assets/logo_Preto.png')}
                  style={styles.friendImage}
                />
              </View>

              <View style={styles.friendDetails}>
                <Text style={styles.friendName} numberOfLines={1}>
                  {u.nome_completo || 'Usuário'}
                </Text>
                {!!u.email && (
                  <Text style={styles.friendEmail} numberOfLines={1}>
                    {u.email}
                  </Text>
                )}
                <Text style={[styles.friendVisibility, visibilityStyle]} numberOfLines={1}>
                  {u.visibilidade_biblioteca === 'public'
                    ? 'Aberto ao Público'
                    : u.visibilidade_biblioteca === 'private'
                    ? 'Esta biblioteca é privada.'
                    : 'Visível para amigos'}
                </Text>
              </View>

              <FollowButton
                targetUserId={u._id}
                value={!!followingMap[u._id]}
                onChange={(isFollowing) => setFollowingMap((prev) => ({ ...prev, [u._id]: isFollowing }))}
                onAfterChange={fetchData}
                size={isSmall ? 'sm' : 'md'}
              />
            </View>
          </Card>
        </TouchableOpacity>
      );
    },
    [navigation, styles, followingMap, fetchData, isSmall]
  );

  // ✅ lista com anúncio inserido
  const withMidAd = useCallback(
    (arr, typeKey) => {
      if (!showAdMid) return arr;
      if (!Array.isArray(arr) || arr.length < 4) return arr;

      const ad = { __type: 'ad', _id: `ad-${typeKey}-mid-1` };

      // evita duplicar (se já tiver)
      if (arr.some((x) => x?.__type === 'ad')) return arr;

      const copy = [...arr];
      copy.splice(4, 0, ad); // após o 4º item
      return copy;
    },
    [showAdMid]
  );

  const renderList = useCallback(
    (data, type) => {
      let uniqueData = removeDuplicatesById(data, 'user._id');

      if (loading && uniqueData.length === 0) {
        return (
          <View style={styles.emptyWrap}>
            <LottieView
              source={require('../../../assets/animation2.json')}
              autoPlay
              loop
              style={{ width: 140, height: 140 }}
            />
            <Text style={styles.emptyText}>Carregando...</Text>
          </View>
        );
      }

      if (uniqueData.length === 0) {
        return (
          <View style={styles.emptyWrap}>
            <LottieView
              source={require('../../../assets/animation2.json')}
              autoPlay
              loop
              style={{ width: 140, height: 140 }}
            />
            <Text style={styles.emptyText}>
              {type === 'friends'
                ? 'Você ainda não tem amigos.'
                : type === 'followers'
                ? 'Você ainda não tem seguidores.'
                : 'Você ainda não está seguindo ninguém.'}
            </Text>
          </View>
        );
      }

      // ✅ injeta anúncio no meio
      uniqueData = withMidAd(uniqueData, type);

      // ✅ paddingBottom dinâmico: FAB + TabBar + (opcional) AdFooter
      const listBottomPad = fabBottom + FAB_SIZE + 16 + adFooterHeight;

      return (
        <FlatList
          data={uniqueData}
          keyExtractor={(it, i) => (it?.__type === 'ad' ? it._id : `${type}-${it?.user?._id ?? i}`)}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: listBottomPad },
          ]}
          renderItem={({ item }) => {
            if (item?.__type === 'ad') return <AdItem styles={styles} />;
            return renderUserCard({ item, type });
          }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        />
      );
    },
    [removeDuplicatesById, renderUserCard, styles, loading, fabBottom, FAB_SIZE, withMidAd, adFooterHeight]
  );

  const renderScene = useCallback(
    ({ route }) => {
      switch (route.key) {
        case 'friends':
          return renderList(filteredFriends, 'friends');
        case 'followers':
          return renderList(filteredFollowers, 'followers');
        case 'following':
          return renderList(filteredFollowing, 'following');
        default:
          return null;
      }
    },
    [filteredFriends, filteredFollowers, filteredFollowing, renderList]
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.bg }} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <StatusBar barStyle={barStyle} backgroundColor={theme.primary} />

        <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
          <View style={{ flex: 1 }}>
            {/* Search */}
            <View style={styles.searchWrap}>
              <Icon name="search" size={18} color={theme.textSecondary} />
              <TextInput
                style={styles.searchInput}
                placeholder="Pesquise pelo nome..."
                placeholderTextColor={theme.label}
                value={searchText}
                onChangeText={setSearchText}
                returnKeyType="search"
              />
              {!!searchText && (
                <TouchableOpacity
                  onPress={() => setSearchText('')}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Icon name="close" size={18} color={theme.textSecondary} />
                </TouchableOpacity>
              )}
            </View>

            {/* Tabs */}
            <TabView
              navigationState={{ index, routes }}
              renderScene={renderScene}
              onIndexChange={setIndex}
              renderTabBar={(props) => (
                <TabBar
                  {...props}
                  scrollEnabled={isSmall}
                  style={styles.tabBar}
                  indicatorStyle={styles.indicator}
                  tabStyle={styles.tabStyle}
                  activeColor={theme.text}
                  inactiveColor={theme.newText}
                  pressColor="transparent"
                  renderLabel={({ route, focused, color }) => (
                    <Text
                      style={[
                        styles.tabLabel,
                        focused && { fontWeight: '900' },
                        { color },
                      ]}
                      numberOfLines={1}
                    >
                      {route.title}
                    </Text>
                  )}
                />
              )}
            />

            {/* ✅ FAB */}
            <TouchableOpacity
              style={[
                styles.fab,
                {
                  bottom: fabBottom + adFooterHeight, // ✅ sobe se o footer estiver ativo
                  right: 16,
                  width: FAB_SIZE,
                  height: FAB_SIZE,
                  borderRadius: FAB_SIZE / 2,
                  zIndex: 999,
                  elevation: 999,
                },
              ]}
              onPress={handleAddFriend}
              activeOpacity={0.9}
            >
              <Icon name="person-add-alt-1" size={24} color={theme.newText} />
            </TouchableOpacity>

            {/* ✅ Rodapé fixo (se quiser ligar) */}
            {showAdFooter && <AdFooter styles={styles} />}
          </View>
        </TouchableWithoutFeedback>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const createStyles = (theme, opts) => {
  const { isSmall, isTablet, AVATAR } = opts;

  const labelSize = isSmall ? 12 : isTablet ? 14 : 13;
  const nameSize = isSmall ? 14 : isTablet ? 17 : 16;
  const cardPadV = isSmall ? 10 : isTablet ? 14 : 12;
  const cardPadH = isSmall ? 10 : isTablet ? 14 : 12;

  return StyleSheet.create({
    // Search
    searchWrap: {
      marginHorizontal: 12,
      marginTop: 10,
      marginBottom: 6,
      paddingHorizontal: 12,
      paddingVertical: isSmall ? 9 : 10,
      backgroundColor: theme.card,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: theme.border,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      elevation: ELEV,
      shadowColor: '#000',
      shadowOpacity: 0.05,
      shadowRadius: 4,
      shadowOffset: { width: 0, height: 2 },
    },
    searchInput: {
      flex: 1,
      color: theme.text,
      paddingVertical: 0,
      fontSize: isSmall ? 13 : 14,
    },

    // TabBar
    tabBar: {
      backgroundColor: theme.primary,
      borderBottomWidth: 3,
      borderBottomColor: '#121212',
      elevation: 0,
    },
    indicator: {
      backgroundColor: theme.newText ?? '#121212',
      height: 2.5,
      borderRadius: 4,
    },
    tabStyle: {
      width: isSmall ? 'auto' : undefined,
      paddingHorizontal: isSmall ? 14 : 10,
    },
    tabLabel: {
      fontSize: labelSize,
    },

    // Lista
    listContent: {
      paddingHorizontal: 12,
      paddingTop: 8,
    },

    // Cards de usuário
    friendCard: {
      backgroundColor: theme.card,
      borderRadius: RADIUS,
      borderWidth: 1,
      borderColor: theme.border,
      paddingVertical: cardPadV,
      paddingHorizontal: cardPadH,
      marginBottom: 10,
      elevation: ELEV,
      shadowColor: '#000',
      shadowOpacity: 0.05,
      shadowRadius: 6,
      shadowOffset: { width: 0, height: 2 },
    },
    friendInfo: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    avatarWrap: {
      width: AVATAR,
      height: AVATAR,
      borderRadius: AVATAR / 2,
      borderWidth: 2,
      borderColor: theme.border,
      backgroundColor: '#F1F5F9',
      overflow: 'hidden',
    },
    friendImage: { width: '100%', height: '100%' },
    friendDetails: { flex: 1, minWidth: 0 },
    friendName: { fontSize: nameSize, fontWeight: '800', color: theme.text },
    friendEmail: { fontSize: isSmall ? 11 : 12, color: theme.textSecondary, marginTop: 2 },

    friendVisibility: { fontSize: isSmall ? 11 : 12, marginTop: 6 },
    publicLibrary: { color: theme.success ?? '#28A745', fontStyle: 'italic' },
    privateLibrary: { color: theme.error, fontStyle: 'italic' },
    friendsLibrary: { color: '#FF9800', fontStyle: 'italic' },

    // Empty
    emptyWrap: { alignItems: 'center', marginTop: 40, paddingHorizontal: 24 },
    emptyText: { marginTop: 8, color: theme.textSecondary, fontSize: 14, textAlign: 'center' },

    // FAB
    fab: {
      position: 'absolute',
      backgroundColor: theme.primary,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: '#E9CC16',
      shadowColor: '#000',
      shadowOpacity: 0.06,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 4 },
    },

    // ✅ anúncio no meio (card)
    adItemWrap: {
      marginBottom: 10,
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 8,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: theme.border,
      backgroundColor: theme.card,
      elevation: 2,
      shadowColor: '#000',
      shadowOpacity: 0.05,
      shadowRadius: 6,
      shadowOffset: { width: 0, height: 2 },
    },

    // ✅ rodapé fixo
    adFooter: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      paddingBottom: 8,
      paddingTop: 8,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.bg,
      borderTopWidth: 1,
      borderTopColor: theme.border,
    },
  });
};

export default FriendsView;
