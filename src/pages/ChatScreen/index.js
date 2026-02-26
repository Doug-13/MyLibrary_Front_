// screens/ChatScreen/index.js
import React, { useContext, useEffect, useMemo, useRef, useState, useCallback, memo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Image,
  TouchableOpacity,
  RefreshControl,
  Pressable,
  TextInput,
  InteractionManager,
  Keyboard,
  StatusBar,
  useWindowDimensions,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Ionicons from 'react-native-vector-icons/Ionicons';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { AuthContext } from '../../../context/AuthContext.js';
import { ThemeContext } from '../../../context/ThemeContext.js';
import { API_BASE_URL } from '../../config/api.js';

// ✅ componente reutilizável
import FollowButton from '../../components/FolowButton.js';

// ✅ AdMob
import { BannerAd, BannerAdSize, TestIds } from 'react-native-google-mobile-ads';

// ---------- Utils ----------
const normalize = (s = '') =>
  s.toString().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const toHttps = (u) => (u ? String(u).trim().replace('http://', 'https://') : u);

const timeAgo = (dateStr) => {
  const d = new Date(dateStr);
  const diff = Math.max(0, Date.now() - d.getTime());
  const m = Math.floor(diff / 60000);
  if (m < 1) return 'agora';
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} h`;
  const dys = Math.floor(h / 24);
  return `${dys} d`;
};

// Helper: garante status consistente mesmo quando o backend não projeta status
const coerceStatus = (n) => {
  if (n?.status === 'read' || n?.status === 'unread') return n.status;
  return n?.read_at ? 'read' : 'unread';
};

// ---------- Read cache (local) ----------
const readKeyForUser = (userId) => `mylibrary/readNotifications/${userId}`;

async function loadReadSet(userId) {
  try {
    const raw = await AsyncStorage.getItem(readKeyForUser(userId));
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return new Set(Array.isArray(arr) ? arr : []);
  } catch {
    return new Set();
  }
}

async function saveReadSet(userId, set) {
  try {
    await AsyncStorage.setItem(readKeyForUser(userId), JSON.stringify([...set]));
  } catch {}
}

// ---------- Item memoizado ----------
const NotificationItem = memo(function NotificationItem({
  item,
  status,
  isUnread,
  onPress,
  onFollowChange,
  onAfterFollowChange,
  onAcceptLoan,
  onDeclineLoan,
  theme,
  isDark,
  styles, // ✅ recebe styles responsivos
}) {
  const isBook = item.messageType === 'bookAdded';
  const isFollower = item.messageType === 'newFollower';
  const isLoan = item.messageType === 'loanRequest';

  const softTile = isDark ? 'rgba(255,255,255,0.06)' : '#F1F5F9';
  const unreadBg = isDark ? 'rgba(78,140,255,0.12)' : '#F8FAFF';
  const unreadBorder = isDark ? 'rgba(78,140,255,0.45)' : '#93C5FD';

  const avatarUri = item.foto_perfil ? toHttps(item.foto_perfil) : null;
  const bookUri = item.imageBook ? toHttps(item.imageBook) : null;

  return (
    <Pressable
      style={[
        styles.card,
        { backgroundColor: theme.card, borderColor: theme.border },
        isUnread && { backgroundColor: unreadBg, borderColor: unreadBorder },
      ]}
      onPress={onPress}
    >
      {/* Avatar */}
      <View style={styles.avatarWrap}>
        <Image
          source={avatarUri ? { uri: avatarUri } : require('../../../assets/perfilLendo.png')}
          style={[styles.avatar, { backgroundColor: softTile }]}
        />
        {isUnread && (
          <View
            style={[
              styles.unreadDot,
              { backgroundColor: theme.secondary, borderColor: theme.card },
            ]}
          />
        )}
      </View>

      {/* Conteúdo */}
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={styles.titleRow}>
          <View style={[styles.typeChip, { backgroundColor: softTile, borderColor: theme.border }]}>
            {isBook ? (
              <Ionicons name="book" size={12} color={theme.text} />
            ) : isLoan ? (
              <MaterialIcons name="swap-horiz" size={14} color={theme.text} />
            ) : (
              <Ionicons name="person-add" size={12} color={theme.text} />
            )}
            <Text style={[styles.typeChipTxt, { color: theme.text }]} numberOfLines={1}>
              {isBook ? 'Livro' : isLoan ? 'Empréstimo' : 'Seguidor'}
            </Text>
          </View>

          <Text style={[styles.timeTxt, { color: theme.textSecondary }]} numberOfLines={1}>
            {timeAgo(item.created_at)}
          </Text>
        </View>

        <Text style={[styles.titleTxt, { color: theme.text }]} numberOfLines={2}>
          {item.messageType === 'newFollower'
            ? `${item.nome_completo} começou a te seguir!`
            : item.messageType === 'loanRequest'
              ? `${item.nome_completo} solicitou emprestado "${item.titleBook ?? 'seu livro'}".`
              : `${item.nome_completo} adicionou um novo livro`}
        </Text>

        {item.titleBook ? (
          <Text style={[styles.subtitleTxt, { color: theme.textSecondary }]} numberOfLines={1}>
            Livro: {item.titleBook}
          </Text>
        ) : null}

        {isLoan && <View style={styles.buttonsRow}>{/* botões se reativar */}</View>}
      </View>

      {/* Trailing */}
      <View style={styles.trailing}>
        {(isBook || isLoan) && bookUri ? (
          <Image source={{ uri: bookUri }} style={[styles.bookThumb, { backgroundColor: softTile }]} />
        ) : null}

        {isFollower ? (
          <FollowButton
            targetUserId={item.user_id}
            value={!!status?.isFollowing}
            onChange={onFollowChange}
            onAfterChange={onAfterFollowChange}
            size="sm"
          />
        ) : null}
      </View>
    </Pressable>
  );
});

// ✅ “Item” de anúncio (para inserir no meio da FlatList)
const AdItem = memo(function AdItem({ styles }) {
  return (
    <View style={styles.adItemWrap}>
      <BannerAd
        unitId={__DEV__ ? TestIds.BANNER : 'ca-app-pub-2953229202202425/6587143312'}
        size={BannerAdSize.LARGE_BANNER}
        requestOptions={{ requestNonPersonalizedAdsOnly: true }}
        onAdLoaded={() => console.log('[AdMob] ChatScreen mid loaded')}
        onAdFailedToLoad={(e) => console.log('[AdMob] ChatScreen mid failed:', e)}
      />
    </View>
  );
});

// ✅ Rodapé fixo (opcional)
const AdFooter = memo(function AdFooter({ styles }) {
  return (
    <View style={styles.adFooter}>
      <BannerAd
        unitId={__DEV__ ? TestIds.BANNER : 'ca-app-pub-2953229202202425/6587143312'}
        size={BannerAdSize.BANNER}
        requestOptions={{ requestNonPersonalizedAdsOnly: true }}
        onAdLoaded={() => console.log('[AdMob] ChatScreen footer loaded')}
        onAdFailedToLoad={(e) => console.log('[AdMob] ChatScreen footer failed:', e)}
      />
    </View>
  );
});

// ---------- Tela ----------
export default function ChatScreen() {
  const { userMongoId } = useContext(AuthContext);
  const { theme, navTheme } = useContext(ThemeContext);
  const isDark = !!navTheme?.dark;
  const navigation = useNavigation();
  const { width } = useWindowDimensions();

  const styles = useMemo(() => mkStyles(theme, isDark, width), [theme, isDark, width]);
  const onPrimary = theme?.newText ?? '#111827';

  const [notifications, setNotifications] = useState([]);
  const [followStatus, setFollowStatus] = useState({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // ✅ anúncios
  const [showAdMid, setShowAdMid] = useState(true);       // anúncio “no meio”
  const [showAdFooter, setShowAdFooter] = useState(false); // rodapé fixo

  // Busca / Filtros
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [filter, setFilter] = useState('all'); // all | unread | followers | books | loans

  // caches
  const fetchedUsersRef = useRef(new Set());
  const cacheRef = useRef({});
  const pendingRef = useRef(new Set());
  const mounted = useRef(true);

  // ids lidos localmente (persistidos em AsyncStorage)
  const [readSet, setReadSet] = useState(new Set());
  const markingSetRef = useRef(new Set());

  // debounce
  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query.trim()), 300);
    return () => clearTimeout(t);
  }, [query]);

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      (async () => {
        const set = await loadReadSet(userMongoId);
        if (alive) setReadSet(set);
      })();
      return () => {
        alive = false;
      };
    }, [userMongoId])
  );

  // --------- API: Notificações ---------
  const fetchNotifications = useCallback(async () => {
    try {
      if (!refreshing) setLoading(true);

      const res = await fetch(
        `${API_BASE_URL}/notifications/${userMongoId}/all-friends-notifications`
      );
      const data = await res.json();

      const dateLimit = new Date();
      dateLimit.setDate(dateLimit.getDate() - 200);

      const normalized = (Array.isArray(data) ? data : []).map((it) => {
        const base = { ...it, status: coerceStatus(it) };
        if (readSet.has(it._id)) {
          base.status = 'read';
          base.read_at = base.read_at ?? new Date().toISOString();
        }
        return base;
      });

      const filtered = normalized
        .filter((it) => new Date(it.created_at) >= dateLimit)
        .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

      InteractionManager.runAfterInteractions(() => {
        if (!mounted.current) return;

        setNotifications(filtered);

        if (navigation?.isFocused?.()) {
          const idsToAdd = filtered
            .filter((n) => coerceStatus(n) === 'unread' && !readSet.has(n._id))
            .map((n) => n._id);

          if (idsToAdd.length) {
            setReadSet((prev) => {
              const next = new Set(prev);
              idsToAdd.forEach((id) => next.add(id));
              saveReadSet(userMongoId, next);
              return next;
            });

            setNotifications((prev) =>
              prev.map((n) =>
                idsToAdd.includes(n._id)
                  ? { ...n, status: 'read', read_at: n.read_at ?? new Date().toISOString() }
                  : n
              )
            );
          }
        }
      });
    } catch (e) {
      console.log('Erro ao buscar notificações:', e?.message ?? e);
    } finally {
      if (!mounted.current) return;
      setLoading(false);
      setRefreshing(false);
    }
  }, [userMongoId, refreshing, readSet, navigation]);

  useFocusEffect(
    useCallback(() => {
      mounted.current = true;
      fetchNotifications();
      return () => {
        mounted.current = false;
      };
    }, [fetchNotifications])
  );

  // --------- API: Follow status (com cache/lote) ---------
  const getFollowStatus = useCallback(
    async (userId) => {
      if (cacheRef.current[userId]) return cacheRef.current[userId];
      if (pendingRef.current.has(userId)) {
        return new Promise((resolve) => {
          const iv = setInterval(() => {
            if (cacheRef.current[userId]) {
              clearInterval(iv);
              resolve(cacheRef.current[userId]);
            }
          }, 100);
        });
      }

      pendingRef.current.add(userId);
      try {
        const res = await fetch(
          `${API_BASE_URL}/connections/${userMongoId}/follow-status/${userId}`
        );
        const data = await res.json();
        cacheRef.current[userId] = data;
        return data;
      } catch (e) {
        console.log('Erro status follow:', e?.message ?? e);
        return null;
      } finally {
        pendingRef.current.delete(userId);
      }
    },
    [userMongoId]
  );

  // Lote para novos seguidores
  useEffect(() => {
    const newUsers = notifications
      .filter((it) => it.messageType === 'newFollower')
      .map((it) => it.user_id)
      .filter(Boolean);

    const unique = Array.from(new Set(newUsers))
      .filter((id) => !fetchedUsersRef.current.has(id))
      .filter((id) => !cacheRef.current[id]);

    if (!unique.length) return;

    unique.forEach((id) => fetchedUsersRef.current.add(id));

    (async () => {
      const results = await Promise.all(unique.map(getFollowStatus));
      const updates = {};
      unique.forEach((id, i) => {
        if (results[i]) {
          updates[id] = results[i];
          cacheRef.current[id] = results[i];
        }
      });
      if (Object.keys(updates).length) {
        setFollowStatus((prev) => ({ ...prev, ...updates }));
      }
    })();
  }, [notifications, getFollowStatus]);

  // --------- Actions: marcar como lida ---------
  const markAsRead = useCallback(
    async (id) => {
      if (!id) return;
      if (markingSetRef.current.has(id)) return;

      const current = notifications.find((n) => n._id === id);
      if (current && coerceStatus(current) === 'read') return;

      setNotifications((prev) =>
        prev.map((n) =>
          n._id === id ? { ...n, status: 'read', read_at: n.read_at ?? new Date().toISOString() } : n
        )
      );
      markingSetRef.current.add(id);

      setReadSet((prev) => {
        const next = new Set(prev);
        next.add(id);
        saveReadSet(userMongoId, next);
        return next;
      });

      try {
        const res = await fetch(`${API_BASE_URL}/notifications/${id}/read`, { method: 'PUT' });
        if (!res.ok) {
          setNotifications((prev) => prev.map((n) => (n._id === id ? { ...n, status: 'unread' } : n)));
          setReadSet((prev) => {
            const next = new Set(prev);
            next.delete(id);
            saveReadSet(userMongoId, next);
            return next;
          });
        }
      } catch (e) {
        console.log('Erro marcar como lida:', e?.message ?? e);
        setNotifications((prev) => prev.map((n) => (n._id === id ? { ...n, status: 'unread' } : n)));
        setReadSet((prev) => {
          const next = new Set(prev);
          next.delete(id);
          saveReadSet(userMongoId, next);
          return next;
        });
      } finally {
        markingSetRef.current.delete(id);
      }
    },
    [notifications, userMongoId]
  );

  // Handlers FollowButton
  const onFollowChangeFactory = useCallback(
    (targetUserId) => (isFollowing) => {
      setFollowStatus((prev) => {
        const updated = {
          ...prev,
          [targetUserId]: { ...(prev[targetUserId] || {}), isFollowing },
        };
        cacheRef.current[targetUserId] = updated[targetUserId];
        return updated;
      });
    },
    []
  );

  const onAfterFollowChange = useCallback(() => {}, []);

  const handleAcceptLoan = useCallback(
    async (request) => {
      try {
        markAsRead(request._id);
      } catch (e) {
        console.log('Erro aceitar empréstimo:', e?.message ?? e);
      }
    },
    [markAsRead]
  );

  const handleDeclineLoan = useCallback(
    async (request) => {
      try {
        markAsRead(request._id);
      } catch (e) {
        console.log('Erro recusar empréstimo:', e?.message ?? e);
      }
    },
    [markAsRead]
  );

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchNotifications();
  }, [fetchNotifications]);

  // --------- Filtro/Busca em memória ---------
  const filteredListRaw = useMemo(() => {
    let list = notifications;

    if (filter === 'unread') list = list.filter((n) => coerceStatus(n) === 'unread');
    if (filter === 'followers') list = list.filter((n) => n.messageType === 'newFollower');
    if (filter === 'books') list = list.filter((n) => n.messageType === 'bookAdded');
    if (filter === 'loans') list = list.filter((n) => n.messageType === 'loanRequest');

    const q = normalize(debouncedQuery);
    if (q) {
      list = list.filter((n) => {
        const name = normalize(n.nome_completo || '');
        const book = normalize(n.titleBook || '');
        return name.includes(q) || book.includes(q);
      });
    }
    return list;
  }, [notifications, filter, debouncedQuery]);

  // ✅ Lista final com “item” de anúncio inserido
  const filteredList = useMemo(() => {
    if (!showAdMid) return filteredListRaw;
    if (!Array.isArray(filteredListRaw) || filteredListRaw.length < 4) return filteredListRaw;

    const ad = { __type: 'ad', _id: 'ad-mid-1' };

    // evita duplicar
    if (filteredListRaw.some((x) => x?.__type === 'ad')) return filteredListRaw;

    const copy = [...filteredListRaw];
    copy.splice(3, 0, ad); // após o 3º item
    return copy;
  }, [filteredListRaw, showAdMid]);

  // --------- Renderers ----------
  const renderItem = useCallback(
    ({ item }) => {
      // ✅ Render de anúncio
      if (item?.__type === 'ad') {
        return <AdItem styles={styles} />;
      }

      const status = followStatus[item.user_id];
      const unread = coerceStatus(item) === 'unread';

      const onPress = async () => {
        Keyboard.dismiss();
        if (unread) markAsRead(item._id);

        const img1 = item.imageBook ? toHttps(item.imageBook) : null;
        const img2 = item.foto_perfil ? toHttps(item.foto_perfil) : null;

        if (img1) {
          try { await Image.prefetch(img1); } catch {}
        }
        if (img2) {
          try { await Image.prefetch(img2); } catch {}
        }

        if (item.messageType === 'newFollower') {
          navigation.navigate('FriendsProfile', { friendId: item.user_id });
        }
      };

      const onFollowChange = onFollowChangeFactory(item.user_id);
      const onAcceptLoan = () => handleAcceptLoan(item);
      const onDeclineLoan = () => handleDeclineLoan(item);

      return (
        <NotificationItem
          item={item}
          status={status}
          isUnread={unread}
          onPress={onPress}
          onFollowChange={onFollowChange}
          onAfterFollowChange={onAfterFollowChange}
          onAcceptLoan={onAcceptLoan}
          onDeclineLoan={onDeclineLoan}
          theme={theme}
          isDark={isDark}
          styles={styles}
        />
      );
    },
    [
      styles,
      followStatus,
      markAsRead,
      navigation,
      onFollowChangeFactory,
      handleAcceptLoan,
      handleDeclineLoan,
      theme,
      isDark,
      onAfterFollowChange,
    ]
  );

  // Auto “marcar como lida” ao ficar visível ≥ 60%
  const onViewableItemsChanged = useRef(({ viewableItems }) => {
    for (const vi of viewableItems) {
      const it = vi.item;
      // ✅ não tenta marcar anúncio como lido
      if (it?.__type === 'ad') continue;

      if (it && coerceStatus(it) === 'unread') {
        markAsRead(it._id);
      }
    }
  }).current;

  const viewabilityConfig = useRef({
    itemVisiblePercentThreshold: 60,
    minimumViewTime: 250,
  }).current;

  const ListEmpty = () => (
    <View style={styles.emptyWrap}>
      <Image
        source={require('../../../assets/emptyLibrary.jpg')}
        style={styles.emptyImg}
        resizeMode="contain"
      />
      <Text style={[styles.emptyTitle, { color: theme.text }]}>Nada por aqui</Text>
      <Text style={[styles.emptyMsg, { color: theme.textSecondary }]}>Sem mensagens recentes.</Text>
    </View>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.bg }]} edges={['top', 'bottom']}>
      <StatusBar
        translucent={false}
        backgroundColor={theme.primary}
        barStyle={isDark ? 'light-content' : 'dark-content'}
      />

      {/* Top bar */}
      <View style={[styles.topBar, { backgroundColor: theme.primary }]}>
        <TouchableOpacity
          style={[
            styles.iconBtn,
            { backgroundColor: isDark ? 'rgba(0,0,0,0.15)' : 'rgba(0,0,0,0.05)' },
          ]}
          onPress={() => navigation.goBack()}
          accessibilityLabel="Voltar"
        >
          <Ionicons name="chevron-back" size={22} color={onPrimary} />
        </TouchableOpacity>

        <Text style={[styles.headerTitle, { color: onPrimary }]} numberOfLines={1}>
          Mensagens
        </Text>

        <View style={{ width: 44 }} />
      </View>

      {/* Busca */}
      <View style={[styles.searchWrap, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <Ionicons name="search" size={18} color={theme.textSecondary} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Buscar por nome ou livro…"
          placeholderTextColor={theme.label}
          style={[styles.searchInput, { color: theme.text }]}
          returnKeyType="search"
        />
        {query.length > 0 && (
          <TouchableOpacity onPress={() => setQuery('')} accessibilityLabel="Limpar busca">
            <Ionicons name="close-circle" size={18} color={theme.label} />
          </TouchableOpacity>
        )}
      </View>

      {/* Chips de filtro */}
      <View style={styles.filters}>
        <FilterChip
          label="Todos"
          count={notifications.length}
          active={filter === 'all'}
          onPress={() => setFilter('all')}
          theme={theme}
          styles={styles}
        />
        <FilterChip
          label="Não lidas"
          count={notifications.filter((n) => coerceStatus(n) === 'unread').length}
          active={filter === 'unread'}
          onPress={() => setFilter('unread')}
          theme={theme}
          styles={styles}
        />
        <FilterChip
          label="Seguidores"
          count={notifications.filter((n) => n.messageType === 'newFollower').length}
          active={filter === 'followers'}
          onPress={() => setFilter('followers')}
          theme={theme}
          styles={styles}
        />
        <FilterChip
          label="Livros"
          count={notifications.filter((n) => n.messageType === 'bookAdded').length}
          active={filter === 'books'}
          onPress={() => setFilter('books')}
          theme={theme}
          styles={styles}
        />
        <FilterChip
          label="Empréstimos"
          count={notifications.filter((n) => n.messageType === 'loanRequest').length}
          active={filter === 'loans'}
          onPress={() => setFilter('loans')}
          theme={theme}
          styles={styles}
        />
      </View>

      {/* Lista */}
      <FlatList
        data={filteredList}
        keyExtractor={(item) => (item?.__type === 'ad' ? item._id : item._id)}
        renderItem={renderItem}
        contentContainerStyle={[
          styles.listContent,
          showAdFooter ? { paddingBottom: 24 + 60 } : null,
        ]}
        ListEmptyComponent={!loading ? ListEmpty : null}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={theme.primary}
            colors={[theme.primary]}
          />
        }
        initialNumToRender={10}
        windowSize={10}
        maxToRenderPerBatch={10}
        updateCellsBatchingPeriod={40}
        removeClippedSubviews={Platform.OS === 'android'}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={viewabilityConfig}
      />

      {/* ✅ Rodapé fixo (se quiser ligar) */}
      {showAdFooter && <AdFooter styles={styles} />}
    </SafeAreaView>
  );
}

/* ---------- Chip reutilizável (responsivo) ---------- */
function FilterChip({ label, count, active, onPress, theme, styles }) {
  return (
    <Pressable
      style={[
        styles.chip,
        { backgroundColor: theme.card, borderColor: theme.border },
        active && { backgroundColor: theme.primary, borderColor: theme.primary },
      ]}
      onPress={onPress}
    >
      <Text style={[styles.chipTxt, { color: theme.text }, active && { color: '#111827' }]} numberOfLines={1}>
        {label}
      </Text>
      <View style={[styles.badge, { backgroundColor: theme.border }, active && styles.badgeActive]}>
        <Text style={styles.badgeTxt}>{count}</Text>
      </View>
    </Pressable>
  );
}

/* ---------- Styles (responsivos) ---------- */
function mkStyles(theme, isDark, width) {
  const isSmall = width < 360;

  return StyleSheet.create({
    container: { flex: 1 },

    topBar: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: isSmall ? 10 : 14,
      paddingVertical: isSmall ? 8 : 10,
      gap: 12,
    },
    iconBtn: {
      width: isSmall ? 40 : 44,
      height: isSmall ? 40 : 44,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    headerTitle: {
      flex: 1,
      textAlign: 'center',
      fontSize: isSmall ? 18 : 20,
      fontWeight: '800',
    },

    searchWrap: {
      marginTop: 8,
      marginHorizontal: isSmall ? 12 : 16,
      marginBottom: 6,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      borderWidth: 1,
      borderRadius: 14,
      paddingHorizontal: 12,
      paddingVertical: isSmall ? 8 : 10,
    },
    searchInput: { flex: 1, fontSize: 14, paddingVertical: 0 },

    filters: {
      flexDirection: 'row',
      gap: 8,
      paddingHorizontal: isSmall ? 12 : 16,
      paddingVertical: 8,
      flexWrap: 'wrap',
    },
    chip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      borderWidth: 1,
      paddingHorizontal: isSmall ? 10 : 12,
      paddingVertical: 8,
      borderRadius: 999,
      maxWidth: '100%',
    },
    chipTxt: { fontWeight: '700', fontSize: isSmall ? 12 : 13 },
    badge: {
      minWidth: 22,
      height: 22,
      borderRadius: 11,
      paddingHorizontal: 6,
      alignItems: 'center',
      justifyContent: 'center',
    },
    badgeActive: { backgroundColor: '#111827' },
    badgeTxt: { color: '#fff', fontSize: 12, fontWeight: '800' },

    listContent: {
      padding: isSmall ? 12 : 16,
      paddingBottom: 24,
    },

    card: {
      borderRadius: 16,
      padding: isSmall ? 10 : 12,
      marginBottom: 10,
      flexDirection: 'row',
      gap: isSmall ? 10 : 12,
      alignItems: 'center',
      borderWidth: 1,
      elevation: 2,
      shadowColor: '#000',
      shadowOpacity: 0.06,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 4 },
    },

    avatarWrap: { position: 'relative' },
    avatar: {
      width: isSmall ? 44 : 52,
      height: isSmall ? 44 : 52,
      borderRadius: isSmall ? 22 : 26,
    },
    unreadDot: {
      position: 'absolute',
      right: -2,
      top: -2,
      width: 12,
      height: 12,
      borderRadius: 6,
      borderWidth: 2,
    },

    titleRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: 8,
    },
    typeChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 999,
      borderWidth: 1,
      maxWidth: isSmall ? 140 : 200,
    },
    typeChipTxt: { fontSize: 11, fontWeight: '800' },
    timeTxt: { fontSize: 11 },

    titleTxt: { fontSize: isSmall ? 13 : 14, fontWeight: '800', marginTop: 6 },
    subtitleTxt: { fontSize: 12, marginTop: 2 },

    buttonsRow: {
      flexDirection: 'row',
      gap: 8,
      marginTop: 10,
      flexWrap: 'wrap',
    },
    actionBtn: {
      paddingVertical: 8,
      paddingHorizontal: 14,
      borderRadius: 999,
    },
    actionBtnTxt: { color: '#fff', fontSize: 12, fontWeight: '800' },

    trailing: {
      alignItems: 'flex-end',
      justifyContent: 'center',
      gap: 8,
      marginLeft: 8,
      minWidth: isSmall ? 54 : 64,
    },
    bookThumb: {
      width: isSmall ? 40 : 48,
      height: isSmall ? 54 : 64,
      borderRadius: 6,
    },

    emptyWrap: { alignItems: 'center', paddingTop: 40, paddingHorizontal: 24 },
    emptyImg: { width: isSmall ? 160 : 200, height: isSmall ? 160 : 200, marginBottom: 8 },
    emptyTitle: { fontSize: 18, fontWeight: '800' },
    emptyMsg: { fontSize: 14, textAlign: 'center' },

    // ✅ anúncio no meio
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
}
