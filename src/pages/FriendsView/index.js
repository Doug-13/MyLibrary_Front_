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
  Share,
} from 'react-native';
import { Card } from 'react-native-paper';
import { AuthContext } from '../../../context/AuthContext.js';
import { ThemeContext } from '../../../context/ThemeContext.js';
import { useNavigation } from '@react-navigation/native';
import { APP_LINK, SHARE_CONFIG } from '../../config/appConfig.js';
import { TabView, TabBar } from 'react-native-tab-view';
import LottieView from 'lottie-react-native';
import { API_BASE_URL } from '../../config/api.js';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import FollowButton from '../../components/FolowButton.js';
import { FriendsDiscovery } from '../../components/SimilarReaders.js';

// ✅ Para levantar o FAB acima do Bottom Tab
import { useBottomTabBarHeight } from '@react-navigation/bottom-tabs';

// ✅ AdMob
import { BannerAdSize } from 'react-native-google-mobile-ads';
import AdBanner from '../../ads/AdBanner';
import { t } from '../../i18n';

import { ScreenHeader } from '../../components/ui';
const RADIUS = 16;
const ELEV = 4;

// Hook "seguro" (não quebra se a tela não estiver dentro de BottomTabs)
function useMaybeTabBarHeight() {
  try {
    return useBottomTabBarHeight();
  } catch {
    return 0;
  }
}

