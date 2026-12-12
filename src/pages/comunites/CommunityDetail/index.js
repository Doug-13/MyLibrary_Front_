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
import CommunityRequestsTab from '../Communityrequeststab';

import { ThemeContext } from '../../../../context/ThemeContext.js';
import { AuthContext } from '../../../../context/AuthContext.js';
import { API_BASE_URL } from '../../../config/api.js';
import { useDarkMode } from '../../../hooks/useDarkMode.js';
import { APP_NAME, APP_VERSION, APP_LINK, APP_LOGO, SHARE_CONFIG } from '../../../config/appConfig.js';
import { t as tr, getLocale } from '../../../i18n';

// ─── Helpers ──────────────────────────────────────────────────────────────────
const normalizeId = value => {
  if (!value) return null;
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  if (typeof value === 'object') {
    const raw = value._id || value.id || value.userId || value.commentId || null;
    return raw ? String(raw) : null;
  }
  return null;
};

const extractDisplayName = obj => {
  if (!obj || typeof obj !== 'object') return null;
  return obj.nome_completo || obj.fullName || obj.name || obj.nome || obj.username || obj.userName || obj.displayName || null;
};

const extractPhotoUrl = obj => {
  if (!obj || typeof obj !== 'object') return null;
  return obj.foto_perfil || obj.photoUrl || obj.photoURL || obj.avatar || obj.profilePicture || obj.photo || null;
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

const extractCommentsArray = payload => {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.comments)) return payload.comments;
  if (Array.isArray(payload?.items)) return payload.items;
  if (Array.isArray(payload?.results)) return payload.results;
  if (Array.isArray(payload?.data?.comments)) return payload.data.comments;
  if (Array.isArray(payload?.data?.items)) return payload.data.items;
  return [];
};

const extractNestedReplies = raw => {
  if (Array.isArray(raw?.replies)) return raw.replies;
  if (Array.isArray(raw?.children)) return raw.children;
  if (Array.isArray(raw?.comments)) return raw.comments;
  if (Array.isArray(raw?.answers)) return raw.answers;
  if (Array.isArray(raw?.responses)) return raw.responses;
  if (Array.isArray(raw?.replyComments)) return raw.replyComments;
  if (Array.isArray(raw?.data?.replies)) return raw.data.replies;
  return [];
};

const normalizeCommentNode = (raw, forcedParentId = null) => {
  const id =
    normalizeId(raw?._id) || normalizeId(raw?.id) || normalizeId(raw?.commentId) ||
    `tmp-${Math.random().toString(36).slice(2, 10)}`;
  const parentId =
    normalizeId(forcedParentId) || normalizeId(raw?.parentId) ||
    normalizeId(raw?.parentCommentId) || normalizeId(raw?.parent?._id) ||
    normalizeId(raw?.parent) || normalizeId(raw?.replyTo) || null;
  const author = raw?.authorId || raw?.author || raw?.userId || raw?.user || raw?.usuario || raw?.owner || {};
  const content =
    typeof raw?.content === 'string' ? raw.content :
      typeof raw?.comment === 'string' ? raw.comment :
        typeof raw?.text === 'string' ? raw.text :
          typeof raw?.message === 'string' ? raw.message : '';
  const createdAt = raw?.createdAt || raw?.updatedAt || raw?.created_at || raw?.date || raw?.dataCriacao || null;
  return { ...raw, _id: String(id), id: String(id), parentId: parentId ? String(parentId) : null, authorId: author, content, createdAt, replies: [] };
};

const flattenComments = (items, forcedParentId = null) => {
  if (!Array.isArray(items)) return [];
  return items.reduce((acc, rawItem) => {
    const normalized = normalizeCommentNode(rawItem, forcedParentId);
    const replies = extractNestedReplies(rawItem);
    acc.push(normalized);
    if (replies.length > 0) acc.push(...flattenComments(replies, normalized._id));
    return acc;
  }, []);
};

const dedupeComments = flatComments => {
  const map = new Map();
  flatComments.forEach(item => {
    const id = String(item?._id || '');
    if (!id) return;
    if (!map.has(id)) { map.set(id, { ...item, replies: [] }); return; }
    const existing = map.get(id);
    map.set(id, { ...existing, ...item, _id: existing._id || item._id, id: existing.id || item.id, parentId: existing.parentId || item.parentId || null, authorId: item.authorId || existing.authorId || {}, content: item.content || existing.content || '', createdAt: item.createdAt || existing.createdAt || null, replies: [] });
  });
  return Array.from(map.values());
};

const sortCommentList = list => [...list].sort((a, b) => {
  const aDate = a?.createdAt ? new Date(a.createdAt).getTime() : 0;
  const bDate = b?.createdAt ? new Date(b.createdAt).getTime() : 0;
  return aDate - bDate;
});

const buildCommentTree = flatComments => {
  const deduped = dedupeComments(flatComments);
  const map = new Map();
  deduped.forEach(item => map.set(String(item._id), { ...item, replies: [] }));
  const roots = [];
  deduped.forEach(item => {
    const id = String(item._id);
    const parentId = item?.parentId ? String(item.parentId) : null;
    const current = map.get(id);
    if (parentId && map.has(parentId) && parentId !== id) {
      map.get(parentId).replies.push(current);
    } else {
      roots.push(current);
    }
  });
  const sortTree = items => sortCommentList(items).map(item => ({ ...item, replies: sortTree(item.replies || []) }));
  return sortTree(roots);
};

const parseCommentsPayload = payload => {
  const baseArray = extractCommentsArray(payload);
  const flat = flattenComments(baseArray);
  return buildCommentTree(flat);
};

const appendReplyToTree = (items, parentId, newReply) =>
  items.map(item => {
    if (String(item._id) === String(parentId)) return { ...item, replies: sortCommentList([...(item.replies || []), newReply]) };
    return { ...item, replies: appendReplyToTree(item.replies || [], parentId, newReply) };
  });

const removeCommentFromTree = (items, commentId) => {
  let removed = false;
  const nextItems = items.reduce((acc, item) => {
    if (String(item._id) === String(commentId)) { removed = true; return acc; }
    const childResult = removeCommentFromTree(item.replies || [], commentId);
    if (childResult.removed) removed = true;
    acc.push({ ...item, replies: childResult.items });
    return acc;
  }, []);
  return { items: nextItems, removed };
};

const updateCommentInTree = (items, updatedComment) =>
  items.map(item => {
    if (String(item._id) === String(updatedComment._id)) return { ...item, ...updatedComment, replies: Array.isArray(item.replies) ? item.replies : [] };
    return { ...item, replies: updateCommentInTree(item.replies || [], updatedComment) };
  });

const findCommentInTree = (items, commentId) => {
  for (const item of items) {
    if (String(item._id) === String(commentId)) return item;
    const found = findCommentInTree(item.replies || [], commentId);
    if (found) return found;
  }
  return null;
};

const splitCommaValues = value => String(value || '').split(',').map(i => i.trim()).filter(Boolean);
const splitLineValues = value => String(value || '').split('\n').map(i => i.trim()).filter(Boolean);

const createCommunityFormState = community => ({
  name: community?.name || '',
  description: community?.description || '',
  category: community?.category || '',
  coverImage: community?.coverImage || '',
  avatar: community?.avatar || '',
  type: community?.type || 'open',
  visibility: community?.visibility || 'public',
  tagsText: Array.isArray(community?.tags) ? community.tags.join(', ') : '',
  rulesText: Array.isArray(community?.rules) ? community.rules.join('\n') : '',
});

const POST_TYPE_META = {
  text: { label: 'Texto', icon: 'chatbubble-outline', color: '#888780', bg: '#F1EFE8', bgDark: '#2C2C2A' },
  book: { label: 'Livro', icon: 'book-outline', color: '#185FA5', bg: '#E6F1FB', bgDark: '#042C53' },
  poll: { label: 'Enquete', icon: 'bar-chart-outline', color: '#854F0B', bg: '#FAEEDA', bgDark: '#412402' },
  progress: { label: 'Progresso', icon: 'trending-up-outline', color: '#0F6E56', bg: '#E1F5EE', bgDark: '#04342C' },
};

const getDurationLabel = v => tr({ '1d': '1 dia', '3d': '3 dias', '7d': '1 semana', none: 'Sem prazo' }[v] || v || '');

// const TABS = [
//   { key: 'posts', label: 'Posts', icon: 'chatbubble-outline' },
//   { key: 'members', label: 'Membros', icon: 'people-outline' },
//   { key: 'rules', label: 'Regras', icon: 'document-text-outline' },
//   { key: 'about', label: 'Sobre', icon: 'information-circle-outline' },
// ];

