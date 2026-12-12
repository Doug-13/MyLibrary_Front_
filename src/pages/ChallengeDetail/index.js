import React, {
  useState,
  useContext,
  useMemo,
  useCallback,
  useRef,
  useEffect,
} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Alert,
  Pressable,
  StatusBar,
  Modal,
  TextInput,
  RefreshControl,
  Image,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import {
  useNavigation,
  useRoute,
  useFocusEffect,
} from '@react-navigation/native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import axios from 'axios';

import { ThemeContext } from '../../../context/ThemeContext.js';
import { AuthContext } from '../../../context/AuthContext.js';
import { API_BASE_URL } from '../../config/api.js';
import { useDarkMode } from '../../hooks/useDarkMode.js';
import { t as tr, getLocale } from '../../i18n';

const RADIUS = 14;
const SPACING = { xs: 4, sm: 8, md: 16, lg: 24 };

// ─── Helpers ──────────────────────────────────────────────────────────────────
const getChallengeTypeLabel = (type) => {
  if (type === 'group_reading') return tr('Leitura em grupo');
  if (type === 'books_per_month') return tr('Livros por mês');
  return tr('Desafio');
};
const getPostTypeLabel = (type) => {
  if (type === 'system') return tr('Sistema');
  if (type === 'review') return tr('Resenha');
  if (type === 'progress') return tr('Progresso');
  return tr('Comentário');
};
const formatDate = (value) => {
  if (!value) return '-';
  try { return new Date(value).toLocaleDateString(getLocale()); } catch { return '-'; }
};
const formatRelative = (value) => {
  if (!value) return '';
  try {
    const d = new Date(value);
    const diffMs = Date.now() - d.getTime();
    const diffMin = Math.floor(diffMs / 60000);
    const diffH = Math.floor(diffMs / 3600000);
    const diffD = Math.floor(diffMs / 86400000);
    if (diffMin < 1) return tr('agora');
    if (diffMin < 60) return `${diffMin}min`;
    if (diffH < 24) return `${diffH}h`;
    if (diffD < 7) return `${diffD}d`;
    return d.toLocaleDateString(getLocale());
  } catch { return ''; }
};
const normalizeId = (value) => {
  if (!value) return null;
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  if (typeof value === 'object') {
    const raw = value._id || value.id || value.userId || value.user_id ||
      value.participantId || value.authorId || value.createdBy ||
      value.createdById || value.ownerId || null;
    return raw ? String(raw) : null;
  }
  return null;
};
const isSameId = (a, b) => !!a && !!b && String(a) === String(b);
const extractDisplayName = (obj) => {
  if (!obj || typeof obj !== 'object') return null;
  return obj.nome_completo || obj.fullName || obj.name || obj.nome ||
    obj.primeiro_nome || obj.firstName || obj.username || obj.userName ||
    obj.participantName || obj.displayName || obj.authorName ||
    obj.createdByName || obj.ownerName || obj.postedByName || null;
};
const extractPhotoUrl = (obj) => {
  if (!obj || typeof obj !== 'object') return null;
  return obj.foto_perfil || obj.photoUrl || obj.photoURL || obj.avatar ||
    obj.avatarUrl || obj.profilePicture || obj.profile_picture ||
    obj.image || obj.imageUrl || obj.photo || obj.picture || null;
};
const getInitials = (name) => {
  if (!name) return '?';
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};
const extractArrayFromPayload = (payload, preferredKeys = []) => {
  if (Array.isArray(payload)) return payload;
  for (const key of preferredKeys) {
    if (Array.isArray(payload?.[key])) return payload[key];
  }
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.items)) return payload.items;
  if (Array.isArray(payload?.results)) return payload.results;
  return [];
};
const buildParticipantsLookup = (participants = []) => {
  const map = new Map();
  participants.forEach((p) => {
    const nested = p?.user || p?.participant || p?.profile || p?.owner || null;
    const name = extractDisplayName(p) || extractDisplayName(nested);
    const photo = extractPhotoUrl(p) || extractPhotoUrl(nested);
    const ids = [
      normalizeId(p?._id), normalizeId(p?.id),
      normalizeId(p?.userId), normalizeId(p?.user_id),
      normalizeId(p?.participantId), normalizeId(nested?._id),
      normalizeId(nested?.id), normalizeId(nested?.userId),
    ].filter(Boolean);
    ids.forEach((id) => {
      const ex = map.get(id) || {};
      map.set(id, { name: name || ex.name || null, photo: photo || ex.photo || null });
    });
  });
  return map;
};
const getUserMetaFromItem = (item, lookup, currentUserId, currentUserPhoto) => {
  if (!item) return { name: tr('Participante'), photo: null, isSystem: false };
  if (item.type === 'system') return { name: tr('Sistema'), photo: null, isSystem: true };
  const directName =
    item?.authorName || item?.createdByName || item?.ownerName || item?.postedByName ||
    item?.userName || item?.participantName || extractDisplayName(item) ||
    extractDisplayName(item?.user) || extractDisplayName(item?.author) ||
    extractDisplayName(item?.participant) || extractDisplayName(item?.profile) ||
    extractDisplayName(item?.owner) || extractDisplayName(item?.createdByUser) ||
    extractDisplayName(item?.createdByData);
  const directPhoto =
    extractPhotoUrl(item) || extractPhotoUrl(item?.user) || extractPhotoUrl(item?.author) ||
    extractPhotoUrl(item?.participant) || extractPhotoUrl(item?.profile) ||
    extractPhotoUrl(item?.owner) || extractPhotoUrl(item?.createdByUser) ||
    extractPhotoUrl(item?.createdByData);
  const ids = [
    normalizeId(item?.userId), normalizeId(item?.user_id),
    normalizeId(item?.participantId), normalizeId(item?.authorId),
    normalizeId(item?.createdBy), normalizeId(item?.createdById),
    normalizeId(item?.ownerId), normalizeId(item?.postedBy),
    normalizeId(item?.postedById), normalizeId(item?.user?._id),
    normalizeId(item?.user?.id), normalizeId(item?.user?.userId),
    normalizeId(item?.author?._id), normalizeId(item?.author?.id),
    normalizeId(item?.author?.userId), normalizeId(item?.participant?._id),
    normalizeId(item?.participant?.id), normalizeId(item?.participant?.userId),
    normalizeId(item?.owner?._id), normalizeId(item?.owner?.id),
    normalizeId(item?.createdByUser?._id), normalizeId(item?.createdByUser?.id),
    normalizeId(item?.createdByData?._id), normalizeId(item?.createdByData?.id),
  ].filter(Boolean);
  for (const id of ids) {
    if (currentUserId && isSameId(id, currentUserId))
      return { name: tr('Você'), photo: currentUserPhoto || directPhoto || null, isSystem: false };
    if (lookup.has(id)) {
      const p = lookup.get(id);
      return { name: directName || p?.name || tr('Participante'), photo: directPhoto || p?.photo || null, isSystem: false };
    }
  }
  return { name: directName || tr('Participante'), photo: directPhoto || null, isSystem: false };
};
const getChallengeOwnerId = (c) =>
  normalizeId(
    c?.ownerId || c?.creatorId || c?.createdBy || c?.userId ||
    c?.creator?._id || c?.creator?.id || c?.owner?._id || c?.owner?.id
  );

// ─── Tabs ─────────────────────────────────────────────────────────────────────
const TABS = [
  { key: 'feed', icon: 'chat-bubble-outline', label: 'Feed' },
  { key: 'info', icon: 'info-outline', label: 'Info' },
  { key: 'ranking', icon: 'leaderboard', label: 'Ranking' },
];

