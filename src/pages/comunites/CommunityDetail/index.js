import React, { useCallback, useContext, useMemo, useRef, useState, useEffect } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Platform,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  StatusBar,
  Pressable,
  KeyboardAvoidingView,
} from 'react-native';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import Ionicons from 'react-native-vector-icons/Ionicons';
import axios from 'axios';
import RNShare from 'react-native-share';
import ViewShot from 'react-native-view-shot';

import { ThemeContext } from '../../../../context/ThemeContext.js';
import { AuthContext } from '../../../../context/AuthContext.js';
import { API_BASE_URL } from '../../../config/api.js';
import { useDarkMode } from '../../../hooks/useDarkMode.js';
import { APP_NAME, APP_VERSION, APP_LINK, APP_LOGO, SHARE_CONFIG } from '../../../config/appConfig.js';

// ─── Helpers ──────────────────────────────────────────────────────────────────
const normalizeId = value => {
  if (!value) return null;
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  if (typeof value === 'object') {
    const raw = value._id || value.id || value.userId || null;
    return raw ? String(raw) : null;
  }
  return null;
};

const extractDisplayName = obj => {
  if (!obj || typeof obj !== 'object') return null;
  return obj.nome_completo || obj.fullName || obj.name || obj.nome ||
    obj.username || obj.userName || obj.displayName || null;
};

const extractPhotoUrl = obj => {
  if (!obj || typeof obj !== 'object') return null;
  return obj.foto_perfil || obj.photoUrl || obj.photoURL ||
    obj.avatar || obj.profilePicture || obj.photo || null;
};