const CommunityDetail = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const { communityId } = route.params || {};
  const { theme } = useContext(ThemeContext);
  const isDarkMode = useDarkMode();
  const { userToken, userMongoId } = useContext(AuthContext);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [community, setCommunity] = useState(null);
  const [posts, setPosts] = useState([]);
  const [members, setMembers] = useState([]);
  const [membersLoading, setMembersLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('posts');
  const [pendingCount, setPendingCount] = useState(0);
  const [likeState, setLikeState] = useState({});
  const [likePending, setLikePending] = useState({});

  const [commentsModalPostId, setCommentsModalPostId] = useState(null);
  const [comments, setComments] = useState([]);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [commentSending, setCommentSending] = useState(false);
  const [replyTo, setReplyTo] = useState(null);

  const [inviteModalVisible, setInviteModalVisible] = useState(false);
  const [inviteQuery, setInviteQuery] = useState('');
  const [inviteUsers, setInviteUsers] = useState([]);
  const [inviteLoading, setInviteLoading] = useState(false);
  const [inviteSending, setInviteSending] = useState(false);
  const [selectedInviteUsers, setSelectedInviteUsers] = useState([]);

  const [pollPendingByPostId, setPollPendingByPostId] = useState({});
  const [pollVotersModalVisible, setPollVotersModalVisible] = useState(false);
  const [pollVotersLoading, setPollVotersLoading] = useState(false);
  const [pollVoters, setPollVoters] = useState([]);
  const [pollVotersOption, setPollVotersOption] = useState(null);
  const [pollVotersPostId, setPollVotersPostId] = useState(null);

  const [overflowMenuVisible, setOverflowMenuVisible] = useState(false);
  const [editCommunityVisible, setEditCommunityVisible] = useState(false);
  const [communitySaving, setCommunitySaving] = useState(false);
  const [communityDeleting, setCommunityDeleting] = useState(false);
  const [communityForm, setCommunityForm] = useState(createCommunityFormState(null));

  const [editCommentVisible, setEditCommentVisible] = useState(false);
  const [editingComment, setEditingComment] = useState(null);
  const [editingCommentText, setEditingCommentText] = useState('');
  const [editCommentSaving, setEditCommentSaving] = useState(false);

  const [editPostVisible, setEditPostVisible] = useState(false);
  const [editingPost, setEditingPost] = useState(null);
  const [editingPostText, setEditingPostText] = useState('');
  const [editPostSaving, setEditPostSaving] = useState(false);
  const [postDeleting, setPostDeleting] = useState({});


  const inviteCardRef = useRef(null);
  const commentInputRef = useRef(null);

  const onPrimary = '#2D3436';
  const headerBorder = isDarkMode ? '#3A3208' : '#F6E68B';
  const searchBg = isDarkMode ? '#2A2A2A' : '#F5F5F5';
  const searchBorder = isDarkMode ? '#3A3A3A' : '#E0E0E0';
  const modalBg = isDarkMode ? '#1E1E1E' : '#FFFFFF';
  const modalText = isDarkMode ? '#FFFFFF' : '#2D3436';
  const modalTextSub = isDarkMode ? '#B0B0B0' : '#636E72';
  const modalCloseBg = isDarkMode ? '#2A2A2A' : '#F4F5F7';
  const userRowBg = isDarkMode ? '#2A2A2A' : '#FAFAFA';
  const userRowBgSel = isDarkMode ? '#3A3A2A' : '#FFF8D6';
  const userNameColor = isDarkMode ? '#FFFFFF' : '#2D3436';
  const userSubColor = isDarkMode ? '#AAAAAA' : '#636E72';
  const inputTextColor = isDarkMode ? '#FFFFFF' : '#2D3436';
  const commentBg = isDarkMode ? '#252525' : '#F8F9FA';
  const commentBorder = isDarkMode ? '#333' : '#EBEBEB';
  const tabBarBg = isDarkMode ? '#1A1A1A' : '#FFFFFF';
  const tabBarBorder = isDarkMode ? '#2A2A2A' : '#F0F0F0';
  const statCardBg = isDarkMode ? '#1E1E1E' : '#FAFAFA';
  const statCardBorder = isDarkMode ? '#2A2A2A' : '#F0F0F0';

  const pollBg = isDarkMode ? '#1A1500' : '#FFFBEB';
  const pollBorder = isDarkMode ? '#4A3A00' : '#FDE68A';
  const pollOptBg = isDarkMode ? '#2A2000' : '#FFFFFF';
  const pollOptBorder = isDarkMode ? '#5A4A00' : '#E0E0E0';
  const bookBg = isDarkMode ? '#1A1230' : '#F5F3FF';
  const bookBorder = isDarkMode ? '#3A2A60' : '#DDD6FE';
  const progressBg = isDarkMode ? '#0D1F18' : '#ECFDF5';
  const progressBorder = isDarkMode ? '#1A4A35' : '#A7F3D0';

  const styles = useMemo(() => createStyles(theme, isDarkMode), [theme, isDarkMode]);

  const getPollOptions = useCallback(post => {
    const rawOptions = Array.isArray(post?.pollOptions) ? post.pollOptions : Array.isArray(post?.options) ? post.options : [];
    return rawOptions.map((option, index) => {
      if (typeof option === 'string') return { id: String.fromCharCode(97 + index), text: option, votes: 0 };
      return {
        id: typeof option?.id === 'string' && option.id.trim() ? option.id.trim().toLowerCase() : String.fromCharCode(97 + index),
        text: option?.text || option?.label || option?.value || '',
        votes: Number(option?.votes || 0),
      };
    });
  }, []);

  const getPollTotalVotes = useCallback(post => getPollOptions(post).reduce((t, o) => t + Number(o?.votes || 0), 0), [getPollOptions]);

  const isPollClosed = useCallback(post => {
    if (!post?.pollEndsAt) return false;
    const endsAt = new Date(post.pollEndsAt).getTime();
    if (!Number.isFinite(endsAt)) return false;
    return Date.now() > endsAt;
  }, []);

  const formatPollEndsAt = useCallback(value => {
    if (!value) return '';
    try {
      return new Date(value).toLocaleString(getLocale(), { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    } catch { return ''; }
  }, []);

  const normalizePollPostFromResponse = useCallback((responseData, fallbackOptionId) => {
    const post = responseData?.post || null;
    if (!post) return null;
    return { ...post, userVote: responseData?.userVote || fallbackOptionId || post?.userVote || null };
  }, []);

  const fetchCommunity = useCallback(async () => {
    const res = await axios.get(`${API_BASE_URL}/communities/${communityId}`, {
      headers: { Authorization: `Bearer ${userToken}` },
      params: { userId: userMongoId },
    });
    return res.data;
  }, [communityId, userMongoId, userToken]);

  const fetchPosts = useCallback(async () => {
    const res = await axios.get(`${API_BASE_URL}/communities/${communityId}/posts`, {
      headers: userToken ? { Authorization: `Bearer ${userToken}` } : undefined,
      params: { page: 1, limit: 50, userId: userMongoId },
    });
    const data = res?.data;
    return Array.isArray(data) ? data : Array.isArray(data?.data) ? data.data : Array.isArray(data?.posts) ? data.posts : [];
  }, [communityId, userMongoId, userToken]);

  const initLikeState = useCallback(async loadedPosts => {
    if (!userMongoId || !loadedPosts.length) return;
    const entries = await Promise.all(
      loadedPosts.map(async post => {
        try {
          const res = await axios.get(`${API_BASE_URL}/communities/${communityId}/posts/${post._id}/like`, { params: { userId: userMongoId } });
          return [post._id, { liked: !!res.data?.liked, count: res.data?.likesCount ?? post.likesCount ?? 0 }];
        } catch {
          return [post._id, { liked: false, count: post.likesCount ?? 0 }];
        }
      })
    );
    setLikeState(Object.fromEntries(entries));
  }, [communityId, userMongoId]);

  const fetchMembers = useCallback(async () => {
    const response = await axios.get(`${API_BASE_URL}/communities/${communityId}/members`, {
      params: { page: 1, limit: 100 },
      headers: { Authorization: `Bearer ${userToken}` },
    });
    return response?.data?.data || [];
  }, [communityId, userToken]);

  const loadMembers = useCallback(async () => {
    try {
      setMembersLoading(true);
      const data = await fetchMembers();
      setMembers(Array.isArray(data) ? data : []);
    } catch {
      setMembers([]);
    } finally {
      setMembersLoading(false);
    }
  }, [fetchMembers]);

  const load = useCallback(async () => {
    try {
      setLoading(true);

      const [communityData, postsData] = await Promise.all([
        fetchCommunity(),
        fetchPosts(),
      ]);

      setCommunity(communityData);
      setPosts(postsData);
      initLikeState(postsData);

      // limpa membros ao entrar em outra comunidade
      setMembers([]);
    } catch {
      Alert.alert(tr('Erro'), tr('Não foi possível carregar a comunidade.'));
      navigation.navigate('CommunitiesHome');
    } finally {
      setLoading(false);
    }
  }, [fetchCommunity, fetchPosts, initLikeState, navigation]);

  const onRefresh = useCallback(async () => {
    try {
      setRefreshing(true);

      const [communityData, postsData, membersData] = await Promise.all([
        fetchCommunity(),
        fetchPosts(),
        activeTab === 'members' ? fetchMembers() : Promise.resolve(null),
      ]);

      setCommunity(communityData);
      setPosts(postsData);
      initLikeState(postsData);

      if (activeTab === 'members') {
        setMembers(Array.isArray(membersData) ? membersData : []);
      }
    } finally {
      setRefreshing(false);
    }
  }, [activeTab, fetchCommunity, fetchMembers, fetchPosts, initLikeState]);

  useFocusEffect(
    useCallback(() => {
      if (communityId) {
        load();
      }
    }, [communityId, load]),
  );

  useEffect(() => {
    // sempre que trocar de comunidade, limpa a lista anterior
    setMembers([]);
    setMembersLoading(false);
  }, [communityId]);

  useEffect(() => {
    // sempre que entrar na aba de membros, recarrega os membros da comunidade atual
    if (activeTab === 'members' && communityId) {
      loadMembers();
    }
  }, [activeTab, communityId, loadMembers]);
  // ── Busca contagem de solicitações pendentes ──────────────────────────────
  useEffect(() => {
    if (!community || !communityId || !userMongoId || !userToken) return;
    const oid = typeof community?.ownerId === 'string'
      ? community.ownerId
      : community?.ownerId?._id || community?.ownerId;
    const isOwnerCheck = String(oid) === String(userMongoId);
    const roleCheck = String(community?.membership?.role || '').toLowerCase();
    const isManagerCheck = isOwnerCheck || roleCheck === 'moderator' || roleCheck === 'owner';
    if (!isManagerCheck) return;

    axios.get(`${API_BASE_URL}/communities/${communityId}/requests/pending`, {
      headers: { Authorization: `Bearer ${userToken}` },
      params: { userId: userMongoId },
    })
      .then(res => {
        const raw = res?.data;
        const data = Array.isArray(raw) ? raw : Array.isArray(raw?.data) ? raw.data : [];
        setPendingCount(data.length);
      })
      .catch(() => setPendingCount(0));
  }, [community, communityId, userMongoId, userToken]);


  const tabs = useMemo(() => {
    return [
      { key: 'posts', label: tr('Posts'), icon: 'chatbubble-outline' },
      { key: 'members', label: tr('Membros'), icon: 'people-outline' },
      { key: 'rules', label: tr('Regras'), icon: 'document-text-outline' },
      { key: 'about', label: tr('Sobre'), icon: 'information-circle-outline' },
      ...(isManager
        ? [{
          key: 'requests',
          label: tr('Solicitações'),
          icon: 'mail-outline',
          badge: pendingCount,
        }]
        : []),
    ];
  }, [isManager, pendingCount]);

  const ownerId = typeof community?.ownerId === 'string' ? community?.ownerId : community?.ownerId?._id || community?.ownerId;
  const isOwner = String(ownerId) === String(userMongoId);
  const isMember = isOwner || !!community?.membership;
  const membershipRole = String(community?.membership?.role || '').toLowerCase();
  const isManager = isOwner || membershipRole === 'moderator' || membershipRole === 'owner';

  const canManagePost = useCallback(post => {
    const authorObj = post?.authorId || {};
    const authorId = normalizeId(authorObj) || normalizeId(post?.userId);
    return String(authorId) === String(userMongoId) || isManager;
  }, [isManager, userMongoId]);

  const canManageComment = useCallback(comment => {
    const author = comment?.authorId || comment?.author || comment?.userId || {};
    const authorId = normalizeId(author) || normalizeId(comment?.authorId) || normalizeId(comment?.userId);
    return String(authorId) === String(userMongoId) || isManager;
  }, [isManager, userMongoId]);

  const getTypeLabel = type => ({ open: tr('Aberta'), closed: tr('Fechada'), private: tr('Privada') }[type] || type);
  const getVisibilityLabel = visibility => ({ public: tr('Pública'), hidden: tr('Oculta') }[visibility] || visibility);

  const handleToggleLike = useCallback(async postId => {
    if (!userMongoId || likePending[postId]) return;
    setLikeState(prev => {
      const cur = prev[postId] || { liked: false, count: 0 };
      return { ...prev, [postId]: { liked: !cur.liked, count: cur.count + (!cur.liked ? 1 : -1) } };
    });
    setLikePending(prev => ({ ...prev, [postId]: true }));
    try {
      const res = await axios.post(`${API_BASE_URL}/communities/${communityId}/posts/${postId}/like`, { userId: userMongoId });
      setLikeState(prev => ({ ...prev, [postId]: { liked: !!res.data?.liked, count: res.data?.likesCount ?? prev[postId]?.count ?? 0 } }));
    } catch {
      setLikeState(prev => {
        const cur = prev[postId] || { liked: false, count: 0 };
        return { ...prev, [postId]: { liked: !cur.liked, count: cur.count + (!cur.liked ? 1 : -1) } };
      });
    } finally {
      setLikePending(prev => ({ ...prev, [postId]: false }));
    }
  }, [communityId, userMongoId, likePending]);

  const handleVotePoll = useCallback(async (post, optionId) => {
    const postId = String(post?._id || '');
    const normalizedOptionId = String(optionId || '').trim().toLowerCase();
    if (!postId || !normalizedOptionId || !userMongoId || pollPendingByPostId[postId]) return;
    if (isPollClosed(post)) { Alert.alert(tr('Enquete encerrada'), tr('Esta enquete já foi encerrada.')); return; }
    try {
      setPollPendingByPostId(prev => ({ ...prev, [postId]: true }));
      const res = await axios.post(
        `${API_BASE_URL}/communities/${communityId}/posts/${postId}/poll/vote`,
        { optionId: normalizedOptionId, userId: userMongoId },
        { headers: userToken ? { Authorization: `Bearer ${userToken}` } : undefined }
      );
      const updatedPost = normalizePollPostFromResponse(res?.data, normalizedOptionId);
      if (updatedPost) { setPosts(prev => prev.map(item => String(item?._id) === postId ? updatedPost : item)); return; }
      setPosts(prev => prev.map(item => {
        if (String(item?._id) !== postId) return item;
        const currentOptions = getPollOptions(item).map(option => {
          const currentUserVote = String(item?.userVote || '').trim().toLowerCase();
          if (currentUserVote && currentUserVote !== normalizedOptionId && option.id === currentUserVote) return { ...option, votes: Math.max(0, Number(option.votes || 0) - 1) };
          if (option.id === normalizedOptionId) return { ...option, votes: Number(option.votes || 0) + (currentUserVote !== normalizedOptionId ? 1 : 0) };
          return option;
        });
        return { ...item, pollOptions: currentOptions, userVote: normalizedOptionId };
      }));
    } catch (error) {
      Alert.alert(tr('Erro'), error?.response?.data?.message || tr('Não foi possível registrar o voto.'));
    } finally {
      setPollPendingByPostId(prev => ({ ...prev, [postId]: false }));
    }
  }, [communityId, getPollOptions, isPollClosed, normalizePollPostFromResponse, pollPendingByPostId, userMongoId, userToken]);

  const openPollVoters = useCallback(async (post, option) => {
    const postId = String(post?._id || '');
    const optionId = String(option?.id || '').trim().toLowerCase();
    if (!postId || !optionId) return;
    try {
      setPollVotersModalVisible(true);
      setPollVotersLoading(true);
      setPollVoters([]);
      setPollVotersPostId(postId);
      setPollVotersOption({ id: optionId, text: option?.text || '', votes: Number(option?.votes || 0) });
      const res = await axios.get(
        `${API_BASE_URL}/communities/${communityId}/posts/${postId}/poll/voters/${optionId}`,
        { params: { page: 1, limit: 100 }, headers: userToken ? { Authorization: `Bearer ${userToken}` } : undefined }
      );
      const payload = res?.data;
      setPollVoters(Array.isArray(payload) ? payload : Array.isArray(payload?.data) ? payload.data : []);
    } catch (error) {
      setPollVoters([]);
      Alert.alert(tr('Erro'), error?.response?.data?.message || tr('Não foi possível carregar os votantes.'));
    } finally {
      setPollVotersLoading(false);
    }
  }, [communityId, userToken]);

  const closePollVoters = useCallback(() => {
    setPollVotersModalVisible(false);
    setPollVotersLoading(false);
    setPollVoters([]);
    setPollVotersOption(null);
    setPollVotersPostId(null);
  }, []);

  const openComments = useCallback(async postId => {
    setCommentsModalPostId(postId);
    setCommentText('');
    setReplyTo(null);
    setComments([]);
    try {
      setCommentsLoading(true);
      const res = await axios.get(`${API_BASE_URL}/communities/${communityId}/posts/${postId}/comments`, { params: { page: 1, limit: 100 } });
      setComments(parseCommentsPayload(res.data));
    } catch { setComments([]); } finally { setCommentsLoading(false); }
  }, [communityId]);

  const closeComments = useCallback(() => {
    setCommentsModalPostId(null);
    setComments([]);
    setCommentText('');
    setReplyTo(null);
    setEditCommentVisible(false);
    setEditingComment(null);
    setEditingCommentText('');
  }, []);

  const handleSendComment = useCallback(async () => {
    if (!commentText.trim() || !userMongoId || commentSending || !commentsModalPostId) return;
    try {
      setCommentSending(true);
      const res = await axios.post(
        `${API_BASE_URL}/communities/${communityId}/posts/${commentsModalPostId}/comments`,
        { content: commentText.trim(), parentId: replyTo?.id || undefined, userId: userMongoId }
      );
      const newComment = normalizeCommentNode(res.data, replyTo?.id || null);
      if (replyTo?.id) {
        setComments(prev => appendReplyToTree(prev, replyTo.id, newComment));
      } else {
        setComments(prev => sortCommentList([...prev, { ...newComment, replies: [] }]));
      }
      setPosts(prev => prev.map(p => String(p._id) === String(commentsModalPostId) ? { ...p, commentsCount: (p.commentsCount || 0) + 1 } : p));
      setCommentText('');
      setReplyTo(null);
    } catch { Alert.alert(tr('Erro'), tr('Não foi possível enviar o comentário.')); } finally { setCommentSending(false); }
  }, [commentText, userMongoId, commentSending, commentsModalPostId, communityId, replyTo]);

  const handleOpenEditComment = useCallback(comment => {
    if (!canManageComment(comment)) return;
    setEditingComment(comment);
    setEditingCommentText(String(comment?.content || ''));
    setEditCommentVisible(true);
  }, [canManageComment]);

  const handleCloseEditComment = useCallback(() => { setEditCommentVisible(false); setEditingComment(null); setEditingCommentText(''); }, []);

  const handleSaveEditedComment = useCallback(async () => {
    const commentId = editingComment?._id;
    const content = String(editingCommentText || '').trim();
    if (!commentId || !commentsModalPostId || !content) { Alert.alert(tr('Atenção'), tr('Digite o conteúdo.')); return; }
    try {
      setEditCommentSaving(true);
      const res = await axios.patch(
        `${API_BASE_URL}/communities/${communityId}/posts/${commentsModalPostId}/comments/${commentId}`,
        { content, userId: userMongoId },
        { headers: userToken ? { Authorization: `Bearer ${userToken}` } : undefined }
      );
      setComments(prev => updateCommentInTree(prev, normalizeCommentNode(res?.data, editingComment?.parentId || null)));
      handleCloseEditComment();
    } catch (error) {
      Alert.alert(tr('Erro'), error?.response?.data?.message || tr('Não foi possível editar o comentário.'));
    } finally { setEditCommentSaving(false); }
  }, [commentsModalPostId, communityId, editingComment, editingCommentText, handleCloseEditComment, userMongoId, userToken]);

  const handleDeleteComment = useCallback(async commentId => {
    const currentComment = findCommentInTree(comments, commentId);
    Alert.alert(tr('Excluir comentário'), tr('Deseja remover este comentário?'), [
      { text: tr('Cancelar'), style: 'cancel' },
      {
        text: tr('Excluir'), style: 'destructive', onPress: async () => {
          try {
            await axios.delete(
              `${API_BASE_URL}/communities/${communityId}/posts/${commentsModalPostId}/comments/${commentId}`,
              { data: { userId: userMongoId }, headers: userToken ? { Authorization: `Bearer ${userToken}` } : undefined }
            );
            setComments(prev => removeCommentFromTree(prev, commentId).items);
            if (!currentComment?.parentId) {
              setPosts(prev => prev.map(p => String(p._id) === String(commentsModalPostId) ? { ...p, commentsCount: Math.max(0, (p.commentsCount || 0) - 1) } : p));
            }
          } catch (error) { Alert.alert(tr('Erro'), error?.response?.data?.message || tr('Não foi possível remover.')); }
        }
      },
    ]);
  }, [comments, communityId, commentsModalPostId, userMongoId, userToken]);

  const handleOpenEditPost = useCallback(post => {
    if (!canManagePost(post)) return;
    setEditingPost(post);
    setEditingPostText(String(post?.content || ''));
    setEditPostVisible(true);
  }, [canManagePost]);

  const handleCloseEditPost = useCallback(() => { setEditPostVisible(false); setEditingPost(null); setEditingPostText(''); }, []);

  const handleSaveEditedPost = useCallback(async () => {
    const postId = editingPost?._id;
    const content = String(editingPostText || '').trim();
    if (!postId || !content) { Alert.alert(tr('Atenção'), tr('Digite o conteúdo do post.')); return; }
    try {
      setEditPostSaving(true);
      const res = await axios.patch(`${API_BASE_URL}/communities/${communityId}/posts/${postId}`, { content, userId: userMongoId }, { headers: userToken ? { Authorization: `Bearer ${userToken}` } : undefined });
      if (res?.data) setPosts(prev => prev.map(p => String(p._id) === String(postId) ? { ...p, ...res.data } : p));
      handleCloseEditPost();
    } catch (error) { Alert.alert(tr('Erro'), error?.response?.data?.message || tr('Não foi possível editar o post.')); } finally { setEditPostSaving(false); }
  }, [communityId, editingPost, editingPostText, handleCloseEditPost, userMongoId, userToken]);

  const handleDeletePost = useCallback(postId => {
    Alert.alert(tr('Excluir post'), tr('Deseja remover este post?'), [
      { text: tr('Cancelar'), style: 'cancel' },
      {
        text: tr('Excluir'), style: 'destructive', onPress: async () => {
          try {
            setPostDeleting(prev => ({ ...prev, [postId]: true }));
            await axios.delete(`${API_BASE_URL}/communities/${communityId}/posts/${postId}`, { data: { userId: userMongoId }, headers: userToken ? { Authorization: `Bearer ${userToken}` } : undefined });
            setPosts(prev => prev.filter(p => String(p._id) !== String(postId)));
          } catch (error) { Alert.alert(tr('Erro'), error?.response?.data?.message || tr('Não foi possível remover.')); } finally { setPostDeleting(prev => ({ ...prev, [postId]: false })); }
        }
      },
    ]);
  }, [communityId, userMongoId, userToken]);

  const openEditCommunityModal = useCallback(() => { setCommunityForm(createCommunityFormState(community)); setEditCommunityVisible(true); setOverflowMenuVisible(false); }, [community]);
  const closeEditCommunityModal = useCallback(() => { setEditCommunityVisible(false); setCommunityForm(createCommunityFormState(community)); }, [community]);
  const updateCommunityField = useCallback((field, value) => setCommunityForm(prev => ({ ...prev, [field]: value })), []);

  const handleSaveCommunity = useCallback(async () => {
    const payload = {
      name: String(communityForm.name || '').trim(),
      description: String(communityForm.description || '').trim(),
      category: String(communityForm.category || '').trim(),
      coverImage: String(communityForm.coverImage || '').trim(),
      avatar: String(communityForm.avatar || '').trim(),
      type: communityForm.type || 'open',
      visibility: communityForm.visibility || 'public',
      tags: splitCommaValues(communityForm.tagsText),
      rules: splitLineValues(communityForm.rulesText),
      userId: userMongoId,
    };
    if (!payload.name) { Alert.alert(tr('Atenção'), tr('Informe o nome da comunidade.')); return; }
    try {
      setCommunitySaving(true);
      const res = await axios.patch(`${API_BASE_URL}/communities/${communityId}`, payload, { headers: userToken ? { Authorization: `Bearer ${userToken}` } : undefined });
      const updatedCommunity = res?.data || null;
      if (updatedCommunity) {
        setCommunity(prev => ({ ...(prev || {}), ...updatedCommunity, membership: prev?.membership || updatedCommunity?.membership || null }));
      } else { await load(); }
      setEditCommunityVisible(false);
      Alert.alert(tr('Sucesso'), tr('Comunidade atualizada com sucesso.'));
    } catch (error) { Alert.alert(tr('Erro'), error?.response?.data?.message || tr('Não foi possível atualizar a comunidade.')); } finally { setCommunitySaving(false); }
  }, [communityForm, communityId, load, userMongoId, userToken]);

  const handleDeleteCommunity = useCallback(() => {
    setOverflowMenuVisible(false);
    Alert.alert(tr('Excluir comunidade'), tr('Deseja realmente excluir esta comunidade? Esta ação não poderá ser desfeita.'), [
      { text: tr('Cancelar'), style: 'cancel' },
      {
        text: tr('Excluir'), style: 'destructive', onPress: async () => {
          try {
            setCommunityDeleting(true);
            await axios.delete(`${API_BASE_URL}/communities/${communityId}`, { data: { userId: userMongoId }, headers: userToken ? { Authorization: `Bearer ${userToken}` } : undefined });
            Alert.alert(tr('Sucesso'), tr('Comunidade excluída com sucesso.'));
            navigation.navigate('CommunitiesHome');
          } catch (error) { Alert.alert(tr('Erro'), error?.response?.data?.message || tr('Não foi possível excluir.')); } finally { setCommunityDeleting(false); }
        }
      },
    ]);
  }, [communityId, navigation, userMongoId, userToken]);

  useEffect(() => {
    if (!inviteModalVisible || !userMongoId) return;
    const run = async () => {
      try {
        setInviteLoading(true);
        const res = await axios.get(`${API_BASE_URL}/connections/${userMongoId}/mutual-friends`);
        const raw = Array.isArray(res.data) ? res.data : [];
        setInviteUsers(raw.filter(u => {
          if (!inviteQuery.trim()) return true;
          const q = inviteQuery.trim().toLowerCase();
          return (u.nome_completo || '').toLowerCase().includes(q) || (u.username || '').toLowerCase().includes(q);
        }).map(u => ({ _id: String(u._id), id: String(u._id), nome_completo: u.nome_completo || u.username || tr('Usuário'), username: u.username || '', email: u.email || '', foto_perfil: u.foto_perfil || null })));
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

  const openInviteModal = () => {
    if (!userMongoId) { Alert.alert(tr('Erro'), tr('Usuário não identificado.')); return; }
    setInviteQuery(''); setInviteUsers([]); setSelectedInviteUsers([]);
    setInviteModalVisible(true);
  };
  const closeInviteModal = () => { setInviteModalVisible(false); setInviteQuery(''); setInviteUsers([]); setSelectedInviteUsers([]); };

  const handleSendInvites = async () => {
    if (!userMongoId || !selectedInviteUsers.length) { Alert.alert(tr('Atenção'), tr('Selecione ao menos um usuário.')); return; }
    try {
      setInviteSending(true);
      const ids = selectedInviteUsers.map(u => normalizeId(u?._id || u?.id || u?.userId)).filter(Boolean);
      await Promise.all(ids.map(targetUserId => axios.post(`${API_BASE_URL}/communities/${communityId}/invite`, { userId: userMongoId, targetUserId }, { headers: { Authorization: `Bearer ${userToken}` } })));
      Alert.alert(tr('Sucesso'), (ids.length > 1 ? tr('Convites enviados com sucesso.') : tr('Convite enviado com sucesso.')));
      closeInviteModal();
    } catch { Alert.alert(tr('Erro'), tr('Não foi possível enviar os convites.')); } finally { setInviteSending(false); }
  };

  const handleJoin = async () => {
    try {
      await axios.post(`${API_BASE_URL}/communities/${communityId}/join`, { answers: [], userId: userMongoId }, { headers: { Authorization: `Bearer ${userToken}` } });
      Alert.alert(tr('Sucesso'), community?.type === 'open' ? tr('Você entrou na comunidade.') : tr('Solicitação enviada com sucesso.'));
      load();
    } catch (error) { Alert.alert(tr('Erro'), error?.response?.data?.message || tr('Não foi possível entrar na comunidade.')); }
  };

  const handleLeave = async () => {
    setOverflowMenuVisible(false);
    Alert.alert(tr('Sair da comunidade'), tr('Deseja realmente sair desta comunidade?'), [
      { text: tr('Cancelar'), style: 'cancel' },
      {
        text: tr('Sair'), style: 'destructive', onPress: async () => {
          try {
            await axios.post(`${API_BASE_URL}/communities/${communityId}/leave`, { userId: userMongoId }, { headers: { Authorization: `Bearer ${userToken}` } });
            Alert.alert(tr('Sucesso'), tr('Você saiu da comunidade.'));
            navigation.navigate('CommunitiesHome');
          } catch (error) { Alert.alert(tr('Erro'), error?.response?.data?.message || tr('Não foi possível sair.')); }
        }
      },
    ]);
  };

  const normalizeFileUrl = uri => uri ? (uri.startsWith('file://') ? uri : `file://${uri}`) : '';

  const handleShareCommunity = async () => {
    try {
      if (!inviteCardRef.current?.capture) throw new Error(tr('Card não encontrado.'));
      const rawUri = await inviteCardRef.current.capture();
      await RNShare.open({
        title: tr('Convite para {{name}} - {{app}}', { name: community?.name, app: APP_NAME }),
        message: tr('📚 Você foi convidado para participar de "{{name}}" no {{app}}!', { name: community?.name, app: APP_NAME }) + `\n\n${community?.description ? `${community.description}\n\n` : ''}${tr('Baixe o app:')}\n${APP_LINK}`,
        url: normalizeFileUrl(rawUri),
        type: 'image/png',
        failOnCancel: false,
        ...(Platform.OS === 'android' ? { useInternalStorage: true } : {}),
      });
    } catch (error) {
      if (!String(error?.message || '').toLowerCase().includes('cancel')) Alert.alert(tr('Erro'), tr('Não foi possível compartilhar.'));
    }
  };

  const renderComment = (comment, depth = 0) => {
    const author = comment?.authorId || {};
    const authorName = extractDisplayName(author) || tr('Usuário');
    const authorPhoto = extractPhotoUrl(author);
    const marginLeft = depth > 0 ? Math.min(depth * 18, 54) : 0;
    const canManage = canManageComment(comment);
    return (
      <View key={String(comment._id)} style={[styles.commentItem, { backgroundColor: commentBg, borderColor: commentBorder, marginLeft }, depth > 0 && styles.commentReply]}>
        <View style={styles.commentHeader}>
          {authorPhoto ? (
            <Image source={{ uri: authorPhoto }} style={styles.commentAvatar} />
          ) : (
            <View style={[styles.commentAvatar, styles.commentAvatarFallback, { backgroundColor: `${theme.primary}30` }]}>
              <Text style={[styles.commentAvatarText, { color: theme.primary }]}>{getInitials(authorName)}</Text>
            </View>
          )}
          <View style={{ flex: 1 }}>
            <View style={styles.commentMeta}>
              <Text style={[styles.commentAuthor, { color: theme.text }]}>{authorName}</Text>
              <Text style={[styles.commentTime, { color: theme.textSecondary }]}>{formatRelative(comment.createdAt)}</Text>
            </View>
            <Text style={[styles.commentContent, { color: theme.text }]}>{comment.content}</Text>
            <View style={styles.commentActionsRow}>
              <Pressable onPress={() => { setReplyTo({ id: comment._id, authorName }); commentInputRef.current?.focus(); }} style={styles.commentReplyBtn}>
                <Text style={[styles.commentReplyBtnText, { color: theme.primary }]}>{tr('Responder')}</Text>
              </Pressable>
              {canManage && (
                <Pressable onPress={() => handleOpenEditComment(comment)} style={styles.commentReplyBtn}>
                  <Text style={[styles.commentReplyBtnText, { color: theme.secondary || '#4E8CFF' }]}>{tr('Editar')}</Text>
                </Pressable>
              )}
            </View>
          </View>
          {canManage && (
            <View style={styles.commentActionIcons}>
              <Pressable onPress={() => handleOpenEditComment(comment)} hitSlop={8} style={styles.commentActionIconBtn}>
                <Icon name="edit" size={16} color={theme.textSecondary} />
              </Pressable>
              <Pressable onPress={() => handleDeleteComment(comment._id)} hitSlop={8} style={styles.commentActionIconBtn}>
                <Icon name="delete-outline" size={16} color={theme.textSecondary} />
              </Pressable>
            </View>
          )}
        </View>
        {Array.isArray(comment.replies) && comment.replies.length > 0 && comment.replies.map(reply => renderComment(reply, depth + 1))}
      </View>
    );
  };


  const renderBookContent = post => {
    const book = post?.bookId;
    if (!book) return null;
    const title = book.title || book.name || '';
    const author = book.author || (Array.isArray(book.authors) ? book.authors.join(', ') : '');
    const cover = book.image_url || book.cover || book.coverUrl || null;
    const shelf = book.shelf || book.shelfName || book.section || book.genre || '';
    return (
      <View style={[styles.postTypeBlock, { backgroundColor: bookBg, borderColor: bookBorder }]}>
        <View style={styles.postTypeLabelRow}>
          <Ionicons name="book-outline" size={13} color="#185FA5" />
          <Text style={[styles.postTypeLabel, { color: '#185FA5' }]}>{tr('Livro indicado')}</Text>
        </View>
        <View style={styles.bookBlockRow}>
          {cover ? <Image source={{ uri: cover }} style={styles.bookBlockCover} /> : (
            <View style={[styles.bookBlockCoverFallback, { backgroundColor: '#185FA520', borderColor: '#185FA540' }]}>
              <Ionicons name="book-outline" size={22} color="#185FA5" />
            </View>
          )}
          <View style={{ flex: 1 }}>
            {!!title && <Text style={[styles.bookBlockTitle, { color: theme.text }]} numberOfLines={2}>{title}</Text>}
            {!!author && <Text style={[styles.bookBlockAuthor, { color: theme.textSecondary }]} numberOfLines={1}>{author}</Text>}
            {!!shelf && <Text style={[styles.bookBlockShelf, { color: '#185FA5' }]} numberOfLines={1}>{shelf}</Text>}
          </View>
        </View>
        {!!post.content && <Text style={[styles.bookBlockComment, { color: theme.text, borderTopColor: '#185FA530' }]}>{post.content}</Text>}
      </View>
    );
  };

  const renderPollContent = post => {
    const options = getPollOptions(post);
    const question = post?.content || post?.question || '';
    const duration = post?.pollDuration || post?.duration || '';
    const totalVotes = getPollTotalVotes(post);
    const closed = isPollClosed(post);
    const userVote = typeof post?.userVote === 'string' ? post.userVote.trim().toLowerCase() : null;
    const pending = !!pollPendingByPostId[String(post?._id)];
    if (!question && options.length === 0) return null;
    return (
      <View style={[styles.postTypeBlock, { backgroundColor: pollBg, borderColor: pollBorder }]}>
        <View style={styles.postTypeLabelRow}>
          <Ionicons name="bar-chart-outline" size={13} color="#854F0B" />
          <Text style={[styles.postTypeLabel, { color: '#854F0B' }]}>{tr('Enquete')}</Text>
          {!!duration && (
            <View style={[styles.pollDurationBadge, { backgroundColor: '#854F0B20', borderColor: '#854F0B40' }]}>
              <Text style={[styles.pollDurationText, { color: '#854F0B' }]}>{getDurationLabel(duration)}</Text>
            </View>
          )}
        </View>
        {!!question && <Text style={[styles.pollQuestion, { color: theme.text }]}>{question}</Text>}
        {options.length > 0 && (
          <View style={styles.pollOptionsWrap}>
            {options.map((opt, i) => {
              const votes = Number(opt?.votes || 0);
              const percent = totalVotes > 0 ? Math.round((votes / totalVotes) * 100) : 0;
              const selected = userVote === opt.id;
              const disabled = !isMember || closed || pending;
              return (
                <View key={opt.id || String(i)} style={[styles.pollOption, { backgroundColor: pollOptBg, borderColor: pollOptBorder }, selected && { borderColor: theme.primary, backgroundColor: isDarkMode ? '#2B2400' : '#FFF7CC' }]}>
                  <TouchableOpacity activeOpacity={0.9} disabled={disabled} onPress={() => handleVotePoll(post, opt.id)} style={styles.pollVoteArea}>
                    <View style={[styles.pollOptionBullet, { backgroundColor: selected ? theme.primary : '#EF9F27' }]}>
                      <Text style={styles.pollOptionBulletText}>{String.fromCharCode(65 + i)}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.pollOptionText, { color: theme.text }]} numberOfLines={2}>{opt.text || ''}</Text>
                      <View style={styles.pollProgressBarBg}>
                        <View style={[styles.pollProgressBarFill, { width: `${percent}%`, backgroundColor: selected ? theme.primary : '#EF9F27' }]} />
                      </View>
                      <Text style={[styles.pollOptionMeta, { color: theme.textSecondary }]}>{votes} voto{votes === 1 ? '' : 's'} • {percent}%</Text>
                    </View>
                    {pending ? <ActivityIndicator size={16} color={theme.primary} /> : selected ? <Ionicons name="checkmark-circle" size={20} color={theme.primary} /> : null}
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => openPollVoters(post, opt)} activeOpacity={0.75} style={styles.pollVotersButton}>
                    <Text style={[styles.pollOptionVotesLink, { color: theme.secondary || '#4E8CFF' }]}>{tr('Ver quem votou nesta opção')}</Text>
                  </TouchableOpacity>
                </View>
              );
            })}
          </View>
        )}
        <View style={styles.pollFooterRow}>
          <Text style={[styles.pollFooterText, { color: theme.textSecondary }]}>{totalVotes === 1 ? tr('1 voto') : tr('{{count}} votos', { count: totalVotes })}</Text>
          <Text style={[styles.pollFooterText, { color: closed ? '#DC3545' : theme.textSecondary }]}>
            {closed ? tr('Encerrada') : userVote ? tr('Seu voto: {{vote}}', { vote: userVote.toUpperCase() }) : isMember ? tr('Toque para votar') : tr('Entre para votar')}
          </Text>
        </View>
        {!!post?.pollEndsAt && <Text style={[styles.pollEndsText, { color: theme.textSecondary }]}>{tr('Encerra em {{date}}', { date: formatPollEndsAt(post.pollEndsAt) })}</Text>}
      </View>
    );
  };

  const renderProgressContent = post => {
    const currentPage = post?.currentPage ?? post?.page ?? post?.progress ?? null;
    const totalPages = post?.totalPages ?? post?.total ?? null;
    const book = post?.bookId;
    const note = post?.content || '';
    if (currentPage === null && !book) return null;
    const percent = totalPages && Number(totalPages) > 0 ? Math.min(100, Math.round((Number(currentPage) / Number(totalPages)) * 100)) : null;
    const bookTitle = book?.title || book?.name || '';
    const bookAuthor = book?.author || (Array.isArray(book?.authors) ? book.authors.join(', ') : '');
    const bookCover = book?.image_url || book?.cover || book?.coverUrl || null;
    return (
      <View style={[styles.postTypeBlock, { backgroundColor: progressBg, borderColor: progressBorder }]}>
        <View style={styles.postTypeLabelRow}>
          <Ionicons name="trending-up-outline" size={13} color="#0F6E56" />
          <Text style={[styles.postTypeLabel, { color: '#0F6E56' }]}>{tr('Progresso de leitura')}</Text>
        </View>
        {!!book && (
          <View style={styles.progressBookRow}>
            {bookCover ? <Image source={{ uri: bookCover }} style={styles.progressBookCover} /> : (
              <View style={[styles.progressBookCoverFallback, { backgroundColor: '#0F6E5620', borderColor: '#0F6E5640' }]}>
                <Ionicons name="book-outline" size={16} color="#0F6E56" />
              </View>
            )}
            <View style={{ flex: 1 }}>
              {!!bookTitle && <Text style={[styles.progressBookTitle, { color: theme.text }]} numberOfLines={1}>{bookTitle}</Text>}
              {!!bookAuthor && <Text style={[styles.progressBookAuthor, { color: theme.textSecondary }]} numberOfLines={1}>{bookAuthor}</Text>}
            </View>
          </View>
        )}
        {currentPage !== null && (
          <View style={styles.progressBarSection}>
            <View style={styles.progressBarTopRow}>
              <Text style={[styles.progressPageLabel, { color: theme.text }]}>
                {tr('Página') + ' '}
                <Text style={{ fontWeight: '800', color: '#0F6E56' }}>{currentPage}</Text>
                {totalPages ? <Text style={{ fontWeight: '400', color: theme.textSecondary }}>{` / ${totalPages}`}</Text> : null}
              </Text>
              {percent !== null && <Text style={[styles.progressPercentLabel, { color: '#0F6E56' }]}>{percent}%</Text>}
            </View>
            <View style={[styles.progressBarBg, { backgroundColor: '#0F6E5630' }]}>
              <View style={[styles.progressBarFill, { backgroundColor: '#0F6E56', width: percent !== null ? `${percent}%` : '100%', opacity: percent !== null ? 1 : 0.35 }]} />
            </View>
          </View>
        )}
        {!!note && <Text style={[styles.progressNote, { color: theme.text, borderTopColor: '#0F6E5630' }]}>{note}</Text>}
      </View>
    );
  };

  const renderTypeBadge = type => {
    const meta = POST_TYPE_META[type] || { label: type || 'Post', icon: 'ellipse-outline', color: '#888780', bg: '#F1EFE8', bgDark: '#2C2C2A' };
    const bg = isDarkMode ? meta.bgDark : meta.bg;
    return (
      <View style={[styles.postTypeBadge, { backgroundColor: `${meta.color}18`, borderColor: `${meta.color}40` }]}>
        <Ionicons name={meta.icon} size={11} color={meta.color} />
        <Text style={[styles.postTypeText, { color: meta.color }]}>{tr(meta.label)}</Text>
      </View>
    );
  };

  const renderPost = post => {
    const authorObj = post?.authorId || {};
    const author = extractDisplayName(authorObj) || tr('Usuário');
    const authorPhoto = extractPhotoUrl(authorObj);
    const postId = post._id;
    const ls = likeState[postId] || { liked: false, count: post.likesCount ?? 0 };
    const commCount = post.commentsCount ?? 0;
    const postType = post.type || 'text';
    const canManage = canManagePost(post);
    const isDeleting = !!postDeleting[postId];
    return (
      <View key={postId} style={[styles.postCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <View style={styles.postHeader}>
          <View style={styles.postAuthorWrap}>
            {authorPhoto ? <Image source={{ uri: authorPhoto }} style={styles.postAvatarImage} /> : (
              <View style={[styles.postAvatar, { backgroundColor: isDarkMode ? '#1E2C42' : '#EEF4FF', borderColor: theme.border }]}>
                <Ionicons name="person-outline" size={16} color={theme.textSecondary} />
              </View>
            )}
            <View>
              <Text style={[styles.postAuthor, { color: theme.text }]}>{author}</Text>
              <Text style={[styles.postDate, { color: theme.textSecondary }]}>{post?.createdAt ? formatRelative(post.createdAt) : ''}</Text>
            </View>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            {renderTypeBadge(postType)}
            {canManage && (
              <>
                <Pressable onPress={() => handleOpenEditPost(post)} hitSlop={8} style={styles.postMgmtBtn} disabled={isDeleting}>
                  <Icon name="edit" size={15} color={theme.textSecondary} />
                </Pressable>
                <Pressable onPress={() => handleDeletePost(postId)} hitSlop={8} style={styles.postMgmtBtn} disabled={isDeleting}>
                  {isDeleting ? <ActivityIndicator size={14} color="#DC3545" /> : <Icon name="delete-outline" size={15} color={theme.textSecondary} />}
                </Pressable>
              </>
            )}
          </View>
        </View>
        {postType === 'text' && !!post.content && <Text style={[styles.postContent, { color: theme.text }]}>{post.content}</Text>}
        {postType === 'book' && renderBookContent(post)}
        {postType === 'poll' && renderPollContent(post)}
        {postType === 'progress' && renderProgressContent(post)}
        {!['text', 'book', 'poll', 'progress'].includes(postType) && !!post.content && <Text style={[styles.postContent, { color: theme.text }]}>{post.content}</Text>}
        <View style={styles.postActions}>
          <Pressable style={styles.postActionBtn} onPress={() => handleToggleLike(postId)} disabled={!!likePending[postId]}>
            {likePending[postId] ? <ActivityIndicator size={14} color={theme.primary} /> : <Icon name={ls.liked ? 'favorite' : 'favorite-border'} size={20} color={ls.liked ? '#EF4444' : theme.textSecondary} />}
            <Text style={[styles.postActionCount, { color: ls.liked ? '#EF4444' : theme.textSecondary }]}>{ls.count}</Text>
          </Pressable>
          <Pressable style={styles.postActionBtn} onPress={() => openComments(postId)}>
            <Icon name="chat-bubble-outline" size={19} color={theme.textSecondary} />
            <Text style={[styles.postActionCount, { color: theme.textSecondary }]}>{commCount}</Text>
          </Pressable>
        </View>
      </View>
    );
  };

  const renderTabContent = () => {
    if (activeTab === 'posts') {
      return (
        <>
          {/* ── Botão "Novo post" fixo no topo da aba ── */}
          {isMember && (
            <TouchableOpacity
              activeOpacity={0.88}
              onPress={() => navigation.navigate('CreateCommunityPost', {
                communityId,
                communityName: community.name,
              })}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 10,
                borderRadius: 14,
                borderWidth: 1.5,
                borderStyle: 'dashed',
                paddingHorizontal: 14,
                paddingVertical: 13,
                marginBottom: 14,
                borderColor: isDarkMode ? `${theme.primary}60` : `${theme.primary}80`,
                backgroundColor: isDarkMode ? `${theme.primary}0D` : `${theme.primary}08`,
              }}
            >
              <View style={{
                width: 34, height: 34, borderRadius: 17,
                alignItems: 'center', justifyContent: 'center',
                backgroundColor: theme.primary,
              }}>
                <Icon name="add" size={20} color={onPrimary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 14, fontWeight: '800', color: theme.text, marginBottom: 2 }}>
                  {tr('Criar novo post')}
                </Text>
                <Text style={{ fontSize: 12, color: theme.textSecondary }}>
                  {tr('Compartilhe progresso, resenha ou enquete')}
                </Text>
              </View>
              <Icon name="chevron-right" size={18} color={theme.textSecondary} />
            </TouchableOpacity>
          )}

          {/* ── Lista de posts ou estado vazio ── */}
          {posts.length === 0 ? (
            <View style={[styles.emptyCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <Ionicons name="chatbox-ellipses-outline" size={38} color={theme.textSecondary} />
              <Text style={[styles.emptyTitle, { color: theme.text }]}>{tr('Nenhum post ainda')}</Text>
              <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
                {isMember
                  ? tr('Seja o primeiro a compartilhar algo.')
                  : tr('Entre na comunidade para acompanhar os posts.')}
              </Text>
            </View>
          ) : (
            posts.map(renderPost)
          )}
        </>
      );
    }

    if (activeTab === 'members') {
      if (membersLoading) {
        return (
          <View style={[styles.tabCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <View style={styles.tabEmpty}>
              <ActivityIndicator size="small" color={theme.primary} />
              <Text style={[styles.tabEmptyText, { color: theme.textSecondary }]}>{tr('Carregando membros...')}</Text>
            </View>
          </View>
        );
      }

      if (members.length === 0) {
        return (
          <View style={[styles.tabCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <View style={styles.tabEmpty}>
              <Ionicons name="people-outline" size={32} color={theme.textSecondary} />
              <Text style={[styles.tabEmptyText, { color: theme.textSecondary }]}>{tr('Nenhum membro encontrado.')}</Text>
            </View>
          </View>
        );
      }

      return (
        <View style={[styles.tabCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
          {members.map((item, index) => {
            const user = item?.userId || item?.user || item || {};
            const name = extractDisplayName(user) || tr('Usuário');
            const username = user?.username || user?.userName || '';
            const photo = extractPhotoUrl(user);
            const role = String(item?.role || '').toLowerCase();
            const memberId = normalizeId(user) || String(index);
            const isOwnerRow = String(normalizeId(user)) === String(ownerId);
            const roleLabel = isOwnerRow ? tr('Criador') : role === 'moderator' ? tr('Moderador') : null;
            const roleColor = isOwnerRow ? theme.primary : '#4E8CFF';

            return (
              <View
                key={memberId}
                style={[
                  styles.memberRow,
                  index < members.length - 1 && {
                    borderBottomColor: theme.border,
                    borderBottomWidth: StyleSheet.hairlineWidth,
                  },
                ]}
              >
                {photo ? (
                  <Image source={{ uri: photo }} style={styles.memberAvatar} />
                ) : (
                  <View style={[styles.memberAvatarFallback, { backgroundColor: `${theme.primary}22` }]}>
                    <Text style={[styles.memberAvatarText, { color: theme.primary }]}>
                      {getInitials(name)}
                    </Text>
                  </View>
                )}

                <View style={{ flex: 1 }}>
                  <Text style={[styles.memberName, { color: theme.text }]} numberOfLines={1}>
                    {name}
                  </Text>
                  {!!username && (
                    <Text style={[styles.memberUsername, { color: theme.textSecondary }]} numberOfLines={1}>
                      @{username}
                    </Text>
                  )}
                </View>

                {!!roleLabel && (
                  <View
                    style={[
                      styles.memberRoleBadge,
                      { backgroundColor: `${roleColor}18`, borderColor: `${roleColor}40` },
                    ]}
                  >
                    <Text style={[styles.memberRoleText, { color: roleColor }]}>{roleLabel}</Text>
                  </View>
                )}
              </View>
            );
          })}
        </View>
      );
    }

    if (activeTab === 'rules') {
      return (
        <View style={[styles.tabCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
          {community?.rules?.length ? (
            community.rules.map((rule, index) => (
              <View
                key={`${rule}-${index}`}
                style={[
                  styles.ruleItem,
                  index < community.rules.length - 1 && {
                    borderBottomColor: theme.border,
                    borderBottomWidth: StyleSheet.hairlineWidth,
                  },
                ]}
              >
                <View style={[styles.ruleNumber, { backgroundColor: `${theme.primary}20` }]}>
                  <Text style={[styles.ruleNumberText, { color: theme.primary }]}>{index + 1}</Text>
                </View>
                <Text style={[styles.ruleText, { color: theme.text }]}>{rule}</Text>
              </View>
            ))
          ) : (
            <View style={styles.tabEmpty}>
              <Ionicons name="document-text-outline" size={32} color={theme.textSecondary} />
              <Text style={[styles.tabEmptyText, { color: theme.textSecondary }]}>
                {tr('Nenhuma regra cadastrada.')}
              </Text>
            </View>
          )}
        </View>
      );
    }

    if (activeTab === 'about') {
      return (
        <View style={[styles.tabCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
          {[
            { icon: 'information-circle-outline', label: tr('Descrição'), value: community?.description || tr('Sem descrição.') },
            { icon: 'lock-closed-outline', label: tr('Tipo'), value: getTypeLabel(community?.type) },
            { icon: 'eye-outline', label: tr('Visibilidade'), value: getVisibilityLabel(community?.visibility) },
            { icon: 'pricetag-outline', label: tr('Categoria'), value: community?.category || tr('Não definida') },
          ].map((item, i, arr) => (
            <View
              key={item.label}
              style={[
                styles.aboutRow,
                i < arr.length - 1 && {
                  borderBottomColor: theme.border,
                  borderBottomWidth: StyleSheet.hairlineWidth,
                },
              ]}
            >
              <Ionicons name={item.icon} size={18} color={theme.primary} style={{ marginRight: 12 }} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.aboutLabel, { color: theme.textSecondary }]}>{tr(item.label)}</Text>
                <Text style={[styles.aboutValue, { color: theme.text }]}>{item.value}</Text>
              </View>
            </View>
          ))}
        </View>
      );
    }

    if (activeTab === 'requests' && isManager) {
      return (
        <CommunityRequestsTab
          communityId={communityId}
          userToken={userToken}
          userMongoId={userMongoId}
          onCountChange={setPendingCount}
        />
      );
    }

    return null;
  };

  if (loading) {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.bg || theme.background }]}>
        <StatusBar barStyle="dark-content" backgroundColor={theme.primary} translucent={false} />
        <View style={[styles.header, { backgroundColor: theme.primary, borderBottomColor: headerBorder }]}>
          <View style={styles.headerRow}>
            <TouchableOpacity onPress={() => navigation.navigate('CommunitiesHome')} style={styles.iconBtn}>
              <Ionicons name="chevron-back" size={22} color={onPrimary} />
            </TouchableOpacity>
            <Text style={[styles.headerTitle, { color: onPrimary }]}>{tr('Comunidade')}</Text>
            <View style={styles.iconBtn} />
          </View>
        </View>
        <View style={styles.centerState}><ActivityIndicator size="large" color={theme.primary || '#F3D00F'} /></View>
      </SafeAreaView>
    );
  }

  if (!community) return null;

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.bg || theme.background }]}>
      <StatusBar barStyle="dark-content" backgroundColor={theme.primary} translucent={false} />

      {/* ViewShot oculto para compartilhamento */}
      <View pointerEvents="none" style={styles.shareCaptureRoot}>
        <ViewShot ref={inviteCardRef} options={{ format: 'png', quality: 1, result: 'tmpfile', fileName: 'comunidade-convite' }} style={styles.shareCaptureShot}>
          <View collapsable={false} style={styles.shareInviteCard}>
            <View style={styles.shareInviteHeader}>
              <Image source={APP_LOGO} style={styles.shareInviteLogo} resizeMode="contain" />
              <View style={styles.shareInviteHeaderText}>
                <Text style={styles.shareInviteAppName}>{APP_NAME}</Text>
                <Text style={styles.shareInviteAppTag}>{SHARE_CONFIG.INVITE_CARD_TAG}</Text>
              </View>
            </View>
            <View style={styles.shareInviteBadge}><Text style={styles.shareInviteBadgeText}>{tr('Convite para comunidade')}</Text></View>
            <Text style={styles.shareInviteTitle}>{community.name}</Text>
            {!!community.description && <Text style={styles.shareInviteDescription}>{community.description}</Text>}
            <View style={styles.shareInviteLinkBox}>
              <Text style={styles.shareInviteLinkLabel}>{tr('Baixe o app e participe')}</Text>
              <Text style={styles.shareInviteLink}>{APP_LINK}</Text>
            </View>
            <View style={styles.shareInviteFooter}>
              <Text style={styles.shareInviteFooterText}>{SHARE_CONFIG.INVITE_CARD_FOOTER} • v{APP_VERSION}</Text>
            </View>
          </View>
        </ViewShot>
      </View>

      <View style={[styles.header, { backgroundColor: theme.primary, borderBottomColor: headerBorder }]}>
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={() => navigation.navigate('CommunitiesHome')} style={styles.iconBtn}>
            <Ionicons name="chevron-back" size={22} color={onPrimary} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: onPrimary }]}>{tr('Comunidade')}</Text>
          <TouchableOpacity onPress={() => setOverflowMenuVisible(true)} style={styles.iconBtn}>
            <Icon name="more-vert" size={22} color={onPrimary} />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        style={[styles.container, { backgroundColor: theme.bg || theme.background }]}
        contentContainerStyle={{ paddingBottom: 100 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {community.coverImage ? (
          <Image source={{ uri: community.coverImage }} style={styles.coverImage} />
        ) : (
          <View style={[styles.coverFallback, { backgroundColor: isDarkMode ? '#1C1600' : '#FFF6B0' }]}>
            <Icon name="groups" size={40} color={isDarkMode ? '#FFFFFF' : '#2D3436'} />
          </View>
        )}

        <View style={[styles.infoCard, { backgroundColor: theme.bg || theme.background }]}>
          <Text style={[styles.communityName, { color: theme.text }]}>{community.name}</Text>
          {!!community.description && (
            <Text style={[styles.communityDesc, { color: theme.textSecondary }]} numberOfLines={2}>{community.description}</Text>
          )}
          <View style={styles.metaChipsRow}>
            {[getTypeLabel(community.type), getVisibilityLabel(community.visibility), community.category].filter(Boolean).map((label, i) => (
              <View key={i} style={[styles.metaChip, { backgroundColor: isDarkMode ? '#2A2A2A' : '#F4F5F7', borderColor: theme.border }]}>
                <Text style={[styles.metaChipText, { color: theme.textSecondary }]}>{label}</Text>
              </View>
            ))}
          </View>
          <View style={[styles.statsRow, { borderTopColor: theme.border }]}>
            {[
              { value: community.memberCount || 0, label: tr('Membros') },
              { value: posts.length, label: tr('Posts') },
              { value: Object.values(likeState).reduce((s, v) => s + (v.count || 0), 0), label: tr('Curtidas') },
            ].map((stat, i, arr) => (
              <View key={stat.label} style={[styles.statItem, i < arr.length - 1 && { borderRightColor: theme.border, borderRightWidth: StyleSheet.hairlineWidth }]}>
                <Text style={[styles.statNum, { color: theme.text }]}>{stat.value}</Text>
                <Text style={[styles.statLabel, { color: theme.textSecondary }]}>{stat.label}</Text>
              </View>
            ))}
          </View>
          <View style={styles.actionRow}>
            {!isMember ? (
              <TouchableOpacity style={[styles.btnPrimary, { backgroundColor: theme.primary }]} activeOpacity={0.9} onPress={handleJoin}>
                <Text style={[styles.btnPrimaryText, { color: onPrimary }]}>{community.type === 'open' ? tr('Entrar na comunidade') : tr('Solicitar entrada')}</Text>
              </TouchableOpacity>
            ) : (
              <>
                <TouchableOpacity style={[styles.btnPrimary, { backgroundColor: theme.primary, flex: 1 }]} activeOpacity={0.8} onPress={openInviteModal}>
                  <Ionicons name="mail-outline" size={16} color={onPrimary} />
                  <Text style={[styles.btnPrimaryText, { color: onPrimary }]}>{tr('Convidar')}</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.btnGhost, { borderColor: theme.border, backgroundColor: theme.card }]} activeOpacity={0.8} onPress={handleShareCommunity}>
                  <Ionicons name="share-social-outline" size={18} color={theme.textSecondary} />
                </TouchableOpacity>
              </>
            )}
          </View>

          {/* ── Banner de solicitações pendentes (apenas admins) ── */}
          {isManager && (
            <TouchableOpacity
              activeOpacity={0.85}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                borderRadius: 14,
                borderWidth: 1,
                padding: 12,
                marginTop: 12,
                backgroundColor: isDarkMode ? '#1C1500' : '#FFFBEB',
                borderColor: isDarkMode ? '#4A3A00' : '#FDE68A',
              }}
              onPress={() => navigation.navigate('CommunityPendingRequests', {
                communityId,
                communityName: community.name,
              })}
            >
              <View style={{
                width: 38, height: 38, borderRadius: 19,
                alignItems: 'center', justifyContent: 'center',
                backgroundColor: isDarkMode ? '#2C2200' : '#FEF3C7',
              }}>
                <Icon name="mail" size={18} color="#D97706" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 13, fontWeight: '800', marginBottom: 2, color: isDarkMode ? '#FDE68A' : '#92400E' }}>
                  {tr('Solicitações pendentes')}
                </Text>
                <Text style={{ fontSize: 11, lineHeight: 16, color: isDarkMode ? '#B89A40' : '#B45309' }}>
                  {pendingCount > 0
                    ? (pendingCount !== 1 ? tr('{{count}} pedidos aguardando revisão', { count: pendingCount }) : tr('1 pedido aguardando revisão'))
                    : tr('Ver pedidos de entrada na comunidade')}
                </Text>
              </View>
              {pendingCount > 0 && (
                <View style={{
                  minWidth: 26, height: 26, borderRadius: 13,
                  backgroundColor: '#D97706',
                  alignItems: 'center', justifyContent: 'center',
                  paddingHorizontal: 6,
                }}>
                  <Text style={{ fontSize: 13, fontWeight: '800', color: '#FFF' }}>
                    {pendingCount}
                  </Text>
                </View>
              )}
              <Icon name="chevron-right" size={20} color={isDarkMode ? '#FDE68A' : '#D97706'} />
            </TouchableOpacity>
          )}


        </View>

        <View
          style={{
            flexDirection: 'row',
            borderBottomWidth: 1,
            borderBottomColor: tabBarBorder,
            backgroundColor: tabBarBg,
          }}
        >
          {tabs.map(tab => (
            <TouchableOpacity
              key={tab.key}
              onPress={() => setActiveTab(tab.key)}
              activeOpacity={0.8}
              style={{ flex: 1, alignItems: 'center', paddingVertical: 12, position: 'relative' }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: activeTab === tab.key ? '800' : '700',
                    color: activeTab === tab.key ? theme.primary : theme.textSecondary,
                  }}
                >
                  {tab.label}
                </Text>

                {!!tab.badge && tab.badge > 0 && (
                  <View
                    style={{
                      minWidth: 18,
                      height: 18,
                      paddingHorizontal: 5,
                      borderRadius: 9,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: '#DC3545',
                    }}
                  >
                    <Text style={{ color: '#FFFFFF', fontSize: 10, fontWeight: '800' }}>
                      {tab.badge > 99 ? '99+' : tab.badge}
                    </Text>
                  </View>
                )}
              </View>

              {activeTab === tab.key && (
                <View
                  style={{
                    position: 'absolute',
                    bottom: 0,
                    left: '15%',
                    right: '15%',
                    height: 2,
                    borderRadius: 2,
                    backgroundColor: theme.primary,
                  }}
                />
              )}
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.tabContent}>
          {renderTabContent()}
        </View>
      </ScrollView >

      {/* FAB — novo post
      {
        isMember && activeTab === 'posts' && (
          <TouchableOpacity
            style={[styles.fab, { backgroundColor: theme.primary }]}
            activeOpacity={0.9}
            onPress={() => navigation.navigate('CreateCommunityPost', { communityId, communityName: community.name })}
          >
            <Icon name="add" size={26} color={onPrimary} />
          </TouchableOpacity>
        )
      } */}

      {/* ── MODAL: Menu overflow ──────────────────────────────────────────── */}
      <Modal
        visible={overflowMenuVisible}
        animationType="fade"
        transparent
        onRequestClose={() => setOverflowMenuVisible(false)}
      >
        <Pressable
          style={styles.overflowOverlay}
          onPress={() => setOverflowMenuVisible(false)}
        >
          <View style={[styles.overflowMenu, { backgroundColor: modalBg }]}>
            {isManager && (
              <Pressable
                style={styles.overflowItem}
                onPress={() => {
                  setOverflowMenuVisible(false);
                  navigation.navigate('CommunityPendingRequests', {
                    communityId,
                    communityName: community?.name,
                  });
                }}
              >
                <View
                  style={[
                    styles.overflowIconWrap,
                    { backgroundColor: isDarkMode ? '#1E2C42' : '#EEF4FF' },
                  ]}
                >
                  <Ionicons name="mail-unread-outline" size={18} color="#4E8CFF" />
                </View>
                <Text style={[styles.overflowItemText, { color: modalText }]}>
                  {tr('Ver solicitações')}
                </Text>
                {pendingCount > 0 && (
                  <View style={{
                    borderRadius: 999,
                    paddingHorizontal: 8,
                    paddingVertical: 3,
                    backgroundColor: isDarkMode ? '#2C2200' : '#FEF3C7',
                  }}>
                    <Text style={{ fontSize: 12, fontWeight: '800', color: '#D97706' }}>
                      {pendingCount}
                    </Text>
                  </View>
                )}
              </Pressable>
            )}

            {isManager && isOwner && (
              <View
                style={[
                  styles.overflowDivider,
                  { backgroundColor: isDarkMode ? '#2A2A2A' : '#F0F0F0' },
                ]}
              />
            )}

            {isOwner && (
              <Pressable style={styles.overflowItem} onPress={openEditCommunityModal}>
                <View
                  style={[
                    styles.overflowIconWrap,
                    { backgroundColor: isDarkMode ? '#1E2C42' : '#EEF4FF' },
                  ]}
                >
                  <Icon name="edit" size={18} color="#4E8CFF" />
                </View>
                <Text style={[styles.overflowItemText, { color: modalText }]}>
                  {tr('Editar comunidade')}
                </Text>
              </Pressable>
            )}

            {isOwner && (
              <Pressable
                style={styles.overflowItem}
                onPress={handleDeleteCommunity}
                disabled={communityDeleting}
              >
                <View
                  style={[
                    styles.overflowIconWrap,
                    { backgroundColor: isDarkMode ? '#3A1F24' : '#FFF1F3' },
                  ]}
                >
                  <Icon name="delete-outline" size={18} color="#DC3545" />
                </View>
                <Text style={[styles.overflowItemText, { color: '#DC3545' }]}>
                  {communityDeleting ? tr('Excluindo...') : tr('Excluir comunidade')}
                </Text>
              </Pressable>
            )}

            {isMember && !isOwner && (
              <Pressable style={styles.overflowItem} onPress={handleLeave}>
                <View
                  style={[
                    styles.overflowIconWrap,
                    { backgroundColor: isDarkMode ? '#3A1F24' : '#FFF1F3' },
                  ]}
                >
                  <Icon name="exit-to-app" size={18} color="#DC3545" />
                </View>
                <Text style={[styles.overflowItemText, { color: '#DC3545' }]}>
                  {tr('Sair da comunidade')}
                </Text>
              </Pressable>
            )}

            <View
              style={[
                styles.overflowDivider,
                { backgroundColor: isDarkMode ? '#2A2A2A' : '#F0F0F0' },
              ]}
            />

            <Pressable
              style={styles.overflowItem}
              onPress={() => setOverflowMenuVisible(false)}
            >
              <View
                style={[
                  styles.overflowIconWrap,
                  { backgroundColor: isDarkMode ? '#2A2A2A' : '#F4F5F7' },
                ]}
              >
                <Icon name="close" size={18} color={modalTextSub} />
              </View>
              <Text style={[styles.overflowItemText, { color: modalTextSub }]}>
                {tr('Fechar')}
              </Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>

      {/* ── MODAL: Comentários ───────────────────────────────────────────── */}
      <Modal visible={!!commentsModalPostId} animationType="slide" transparent statusBarTranslucent presentationStyle="overFullScreen" onRequestClose={closeComments}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} keyboardVerticalOffset={Platform.OS === 'ios' ? 10 : 0} style={{ flex: 1 }}>
          <View style={styles.modalOverlay}>
            <View style={[styles.commentsModal, { backgroundColor: modalBg }]}>
              <View style={styles.commentsHandle} />
              <View style={styles.commentsModalHead}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.commentsModalTitle, { color: modalText }]}>{tr('Comentários')}</Text>
                  <Text style={[styles.commentsModalSubtitle, { color: modalTextSub }]}>{comments.length === 1 ? tr('1 comentário') : tr('{{count}} comentários', { count: comments.length })}</Text>
                </View>
                <Pressable onPress={closeComments} hitSlop={10} style={[styles.modalCloseBtn, { backgroundColor: modalCloseBg }]}>
                  <Icon name="close" size={20} color={modalText} />
                </Pressable>
              </View>
              <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.commentsListContent} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                {commentsLoading ? (
                  <View style={styles.commentsEmpty}><ActivityIndicator size="small" color={theme.primary} /><Text style={[styles.commentsEmptyText, { color: modalTextSub }]}>{tr('Carregando...')}</Text></View>
                ) : comments.length === 0 ? (
                  <View style={styles.commentsEmpty}><Icon name="chat-bubble-outline" size={32} color={modalTextSub} /><Text style={[styles.commentsEmptyText, { color: modalTextSub }]}>{tr('Nenhum comentário ainda.')}</Text></View>
                ) : comments.map(comment => renderComment(comment, 0))}
              </ScrollView>
              {!!replyTo && (
                <View style={[styles.replyBanner, { backgroundColor: `${theme.primary}18`, borderColor: `${theme.primary}44` }]}>
                  <Icon name="reply" size={14} color={theme.primary} />
                  <Text style={[styles.replyBannerText, { color: theme.primary }]} numberOfLines={1}>{tr('Respondendo a')} <Text style={{ fontWeight: '800' }}>{replyTo.authorName}</Text></Text>
                  <Pressable onPress={() => setReplyTo(null)} hitSlop={8}><Icon name="close" size={14} color={theme.primary} /></Pressable>
                </View>
              )}
              {isMember && (
                <View style={[styles.commentInputRow, { backgroundColor: isDarkMode ? '#2A2A2A' : '#F5F5F5', borderColor: commentBorder }]}>
                  <TextInput
                    ref={commentInputRef}
                    style={[styles.commentInput, { color: inputTextColor }]}
                    placeholder={replyTo ? tr('Responder {{name}}...', { name: replyTo.authorName }) : tr('Escreva um comentário...')}
                    placeholderTextColor={modalTextSub}
                    value={commentText}
                    onChangeText={setCommentText}
                    multiline
                    maxLength={1000}
                    keyboardAppearance={isDarkMode ? 'dark' : 'light'}
                  />
                  <Pressable style={[styles.commentSendBtn, { backgroundColor: commentText.trim() ? theme.primary : `${theme.primary}40` }]} onPress={handleSendComment} disabled={!commentText.trim() || commentSending}>
                    {commentSending ? <ActivityIndicator size={14} color="#2D3436" /> : <Icon name="send" size={16} color="#2D3436" />}
                  </Pressable>
                </View>
              )}
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ── MODAL: Editar comentário ─────────────────────────────────────── */}
      <Modal visible={editCommentVisible} animationType="slide" transparent onRequestClose={handleCloseEditComment}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
          <View style={styles.modalOverlay}>
            <View style={[styles.modalCard, { backgroundColor: modalBg }]}>
              <View style={styles.modalHead}>
                <Text style={[styles.modalTitle, { color: modalText }]}>{tr('Editar comentário')}</Text>
                <Pressable onPress={handleCloseEditComment} hitSlop={10} style={[styles.modalCloseBtn, { backgroundColor: modalCloseBg }]}><Icon name="close" size={22} color={modalText} /></Pressable>
              </View>
              <TextInput style={[styles.communityTextArea, { color: inputTextColor, borderColor: searchBorder, backgroundColor: searchBg, minHeight: 130 }]} placeholder={tr('Digite o comentário...')} placeholderTextColor={modalTextSub} multiline value={editingCommentText} onChangeText={setEditingCommentText} maxLength={1000} textAlignVertical="top" keyboardAppearance={isDarkMode ? 'dark' : 'light'} />
              <View style={styles.modalActions}>
                <Pressable style={[styles.modalSecBtn, { borderColor: isDarkMode ? '#3A3A3A' : '#E0E0E0', backgroundColor: isDarkMode ? '#2A2A2A' : '#FFFFFF' }]} onPress={handleCloseEditComment} disabled={editCommentSaving}><Text style={[styles.modalSecBtnText, { color: modalText }]}>{tr('Cancelar')}</Text></Pressable>
                <Pressable style={[styles.modalPriBtn, { backgroundColor: theme.primary }]} onPress={handleSaveEditedComment} disabled={editCommentSaving}>
                  {editCommentSaving ? <ActivityIndicator size="small" color="#2D3436" /> : <><Icon name="save" size={15} color="#2D3436" /><Text style={[styles.modalPriBtnText, { color: '#2D3436' }]}>{tr('Salvar')}</Text></>}
                </Pressable>
              </View>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ── MODAL: Editar post ───────────────────────────────────────────── */}
      <Modal visible={editPostVisible} animationType="slide" transparent onRequestClose={handleCloseEditPost}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
          <View style={styles.modalOverlay}>
            <View style={[styles.modalCard, { backgroundColor: modalBg }]}>
              <View style={styles.modalHead}>
                <Text style={[styles.modalTitle, { color: modalText }]}>{tr('Editar post')}</Text>
                <Pressable onPress={handleCloseEditPost} hitSlop={10} style={[styles.modalCloseBtn, { backgroundColor: modalCloseBg }]}><Icon name="close" size={22} color={modalText} /></Pressable>
              </View>
              <TextInput style={[styles.communityTextArea, { color: inputTextColor, borderColor: searchBorder, backgroundColor: searchBg, minHeight: 130 }]} placeholder={tr('Digite o conteúdo do post...')} placeholderTextColor={modalTextSub} multiline value={editingPostText} onChangeText={setEditingPostText} maxLength={3000} textAlignVertical="top" keyboardAppearance={isDarkMode ? 'dark' : 'light'} />
              <View style={styles.modalActions}>
                <Pressable style={[styles.modalSecBtn, { borderColor: isDarkMode ? '#3A3A3A' : '#E0E0E0', backgroundColor: isDarkMode ? '#2A2A2A' : '#FFFFFF' }]} onPress={handleCloseEditPost} disabled={editPostSaving}><Text style={[styles.modalSecBtnText, { color: modalText }]}>{tr('Cancelar')}</Text></Pressable>
                <Pressable style={[styles.modalPriBtn, { backgroundColor: theme.primary }]} onPress={handleSaveEditedPost} disabled={editPostSaving}>
                  {editPostSaving ? <ActivityIndicator size="small" color="#2D3436" /> : <><Icon name="save" size={15} color="#2D3436" /><Text style={[styles.modalPriBtnText, { color: '#2D3436' }]}>{tr('Salvar')}</Text></>}
                </Pressable>
              </View>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ── MODAL: Votantes da enquete ───────────────────────────────────── */}
      <Modal visible={pollVotersModalVisible} animationType="slide" transparent onRequestClose={closePollVoters}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: modalBg }]}>
            <View style={styles.modalHead}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.modalTitle, { color: modalText }]}>{tr('Quem votou')}</Text>
                <Text style={[styles.modalSubtitle, { color: modalTextSub }]}>{pollVotersOption?.text || tr('Opção')} • {Number(pollVotersOption?.votes || 0) === 1 ? tr('1 voto') : tr('{{count}} votos', { count: pollVotersOption?.votes || 0 })}</Text>
              </View>
              <Pressable onPress={closePollVoters} hitSlop={10} style={[styles.modalCloseBtn, { backgroundColor: modalCloseBg }]}><Icon name="close" size={22} color={modalText} /></Pressable>
            </View>
            <ScrollView style={styles.modalList} contentContainerStyle={{ paddingBottom: 8 }} showsVerticalScrollIndicator={false}>
              {pollVotersLoading ? (
                <View style={styles.modalStateWrap}><ActivityIndicator size="small" color={theme.primary} /><Text style={[styles.modalStateText, { color: modalTextSub }]}>{tr('Carregando...')}</Text></View>
              ) : pollVoters.length === 0 ? (
                <View style={styles.modalStateWrap}><Ionicons name="people-outline" size={28} color={modalTextSub} /><Text style={[styles.modalStateText, { color: modalTextSub }]}>{tr('Ninguém votou nesta opção ainda.')}</Text></View>
              ) : (
                pollVoters.map(item => {
                  const user = item?.userId || {};
                  const userId = normalizeId(user) || String(item?._id || Math.random());
                  const name = extractDisplayName(user) || tr('Usuário');
                  const username = user?.username || user?.userName || '';
                  const photo = extractPhotoUrl(user);
                  return (
                    <View key={userId} style={[styles.userRow, { backgroundColor: userRowBg, borderColor: isDarkMode ? '#3A3A3A' : '#E0E0E0' }]}>
                      {photo ? <Image source={{ uri: photo }} style={styles.userAvatarImg} /> : (
                        <View style={[styles.userAvatar, { backgroundColor: theme.primary }]}>
                          <Text style={[styles.userAvatarText, { color: '#2D3436' }]}>{getInitials(name)}</Text>
                        </View>
                      )}
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.userName, { color: userNameColor }]}>{name}</Text>
                        {!!username && <Text style={[styles.userUsername, { color: userSubColor }]}>@{username}</Text>}
                      </View>
                      <Ionicons name="checkmark-circle-outline" size={18} color={theme.primary} />
                    </View>
                  );
                })
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* ── MODAL: Convite ───────────────────────────────────────────────── */}
      <Modal visible={inviteModalVisible} animationType="slide" transparent onRequestClose={closeInviteModal}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: modalBg }]}>
            <View style={styles.modalHead}>
              <Text style={[styles.modalTitle, { color: modalText }]}>{tr('Convidar para a comunidade')}</Text>
              <Pressable onPress={closeInviteModal} hitSlop={10} style={[styles.modalCloseBtn, { backgroundColor: modalCloseBg }]}><Icon name="close" size={22} color={modalText} /></Pressable>
            </View>
            <Text style={[styles.modalSubtitle, { color: modalTextSub }]}>{tr('Selecione usuários para convidar para')} <Text style={{ fontWeight: '800', color: modalText }}>{community?.name}</Text>.</Text>
            <View style={[styles.modalSearchBox, { backgroundColor: searchBg, borderColor: searchBorder }]}>
              <Icon name="search" size={18} color={modalTextSub} />
              <TextInput style={[styles.modalSearchInput, { color: inputTextColor }]} placeholder={tr('Buscar por nome ou usuário...')} placeholderTextColor={modalTextSub} value={inviteQuery} onChangeText={setInviteQuery} keyboardAppearance={isDarkMode ? 'dark' : 'light'} />
              {!!inviteQuery && <Pressable onPress={() => setInviteQuery('')}><Icon name="close" size={16} color={modalTextSub} /></Pressable>}
            </View>
            {selectedInviteUsers.length > 0 && (
              <View style={styles.chipsRow}>
                {selectedInviteUsers.map(u => {
                  const uid = normalizeId(u?._id || u?.id || u?.userId);
                  const name = extractDisplayName(u) || tr('Usuário');
                  const photo = extractPhotoUrl(u) || u?.foto_perfil || null;
                  return (
                    <Pressable key={uid} style={styles.chip} onPress={() => toggleUserSelection(u)}>
                      {photo ? <Image source={{ uri: photo }} style={styles.chipAvatar} /> : <View style={styles.chipAvatarFallback}><Text style={styles.chipAvatarText}>{getInitials(name)}</Text></View>}
                      <Text style={styles.chipText} numberOfLines={1}>{name}</Text>
                      <Icon name="close" size={12} color={theme.primary} />
                    </Pressable>
                  );
                })}
              </View>
            )}
            <ScrollView style={styles.modalList} contentContainerStyle={{ paddingBottom: 8 }} showsVerticalScrollIndicator={false}>
              {inviteLoading ? (
                <View style={styles.modalStateWrap}><ActivityIndicator size="small" color={theme.primary} /><Text style={[styles.modalStateText, { color: modalTextSub }]}>{tr('Buscando amigos...')}</Text></View>
              ) : inviteUsers.length === 0 ? (
                <View style={styles.modalStateWrap}><Icon name="search-off" size={28} color={modalTextSub} /><Text style={[styles.modalStateText, { color: modalTextSub }]}>{inviteQuery ? tr('Nenhum usuário encontrado.') : tr('Digite um nome para buscar.')}</Text></View>
              ) : (
                inviteUsers.map(user => {
                  const uid = normalizeId(user?._id || user?.id || user?.userId);
                  const name = extractDisplayName(user) || tr('Usuário');
                  const uname = user?.username || user?.userName || '';
                  const photo = extractPhotoUrl(user);
                  const isSel = selectedInviteUsers.some(i => normalizeId(i?._id || i?.id || i?.userId) === uid);
                  return (
                    <Pressable key={uid} style={[styles.userRow, { backgroundColor: userRowBg, borderColor: isDarkMode ? '#3A3A3A' : '#E0E0E0' }, isSel && { borderColor: theme.primary, backgroundColor: userRowBgSel }]} onPress={() => toggleUserSelection(user)}>
                      {photo ? <Image source={{ uri: photo }} style={styles.userAvatarImg} /> : <View style={[styles.userAvatar, { backgroundColor: theme.primary }]}><Text style={[styles.userAvatarText, { color: '#2D3436' }]}>{getInitials(name)}</Text></View>}
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.userName, { color: userNameColor }]}>{name}</Text>
                        {!!uname && <Text style={[styles.userUsername, { color: userSubColor }]}>@{uname}</Text>}
                      </View>
                      <View style={[styles.checkWrap, { borderColor: isDarkMode ? '#555' : '#E0E0E0' }, isSel && { backgroundColor: theme.primary, borderColor: theme.primary }]}>
                        {isSel && <Icon name="check" size={13} color="#2D3436" />}
                      </View>
                    </Pressable>
                  );
                })
              )}
            </ScrollView>
            <View style={styles.modalActions}>
              <Pressable style={[styles.modalSecBtn, { borderColor: isDarkMode ? '#3A3A3A' : '#E0E0E0', backgroundColor: isDarkMode ? '#2A2A2A' : '#FFFFFF' }]} onPress={closeInviteModal} disabled={inviteSending}><Text style={[styles.modalSecBtnText, { color: modalText }]}>{tr('Cancelar')}</Text></Pressable>
              <Pressable style={[styles.modalPriBtn, { backgroundColor: theme.primary }]} onPress={handleSendInvites} disabled={inviteSending}>
                {inviteSending ? <ActivityIndicator size="small" color="#2D3436" /> : <><Icon name="send" size={15} color="#2D3436" /><Text style={[styles.modalPriBtnText, { color: '#2D3436' }]}>{tr('Enviar')}{selectedInviteUsers.length > 0 ? ` (${selectedInviteUsers.length})` : ''}</Text></>}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* ── MODAL: Editar comunidade ─────────────────────────────────────── */}
      <Modal visible={editCommunityVisible} animationType="slide" transparent onRequestClose={closeEditCommunityModal}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
          <View style={styles.modalOverlay}>
            <View style={[styles.modalCard, { backgroundColor: modalBg }]}>
              <View style={styles.modalHead}>
                <Text style={[styles.modalTitle, { color: modalText }]}>{tr('Editar comunidade')}</Text>
                <Pressable onPress={closeEditCommunityModal} hitSlop={10} style={[styles.modalCloseBtn, { backgroundColor: modalCloseBg }]}><Icon name="close" size={22} color={modalText} /></Pressable>
              </View>
              <ScrollView style={styles.modalList} contentContainerStyle={{ paddingBottom: 12 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
                {[
                  { field: 'name', label: tr('Nome'), placeholder: 'Nome da comunidade' },
                  { field: 'category', label: 'Categoria', placeholder: 'Categoria' },
                  { field: 'coverImage', label: 'Capa (URL)', placeholder: 'https://...', autoCapitalize: 'none' },
                  { field: 'avatar', label: 'Avatar (URL)', placeholder: 'https://...', autoCapitalize: 'none' },
                  { field: 'tagsText', label: 'Tags', placeholder: 'fantasia, romance, ...' },
                ].map(({ field, label, placeholder, autoCapitalize }) => (
                  <View key={field}>
                    <Text style={[styles.communityFieldLabel, { color: modalText }]}>{tr(label)}</Text>
                    <TextInput style={[styles.communityInput, { color: inputTextColor, borderColor: searchBorder, backgroundColor: searchBg }]} placeholder={tr(placeholder)} placeholderTextColor={modalTextSub} value={communityForm[field]} onChangeText={value => updateCommunityField(field, value)} autoCapitalize={autoCapitalize} keyboardAppearance={isDarkMode ? 'dark' : 'light'} />
                  </View>
                ))}
                <Text style={[styles.communityFieldLabel, { color: modalText }]}>{tr('Descrição')}</Text>
                <TextInput style={[styles.communityTextArea, { color: inputTextColor, borderColor: searchBorder, backgroundColor: searchBg }]} placeholder={tr('Descrição')} placeholderTextColor={modalTextSub} value={communityForm.description} onChangeText={v => updateCommunityField('description', v)} multiline keyboardAppearance={isDarkMode ? 'dark' : 'light'} />
                <Text style={[styles.communityFieldLabel, { color: modalText }]}>{tr('Tipo')}</Text>
                <View style={styles.choiceRow}>
                  {[{ value: 'open', label: tr('Aberta') }, { value: 'closed', label: tr('Fechada') }, { value: 'private', label: tr('Privada') }].map(option => {
                    const active = communityForm.type === option.value;
                    return (
                      <Pressable key={option.value} style={[styles.choiceChip, { backgroundColor: active ? `${theme.primary}25` : searchBg, borderColor: active ? theme.primary : searchBorder }]} onPress={() => updateCommunityField('type', option.value)}>
                        <Text style={[styles.choiceChipText, { color: active ? theme.primary : modalText }]}>{option.label}</Text>
                      </Pressable>
                    );
                  })}
                </View>
                <Text style={[styles.communityFieldLabel, { color: modalText }]}>{tr('Visibilidade')}</Text>
                <View style={styles.choiceRow}>
                  {[{ value: 'public', label: tr('Pública') }, { value: 'hidden', label: tr('Oculta') }].map(option => {
                    const active = communityForm.visibility === option.value;
                    return (
                      <Pressable key={option.value} style={[styles.choiceChip, { backgroundColor: active ? `${theme.primary}25` : searchBg, borderColor: active ? theme.primary : searchBorder }]} onPress={() => updateCommunityField('visibility', option.value)}>
                        <Text style={[styles.choiceChipText, { color: active ? theme.primary : modalText }]}>{option.label}</Text>
                      </Pressable>
                    );
                  })}
                </View>
                <Text style={[styles.communityFieldLabel, { color: modalText }]}>{tr('Regras')}</Text>
                <TextInput style={[styles.communityTextArea, { color: inputTextColor, borderColor: searchBorder, backgroundColor: searchBg, minHeight: 120 }]} placeholder={tr('Uma regra por linha')} placeholderTextColor={modalTextSub} value={communityForm.rulesText} onChangeText={v => updateCommunityField('rulesText', v)} multiline keyboardAppearance={isDarkMode ? 'dark' : 'light'} />
              </ScrollView>
              <View style={styles.modalActions}>
                <Pressable style={[styles.modalSecBtn, { borderColor: isDarkMode ? '#3A3A3A' : '#E0E0E0', backgroundColor: isDarkMode ? '#2A2A2A' : '#FFFFFF' }]} onPress={closeEditCommunityModal} disabled={communitySaving}><Text style={[styles.modalSecBtnText, { color: modalText }]}>{tr('Cancelar')}</Text></Pressable>
                <Pressable style={[styles.modalPriBtn, { backgroundColor: theme.primary }]} onPress={handleSaveCommunity} disabled={communitySaving}>
                  {communitySaving ? <ActivityIndicator size="small" color="#2D3436" /> : <><Icon name="save" size={15} color="#2D3436" /><Text style={[styles.modalPriBtnText, { color: '#2D3436' }]}>{tr('Salvar')}</Text></>}
                </Pressable>
              </View>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView >
  );
};