// ─── Componente principal ──────────────────────────────────────────────────────
const ChallengeDetail = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const insets = useSafeAreaInsets();

  const { challengeId } = route.params || {};
  const { userMongoId, foto_perfil: currentUserPhoto } = useContext(AuthContext);
  const { theme } = useContext(ThemeContext);
  const isDark = useDarkMode();

  const styles = useMemo(() => createStyles(theme, isDark), [theme, isDark]);

  const [challenge, setChallenge] = useState(null);
  const [ranking, setRanking] = useState([]);
  const [posts, setPosts] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState('feed');

  const [inviteModalVisible, setInviteModalVisible] = useState(false);
  const [inviteQuery, setInviteQuery] = useState('');
  const [inviteUsers, setInviteUsers] = useState([]);
  const [inviteLoading, setInviteLoading] = useState(false);
  const [inviteSending, setInviteSending] = useState(false);
  const [selectedInviteUsers, setSelectedInviteUsers] = useState([]);

  // ── Estados edição / exclusão de post ─────────────────────────────────────
  const [editPostVisible, setEditPostVisible] = useState(false);
  const [editingPost, setEditingPost] = useState(null);
  const [editingPostText, setEditingPostText] = useState('');
  const [editPostSaving, setEditPostSaving] = useState(false);
  const [postDeleting, setPostDeleting] = useState({});

  const hasLoadedOnce = useRef(false);

  const participants = Array.isArray(challenge?.participants) ? challenge.participants : [];
  const participantsLookup = useMemo(() => buildParticipantsLookup(participants), [participants]);

  const participantIds = useMemo(() => {
    const set = new Set();
    participants.forEach((p) => {
      const n = p?.user || p?.participant || p?.profile || p?.owner || null;
      [normalizeId(p?._id), normalizeId(p?.id), normalizeId(p?.userId),
      normalizeId(p?.user_id), normalizeId(p?.participantId),
      normalizeId(n?._id), normalizeId(n?.id), normalizeId(n?.userId)]
        .filter(Boolean).forEach((id) => set.add(String(id)));
    });
    return set;
  }, [participants]);

  const challengeOwnerId = useMemo(() => getChallengeOwnerId(challenge), [challenge]);
  const canManageChallenge = useMemo(() =>
    !challengeOwnerId || String(challengeOwnerId) === String(userMongoId),
    [challengeOwnerId, userMongoId]);

  const bookCover = challenge?.bookCover || null;
  const bookTitle = challenge?.bookTitle || null;
  const bookAuthor = challenge?.bookAuthor || null;
  const creatorName = challenge?.creatorName || null;
  const creatorPhoto = challenge?.creatorPhoto || null;

  const getStatusInfo = (s) => {
    if (s === 'active') return { label: tr('Ativo'), color: '#22C55E' };
    if (s === 'finished') return { label: tr('Finalizado'), color: '#3B82F6' };
    if (s === 'cancelled') return { label: tr('Cancelado'), color: '#EF4444' };
    return { label: tr('Rascunho'), color: '#94A3B8' };
  };
  const statusInfo = getStatusInfo(challenge?.status);

  const avgProgress = useMemo(() => {
    const acc = ranking.filter(r => r.progressValue != null);
    if (!acc.length) return 0;
    return Math.round(acc.reduce((s, r) => s + Number(r.progressValue || 0), 0) / acc.length);
  }, [ranking]);

  const userPosts = posts.filter(p => p.type !== 'system');
  const systemPosts = posts.filter(p => p.type === 'system');

  // ── Verifica se o usuário pode gerenciar um post específico ───────────────
  const canManagePost = useCallback((post) => {
    const postAuthorId =
      normalizeId(post?.userId) || normalizeId(post?.authorId) ||
      normalizeId(post?.user?._id) || normalizeId(post?.user?.id);
    const isAuthor = postAuthorId && String(postAuthorId) === String(userMongoId);
    return isAuthor || canManageChallenge;
  }, [canManageChallenge, userMongoId]);

  // ── Fetch ──────────────────────────────────────────────────────────────────
  const fetchChallengeDetail = useCallback(async ({ silent = false } = {}) => {
    if (!challengeId) return;
    try {
      if (!silent) setIsLoading(true);
      const [dRes, rRes, pRes] = await Promise.all([
        axios.get(`${API_BASE_URL}/challenges/${challengeId}`, { params: { userId: userMongoId } }),
        axios.get(`${API_BASE_URL}/challenges/${challengeId}/ranking`, { params: { userId: userMongoId } }),
        axios.get(`${API_BASE_URL}/challenges/${challengeId}/posts`, { params: { userId: userMongoId } }),
      ]);
      setChallenge(dRes?.data || null);
      setRanking(extractArrayFromPayload(rRes?.data, ['ranking']));
      const rawPosts = extractArrayFromPayload(pRes?.data, ['posts', 'feed']);
      setPosts(rawPosts.sort((a, b) =>
        new Date(b?.createdAt || 0).getTime() - new Date(a?.createdAt || 0).getTime()
      ));
    } catch (err) {
      console.error('Erro ao buscar desafio:', err?.response?.data || err?.message);
      if (!silent) Alert.alert(tr('Erro'), tr('Não foi possível carregar os detalhes do desafio.'));
    } finally { if (!silent) setIsLoading(false); }
  }, [challengeId, userMongoId]);

  useFocusEffect(useCallback(() => {
    fetchChallengeDetail({ silent: hasLoadedOnce.current });
    hasLoadedOnce.current = true;
  }, [fetchChallengeDetail]));

  const onRefresh = useCallback(async () => {
    try { setRefreshing(true); await fetchChallengeDetail({ silent: true }); }
    finally { setRefreshing(false); }
  }, [fetchChallengeDetail]);

  // ── Modal de convite — amigos mútuos ──────────────────────────────────────
  useEffect(() => {
    if (!inviteModalVisible || !userMongoId) return;
    const run = async () => {
      try {
        setInviteLoading(true);
        const res = await axios.get(`${API_BASE_URL}/connections/${userMongoId}/mutual-friends`);
        const raw = Array.isArray(res.data) ? res.data : [];
        setInviteUsers(
          raw
            .filter((u) => {
              const id = String(u?._id || '');
              return id && !participantIds.has(id);
            })
            .filter((u) => {
              if (!inviteQuery.trim()) return true;
              const q = inviteQuery.trim().toLowerCase();
              return (
                (u.nome_completo || '').toLowerCase().includes(q) ||
                (u.username || '').toLowerCase().includes(q)
              );
            }),
        );
      } catch (err) {
        console.error('[ChallengeDetail] erro ao buscar amigos mútuos:', err?.response?.data || err?.message);
        setInviteUsers([]);
      } finally { setInviteLoading(false); }
    };
    const t = setTimeout(run, 300);
    return () => clearTimeout(t);
  }, [inviteModalVisible, inviteQuery, userMongoId, participantIds]);

  // ── Handlers de convite ────────────────────────────────────────────────────
  const toggleUserSelection = (user) => {
    const id = normalizeId(user?._id || user?.id || user?.userId);
    if (!id) return;
    setSelectedInviteUsers((prev) => {
      const exists = prev.some(i => normalizeId(i?._id || i?.id || i?.userId) === id);
      return exists
        ? prev.filter(i => normalizeId(i?._id || i?.id || i?.userId) !== id)
        : [...prev, user];
    });
  };

  const openInviteModal = () => {
    if (!userMongoId) { Alert.alert(tr('Erro'), tr('Usuário não identificado.')); return; }
    setInviteQuery(''); setInviteUsers([]); setSelectedInviteUsers([]);
    setInviteModalVisible(true);
  };

  const closeInviteModal = () => {
    setInviteModalVisible(false);
    setInviteQuery(''); setInviteUsers([]); setSelectedInviteUsers([]);
  };

  const handleSendInvites = async () => {
    if (!userMongoId) { Alert.alert(tr('Erro'), tr('Usuário não identificado.')); return; }
    if (selectedInviteUsers.length === 0) { Alert.alert(tr('Atenção'), tr('Selecione ao menos um usuário.')); return; }
    try {
      setInviteSending(true);
      const ids = selectedInviteUsers.map(u => normalizeId(u?._id || u?.id || u?.userId)).filter(Boolean);
      await axios.post(`${API_BASE_URL}/challenges/${challengeId}/invite`, { userId: userMongoId, userIds: ids });
      await fetchChallengeDetail({ silent: true });
      Alert.alert(tr('Sucesso'), tr('Convite(s) enviado(s) com sucesso.'));
      closeInviteModal();
    } catch (err) {
      console.error('Erro ao enviar convite:', err?.response?.data || err?.message);
      Alert.alert(tr('Erro'), tr('Não foi possível enviar os convites.'));
    } finally { setInviteSending(false); }
  };

  // ── Handlers de post ───────────────────────────────────────────────────────
  const handleOpenEditPost = useCallback((post) => {
    if (!canManagePost(post)) return;
    setEditingPost(post);
    setEditingPostText(String(post?.content || ''));
    setEditPostVisible(true);
  }, [canManagePost]);

  const handleCloseEditPost = useCallback(() => {
    setEditPostVisible(false);
    setEditingPost(null);
    setEditingPostText('');
  }, []);

  const handleSaveEditedPost = useCallback(async () => {
    const postId = editingPost?._id;
    const content = String(editingPostText || '').trim();
    if (!postId) return;
    if (!content) { Alert.alert(tr('Atenção'), tr('Digite o conteúdo do post.')); return; }
    try {
      setEditPostSaving(true);
      const res = await axios.patch(
        `${API_BASE_URL}/challenges/${challengeId}/posts/${postId}`,
        { content, userId: userMongoId },
      );
      const updated = res?.data;
      if (updated) {
        setPosts(prev => prev.map(p => String(p._id) === String(postId) ? { ...p, ...updated } : p));
      }
      handleCloseEditPost();
    } catch (err) {
      Alert.alert(tr('Erro'), err?.response?.data?.message || tr('Não foi possível editar o post.'));
    } finally {
      setEditPostSaving(false);
    }
  }, [challengeId, editingPost, editingPostText, handleCloseEditPost, userMongoId]);

  const handleDeletePost = useCallback((postId) => {
    Alert.alert(tr('Excluir post'), tr('Deseja remover este post?'), [
      { text: tr('Cancelar'), style: 'cancel' },
      {
        text: tr('Excluir'),
        style: 'destructive',
        onPress: async () => {
          try {
            setPostDeleting(prev => ({ ...prev, [postId]: true }));
            await axios.delete(
              `${API_BASE_URL}/challenges/${challengeId}/posts/${postId}`,
              { data: { userId: userMongoId } },
            );
            setPosts(prev => prev.filter(p => String(p._id) !== String(postId)));
          } catch (err) {
            Alert.alert(tr('Erro'), err?.response?.data?.message || tr('Não foi possível remover o post.'));
          } finally {
            setPostDeleting(prev => ({ ...prev, [postId]: false }));
          }
        },
      },
    ]);
  }, [challengeId, userMongoId]);

  // ── Handlers de desafio ────────────────────────────────────────────────────
  const handleEditChallenge = () =>
    navigation.navigate('CreateChallenge', {
      mode: 'edit',
      challengeId: challengeId,
      challenge: challenge,
      initialValues: {
        title: challenge?.title || '',
        description: challenge?.description || '',
        type: challenge?.type || 'group_reading',
        targetValue: challenge?.targetValue || '',
        startDate: challenge?.startDate || null,
        endDate: challenge?.endDate || null,
        bookId: challenge?.bookId
          ? String(challenge.bookId)
          : (challenge?.book?._id ? String(challenge.book._id) : ''),
      },
    });

  const handleLeaveChallenge = () =>
    Alert.alert(tr('Sair do desafio'), tr('Deseja realmente sair deste desafio?'), [
      { text: tr('Cancelar'), style: 'cancel' },
      {
        text: tr('Sair'), style: 'destructive', onPress: async () => {
          try {
            await axios.post(`${API_BASE_URL}/challenges/${challengeId}/leave`, { userId: userMongoId });
            Alert.alert(tr('Sucesso'), tr('Você saiu do desafio.'));
            navigation.navigate('ChallengesHome');
          } catch (err) {
            console.error('Erro ao sair:', err?.response?.data || err?.message);
            Alert.alert(tr('Erro'), tr('Não foi possível sair do desafio.'));
          }
        }
      },
    ], { cancelable: true });

  // ── Loading ────────────────────────────────────────────────────────────────
  if (isLoading) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor={theme.primary} translucent={false} />
        <View style={styles.loaderWrap}>
          <ActivityIndicator size="large" color={theme.primary} />
          <Text style={styles.loaderText}>{tr('Carregando desafio...')}</Text>
        </View>
      </SafeAreaView>
    );
  }
  if (!challenge) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor={theme.primary} translucent={false} />
        <View style={styles.loaderWrap}>
          <Icon name="search-off" size={34} color={theme.label} />
          <Text style={styles.errorText}>{tr('Desafio não encontrado.')}</Text>
          <Pressable style={styles.outlineBtn} onPress={() => navigation.navigate('ChallengesHome')}>
            <Text style={styles.outlineBtnText}>{tr('Voltar')}</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor={theme.primary} translucent={false} />

      {/* TOP BAR */}
      <View style={styles.topBar}>
        <Pressable onPress={() => navigation.navigate('ChallengesHome')} hitSlop={10} style={styles.topBarBtn}>
          <Icon name="arrow-back" size={22} color={theme.newText} />
        </Pressable>
        <Text style={styles.topBarTitle} numberOfLines={1}>{challenge.title}</Text>
        <Pressable onPress={() => navigation.navigate('NewChallengePost', { challengeId })} hitSlop={8} style={[styles.topBarBtn, styles.topBarBtnAccent]}>
          <Icon name="add-comment" size={18} color={theme.primary} />
        </Pressable>
      </View>

      {/* CHALLENGE HEADER */}
      <View style={styles.challengeHeader}>
        {challenge.type === 'group_reading' && (
          <View style={styles.miniCoverWrap}>
            {bookCover ? (
              <Image source={{ uri: bookCover }} style={styles.miniCover} resizeMode="cover" />
            ) : (
              <View style={[styles.miniCover, styles.miniCoverPlaceholder]}>
                <Icon name="menu-book" size={18} color={isDark ? 'rgba(255,255,255,0.25)' : 'rgba(0,0,0,0.18)'} />
              </View>
            )}
          </View>
        )}
        <View style={styles.headerInfo}>
          <View style={styles.headerPills}>
            <View style={styles.typePill}>
              <Icon name={challenge.type === 'group_reading' ? 'menu-book' : 'layers'} size={11} color={theme.primary} />
              <Text style={styles.typePillText}>{getChallengeTypeLabel(challenge.type)}</Text>
            </View>
            <View style={[styles.statusPill, { borderColor: statusInfo.color + '55' }]}>
              <View style={[styles.statusDot, { backgroundColor: statusInfo.color }]} />
              <Text style={[styles.statusPillText, { color: statusInfo.color }]}>{statusInfo.label}</Text>
            </View>
          </View>
          {challenge.type === 'group_reading' && (bookTitle || bookAuthor) && (
            <Text style={styles.bookLine} numberOfLines={1}>
              {bookTitle || tr('Livro')}{bookAuthor ? ` · ${bookAuthor}` : ''}
            </Text>
          )}
          <Text style={styles.dateRange}>
            {formatDate(challenge.startDate)} → {formatDate(challenge.endDate)}
          </Text>
        </View>
        <View style={styles.progressCircleWrap}>
          <View style={styles.progressCircle}>
            <Text style={styles.progressCircleVal}>{avgProgress}%</Text>
          </View>
          <Text style={styles.progressCircleLabel}>{tr('média')}</Text>
        </View>
      </View>

      {/* BARRA FINA */}
      <View style={styles.thinBar}>
        <View style={[styles.thinBarFill, { width: `${Math.min(avgProgress, 100)}%` }]} />
      </View>

      {/* TABS */}
      <View style={styles.tabsRow}>
        {TABS.map((tab) => {
          const isActive = activeTab === tab.key;
          const badge = tab.key === 'feed' ? userPosts.length : tab.key === 'ranking' ? ranking.length : null;
          return (
            <Pressable key={tab.key} style={[styles.tabItem, isActive && styles.tabItemActive]} onPress={() => setActiveTab(tab.key)}>
              <Icon name={tab.icon} size={16} color={isActive ? theme.primary : theme.textSecondary} />
              <Text style={[styles.tabLabel, isActive && styles.tabLabelActive]}>{tr(tab.label)}</Text>
              {badge != null && badge > 0 && (
                <View style={[styles.tabBadge, isActive && styles.tabBadgeActive]}>
                  <Text style={[styles.tabBadgeText, isActive && styles.tabBadgeTextActive]}>{badge}</Text>
                </View>
              )}
            </Pressable>
          );
        })}
      </View>

      {/* CONTEÚDO */}
      <ScrollView
        style={styles.tabScroll}
        contentContainerStyle={styles.tabScrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[theme.primary]} tintColor={theme.primary} />}
      >
        {/* ── FEED ── */}
        {activeTab === 'feed' && (
          <>
            {creatorName && (
              <View style={styles.creatorRow}>
                {creatorPhoto ? (
                  <Image source={{ uri: creatorPhoto }} style={styles.creatorAvatar} />
                ) : (
                  <View style={[styles.creatorAvatar, styles.creatorAvatarFallback]}>
                    <Text style={styles.creatorAvatarText}>{getInitials(creatorName)}</Text>
                  </View>
                )}
                <Text style={styles.creatorText}>
                  <Text style={styles.creatorBy}>{tr('Criado por')} </Text>{creatorName}
                </Text>
              </View>
            )}
            {!!challenge.description && (
              <View style={styles.descriptionCard}>
                <Text style={styles.descriptionText}>{challenge.description}</Text>
              </View>
            )}
            <View style={styles.feedHeaderRow}>
              <Icon name="chat-bubble-outline" size={16} color={theme.primary} />
              <Text style={styles.feedHeaderTitle}>{tr('Feed do desafio')}</Text>
              {userPosts.length > 0 && (
                <View style={styles.feedCountBadge}>
                  <Text style={styles.feedCountText}>{userPosts.length}</Text>
                </View>
              )}
            </View>
            {userPosts.length === 0 && systemPosts.length === 0 ? (
              <View style={styles.emptyWrap}>
                <Icon name="chat-bubble-outline" size={40} color={theme.label} />
                <Text style={styles.emptyTitle}>{tr('Nenhuma publicação ainda')}</Text>
                <Text style={styles.emptyText}>{tr('Compartilhe seu progresso ou uma resenha com o grupo!')}</Text>
                <Pressable style={styles.emptyBtn} onPress={() => navigation.navigate('NewChallengePost', { challengeId })}>
                  <Icon name="add-comment" size={15} color={theme.newText} />
                  <Text style={styles.emptyBtnText}>{tr('Criar publicação')}</Text>
                </Pressable>
              </View>
            ) : (
              <>
                {userPosts.map((post, index) => {
                  const u = getUserMetaFromItem(post, participantsLookup, userMongoId, currentUserPhoto);
                  const typeColor =
                    post.type === 'review' ? '#8B5CF6' :
                      post.type === 'progress' ? '#F59E0B' : theme.secondary;
                  const canManage = canManagePost(post);
                  const isDeleting = !!postDeleting[String(post._id)];
                  return (
                    <View key={post._id || `${post.createdAt}-${index}`} style={styles.postCard}>
                      <View style={[styles.postAccent, { backgroundColor: typeColor }]} />
                      <View style={styles.postBody}>
                        <View style={styles.postHead}>
                          {u.photo ? (
                            <Image source={{ uri: u.photo }} style={styles.postAvatar} />
                          ) : (
                            <View style={[styles.postAvatar, styles.postAvatarFallback, { backgroundColor: typeColor + '28' }]}>
                              <Text style={[styles.postAvatarText, { color: typeColor }]}>{getInitials(u.name)}</Text>
                            </View>
                          )}
                          <View style={styles.postHeadInfo}>
                            <Text style={styles.postAuthorName}>{u.name}</Text>
                            <View style={styles.postMeta}>
                              <View style={[styles.postTypePill, { backgroundColor: typeColor + '18', borderColor: typeColor + '40' }]}>
                                <Text style={[styles.postTypePillText, { color: typeColor }]}>{getPostTypeLabel(post.type)}</Text>
                              </View>
                              {!!post.createdAt && <Text style={styles.postTime}>{formatRelative(post.createdAt)}</Text>}
                            </View>
                          </View>

                          {/* ── Botões gerenciar post ── */}
                          {canManage && (
                            <View style={styles.postMgmtRow}>
                              <Pressable
                                onPress={() => handleOpenEditPost(post)}
                                hitSlop={8}
                                style={styles.postMgmtBtn}
                                disabled={isDeleting}
                              >
                                <Icon name="edit" size={15} color={theme.textSecondary} />
                              </Pressable>
                              <Pressable
                                onPress={() => handleDeletePost(String(post._id))}
                                hitSlop={8}
                                style={styles.postMgmtBtn}
                                disabled={isDeleting}
                              >
                                {isDeleting
                                  ? <ActivityIndicator size={14} color="#EF4444" />
                                  : <Icon name="delete-outline" size={15} color={theme.textSecondary} />
                                }
                              </Pressable>
                            </View>
                          )}
                        </View>

                        {post.type === 'progress' && post.progressValue != null && (
                          <View style={[styles.progressCard, { borderColor: typeColor + '35', backgroundColor: typeColor + '0E' }]}>
                            <View style={styles.progressCardTop}>
                              <View style={[styles.progressCardIconWrap, { backgroundColor: typeColor + '22' }]}>
                                <Icon name="menu-book" size={16} color={typeColor} />
                              </View>
                              <Text style={[styles.progressCardLabel, { color: typeColor }]}>{tr('Leitura concluída')}</Text>
                              <View style={[styles.progressCardCheck, { backgroundColor: typeColor }]}>
                                <Icon name="check" size={11} color="#FFFFFF" />
                              </View>
                            </View>
                            <View style={styles.progressCardBody}>
                              <Text style={[styles.progressCardNumber, { color: typeColor }]}>{post.progressValue}</Text>
                              <View>
                                <Text style={[styles.progressCardUnit, { color: typeColor + 'CC' }]}>{tr('páginas')}</Text>
                                <Text style={[styles.progressCardUnit, { color: typeColor + 'CC' }]}>{tr('lidas')}</Text>
                              </View>
                            </View>
                          </View>
                        )}
                        {!!post.content && <Text style={styles.postContent}>{post.content}</Text>}
                      </View>
                    </View>
                  );
                })}
            
              </>
            )}
          </>
        )}

        {/* ── INFO ── */}
        {activeTab === 'info' && (
          <>
            <View style={styles.infoCard}>
              {challenge.type === 'group_reading' && (bookCover || bookTitle) && (
                <View style={styles.infoCardBookRow}>
                  {bookCover ? (
                    <Image source={{ uri: bookCover }} style={styles.infoCardCover} resizeMode="cover" />
                  ) : (
                    <View style={[styles.infoCardCover, styles.infoCardCoverPlaceholder]}>
                      <Icon name="menu-book" size={18} color={isDark ? 'rgba(255,255,255,0.2)' : 'rgba(0,0,0,0.15)'} />
                    </View>
                  )}
                  <View style={styles.infoCardBookMeta}>
                    {bookTitle && <Text style={styles.infoCardBookTitle}>{bookTitle}</Text>}
                    {bookAuthor && <Text style={styles.infoCardBookAuthor}>{bookAuthor}</Text>}
                    <View style={styles.typePill}>
                      <Icon name="menu-book" size={10} color={theme.primary} />
                      <Text style={styles.typePillText}>{tr('Leitura em grupo')}</Text>
                    </View>
                  </View>
                </View>
              )}
              {challenge.type === 'group_reading' && (bookCover || bookTitle) && (creatorName || challenge.description) && (
                <View style={styles.infoCardDivider} />
              )}
              {creatorName && (
                <View style={styles.infoCardCreatorRow}>
                  <Text style={styles.infoCardFieldLabel}>{tr('Criado por')}</Text>
                  <View style={styles.infoCardCreatorInner}>
                    {creatorPhoto ? (
                      <Image source={{ uri: creatorPhoto }} style={styles.infoCardCreatorAvatar} />
                    ) : (
                      <View style={[styles.infoCardCreatorAvatar, styles.infoCardCreatorFallback]}>
                        <Text style={styles.infoCardCreatorInitials}>{getInitials(creatorName)}</Text>
                      </View>
                    )}
                    <Text style={styles.infoCardCreatorName}>{creatorName}</Text>
                  </View>
                </View>
              )}
              {!!challenge.description && (
                <>
                  {creatorName && <View style={styles.infoCardDivider} />}
                  <View style={styles.infoCardDescRow}>
                    <Text style={styles.infoCardFieldLabel}>{tr('Descrição')}</Text>
                    <Text style={styles.infoCardDescText}>{challenge.description}</Text>
                  </View>
                </>
              )}
            </View>

            <View style={styles.infoCard}>
              <Text style={styles.infoCardTitle}>{tr('Detalhes')}</Text>
              {[
                { icon: 'event', label: 'Início', value: formatDate(challenge.startDate) },
                { icon: 'event-available', label: 'Fim', value: formatDate(challenge.endDate) },
                { icon: 'emoji-events', label: 'Meta', value: String(challenge.targetValue ?? '-') },
                { icon: 'straighten', label: 'Unidade', value: challenge.targetUnit || '-' },
                { icon: 'sports-esports', label: 'Modo', value: challenge.mode === 'competitive' ? tr('Competitivo') : (challenge.mode || '-') },
                { icon: 'visibility', label: 'Visibilidade', value: challenge.visibility === 'private' ? tr('Privado') : (challenge.visibility || '-') },
              ].map((item, i, arr) => (
                <View key={item.label} style={[styles.infoRow, i < arr.length - 1 && styles.infoRowBorder]}>
                  <View style={styles.infoRowLeft}>
                    <Icon name={item.icon} size={15} color={theme.textSecondary} />
                    <Text style={styles.infoRowLabel}>{tr(item.label)}</Text>
                  </View>
                  <Text style={styles.infoRowValue} numberOfLines={1}>{item.value}</Text>
                </View>
              ))}
            </View>

            <View style={styles.infoCard}>
              <Text style={styles.infoCardTitle}>{tr('Progresso do grupo')}</Text>
              <View style={styles.infoProgressRow}>
                <View style={styles.progressTrack}>
                  <View style={[styles.progressFill, { width: `${Math.min(avgProgress, 100)}%` }]} />
                </View>
                <Text style={styles.infoProgressVal}>{avgProgress}%</Text>
              </View>
              <View style={styles.infoCardDivider} />
              <View style={styles.infoPartHeader}>
                <Text style={styles.infoCardTitle}>{tr('Participantes')} · {participants.length}</Text>
                {canManageChallenge && (
                  <Pressable style={styles.infoPartInviteBtn} onPress={openInviteModal}>
                    <Icon name="person-add" size={13} color={theme.primary} />
                    <Text style={styles.infoPartInviteBtnText}>{tr('Convidar')}</Text>
                  </Pressable>
                )}
              </View>
              {participants.length === 0 ? (
                <Text style={styles.infoEmptyText}>{tr('Nenhum participante ainda.')}</Text>
              ) : participants.map((p, index) => {
                const meta = getUserMetaFromItem(p, participantsLookup, userMongoId, currentUserPhoto);
                const pid = normalizeId(p?._id || p?.id || p?.userId);
                const isCreator = p.role === 'creator';
                const rankItem = ranking.find(r => String(r.userId) === String(pid));
                const progress = rankItem?.progressValue ?? null;
                return (
                  <View key={pid || index} style={[styles.infoPartRow, index < participants.length - 1 && styles.infoPartRowBorder]}>
                    {meta.photo ? (
                      <Image source={{ uri: meta.photo }} style={styles.infoPartAvatar} />
                    ) : (
                      <View style={[styles.infoPartAvatar, styles.infoPartAvatarFallback, { backgroundColor: isCreator ? theme.primary : theme.primary + '28' }]}>
                        <Text style={[styles.infoPartAvatarText, { color: isCreator ? theme.newText : theme.primary }]}>
                          {getInitials(meta.name)}
                        </Text>
                      </View>
                    )}
                    <View style={styles.infoPartInfo}>
                      <View style={styles.infoPartNameRow}>
                        <Text style={styles.infoPartName}>{meta.name}</Text>
                        {isCreator && (
                          <View style={styles.creatorTag}>
                            <Icon name="star" size={9} color={theme.primary} />
                            <Text style={styles.creatorTagText}>{tr('Criador')}</Text>
                          </View>
                        )}
                      </View>
                      {progress != null && (
                        <View style={styles.infoPartProgressRow}>
                          <View style={styles.infoPartProgressBar}>
                            <View style={[styles.infoPartProgressFill, { width: `${Math.min(progress, 100)}%` }]} />
                          </View>
                          <Text style={styles.infoPartProgressVal}>{progress}</Text>
                        </View>
                      )}
                    </View>
                    {rankItem && <Text style={styles.infoPartRank}>#{rankItem.position || index + 1}</Text>}
                  </View>
                );
              })}
            </View>

            {canManageChallenge && (
              <View style={styles.infoCard}>
                <Text style={styles.infoCardTitle}>{tr('Gerenciar')}</Text>
                <View style={styles.manageRow}>
                  <Pressable style={styles.manageSecBtn} onPress={openInviteModal}>
                    <Icon name="person-add" size={15} color={theme.text} />
                    <Text style={styles.manageSecBtnText}>{tr('Convidar')}</Text>
                  </Pressable>
                  <Pressable style={styles.managePriBtn} onPress={handleEditChallenge}>
                    <Icon name="edit" size={15} color={theme.newText} />
                    <Text style={styles.managePriBtnText}>{tr('Editar desafio')}</Text>
                  </Pressable>
                </View>
              </View>
            )}
            <Pressable style={styles.leaveButton} onPress={handleLeaveChallenge}>
              <Icon name="logout" size={15} color="#FFFFFF" />
              <Text style={styles.leaveButtonText}>{tr('Sair do desafio')}</Text>
            </Pressable>
          </>
        )}

        {/* ── RANKING ── */}
        {activeTab === 'ranking' && (
          <>
            <View style={styles.rankingHeaderRow}>
              <Icon name="emoji-events" size={18} color={theme.primary} />
              <Text style={styles.rankingHeaderTitle}>{tr('Classificação')}</Text>
            </View>
            {ranking.length === 0 ? (
              <View style={styles.emptyWrap}>
                <Icon name="emoji-events" size={40} color={theme.label} />
                <Text style={styles.emptyTitle}>{tr('Sem dados de ranking')}</Text>
                <Text style={styles.emptyText}>{tr('O ranking será atualizado conforme os participantes registram progresso.')}</Text>
              </View>
            ) : ranking.map((item, index) => {
              const u = getUserMetaFromItem(item, participantsLookup, userMongoId, currentUserPhoto);
              const position = item.position || index + 1;
              const isTop3 = position <= 3;
              const medals = ['#F3D00F', '#C0C0C0', '#CD7F32'];
              const emojis = ['🥇', '🥈', '🥉'];
              const medalColor = isTop3 ? medals[position - 1] : null;
              const maxVal = ranking[0]?.progressValue || 1;
              const pct = Math.round(((item.progressValue || 0) / maxVal) * 100);
              return (
                <View key={`${item.userId || index}`} style={[styles.rankingCard, isTop3 && { borderColor: medalColor + '50', backgroundColor: isDark ? medalColor + '0A' : medalColor + '07' }]}>
                  <View style={[styles.rankingPos, isTop3 && { backgroundColor: medalColor + '20' }]}>
                    <Text style={styles.rankingPosText}>{isTop3 ? emojis[position - 1] : `#${position}`}</Text>
                  </View>
                  {u.photo ? (
                    <Image source={{ uri: u.photo }} style={styles.rankingAvatar} />
                  ) : (
                    <View style={[styles.rankingAvatar, styles.rankingAvatarFallback, { backgroundColor: isTop3 ? medalColor + '30' : theme.primary + '30' }]}>
                      <Text style={[styles.rankingAvatarText, { color: isTop3 ? medalColor : theme.primary }]}>{getInitials(u.name)}</Text>
                    </View>
                  )}
                  <View style={{ flex: 1, marginLeft: 10 }}>
                    <Text style={styles.rankingName}>{u.name}</Text>
                    <View style={styles.rankingBarWrap}>
                      <View style={styles.rankingBar}>
                        <View style={[styles.rankingBarFill, { width: `${pct}%`, backgroundColor: medalColor || theme.primary }]} />
                      </View>
                      <Text style={styles.rankingPct}>{pct}%</Text>
                    </View>
                  </View>
                  <Text style={[styles.rankingValue, isTop3 && { color: medalColor }]}>{item.progressValue ?? 0}</Text>
                </View>
              );
            })}
          </>
        )}
      </ScrollView>

      {/* FAB */}
      {activeTab === 'feed' && (
        <Pressable style={styles.fab} onPress={() => navigation.navigate('NewChallengePost', { challengeId })}>
          <Icon name="add-comment" size={22} color={theme.newText} />
        </Pressable>
      )}

      {/* ─── Modal editar post ─────────────────────────────────────────────── */}
      <Modal
        visible={editPostVisible}
        animationType="slide"
        transparent
        onRequestClose={handleCloseEditPost}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={{ flex: 1 }}
        >
          <View style={styles.modalOverlay}>
            <View style={[styles.modalCard, { minHeight: undefined, maxHeight: undefined }]}>
              <View style={styles.modalHead}>
                <Text style={styles.modalTitle}>{tr('Editar post')}</Text>
                <Pressable onPress={handleCloseEditPost} hitSlop={10} style={styles.modalCloseBtn}>
                  <Icon name="close" size={22} color={theme.text} />
                </Pressable>
              </View>
              <Text style={styles.modalSubtitle}>{tr('Altere o conteúdo do post.')}</Text>
              <TextInput
                style={styles.editPostInput}
                placeholder={tr('Digite o conteúdo...')}
                placeholderTextColor={theme.label}
                multiline
                value={editingPostText}
                onChangeText={setEditingPostText}
                maxLength={3000}
                textAlignVertical="top"
                keyboardAppearance={isDark ? 'dark' : 'light'}
              />
              <View style={styles.modalActions}>
                <Pressable
                  style={styles.modalSecBtn}
                  onPress={handleCloseEditPost}
                  disabled={editPostSaving}
                >
                  <Text style={styles.modalSecBtnText}>{tr('Cancelar')}</Text>
                </Pressable>
                <Pressable
                  style={styles.modalPriBtn}
                  onPress={handleSaveEditedPost}
                  disabled={editPostSaving}
                >
                  {editPostSaving ? (
                    <ActivityIndicator size="small" color={theme.newText} />
                  ) : (
                    <>
                      <Icon name="save" size={15} color={theme.newText} />
                      <Text style={styles.modalPriBtnText}>{tr('Salvar')}</Text>
                    </>
                  )}
                </Pressable>
              </View>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ─── Modal convidar ────────────────────────────────────────────────── */}
      <Modal visible={inviteModalVisible} animationType="slide" transparent onRequestClose={closeInviteModal}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>{tr('Convidar usuários')}</Text>
              <Pressable onPress={closeInviteModal} hitSlop={10} style={styles.modalCloseBtn}>
                <Icon name="close" size={22} color={theme.text} />
              </Pressable>
            </View>
            <Text style={styles.modalSubtitle}>{tr('Selecione amigos para convidar.')}</Text>

            <View style={styles.searchBox}>
              <Icon name="search" size={18} color={theme.label} />
              <TextInput
                style={styles.searchInput}
                placeholder={tr('Buscar por nome ou usuário')}
                placeholderTextColor={theme.label}
                value={inviteQuery}
                onChangeText={setInviteQuery}
              />
            </View>

            {selectedInviteUsers.length > 0 && (
              <View style={styles.chipsRow}>
                {selectedInviteUsers.map((u) => {
                  const uid = normalizeId(u?._id || u?.id || u?.userId);
                  const name = extractDisplayName(u) || u?.nome_completo || tr('Usuário');
                  const photo = extractPhotoUrl(u) || u?.foto_perfil || null;
                  return (
                    <Pressable key={uid} style={styles.chip} onPress={() => toggleUserSelection(u)}>
                      {photo ? (
                        <Image source={{ uri: photo }} style={styles.chipAvatar} />
                      ) : (
                        <View style={styles.chipAvatarFallback}>
                          <Text style={styles.chipAvatarText}>{getInitials(name)}</Text>
                        </View>
                      )}
                      <Text style={styles.chipText} numberOfLines={1}>{name}</Text>
                      <Icon name="close" size={11} color={theme.primary} />
                    </Pressable>
                  );
                })}
              </View>
            )}

            <ScrollView style={styles.modalList} contentContainerStyle={{ paddingBottom: 8 }} showsVerticalScrollIndicator={false}>
              {inviteLoading ? (
                <View style={styles.modalStateWrap}>
                  <ActivityIndicator size="small" color={theme.primary} />
                  <Text style={styles.modalStateText}>{tr('Buscando amigos...')}</Text>
                </View>
              ) : inviteUsers.length === 0 ? (
                <View style={styles.modalStateWrap}>
                  <Icon name="search-off" size={28} color={theme.label} />
                  <Text style={styles.modalStateText}>{tr('Nenhum amigo encontrado.')}</Text>
                </View>
              ) : inviteUsers.map((user) => {
                const uid = normalizeId(user?._id || user?.id || user?.userId);
                const name = extractDisplayName(user) || user?.nome_completo || tr('Usuário');
                const username = user?.username || user?.userName || '';
                const photo = extractPhotoUrl(user) || user?.foto_perfil || null;
                const isSel = selectedInviteUsers.some(i => normalizeId(i?._id || i?.id || i?.userId) === uid);
                return (
                  <Pressable key={uid} style={[styles.userRow, isSel && styles.userRowSelected]} onPress={() => toggleUserSelection(user)}>
                    {photo ? (
                      <Image source={{ uri: photo }} style={styles.userAvatarImg} />
                    ) : (
                      <View style={styles.userAvatar}>
                        <Text style={styles.userAvatarText}>{getInitials(name)}</Text>
                      </View>
                    )}
                    <View style={{ flex: 1 }}>
                      <Text style={styles.userName}>{name}</Text>
                      {!!username && <Text style={styles.userUsername}>@{username}</Text>}
                    </View>
                    <View style={[styles.checkWrap, isSel && styles.checkWrapSelected]}>
                      {isSel && <Icon name="check" size={13} color={theme.newText} />}
                    </View>
                  </Pressable>
                );
              })}
            </ScrollView>

            <View style={styles.modalActions}>
              <Pressable style={styles.modalSecBtn} onPress={closeInviteModal} disabled={inviteSending}>
                <Text style={styles.modalSecBtnText}>{tr('Cancelar')}</Text>
              </Pressable>
              <Pressable style={styles.modalPriBtn} onPress={handleSendInvites} disabled={inviteSending}>
                {inviteSending ? <ActivityIndicator size="small" color={theme.newText} /> : (
                  <>
                    <Icon name="send" size={15} color={theme.newText} />
                    <Text style={styles.modalPriBtnText}>
                      {tr('Enviar')}{selectedInviteUsers.length > 0 ? ` (${selectedInviteUsers.length})` : ''}
                    </Text>
                  </>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

export default ChallengeDetail;

// ─── Estilos ───────────────────────────────────────────────────────────────────
function createStyles(theme, isDark) {
  const card = theme.card || (isDark ? '#1E1E1E' : '#FFFFFF');
  const bg = theme.bg || (isDark ? '#121212' : '#F5F5F5');
  const border = theme.border || (isDark ? '#2A2A2A' : '#E8E8E8');

  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: bg },
    loaderWrap: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: SPACING.lg },
    loaderText: { marginTop: 12, fontSize: 14, color: theme.textSecondary, fontWeight: '600' },
    errorText: { marginTop: 12, fontSize: 16, fontWeight: '700', color: theme.text, textAlign: 'center' },
    outlineBtn: { marginTop: 14, height: 44, borderRadius: 12, paddingHorizontal: 20, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: border, backgroundColor: card },
    outlineBtnText: { color: theme.text, fontSize: 14, fontWeight: '700' },

    topBar: { height: 56, backgroundColor: theme.primary, flexDirection: 'row', alignItems: 'center', paddingHorizontal: SPACING.md, gap: SPACING.sm, borderBottomWidth: 1, borderBottomColor: isDark ? '#3A3208' : '#F6E68B' },
    topBarBtn: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
    topBarBtnAccent: { backgroundColor: isDark ? 'rgba(0,0,0,0.2)' : 'rgba(255,255,255,0.35)' },
    topBarTitle: { flex: 1, fontSize: 16, fontWeight: '800', color: theme.newText },

    challengeHeader: { flexDirection: 'row', alignItems: 'center', backgroundColor: card, paddingHorizontal: SPACING.md, paddingVertical: 12, gap: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: border },
    miniCoverWrap: {},
    miniCover: { width: 46, height: 66, borderRadius: 6 },
    miniCoverPlaceholder: { backgroundColor: isDark ? '#2A2A2A' : '#EFEFEF', alignItems: 'center', justifyContent: 'center' },
    headerInfo: { flex: 1 },
    headerPills: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },
    typePill: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 7, paddingVertical: 3, backgroundColor: theme.primary + '18', borderRadius: 999 },
    typePillText: { fontSize: 12, fontWeight: '700', color: theme.primary },
    statusPill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 999, borderWidth: 1 },
    statusDot: { width: 5, height: 5, borderRadius: 3 },
    statusPillText: { fontSize: 12, fontWeight: '700' },
    bookLine: { fontSize: 14, color: theme.textSecondary, marginBottom: 3, fontWeight: '500' },
    dateRange: { fontSize: 13, color: theme.label, fontWeight: '600' },
    progressCircleWrap: { alignItems: 'center', gap: 2 },
    progressCircle: { width: 48, height: 48, borderRadius: 24, backgroundColor: theme.primary + '18', borderWidth: 2, borderColor: theme.primary + '40', alignItems: 'center', justifyContent: 'center' },
    progressCircleVal: { fontSize: 14, fontWeight: '800', color: theme.primary },
    progressCircleLabel: { fontSize: 12, color: theme.textSecondary, fontWeight: '600' },

    thinBar: { height: 3, backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : '#EBEBEB' },
    thinBarFill: { height: '100%', backgroundColor: theme.primary },

    tabsRow: { flexDirection: 'row', backgroundColor: card, borderBottomWidth: 1, borderBottomColor: border, paddingHorizontal: 4 },
    tabItem: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingVertical: 14, borderBottomWidth: 2, borderBottomColor: 'transparent' },
    tabItemActive: { borderBottomColor: theme.primary },
    tabLabel: { fontSize: 13, fontWeight: '600', color: theme.textSecondary },
    tabLabelActive: { color: theme.primary, fontWeight: '800' },
    tabBadge: { minWidth: 19, height: 19, borderRadius: 10, backgroundColor: isDark ? 'rgba(255,255,255,0.12)' : '#E8E8E8', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
    tabBadgeActive: { backgroundColor: theme.primary + '25' },
    tabBadgeText: { fontSize: 11, fontWeight: '800', color: theme.textSecondary },
    tabBadgeTextActive: { color: theme.primary },

    tabScroll: { flex: 1 },
    tabScrollContent: { paddingHorizontal: SPACING.md, paddingTop: SPACING.md, paddingBottom: 96 },

    creatorRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
    creatorAvatar: { width: 26, height: 26, borderRadius: 13 },
    creatorAvatarFallback: { backgroundColor: theme.primary, alignItems: 'center', justifyContent: 'center' },
    creatorAvatarText: { fontSize: 9, fontWeight: '800', color: theme.newText },
    creatorText: { fontSize: 13, color: theme.textSecondary },
    creatorBy: { fontWeight: '400' },

    descriptionCard: { backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : '#FAFAFA', borderRadius: 12, padding: 14, marginBottom: 16, borderWidth: StyleSheet.hairlineWidth, borderColor: border, borderLeftWidth: 3, borderLeftColor: theme.primary + '70' },
    descriptionText: { fontSize: 14, color: theme.textSecondary, lineHeight: 21 },

    feedHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 14 },
    feedHeaderTitle: { fontSize: 15, fontWeight: '800', color: theme.text, flex: 1 },
    feedCountBadge: { minWidth: 22, height: 22, borderRadius: 11, backgroundColor: theme.primary, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
    feedCountText: { fontSize: 11, fontWeight: '800', color: theme.newText },

    postCard: { flexDirection: 'row', backgroundColor: card, borderRadius: RADIUS, marginBottom: 12, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, borderColor: border, shadowColor: '#000', shadowOpacity: isDark ? 0.15 : 0.05, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 1 },
    postAccent: { width: 4 },
    postBody: { flex: 1, padding: 14 },
    postHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 10 },
    postAvatar: { width: 38, height: 38, borderRadius: 19 },
    postAvatarFallback: { alignItems: 'center', justifyContent: 'center' },
    postAvatarText: { fontSize: 13, fontWeight: '800' },
    postHeadInfo: { flex: 1 },
    postAuthorName: { fontSize: 14, fontWeight: '700', color: theme.text, marginBottom: 4 },
    postMeta: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    postTypePill: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 999, borderWidth: 1 },
    postTypePillText: { fontSize: 10, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.3 },
    postTime: { fontSize: 11, color: theme.label },
    postContent: { fontSize: 14, color: theme.text, lineHeight: 22 },
    postMgmtRow: { flexDirection: 'row', alignItems: 'center', gap: 2 },   // ← novo
    postMgmtBtn: { padding: 4, borderRadius: 8 },                          // ← novo

    systemSection: { marginTop: 8, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: border },
    systemSectionLabel: { fontSize: 10, fontWeight: '700', color: theme.label, textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 8 },
    systemRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginBottom: 6 },
    systemDot: { width: 5, height: 5, borderRadius: 3, marginTop: 6, backgroundColor: border },
    systemText: { flex: 1, fontSize: 12, color: theme.textSecondary, lineHeight: 18 },
    systemTime: { fontSize: 11, color: theme.label },

    emptyWrap: { alignItems: 'center', paddingVertical: 40, gap: 8 },
    emptyTitle: { fontSize: 16, fontWeight: '700', color: theme.text },
    emptyText: { fontSize: 13, color: theme.textSecondary, textAlign: 'center', lineHeight: 20 },
    emptyBtn: { marginTop: 8, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: theme.primary, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 12 },
    emptyBtnText: { fontSize: 14, fontWeight: '700', color: theme.newText },

    infoCard: { backgroundColor: card, borderRadius: RADIUS, borderWidth: StyleSheet.hairlineWidth, borderColor: border, marginBottom: 12, overflow: 'hidden' },
    infoCardTitle: { fontSize: 12, fontWeight: '800', color: theme.label, textTransform: 'uppercase', letterSpacing: 0.6, paddingHorizontal: 14, paddingTop: 14, marginBottom: 0 },
    infoCardDivider: { height: StyleSheet.hairlineWidth, backgroundColor: border, marginVertical: 12 },
    infoCardBookRow: { flexDirection: 'row', gap: 12, padding: 14 },
    infoCardCover: { width: 68, height: 100, borderRadius: 6 },
    infoCardCoverPlaceholder: { backgroundColor: isDark ? '#2A2A2A' : '#EFEFEF', alignItems: 'center', justifyContent: 'center' },
    infoCardBookMeta: { flex: 1, justifyContent: 'center', gap: 4 },
    infoCardBookTitle: { fontSize: 15, fontWeight: '800', color: theme.text },
    infoCardBookAuthor: { fontSize: 13, color: theme.textSecondary },
    infoCardCreatorRow: { paddingHorizontal: 14, paddingVertical: 12 },
    infoCardFieldLabel: { fontSize: 11, fontWeight: '700', color: theme.label, marginBottom: 8 },
    infoCardCreatorInner: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    infoCardCreatorAvatar: { width: 36, height: 36, borderRadius: 18 },
    infoCardCreatorFallback: { backgroundColor: theme.primary, alignItems: 'center', justifyContent: 'center' },
    infoCardCreatorInitials: { fontSize: 13, fontWeight: '800', color: theme.newText },
    infoCardCreatorName: { fontSize: 15, fontWeight: '700', color: theme.text },
    infoCardDescRow: { paddingHorizontal: 14, paddingBottom: 14 },
    infoCardDescText: { fontSize: 14, color: theme.textSecondary, lineHeight: 21 },
    infoRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 11 },
    infoRowBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: border },
    infoRowLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    infoRowLabel: { fontSize: 13, color: theme.textSecondary, fontWeight: '500' },
    infoRowValue: { fontSize: 13, fontWeight: '700', color: theme.text, maxWidth: '55%', textAlign: 'right' },
    infoProgressRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 4, paddingHorizontal: 14, paddingTop: 8 },
    infoProgressVal: { fontSize: 14, fontWeight: '800', color: theme.primary, minWidth: 36 },
    infoPartHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14 },
    infoPartInviteBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 9, paddingVertical: 5, backgroundColor: theme.primary + '18', borderRadius: 999, borderWidth: 1, borderColor: theme.primary + '40' },
    infoPartInviteBtnText: { fontSize: 11, fontWeight: '700', color: theme.primary },
    infoEmptyText: { fontSize: 13, color: theme.textSecondary, paddingHorizontal: 14, paddingBottom: 14, paddingTop: 8 },
    infoPartRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 14, gap: 10 },
    infoPartRowBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: border },
    infoPartAvatar: { width: 36, height: 36, borderRadius: 18 },
    infoPartAvatarFallback: { alignItems: 'center', justifyContent: 'center' },
    infoPartAvatarText: { fontSize: 12, fontWeight: '800' },
    infoPartInfo: { flex: 1 },
    infoPartNameRow: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 4 },
    infoPartName: { fontSize: 13, fontWeight: '700', color: theme.text },
    infoPartProgressRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    infoPartProgressBar: { flex: 1, height: 4, borderRadius: 999, backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : '#E8E8E8', overflow: 'hidden' },
    infoPartProgressFill: { height: '100%', borderRadius: 999, backgroundColor: theme.primary },
    infoPartProgressVal: { fontSize: 10, fontWeight: '600', color: theme.label, minWidth: 20 },
    infoPartRank: { fontSize: 12, fontWeight: '800', color: theme.label },
    progressTrack: { flex: 1, height: 8, borderRadius: 999, backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : '#E8E8E8', overflow: 'hidden' },
    progressFill: { height: '100%', borderRadius: 999, backgroundColor: theme.primary },
    creatorTag: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 6, paddingVertical: 2, backgroundColor: theme.primary + '20', borderRadius: 999 },
    creatorTagText: { fontSize: 9, fontWeight: '800', color: theme.primary },
    manageRow: { flexDirection: 'row', gap: 10, paddingHorizontal: 14, paddingBottom: 14 },
    manageSecBtn: { flex: 1, height: 42, borderRadius: 10, borderWidth: 1, borderColor: border, backgroundColor: isDark ? bg : '#FFFFFF', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
    manageSecBtnText: { fontSize: 13, fontWeight: '700', color: theme.text },
    managePriBtn: { flex: 2, height: 42, borderRadius: 10, backgroundColor: theme.primary, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
    managePriBtnText: { fontSize: 13, fontWeight: '800', color: theme.newText },

    progressCard: { borderWidth: 1, borderRadius: 12, padding: 14, marginBottom: 10 },
    progressCardTop: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
    progressCardIconWrap: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
    progressCardLabel: { flex: 1, fontSize: 12, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.5 },
    progressCardCheck: { width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
    progressCardBody: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
    progressCardNumber: { fontSize: 48, fontWeight: '900', letterSpacing: -2, lineHeight: 52 },
    progressCardUnit: { fontSize: 13, fontWeight: '700', lineHeight: 18, paddingBottom: 4 },

    rankingHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 14 },
    rankingHeaderTitle: { fontSize: 15, fontWeight: '800', color: theme.text },
    rankingCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: card, borderRadius: RADIUS, padding: 12, marginBottom: 10, borderWidth: StyleSheet.hairlineWidth, borderColor: border, gap: 10 },
    rankingPos: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#F4F5F7' },
    rankingPosText: { fontSize: 18 },
    rankingAvatar: { width: 36, height: 36, borderRadius: 18 },
    rankingAvatarFallback: { alignItems: 'center', justifyContent: 'center' },
    rankingAvatarText: { fontSize: 12, fontWeight: '800' },
    rankingName: { fontSize: 13, fontWeight: '700', color: theme.text, marginBottom: 5 },
    rankingBarWrap: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    rankingBar: { flex: 1, height: 5, borderRadius: 999, backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : '#E8E8E8', overflow: 'hidden' },
    rankingBarFill: { height: '100%', borderRadius: 999 },
    rankingPct: { fontSize: 10, color: theme.label, fontWeight: '600', minWidth: 28 },
    rankingValue: { fontSize: 16, fontWeight: '800', color: theme.primary, minWidth: 32, textAlign: 'right' },

    fab: { position: 'absolute', right: SPACING.md, bottom: 28, width: 54, height: 54, borderRadius: 27, backgroundColor: theme.primary, alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 6 },
    leaveButton: { height: 46, borderRadius: 12, marginTop: 16, backgroundColor: theme.error || '#EF4444', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
    leaveButtonText: { color: '#FFFFFF', fontWeight: '800', fontSize: 14 },

    // ── Modal ──
    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' },
    modalCard: { backgroundColor: card, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: SPACING.md, paddingTop: SPACING.md, paddingBottom: 28, minHeight: '70%', maxHeight: '88%' },
    modalHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
    modalTitle: { fontSize: 20, fontWeight: '800', color: theme.text },
    modalSubtitle: { fontSize: 13, color: theme.textSecondary, marginBottom: 14, lineHeight: 20 },
    modalCloseBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: isDark ? '#2A2A2A' : '#F4F5F7' },
    searchBox: { minHeight: 46, borderRadius: 12, borderWidth: 1, borderColor: border, backgroundColor: isDark ? bg : '#FFFFFF', paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
    searchInput: { flex: 1, color: theme.text, fontSize: 14, paddingVertical: 10 },
    editPostInput: { minHeight: 130, borderRadius: 12, borderWidth: 1, borderColor: border, backgroundColor: isDark ? bg : '#FAFAFA', paddingHorizontal: 12, paddingVertical: 12, fontSize: 14, color: theme.text, marginBottom: 16, textAlignVertical: 'top' }, // ← novo

    chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 },
    chip: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: theme.primary + '18', borderWidth: 1, borderColor: theme.primary + '44', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 4, maxWidth: 160 },
    chipAvatar: { width: 22, height: 22, borderRadius: 11 },
    chipAvatarFallback: { width: 22, height: 22, borderRadius: 11, backgroundColor: theme.primary + '40', alignItems: 'center', justifyContent: 'center' },
    chipAvatarText: { fontSize: 9, fontWeight: '800', color: theme.newText || '#2D3436' },
    chipText: { fontSize: 12, fontWeight: '700', color: theme.primary, flex: 1 },

    modalList: { flex: 1, marginBottom: 12 },
    modalStateWrap: { minHeight: 100, alignItems: 'center', justifyContent: 'center', gap: 8 },
    modalStateText: { color: theme.textSecondary, fontSize: 14, textAlign: 'center' },
    userRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: isDark ? bg : '#FAFAFA', borderWidth: 1, borderColor: border, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, marginBottom: 8 },
    userRowSelected: { borderColor: theme.primary, backgroundColor: isDark ? '#2A2A2A' : '#FFF8D6' },
    userAvatar: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.primary, marginRight: 12, overflow: 'hidden' },
    userAvatarImg: { width: 40, height: 40, borderRadius: 20, marginRight: 12, borderWidth: 1, borderColor: border },
    userAvatarText: { color: theme.newText, fontSize: 14, fontWeight: '800' },
    userName: { fontSize: 14, fontWeight: '700', color: theme.text },
    userUsername: { marginTop: 1, fontSize: 12, color: theme.textSecondary },
    checkWrap: { width: 24, height: 24, borderRadius: 12, borderWidth: 1, borderColor: border, alignItems: 'center', justifyContent: 'center' },
    checkWrapSelected: { backgroundColor: theme.primary, borderColor: theme.primary },
    modalActions: { flexDirection: 'row', gap: 10 },
    modalSecBtn: { flex: 1, minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: border, alignItems: 'center', justifyContent: 'center', backgroundColor: isDark ? bg : '#FFFFFF' },
    modalSecBtnText: { color: theme.text, fontSize: 14, fontWeight: '700' },
    modalPriBtn: { flex: 2, minHeight: 48, borderRadius: 12, backgroundColor: theme.primary, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8 },
    modalPriBtnText: { color: theme.newText, fontSize: 14, fontWeight: '800' },
  });
}