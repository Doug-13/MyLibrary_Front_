import React, { useCallback, useContext, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Pressable,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  StatusBar,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import Icon from 'react-native-vector-icons/MaterialIcons';
import axios from 'axios';

import { ThemeContext } from '../../../../context/ThemeContext.js';
import { AuthContext } from '../../../../context/AuthContext.js';
import { API_BASE_URL } from '../../../config/api.js';
import { useDarkMode } from '../../../hooks/useDarkMode.js';
import { t, getLocale } from '../../../i18n';

// ─── Helpers ──────────────────────────────────────────────────────────────────
const getInitials = name => {
  if (!name) return '?';
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const formatDate = value => {
  if (!value) return '';
  try {
    return new Date(value).toLocaleDateString(getLocale(), {
      day: '2-digit', month: 'short', year: 'numeric',
    });
  } catch { return ''; }
};

// ─── CommunityInfoScreen ──────────────────────────────────────────────────────
const CommunityInfoScreen = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const { communityId, communityName } = route.params || {};

  const { theme }  = useContext(ThemeContext);
  const isDarkMode = useDarkMode();
  const { userToken, userMongoId } = useContext(AuthContext);

  const [loading, setLoading]       = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [data, setData]             = useState(null);

  // ── Solicitações ─────────────────────────────────────────────────────────
  const [requests, setRequests]               = useState([]);
  const [requestsLoading, setRequestsLoading] = useState(false);
  const [actionPending, setActionPending]     = useState({});

  // ── Modal de detalhes da solicitação ─────────────────────────────────────
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [detailVisible, setDetailVisible]     = useState(false);

  // ── Cores ─────────────────────────────────────────────────────────────────
  const ui = useMemo(() => ({
    headerBorder:   isDarkMode ? '#3A3208'                : '#F6E68B',
    heroCard:       isDarkMode ? '#2A2410'                : '#FFF6B0',
    heroStatCard:   isDarkMode ? '#332C12'                : 'rgba(255,255,255,0.78)',
    heroIconBg:     isDarkMode ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.75)',
    answerBg:       isDarkMode ? '#2A2A2A'                : '#F8F9FA',
    answerBorder:   isDarkMode ? '#3A3A3A'                : '#EBEBEB',
    modalBg:        isDarkMode ? '#1E1E1E'                : '#FFFFFF',
    modalText:      isDarkMode ? '#FFFFFF'                : '#2D3436',
    modalSub:       isDarkMode ? '#AAAAAA'                : '#636E72',
    modalCloseBg:   isDarkMode ? '#2A2A2A'                : '#F4F5F7',
    requestCardBg:  isDarkMode ? '#1E1E1E'                : '#FFFFFF',
    pendingBg:      isDarkMode ? '#1C1500'                : '#FFFBEB',
    pendingBorder:  isDarkMode ? '#4A3A00'                : '#FDE68A',
  }), [isDarkMode]);

  const onPrimary = theme.newText || '#2D3436';
  const styles    = useMemo(() => createStyles(theme, isDarkMode, ui), [theme, isDarkMode, ui]);

  const handleBack = () => navigation.navigate('CommunityManage', { communityId, communityName });

  // ── Fetch comunidade ──────────────────────────────────────────────────────
  const fetchData = useCallback(async () => {
    const response = await axios.get(`${API_BASE_URL}/communities/${communityId}`, {
      headers: { Authorization: `Bearer ${userToken}` },
    });
    return response?.data || null;
  }, [communityId, userToken]);

  // ── Fetch solicitações ────────────────────────────────────────────────────
  // ROTA CORRETA: GET /communities/:id/requests/pending?userId=...
  const fetchRequests = useCallback(async () => {
    try {
      setRequestsLoading(true);
      const res = await axios.get(
        `${API_BASE_URL}/communities/${communityId}/requests/pending`,
        {
          headers: { Authorization: `Bearer ${userToken}` },
          params:  { userId: userMongoId },
        },
      );
      const raw = res?.data;
      setRequests(
        Array.isArray(raw)         ? raw          :
        Array.isArray(raw?.data)   ? raw.data     :
        Array.isArray(raw?.requests) ? raw.requests : [],
      );
    } catch {
      setRequests([]);
    } finally {
      setRequestsLoading(false);
    }
  }, [communityId, userMongoId, userToken]);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      await Promise.all([
        fetchData().then(setData).catch(() => setData(null)),
        fetchRequests(),
      ]);
    } finally {
      setLoading(false);
    }
  }, [fetchData, fetchRequests]);

  const onRefresh = useCallback(async () => {
    try {
      setRefreshing(true);
      await Promise.all([
        fetchData().then(setData).catch(() => {}),
        fetchRequests(),
      ]);
    } finally {
      setRefreshing(false);
    }
  }, [fetchData, fetchRequests]);

  useFocusEffect(useCallback(() => { if (communityId) load(); }, [communityId, load]));

  // ── Aprovar / Rejeitar ────────────────────────────────────────────────────
  // ROTA CORRETA: PATCH /communities/:id/requests/:requestId/review
  //   body: { status: 'approved' | 'rejected', userId }
  const handleAction = useCallback(async (requestId, action) => {
    const isApprove = action === 'approve';

    Alert.alert(
      isApprove ? t('Aprovar solicitação') : t('Rejeitar solicitação'),
      (isApprove ? t('Deseja aprovar a entrada deste usuário?') : t('Deseja rejeitar a entrada deste usuário?')),
      [
        { text: t('Cancelar'), style: 'cancel' },
        {
          text:  isApprove ? t('Aprovar') : t('Rejeitar'),
          style: isApprove ? 'default' : 'destructive',
          onPress: async () => {
            try {
              setActionPending(prev => ({ ...prev, [requestId]: action }));

              await axios.patch(
                `${API_BASE_URL}/communities/${communityId}/requests/${requestId}/review`,
                {
                  status: isApprove ? 'approved' : 'rejected',
                  userId: userMongoId,
                },
                { headers: { Authorization: `Bearer ${userToken}` } },
              );

              setRequests(prev => prev.filter(r => String(r._id) !== String(requestId)));

              if (String(selectedRequest?._id) === String(requestId)) {
                setDetailVisible(false);
                setSelectedRequest(null);
              }
            } catch (error) {
              Alert.alert(
                t('Erro'),
                error?.response?.data?.message || (isApprove ? t('Não foi possível aprovar a solicitação.') : t('Não foi possível rejeitar a solicitação.')),
              );
            } finally {
              setActionPending(prev => ({ ...prev, [requestId]: undefined }));
            }
          },
        },
      ],
    );
  }, [communityId, selectedRequest, userMongoId, userToken]);

  const openDetail = request => {
    setSelectedRequest(request);
    setDetailVisible(true);
  };

  // ── Render card de solicitação ────────────────────────────────────────────
  const renderRequestCard = request => {
    const user      = request?.userId || request?.user || {};
    const name      = user?.nome_completo || user?.fullName || user?.name || user?.username || t('Usuário');
    const username  = user?.username || user?.userName || '';
    const photo     = user?.foto_perfil || user?.photoUrl || user?.photoURL || user?.avatar || null;
    const answers   = Array.isArray(request?.answers) ? request.answers : [];
    const answered  = answers.filter(a => a?.answer?.trim());
    const isPending = !!actionPending[request._id];

    return (
      <TouchableOpacity
        key={String(request._id)}
        style={[styles.requestCard, { backgroundColor: ui.requestCardBg, borderColor: theme.border }]}
        activeOpacity={0.88}
        onPress={() => openDetail(request)}
      >
        {/* Cabeçalho do card */}
        <View style={styles.requestCardHeader}>
          {photo ? (
            <Image source={{ uri: photo }} style={styles.requestAvatar} />
          ) : (
            <View style={[styles.requestAvatarFallback, { backgroundColor: `${theme.primary}22` }]}>
              <Text style={[styles.requestAvatarText, { color: theme.primary }]}>{getInitials(name)}</Text>
            </View>
          )}

          <View style={{ flex: 1 }}>
            <Text style={[styles.requestName, { color: theme.text }]} numberOfLines={1}>{name}</Text>
            {!!username && (
              <Text style={[styles.requestUsername, { color: theme.textSecondary }]}>@{username}</Text>
            )}
            <Text style={[styles.requestDate, { color: theme.textSecondary }]}>
              {formatDate(request?.createdAt || request?.requestedAt)}
            </Text>
          </View>

          <View style={{ alignItems: 'flex-end', gap: 4 }}>
            {answered.length > 0 && (
              <View style={[styles.answersBadge, {
                backgroundColor: `${theme.primary}18`,
                borderColor: `${theme.primary}40`,
              }]}>
                <Ionicons name="chatbubble-ellipses-outline" size={11} color={theme.primary} />
                <Text style={[styles.answersBadgeText, { color: theme.primary }]}>
                  {answered.length} resp.
                </Text>
              </View>
            )}
            <Ionicons name="chevron-forward" size={16} color={theme.textSecondary} />
          </View>
        </View>

        {/* Preview da primeira resposta, se houver */}
        {answered.length > 0 && (
          <View style={[styles.previewBlock, { backgroundColor: ui.answerBg, borderColor: ui.answerBorder }]}>
            <Text style={[styles.previewQuestion, { color: theme.textSecondary }]} numberOfLines={1}>
              {answers[0]?.question || t('Resposta')}
            </Text>
            <Text style={[styles.previewAnswer, { color: theme.text }]} numberOfLines={2}>
              {answers[0]?.answer}
            </Text>
            {answered.length > 1 && (
              <Text style={[styles.previewMore, { color: theme.textSecondary }]}>
                + {answered.length - 1} resposta{answered.length - 1 > 1 ? 's' : ''} — toque para ver tudo
              </Text>
            )}
          </View>
        )}

        {/* Botões de ação */}
        <View style={styles.requestActions}>
          <TouchableOpacity
            style={[styles.rejectBtn, {
              borderColor:     isDarkMode ? '#5A2030' : '#F1C0C6',
              backgroundColor: isDarkMode ? '#2A1215' : '#FFF6F7',
            }]}
            activeOpacity={0.85}
            onPress={() => handleAction(request._id, 'reject')}
            disabled={isPending}
          >
            {isPending && actionPending[request._id] === 'reject'
              ? <ActivityIndicator size={14} color="#DC3545" />
              : <><Icon name="close" size={15} color="#DC3545" /><Text style={styles.rejectBtnText}>{t('Rejeitar')}</Text></>
            }
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.approveBtn, { backgroundColor: theme.primary }]}
            activeOpacity={0.85}
            onPress={() => handleAction(request._id, 'approve')}
            disabled={isPending}
          >
            {isPending && actionPending[request._id] === 'approve'
              ? <ActivityIndicator size={14} color={onPrimary} />
              : <><Icon name="check" size={15} color={onPrimary} /><Text style={[styles.approveBtnText, { color: onPrimary }]}>{t('Aprovar')}</Text></>
            }
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    );
  };

  const hasContent = !!data && Object.keys(data || {}).length > 0;

  // ── Header ────────────────────────────────────────────────────────────────
  const HeaderBar = ({ showRefresh = false }) => (
    <View style={[styles.header, { backgroundColor: theme.primary, borderBottomColor: ui.headerBorder }]}>
      <View style={styles.topBar}>
        <TouchableOpacity onPress={handleBack} style={styles.iconBtn}>
          <Ionicons name="chevron-back" size={22} color={onPrimary} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: onPrimary }]}>{t('Informações')}</Text>
        {showRefresh
          ? <TouchableOpacity onPress={onRefresh} style={styles.iconBtn}>
              <Ionicons name="refresh-outline" size={20} color={onPrimary} />
            </TouchableOpacity>
          : <View style={styles.iconBtn} />
        }
      </View>
    </View>
  );

  if (loading) {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.bg || theme.background }]}>
        <StatusBar barStyle="dark-content" backgroundColor={theme.primary} translucent={false} />
        <HeaderBar />
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color={theme.primary || '#F3D00F'} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.bg || theme.background }]}>
      <StatusBar barStyle="dark-content" backgroundColor={theme.primary} translucent={false} />
      <HeaderBar showRefresh />

      <ScrollView
        style={[styles.container, { backgroundColor: theme.bg || theme.background }]}
        contentContainerStyle={styles.contentContainer}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        showsVerticalScrollIndicator={false}
      >
        {/* ── HERO CARD ── */}
        <View style={[styles.heroCard, { backgroundColor: ui.heroCard }]}>
          <View style={styles.heroHeader}>
            <View style={[styles.heroIconWrap, { backgroundColor: ui.heroIconBg }]}>
              <Icon name="info" size={24} color={theme.text} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.heroTitle, { color: theme.text }]}>{t('Detalhes da comunidade')}</Text>
              <Text style={[styles.heroSubtitle, { color: theme.textSecondary }]}>
                {t('Veja e acompanhe as informações de')}{' '}
                <Text style={{ fontWeight: '800', color: theme.text }}>{communityName || t('Comunidade')}</Text>.
              </Text>
            </View>
          </View>
          <View style={styles.heroStatsRow}>
            {[
              { value: String(data?.memberCount ?? '--'), label: t('membros') },
              { value: String(requests.length),           label: (requests.length === 1 ? t('solicitação') : t('solicitações')) },
              {
                value: data?.type === 'open'    ? t('Aberta')  :
                       data?.type === 'closed'  ? t('Fechada') :
                       data?.type === 'private' ? t('Privada') : '--',
                label: t('tipo'),
              },
            ].map(s => (
              <View key={s.label} style={[styles.heroStatCard, { backgroundColor: ui.heroStatCard }]}>
                <Text style={[styles.heroStatValue, { color: theme.text }]}>{s.value}</Text>
                <Text style={[styles.heroStatLabel, { color: theme.textSecondary }]}>{s.label}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* ── SEÇÃO: SOLICITAÇÕES DE ENTRADA ── */}
        <View style={styles.sectionHeader}>
          <View style={styles.sectionTitleRow}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('Solicitações de entrada')}</Text>
            {requests.length > 0 && (
              <View style={[styles.pendingBadge, { backgroundColor: `${theme.primary}18`, borderColor: `${theme.primary}44` }]}>
                <Text style={[styles.pendingBadgeText, { color: theme.primary }]}>
                  {requests.length} pendente{requests.length > 1 ? 's' : ''}
                </Text>
              </View>
            )}
          </View>
          <Text style={[styles.sectionSubtitle, { color: theme.textSecondary }]}>
            {t('Aprove ou rejeite usuários que querem entrar na comunidade')}
          </Text>
        </View>

        {requestsLoading ? (
          <View style={[styles.loadingBlock, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <ActivityIndicator size="small" color={theme.primary} />
            <Text style={[styles.loadingText, { color: theme.textSecondary }]}>{t('Carregando solicitações...')}</Text>
          </View>
        ) : requests.length === 0 ? (
          <View style={[styles.emptyCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <Ionicons name="checkmark-circle-outline" size={38} color={theme.textSecondary} />
            <Text style={[styles.emptyTitle, { color: theme.text }]}>{t('Nenhuma solicitação pendente')}</Text>
            <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
              {t('Quando usuários solicitarem entrada, elas aparecerão aqui.')}
            </Text>
          </View>
        ) : (
          requests.map(renderRequestCard)
        )}

        {/* ── SEÇÃO: INFORMAÇÕES GERAIS ── */}
        <View style={[styles.sectionHeader, { marginTop: 8 }]}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('Informações gerais')}</Text>
          <Text style={[styles.sectionSubtitle, { color: theme.textSecondary }]}>{t('Dados cadastrais da comunidade')}</Text>
        </View>

        {!hasContent ? (
          <View style={[styles.emptyCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <Ionicons name="document-text-outline" size={38} color={theme.textSecondary} />
            <Text style={[styles.emptyTitle, { color: theme.text }]}>{t('Nenhuma informação encontrada')}</Text>
            <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
              {t('Esta comunidade ainda não possui dados cadastrados.')}
            </Text>
          </View>
        ) : (
          <View style={[styles.infoCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            {[
              { icon: 'people-outline',        label: t('Nome'),         value: data?.name },
              { icon: 'document-text-outline', label: t('Descrição'),    value: data?.description },
              { icon: 'pricetag-outline',      label: t('Categoria'),    value: data?.category },
              { icon: 'lock-closed-outline',   label: t('Tipo'),         value: data?.type === 'open' ? t('Aberta') : data?.type === 'closed' ? t('Fechada') : data?.type === 'private' ? t('Privada') : data?.type },
              { icon: 'eye-outline',           label: t('Visibilidade'), value: data?.visibility === 'public' ? t('Pública') : data?.visibility === 'hidden' ? t('Oculta') : data?.visibility },
              { icon: 'person-outline',        label: t('Membros'),      value: String(data?.memberCount ?? 0) },
            ].filter(item => !!item.value).map((item, idx, arr) => (
              <View
                key={item.label}
                style={[
                  styles.infoRow,
                  idx < arr.length - 1 && { borderBottomColor: theme.border, borderBottomWidth: StyleSheet.hairlineWidth },
                ]}
              >
                <Ionicons name={item.icon} size={18} color={theme.primary} style={{ marginRight: 12 }} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.infoLabel, { color: theme.textSecondary }]}>{item.label}</Text>
                  <Text style={[styles.infoValue, { color: theme.text }]}>{item.value}</Text>
                </View>
              </View>
            ))}
          </View>
        )}

        {/* ── REGRAS ── */}
        {Array.isArray(data?.rules) && data.rules.length > 0 && (
          <>
            <View style={[styles.sectionHeader, { marginTop: 8 }]}>
              <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('Regras')}</Text>
              <Text style={[styles.sectionSubtitle, { color: theme.textSecondary }]}>{t('Diretrizes da comunidade')}</Text>
            </View>
            <View style={[styles.infoCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
              {data.rules.map((rule, i) => (
                <View
                  key={i}
                  style={[
                    styles.ruleRow,
                    i < data.rules.length - 1 && { borderBottomColor: theme.border, borderBottomWidth: StyleSheet.hairlineWidth },
                  ]}
                >
                  <View style={[styles.ruleNumber, { backgroundColor: `${theme.primary}20` }]}>
                    <Text style={[styles.ruleNumberText, { color: theme.primary }]}>{i + 1}</Text>
                  </View>
                  <Text style={[styles.ruleText, { color: theme.text }]}>{rule}</Text>
                </View>
              ))}
            </View>
          </>
        )}

        {/* ── PERGUNTAS DE ENTRADA ── */}
        {Array.isArray(data?.joinQuestions) && data.joinQuestions.filter(Boolean).length > 0 && (
          <>
            <View style={[styles.sectionHeader, { marginTop: 8 }]}>
              <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('Perguntas de entrada')}</Text>
              <Text style={[styles.sectionSubtitle, { color: theme.textSecondary }]}>
                {t('Perguntas respondidas por quem solicita entrada')}
              </Text>
            </View>
            <View style={[styles.infoCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
              {data.joinQuestions.filter(Boolean).map((q, i) => (
                <View
                  key={i}
                  style={[
                    styles.ruleRow,
                    i < data.joinQuestions.length - 1 && { borderBottomColor: theme.border, borderBottomWidth: StyleSheet.hairlineWidth },
                  ]}
                >
                  <View style={[styles.ruleNumber, { backgroundColor: `${theme.primary}20` }]}>
                    <Text style={[styles.ruleNumberText, { color: theme.primary }]}>{i + 1}</Text>
                  </View>
                  <Text style={[styles.ruleText, { color: theme.text }]}>{q}</Text>
                </View>
              ))}
            </View>
          </>
        )}
      </ScrollView>

      {/* ── MODAL DE DETALHES DA SOLICITAÇÃO ─────────────────────────────── */}
      <Modal
        visible={detailVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setDetailVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: ui.modalBg }]}>
            <View style={[styles.modalHandle, { backgroundColor: isDarkMode ? '#555' : '#D8D8D8' }]} />

            {(() => {
              if (!selectedRequest) return null;
              const user      = selectedRequest?.userId || selectedRequest?.user || {};
              const name      = user?.nome_completo || user?.fullName || user?.name || user?.username || t('Usuário');
              const username  = user?.username || user?.userName || '';
              const photo     = user?.foto_perfil || user?.photoUrl || user?.photoURL || user?.avatar || null;
              const answers   = Array.isArray(selectedRequest?.answers) ? selectedRequest.answers : [];
              const requestId = selectedRequest._id;
              const isPending = !!actionPending[requestId];

              return (
                <>
                  <View style={styles.modalHead}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.modalTitle, { color: ui.modalText }]}>{t('Solicitação de entrada')}</Text>
                      <Text style={[styles.modalSub, { color: ui.modalSub }]}>
                        {formatDate(selectedRequest?.createdAt || selectedRequest?.requestedAt)}
                      </Text>
                    </View>
                    <Pressable
                      onPress={() => setDetailVisible(false)}
                      hitSlop={10}
                      style={[styles.closeBtn, { backgroundColor: ui.modalCloseBg }]}
                    >
                      <Icon name="close" size={20} color={ui.modalText} />
                    </Pressable>
                  </View>

                  {/* Usuário */}
                  <View style={[styles.userBlock, { backgroundColor: ui.answerBg, borderColor: ui.answerBorder }]}>
                    {photo ? (
                      <Image source={{ uri: photo }} style={styles.modalAvatar} />
                    ) : (
                      <View style={[styles.modalAvatarFallback, { backgroundColor: `${theme.primary}22` }]}>
                        <Text style={[styles.modalAvatarText, { color: theme.primary }]}>{getInitials(name)}</Text>
                      </View>
                    )}
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.modalUserName, { color: ui.modalText }]}>{name}</Text>
                      {!!username && <Text style={[styles.modalUserSub, { color: ui.modalSub }]}>@{username}</Text>}
                    </View>
                  </View>

                  {/* Respostas */}
                  <ScrollView style={styles.answersScroll} showsVerticalScrollIndicator={false}>
                    {answers.length === 0 || !answers.some(a => a?.answer?.trim()) ? (
                      <View style={[styles.noAnswers, { backgroundColor: ui.answerBg, borderColor: ui.answerBorder }]}>
                        <Ionicons name="chatbubble-outline" size={26} color={ui.modalSub} />
                        <Text style={[styles.noAnswersText, { color: ui.modalSub }]}>
                          {t('Nenhuma resposta fornecida pelo usuário.')}
                        </Text>
                      </View>
                    ) : (
                      answers.map((item, i) => (
                        <View key={i} style={[styles.answerItem, { backgroundColor: ui.answerBg, borderColor: ui.answerBorder }]}>
                          <View style={styles.answerHeader}>
                            <View style={[styles.answerIndex, { backgroundColor: `${theme.primary}20` }]}>
                              <Text style={[styles.answerIndexText, { color: theme.primary }]}>{i + 1}</Text>
                            </View>
                            <Text style={[styles.answerQuestion, { color: ui.modalSub }]} numberOfLines={2}>
                              {item?.question || t('Pergunta {{n}}', { n: i + 1 })}
                            </Text>
                          </View>
                          <Text style={[styles.answerText, { color: ui.modalText }]}>
                            {item?.answer?.trim() || (
                              <Text style={{ fontStyle: 'italic', color: ui.modalSub }}>{t('Sem resposta')}</Text>
                            )}
                          </Text>
                        </View>
                      ))
                    )}
                  </ScrollView>

                  {/* Ações */}
                  <View style={styles.modalActions}>
                    <TouchableOpacity
                      style={[styles.rejectBtn, {
                        borderColor:     isDarkMode ? '#5A2030' : '#F1C0C6',
                        backgroundColor: isDarkMode ? '#2A1215' : '#FFF6F7',
                        flex: 1,
                      }]}
                      activeOpacity={0.85}
                      onPress={() => handleAction(requestId, 'reject')}
                      disabled={isPending}
                    >
                      {isPending && actionPending[requestId] === 'reject'
                        ? <ActivityIndicator size={14} color="#DC3545" />
                        : <><Icon name="close" size={15} color="#DC3545" /><Text style={styles.rejectBtnText}>{t('Rejeitar')}</Text></>
                      }
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.approveBtn, { backgroundColor: theme.primary, flex: 2 }]}
                      activeOpacity={0.85}
                      onPress={() => handleAction(requestId, 'approve')}
                      disabled={isPending}
                    >
                      {isPending && actionPending[requestId] === 'approve'
                        ? <ActivityIndicator size={14} color={onPrimary} />
                        : <><Icon name="check" size={15} color={onPrimary} /><Text style={[styles.approveBtnText, { color: onPrimary }]}>{t('Aprovar entrada')}</Text></>
                      }
                    </TouchableOpacity>
                  </View>
                </>
              );
            })()}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

