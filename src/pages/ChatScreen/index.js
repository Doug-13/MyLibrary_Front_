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
  SafeAreaView,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Ionicons from 'react-native-vector-icons/Ionicons';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { AuthContext } from '../../../context/AuthContext.js';
import { ThemeContext } from '../../../context/ThemeContext.js';
import { API_BASE_URL } from '../../config/api.js';

// ✅ componente reutilizável
import FollowButton from '../../components/FolowButton.js';

// ---------- Utils ----------
const normalize = (s = '') => s.toString().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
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

/** Carrega o Set de ids lidos para o usuário */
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

/** Persiste o Set */
async function saveReadSet(userId, set) {
  try {
    await AsyncStorage.setItem(readKeyForUser(userId), JSON.stringify([...set]));
  } catch { }
}

// ---------- Item memoizado ----------
const NotificationItem = memo(function NotificationItem({
  item,
  status,
  isUnread,
  onPress,
  onFollowChange,       // atualiza estado local quando FollowButton muda
  onAfterFollowChange,  // callback pós-ação (opcional)
  onAcceptLoan,
  onDeclineLoan,
  theme,
  isDark,
}) {
  const isBook = item.messageType === 'bookAdded';
  const isFollower = item.messageType === 'newFollower';
  const isLoan = item.messageType === 'loanRequest';

  const softTile = isDark ? 'rgba(255,255,255,0.06)' : '#F1F5F9';
  const unreadBg = isDark ? 'rgba(78,140,255,0.12)' : '#F8FAFF';
  const unreadBorder = isDark ? 'rgba(78,140,255,0.45)' : '#93C5FD';

  return (
    <Pressable
      style={[
        styles.card,
        { backgroundColor: theme.card, borderColor: theme.border },
        isUnread && [{ backgroundColor: unreadBg, borderColor: unreadBorder }],
      ]}
      onPress={onPress}
    >
      {/* Avatar */}
      <View style={styles.avatarWrap}>
        <Image
          source={item.foto_perfil ? { uri: item.foto_perfil } : require('../../../assets/perfilLendo.png')}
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

      {/* Conteúdo (texto + ações de empréstimo) */}
      <View style={{ flex: 1 }}>
        <View style={styles.titleRow}>
          <View
            style={[
              styles.typeChip,
              { backgroundColor: softTile, borderColor: theme.border },
            ]}
          >
            {isBook ? (
              <Ionicons name="book" size={12} color={theme.text} />
            ) : isLoan ? (
              <MaterialIcons name="swap-horiz" size={14} color={theme.text} />
            ) : (
              <Ionicons name="person-add" size={12} color={theme.text} />
            )}
            <Text style={[styles.typeChipTxt, { color: theme.text }]}>
              {isBook ? 'Livro' : isLoan ? 'Empréstimo' : 'Seguidor'}
            </Text>
          </View>

          <Text style={[styles.timeTxt, { color: theme.textSecondary }]}>{timeAgo(item.created_at)}</Text>
        </View>

        <Text style={[styles.titleTxt, { color: theme.text }]} numberOfLines={2}>
          {isFollower
            ? `${item.nome_completo} começou a te seguir!`
            : isLoan
              ? `${item.nome_completo} solicitou emprestado "${item.titleBook ?? 'seu livro'}".`
              : `${item.nome_completo} adicionou um novo livro`}
        </Text>

        {item.titleBook ? (
          <Text style={[styles.subtitleTxt, { color: theme.textSecondary }]} numberOfLines={1}>
            Livro: {item.titleBook}
          </Text>
        ) : null}

        {isLoan && (
          <View style={styles.buttonsRow}>
            {/* Botões de aceitar/recusar (opcionais) */}
            {/* <TouchableOpacity
              style={[styles.actionBtn, { backgroundColor: '#111827' }]}
              onPress={onAcceptLoan}
              accessibilityLabel="Aceitar solicitação de empréstimo"
            >
              <Text style={styles.actionBtnTxt}>Aceitar</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.actionBtn, { backgroundColor: '#DC2626' }]}
              onPress={onDeclineLoan}
              accessibilityLabel="Recusar solicitação de empréstimo"
            >
              <Text style={styles.actionBtnTxt}>Recusar</Text>
            </TouchableOpacity> */}
          </View>
        )}
      </View>

      {/* Trailing (thumbnail ou botão seguir) */}
      <View style={styles.trailing}>
        {(isBook || isLoan) && item.imageBook ? (
          <Image source={{ uri: item.imageBook }} style={[styles.bookThumb, { backgroundColor: softTile }]} />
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

// ---------- Tela ----------
export default function ChatScreen() {
  const { userMongoId } = useContext(AuthContext);
  const { theme, navTheme } = useContext(ThemeContext);
  const isDark = navTheme.dark;
  const navigation = useNavigation();

  const [notifications, setNotifications] = useState([]);
  const [followStatus, setFollowStatus] = useState({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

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

  // ids que estão sendo marcados como lidos (evita chamadas duplicadas)
  const markingSetRef = useRef(new Set());

  // debounce
  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query.trim()), 300);
    return () => clearTimeout(t);
  }, [query]);

  // Carrega cache local ao focar a tela ou trocar de usuário
  useFocusEffect(
    useCallback(() => {
      let alive = true;
      (async () => {
        const set = await loadReadSet(userMongoId);
        if (alive) setReadSet(set);
      })();
      return () => { alive = false; };
    }, [userMongoId])
  );

  // --------- API: Notificações ---------
  const fetchNotifications = useCallback(async () => {
    try {
      if (!refreshing) setLoading(true);
      const res = await fetch(`${API_BASE_URL}/notifications/${userMongoId}/all-friends-notifications`);
      const data = await res.json();

      // filtra últimos 200 dias e ordena
      const dateLimit = new Date();
      dateLimit.setDate(dateLimit.getDate() - 200);

      const normalized = (Array.isArray(data) ? data : []).map((it) => {
        const base = { ...it, status: coerceStatus(it) };
        // Se localmente já foi lida, força status para 'read'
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

        // 1) define a lista que acabou de chegar
        setNotifications(filtered);

        // 2) Se a tela está focada, concilia tudo como lido localmente (sem tocar no back)
        if (navigation?.isFocused?.()) {
          const idsToAdd = filtered
            .filter((n) => coerceStatus(n) === 'unread' && !readSet.has(n._id))
            .map((n) => n._id);

          if (idsToAdd.length) {
            // atualiza cache local
            setReadSet((prev) => {
              const next = new Set(prev);
              idsToAdd.forEach((id) => next.add(id));
              saveReadSet(userMongoId, next);
              return next;
            });
            // ajusta UI imediatamente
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
      return () => { mounted.current = false; };
    }, [fetchNotifications])
  );

  // --------- API: Follow status (com cache/lote) ---------
  const getFollowStatus = useCallback(async (userId) => {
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
      const res = await fetch(`${API_BASE_URL}/connections/${userMongoId}/follow-status/${userId}`);
      const data = await res.json();
      cacheRef.current[userId] = data;
      return data;
    } catch (e) {
      console.log('Erro status follow:', e?.message ?? e);
      return null;
    } finally {
      pendingRef.current.delete(userId);
    }
  }, [userMongoId]);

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
  const markAsRead = useCallback(async (id) => {
    if (!id) return;
    if (markingSetRef.current.has(id)) return; // evita duplicar
    // Se já está lida no estado, não chama a API
    const current = notifications.find((n) => n._id === id);
    if (current && coerceStatus(current) === 'read') return;

    // Optimistic update
    setNotifications((prev) =>
      prev.map((n) =>
        n._id === id ? { ...n, status: 'read', read_at: n.read_at ?? new Date().toISOString() } : n
      )
    );
    markingSetRef.current.add(id);

    // grava localmente
    setReadSet((prev) => {
      const next = new Set(prev);
      next.add(id);
      // persiste assíncrono
      saveReadSet(userMongoId, next);
      return next;
    });

    try {
      // compatível com seu backend
      const res = await fetch(`${API_BASE_URL}/notifications/${id}/read`, { method: 'PUT' });
      if (!res.ok) {
        // rollback simples se falhar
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
  }, [notifications, userMongoId]);

  // Handlers FollowButton
  const onFollowChangeFactory = useCallback((targetUserId) => (isFollowing) => {
    setFollowStatus((prev) => {
      const updated = { ...prev, [targetUserId]: { ...(prev[targetUserId] || {}), isFollowing } };
      cacheRef.current[targetUserId] = updated[targetUserId];
      return updated;
    });
  }, []);

  const onAfterFollowChange = useCallback(() => {
    // opcional: recarregar notificações ou métricas
    // fetchNotifications();
  }, []);

  const handleAcceptLoan = useCallback(async (request) => {
    try {
      // chamada real aqui, se necessário; mantido otimista:
      markAsRead(request._id);
    } catch (e) {
      console.log('Erro aceitar empréstimo:', e?.message ?? e);
    }
  }, [markAsRead]);

  const handleDeclineLoan = useCallback(async (request) => {
    try {
      // chamada real aqui, se necessário; mantido otimista:
      markAsRead(request._id);
    } catch (e) {
      console.log('Erro recusar empréstimo:', e?.message ?? e);
    }
  }, [markAsRead]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchNotifications();
  }, [fetchNotifications]);

  // --------- Filtro/Busca em memória ---------
  const filteredList = useMemo(() => {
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

  // --------- Renderers ----------
  const renderItem = useCallback(
    ({ item }) => {
      const status = followStatus[item.user_id];
      const unread = coerceStatus(item) === 'unread';

      const onPress = async () => {
        if (unread) markAsRead(item._id);
        if (item.imageBook) { try { await Image.prefetch(item.imageBook); } catch { } }
        if (item.foto_perfil) { try { await Image.prefetch(item.foto_perfil); } catch { } }

        if (item.messageType === 'newFollower') {
          navigation.navigate('FriendsProfile', { friendId: item.user_id });
        } else if (item.messageType === 'bookAdded') {
          // navigation.navigate('BooksView', { bookId: item.bookId });
        } else if (item.messageType === 'loanRequest') {
          // navigation.navigate('LoanRequestDetail', { requestId: item._id });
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
        />
      );
    },
    [followStatus, markAsRead, navigation, onFollowChangeFactory, handleAcceptLoan, handleDeclineLoan, theme, isDark, onAfterFollowChange]
  );

  // Auto “marcar como lida” ao ficar visível ≥ 60%
  const onViewableItemsChanged = useRef(({ viewableItems }) => {
    for (const vi of viewableItems) {
      const it = vi.item;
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
      <Image source={require('../../../assets/emptyLibrary.jpg')} style={styles.emptyImg} resizeMode="contain" />
      <Text style={[styles.emptyTitle, { color: theme.text }]}>Nada por aqui</Text>
      <Text style={[styles.emptyMsg, { color: theme.textSecondary }]}>Sem mensagens recentes.</Text>
    </View>
  );

  // ---------- UI ----------
  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.bg }]}>
      {/* Top bar */}
      <View style={[styles.topBar, { backgroundColor: theme.primary }]}>
        <TouchableOpacity
          style={[styles.iconBtn, { backgroundColor: isDark ? 'rgba(0,0,0,0.15)' : 'rgba(0,0,0,0.05)' }]}
          onPress={() => navigation.goBack()}
          accessibilityLabel="Voltar"
        >
          <Ionicons name="chevron-back" size={22} color={theme.newText} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: theme.newText }]}>Mensagens</Text>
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
        <Pressable
          style={[
            styles.chip,
            { backgroundColor: theme.card, borderColor: theme.border },
            filter === 'all' && { backgroundColor: theme.primary, borderColor: theme.primary },
          ]}
          onPress={() => setFilter('all')}
        >
          <Text style={[styles.chipTxt, { color: theme.text }, filter === 'all' && { color: '#111827' }]}>Todos</Text>
          <View style={[styles.badge, { backgroundColor: theme.border }, filter === 'all' && styles.badgeActive]}>
            <Text style={styles.badgeTxt}>{notifications.length}</Text>
          </View>
        </Pressable>

        <Pressable
          style={[
            styles.chip,
            { backgroundColor: theme.card, borderColor: theme.border },
            filter === 'unread' && { backgroundColor: theme.primary, borderColor: theme.primary },
          ]}
          onPress={() => setFilter('unread')}
        >
          <Text style={[styles.chipTxt, { color: theme.text }, filter === 'unread' && { color: '#111827' }]}>Não lidas</Text>
          <View style={[styles.badge, { backgroundColor: theme.border }, filter === 'unread' && styles.badgeActive]}>
            <Text style={styles.badgeTxt}>{notifications.filter(n => coerceStatus(n) === 'unread').length}</Text>
          </View>
        </Pressable>

        <Pressable
          style={[
            styles.chip,
            { backgroundColor: theme.card, borderColor: theme.border },
            filter === 'followers' && { backgroundColor: theme.primary, borderColor: theme.primary },
          ]}
          onPress={() => setFilter('followers')}
        >
          <Text style={[styles.chipTxt, { color: theme.text }, filter === 'followers' && { color: '#111827' }]}>Seguidores</Text>
          <View style={[styles.badge, { backgroundColor: theme.border }, filter === 'followers' && styles.badgeActive]}>
            <Text style={styles.badgeTxt}>{notifications.filter(n => n.messageType === 'newFollower').length}</Text>
          </View>
        </Pressable>

        <Pressable
          style={[
            styles.chip,
            { backgroundColor: theme.card, borderColor: theme.border },
            filter === 'books' && { backgroundColor: theme.primary, borderColor: theme.primary },
          ]}
          onPress={() => setFilter('books')}
        >
          <Text style={[styles.chipTxt, { color: theme.text }, filter === 'books' && { color: '#111827' }]}>Livros</Text>
          <View style={[styles.badge, { backgroundColor: theme.border }, filter === 'books' && styles.badgeActive]}>
            <Text style={styles.badgeTxt}>{notifications.filter(n => n.messageType === 'bookAdded').length}</Text>
          </View>
        </Pressable>

        <Pressable
          style={[
            styles.chip,
            { backgroundColor: theme.card, borderColor: theme.border },
            filter === 'loans' && { backgroundColor: theme.primary, borderColor: theme.primary },
          ]}
          onPress={() => setFilter('loans')}
        >
          <Text style={[styles.chipTxt, { color: theme.text }, filter === 'loans' && { color: '#111827' }]}>Empréstimos</Text>
          <View style={[styles.badge, { backgroundColor: theme.border }, filter === 'loans' && styles.badgeActive]}>
            <Text style={styles.badgeTxt}>{notifications.filter(n => n.messageType === 'loanRequest').length}</Text>
          </View>
        </Pressable>
      </View>

      {/* Lista */}
      <FlatList
        data={filteredList}
        keyExtractor={(item) => item._id}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={ListEmpty}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.primary} />}
        initialNumToRender={10}
        windowSize={10}
        removeClippedSubviews
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={viewabilityConfig}
      />
    </SafeAreaView>
  );
}

/* ---------- Estilos ---------- */
const styles = StyleSheet.create({
  container: { flex: 1 },

  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 12,
  },
  iconBtn: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, textAlign: 'center', fontSize: 20, fontWeight: '800' },

  searchWrap: {
    marginTop: 8,
    marginHorizontal: 16,
    marginBottom: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  searchInput: { flex: 1, fontSize: 14, paddingVertical: 0 },

  filters: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingVertical: 8, flexWrap: 'wrap' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999 },
  chipActive: {},
  chipTxt: { fontWeight: '600' },
  chipTxtActive: {},
  badge: { minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center' },
  badgeActive: { backgroundColor: '#111827' },
  badgeTxt: { color: '#fff', fontSize: 12, fontWeight: '700' },

  listContent: { padding: 16, paddingBottom: 24 },

  card: {
    borderRadius: 16,
    padding: 12,
    marginBottom: 10,
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
    borderWidth: 1,
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },

  avatarWrap: { position: 'relative' },
  avatar: { width: 52, height: 52, borderRadius: 26 },
  unreadDot: {
    position: 'absolute',
    right: -2,
    top: -2,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
  },

  titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  typeChip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999, borderWidth: 1 },
  typeChipTxt: { fontSize: 11, fontWeight: '700' },
  timeTxt: { fontSize: 11 },

  titleTxt: { fontSize: 14, fontWeight: '800', marginTop: 6 },
  subtitleTxt: { fontSize: 12, marginTop: 2 },

  // Linha de botões "Aceitar/Recusar" para empréstimo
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

  trailing: { alignItems: 'flex-end', gap: 8, marginLeft: 8 },
  bookThumb: { width: 48, height: 64, borderRadius: 6 },

  // Empty
  emptyWrap: { alignItems: 'center', paddingTop: 40, paddingHorizontal: 24 },
  emptyImg: { width: 200, height: 200, marginBottom: 8 },
  emptyTitle: { fontSize: 18, fontWeight: '800' },
  emptyMsg: { fontSize: 14, textAlign: 'center' },
});
