import React, { useEffect, useState, useContext, useMemo, useCallback, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  FlatList,
  TouchableOpacity,
  Image,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  Keyboard,
  TouchableWithoutFeedback,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { AuthContext } from '../../../context/AuthContext.js';
import { API_BASE_URL } from '../../config/api.js';
import { ThemeContext } from '../../../context/ThemeContext.js';

// componente externo de seguir
import FollowButton from '../../components/FolowButton.js';

// Constantes visuais
const RADIUS = 12;
const ELEV = 2;

// Componente principal
const SearchFriends = ({ navigation }) => {
  const { userMongoId, setTimeStamp, authToken } = useContext(AuthContext);
  const { theme } = useContext(ThemeContext);

  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();

  const isSmall = width < 360;
  const isTablet = width >= 768;

  const avatarSize = isSmall ? 48 : isTablet ? 64 : 56;
  const horizontal = isSmall ? 12 : 16;
  const titleSize = isSmall ? 16 : 18;
  const rowPadding = isSmall ? 10 : 12;
  const followSize = isSmall ? 'sm' : 'md';
  const maxContentWidth = isTablet ? 720 : '100%';

  const styles = useMemo(
    () => mkStyles(theme, { avatarSize, horizontal, titleSize, rowPadding, maxContentWidth }),
    [theme, avatarSize, horizontal, titleSize, rowPadding, maxContentWidth]
  );

  const onPrimary = '#111827';

  // estados
  const [baseUsuarios, setBaseUsuarios] = useState([]);
  const [searchResults, setSearchResults] = useState(null);
  const [textoBusca, setTextoBusca] = useState('');
  const [loadingBase, setLoadingBase] = useState(true);
  const [searching, setSearching] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  // controller para cancelar requisições de busca
  const searchControllerRef = useRef(null);

  const handleBack = useCallback(() => {
    if (navigation?.canGoBack?.()) navigation.goBack();
    else navigation.navigate('MainScreen');
  }, [navigation]);

  // ===== fetch da lista base =====
  const fetchBaseList = useCallback(async () => {
    const url = `${API_BASE_URL}/users/id/${userMongoId}/first30-with-follow-status`;
    try {
      const opts = {};
      // if (authToken) opts.headers = { Authorization: `Bearer ${authToken}` };
      const res = await fetch(url, opts);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const arr = Array.isArray(data) ? data : [];
      return arr.filter((u) => u._id !== userMongoId);
    } catch (e) {
      console.warn('fetchBaseList erro', e, url);
      return [];
    }
  }, [userMongoId /*, authToken*/]);

  // ===== busca server-side com cancelamento =====
  const fetchSearchList = useCallback(
    async (q) => {
      // cancela requisição anterior
      if (searchControllerRef.current) {
        try {
          searchControllerRef.current.abort();
        } catch {}
        searchControllerRef.current = null;
      }

      if (!q) return [];

      const controller = new AbortController();
      searchControllerRef.current = controller;

      const url = `${API_BASE_URL}/users/search?q=${encodeURIComponent(q)}&limit=50`;

      try {
        setSearching(true);

        const opts = { signal: controller.signal };
        // if (authToken) opts.headers = { Authorization: `Bearer ${authToken}` };

        const res = await fetch(url, opts);

        if (!res.ok) {
          console.warn('fetchSearchList HTTP', res.status, url);
          return [];
        }

        const data = await res.json();
        const arr = Array.isArray(data) ? data : [];
        return arr.filter((u) => u._id !== userMongoId);
      } catch (e) {
        if (e?.name === 'AbortError') return [];
        console.warn('fetchSearchList erro', e, url);
        return [];
      } finally {
        setSearching(false);
        if (searchControllerRef.current === controller) searchControllerRef.current = null;
      }
    },
    [userMongoId /*, authToken*/]
  );

  // ===== patch follow status (se necessário) =====
  const maybePatchFollowStatus = useCallback(
    async (arr) => {
      if (!Array.isArray(arr) || arr.length === 0) return [];

      if (arr.every((u) => 'isFollowing' in u || 'isFollowedByMe' in u || 'isFollowedBack' in u)) {
        return arr;
      }

      const patched = await Promise.all(
        arr.map(async (u) => {
          try {
            const r = await fetch(`${API_BASE_URL}/connections/${userMongoId}/follow-status/${u._id}`);
            if (!r.ok) return u;
            const s = await r.json();
            return { ...u, ...s };
          } catch {
            return u;
          }
        })
      );
      return patched;
    },
    [userMongoId]
  );

  // ===== carregar base =====
  const carregarBase = useCallback(async () => {
    try {
      setLoadingBase(true);
      setError(null);
      const base = await fetchBaseList();
      const withStatus = await maybePatchFollowStatus(base);
      setBaseUsuarios(withStatus);
    } catch (e) {
      console.error('carregarBase erro', e);
      setBaseUsuarios([]);
      setError('Não foi possível carregar a lista inicial.');
    } finally {
      setLoadingBase(false);
      setRefreshing(false);
      try {
        setTimeStamp(new Date());
      } catch {}
    }
  }, [fetchBaseList, maybePatchFollowStatus, setTimeStamp]);

  useEffect(() => {
    carregarBase();
    return () => {
      if (searchControllerRef.current) {
        try {
          searchControllerRef.current.abort();
        } catch {}
      }
    };
  }, [carregarBase]);

  // ===== debounce =====
  const [debouncedText, setDebouncedText] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setDebouncedText(textoBusca.trim()), 220);
    return () => clearTimeout(t);
  }, [textoBusca]);

  // ===== executar busca =====
  useEffect(() => {
    let mounted = true;

    const doSearch = async () => {
      if (!debouncedText) {
        if (mounted) setSearchResults(null);
        return;
      }

      if (mounted) {
        setSearching(true);
        setError(null);
      }

      const results = await fetchSearchList(debouncedText);

      let finalResults = results;
      if ((!results || results.length === 0) && baseUsuarios?.length) {
        finalResults = baseUsuarios.filter((u) =>
          (u.nome_completo || '').toLowerCase().includes(debouncedText.toLowerCase())
        );
      }

      const withStatus = await maybePatchFollowStatus(finalResults);

      if (mounted) {
        setSearchResults(withStatus);
        setSearching(false);
      }
    };

    doSearch();

    return () => {
      mounted = false;
    };
  }, [debouncedText, fetchSearchList, baseUsuarios, maybePatchFollowStatus]);

  const usuariosExibir = useMemo(() => {
    return searchResults !== null ? searchResults : baseUsuarios;
  }, [searchResults, baseUsuarios]);

  // ===== atualiza follow local =====
  const handleFollowChangeLocal = useCallback((userId, isNowFollowing) => {
    setBaseUsuarios((prev) => prev.map((u) => (u._id === userId ? { ...u, isFollowing: isNowFollowing } : u)));
    setSearchResults((prev) =>
      Array.isArray(prev) ? prev.map((u) => (u._id === userId ? { ...u, isFollowing: isNowFollowing } : u)) : prev
    );
  }, []);

  // ===== render item =====
  const FriendRow = React.memo(({ item }) => {
    const isFollowing = !!item.isFollowing;

    return (
      <TouchableOpacity
        style={styles.userItem}
        activeOpacity={0.9}
        onPress={() => navigation.navigate('FriendsProfile', { friendId: item._id })}
      >
        <View style={styles.avatarWrap}>
          <Image
            source={{ uri: item.foto_perfil || 'https://via.placeholder.com/150' }}
            style={styles.avatar}
          />
        </View>

        <View style={styles.userInfo}>
          <Text style={styles.userName} numberOfLines={1}>
            {item.nome_completo}
          </Text>

          <View style={styles.actionsRow}>
            <FollowButton
              targetUserId={item._id}
              value={isFollowing}
              onChange={(isNowFollowing) => handleFollowChangeLocal(item._id, isNowFollowing)}
              onAfterChange={async () => {
                try {
                  await maybePatchFollowStatus([item]);
                } catch {}
              }}
              size={followSize}
            />
          </View>
        </View>

        <View style={styles.trailing}>
          <Icon name="chevron-right" size={22} color={theme.label} />
        </View>
      </TouchableOpacity>
    );
  });

  // ===== Header =====
  const Header = (
    <View style={styles.hero}>
      <View style={styles.heroRow}>
        <TouchableOpacity onPress={handleBack} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Icon name="arrow-back" size={26} color={onPrimary} />
        </TouchableOpacity>

        <Text style={styles.heroTitle} numberOfLines={1}>
          Procurar Amigos
        </Text>

        <View style={{ width: 26 }} />
      </View>

      <View style={styles.searchWrap}>
        <Icon name="search" size={18} color={theme.textSecondary} />

        <TextInput
          style={styles.searchInput}
          placeholder="Pesquise pelo nome..."
          placeholderTextColor={theme.label}
          value={textoBusca}
          onChangeText={setTextoBusca}
          returnKeyType="search"
          autoCorrect={false}
        />

        {searching ? (
          <ActivityIndicator size="small" color={theme.primary} style={{ marginRight: 8 }} />
        ) : null}

        {!!textoBusca && (
          <TouchableOpacity
            onPress={() => {
              setTextoBusca('');
              setSearchResults(null);
            }}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Icon name="close" size={18} color={theme.textSecondary} />
          </TouchableOpacity>
        )}
      </View>

      {!!error && <Text style={styles.errorTxt}>{error}</Text>}
    </View>
  );

  // ===== UI principal =====
  return (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
      <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
        {Header}

        {loadingBase && baseUsuarios.length === 0 ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="large" color={theme.primary} />
            <Text style={{ color: theme.textSecondary, marginTop: 8 }}>Carregando amigos…</Text>
          </View>
        ) : (
          <FlatList
            data={usuariosExibir}
            keyExtractor={(item) => String(item._id)}
            renderItem={({ item }) => <FriendRow item={item} />}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={[
              styles.listContent,
              { paddingBottom: insets.bottom + 24 }, // ✅ evita ficar atrás da navegação do Android
            ]}
            ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
            ListEmptyComponent={
              <View style={styles.emptyWrap}>
                <Text style={styles.emptyText}>
                  {searchResults !== null
                    ? searching
                      ? 'Buscando...'
                      : 'Nenhum usuário encontrado para sua pesquisa.'
                    : 'Nenhum usuário disponível.'}
                </Text>
              </View>
            }
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={async () => {
                  setRefreshing(true);

                  if (debouncedText) {
                    const results = await fetchSearchList(debouncedText);
                    const fallback =
                      results && results.length
                        ? results
                        : baseUsuarios.filter((u) =>
                            (u.nome_completo || '').toLowerCase().includes(debouncedText.toLowerCase())
                          );

                    setSearchResults(await maybePatchFollowStatus(fallback));
                    setRefreshing(false);
                  } else {
                    await carregarBase();
                  }
                }}
                tintColor={theme.primary}
                colors={[theme.primary]}
              />
            }
            initialNumToRender={10}
            windowSize={7}
            maxToRenderPerBatch={10}
            updateCellsBatchingPeriod={40}
            removeClippedSubviews={Platform.OS === 'android'}
          />
        )}
      </SafeAreaView>
    </TouchableWithoutFeedback>
  );
};

