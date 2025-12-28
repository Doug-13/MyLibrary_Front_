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
  SafeAreaView,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { AuthContext } from '../../../context/AuthContext.js';
import { API_BASE_URL } from '../../config/api.js';
import { ThemeContext } from '../../../context/ThemeContext.js';

// componente externo de seguir
import FollowButton from '../../components/FolowButton.js';

// Constantes visuais
const RADIUS = 12;
const ELEV = 2;
const AVATAR = 56;

// Componente principal
const SearchFriends = ({ navigation }) => {
  // authToken opcional (descomente no AuthContext se existir)
  const { userMongoId, setTimeStamp, authToken } = useContext(AuthContext);
  const { theme } = useContext(ThemeContext);
  const styles = useMemo(() => mkStyles(theme), [theme]);
  const onPrimary = '#111827';

  // estados
  const [baseUsuarios, setBaseUsuarios] = useState([]); // primeiros 30 (lista base)
  const [searchResults, setSearchResults] = useState(null); // null = sem busca ativa; [] = busca ativa sem resultados
  const [textoBusca, setTextoBusca] = useState('');
  const [loadingBase, setLoadingBase] = useState(true); // carregamento inicial da base
  const [searching, setSearching] = useState(false); // busca server-side em andamento
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  // controller para cancelar requisições de busca
  const searchControllerRef = useRef(null);

  // ===== fetch da lista base (first30-with-follow-status) =====
  const fetchBaseList = useCallback(async () => {
    const url = `${API_BASE_URL}/users/id/${userMongoId}/first30-with-follow-status`;
    try {
      const opts = {};
      // if (authToken) opts.headers = { Authorization: `Bearer ${authToken}` };
      const res = await fetch(url /*, opts */);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const arr = Array.isArray(data) ? data : [];
      return arr.filter(u => u._id !== userMongoId);
    } catch (e) {
      console.warn('fetchBaseList erro', e, url);
      return [];
    }
  }, [userMongoId /*, authToken */]);

  // ===== busca server-side com cancelamento =====
  const fetchSearchList = useCallback(async (q) => {
    // cancela requisição anterior (se houver)
    if (searchControllerRef.current) {
      try { searchControllerRef.current.abort(); } catch (e) {}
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

      // console.log('fetchSearchList ->', url);
      const res = await fetch(url /*, opts*/);
      if (!res.ok) {
        // se 404/204 ou outro código, tratamos como vazio
        console.warn('fetchSearchList HTTP', res.status, url);
        return [];
      }
      const data = await res.json();
      const arr = Array.isArray(data) ? data : [];
      return arr.filter(u => u._id !== userMongoId);
    } catch (e) {
      if (e.name === 'AbortError') {
        // requisição abortada: apenas propaga vazio silenciosamente
        // console.log('Busca abortada');
        return [];
      }
      console.warn('fetchSearchList erro', e, url);
      return []; // fallback vazio
    } finally {
      setSearching(false);
      // limpa controller se for o mesmo
      if (searchControllerRef.current === controller) searchControllerRef.current = null;
    }
  }, [userMongoId /*, authToken */]);

  // ===== maybePatchFollowStatus (mantém otimização) =====
  const maybePatchFollowStatus = useCallback(async (arr) => {
    if (!Array.isArray(arr) || arr.length === 0) return [];

    // se já tem status, retorna
    if (arr.every(u => 'isFollowing' in u || 'isFollowedByMe' in u || 'isFollowedBack' in u)) {
      return arr;
    }

    // patch paralelo (pode limitar concorrência se necessário)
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
  }, [userMongoId]);

  // ===== carregar base inicialmente =====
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
      try { setTimeStamp(new Date()); } catch {}
    }
  }, [fetchBaseList, maybePatchFollowStatus, setTimeStamp]);

  useEffect(() => {
    carregarBase();
    // limpar controller ao desmontar
    return () => {
      if (searchControllerRef.current) {
        try { searchControllerRef.current.abort(); } catch (e) {}
      }
    };
  }, [carregarBase]);

  // ===== debounce do texto de busca (preserva case original) =====
  const [debouncedText, setDebouncedText] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setDebouncedText(textoBusca.trim()), 220);
    return () => clearTimeout(t);
  }, [textoBusca]);

  // ===== quando debounced muda: faz a busca server-side (não bloqueante) =====
  useEffect(() => {
    let mounted = true;
    const doSearch = async () => {
      if (!debouncedText) {
        // limpa searchResults para voltar a mostrar baseUsuarios
        if (mounted) setSearchResults(null);
        return;
      }

      // dispara busca server-side
      if (mounted) {
        setSearching(true);
        setError(null);
      }

      const results = await fetchSearchList(debouncedText);

      // se backend retornou nada, tenta fallback local (filtra base)
      let finalResults = results;
      if ((!results || results.length === 0) && baseUsuarios && baseUsuarios.length > 0) {
        finalResults = baseUsuarios.filter(u =>
          (u.nome_completo || '').toLowerCase().includes(debouncedText.toLowerCase())
        );
      }

      // aplica follow-status se necessário
      const withStatus = await maybePatchFollowStatus(finalResults);

      if (mounted) {
        setSearchResults(withStatus); // pode ser [] se nada encontrado
        setSearching(false);
      }
    };

    doSearch();

    return () => {
      mounted = false;
      // note: fetchSearchList cancelará a requisição via controller
    };
  }, [debouncedText, fetchSearchList, baseUsuarios, maybePatchFollowStatus]);

  // ===== escolher dados a exibir: se searchResults !== null, usar ele; senão baseUsuarios =====
  const usuariosExibir = useMemo(() => {
    return searchResults !== null ? searchResults : baseUsuarios;
  }, [searchResults, baseUsuarios]);

  // ===== atualiza follow estado localmente (optimista) =====
  const handleFollowChangeLocal = useCallback((userId, isNowFollowing) => {
    // atualiza baseUsuarios e searchResults se existirem
    setBaseUsuarios(prev => prev.map(u => u._id === userId ? { ...u, isFollowing: isNowFollowing } : u));
    setSearchResults(prev => Array.isArray(prev) ? prev.map(u => u._id === userId ? { ...u, isFollowing: isNowFollowing } : u) : prev);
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
          <Text style={styles.userName} numberOfLines={1}>{item.nome_completo}</Text>

          <View style={styles.actionsRow}>
            <FollowButton
              targetUserId={item._id}
              value={isFollowing}
              onChange={(isNowFollowing) => {
                handleFollowChangeLocal(item._id, isNowFollowing);
              }}
              onAfterChange={async () => {
                // opcional: revalida um pouco depois
                // não bloqueia a tela
                try { await maybePatchFollowStatus([item]); } catch {}
              }}
              size="md"
            />
          </View>
        </View>

        <Icon name="chevron-right" size={22} color={theme.label} />
      </TouchableOpacity>
    );
  });

  // ===== Header com campo de busca e spinner inline =====
  const Header = (
    <View style={styles.hero}>
      <View style={styles.heroRow}>
        <TouchableOpacity onPress={() => navigation.goBack()} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Icon name="arrow-back" size={26} color={onPrimary} />
        </TouchableOpacity>
        <Text style={styles.heroTitle}>Procurar Amigos</Text>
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
        />
        {/* spinner pequeno indicando busca ativa */}
        {searching ? <ActivityIndicator size="small" color={theme.primary} style={{ marginRight: 8 }} /> : null}
        {!!textoBusca && (
          <TouchableOpacity onPress={() => { setTextoBusca(''); setSearchResults(null); }} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Icon name="close" size={18} color={theme.textSecondary} />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );

  // ===== UI principal =====
  return (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
      <SafeAreaView style={styles.root}>
        {Header}

        {/* Mostra loading inicial da base sem esconder a tela completamente:
            mostramos um indicador central se baseUsuarios vazia e carregando */}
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
            contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 24, paddingTop: 12 }}
            ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
            ListEmptyComponent={
              <View style={styles.emptyWrap}>
                <Text style={styles.emptyText}>
                  {searchResults !== null
                    ? (searching ? 'Buscando...' : 'Nenhum usuário encontrado para sua pesquisa.')
                    : 'Nenhum usuário disponível.'}
                </Text>
              </View>
            }
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={async () => {
                  setRefreshing(true);
                  // se houver pesquisa ativa, reexecuta a busca; senão recarrega base
                  if (debouncedText) {
                    // re-run search
                    const results = await fetchSearchList(debouncedText);
                    const fallback = (results && results.length) ? results : baseUsuarios.filter(u => (u.nome_completo || '').toLowerCase().includes(debouncedText.toLowerCase()));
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
            removeClippedSubviews
          />
        )}
      </SafeAreaView>
    </TouchableWithoutFeedback>
  );
};

