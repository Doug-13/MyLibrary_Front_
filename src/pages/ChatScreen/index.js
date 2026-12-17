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
  // ── NOVO ──
  Modal,
  Animated,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Ionicons from 'react-native-vector-icons/Ionicons';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { AuthContext } from '../../../context/AuthContext.js';
import { ThemeContext } from '../../../context/ThemeContext.js';
import { API_BASE_URL } from '../../config/api.js';

import FollowButton from '../../components/FolowButton.js';
import { BannerAdSize } from 'react-native-google-mobile-ads';
import AdBanner from '../../ads/AdBanner';
import { t as tr, getLocale } from '../../i18n';

import { ScreenHeader } from '../../components/ui';
import { LightTheme as PAL_LIGHT, DarkTheme as PAL_DARK } from '../Theme';
import NativeAdCard from '../../ads/NativeAdCard';
const pal = (d) => (d ? PAL_DARK : PAL_LIGHT);
// ---------- Utils ----------
const normalize = (s = '') =>
  s.toString().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const toHttps = (u) => (u ? String(u).trim().replace('http://', 'https://') : u);

const timeAgo = (dateStr) => {
  const d = new Date(dateStr);
  const diff = Math.max(0, Date.now() - d.getTime());
  const m = Math.floor(diff / 60000);
  if (m < 1) return tr('agora');
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} h`;
  const dys = Math.floor(h / 24);
  return `${dys} d`;
};

// ── NOVO: data completa para exibir no modal ──
const formatFullDate = (dateStr) => {
  if (!dateStr) return '';
  try {
    return new Date(dateStr).toLocaleString(getLocale(), {
      day: '2-digit', month: 'long', year: 'numeric',
      hour: '2-digit', minute: '2-digit',
    });
  } catch { return ''; }
};

const coerceStatus = (n) => {
  if (n?.status === 'read' || n?.status === 'unread') return n.status;
  return n?.read_at ? 'read' : 'unread';
};

// ── Classificadores de tipo ───────────────────────────────────────────────────
const isChallengeType = (t) =>
  t === 'challengeInvite' || t === 'challengeInviteAccepted' ||
  t === 'challengeInviteDeclined' || t === 'challengePost';

const isCommunityType = (t) =>
  t === 'communityJoined' || t === 'communityJoinRequest' ||
  t === 'communityJoinApproved' || t === 'communityJoinRejected' ||
  t === 'communityPost' || t === 'communityInvite' ||
  t === 'communityModerator' || t === 'communityModeratorRemoved' ||
  t === 'communityMemberRemoved';

// ── Paleta de categorias (igual ao documento 5) ───────────────────────────────
const CATEGORY_PALETTE = {
  challenge: {
    cardBg:     (dark) => dark ? 'rgba(217,119,6,0.12)'  : '#FFFBEB',
    cardBorder: (dark) => dark ? 'rgba(217,119,6,0.40)'  : '#FDE68A',
    chipBg:     (dark) => dark ? 'rgba(217,119,6,0.18)'  : '#FEF3C7',
    chipBorder: (dark) => dark ? 'rgba(217,119,6,0.50)'  : '#FCD34D',
    chipText:   (dark) => dark ? '#FBBF24'                : '#92400E',
    iconColor:  (dark) => dark ? '#FBBF24'                : '#D97706',
    dotColor:   '#F59E0B',
    label:      'Desafio',
  },
  community: {
    cardBg:     (dark) => dark ? 'rgba(139,92,246,0.12)' : '#F5F3FF',
    cardBorder: (dark) => dark ? 'rgba(139,92,246,0.40)' : '#DDD6FE',
    chipBg:     (dark) => dark ? 'rgba(139,92,246,0.18)' : '#EDE9FE',
    chipBorder: (dark) => dark ? 'rgba(139,92,246,0.50)' : '#C4B5FD',
    chipText:   (dark) => dark ? '#A78BFA'                : '#5B21B6',
    iconColor:  (dark) => dark ? '#A78BFA'                : '#7C3AED',
    dotColor:   '#8B5CF6',
    label:      'Comunidade',
  },
  social: {
    cardBg:     (dark) => dark ? 'rgba(59,130,246,0.12)' : '#EFF6FF',
    cardBorder: (dark) => dark ? 'rgba(59,130,246,0.40)' : '#BFDBFE',
    chipBg:     (dark) => dark ? 'rgba(59,130,246,0.18)' : '#DBEAFE',
    chipBorder: (dark) => dark ? 'rgba(59,130,246,0.50)' : '#93C5FD',
    chipText:   (dark) => dark ? '#60A5FA'                : '#1D4ED8',
    iconColor:  (dark) => dark ? '#60A5FA'                : '#2563EB',
    dotColor:   '#3B82F6',
    label:      'Seguidor',
  },
  book: {
    cardBg:     (dark) => dark ? 'rgba(16,185,129,0.12)' : '#ECFDF5',
    cardBorder: (dark) => dark ? 'rgba(16,185,129,0.40)' : '#A7F3D0',
    chipBg:     (dark) => dark ? 'rgba(16,185,129,0.18)' : '#D1FAE5',
    chipBorder: (dark) => dark ? 'rgba(16,185,129,0.50)' : '#6EE7B7',
    chipText:   (dark) => dark ? '#34D399'                : '#065F46',
    iconColor:  (dark) => dark ? '#34D399'                : '#059669',
    dotColor:   '#10B981',
    label:      'Livro',
  },
  loan: {
    cardBg:     (dark) => dark ? 'rgba(239,68,68,0.12)'  : '#FFF1F2',
    cardBorder: (dark) => dark ? 'rgba(239,68,68,0.40)'  : '#FECDD3',
    chipBg:     (dark) => dark ? 'rgba(239,68,68,0.18)'  : '#FFE4E6',
    chipBorder: (dark) => dark ? 'rgba(239,68,68,0.50)'  : '#FCA5A5',
    chipText:   (dark) => dark ? '#F87171'                : '#991B1B',
    iconColor:  (dark) => dark ? '#F87171'                : '#DC2626',
    dotColor:   '#EF4444',
    label:      'Empréstimo',
  },
};

const getCategory = (messageType) => {
  if (isChallengeType(messageType))  return 'challenge';
  if (isCommunityType(messageType))  return 'community';
  if (messageType === 'newFollower') return 'social';
  if (messageType === 'bookAdded')   return 'book';
  if (messageType === 'loanRequest') return 'loan';
  return null;
};

// ---------- Read cache ----------
const readKeyForUser = (userId) => `mylibrary/readNotifications/${userId}`;

async function loadReadSet(userId) {
  try {
    const raw = await AsyncStorage.getItem(readKeyForUser(userId));
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return new Set(Array.isArray(arr) ? arr : []);
  } catch { return new Set(); }
}

async function saveReadSet(userId, set) {
  try { await AsyncStorage.setItem(readKeyForUser(userId), JSON.stringify([...set])); } catch {}
}

// ─────────────────────────────────────────────────────────────────────────────
// NOVO: Modal de detalhe da notificação (bottom sheet animado)
// ─────────────────────────────────────────────────────────────────────────────
const NotificationDetailModal = memo(function NotificationDetailModal({
  item, visible, onClose, onNavigate,
  followStatus, onFollowChange,
  theme, isDark,
}) {
  const slideAnim = useRef(new Animated.Value(500)).current;

  useEffect(() => {
    if (visible) {
      Animated.spring(slideAnim, {
        toValue: 0,
        useNativeDriver: true,
        tension: 82,
        friction: 13,
      }).start();
    } else {
      Animated.timing(slideAnim, {
        toValue: 500,
        duration: 220,
        useNativeDriver: true,
      }).start();
    }
  }, [visible]);

  if (!item) return null;

  const category    = getCategory(item.messageType);
  const palette     = category ? CATEGORY_PALETTE[category] : null;
  const accentColor = palette?.dotColor ?? theme.primary;
  const iconColor   = palette?.iconColor(isDark) ?? theme.primary;
  const chipBg      = palette?.chipBg(isDark)    ?? (isDark ? 'rgba(255,255,255,0.08)' : '#F1F5F9');
  const chipBorder  = palette?.chipBorder(isDark) ?? theme.border;
  const chipText    = palette?.chipText(isDark)   ?? theme.text;
  const modalBg     = pal(isDark).card;
  const handleColor = isDark ? '#3A3A3A' : '#D1D5DB';
  const msgBoxBg    = isDark ? '#252528' : '#F8F9FA';
  const msgBoxBorder = pal(isDark).border;
  const infoBorder  = isDark ? '#2A2A2A' : '#F0F0F0';

  const isBook      = item.messageType === 'bookAdded';
  const isFollower  = item.messageType === 'newFollower';
  const isLoan      = item.messageType === 'loanRequest';
  const isChallenge = isChallengeType(item.messageType);
  const isCommunity = isCommunityType(item.messageType);
  const isChalPost  = item.messageType === 'challengePost';

  const avatarUri = item.foto_perfil ? toHttps(item.foto_perfil) : null;
  const bookUri   = item.imageBook   ? toHttps(item.imageBook)   : null;

  const getChipLabel = () => {
    if (isBook)     return tr('Livro');
    if (isLoan)     return tr('Empréstimo');
    if (isChalPost) return tr('Publicação');
    if (isChallenge) return tr('Desafio');
    if (isFollower) return tr('Seguidor');
    if (item.messageType === 'communityJoined')           return tr('Entrou na comunidade');
    if (item.messageType === 'communityJoinRequest')      return tr('Solicitação de entrada');
    if (item.messageType === 'communityJoinApproved')     return tr('Entrada aprovada');
    if (item.messageType === 'communityJoinRejected')     return tr('Entrada recusada');
    if (item.messageType === 'communityPost')             return tr('Novo post na comunidade');
    if (item.messageType === 'communityInvite')           return tr('Convite para comunidade');
    if (item.messageType === 'communityModerator')        return tr('Promovido a moderador');
    if (item.messageType === 'communityModeratorRemoved') return tr('Moderação removida');
    if (item.messageType === 'communityMemberRemoved')    return tr('Removido da comunidade');
    return tr('Notificação');
  };

  const renderChipIcon = () => {
    if (isBook)      return <Ionicons name="book"              size={14} color={iconColor} />;
    if (isLoan)      return <MaterialIcons name="swap-horiz"   size={16} color={iconColor} />;
    if (isChalPost)  return <MaterialIcons name="rate-review"  size={16} color={iconColor} />;
    if (isChallenge) return <MaterialIcons name="emoji-events" size={16} color={iconColor} />;
    if (isCommunity) return <MaterialIcons name="groups"       size={16} color={iconColor} />;
    return <Ionicons name="person-add" size={14} color={iconColor} />;
  };

  const getFullMessage = () => {
    if (item.messageType === 'newFollower') return tr('{{name}} começou a te seguir!', { name: item.nome_completo });
    if (item.messageType === 'loanRequest') return tr('{{name}} solicitou emprestado "{{book}}".', { name: item.nome_completo, book: item.titleBook ?? tr('seu livro') });
    if (isChalPost)  return item.message || tr('{{name}} publicou no desafio', { name: item.nome_completo });
    if (isChallenge) return item.message || tr('{{name}} te convidou para um desafio', { name: item.nome_completo });
    if (isBook)      return tr('{{name}} adicionou um novo livro', { name: item.nome_completo });
    if (isCommunity) return item.message || tr('Notificação da comunidade');
    return item.message || tr('{{name}} enviou uma notificação', { name: item.nome_completo });
  };

  const getNavigateLabel = () => {
    if (isFollower)  return tr('Ver perfil');
    if (isLoan)      return tr('Ver empréstimo');
    if (isChallenge) return tr('Ver desafio');
    if (item.messageType === 'communityJoinRequest') return tr('Ver solicitações');
    if (isCommunity) return tr('Ver comunidade');
    if (isBook)      return tr('Ver perfil');
    return tr('Abrir');
  };

  const getNavigateIcon = () => {
    if (isFollower)  return 'person';
    if (isLoan)      return 'swap-horiz';
    if (isChallenge) return 'emoji-events';
    if (isCommunity) return 'groups';
    return 'open-in-new';
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      {/* Overlay escuro — toca fora para fechar */}
      <Pressable
        style={mdStyles.overlay}
        onPress={onClose}
      >
        {/* Bottom sheet animado */}
        <Animated.View
          style={[
            mdStyles.sheet,
            { backgroundColor: modalBg, transform: [{ translateY: slideAnim }] },
          ]}
          onStartShouldSetResponder={() => true}
        >
          {/* Barra colorida no topo do sheet */}
          {palette && (
            <View style={[mdStyles.topBar, { backgroundColor: palette.dotColor }]} />
          )}

          {/* Handle */}
          <View style={[mdStyles.handle, { backgroundColor: handleColor }]} />

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 6 }}
          >
            {/* ── Cabeçalho: avatar + nome + data ── */}
            <View style={mdStyles.header}>
              <View style={mdStyles.avatarWrap}>
                <Image
                  source={avatarUri ? { uri: avatarUri } : require('../../../assets/perfilLendo.png')}
                  style={[mdStyles.avatar, { borderColor: accentColor }]}
                />
                {/* Anel de cor da categoria */}
                <View style={[mdStyles.avatarRing, { borderColor: accentColor }]} />
              </View>

              <View style={{ flex: 1 }}>
                <Text style={[mdStyles.senderName, { color: theme.text }]} numberOfLines={1}>
                  {item.nome_completo || tr('Usuário')}
                </Text>
                <Text style={[mdStyles.date, { color: theme.textSecondary }]}>
                  {formatFullDate(item.created_at)}
                </Text>
              </View>

              <Pressable
                style={[mdStyles.closeBtn, { backgroundColor: pal(isDark).surfaceAlt }]}
                onPress={onClose}
                hitSlop={8}
              >
                <MaterialIcons name="close" size={18} color={theme.textSecondary} />
              </Pressable>
            </View>

            {/* ── Chip de tipo ── */}
            <View style={mdStyles.chipRow}>
              <View style={[mdStyles.chip, { backgroundColor: chipBg, borderColor: chipBorder }]}>
                {renderChipIcon()}
                <Text style={[mdStyles.chipText, { color: chipText }]}>{getChipLabel()}</Text>
              </View>
            </View>

            {/* ── Mensagem completa ── */}
            <View style={[mdStyles.msgBox, { backgroundColor: msgBoxBg, borderColor: msgBoxBorder }]}>
              {palette && (
                <View style={[mdStyles.msgAccent, { backgroundColor: accentColor }]} />
              )}
              <Text style={[mdStyles.msgText, { color: theme.text }]}>
                {getFullMessage()}
              </Text>
            </View>

            {/* ── Info extra: livro ── */}
            {item.titleBook && (
              <View style={[mdStyles.infoRow, { borderTopColor: infoBorder }]}>
                <Ionicons name="book-outline" size={16} color={accentColor} />
                <View style={{ flex: 1 }}>
                  <Text style={[mdStyles.infoLabel, { color: theme.textSecondary }]}>{tr('Livro')}</Text>
                  <Text style={[mdStyles.infoValue, { color: theme.text }]} numberOfLines={2}>
                    {item.titleBook}
                  </Text>
                </View>
                {bookUri && (
                  <Image source={{ uri: bookUri }} style={mdStyles.bookThumb} />
                )}
              </View>
            )}

            {/* ── Info extra: desafio ── */}
            {isChallenge && item.titleChallenge && (
              <View style={[mdStyles.infoRow, { borderTopColor: infoBorder }]}>
                <MaterialIcons name="emoji-events" size={16} color={accentColor} />
                <View style={{ flex: 1 }}>
                  <Text style={[mdStyles.infoLabel, { color: theme.textSecondary }]}>{tr('Desafio')}</Text>
                  <Text style={[mdStyles.infoValue, { color: theme.text }]} numberOfLines={2}>
                    {item.titleChallenge}
                  </Text>
                </View>
              </View>
            )}

            {/* ── Follow button para seguidores ── */}
            {isFollower && (
              <View style={[mdStyles.followRow, { borderTopColor: infoBorder }]}>
                <FollowButton
                  targetUserId={item.user_id}
                  value={!!followStatus?.isFollowing}
                  onChange={onFollowChange}
                  size="md"
                />
              </View>
            )}
          </ScrollView>

          {/* ── Botão de ação principal ── */}
          <Pressable
            style={[mdStyles.actionBtn, { backgroundColor: accentColor }]}
            onPress={() => {
              onClose();
              // Aguarda a animação fechar antes de navegar
              setTimeout(onNavigate, 260);
            }}
          >
            <MaterialIcons name={getNavigateIcon()} size={18} color="#FFFFFF" />
            <Text style={mdStyles.actionBtnText}>{getNavigateLabel()}</Text>
            <MaterialIcons name="arrow-forward" size={16} color="rgba(255,255,255,0.75)" />
          </Pressable>
        </Animated.View>
      </Pressable>
    </Modal>
  );
});

// Estilos fixos do modal (não dependem do tema dinamicamente para simplicidade)
const mdStyles = StyleSheet.create({
  overlay: {
    flex:            1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent:  'flex-end',
  },
  sheet: {
    borderTopLeftRadius:  26,
    borderTopRightRadius: 26,
    paddingHorizontal:    20,
    paddingBottom:        32,
    maxHeight:            '80%',
    overflow:             'hidden',
  },
  topBar: {
    position:             'absolute',
    top:                  0,
    left:                 0,
    right:                0,
    height:               4,
    borderTopLeftRadius:  26,
    borderTopRightRadius: 26,
  },
  handle: {
    alignSelf:    'center',
    width:        46,
    height:       5,
    borderRadius: 999,
    marginTop:    14,
    marginBottom: 18,
  },
  header: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           12,
    marginBottom:  16,
  },
  avatarWrap: { position: 'relative' },
  avatar: {
    width:        54,
    height:       54,
    borderRadius: 27,
    borderWidth:  2.5,
  },
  avatarRing: {
    position:     'absolute',
    top:          -5,
    left:         -5,
    right:        -5,
    bottom:       -5,
    borderRadius: 34,
    borderWidth:  1.5,
    opacity:      0.3,
  },
  senderName: { fontSize: 16, fontWeight: '800', marginBottom: 3 },
  date:       { fontSize: 12 },
  closeBtn: {
    width:          34,
    height:         34,
    borderRadius:   17,
    alignItems:     'center',
    justifyContent: 'center',
  },

  chipRow:   { flexDirection: 'row', marginBottom: 14 },
  chip: {
    flexDirection:     'row',
    alignItems:        'center',
    gap:               6,
    paddingHorizontal: 12,
    paddingVertical:   6,
    borderRadius:      999,
    borderWidth:       1,
  },
  chipText: { fontSize: 13, fontWeight: '800' },

  msgBox: {
    borderRadius:  14,
    borderWidth:   1,
    padding:       16,
    marginBottom:  14,
    flexDirection: 'row',
    gap:           12,
    alignItems:    'flex-start',
  },
  msgAccent: {
    width:        3,
    alignSelf:    'stretch',
    borderRadius: 999,
    flexShrink:   0,
  },
  msgText: {
    flex:       1,
    fontSize:   15,
    lineHeight: 23,
    fontWeight: '500',
  },

  infoRow: {
    flexDirection:   'row',
    alignItems:      'center',
    gap:             12,
    paddingVertical: 12,
    borderTopWidth:  StyleSheet.hairlineWidth,
    marginBottom:    4,
  },
  infoLabel: {
    fontSize:      11,
    fontWeight:    '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom:  2,
  },
  infoValue: { fontSize: 14, fontWeight: '700', lineHeight: 20 },
  bookThumb: { width: 44, height: 62, borderRadius: 6 },

  followRow: {
    alignItems:     'center',
    paddingTop:     14,
    borderTopWidth: StyleSheet.hairlineWidth,
  },

  actionBtn: {
    flexDirection:   'row',
    alignItems:      'center',
    justifyContent:  'center',
    gap:             10,
    borderRadius:    16,
    paddingVertical: 16,
    marginTop:       18,
    elevation:       4,
    shadowColor:     '#000',
    shadowOpacity:   0.18,
    shadowRadius:    8,
    shadowOffset:    { width: 0, height: 4 },
  },
  actionBtnText: {
    color:      '#FFFFFF',
    fontSize:   15,
    fontWeight: '800',
    flex:       1,
    textAlign:  'center',
  },
});

// ---------- NotificationItem (igual ao documento 5 — sem alterações) ----------
const NotificationItem = memo(function NotificationItem({
  item, status, isUnread, onPress,
  onFollowChange, onAfterFollowChange,
  onAcceptLoan, onDeclineLoan,
  theme, isDark, styles,
}) {
  const isBook      = item.messageType === 'bookAdded';
  const isFollower  = item.messageType === 'newFollower';
  const isLoan      = item.messageType === 'loanRequest';
  const isChallenge = isChallengeType(item.messageType);
  const isChalPost  = item.messageType === 'challengePost';
  const isCommunity = isCommunityType(item.messageType);

  const category = getCategory(item.messageType);
  const palette  = category ? CATEGORY_PALETTE[category] : null;

  const genericUnreadBg     = isDark ? 'rgba(78,140,255,0.08)' : '#F8FAFF';
  const genericUnreadBorder = isDark ? 'rgba(78,140,255,0.35)' : '#BFDBFE';

  const cardBg     = isUnread
    ? (palette ? palette.cardBg(isDark)     : genericUnreadBg)
    : theme.card;
  const cardBorder = isUnread
    ? (palette ? palette.cardBorder(isDark) : genericUnreadBorder)
    : theme.border;

  const softTile   = isDark ? 'rgba(255,255,255,0.06)' : '#F1F5F9';
  const chipBg     = palette ? palette.chipBg(isDark)     : softTile;
  const chipBorder = palette ? palette.chipBorder(isDark) : theme.border;
  const chipText   = palette ? palette.chipText(isDark)   : theme.text;
  const iconColor  = palette ? palette.iconColor(isDark)  : theme.text;
  const dotColor   = palette ? palette.dotColor           : (theme.secondary ?? '#3B82F6');

  const avatarUri = item.foto_perfil ? toHttps(item.foto_perfil) : null;
  const bookUri   = item.imageBook   ? toHttps(item.imageBook)   : null;

  const getChipLabel = () => {
    if (isBook)      return tr('Livro');
    if (isLoan)      return tr('Empréstimo');
    if (isChalPost)  return tr('Publicação');
    if (isChallenge) return tr('Desafio');
    if (isFollower)  return tr('Seguidor');
    if (item.messageType === 'communityJoined')           return tr('Entrou');
    if (item.messageType === 'communityJoinRequest')      return tr('Solicitação');
    if (item.messageType === 'communityJoinApproved')     return tr('Aprovado');
    if (item.messageType === 'communityJoinRejected')     return tr('Recusado');
    if (item.messageType === 'communityPost')             return tr('Novo post');
    if (item.messageType === 'communityInvite')           return tr('Convite');
    if (item.messageType === 'communityModerator')        return tr('Moderador');
    if (item.messageType === 'communityModeratorRemoved') return tr('Moderação');
    if (item.messageType === 'communityMemberRemoved')    return tr('Removido');
    return tr('Notificação');
  };

  const renderChipIcon = () => {
    if (isBook)      return <Ionicons name="book"            size={12} color={iconColor} />;
    if (isLoan)      return <MaterialIcons name="swap-horiz"   size={14} color={iconColor} />;
    if (isChalPost)  return <MaterialIcons name="rate-review"  size={14} color={iconColor} />;
    if (isChallenge) return <MaterialIcons name="emoji-events" size={14} color={iconColor} />;
    if (isCommunity) return <MaterialIcons name="groups"       size={14} color={iconColor} />;
    return <Ionicons name="person-add" size={12} color={iconColor} />;
  };

  const getMessageText = () => {
    if (item.messageType === 'newFollower') return tr('{{name}} começou a te seguir!', { name: item.nome_completo });
    if (item.messageType === 'loanRequest') return tr('{{name}} solicitou emprestado "{{book}}".', { name: item.nome_completo, book: item.titleBook ?? tr('seu livro') });
    if (isChalPost)  return item.message || tr('{{name}} publicou no desafio', { name: item.nome_completo });
    if (isChallenge) return item.message || tr('{{name}} te convidou para um desafio', { name: item.nome_completo });
    if (isBook)      return tr('{{name}} adicionou um novo livro', { name: item.nome_completo });
    if (isCommunity) return item.message || tr('Notificação da comunidade');
    return item.message || tr('{{name}} enviou uma notificação', { name: item.nome_completo });
  };

  return (
    <Pressable
      style={[styles.card, { backgroundColor: cardBg, borderColor: cardBorder }]}
      onPress={onPress}
    >
      {palette && (
        <View style={[styles.categoryBar, { backgroundColor: palette.dotColor }]} />
      )}

      <View style={styles.avatarWrap}>
        <Image
          source={avatarUri ? { uri: avatarUri } : require('../../../assets/perfilLendo.png')}
          style={[styles.avatar, { backgroundColor: softTile }]}
        />
        {isUnread && (
          <View style={[styles.unreadDot, { backgroundColor: dotColor, borderColor: theme.card }]} />
        )}
      </View>

      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={styles.titleRow}>
          <View style={[styles.typeChip, { backgroundColor: chipBg, borderColor: chipBorder }]}>
            {renderChipIcon()}
            <Text style={[styles.typeChipTxt, { color: chipText }]} numberOfLines={1}>
              {getChipLabel()}
            </Text>
          </View>
          <Text style={[styles.timeTxt, { color: theme.textSecondary }]} numberOfLines={1}>
            {timeAgo(item.created_at)}
          </Text>
        </View>

        <Text style={[styles.titleTxt, { color: theme.text }]} numberOfLines={2}>
          {getMessageText()}
        </Text>

        {item.titleBook && !isChallenge && !isCommunity ? (
          <Text style={[styles.subtitleTxt, { color: theme.textSecondary }]} numberOfLines={1}>
            {tr('Livro:')} {item.titleBook}
          </Text>
        ) : null}

        {isChallenge && item.titleChallenge ? (
          <Text style={[styles.subtitleTxt, { color: theme.textSecondary }]} numberOfLines={1}>
            {tr('Desafio:')} {item.titleChallenge}
          </Text>
        ) : null}

        {isLoan && <View style={styles.buttonsRow} />}
      </View>

      <View style={styles.trailing}>
        {(isBook || isLoan) && bookUri ? (
          <Image source={{ uri: bookUri }} style={[styles.bookThumb, { backgroundColor: softTile }]} />
        ) : null}

        {(isChallenge || isCommunity) ? (
          <View style={styles.challengeIconWrap}>
            <MaterialIcons name="chevron-right" size={22}
              color={palette ? palette.iconColor(isDark) : theme.textSecondary} />
          </View>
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

// ---------- AdItem ----------
const AdItem = memo(function AdItem({ styles }) {
  return (
    <NativeAdCard style={{ marginBottom: 12 }} />
  );
});

// ---------- AdFooter ----------
const AdFooter = memo(function AdFooter({ styles }) {
  return (
    <View style={styles.adFooter}>
      <AdBanner
        size={BannerAdSize.BANNER}
      />
    </View>
  );
});

// ---------- Tela principal ----------
export default function ChatScreen() {
  const { userMongoId } = useContext(AuthContext);
  const { theme, navTheme } = useContext(ThemeContext);
  const isDark = !!navTheme?.dark;
  const navigation = useNavigation();
  const { width } = useWindowDimensions();

  const styles   = useMemo(() => mkStyles(theme, isDark, width), [theme, isDark, width]);
  const onPrimary = theme?.newText ?? '#111827';

  const [notifications, setNotifications] = useState([]);
  const [followStatus, setFollowStatus]   = useState({});
  const [loading, setLoading]             = useState(true);
  const [refreshing, setRefreshing]       = useState(false);

  const [showAdMid, setShowAdMid]         = useState(true);
  const [showAdFooter, setShowAdFooter]   = useState(false);

  const [query, setQuery]                   = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [filter, setFilter]                 = useState('all');

  // ── NOVO: estado do modal ─────────────────────────────────────────────
  const [modalItem, setModalItem]       = useState(null);
  const [modalVisible, setModalVisible] = useState(false);
  const pendingNavigate = useRef(null);

  const fetchedUsersRef = useRef(new Set());
  const cacheRef        = useRef({});
  const pendingRef      = useRef(new Set());
  const mounted         = useRef(true);

  const [readSet, setReadSet] = useState(new Set());
  const markingSetRef = useRef(new Set());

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
      return () => { alive = false; };
    }, [userMongoId])
  );

  // ── Fetch notificações ──────────────────────────────────────────────────
  const fetchNotifications = useCallback(async () => {
    try {
      if (!refreshing) setLoading(true);

      const res  = await fetch(`${API_BASE_URL}/notifications/${userMongoId}/all-friends-notifications`);
      const data = await res.json();

      const dateLimit = new Date();
      dateLimit.setDate(dateLimit.getDate() - 200);

      const normalized = (Array.isArray(data) ? data : []).map((it) => {
        const base = { ...it, status: coerceStatus(it) };
        if (readSet.has(it._id)) {
          base.status  = 'read';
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
      return () => { mounted.current = false; };
    }, [fetchNotifications])
  );

  // ── Follow status ───────────────────────────────────────────────────────
  const getFollowStatus = useCallback(
    async (userId) => {
      if (cacheRef.current[userId]) return cacheRef.current[userId];
      if (pendingRef.current.has(userId)) {
        return new Promise((resolve) => {
          const iv = setInterval(() => {
            if (cacheRef.current[userId]) { clearInterval(iv); resolve(cacheRef.current[userId]); }
          }, 100);
        });
      }
      pendingRef.current.add(userId);
      try {
        const res  = await fetch(`${API_BASE_URL}/connections/${userMongoId}/follow-status/${userId}`);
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
        if (results[i]) { updates[id] = results[i]; cacheRef.current[id] = results[i]; }
      });
      if (Object.keys(updates).length) setFollowStatus((prev) => ({ ...prev, ...updates }));
    })();
  }, [notifications, getFollowStatus]);

  // ── Marcar como lida ────────────────────────────────────────────────────
  const markAsRead = useCallback(
    async (id) => {
      if (!id) return;
      if (markingSetRef.current.has(id)) return;

      const current = notifications.find((n) => n._id === id);
      if (current && coerceStatus(current) === 'read') return;

      setNotifications((prev) =>
        prev.map((n) => n._id === id
          ? { ...n, status: 'read', read_at: n.read_at ?? new Date().toISOString() }
          : n)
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
          setNotifications((prev) => prev.map((n) => n._id === id ? { ...n, status: 'unread' } : n));
          setReadSet((prev) => {
            const next = new Set(prev); next.delete(id);
            saveReadSet(userMongoId, next); return next;
          });
        }
      } catch (e) {
        console.log('Erro marcar como lida:', e?.message ?? e);
        setNotifications((prev) => prev.map((n) => n._id === id ? { ...n, status: 'unread' } : n));
        setReadSet((prev) => {
          const next = new Set(prev); next.delete(id);
          saveReadSet(userMongoId, next); return next;
        });
      } finally {
        markingSetRef.current.delete(id);
      }
    },
    [notifications, userMongoId]
  );

  // ── NOVO: abre o modal com a notificação selecionada ──────────────────
  const openModal = useCallback((item, navigateFn) => {
    Keyboard.dismiss();
    if (coerceStatus(item) === 'unread') markAsRead(item._id);
    pendingNavigate.current = navigateFn;
    setModalItem(item);
    setModalVisible(true);
  }, [markAsRead]);

  const closeModal = useCallback(() => {
    setModalVisible(false);
    setTimeout(() => setModalItem(null), 300);
  }, []);

  const handleModalNavigate = useCallback(() => {
    if (pendingNavigate.current) {
      pendingNavigate.current();
      pendingNavigate.current = null;
    }
  }, []);

  const onFollowChangeFactory = useCallback(
    (targetUserId) => (isFollowing) => {
      setFollowStatus((prev) => {
        const updated = { ...prev, [targetUserId]: { ...(prev[targetUserId] || {}), isFollowing } };
        cacheRef.current[targetUserId] = updated[targetUserId];
        return updated;
      });
    }, []
  );

  const onAfterFollowChange = useCallback(() => {}, []);

  const handleAcceptLoan  = useCallback(async (request) => { try { markAsRead(request._id); } catch {} }, [markAsRead]);
  const handleDeclineLoan = useCallback(async (request) => { try { markAsRead(request._id); } catch {} }, [markAsRead]);

  const onRefresh = useCallback(() => { setRefreshing(true); fetchNotifications(); }, [fetchNotifications]);

  const communityCount = notifications.filter((n) => isCommunityType(n.messageType)).length;
  const challengeCount = notifications.filter((n) => isChallengeType(n.messageType)).length;

  // ── Filtro / Busca ──────────────────────────────────────────────────────
  const filteredListRaw = useMemo(() => {
    let list = notifications;
    if (filter === 'unread')      list = list.filter((n) => coerceStatus(n) === 'unread');
    if (filter === 'followers')   list = list.filter((n) => n.messageType === 'newFollower');
    if (filter === 'books')       list = list.filter((n) => n.messageType === 'bookAdded');
    if (filter === 'loans')       list = list.filter((n) => n.messageType === 'loanRequest');
    if (filter === 'challenges')  list = list.filter((n) => isChallengeType(n.messageType));
    if (filter === 'communities') list = list.filter((n) => isCommunityType(n.messageType));

    const q = normalize(debouncedQuery);
    if (q) {
      list = list.filter((n) => {
        const name      = normalize(n.nome_completo  || '');
        const book      = normalize(n.titleBook      || '');
        const challenge = normalize(n.titleChallenge || '');
        const msg       = normalize(n.message        || '');
        return name.includes(q) || book.includes(q) || challenge.includes(q) || msg.includes(q);
      });
    }
    return list;
  }, [notifications, filter, debouncedQuery]);

  const filteredList = useMemo(() => {
    if (!showAdMid) return filteredListRaw;
    if (!Array.isArray(filteredListRaw) || filteredListRaw.length < 4) return filteredListRaw;
    const ad = { __type: 'ad', _id: 'ad-mid-1' };
    if (filteredListRaw.some((x) => x?.__type === 'ad')) return filteredListRaw;
    const copy = [...filteredListRaw];
    copy.splice(3, 0, ad);
    return copy;
  }, [filteredListRaw, showAdMid]);

  // ── Render item ─────────────────────────────────────────────────────────
  const renderItem = useCallback(
    ({ item }) => {
      if (item?.__type === 'ad') return <AdItem styles={styles} />;

      const status = followStatus[item.user_id];
      const unread = coerceStatus(item) === 'unread';

      // Função de navegação real (chamada APÓS o modal fechar)
      const navigateFn = async () => {
        if (item.messageType === 'newFollower') {
          navigation.navigate('FriendsProfile', { friendId: item.user_id });
          return;
        }
        if (item.messageType === 'challengePost') {
          if (item.challenge_id) navigation.navigate('ChallengeDetail', { challengeId: item.challenge_id });
          return;
        }
        if (isChallengeType(item.messageType)) {
          if (item.messageType === 'challengeInvite') {
            navigation.navigate('ChallengesHome', { initialTab: 'invites' });
          } else if (item.challenge_id) {
            navigation.navigate('ChallengeDetail', { challengeId: item.challenge_id });
          }
          return;
        }
        if (isCommunityType(item.messageType)) {
          const communityId = item.challenge_id;
          if (item.messageType === 'communityJoinRequest') {
            if (communityId) navigation.navigate('CommunityPendingRequests', { communityId });
            return;
          }
          if (communityId) navigation.navigate('CommunityDetail', { communityId });
          return;
        }
        const img1 = item.imageBook   ? toHttps(item.imageBook)   : null;
        const img2 = item.foto_perfil ? toHttps(item.foto_perfil) : null;
        if (img1) { try { await Image.prefetch(img1); } catch {} }
        if (img2) { try { await Image.prefetch(img2); } catch {} }
      };

      // NOVO: onPress abre o modal em vez de navegar diretamente
      const onPress = () => openModal(item, navigateFn);

      return (
        <NotificationItem
          item={item}
          status={status}
          isUnread={unread}
          onPress={onPress}
          onFollowChange={onFollowChangeFactory(item.user_id)}
          onAfterFollowChange={onAfterFollowChange}
          onAcceptLoan={() => handleAcceptLoan(item)}
          onDeclineLoan={() => handleDeclineLoan(item)}
          theme={theme}
          isDark={isDark}
          styles={styles}
        />
      );
    },
    [styles, followStatus, openModal, navigation, onFollowChangeFactory,
     handleAcceptLoan, handleDeclineLoan, theme, isDark, onAfterFollowChange]
  );

  const onViewableItemsChanged = useRef(({ viewableItems }) => {
    for (const vi of viewableItems) {
      const it = vi.item;
      if (it?.__type === 'ad') continue;
      if (it && coerceStatus(it) === 'unread') markAsRead(it._id);
    }
  }).current;

  const viewabilityConfig = useRef({
    itemVisiblePercentThreshold: 60,
    minimumViewTime: 250,
  }).current;

  const hasActiveFilter = filter !== 'all' || debouncedQuery.length > 0;

  const ListEmpty = () => (
    <View style={styles.emptyWrap}>
      <View style={[styles.emptyIconOuter, { backgroundColor: theme.primarySoft }]}>
        <Ionicons
          name={hasActiveFilter ? 'search-outline' : 'chatbubbles-outline'}
          size={34}
          color={theme.primaryText}
        />
      </View>
      <Text style={[styles.emptyTitle, { color: theme.text }]}>
        {hasActiveFilter ? tr('Nenhum resultado') : tr('Tudo em dia')}
      </Text>
      <Text style={[styles.emptyMsg, { color: theme.textSecondary }]}>
        {hasActiveFilter
          ? tr('Nada encontrado com esse filtro. Tente outra busca.')
          : tr('Quando alguém te seguir, pedir um livro ou te convidar para um desafio, aparece aqui.')}
      </Text>
      {hasActiveFilter && (
        <Pressable
          onPress={() => { setFilter('all'); setQuery(''); }}
          style={[styles.emptyBtn, { borderColor: theme.border, backgroundColor: theme.surface }]}
          accessibilityRole="button"
        >
          <Text style={[styles.emptyBtnTxt, { color: theme.text }]}>{tr('Limpar filtros')}</Text>
        </Pressable>
      )}
    </View>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.bg }]} edges={['top', 'bottom']}>
      <StatusBar
        translucent={false}
        backgroundColor={theme.bg}
        barStyle={isDark ? 'light-content' : 'dark-content'}
      />

      {/* Top bar */}
      <ScreenHeader
        title={tr('Mensagens')}
      />

      {/* Busca */}
      <View style={[styles.searchWrap, { backgroundColor: theme.surfaceAlt }]}>
        <Ionicons name="search" size={18} color={theme.label} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={tr('Buscar por nome, livro, desafio ou comunidade…')}
          placeholderTextColor={theme.label}
          style={[styles.searchInput, { color: theme.text }]}
          returnKeyType="search"
        />
        {query.length > 0 && (
          <TouchableOpacity onPress={() => setQuery('')} hitSlop={10}>
            <Ionicons name="close-circle" size={18} color={theme.label} />
          </TouchableOpacity>
        )}
      </View>

      {/* Chips de filtro */}
      <View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filters}
        keyboardShouldPersistTaps="handled"
      >
        <FilterChip label={tr('Todos')}       count={notifications.length}                                                 active={filter==='all'}         accentColor={null}      onPress={() => setFilter('all')}         theme={theme} styles={styles} isDark={isDark} />
        <FilterChip label={tr('Não lidas')}   count={notifications.filter((n)=>coerceStatus(n)==='unread').length}        active={filter==='unread'}      accentColor="#6366F1"   onPress={() => setFilter('unread')}      theme={theme} styles={styles} isDark={isDark} />
        <FilterChip label={tr('Seguidores')}  count={notifications.filter((n)=>n.messageType==='newFollower').length}     active={filter==='followers'}   accentColor={CATEGORY_PALETTE.social.dotColor}    onPress={() => setFilter('followers')}   theme={theme} styles={styles} isDark={isDark} />
        <FilterChip label={tr('Livros')}      count={notifications.filter((n)=>n.messageType==='bookAdded').length}       active={filter==='books'}       accentColor={CATEGORY_PALETTE.book.dotColor}      onPress={() => setFilter('books')}       theme={theme} styles={styles} isDark={isDark} />
        <FilterChip label={tr('Empréstimos')} count={notifications.filter((n)=>n.messageType==='loanRequest').length}     active={filter==='loans'}       accentColor={CATEGORY_PALETTE.loan.dotColor}      onPress={() => setFilter('loans')}       theme={theme} styles={styles} isDark={isDark} />
        <FilterChip label={tr('Desafios')}    count={challengeCount}                                                       active={filter==='challenges'}  accentColor={CATEGORY_PALETTE.challenge.dotColor} onPress={() => setFilter('challenges')}  theme={theme} styles={styles} isDark={isDark} />
        <FilterChip label={tr('Comunidades')} count={communityCount}                                                       active={filter==='communities'} accentColor={CATEGORY_PALETTE.community.dotColor} onPress={() => setFilter('communities')} theme={theme} styles={styles} isDark={isDark} />
      </ScrollView>
      </View>

      {/* Lista */}
      <FlatList
        data={filteredList}
        keyExtractor={(item) => item._id}
        renderItem={renderItem}
        contentContainerStyle={[styles.listContent, showAdFooter ? { paddingBottom: 24 + 60 } : null]}
        ListEmptyComponent={!loading ? ListEmpty : null}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.primary} colors={[theme.primary]} />
        }
        initialNumToRender={10}
        windowSize={10}
        maxToRenderPerBatch={10}
        updateCellsBatchingPeriod={40}
        removeClippedSubviews={Platform.OS === 'android'}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={viewabilityConfig}
      />

      {showAdFooter && <AdFooter styles={styles} />}

      {/* ── NOVO: Modal de detalhe da notificação ── */}
      <NotificationDetailModal
        item={modalItem}
        visible={modalVisible}
        onClose={closeModal}
        onNavigate={handleModalNavigate}
        followStatus={modalItem ? followStatus[modalItem.user_id] : null}
        onFollowChange={modalItem ? onFollowChangeFactory(modalItem.user_id) : () => {}}
        theme={theme}
        isDark={isDark}
      />
    </SafeAreaView>
  );
}

/* ---------- FilterChip -------------------------------------------- */
// Segue o padrão de design: chip neutro, selecionado = chipOn.
// A bolinha colorida identifica a categoria; o contador só aparece quando há itens.
function FilterChip({ label, count, active, accentColor, onPress, theme, styles }) {
  const fg = active ? theme.onChipOn : theme.text;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      style={({ pressed }) => [
        styles.chip,
        active
          ? { backgroundColor: theme.chipOn, borderColor: theme.chipOn }
          : { backgroundColor: theme.surface, borderColor: theme.border },
        pressed && { opacity: 0.85 },
      ]}
    >
      {accentColor && (
        <View style={[styles.chipDot, { backgroundColor: accentColor }]} />
      )}
      <Text style={[styles.chipTxt, { color: fg }]} numberOfLines={1}>
        {label}
      </Text>
      {count > 0 && (
        <Text style={[styles.chipCount, { color: fg }]}>{count}</Text>
      )}
    </Pressable>
  );
}

/* ---------- Styles (idêntico ao documento 5) ----------------------- */
function mkStyles(theme, isDark, width) {
  const isSmall = width < 360;
  return StyleSheet.create({
    container: { flex: 1 },
    topBar: {
      flexDirection:     'row',
      alignItems:        'center',
      paddingHorizontal: isSmall ? 10 : 14,
      paddingVertical:   isSmall ? 8  : 10,
      gap: 12,
    },
    iconBtn: {
      width:          isSmall ? 40 : 44,
      height:         isSmall ? 40 : 44,
      borderRadius:   12,
      alignItems:     'center',
      justifyContent: 'center',
    },
    headerTitle: {
      flex:       1,
      textAlign:  'center',
      fontSize:   isSmall ? 18 : 20,
      fontWeight: '800',
    },
    searchWrap: {
      marginTop:         8,
      marginHorizontal:  isSmall ? 12 : 16,
      marginBottom:      4,
      flexDirection:     'row',
      alignItems:        'center',
      gap:               10,
      borderRadius:      22,
      paddingHorizontal: 16,
      height:            44,
    },
    searchInput: { flex: 1, fontSize: 14, paddingVertical: 0 },
    filters: {
      flexDirection:     'row',
      alignItems:        'center',
      gap:               8,
      paddingHorizontal: isSmall ? 12 : 16,
      paddingVertical:   10,
    },
    chip: {
      flexDirection:     'row',
      alignItems:        'center',
      gap:               6,
      borderWidth:       1,
      height:            36,
      paddingHorizontal: 14,
      borderRadius:      18,
    },
    chipDot:     { width: 7, height: 7, borderRadius: 4 },
    chipTxt:     { fontWeight: '700', fontSize: 13 },
    chipCount:   { fontSize: 12, fontWeight: '800', opacity: 0.6 },
    listContent: { padding: isSmall ? 12 : 16, paddingBottom: 24 },
    card: {
      borderRadius:    16,
      paddingVertical: isSmall ? 10 : 12,
      paddingRight:    isSmall ? 10 : 12,
      paddingLeft:     0,
      marginBottom:    10,
      flexDirection:   'row',
      gap:             isSmall ? 10 : 12,
      alignItems:      'center',
      borderWidth:     1,
      elevation:       2,
      shadowColor:     '#000',
      shadowOpacity:   0.06,
      shadowRadius:    8,
      shadowOffset:    { width: 0, height: 4 },
      overflow:        'hidden',
    },
    categoryBar: {
      width:                  4,
      alignSelf:              'stretch',
      borderTopLeftRadius:    16,
      borderBottomLeftRadius: 16,
      marginRight:            10,
    },
    avatarWrap: { position: 'relative' },
    avatar: {
      width:        isSmall ? 44 : 52,
      height:       isSmall ? 44 : 52,
      borderRadius: isSmall ? 22 : 26,
    },
    unreadDot: {
      position:     'absolute',
      right:        -2,
      top:          -2,
      width:        12,
      height:       12,
      borderRadius: 6,
      borderWidth:  2,
    },
    titleRow:    { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
    typeChip: {
      flexDirection:     'row',
      alignItems:        'center',
      gap:               6,
      paddingHorizontal: 8,
      paddingVertical:   4,
      borderRadius:      999,
      borderWidth:       1,
      maxWidth:          isSmall ? 140 : 200,
    },
    typeChipTxt: { fontSize: 11, fontWeight: '800' },
    timeTxt:     { fontSize: 11 },
    titleTxt:    { fontSize: isSmall ? 13 : 14, fontWeight: '800', marginTop: 6 },
    subtitleTxt: { fontSize: 12, marginTop: 2 },
    buttonsRow:  { flexDirection: 'row', gap: 8, marginTop: 10, flexWrap: 'wrap' },
    actionBtn:   { paddingVertical: 8, paddingHorizontal: 14, borderRadius: 999 },
    actionBtnTxt:{ color: '#fff', fontSize: 12, fontWeight: '800' },
    trailing: {
      alignItems:     'flex-end',
      justifyContent: 'center',
      gap:            8,
      marginLeft:     8,
      minWidth:       isSmall ? 54 : 64,
    },
    bookThumb: {
      width:        isSmall ? 40 : 48,
      height:       isSmall ? 54 : 64,
      borderRadius: 6,
    },
    challengeIconWrap: {
      width:          isSmall ? 40 : 48,
      alignItems:     'center',
      justifyContent: 'center',
    },
    emptyWrap:  { alignItems: 'center', paddingTop: isSmall ? 48 : 72, paddingHorizontal: 32 },
    emptyIconOuter: {
      width:          84,
      height:         84,
      borderRadius:   42,
      alignItems:     'center',
      justifyContent: 'center',
      marginBottom:   20,
    },
    emptyTitle: { fontSize: 20, fontWeight: '900', marginBottom: 6, textAlign: 'center' },
    emptyMsg:   { fontSize: 14, lineHeight: 20, textAlign: 'center', maxWidth: 300 },
    emptyBtn: {
      marginTop:         20,
      height:            44,
      paddingHorizontal: 20,
      borderRadius:      22,
      borderWidth:       1,
      alignItems:        'center',
      justifyContent:    'center',
    },
    emptyBtnTxt: { fontSize: 14, fontWeight: '800' },
    adItemWrap: {
      marginBottom:    10,
      alignItems:      'center',
      justifyContent:  'center',
      paddingVertical: 8,
      borderRadius:    16,
      borderWidth:     1,
      borderColor:     theme.border,
      backgroundColor: theme.card,
      elevation:       2,
      shadowColor:     '#000',
      shadowOpacity:   0.05,
      shadowRadius:    6,
      shadowOffset:    { width: 0, height: 2 },
    },
    adFooter: {
      position:        'absolute',
      left:            0,
      right:           0,
      bottom:          0,
      paddingBottom:   8,
      paddingTop:      8,
      alignItems:      'center',
      justifyContent:  'center',
      backgroundColor: theme.bg,
      borderTopWidth:  1,
      borderTopColor:  theme.border,
    },
  });
}