// ✅ "Item" de anúncio (para inserir no meio da FlatList)
const AdItem = React.memo(function AdItem({ styles }) {
  return (
    <View style={styles.adItemWrap}>
      <AdBanner
        size={BannerAdSize.LARGE_BANNER}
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
      <AdBanner
        size={BannerAdSize.BANNER}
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

  const AVATAR = isSmall ? 48 : isTablet ? 60 : 54;
  const FAB_SIZE = isSmall ? 56 : isTablet ? 68 : 60;

  // ✅ anúncios
  const [showAdMid, setShowAdMid] = useState(true);
  const [showAdFooter, setShowAdFooter] = useState(false);

  // ✅ Se existe BottomTab, use a altura dele. Se não, use o safe-area bottom.
  const baseBottom = tabBarHeight > 0 ? tabBarHeight : insets.bottom;
  const fabBottom = baseBottom + 16;

  // ✅ altura do rodapé do AdMob (aprox). BANNER costuma ~50px (+ padding)
  const adFooterHeight = showAdFooter ? 60 : 0;

  // ✅ FAB de convite fica acima do FAB principal
  const inviteFabBottom = fabBottom + FAB_SIZE + 12;

  const styles = useMemo(
    () => createStyles(theme, { isSmall, isTablet, AVATAR, FAB_SIZE }),
    [theme, isSmall, isTablet, AVATAR, FAB_SIZE]
  );

  // Rotas base
  const baseRoutes = useMemo(
    () => [
      { key: 'friends', title: t('Amigos') },
      { key: 'followers', title: t('Seguidores') },
      { key: 'following', title: t('Seguindo') },
    ],
    []
  );

  // Rotas dinâmicas
  const [routes, setRoutes] = useState(baseRoutes);

  const handleAddFriend = () => {
    try {
      navigation.navigate('SearchFriends');
    } catch (e) {
      console.warn('[FriendsView] não abriu SearchFriends:', e?.message || e);
    }
  };

  const handleInvite = useCallback(async () => {
    // ✅ convite com código (XP para os dois); se a tela não existir, cai no compartilhamento simples
    try {
      navigation.navigate('InviteFriends');
      return;
    } catch { }
    try {
      await Share.share({
        title: SHARE_CONFIG.INVITE_TITLE,
        message: `${SHARE_CONFIG.INVITE_TEXT}\n${SHARE_CONFIG.INVITE_SUBTEXT}\n\n${APP_LINK}`,
        url: APP_LINK, // iOS utiliza o campo `url`
      });
    } catch (e) {
      console.warn('Share erro', e);
    }
  }, [navigation]);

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
      { key: 'friends', title: t('Amigos ({{count}})', { count: totals.friends }) },
      { key: 'followers', title: t('Seguidores ({{count}})', { count: totals.followers }) },
      { key: 'following', title: t('Seguindo ({{count}})', { count: totals.following }) },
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
          alert(t('Esta biblioteca é privada, não é possível acessar seus livros.'));
          return;
        }
        navigation.navigate('FriendsProfile', { friendId: u._id });
      };

      const visibilityConfig = {
        public: { label: t('Aberto ao Público'), color: '#10B981', icon: 'public' },
        private: { label: t('Biblioteca Privada'), color: '#EF4444', icon: 'lock' },
        friends: { label: t('Visível para Amigos'), color: '#F59E0B', icon: 'group' },
      };

      const config = visibilityConfig[u.visibilidade_biblioteca] || visibilityConfig.friends;

      return (
        <TouchableOpacity onPress={onPress} activeOpacity={0.85}>
          <Card style={styles.friendCard}>
            <View style={styles.friendInfo}>
              <View style={styles.avatarWrap}>
                <Image
                  source={u.foto_perfil ? { uri: u.foto_perfil } : require('../../../assets/logo_Preto.png')}
                  style={styles.friendImage}
                />
                <View style={styles.onlineBadge} />
              </View>

              <View style={styles.friendDetails}>
                <Text style={styles.friendName} numberOfLines={1}>
                  {u.nome_completo || t('Usuário')}
                </Text>
                {!!u.email && (
                  <Text style={styles.friendEmail} numberOfLines={1}>
                    {u.email}
                  </Text>
                )}
                <View style={styles.visibilityBadgeWrap}>
                  <Icon name={config.icon} size={12} color={config.color} />
                  <Text style={[styles.friendVisibility, { color: config.color }]} numberOfLines={1}>
                    {config.label}
                  </Text>
                </View>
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
            <Text style={styles.emptyText}>{t('Carregando...')}</Text>
          </View>
        );
      }

      // ✅ Sem amigos / sem seguir ninguém: tela de descoberta (leitores com o mesmo gosto + convite)
      if (uniqueData.length === 0 && type !== 'followers' && !searchText.trim()) {
        return (
          <FriendsDiscovery
            userMongoId={userMongoId}
            theme={theme}
            navigation={navigation}
            onFollowChange={() => fetchData()}
            bottomPad={inviteFabBottom + FAB_SIZE + 16 + adFooterHeight}
          />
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
                ? t('Você ainda não tem amigos.')
                : type === 'followers'
                ? t('Você ainda não tem seguidores.')
                : t('Você ainda não está seguindo ninguém.')}
            </Text>
          </View>
        );
      }

      // ✅ injeta anúncio no meio
      uniqueData = withMidAd(uniqueData, type);

      // ✅ paddingBottom dinâmico: 2 FABs + TabBar + (opcional) AdFooter
      const listBottomPad = inviteFabBottom + FAB_SIZE + 16 + adFooterHeight;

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
    [removeDuplicatesById, renderUserCard, styles, loading, inviteFabBottom, FAB_SIZE, withMidAd, adFooterHeight, searchText, userMongoId, theme, navigation, fetchData]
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
        <StatusBar barStyle={barStyle} backgroundColor={theme.bg} />
        <ScreenHeader title={t('Amigos')} left="menu" statusBar={false} />

        <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
          <View style={{ flex: 1 }}>
            {/* Search */}
            <View style={styles.searchWrap}>
              <Icon name="search" size={20} color={theme.secondary} />
              <TextInput
                style={styles.searchInput}
                placeholder={t('Pesquise pelo nome...')}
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
                  <Icon name="close" size={20} color={theme.textSecondary} />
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
                  inactiveColor={theme.textSecondary}
                  pressColor="transparent"
                  renderLabel={({ route, focused, color }) => (
                    <Text
                      style={[
                        styles.tabLabel,
                        focused && { fontWeight: '900', fontSize: 14 },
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

            {/* ✅ FAB principal — adicionar amigo */}
            <TouchableOpacity
              style={[
                styles.fab,
                {
                  bottom: fabBottom + adFooterHeight,
                  right: 16,
                  width: FAB_SIZE,
                  height: FAB_SIZE,
                  borderRadius: FAB_SIZE / 2,
                  zIndex: 999,
                  elevation: 999,
                },
              ]}
              onPress={handleAddFriend}
              activeOpacity={0.85}
            >
              <Icon name="person-add-alt-1" size={26} color={theme.newText} />
            </TouchableOpacity>

            {/* ✅ FAB de convite — fica acima do FAB principal */}
            <TouchableOpacity
              style={[
                styles.fabInvite,
                {
                  bottom: inviteFabBottom + adFooterHeight,
                  right: 16 + (FAB_SIZE - styles.fabInvite.width) / 2, // centralizado com o FAB principal
                  zIndex: 998,
                  elevation: 998,
                },
              ]}
              onPress={handleInvite}
              activeOpacity={0.85}
            >
              <Icon name="share" size={20} color={theme.primary} />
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
  const { isSmall, isTablet, AVATAR, FAB_SIZE } = opts;

  const labelSize = isSmall ? 13 : isTablet ? 15 : 14;
  const nameSize = isSmall ? 15 : isTablet ? 18 : 16;
  const cardPadV = isSmall ? 12 : isTablet ? 16 : 14;
  const cardPadH = isSmall ? 12 : isTablet ? 16 : 14;

  // ✅ FAB de convite é um pouco menor que o principal
  const INVITE_FAB_SIZE = Math.round(FAB_SIZE * 0.78);

  return StyleSheet.create({
    // Search
    searchWrap: {
      marginHorizontal: 14,
      marginTop: 12,
      marginBottom: 8,
      paddingHorizontal: 14,
      paddingVertical: isSmall ? 11 : 12,
      backgroundColor: theme.card,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: theme.border,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      elevation: ELEV,
      shadowColor: '#000',
      shadowOpacity: 0.08,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 3 },
    },
    searchInput: {
      flex: 1,
      color: theme.text,
      paddingVertical: 0,
      fontSize: isSmall ? 14 : 15,
      fontWeight: '500',
    },

    // TabBar
    tabBar: {
      backgroundColor: theme.bg,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.border,
      elevation: 0,
      shadowOpacity: 0,
    },
    indicator: {
      backgroundColor: theme.primary,
      height: 3,
      borderRadius: 2,
    },
    tabStyle: {
      width: isSmall ? 'auto' : undefined,
      paddingHorizontal: isSmall ? 16 : 12,
    },
    tabLabel: {
      fontSize: labelSize,
      fontWeight: '700',
    },

    // Lista
    listContent: {
      paddingHorizontal: 14,
      paddingTop: 12,
    },

    // Cards de usuário
    friendCard: {
      backgroundColor: theme.card,
      borderRadius: RADIUS,
      borderWidth: 1,
      borderColor: theme.border,
      paddingVertical: cardPadV,
      paddingHorizontal: cardPadH,
      marginBottom: 12,
      elevation: ELEV,
      shadowColor: '#000',
      shadowOpacity: 0.08,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 3 },
    },
    friendInfo: { flexDirection: 'row', alignItems: 'center', gap: 14 },
    avatarWrap: {
      position: 'relative',
      width: AVATAR,
      height: AVATAR,
      borderRadius: AVATAR / 2,
      borderWidth: 2.5,
      borderColor: theme.primary,
      backgroundColor: '#F1F5F9',
      overflow: 'hidden',
    },
    friendImage: { width: '100%', height: '100%' },
    onlineBadge: {
      position: 'absolute',
      bottom: 0,
      right: 0,
      width: 16,
      height: 16,
      borderRadius: 8,
      backgroundColor: '#10B981',
      borderWidth: 2.5,
      borderColor: theme.card,
    },
    friendDetails: { flex: 1, minWidth: 0 },
    friendName: { fontSize: nameSize, fontWeight: '800', color: theme.text, letterSpacing: 0.2 },
    friendEmail: { fontSize: isSmall ? 12 : 13, color: theme.textSecondary, marginTop: 3, fontWeight: '500' },

    visibilityBadgeWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginTop: 8,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 8,
      backgroundColor: theme.bg,
      alignSelf: 'flex-start',
    },
    friendVisibility: { fontSize: isSmall ? 12 : 13, fontWeight: '600' },

    // Empty
    emptyWrap: { alignItems: 'center', marginTop: 50, paddingHorizontal: 24 },
    emptyText: { marginTop: 12, color: theme.textSecondary, fontSize: 15, textAlign: 'center', fontWeight: '500' },

    // FAB principal
    fab: {
      position: 'absolute',
      backgroundColor: theme.primary,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: '#E9CC16',
      shadowColor: '#000',
      shadowOpacity: 0.12,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: 6 },
    },

    // ✅ FAB de convite (menor, fundo branco/card, borda primária)
    fabInvite: {
      position: 'absolute',
      width: INVITE_FAB_SIZE,
      height: INVITE_FAB_SIZE,
      borderRadius: INVITE_FAB_SIZE / 2,
      backgroundColor: theme.card,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1.5,
      borderColor: theme.primary,
      shadowColor: '#000',
      shadowOpacity: 0.10,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 4 },
    },

    // ✅ anúncio no meio (card)
    adItemWrap: {
      marginBottom: 12,
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 10,
      borderRadius: RADIUS,
      borderWidth: 1,
      borderColor: theme.border,
      backgroundColor: theme.card,
      elevation: ELEV,
      shadowColor: '#000',
      shadowOpacity: 0.08,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 3 },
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