function mkStyles(t) {
  const onPrimary = '#111827';
  return StyleSheet.create({
    root: { flex: 1, backgroundColor: t.bg },

    // HERO
    hero: {
      backgroundColor: t.primary,
      paddingHorizontal: 16,
      paddingTop: 12,
      paddingBottom: 12,
      borderBottomWidth: 1,
      borderBottomColor: '#F6E68B',
    },
    heroRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    heroTitle: { fontSize: 18, fontWeight: '800', color: onPrimary },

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
    searchInput: { flex: 1, color: t.text, paddingVertical: 0, fontSize: 14 },

    // Item da lista
    userItem: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: t.card,
      borderRadius: RADIUS,
      padding: 12,
      borderWidth: 1,
      borderColor: t.border,
      elevation: ELEV,
      shadowColor: '#000',
      shadowOpacity: 0.05,
      shadowRadius: 6,
      shadowOffset: { width: 0, height: 2 },
    },
    avatarWrap: {
      width: AVATAR,
      height: AVATAR,
      borderRadius: AVATAR / 2,
      borderWidth: 2,
      borderColor: t.border,
      backgroundColor: t.bg,
      overflow: 'hidden',
      marginRight: 12,
    },
    avatar: { width: '100%', height: '100%' },
    userInfo: { flex: 1 },
    userName: { fontSize: 16, fontWeight: '800', color: t.text },

    actionsRow: { marginTop: 6, flexDirection: 'row', alignItems: 'center', gap: 8 },

    // Empty / Loading
    emptyWrap: { alignItems: 'center', marginTop: 40 },
    emptyText: { color: t.textSecondary },
    loadingWrap: {
      flex: 1,
      backgroundColor: t.bg,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
}

export default SearchFriends;