function mkStyles(t, { avatarSize, horizontal, titleSize, rowPadding, maxContentWidth }) {
  const onPrimary = '#111827';

  return StyleSheet.create({
    root: { flex: 1, backgroundColor: t.bg },

    // HERO
    hero: {
      backgroundColor: t.primary,
      paddingHorizontal: horizontal,
      paddingTop: 12,
      paddingBottom: 12,
      borderBottomWidth: 1,
      borderBottomColor: '#F6E68B',
    },
    heroRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
    },
    heroTitle: { flex: 1, textAlign: 'center', fontSize: titleSize, fontWeight: '800', color: onPrimary },

    errorTxt: { marginTop: 8, color: '#DC2626', fontWeight: '700' },

    // Busca “pill”
    searchWrap: {
      marginTop: 10,
      paddingHorizontal: 12,
      paddingVertical: 10,
      backgroundColor: t.card,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: t.border,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      elevation: ELEV,
      shadowColor: '#000',
      shadowOpacity: 0.05,
      shadowRadius: 4,
      shadowOffset: { width: 0, height: 2 },
    },
    searchInput: { flex: 1, color: t.text, paddingVertical: 0, fontSize: 14, minWidth: 0 },

    listContent: {
      paddingTop: 12,
      paddingHorizontal: 12,
      alignSelf: 'center',
      width: '100%',
      maxWidth: maxContentWidth, // ✅ tablet
    },

    // Item da lista
    userItem: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: t.card,
      borderRadius: RADIUS,
      padding: rowPadding,
      borderWidth: 1,
      borderColor: t.border,
      elevation: ELEV,
      shadowColor: '#000',
      shadowOpacity: 0.05,
      shadowRadius: 6,
      shadowOffset: { width: 0, height: 2 },
    },
    avatarWrap: {
      width: avatarSize,
      height: avatarSize,
      borderRadius: avatarSize / 2,
      borderWidth: 2,
      borderColor: t.border,
      backgroundColor: t.bg,
      overflow: 'hidden',
      marginRight: 12,
    },
    avatar: { width: '100%', height: '100%' },

    userInfo: { flex: 1, minWidth: 0 },
    userName: { fontSize: 16, fontWeight: '800', color: t.text },

    actionsRow: { marginTop: 6, flexDirection: 'row', alignItems: 'center' },

    trailing: { marginLeft: 8, alignItems: 'flex-end', justifyContent: 'center' },

    // Empty / Loading
    emptyWrap: { alignItems: 'center', marginTop: 40, paddingHorizontal: 24 },
    emptyText: { color: t.textSecondary, textAlign: 'center' },
    loadingWrap: {
      flex: 1,
      backgroundColor: t.bg,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
}

export default SearchFriends;