const getInitials = name => {
  if (!name) return '?';
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const formatRelative = value => {
  if (!value) return '';
  try {
    const d       = new Date(value);
    const diffMs  = Date.now() - d.getTime();
    const diffMin = Math.floor(diffMs / 60000);
    const diffH   = Math.floor(diffMs / 3600000);
    const diffD   = Math.floor(diffMs / 86400000);
    if (diffMin < 1)  return 'agora';
    if (diffMin < 60) return `${diffMin}min`;
    if (diffH   < 24) return `${diffH}h`;
    if (diffD   < 7)  return `${diffD}d`;
    return d.toLocaleDateString('pt-BR');
  } catch { return ''; }
};

// ─────────────────────────────────────────────────────────────────────────────
const CommunityDetail = () => {
  const navigation          = useNavigation();
  const route               = useRoute();
  const { communityId }     = route.params || {};
  const { theme }           = useContext(ThemeContext);
  const isDarkMode          = useDarkMode();
  const { userToken, userMongoId } = useContext(AuthContext);

  // ── State principal ───────────────────────────────────────────────────────
  const [loading, setLoading]     = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [community, setCommunity] = useState(null);
  const [posts, setPosts]         = useState([]);

  // ── State de curtidas: { [postId]: { liked, count } } ────────────────────
  const [likeState, setLikeState] = useState({});
  const [likePending, setLikePending] = useState({});

  // ── State de comentários ──────────────────────────────────────────────────
  const [commentsModalPostId, setCommentsModalPostId] = useState(null);
  const [comments, setComments]         = useState([]);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentText, setCommentText]   = useState('');
  const [commentSending, setCommentSending] = useState(false);
  const [replyTo, setReplyTo]           = useState(null); // { id, authorName }

  // ── State de convite ──────────────────────────────────────────────────────
  const [inviteModalVisible, setInviteModalVisible]   = useState(false);
  const [inviteQuery, setInviteQuery]                 = useState('');
  const [inviteUsers, setInviteUsers]                 = useState([]);
  const [inviteLoading, setInviteLoading]             = useState(false);
  const [inviteSending, setInviteSending]             = useState(false);
  const [selectedInviteUsers, setSelectedInviteUsers] = useState([]);

  const inviteCardRef    = useRef(null);
  const commentInputRef  = useRef(null);

  // ── Cores ─────────────────────────────────────────────────────────────────
  const onPrimary         = '#2D3436';
  const headerBorder      = isDarkMode ? '#3A3208' : '#F6E68B';
  const heroBg            = isDarkMode ? '#1C1600' : '#FFF6B0';
  const heroText          = isDarkMode ? '#FFFFFF' : '#2D3436';
  const heroTextSub       = isDarkMode ? '#CCCCCC' : '#636E72';
  const statCardBg        = isDarkMode ? '#2C2200' : 'rgba(255,255,255,0.78)';
  const statBorder        = isDarkMode ? '#5A4A00' : 'transparent';
  const heroIconBg        = isDarkMode ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.75)';
  const softBlue          = isDarkMode ? '#1E2C42' : '#EEF4FF';
  const whiteSoft         = isDarkMode ? 'rgba(255,255,255,0.10)' : '#FFFFFF';
  const searchBg          = isDarkMode ? '#2A2A2A' : '#F5F5F5';
  const searchBorder      = isDarkMode ? '#3A3A3A' : '#E0E0E0';
  const manageButtonBg    = isDarkMode ? '#1A2535' : '#EEF5FF';
  const manageButtonBorder= isDarkMode ? '#2A3A55' : '#CFE0FF';
  const inviteNotifBg     = isDarkMode ? '#1A2535' : '#EEF5FF';
  const inviteNotifBorder = isDarkMode ? '#2A3A55' : '#CFE0FF';
  const leaveButtonBg     = isDarkMode ? '#2A1215' : '#FFF6F7';
  const leaveButtonBorder = isDarkMode ? '#5A2030' : '#F1C0C6';
  const modalBg           = isDarkMode ? '#1E1E1E' : '#FFFFFF';
  const modalText         = isDarkMode ? '#FFFFFF' : '#2D3436';
  const modalTextSub      = isDarkMode ? '#B0B0B0' : '#636E72';
  const modalCloseBg      = isDarkMode ? '#2A2A2A' : '#F4F5F7';
  const userRowBg         = isDarkMode ? '#2A2A2A' : '#FAFAFA';
  const userRowBgSel      = isDarkMode ? '#3A3A2A' : '#FFF8D6';
  const userNameColor     = isDarkMode ? '#FFFFFF' : '#2D3436';
  const userSubColor      = isDarkMode ? '#AAAAAA' : '#636E72';
  const inputTextColor    = isDarkMode ? '#FFFFFF' : '#2D3436';
  const commentBg         = isDarkMode ? '#252525' : '#F8F9FA';
  const commentBorder     = isDarkMode ? '#333' : '#EBEBEB';

  const styles = useMemo(() => createStyles(theme, isDarkMode), [theme, isDarkMode]);

  // ─── Fetch ────────────────────────────────────────────────────────────────
  const fetchCommunity = useCallback(async () => {
    const res = await axios.get(`${API_BASE_URL}/communities/${communityId}`, {
      headers: { Authorization: `Bearer ${userToken}` },
      params:  { userId: userMongoId },
    });
    return res.data;
  }, [communityId, userMongoId, userToken]);

  const fetchPosts = useCallback(async () => {
    const res = await axios.get(`${API_BASE_URL}/communities/${communityId}/posts`, {
      params: { page: 1, limit: 50 },
    });
    const data = res?.data;
    return Array.isArray(data) ? data
      : Array.isArray(data?.data) ? data.data
      : Array.isArray(data?.posts) ? data.posts
      : [];
  }, [communityId]);

  // Inicializa likeState a partir dos posts carregados
  const initLikeState = useCallback(async (loadedPosts) => {
    if (!userMongoId || !loadedPosts.length) return;
    const entries = await Promise.all(
      loadedPosts.map(async (post) => {
        try {
          const res = await axios.get(
            `${API_BASE_URL}/communities/${communityId}/posts/${post._id}/like`,
            { params: { userId: userMongoId } },
          );
          return [post._id, { liked: !!res.data?.liked, count: res.data?.likesCount ?? post.likesCount ?? 0 }];
        } catch {
          return [post._id, { liked: false, count: post.likesCount ?? 0 }];
        }
      }),
    );
    setLikeState(Object.fromEntries(entries));
  }, [communityId, userMongoId]);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const [communityData, postsData] = await Promise.all([fetchCommunity(), fetchPosts()]);
      setCommunity(communityData);
      setPosts(postsData);
      initLikeState(postsData);
    } catch {
      Alert.alert('Erro', 'Não foi possível carregar a comunidade.');
      navigation.navigate('CommunitiesHome');
    } finally {
      setLoading(false);
    }
  }, [fetchCommunity, fetchPosts, initLikeState, navigation]);

  const onRefresh = useCallback(async () => {
    try {
      setRefreshing(true);
      const [communityData, postsData] = await Promise.all([fetchCommunity(), fetchPosts()]);
      setCommunity(communityData);
      setPosts(postsData);
      initLikeState(postsData);
    } catch {} finally { setRefreshing(false); }
  }, [fetchCommunity, fetchPosts, initLikeState]);

  useFocusEffect(useCallback(() => { if (communityId) load(); }, [communityId, load]));

  // ─── Permissões ───────────────────────────────────────────────────────────
  const ownerId   = typeof community?.ownerId === 'string' ? community?.ownerId : community?.ownerId?._id || community?.ownerId;
  const isOwner   = String(ownerId) === String(userMongoId);
  const isMember  = isOwner || !!community?.membership;
  const isManager = isOwner || community?.membership?.role === 'moderator' || community?.membership?.role === 'owner';
  const getTypeLabel = type => ({ open: 'Aberta', closed: 'Fechada', private: 'Privada' }[type] || type);

  // ─── Curtida ──────────────────────────────────────────────────────────────
  const handleToggleLike = useCallback(async (postId) => {
    if (!userMongoId || likePending[postId]) return;

    // Atualização otimista
    setLikeState(prev => {
      const cur   = prev[postId] || { liked: false, count: 0 };
      const liked = !cur.liked;
      return { ...prev, [postId]: { liked, count: cur.count + (liked ? 1 : -1) } };
    });
    setLikePending(prev => ({ ...prev, [postId]: true }));

    try {
      const res = await axios.post(
        `${API_BASE_URL}/communities/${communityId}/posts/${postId}/like`,
        { userId: userMongoId },
      );
      setLikeState(prev => ({
        ...prev,
        [postId]: { liked: !!res.data?.liked, count: res.data?.likesCount ?? prev[postId]?.count ?? 0 },
      }));
    } catch {
      // Reverte no erro
      setLikeState(prev => {
        const cur   = prev[postId] || { liked: false, count: 0 };
        const liked = !cur.liked;
        return { ...prev, [postId]: { liked, count: cur.count + (liked ? 1 : -1) } };
      });
    } finally {
      setLikePending(prev => ({ ...prev, [postId]: false }));
    }
  }, [communityId, userMongoId, likePending]);

  // ─── Comentários ──────────────────────────────────────────────────────────
  const openComments = useCallback(async (postId) => {
    setCommentsModalPostId(postId);
    setCommentText('');
    setReplyTo(null);
    setComments([]);
    try {
      setCommentsLoading(true);
      const res = await axios.get(
        `${API_BASE_URL}/communities/${communityId}/posts/${postId}/comments`,
        { params: { page: 1, limit: 50 } },
      );
      const data = res.data;
      setComments(Array.isArray(data) ? data : Array.isArray(data?.data) ? data.data : []);
    } catch {
      setComments([]);
    } finally {
      setCommentsLoading(false);
    }
  }, [communityId]);

  const closeComments = useCallback(() => {
    setCommentsModalPostId(null);
    setComments([]);
    setCommentText('');
    setReplyTo(null);
  }, []);

  const handleSendComment = useCallback(async () => {
    if (!commentText.trim() || !userMongoId || commentSending) return;
    try {
      setCommentSending(true);
      const res = await axios.post(
        `${API_BASE_URL}/communities/${communityId}/posts/${commentsModalPostId}/comments`,
        { content: commentText.trim(), parentId: replyTo?.id || undefined, userId: userMongoId },
      );
      const newComment = res.data;
      if (replyTo) {
        // Adiciona reply dentro do comentário pai
        setComments(prev => prev.map(c =>
          String(c._id) === String(replyTo.id)
            ? { ...c, replies: [...(c.replies || []), newComment] }
            : c,
        ));
      } else {
        setComments(prev => [...prev, { ...newComment, replies: [] }]);
      }
      // Atualiza contador no post
      setPosts(prev => prev.map(p =>
        String(p._id) === String(commentsModalPostId)
          ? { ...p, commentsCount: (p.commentsCount || 0) + 1 }
          : p,
      ));
      setCommentText('');
      setReplyTo(null);
    } catch {
      Alert.alert('Erro', 'Não foi possível enviar o comentário.');
    } finally {
      setCommentSending(false);
    }
  }, [commentText, userMongoId, communityId, commentsModalPostId, replyTo, commentSending]);

  const handleDeleteComment = useCallback(async (commentId, parentId) => {
    Alert.alert('Excluir comentário', 'Deseja remover este comentário?', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Excluir', style: 'destructive', onPress: async () => {
        try {
          await axios.delete(
            `${API_BASE_URL}/communities/${communityId}/posts/${commentsModalPostId}/comments/${commentId}`,
            { data: { userId: userMongoId } },
          );
          if (parentId) {
            setComments(prev => prev.map(c =>
              String(c._id) === String(parentId)
                ? { ...c, replies: (c.replies || []).filter(r => String(r._id) !== String(commentId)) }
                : c,
            ));
          } else {
            setComments(prev => prev.filter(c => String(c._id) !== String(commentId)));
            setPosts(prev => prev.map(p =>
              String(p._id) === String(commentsModalPostId)
                ? { ...p, commentsCount: Math.max(0, (p.commentsCount || 0) - 1) }
                : p,
            ));
          }
        } catch { Alert.alert('Erro', 'Não foi possível remover o comentário.'); }
      }},
    ]);
  }, [communityId, commentsModalPostId, userMongoId]);

  // ─── Modal de convite ─────────────────────────────────────────────────────
  useEffect(() => {
    if (!inviteModalVisible || !userMongoId) return;
    const run = async () => {
      try {
        setInviteLoading(true);
        const res = await axios.get(`${API_BASE_URL}/connections/${userMongoId}/mutual-friends`);
        const raw = Array.isArray(res.data) ? res.data : [];
        setInviteUsers(raw
          .filter(u => { if (!inviteQuery.trim()) return true; const q = inviteQuery.trim().toLowerCase(); return (u.nome_completo || '').toLowerCase().includes(q) || (u.username || '').toLowerCase().includes(q); })
          .map(u => ({ _id: String(u._id), id: String(u._id), nome_completo: u.nome_completo || u.username || 'Usuário', username: u.username || '', email: u.email || '', foto_perfil: u.foto_perfil || null })),
        );
      } catch { setInviteUsers([]); } finally { setInviteLoading(false); }
    };
    const t = setTimeout(run, 300);
    return () => clearTimeout(t);
  }, [inviteModalVisible, inviteQuery, userMongoId]);

  const toggleUserSelection = user => {
    const id = normalizeId(user?._id || user?.id || user?.userId);
    if (!id) return;
    setSelectedInviteUsers(prev => {
      const exists = prev.some(i => normalizeId(i?._id || i?.id || i?.userId) === id);
      return exists ? prev.filter(i => normalizeId(i?._id || i?.id || i?.userId) !== id) : [...prev, user];
    });
  };

  const openInviteModal = () => { if (!userMongoId) { Alert.alert('Erro', 'Usuário não identificado.'); return; } setInviteQuery(''); setInviteUsers([]); setSelectedInviteUsers([]); setInviteModalVisible(true); };
  const closeInviteModal = () => { setInviteModalVisible(false); setInviteQuery(''); setInviteUsers([]); setSelectedInviteUsers([]); };

  const handleSendInvites = async () => {
    if (!userMongoId || !selectedInviteUsers.length) { Alert.alert('Atenção', 'Selecione ao menos um usuário.'); return; }
    try {
      setInviteSending(true);
      const ids = selectedInviteUsers.map(u => normalizeId(u?._id || u?.id || u?.userId)).filter(Boolean);
      await Promise.all(ids.map(targetUserId =>
        axios.post(`${API_BASE_URL}/communities/${communityId}/invite`, { userId: userMongoId, targetUserId },
          { headers: { Authorization: `Bearer ${userToken}` } }),
      ));
      Alert.alert('Sucesso', `Convite${ids.length > 1 ? 's' : ''} enviado${ids.length > 1 ? 's' : ''} com sucesso.`);
      closeInviteModal();
    } catch { Alert.alert('Erro', 'Não foi possível enviar os convites.'); }
    finally { setInviteSending(false); }
  };

  // ─── Ações de membro ──────────────────────────────────────────────────────
  const handleJoin = async () => {
    try {
      await axios.post(`${API_BASE_URL}/communities/${communityId}/join`, { answers: [], userId: userMongoId }, { headers: { Authorization: `Bearer ${userToken}` } });
      Alert.alert('Sucesso', community?.type === 'open' ? 'Você entrou na comunidade.' : 'Solicitação enviada com sucesso.');
      load();
    } catch (error) { Alert.alert('Erro', error?.response?.data?.message || 'Não foi possível entrar na comunidade.'); }
  };

  const handleLeave = async () => {
    Alert.alert('Sair da comunidade', 'Deseja realmente sair desta comunidade?', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Sair', style: 'destructive', onPress: async () => {
        try {
          await axios.post(`${API_BASE_URL}/communities/${communityId}/leave`, { userId: userMongoId }, { headers: { Authorization: `Bearer ${userToken}` } });
          Alert.alert('Sucesso', 'Você saiu da comunidade.');
          navigation.navigate('CommunitiesHome');
        } catch (error) { Alert.alert('Erro', error?.response?.data?.message || 'Não foi possível sair da comunidade.'); }
      }},
    ]);
  };

  const normalizeFileUrl = uri => (!uri ? '' : uri.startsWith('file://') ? uri : `file://${uri}`);
  const buildCommunityInviteMessage = () =>
    `📚 Você foi convidado para participar da comunidade "${community?.name}" no ${APP_NAME}!\n\n` +
    `${community?.description ? `${community.description}\n\n` : ''}Baixe o app e entre na comunidade:\n${APP_LINK}`;

  const handleShareCommunity = async () => {
    try {
      if (!inviteCardRef.current?.capture) throw new Error('Card não encontrado.');
      const rawUri = await inviteCardRef.current.capture();
      await RNShare.open({ title: `Convite para ${community?.name} - ${APP_NAME}`, message: buildCommunityInviteMessage(), url: normalizeFileUrl(rawUri), type: 'image/png', failOnCancel: false, ...(Platform.OS === 'android' ? { useInternalStorage: true } : {}) });
    } catch (error) { if (!String(error?.message || '').toLowerCase().includes('cancel')) Alert.alert('Erro', 'Não foi possível compartilhar o convite.'); }
  };

  // ─── Render comentário ────────────────────────────────────────────────────
  const renderComment = (comment, parentId = null) => {
    const author      = comment?.authorId || {};
    const authorName  = extractDisplayName(author) || 'Usuário';
    const authorPhoto = extractPhotoUrl(author);
    const isOwnComment = String(normalizeId(author)) === String(userMongoId);
    const isReply = !!parentId;

    return (
      <View key={comment._id} style={[styles.commentItem, isReply && styles.commentReply, { backgroundColor: commentBg, borderColor: commentBorder }]}>
        <View style={styles.commentHeader}>
          {authorPhoto ? (
            <Image source={{ uri: authorPhoto }} style={styles.commentAvatar} />
          ) : (
            <View style={[styles.commentAvatar, styles.commentAvatarFallback, { backgroundColor: theme.primary + '30' }]}>
              <Text style={[styles.commentAvatarText, { color: theme.primary }]}>{getInitials(authorName)}</Text>
            </View>
          )}
          <View style={{ flex: 1 }}>
            <View style={styles.commentMeta}>
              <Text style={[styles.commentAuthor, { color: theme.text }]}>{authorName}</Text>
              <Text style={[styles.commentTime, { color: theme.textSecondary }]}>{formatRelative(comment.createdAt)}</Text>
            </View>
            <Text style={[styles.commentContent, { color: theme.text }]}>{comment.content}</Text>
            {!isReply && (
              <Pressable onPress={() => { setReplyTo({ id: comment._id, authorName }); commentInputRef.current?.focus(); }} style={styles.commentReplyBtn}>
                <Text style={[styles.commentReplyBtnText, { color: theme.primary }]}>Responder</Text>
              </Pressable>
            )}
          </View>
          {(isOwnComment || isManager) && (
            <Pressable onPress={() => handleDeleteComment(comment._id, parentId)} hitSlop={8} style={styles.commentDeleteBtn}>
              <Icon name="delete-outline" size={16} color={theme.textSecondary} />
            </Pressable>
          )}
        </View>
        {/* Replies */}
        {!isReply && Array.isArray(comment.replies) && comment.replies.map(reply => renderComment(reply, comment._id))}
      </View>
    );
  };

  // ─── Render post ──────────────────────────────────────────────────────────
  const renderPost = post => {
    const authorObj   = post?.authorId || {};
    const author      = extractDisplayName(authorObj) || 'Usuário';
    const authorPhoto = extractPhotoUrl(authorObj);
    const postId      = post._id;
    const ls          = likeState[postId] || { liked: false, count: post.likesCount ?? 0 };
    const commCount   = post.commentsCount ?? 0;

    return (
      <View key={postId} style={[styles.postCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
        {/* Cabeçalho */}
        <View style={styles.postHeader}>
          <View style={styles.postAuthorWrap}>
            {authorPhoto ? (
              <Image source={{ uri: authorPhoto }} style={styles.postAvatarImage} />
            ) : (
              <View style={[styles.postAvatar, { backgroundColor: softBlue, borderColor: theme.border }]}>
                <Ionicons name="person-outline" size={16} color={theme.textSecondary} />
              </View>
            )}
            <View>
              <Text style={[styles.postAuthor, { color: theme.text }]}>{author}</Text>
              <Text style={[styles.postDate, { color: theme.textSecondary }]}>
                {post?.createdAt ? formatRelative(post.createdAt) : ''}
              </Text>
            </View>
          </View>
          <View style={[styles.postTypeBadge, { backgroundColor: whiteSoft }]}>
            <Text style={[styles.postTypeText, { color: theme.textSecondary }]}>{post.type}</Text>
          </View>
        </View>

        {/* Conteúdo */}
        <Text style={[styles.postContent, { color: theme.text }]}>{post.content}</Text>

        {!!post?.bookId?.title && (
          <View style={[styles.bookBox, { backgroundColor: softBlue }]}>
            <Text style={[styles.bookTitle, { color: theme.text }]}>{post.bookId.title}</Text>
            {!!post?.bookId?.authors?.length && (
              <Text style={[styles.bookAuthors, { color: theme.textSecondary }]}>{post.bookId.authors.join(', ')}</Text>
            )}
          </View>
        )}

        {/* ── Rodapé com ações ── */}
        <View style={styles.postActions}>
          {/* Curtir */}
          <Pressable
            style={styles.postActionBtn}
            onPress={() => handleToggleLike(postId)}
            disabled={!!likePending[postId]}
          >
            {likePending[postId] ? (
              <ActivityIndicator size={14} color={theme.primary} />
            ) : (
              <Icon
                name={ls.liked ? 'favorite' : 'favorite-border'}
                size={20}
                color={ls.liked ? '#EF4444' : theme.textSecondary}
              />
            )}
            <Text style={[styles.postActionCount, { color: ls.liked ? '#EF4444' : theme.textSecondary }]}>
              {ls.count}
            </Text>
          </Pressable>

          {/* Comentários */}
          <Pressable style={styles.postActionBtn} onPress={() => openComments(postId)}>
            <Icon name="chat-bubble-outline" size={19} color={theme.textSecondary} />
            <Text style={[styles.postActionCount, { color: theme.textSecondary }]}>{commCount}</Text>
          </Pressable>
        </View>
      </View>
    );
  };

  // ─── Loading ──────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.bg || theme.background }]}>
        <StatusBar barStyle="dark-content" backgroundColor={theme.primary} translucent={false} />
        <View style={[styles.header, { backgroundColor: theme.primary, borderBottomColor: headerBorder }]}>
          <View style={styles.heroRow}>
            <TouchableOpacity onPress={() => navigation.navigate('CommunitiesHome')} style={styles.iconBtn}>
              <Ionicons name="chevron-back" size={22} color={onPrimary} />
            </TouchableOpacity>
            <Text style={[styles.headerTitle, { color: onPrimary }]}>Comunidade</Text>
            <View style={styles.iconBtn} />
          </View>
        </View>
        <View style={styles.centerState}><ActivityIndicator size="large" color={theme.primary || '#F3D00F'} /></View>
      </SafeAreaView>
    );
  }
  if (!community) return null;

  // ─── Render principal ─────────────────────────────────────────────────────
  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.bg || theme.background }]}>
      <StatusBar barStyle="dark-content" backgroundColor={theme.primary} translucent={false} />

      {/* Card de compartilhamento (offscreen) */}
      <View pointerEvents="none" style={styles.shareCaptureRoot}>
        <ViewShot ref={inviteCardRef} options={{ format: 'png', quality: 1, result: 'tmpfile', fileName: 'bibliotech-comunidade-convite' }} style={styles.shareCaptureShot}>
          <View collapsable={false} style={styles.shareInviteCard}>
            <View style={styles.shareInviteHeader}>
              <Image source={APP_LOGO} style={styles.shareInviteLogo} resizeMode="contain" />
              <View style={styles.shareInviteHeaderText}>
                <Text style={styles.shareInviteAppName}>{APP_NAME}</Text>
                <Text style={styles.shareInviteAppTag}>{SHARE_CONFIG.INVITE_CARD_TAG}</Text>
              </View>
            </View>
            <View style={styles.shareInviteBadge}><Text style={styles.shareInviteBadgeText}>Convite para comunidade</Text></View>
            <Text style={styles.shareInviteTitle}>{community.name}</Text>
            {!!community.description && <Text style={styles.shareInviteDescription}>{community.description}</Text>}
            <View style={styles.shareInviteLinkBox}>
              <Text style={styles.shareInviteLinkLabel}>Baixe o app e participe</Text>
              <Text style={styles.shareInviteLink}>{APP_LINK}</Text>
            </View>
            <View style={styles.shareInviteFooter}><Text style={styles.shareInviteFooterText}>{SHARE_CONFIG.INVITE_CARD_FOOTER} • v{APP_VERSION}</Text></View>
          </View>
        </ViewShot>
      </View>

      {/* Header */}
      <View style={[styles.header, { backgroundColor: theme.primary, borderBottomColor: headerBorder }]}>
        <View style={styles.heroRow}>
          <TouchableOpacity onPress={() => navigation.navigate('CommunitiesHome')} style={styles.iconBtn}>
            <Ionicons name="chevron-back" size={22} color={onPrimary} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: onPrimary }]}>Comunidade</Text>
          <TouchableOpacity onPress={() => navigation.navigate('CommunitiesHome')} style={styles.iconBtn}>
            <Ionicons name="home-outline" size={20} color={onPrimary} />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        style={[styles.container, { backgroundColor: theme.bg || theme.background }]}
        contentContainerStyle={styles.contentContainer}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        showsVerticalScrollIndicator={false}
      >
        {/* Hero */}
        <View style={[styles.heroCard, { backgroundColor: heroBg }]}>
          {community.coverImage ? (
            <Image source={{ uri: community.coverImage }} style={styles.coverImage} />
          ) : (
            <View style={[styles.coverFallback, { backgroundColor: heroIconBg }]}>
              <Icon name="groups" size={34} color={heroText} />
            </View>
          )}
          <View style={styles.heroContent}>
            <Text style={[styles.heroTitle, { color: heroText }]}>{community.name}</Text>
            <Text style={[styles.heroSubtitle, { color: heroTextSub }]}>{community.description || 'Sem descrição cadastrada.'}</Text>
            <View style={styles.metaRow}>
              {[getTypeLabel(community.type), `${community.memberCount || 0} membros`, community.category].filter(Boolean).map((label, i) => (
                <View key={i} style={[styles.metaChip, { backgroundColor: statCardBg, borderWidth: isDarkMode ? 1 : 0, borderColor: statBorder }]}>
                  <Text style={[styles.metaChipText, { color: heroTextSub }]}>{label}</Text>
                </View>
              ))}
            </View>
          </View>
        </View>

        {!isMember ? (
          <TouchableOpacity style={[styles.primaryButton, { backgroundColor: theme.primary || '#F3D00F' }]} activeOpacity={0.9} onPress={handleJoin}>
            <Text style={styles.primaryButtonText}>{community.type === 'open' ? 'Entrar na comunidade' : 'Solicitar entrada'}</Text>
          </TouchableOpacity>
        ) : (
          <View style={styles.memberActions}>
            <TouchableOpacity style={[styles.secondaryButton, { backgroundColor: theme.card, borderColor: theme.border }]} activeOpacity={0.9} onPress={() => navigation.navigate('CommunityMembers', { communityId, communityName: community.name, isManager })}>
              <Text style={styles.secondaryButtonText}>Ver membros</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.secondaryButton, { backgroundColor: theme.card, borderColor: theme.border }]} activeOpacity={0.9} onPress={() => navigation.navigate('CreateCommunityPost', { communityId, communityName: community.name })}>
              <Text style={styles.secondaryButtonText}>Novo post</Text>
            </TouchableOpacity>
          </View>
        )}

        {isMember && (
          <View style={styles.inviteActionsRow}>
            <TouchableOpacity style={[styles.inviteNotifButton, { backgroundColor: inviteNotifBg, borderColor: inviteNotifBorder }]} activeOpacity={0.9} onPress={openInviteModal}>
              <Ionicons name="notifications-outline" size={17} color="#4E8CFF" />
              <Text style={styles.inviteNotifButtonText}>Convidar pelo app</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.inviteLinkButton, { backgroundColor: theme.primary || '#F3D00F' }]} activeOpacity={0.9} onPress={handleShareCommunity}>
              <Ionicons name="share-social-outline" size={17} color="#2D3436" />
              <Text style={styles.inviteLinkButtonText}>Compartilhar link</Text>
            </TouchableOpacity>
          </View>
        )}

        {isMember && (
          <View style={[styles.inviteAppCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <Image source={APP_LOGO} style={styles.inviteLogo} resizeMode="contain" />
            <View style={styles.inviteAppContent}>
              <Text style={[styles.inviteAppTitle, { color: theme.text }]}>Convide amigos para o {APP_NAME}</Text>
              <Text style={[styles.inviteAppText, { color: theme.textSecondary }]}>Compartilhe esta comunidade com seus amigos e chame mais leitores para participar.</Text>
              <Text style={[styles.inviteAppLink, { color: theme.secondary || '#4E8CFF' }]} numberOfLines={1}>{APP_LINK}</Text>
              <Text style={[styles.inviteAppVersion, { color: theme.textSecondary }]}>Versão {APP_VERSION}</Text>
            </View>
          </View>
        )}

        {isManager && (
          <TouchableOpacity style={[styles.manageButton, { backgroundColor: manageButtonBg, borderColor: manageButtonBorder }]} activeOpacity={0.9} onPress={() => navigation.navigate('CommunityManage', { communityId, communityName: community.name })}>
            <Icon name="settings" size={18} color="#4E8CFF" />
            <Text style={styles.manageButtonText}>Gerenciar comunidade</Text>
          </TouchableOpacity>
        )}

        {isMember && !isOwner && (
          <TouchableOpacity style={[styles.leaveButton, { backgroundColor: leaveButtonBg, borderColor: leaveButtonBorder }]} activeOpacity={0.9} onPress={handleLeave}>
            <Text style={styles.leaveButtonText}>Sair da comunidade</Text>
          </TouchableOpacity>
        )}

        {!!community.rules?.length && (
          <View style={[styles.sectionCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>Regras</Text>
            {community.rules.map((rule, index) => (
              <Text key={`${rule}-${index}`} style={[styles.ruleText, { color: theme.textSecondary }]}>• {rule}</Text>
            ))}
          </View>
        )}

        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>Posts da comunidade</Text>
          <Text style={[styles.sectionSubtitle, { color: theme.textSecondary }]}>Acompanhe as publicações mais recentes</Text>
        </View>

        {posts.length === 0 ? (
          <View style={[styles.emptyCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <Ionicons name="chatbox-ellipses-outline" size={38} color={theme.textSecondary} />
            <Text style={[styles.emptyTitle, { color: theme.text }]}>Nenhum post ainda</Text>
            <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
              {isMember ? 'Seja o primeiro a compartilhar uma leitura ou recado.' : 'Entre na comunidade para acompanhar as publicações.'}
            </Text>
          </View>
        ) : posts.map(renderPost)}
      </ScrollView>

      {/* ─── Modal de comentários ─────────────────────────────────────────── */}
      <Modal visible={!!commentsModalPostId} animationType="slide" transparent onRequestClose={closeComments}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
          <View style={styles.modalOverlay}>
            <View style={[styles.commentsModal, { backgroundColor: modalBg }]}>
              {/* Cabeçalho */}
              <View style={styles.commentsModalHead}>
                <Text style={[styles.commentsModalTitle, { color: modalText }]}>Comentários</Text>
                <Pressable onPress={closeComments} hitSlop={10} style={[styles.modalCloseBtn, { backgroundColor: modalCloseBg }]}>
                  <Icon name="close" size={20} color={modalText} />
                </Pressable>
              </View>

              {/* Lista */}
              <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: 8 }} showsVerticalScrollIndicator={false}>
                {commentsLoading ? (
                  <View style={styles.commentsEmpty}>
                    <ActivityIndicator size="small" color={theme.primary} />
                    <Text style={[styles.commentsEmptyText, { color: modalTextSub }]}>Carregando...</Text>
                  </View>
                ) : comments.length === 0 ? (
                  <View style={styles.commentsEmpty}>
                    <Icon name="chat-bubble-outline" size={32} color={modalTextSub} />
                    <Text style={[styles.commentsEmptyText, { color: modalTextSub }]}>Nenhum comentário ainda. Seja o primeiro!</Text>
                  </View>
                ) : comments.map(c => renderComment(c, null))}
              </ScrollView>

              {/* Reply banner */}
              {!!replyTo && (
                <View style={[styles.replyBanner, { backgroundColor: theme.primary + '18', borderColor: theme.primary + '44' }]}>
                  <Icon name="reply" size={14} color={theme.primary} />
                  <Text style={[styles.replyBannerText, { color: theme.primary }]} numberOfLines={1}>
                    Respondendo a <Text style={{ fontWeight: '800' }}>{replyTo.authorName}</Text>
                  </Text>
                  <Pressable onPress={() => setReplyTo(null)} hitSlop={8}>
                    <Icon name="close" size={14} color={theme.primary} />
                  </Pressable>
                </View>
              )}

              {/* Input */}
              {isMember && (
                <View style={[styles.commentInputRow, { backgroundColor: isDarkMode ? '#2A2A2A' : '#F5F5F5', borderColor: commentBorder }]}>
                  <TextInput
                    ref={commentInputRef}
                    style={[styles.commentInput, { color: inputTextColor }]}
                    placeholder={replyTo ? `Responder ${replyTo.authorName}...` : 'Escreva um comentário...'}
                    placeholderTextColor={modalTextSub}
                    value={commentText}
                    onChangeText={setCommentText}
                    multiline
                    maxLength={1000}
                    keyboardAppearance={isDarkMode ? 'dark' : 'light'}
                  />
                  <Pressable
                    style={[styles.commentSendBtn, { backgroundColor: commentText.trim() ? theme.primary : theme.primary + '40' }]}
                    onPress={handleSendComment}
                    disabled={!commentText.trim() || commentSending}
                  >
                    {commentSending
                      ? <ActivityIndicator size={14} color="#2D3436" />
                      : <Icon name="send" size={16} color="#2D3436" />
                    }
                  </Pressable>
                </View>
              )}
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ─── Modal de convite ─────────────────────────────────────────────── */}
      <Modal visible={inviteModalVisible} animationType="slide" transparent onRequestClose={closeInviteModal}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: modalBg }]}>
            <View style={styles.modalHead}>
              <Text style={[styles.modalTitle, { color: modalText }]}>Convidar para a comunidade</Text>
              <Pressable onPress={closeInviteModal} hitSlop={10} style={[styles.modalCloseBtn, { backgroundColor: modalCloseBg }]}>
                <Icon name="close" size={22} color={modalText} />
              </Pressable>
            </View>
            <Text style={[styles.modalSubtitle, { color: modalTextSub }]}>
              Selecione usuários do {APP_NAME} para convidar para{' '}
              <Text style={{ fontWeight: '800', color: modalText }}>{community?.name}</Text>.
            </Text>

            <View style={[styles.modalSearchBox, { backgroundColor: searchBg, borderColor: searchBorder }]}>
              <Icon name="search" size={18} color={modalTextSub} />
              <TextInput style={[styles.modalSearchInput, { color: inputTextColor }]} placeholder="Buscar por nome ou usuário..." placeholderTextColor={modalTextSub} value={inviteQuery} onChangeText={setInviteQuery} keyboardAppearance={isDarkMode ? 'dark' : 'light'} />
              {!!inviteQuery && <Pressable onPress={() => setInviteQuery('')}><Icon name="close" size={16} color={modalTextSub} /></Pressable>}
            </View>

            {selectedInviteUsers.length > 0 && (
              <View style={styles.chipsRow}>
                {selectedInviteUsers.map(u => {
                  const uid   = normalizeId(u?._id || u?.id || u?.userId);
                  const name  = extractDisplayName(u) || u?.nome_completo || 'Usuário';
                  const photo = extractPhotoUrl(u)    || u?.foto_perfil   || null;
                  return (
                    <Pressable key={uid} style={styles.chip} onPress={() => toggleUserSelection(u)}>
                      {photo ? <Image source={{ uri: photo }} style={styles.chipAvatar} /> : (
                        <View style={styles.chipAvatarFallback}><Text style={styles.chipAvatarText}>{getInitials(name)}</Text></View>
                      )}
                      <Text style={styles.chipText} numberOfLines={1}>{name}</Text>
                      <Icon name="close" size={12} color={theme.primary} />
                    </Pressable>
                  );
                })}
              </View>
            )}

            <ScrollView style={styles.modalList} contentContainerStyle={{ paddingBottom: 8 }} showsVerticalScrollIndicator={false}>
              {inviteLoading ? (
                <View style={styles.modalStateWrap}><ActivityIndicator size="small" color={theme.primary} /><Text style={[styles.modalStateText, { color: modalTextSub }]}>Buscando amigos...</Text></View>
              ) : inviteUsers.length === 0 ? (
                <View style={styles.modalStateWrap}><Icon name="search-off" size={28} color={modalTextSub} /><Text style={[styles.modalStateText, { color: modalTextSub }]}>{inviteQuery ? 'Nenhum usuário encontrado.' : 'Digite um nome para buscar.'}</Text></View>
              ) : inviteUsers.map(user => {
                const uid   = normalizeId(user?._id || user?.id || user?.userId);
                const name  = extractDisplayName(user) || 'Usuário';
                const uname = user?.username || user?.userName || '';
                const photo = extractPhotoUrl(user);
                const isSel = selectedInviteUsers.some(i => normalizeId(i?._id || i?.id || i?.userId) === uid);
                return (
                  <Pressable key={uid} style={[styles.userRow, { backgroundColor: userRowBg, borderColor: isDarkMode ? '#3A3A3A' : '#E0E0E0' }, isSel && { borderColor: theme.primary, backgroundColor: userRowBgSel }]} onPress={() => toggleUserSelection(user)}>
                    {photo ? <Image source={{ uri: photo }} style={styles.userAvatarImg} /> : (
                      <View style={[styles.userAvatar, { backgroundColor: theme.primary }]}><Text style={[styles.userAvatarText, { color: '#2D3436' }]}>{getInitials(name)}</Text></View>
                    )}
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.userName, { color: userNameColor }]}>{name}</Text>
                      {!!uname && <Text style={[styles.userUsername, { color: userSubColor }]}>@{uname}</Text>}
                    </View>
                    <View style={[styles.checkWrap, { borderColor: isDarkMode ? '#555' : '#E0E0E0' }, isSel && { backgroundColor: theme.primary, borderColor: theme.primary }]}>
                      {isSel && <Icon name="check" size={13} color="#2D3436" />}
                    </View>
                  </Pressable>
                );
              })}
            </ScrollView>

            <View style={styles.modalActions}>
              <Pressable style={[styles.modalSecBtn, { borderColor: isDarkMode ? '#3A3A3A' : '#E0E0E0', backgroundColor: isDarkMode ? '#2A2A2A' : '#FFFFFF' }]} onPress={closeInviteModal} disabled={inviteSending}>
                <Text style={[styles.modalSecBtnText, { color: modalText }]}>Cancelar</Text>
              </Pressable>
              <Pressable style={[styles.modalPriBtn, { backgroundColor: theme.primary }]} onPress={handleSendInvites} disabled={inviteSending}>
                {inviteSending ? <ActivityIndicator size="small" color="#2D3436" /> : (
                  <><Icon name="send" size={15} color="#2D3436" /><Text style={[styles.modalPriBtnText, { color: '#2D3436' }]}>Enviar{selectedInviteUsers.length > 0 ? ` (${selectedInviteUsers.length})` : ''}</Text></>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

// ─── Estilos ──────────────────────────────────────────────────────────────────
const createStyles = (theme, isDarkMode) =>
  StyleSheet.create({
    safeArea:       { flex: 1 },
    header:         { paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1 },
    heroRow:        { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    headerTitle:    { flex: 1, textAlign: 'center', fontSize: 20, fontWeight: '800', marginHorizontal: 12 },
    iconBtn:        { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
    container:      { flex: 1 },
    contentContainer:{ padding: 16, paddingBottom: 28 },
    centerState:    { flex: 1, alignItems: 'center', justifyContent: 'center' },

    heroCard:       { borderRadius: 20, overflow: 'hidden', marginBottom: 18, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 10, elevation: 2 },
    coverImage:     { width: '100%', height: 180 },
    coverFallback:  { width: '100%', height: 180, alignItems: 'center', justifyContent: 'center' },
    heroContent:    { padding: 18 },
    heroTitle:      { fontSize: 24, fontWeight: '800', marginBottom: 6 },
    heroSubtitle:   { fontSize: 14, lineHeight: 21 },
    metaRow:        { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 14 },
    metaChip:       { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
    metaChipText:   { fontSize: 12, fontWeight: '700' },

    primaryButton:  { marginBottom: 12, borderRadius: 14, paddingVertical: 15, alignItems: 'center', justifyContent: 'center' },
    primaryButtonText:{ color: '#2D3436', fontWeight: '800', fontSize: 15 },
    memberActions:  { flexDirection: 'row', gap: 10, marginBottom: 12 },
    secondaryButton:{ flex: 1, borderRadius: 14, borderWidth: 1, paddingVertical: 14, alignItems: 'center', justifyContent: 'center' },
    secondaryButtonText:{ color: '#4E8CFF', fontWeight: '800' },

    inviteActionsRow:   { flexDirection: 'row', gap: 10, marginBottom: 12 },
    inviteNotifButton:  { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, borderRadius: 14, borderWidth: 1, paddingVertical: 13 },
    inviteNotifButtonText:{ color: '#4E8CFF', fontWeight: '800', fontSize: 13 },
    inviteLinkButton:   { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, borderRadius: 14, paddingVertical: 13 },
    inviteLinkButtonText:{ color: '#2D3436', fontWeight: '800', fontSize: 13 },
    inviteAppCard:      { flexDirection: 'row', alignItems: 'center', borderRadius: 18, borderWidth: 1, padding: 14, marginBottom: 12 },
    inviteLogo:         { width: 52, height: 52, borderRadius: 12, marginRight: 14, backgroundColor: '#FFFFFF' },
    inviteAppContent:   { flex: 1 },
    inviteAppTitle:     { fontSize: 14, fontWeight: '800', marginBottom: 4 },
    inviteAppText:      { fontSize: 12, lineHeight: 17, marginBottom: 6 },
    inviteAppLink:      { fontSize: 11, fontWeight: '700', marginBottom: 3 },
    inviteAppVersion:   { fontSize: 11, fontWeight: '600' },

    manageButton:       { marginBottom: 12, borderRadius: 14, borderWidth: 1, paddingVertical: 14, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8 },
    manageButtonText:   { color: '#4E8CFF', fontWeight: '800' },
    leaveButton:        { marginBottom: 16, borderRadius: 14, borderWidth: 1, paddingVertical: 14, alignItems: 'center', justifyContent: 'center' },
    leaveButtonText:    { color: '#DC3545', fontWeight: '800' },

    sectionCard:    { borderWidth: 1, borderRadius: 18, padding: 16, marginBottom: 18 },
    sectionHeader:  { marginBottom: 12 },
    sectionTitle:   { fontSize: 18, fontWeight: '800', marginBottom: 4 },
    sectionSubtitle:{ fontSize: 13 },
    ruleText:       { lineHeight: 22, marginBottom: 4, fontSize: 14 },
    emptyCard:      { borderWidth: 1, borderRadius: 18, padding: 22, alignItems: 'center', marginBottom: 10 },
    emptyTitle:     { marginTop: 10, fontSize: 16, fontWeight: '800' },
    emptyText:      { marginTop: 6, textAlign: 'center', lineHeight: 20, fontSize: 13 },

    // ── Post ──
    postCard:       { borderWidth: 1, borderRadius: 18, padding: 14, marginBottom: 12, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.04, shadowRadius: 6, elevation: 2 },
    postHeader:     { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    postAuthorWrap: { flexDirection: 'row', alignItems: 'center', flex: 1, gap: 10 },
    postAvatar:     { width: 40, height: 40, borderRadius: 20, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
    postAvatarImage:{ width: 40, height: 40, borderRadius: 20 },
    postAuthor:     { fontWeight: '800', fontSize: 14 },
    postDate:       { marginTop: 2, fontSize: 12 },
    postTypeBadge:  { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
    postTypeText:   { fontSize: 12, fontWeight: '700' },
    postContent:    { marginTop: 12, lineHeight: 22, fontSize: 14 },
    bookBox:        { marginTop: 12, borderRadius: 12, padding: 12 },
    bookTitle:      { fontWeight: '800', fontSize: 14 },
    bookAuthors:    { marginTop: 4, fontSize: 13 },

    // ── Ações do post ──
    postActions:    { flexDirection: 'row', alignItems: 'center', gap: 20, marginTop: 14, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: isDarkMode ? 'rgba(255,255,255,0.08)' : '#EBEBEB' },
    postActionBtn:  { flexDirection: 'row', alignItems: 'center', gap: 5 },
    postActionCount:{ fontSize: 13, fontWeight: '700' },

    // ── Comentários modal ──
    commentsModal:       { backgroundColor: '#FFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '85%', flex: 0 },
    commentsModalHead:   { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 16, paddingBottom: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: isDarkMode ? 'rgba(255,255,255,0.1)' : '#EBEBEB' },
    commentsModalTitle:  { fontSize: 18, fontWeight: '800' },
    commentsEmpty:       { alignItems: 'center', justifyContent: 'center', gap: 10, paddingVertical: 40 },
    commentsEmptyText:   { fontSize: 14, textAlign: 'center', lineHeight: 20 },

    // Comentário individual
    commentItem:         { borderWidth: 1, borderRadius: 14, padding: 12, marginBottom: 8 },
    commentReply:        { marginLeft: 24, marginTop: 4 },
    commentHeader:       { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
    commentAvatar:       { width: 32, height: 32, borderRadius: 16 },
    commentAvatarFallback:{ alignItems: 'center', justifyContent: 'center' },
    commentAvatarText:   { fontSize: 11, fontWeight: '800' },
    commentMeta:         { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 3 },
    commentAuthor:       { fontSize: 13, fontWeight: '700' },
    commentTime:         { fontSize: 11 },
    commentContent:      { fontSize: 13, lineHeight: 19 },
    commentReplyBtn:     { marginTop: 6 },
    commentReplyBtnText: { fontSize: 12, fontWeight: '700' },
    commentDeleteBtn:    { padding: 4 },

    replyBanner:     { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 8, borderTopWidth: 1 },
    replyBannerText: { flex: 1, fontSize: 12, fontWeight: '600' },

    commentInputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: 1 },
    commentInput:    { flex: 1, fontSize: 14, lineHeight: 20, maxHeight: 80, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1, borderColor: isDarkMode ? '#3A3A3A' : '#E0E0E0' },
    commentSendBtn:  { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },

    // ── Compartilhamento ──
    shareCaptureRoot: { position: 'absolute', left: -9999, top: 0, opacity: 0.01 },
    shareCaptureShot: { width: 360 },
    shareInviteCard:  { width: 360, backgroundColor: '#FFFFFF', borderRadius: 24, padding: 22, borderWidth: 1, borderColor: '#E0E0E0' },
    shareInviteHeader:{ flexDirection: 'row', alignItems: 'center', marginBottom: 18 },
    shareInviteLogo:  { width: 68, height: 68, borderRadius: 18, marginRight: 14, backgroundColor: '#FFFFFF' },
    shareInviteHeaderText:{ flex: 1 },
    shareInviteAppName:{ fontSize: 24, fontWeight: '800', color: '#2D3436', marginBottom: 4 },
    shareInviteAppTag: { fontSize: 13, lineHeight: 18, color: '#636E72' },
    shareInviteBadge:  { alignSelf: 'flex-start', backgroundColor: '#F3D00F', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, marginBottom: 16 },
    shareInviteBadgeText:{ fontSize: 12, fontWeight: '800', color: '#2D3436' },
    shareInviteTitle:  { fontSize: 26, lineHeight: 32, fontWeight: '800', color: '#2D3436', marginBottom: 12 },
    shareInviteDescription:{ fontSize: 15, lineHeight: 22, color: '#636E72', marginBottom: 18 },
    shareInviteLinkBox:{ backgroundColor: '#F8F9FA', borderWidth: 1, borderColor: '#E0E0E0', borderRadius: 16, padding: 14, marginBottom: 18 },
    shareInviteLinkLabel:{ fontSize: 12, fontWeight: '700', color: '#636E72', marginBottom: 6 },
    shareInviteLink:   { fontSize: 13, lineHeight: 18, fontWeight: '700', color: '#4E8CFF' },
    shareInviteFooter: { paddingTop: 10, borderTopWidth: 1, borderTopColor: '#E0E0E0' },
    shareInviteFooterText:{ fontSize: 13, fontWeight: '700', color: '#2D3436' },

    // ── Modais ──
    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' },
    modalCard:    { borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 28, minHeight: '70%', maxHeight: '88%' },
    modalHead:    { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
    modalTitle:   { fontSize: 20, fontWeight: '800' },
    modalSubtitle:{ fontSize: 13, marginBottom: 14, lineHeight: 20 },
    modalCloseBtn:{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
    modalSearchBox:   { minHeight: 46, borderRadius: 12, borderWidth: 1, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
    modalSearchInput: { flex: 1, fontSize: 14, paddingVertical: 10 },
    chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 },
    chipAvatar:       { width: 22, height: 22, borderRadius: 11, marginRight: 4 },
    chipAvatarFallback:{ width: 22, height: 22, borderRadius: 11, marginRight: 4, backgroundColor: (theme.primary || '#F3D00F') + '40', alignItems: 'center', justifyContent: 'center' },
    chipAvatarText:   { fontSize: 9, fontWeight: '800', color: theme.primary || '#2D3436' },
    chip:             { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: (theme.primary || '#F3D00F') + '18', borderWidth: 1, borderColor: (theme.primary || '#F3D00F') + '44', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 4, maxWidth: 160 },
    chipText:         { fontSize: 12, fontWeight: '700', flex: 1 },
    modalList:        { flex: 1, marginBottom: 12 },
    modalStateWrap:   { minHeight: 100, alignItems: 'center', justifyContent: 'center', gap: 8 },
    modalStateText:   { fontSize: 14, textAlign: 'center' },
    userRow:          { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, marginBottom: 8 },
    userAvatar:       { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginRight: 12, overflow: 'hidden' },
    userAvatarImg:    { width: 40, height: 40, borderRadius: 20, marginRight: 12 },
    userAvatarText:   { fontSize: 14, fontWeight: '800' },
    userName:         { fontSize: 14, fontWeight: '700' },
    userUsername:     { marginTop: 1, fontSize: 12 },
    checkWrap:        { width: 24, height: 24, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
    modalActions:     { flexDirection: 'row', gap: 10 },
    modalSecBtn:      { flex: 1, minHeight: 48, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
    modalSecBtnText:  { fontSize: 14, fontWeight: '700' },
    modalPriBtn:      { flex: 2, minHeight: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8 },
    modalPriBtnText:  { fontSize: 14, fontWeight: '800' },
  });

export default CommunityDetail;