// ─── Estilos ──────────────────────────────────────────────────────────────────
const createStyles = (theme, isDarkMode) =>
  StyleSheet.create({
    safeArea: { flex: 1 },
    container: { flex: 1 },
    contentContainer: { paddingBottom: 100 },
    centerState: { flex: 1, alignItems: 'center', justifyContent: 'center' },

    // Header
    header: { paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1 },
    headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    headerTitle: { flex: 1, textAlign: 'center', fontSize: 20, fontWeight: '800', marginHorizontal: 12 },
    iconBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },

    // Capa
    coverImage: { width: '100%', height: 190 },
    coverFallback: { width: '100%', height: 190, alignItems: 'center', justifyContent: 'center' },

    // Info card
    infoCard: { padding: 16, marginBottom: 0 },
    communityName: { fontSize: 22, fontWeight: '800', marginBottom: 4 },
    communityDesc: { fontSize: 13, lineHeight: 19, marginBottom: 10 },
    metaChipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 14 },
    metaChip: { borderRadius: 20, borderWidth: 0.5, paddingHorizontal: 10, paddingVertical: 4 },
    metaChipText: { fontSize: 11, fontWeight: '700' },

    // Stats
    statsRow: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth, marginBottom: 14 },
    statItem: { flex: 1, paddingVertical: 12, alignItems: 'center', gap: 2 },
    statNum: { fontSize: 18, fontWeight: '800' },
    statLabel: { fontSize: 10, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5 },

    // Ações
    actionRow: { flexDirection: 'row', gap: 8 },
    btnPrimary: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, borderRadius: 12, paddingVertical: 13 },
    btnPrimaryText: { fontSize: 14, fontWeight: '800' },
    btnGhost: { width: 44, height: 44, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },

    // Tabs
    tabBar: { flexDirection: 'row', borderBottomWidth: 1, backgroundColor: 'transparent' },
    tabItem: { flex: 1, alignItems: 'center', paddingVertical: 12, position: 'relative' },
    tabLabel: { fontSize: 12, fontWeight: '700' },
    tabLabelActive: { fontWeight: '800' },
    tabIndicator: { position: 'absolute', bottom: 0, left: '15%', right: '15%', height: 2, borderRadius: 2 },
    tabContent: { padding: 12, paddingBottom: 20 },

    // Membros inline
    memberRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
    memberAvatar: { width: 42, height: 42, borderRadius: 21 },
    memberAvatarFallback: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
    memberAvatarText: { fontSize: 14, fontWeight: '800' },
    memberName: { fontSize: 14, fontWeight: '700' },
    memberUsername: { fontSize: 12, marginTop: 1 },
    memberRoleBadge: { borderRadius: 999, borderWidth: 1, paddingHorizontal: 8, paddingVertical: 3 },
    memberRoleText: { fontSize: 11, fontWeight: '700' },

    // Tab card genérico
    tabCard: { borderRadius: 16, borderWidth: 1, overflow: 'hidden', marginBottom: 12 },
    tabMenuRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16 },
    tabMenuRowTitle: { fontSize: 14, fontWeight: '700' },
    tabMenuRowSub: { fontSize: 12, marginTop: 2 },
    tabEmpty: { alignItems: 'center', justifyContent: 'center', padding: 32, gap: 10 },
    tabEmptyText: { fontSize: 13, textAlign: 'center' },

    // Regras
    ruleItem: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 14 },
    ruleNumber: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
    ruleNumberText: { fontSize: 12, fontWeight: '800' },
    ruleText: { flex: 1, fontSize: 14, lineHeight: 20 },

    // Sobre
    aboutRow: { flexDirection: 'row', alignItems: 'flex-start', padding: 14 },
    aboutLabel: { fontSize: 11, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 3 },
    aboutValue: { fontSize: 14, lineHeight: 20 },

    // Posts
    emptyCard: { borderWidth: 1, borderRadius: 16, padding: 24, alignItems: 'center', marginBottom: 10 },
    emptyTitle: { marginTop: 10, fontSize: 16, fontWeight: '800' },
    emptyText: { marginTop: 6, textAlign: 'center', lineHeight: 20, fontSize: 13 },

    postCard: { borderWidth: 1, borderRadius: 16, padding: 14, marginBottom: 10 },
    postHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 2 },
    postAuthorWrap: { flexDirection: 'row', alignItems: 'center', flex: 1, gap: 10 },
    postAvatar: { width: 38, height: 38, borderRadius: 19, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
    postAvatarImage: { width: 38, height: 38, borderRadius: 19 },
    postAuthor: { fontWeight: '800', fontSize: 13 },
    postDate: { marginTop: 2, fontSize: 11 },
    postTypeBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 999, borderWidth: 1, paddingHorizontal: 7, paddingVertical: 3 },
    postTypeText: { fontSize: 10, fontWeight: '700' },
    postContent: { marginTop: 10, lineHeight: 21, fontSize: 14 },
    postMgmtBtn: { padding: 4, borderRadius: 8 },
    postActions: { flexDirection: 'row', alignItems: 'center', gap: 20, marginTop: 12, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: isDarkMode ? 'rgba(255,255,255,0.08)' : '#EBEBEB' },
    postActionBtn: { flexDirection: 'row', alignItems: 'center', gap: 5 },
    postActionCount: { fontSize: 13, fontWeight: '700' },

    // Bloco de tipo
    postTypeBlock: { marginTop: 10, borderRadius: 12, borderWidth: 1, padding: 12 },
    postTypeLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 8 },
    postTypeLabel: { fontSize: 11, fontWeight: '800', flex: 1 },

    // Livro
    bookBlockRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
    bookBlockCover: { width: 50, height: 72, borderRadius: 7 },
    bookBlockCoverFallback: { width: 50, height: 72, borderRadius: 7, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
    bookBlockTitle: { fontSize: 14, fontWeight: '800', marginBottom: 4, lineHeight: 19 },
    bookBlockAuthor: { fontSize: 12, marginBottom: 4 },
    bookBlockShelf: { fontSize: 11, fontWeight: '700' },
    bookBlockComment: { marginTop: 10, paddingTop: 10, borderTopWidth: 1, fontSize: 13, lineHeight: 19 },

    // Enquete
    pollDurationBadge: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 7, paddingVertical: 2 },
    pollDurationText: { fontSize: 10, fontWeight: '700' },
    pollQuestion: { fontSize: 14, fontWeight: '700', lineHeight: 21, marginBottom: 10 },
    pollOptionsWrap: { gap: 7 },
    pollOption: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 9 },
    pollVoteArea: { flexDirection: 'row', alignItems: 'center', gap: 9 },
    pollOptionBullet: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
    pollOptionBulletText: { color: '#2D3436', fontWeight: '800', fontSize: 11 },
    pollOptionText: { flex: 1, fontSize: 13, lineHeight: 19 },
    pollOptionMeta: { marginTop: 5, fontSize: 11, fontWeight: '700' },
    pollProgressBarBg: { marginTop: 7, height: 5, borderRadius: 999, overflow: 'hidden', backgroundColor: isDarkMode ? 'rgba(255,255,255,0.08)' : '#EFEFEF' },
    pollProgressBarFill: { height: 5, borderRadius: 999 },
    pollFooterRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8, gap: 8 },
    pollFooterText: { fontSize: 11, fontWeight: '700' },
    pollEndsText: { marginTop: 5, fontSize: 11 },
    pollVotersButton: { marginTop: 7, alignSelf: 'flex-start', marginLeft: 33 },
    pollOptionVotesLink: { fontSize: 11, fontWeight: '700' },

    // Progresso
    progressBookRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
    progressBookCover: { width: 36, height: 52, borderRadius: 5 },
    progressBookCoverFallback: { width: 36, height: 52, borderRadius: 5, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
    progressBookTitle: { fontSize: 13, fontWeight: '700', marginBottom: 2 },
    progressBookAuthor: { fontSize: 11 },
    progressBarSection: { gap: 5 },
    progressBarTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    progressPageLabel: { fontSize: 13 },
    progressPercentLabel: { fontSize: 13, fontWeight: '800' },
    progressBarBg: { height: 7, borderRadius: 999, overflow: 'hidden' },
    progressBarFill: { height: 7, borderRadius: 999 },
    progressNote: { marginTop: 10, paddingTop: 10, borderTopWidth: 1, fontSize: 13, lineHeight: 19 },

    // FAB
    fab: { position: 'absolute', right: 20, bottom: 20, width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center', elevation: 6, shadowColor: '#000', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.2, shadowRadius: 6 },

    // Overflow menu
    overflowOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'flex-start', alignItems: 'flex-end', paddingTop: 58, paddingRight: 12, },
    overflowMenu: { minWidth: 240, borderRadius: 20, paddingVertical: 8, shadowColor: '#000', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.18, shadowRadius: 16, elevation: 12, },
    overflowItem: { minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12, },
    overflowIconWrap: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', },
    overflowItemText: { fontSize: 15, fontWeight: '700', flex: 1, },
    overflowDivider: { height: 1, marginVertical: 4, marginHorizontal: 14, },

    // Comentários
    commentsModal: { borderTopLeftRadius: 28, borderTopRightRadius: 28, height: '92%', minHeight: '92%' },
    commentsHandle: { alignSelf: 'center', width: 52, height: 5, borderRadius: 999, backgroundColor: isDarkMode ? '#555' : '#D8D8D8', marginTop: 10, marginBottom: 8 },
    commentsModalHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 8, paddingBottom: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: isDarkMode ? 'rgba(255,255,255,0.1)' : '#EBEBEB' },
    commentsModalTitle: { fontSize: 20, fontWeight: '800' },
    commentsModalSubtitle: { fontSize: 12, marginTop: 2 },
    commentsListContent: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 20 },
    commentsEmpty: { alignItems: 'center', justifyContent: 'center', gap: 10, paddingVertical: 40 },
    commentsEmptyText: { fontSize: 14, textAlign: 'center', lineHeight: 20 },
    commentItem: { borderWidth: 1, borderRadius: 14, padding: 11, marginBottom: 9 },
    commentReply: { marginTop: 5, borderLeftWidth: 2, paddingLeft: 10 },
    commentHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
    commentAvatar: { width: 30, height: 30, borderRadius: 15 },
    commentAvatarFallback: { alignItems: 'center', justifyContent: 'center' },
    commentAvatarText: { fontSize: 10, fontWeight: '800' },
    commentMeta: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 3, flexWrap: 'wrap' },
    commentAuthor: { fontSize: 12, fontWeight: '700' },
    commentTime: { fontSize: 11 },
    commentContent: { fontSize: 13, lineHeight: 18 },
    commentActionsRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 5 },
    commentReplyBtn: { marginTop: 2 },
    commentReplyBtnText: { fontSize: 11, fontWeight: '700' },
    commentActionIcons: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    commentActionIconBtn: { padding: 4 },
    replyBanner: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 8, borderTopWidth: 1 },
    replyBannerText: { flex: 1, fontSize: 12, fontWeight: '600' },
    commentInputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: 1 },
    commentInput: { flex: 1, fontSize: 14, lineHeight: 20, minHeight: 46, maxHeight: 110, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1, borderColor: isDarkMode ? '#3A3A3A' : '#E0E0E0' },
    commentSendBtn: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },

    // Share
    shareCaptureRoot: { position: 'absolute', left: -9999, top: 0, opacity: 0.01 },
    shareCaptureShot: { width: 360 },
    shareInviteCard: { width: 360, backgroundColor: '#FFFFFF', borderRadius: 24, padding: 22, borderWidth: 1, borderColor: '#E0E0E0' },
    shareInviteHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 18 },
    shareInviteLogo: { width: 68, height: 68, borderRadius: 18, marginRight: 14, backgroundColor: '#FFFFFF' },
    shareInviteHeaderText: { flex: 1 },
    shareInviteAppName: { fontSize: 24, fontWeight: '800', color: '#2D3436', marginBottom: 4 },
    shareInviteAppTag: { fontSize: 13, lineHeight: 18, color: '#636E72' },
    shareInviteBadge: { alignSelf: 'flex-start', backgroundColor: '#F3D00F', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, marginBottom: 16 },
    shareInviteBadgeText: { fontSize: 12, fontWeight: '800', color: '#2D3436' },
    shareInviteTitle: { fontSize: 26, lineHeight: 32, fontWeight: '800', color: '#2D3436', marginBottom: 12 },
    shareInviteDescription: { fontSize: 15, lineHeight: 22, color: '#636E72', marginBottom: 18 },
    shareInviteLinkBox: { backgroundColor: '#F8F9FA', borderWidth: 1, borderColor: '#E0E0E0', borderRadius: 16, padding: 14, marginBottom: 18 },
    shareInviteLinkLabel: { fontSize: 12, fontWeight: '700', color: '#636E72', marginBottom: 6 },
    shareInviteLink: { fontSize: 13, lineHeight: 18, fontWeight: '700', color: '#4E8CFF' },
    shareInviteFooter: { paddingTop: 10, borderTopWidth: 1, borderTopColor: '#E0E0E0' },
    shareInviteFooterText: { fontSize: 13, fontWeight: '700', color: '#2D3436' },

    // Modais
    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' },
    modalCard: { borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 28, minHeight: '70%', maxHeight: '88%' },
    modalHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
    modalTitle: { fontSize: 20, fontWeight: '800' },
    modalSubtitle: { fontSize: 13, marginBottom: 14, lineHeight: 20 },
    modalCloseBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
    modalSearchBox: { minHeight: 46, borderRadius: 12, borderWidth: 1, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
    modalSearchInput: { flex: 1, fontSize: 14, paddingVertical: 10 },
    chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 },
    chipAvatar: { width: 22, height: 22, borderRadius: 11, marginRight: 4 },
    chipAvatarFallback: { width: 22, height: 22, borderRadius: 11, marginRight: 4, backgroundColor: `${theme.primary || '#F3D00F'}40`, alignItems: 'center', justifyContent: 'center' },
    chipAvatarText: { fontSize: 9, fontWeight: '800', color: theme.primary || '#2D3436' },
    chip: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: `${theme.primary || '#F3D00F'}18`, borderWidth: 1, borderColor: `${theme.primary || '#F3D00F'}44`, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 4, maxWidth: 160 },
    chipText: { fontSize: 12, fontWeight: '700', flex: 1 },
    modalList: { flex: 1, marginBottom: 12 },
    modalStateWrap: { minHeight: 100, alignItems: 'center', justifyContent: 'center', gap: 8 },
    modalStateText: { fontSize: 14, textAlign: 'center' },
    userRow: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, marginBottom: 8 },
    userAvatar: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginRight: 12, overflow: 'hidden' },
    userAvatarImg: { width: 40, height: 40, borderRadius: 20, marginRight: 12 },
    userAvatarText: { fontSize: 14, fontWeight: '800' },
    userName: { fontSize: 14, fontWeight: '700' },
    userUsername: { marginTop: 1, fontSize: 12 },
    checkWrap: { width: 24, height: 24, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
    modalActions: { flexDirection: 'row', gap: 10 },
    modalSecBtn: { flex: 1, minHeight: 48, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
    modalSecBtnText: { fontSize: 14, fontWeight: '700' },
    modalPriBtn: { flex: 2, minHeight: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8 },
    modalPriBtnText: { fontSize: 14, fontWeight: '800' },

    communityFieldLabel: { fontSize: 13, fontWeight: '700', marginBottom: 6, marginTop: 6 },
    communityInput: { minHeight: 46, borderRadius: 12, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, marginBottom: 10 },
    communityTextArea: { minHeight: 96, borderRadius: 12, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 12, fontSize: 14, marginBottom: 10, textAlignVertical: 'top' },
    choiceRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
    choiceChip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },
    choiceChipText: { fontSize: 13, fontWeight: '700' },
  });

export default CommunityDetail;