// ─── Estilos ──────────────────────────────────────────────────────────────────
const createStyles = (theme, isDarkMode, ui) => StyleSheet.create({
  safeArea:         { flex: 1 },
  container:        { flex: 1 },
  header:           { paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1 },
  topBar:           { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerTitle:      { flex: 1, textAlign: 'center', fontSize: 20, fontWeight: '800', marginHorizontal: 12 },
  iconBtn:          { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  contentContainer: { padding: 16, paddingBottom: 32 },
  centerState:      { flex: 1, alignItems: 'center', justifyContent: 'center' },

  // Hero
  heroCard:      { borderRadius: 20, padding: 18, marginBottom: 18, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 10, elevation: 2 },
  heroHeader:    { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 18 },
  heroIconWrap:  { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  heroTitle:     { fontSize: 22, fontWeight: '800', marginBottom: 4 },
  heroSubtitle:  { fontSize: 14, lineHeight: 20 },
  heroStatsRow:  { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  heroStatCard:  { flex: 1, borderRadius: 14, paddingVertical: 14, paddingHorizontal: 10, alignItems: 'center' },
  heroStatValue: { fontSize: 18, fontWeight: '800', marginBottom: 4 },
  heroStatLabel: { fontSize: 12, textAlign: 'center' },

  // Seção
  sectionHeader:    { marginBottom: 12 },
  sectionTitleRow:  { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  sectionTitle:     { fontSize: 18, fontWeight: '800' },
  sectionSubtitle:  { fontSize: 13 },
  pendingBadge:     { borderRadius: 999, borderWidth: 1, paddingHorizontal: 9, paddingVertical: 3 },
  pendingBadgeText: { fontSize: 11, fontWeight: '800' },

  // Loading / empty
  loadingBlock: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, borderRadius: 14, borderWidth: 1, padding: 20, marginBottom: 12 },
  loadingText:  { fontSize: 13 },
  emptyCard:    { borderRadius: 16, borderWidth: 1, padding: 24, alignItems: 'center', marginBottom: 12 },
  emptyTitle:   { marginTop: 10, fontSize: 15, fontWeight: '800', textAlign: 'center' },
  emptyText:    { marginTop: 6, textAlign: 'center', lineHeight: 19, fontSize: 13 },

  // Request card
  requestCard:           { borderRadius: 16, borderWidth: 1, padding: 14, marginBottom: 10 },
  requestCardHeader:     { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10 },
  requestAvatar:         { width: 44, height: 44, borderRadius: 22 },
  requestAvatarFallback: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  requestAvatarText:     { fontSize: 15, fontWeight: '800' },
  requestName:           { fontSize: 14, fontWeight: '700', marginBottom: 2 },
  requestUsername:       { fontSize: 12, marginBottom: 2 },
  requestDate:           { fontSize: 11 },
  answersBadge:          { flexDirection: 'row', alignItems: 'center', gap: 3, borderRadius: 999, borderWidth: 1, paddingHorizontal: 7, paddingVertical: 3 },
  answersBadgeText:      { fontSize: 11, fontWeight: '700' },

  previewBlock:    { borderRadius: 10, borderWidth: 1, padding: 10, marginBottom: 10 },
  previewQuestion: { fontSize: 11, fontWeight: '700', marginBottom: 3 },
  previewAnswer:   { fontSize: 13, lineHeight: 18 },
  previewMore:     { fontSize: 11, marginTop: 4, fontStyle: 'italic' },

  requestActions: { flexDirection: 'row', gap: 8 },
  rejectBtn:      { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, borderWidth: 1, borderRadius: 12, paddingVertical: 11 },
  rejectBtnText:  { fontSize: 13, fontWeight: '700', color: '#DC3545' },
  approveBtn:     { flex: 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, borderRadius: 12, paddingVertical: 11 },
  approveBtnText: { fontSize: 13, fontWeight: '700' },

  // Info card
  infoCard:  { borderRadius: 16, borderWidth: 1, overflow: 'hidden', marginBottom: 12 },
  infoRow:   { flexDirection: 'row', alignItems: 'flex-start', padding: 14 },
  infoLabel: { fontSize: 11, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 3 },
  infoValue: { fontSize: 14, lineHeight: 20 },

  // Regras / perguntas
  ruleRow:        { flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 14 },
  ruleNumber:     { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  ruleNumberText: { fontSize: 12, fontWeight: '800' },
  ruleText:       { flex: 1, fontSize: 14, lineHeight: 20 },

  // Modal
  modalOverlay:        { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' },
  modalCard:           { borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 16, paddingTop: 8, paddingBottom: 28, maxHeight: '88%' },
  modalHandle:         { alignSelf: 'center', width: 48, height: 5, borderRadius: 999, marginBottom: 16 },
  modalHead:           { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 16 },
  modalTitle:          { fontSize: 18, fontWeight: '800', marginBottom: 2 },
  modalSub:            { fontSize: 12 },
  closeBtn:            { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  userBlock:           { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 14, borderWidth: 1, padding: 12, marginBottom: 14 },
  modalAvatar:         { width: 46, height: 46, borderRadius: 23 },
  modalAvatarFallback: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  modalAvatarText:     { fontSize: 15, fontWeight: '800' },
  modalUserName:       { fontSize: 15, fontWeight: '700', marginBottom: 2 },
  modalUserSub:        { fontSize: 13 },
  answersScroll:       { maxHeight: 340, marginBottom: 14 },
  noAnswers:           { borderRadius: 12, borderWidth: 1, padding: 18, alignItems: 'center', gap: 8 },
  noAnswersText:       { fontSize: 13, textAlign: 'center', lineHeight: 18 },
  answerItem:          { borderRadius: 12, borderWidth: 1, padding: 12, marginBottom: 8 },
  answerHeader:        { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginBottom: 8 },
  answerIndex:         { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  answerIndexText:     { fontSize: 12, fontWeight: '800' },
  answerQuestion:      { flex: 1, fontSize: 12, fontWeight: '700', lineHeight: 17 },
  answerText:          { fontSize: 14, lineHeight: 20, paddingLeft: 32 },
  modalActions:        { flexDirection: 'row', gap: 10 },
});

export default CommunityInfoScreen;