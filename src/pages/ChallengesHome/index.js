import React, { useState, useContext, useCallback, useMemo, useRef } from 'react';
import {
  SafeAreaView,
  Text,
  StyleSheet,
  View,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  RefreshControl,
  Alert,
  StatusBar,
  Image,
  Modal,
  Platform,
} from 'react-native';
import { useNavigation, useFocusEffect, useRoute } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/Ionicons';
import axios from 'axios';
import RNShare from 'react-native-share';
import ViewShot from 'react-native-view-shot';

import { ThemeContext } from '../../../context/ThemeContext.js';
import { AuthContext } from '../../../context/AuthContext.js';
import { API_BASE_URL } from '../../config/api.js';
import { useDarkMode } from '../../hooks/useDarkMode.js'; // ✅
import {
  APP_NAME,
  APP_VERSION,
  APP_LINK,
  APP_LOGO,
  SHARE_CONFIG,
} from '../../config/appConfig.js';
import { t, getLocale } from '../../i18n';

const formatDateBR = (date) => {
  if (!date) return '?';
  return new Intl.DateTimeFormat(getLocale()).format(new Date(date));
};

const ChallengesHome = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const { userMongoId } = useContext(AuthContext);
  const { theme } = useContext(ThemeContext);   // ✅ sem isDarkMode
  const isDarkMode = useDarkMode();              // ✅ derivado corretamente

  const styles = useMemo(() => createStyles(theme, isDarkMode), [theme, isDarkMode]);

  const [activeTab, setActiveTab] = useState('myChallenges');
  const [myChallenges, setMyChallenges] = useState([]);
  const [invites, setInvites] = useState([]);
  const [finishedChallenges, setFinishedChallenges] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const [activeInvite, setActiveInvite] = useState(null);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [respondingInvite, setRespondingInvite] = useState(false);

  const inviteCardRef = useRef(null);
  const onPrimary = theme?.newText || '#2D3436';

  const normalizeFileUrl = uri => (!uri ? '' : uri.startsWith('file://') ? uri : `file://${uri}`);

  const buildInviteMessage = () =>
    `${SHARE_CONFIG.INVITE_TEXT}\n\n${SHARE_CONFIG.INVITE_SUBTEXT}\n\n${t('Baixe o app aqui:')}\n${APP_LINK}`;

  const buildChallengeMessage = challenge =>
    t('📚 Participe deste desafio no {{app}}!\n\n"{{title}}"\n\nVenha acompanhar e ler com a gente.\n\nBaixe o app aqui:\n{{link}}', { app: APP_NAME, title: challenge.title, link: APP_LINK });

  const fetchChallenges = useCallback(async () => {
    if (!userMongoId) {
      setMyChallenges([]); setInvites([]); setFinishedChallenges([]);
      setIsLoading(false);
      return;
    }
    try {
      setIsLoading(true);
      const [myResponse, invitesResponse] = await Promise.all([
        axios.get(`${API_BASE_URL}/challenges/my`, { params: { userId: String(userMongoId) } }),
        axios.get(`${API_BASE_URL}/challenges/invites`, { params: { userId: String(userMongoId) } }),
      ]);
      const myList = Array.isArray(myResponse?.data) ? myResponse.data : [];
      const inviteList = Array.isArray(invitesResponse?.data) ? invitesResponse.data : [];
      setMyChallenges(myList.filter(i => i?.status !== 'finished' && i?.status !== 'cancelled'));
      setFinishedChallenges(myList.filter(i => i?.status === 'finished' || i?.status === 'cancelled'));
      setInvites(inviteList);
    } catch (error) {
      console.error('Erro ao buscar desafios:', error?.response?.data || error.message);
      Alert.alert(t('Erro'), t('Não foi possível carregar os desafios.'));
    } finally {
      setIsLoading(false);
    }
  }, [userMongoId]);

  const onRefresh = useCallback(async () => {
    try { setRefreshing(true); await fetchChallenges(); }
    finally { setRefreshing(false); }
  }, [fetchChallenges]);

  useFocusEffect(
    useCallback(() => {
      const tab = route?.params?.initialTab;
      if (tab) setActiveTab(tab);
      fetchChallenges();
    }, [fetchChallenges, route?.params?.initialTab]),
  );

  const handleOpenInvite = (invite) => { setActiveInvite(invite); setShowInviteModal(true); };

  const handleRespondInvite = async (accept, inviteOverride) => {
    const target = inviteOverride ?? activeInvite;
    if (!target) return;
    try {
      setRespondingInvite(true);
      const challengeId = target.challengeId || target._id;
      await axios.post(`${API_BASE_URL}/challenges/${challengeId}/invite/respond`, {
        userId: userMongoId, accept,
      });
      setInvites(prev => prev.filter(inv => (inv.challengeId || inv._id) !== challengeId));
      setShowInviteModal(false);
      setActiveInvite(null);
      Alert.alert(
        accept ? t('Desafio aceito!') : t('Convite recusado'),
        accept ? t('Você entrou no desafio. Boa leitura!') : t('O convite foi recusado.'),
      );
      if (accept) fetchChallenges();
    } catch (error) {
      console.error('Erro ao responder convite:', error?.response?.data || error.message);
      Alert.alert(t('Erro'), t('Não foi possível responder ao convite.'));
    } finally {
      setRespondingInvite(false);
    }
  };

  const getCurrentList = () => {
    if (activeTab === 'myChallenges') return myChallenges;
    if (activeTab === 'invites') return invites;
    return finishedChallenges;
  };

  const getStatusLabel = status => {
    if (status === 'active') return t('Ativo');
    if (status === 'finished') return t('Finalizado');
    if (status === 'cancelled') return t('Cancelado');
    return t('Rascunho');
  };

  const getStatusBadgeStyle = status => {
    if (status === 'active') return styles.statusBadgeActive;
    if (status === 'finished') return styles.statusBadgeFinished;
    if (status === 'cancelled') return styles.statusBadgeCancelled;
    return styles.statusBadgeDraft;
  };

  const handleShareChallenge = async challenge => {
    try {
      await RNShare.open({
        title: `${challenge.title} - ${APP_NAME}`,
        subject: `${challenge.title} - ${APP_NAME}`,
        message: buildChallengeMessage(challenge),
        failOnCancel: false,
      });
    } catch (error) {
      if (String(error?.message || '').toLowerCase().includes('cancel')) return;
      Alert.alert(t('Erro'), t('Não foi possível compartilhar o desafio.'));
    }
  };

  const handleInviteFriends = async () => {
    try {
      if (!inviteCardRef.current?.capture) throw new Error(t('Card não encontrado.'));
      const rawUri = await inviteCardRef.current.capture();
      await RNShare.open({
        title: SHARE_CONFIG.INVITE_TITLE,
        subject: SHARE_CONFIG.INVITE_TITLE,
        message: buildInviteMessage(),
        url: normalizeFileUrl(rawUri),
        type: 'image/png',
        filename: 'bibliotech-convite',
        failOnCancel: false,
        ...(Platform.OS === 'android' ? { useInternalStorage: true } : {}),
      });
    } catch (error) {
      if (String(error?.message || '').toLowerCase().includes('cancel')) return;
      Alert.alert(t('Erro'), t('Não foi possível compartilhar o convite.'));
    }
  };

  // ── Avatares empilhados ──────────────────────────────────────────────────
  const renderParticipantAvatars = (participants = [], totalCount = 0) => {
    if (!participants.length) return null;
    const OVERLAP = 10;
    const extraCount = totalCount > participants.length ? totalCount - participants.length : 0;

    return (
      <View style={styles.avatarsRow}>
        {participants.map((p, index) => (
          <View
            key={p.userId || index}
            style={[styles.avatarWrap, { marginLeft: index === 0 ? 0 : -OVERLAP, zIndex: participants.length - index }]}
          >
            {p.photo
              ? <Image source={{ uri: p.photo }} style={styles.avatar} />
              : <View style={styles.avatarFallback}>
                <Text style={styles.avatarInitial}>{(p.name || 'U').charAt(0).toUpperCase()}</Text>
              </View>}
          </View>
        ))}
        {extraCount > 0 && (
          <View style={[styles.avatarWrap, styles.avatarExtra, { marginLeft: -OVERLAP }]}>
            <Text style={styles.avatarExtraText}>+{extraCount}</Text>
          </View>
        )}
      </View>
    );
  };

  // ── Card de desafio ──────────────────────────────────────────────────────


  const renderChallengeCard = challenge => {
    // myProgress  → progresso do usuário logado neste desafio (0–100)
    // progressSummary → média do grupo (0–100)
    // Exibe myProgress se disponível, senão cai para progressSummary
    const myProgress = Number(challenge?.myProgress ?? 0);
    const progressSummary = Number(challenge?.progressSummary ?? 0);
    const progressValue = myProgress > 0 ? myProgress : progressSummary;

    const challengeId = String(challenge?._id);
    const isGroupReading = challenge?.type === 'group_reading';
    const bookCover = challenge?.bookCover || null;
    const participants = Array.isArray(challenge?.participants) ? challenge.participants : [];
    const participantsCount = Number(challenge?.participantsCount ?? participants.length);

    return (
      <TouchableOpacity
        key={challengeId}
        style={styles.card}
        activeOpacity={0.9}
        onPress={() => navigation.navigate('ChallengeDetail', { challengeId })}
      >
        <View style={styles.cardHeader}>
          {isGroupReading && (
            <View style={styles.cardCoverWrap}>
              {bookCover
                ? <Image source={{ uri: bookCover }} style={styles.cardCover} resizeMode="cover" />
                : <View style={[styles.cardCover, styles.cardCoverPlaceholder]}>
                  <Icon name="book-outline" size={20} color={theme?.textSecondary || '#636E72'} />
                </View>}
            </View>
          )}
          <View style={styles.cardTitleBlock}>
            <Text style={styles.cardTitle}>{challenge.title}</Text>
            <Text style={styles.cardSubtitle}>{isGroupReading ? t('Leitura em grupo') : t('Livros por mês')}</Text>
            {isGroupReading && challenge.bookTitle
              ? <Text style={styles.cardBookTitle} numberOfLines={1}>{challenge.bookTitle}</Text>
              : null}
          </View>
          <View style={[styles.statusBadge, getStatusBadgeStyle(challenge.status)]}>
            <Text style={styles.statusText}>{getStatusLabel(challenge.status)}</Text>
          </View>
        </View>

        {!!challenge.description && (
          <Text style={styles.cardDescription} numberOfLines={2}>{challenge.description}</Text>
        )}

        <View style={styles.metaRow}>
          <View style={styles.metaItem}>
            <Icon name="calendar-outline" size={15} color={theme?.textSecondary || '#636E72'} />
            <Text style={styles.metaText}>
              {challenge.endDate ? new Date(challenge.endDate).toLocaleDateString(getLocale()) : t('Sem prazo')}
            </Text>
          </View>
        </View>

        <View style={styles.progressWrapper}>
          <View style={styles.progressHeader}>
            {/* Mostra label diferente se estiver mostrando progresso individual */}
            <Text style={styles.progressLabel}>
              {myProgress > 0 ? t('Meu progresso') : t('Progresso do grupo')}
            </Text>
            <Text style={styles.progressText}>{progressValue}%</Text>
          </View>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${Math.max(0, Math.min(progressValue, 100))}%` }]} />
          </View>
          {/* Exibe ambos quando houver progresso individual E de grupo */}
          {myProgress > 0 && progressSummary > 0 && myProgress !== progressSummary && (
            <Text style={[styles.metaText, { marginTop: 4 }]}>
              {t('Média do grupo: {{pct}}%', { pct: progressSummary })}
            </Text>
          )}
        </View>

        <View style={styles.cardFooter}>
          <View style={styles.creatorRow}>
            {challenge.creatorPhoto
              ? <Image source={{ uri: challenge.creatorPhoto }} style={styles.creatorAvatar} />
              : <View style={[styles.creatorAvatar, styles.creatorAvatarFallback]}>
                <Icon name="person-outline" size={11} color={theme?.textSecondary || '#636E72'} />
              </View>}
            <Text style={styles.creatorName} numberOfLines={1}>{challenge.creatorName || t('Alguém')}</Text>
          </View>

          {participants.length > 0 && (
            <View style={styles.participantsBlock}>
              {renderParticipantAvatars(participants, participantsCount)}
              <Text style={styles.participantsLabel}>
                {participantsCount !== 1 ? t('{{count}} participantes', { count: participantsCount }) : t('1 participante')}
              </Text>
            </View>
          )}

          <TouchableOpacity style={styles.shareIconBtn} onPress={() => handleShareChallenge(challenge)}>
            <Icon name="share-social-outline" size={16} color={theme?.secondary || '#4E8CFF'} />
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    );
  };

  // ── Card de convite ──────────────────────────────────────────────────────
  const renderInviteCard = invite => {
    const inviteId = String(invite.challengeId || invite._id);
    const isGroupReading = invite?.type === 'group_reading';
    const bookCover = invite?.bookCover || null;

    return (
      <TouchableOpacity key={inviteId} style={styles.inviteCard} activeOpacity={0.9} onPress={() => handleOpenInvite(invite)}>
        {isGroupReading && (
          <View style={styles.inviteCardCoverWrap}>
            {bookCover
              ? <Image source={{ uri: bookCover }} style={styles.inviteCardCover} resizeMode="cover" />
              : <View style={[styles.inviteCardCover, styles.inviteCardCoverPlaceholder]}>
                <Icon name="book-outline" size={22} color={theme?.textSecondary || '#636E72'} />
              </View>}
          </View>
        )}

        <View style={styles.inviteCardContent}>
          <View style={styles.inviteCardTopRow}>
            <View style={styles.inviteCardTitleWrap}>
              <Text style={styles.inviteCardTitle} numberOfLines={1}>{invite.title || t('Desafio sem título')}</Text>
              <Text style={styles.inviteCardType}>{isGroupReading ? t('Leitura em grupo') : t('Livros por mês')}</Text>
              {isGroupReading && invite.bookTitle
                ? <Text style={styles.inviteCardBookTitle} numberOfLines={1}>{invite.bookTitle}</Text>
                : null}
            </View>
            <View style={styles.invitePendingBadge}>
              <Text style={styles.invitePendingBadgeText}>{t('Pendente')}</Text>
            </View>
          </View>

          <View style={styles.inviteCardMeta}>
            <Icon name="person-outline" size={13} color={theme?.textSecondary || '#636E72'} />
            <Text style={styles.inviteCardMetaText}>{t('De: {{name}}', { name: invite.creatorName || t('Alguém') })}</Text>
          </View>

          {invite.startDate && (
            <View style={styles.inviteCardMeta}>
              <Icon name="calendar-outline" size={13} color={theme?.textSecondary || '#636E72'} />
              <Text style={styles.inviteCardMetaText}>
                {formatDateBR(invite.startDate)}{invite.endDate ? ` – ${formatDateBR(invite.endDate)}` : ''}
              </Text>
            </View>
          )}

          <View style={styles.inviteCardActions}>
            <TouchableOpacity style={styles.inviteCardDeclineBtn} onPress={() => handleRespondInvite(false, invite)} activeOpacity={0.85}>
              <Icon name="close-circle-outline" size={15} color={theme?.danger || '#E74C3C'} />
              <Text style={styles.inviteCardDeclineText}>{t('Recusar')}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.inviteCardAcceptBtn} onPress={() => handleOpenInvite(invite)} activeOpacity={0.85}>
              <Icon name="checkmark-circle-outline" size={15} color={theme?.newText || '#2D3436'} />
              <Text style={styles.inviteCardAcceptText}>{t('Aceitar')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const currentList = getCurrentList();

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar
        barStyle={isDarkMode ? 'light-content' : 'dark-content'}
        backgroundColor={theme?.primary || '#F3D00F'}
        translucent={false}
      />

      {/* ViewShot oculto */}
      <View pointerEvents="none" style={styles.shareCaptureRoot}>
        <ViewShot ref={inviteCardRef} options={{ format: 'png', quality: 1, result: 'tmpfile', fileName: 'bibliotech-convite' }} style={styles.shareCaptureShot}>
          <View collapsable={false} style={styles.shareInviteCard}>
            <View style={styles.shareInviteHeader}>
              <Image source={APP_LOGO} style={styles.shareInviteLogo} resizeMode="contain" />
              <View style={styles.shareInviteHeaderText}>
                <Text style={styles.shareInviteAppName}>{APP_NAME}</Text>
                <Text style={styles.shareInviteAppTag}>{SHARE_CONFIG.INVITE_CARD_TAG}</Text>
              </View>
            </View>
            <View style={styles.shareInviteBadge}><Text style={styles.shareInviteBadgeText}>{t('Convite especial')}</Text></View>
            <Text style={styles.shareInviteTitle}>{SHARE_CONFIG.INVITE_CARD_TITLE}</Text>
            <Text style={styles.shareInviteDescription}>{SHARE_CONFIG.INVITE_CARD_DESCRIPTION}</Text>
            <View style={styles.shareInviteLinkBox}>
              <Text style={styles.shareInviteLinkLabel}>{t('Baixe o app')}</Text>
              <Text style={styles.shareInviteLink}>{APP_LINK}</Text>
            </View>
            <View style={styles.shareInviteFooter}>
              <Text style={styles.shareInviteFooterText}>{SHARE_CONFIG.INVITE_CARD_FOOTER} • v{APP_VERSION}</Text>
            </View>
          </View>
        </ViewShot>
      </View>

      {/* Top bar */}
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.iconBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Icon name="chevron-back" size={22} color={onPrimary} />
        </TouchableOpacity>
        <Text style={styles.topBarTitle}>{t('Desafios')}</Text>
        <TouchableOpacity style={styles.iconBtn} onPress={() => navigation.navigate('CreateChallenge')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Icon name="add" size={22} color={onPrimary} />
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContainer}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme?.primary || '#F3D00F'} />}
        showsVerticalScrollIndicator={false}
      >
        {/* Hero */}
        <View style={styles.heroCard}>
          <View style={styles.heroIconWrap}>
            <Icon name="trophy-outline" size={22} color={theme?.text || '#2D3436'} />
          </View>
          <View style={styles.heroTextWrap}>
            <Text style={styles.heroTitle}>{t('Participe dos desafios')}</Text>
            <Text style={styles.heroSubtitle}>{t('Acompanhe seus desafios, aceite convites e veja os que já foram concluídos.')}</Text>
          </View>
        </View>

        {/* Card de convite de amigos */}
        <View style={styles.inviteAppCard}>
          <Image source={APP_LOGO} style={styles.inviteLogo} resizeMode="contain" />
          <View style={styles.inviteAppContent}>
            <Text style={styles.inviteAppTitle}>{t('Convide amigos para o {{app}}', { app: APP_NAME })}</Text>
            <Text style={styles.inviteAppText}>{t('Compartilhe o app com seus amigos e chame mais pessoas para participar dos desafios.')}</Text>
            <Text style={styles.inviteAppLink} numberOfLines={1}>{APP_LINK}</Text>
            <Text style={styles.inviteAppVersion}>{t('Versão {{version}}', { version: APP_VERSION })}</Text>
          </View>
        </View>

        {/* Ações */}
        <View style={styles.actionsTopRow}>
          <TouchableOpacity style={styles.primaryActionButton} onPress={() => navigation.navigate('CreateChallenge')}>
            <Icon name="add-circle-outline" size={18} color={theme?.newText || '#2D3436'} />
            <Text style={styles.primaryActionButtonText}>{t('Novo desafio')}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.secondaryActionButton} onPress={handleInviteFriends}>
            <Icon name="share-social-outline" size={18} color={theme?.secondary || '#4E8CFF'} />
            <Text style={styles.secondaryActionButtonText}>{t('Convidar amigos')}</Text>
          </TouchableOpacity>
        </View>

        {/* Tabs */}
        <View style={styles.tabsContainer}>
          {[
            { key: 'myChallenges', label: t('Meus desafios') },
            { key: 'invites', label: t('Convites'), badge: invites.length },
            { key: 'finished', label: t('Finalizados') },
          ].map(tab => (
            <TouchableOpacity
              key={tab.key}
              style={[styles.tabButton, activeTab === tab.key && styles.activeTabButton]}
              onPress={() => setActiveTab(tab.key)}
            >
              <Text style={[styles.tabText, activeTab === tab.key && styles.activeTabText]}>
                {tab.label}
                {tab.badge > 0 ? <Text style={styles.tabBadge}> ({tab.badge})</Text> : null}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Lista */}
        {isLoading ? (
          <ActivityIndicator size="large" color={theme?.primary || '#F3D00F'} style={styles.loader} />
        ) : currentList.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Icon name="book-outline" size={48} color={theme?.label || '#B2BEC3'} />
            <Text style={styles.emptyTitle}>
              {activeTab === 'invites' ? t('Nenhum convite pendente') : t('Nenhum desafio encontrado')}
            </Text>
            <Text style={styles.emptyText}>
              {activeTab === 'invites'
                ? t('Quando alguém te convidar, o convite aparecerá aqui.')
                : t('Crie um novo desafio e convide seus amigos para participar.')}
            </Text>
          </View>
        ) : (
          <View style={styles.listContainer}>
            {activeTab === 'invites' ? currentList.map(renderInviteCard) : currentList.map(renderChallengeCard)}
          </View>
        )}
      </ScrollView>

      {/* Modal de convite */}
      <Modal visible={showInviteModal} animationType="slide" transparent onRequestClose={() => setShowInviteModal(false)}>
        <View style={styles.inviteOverlay}>
          <View style={styles.inviteSheet}>
            <View style={styles.inviteSheetHeader}>
              <Text style={styles.inviteSheetHeaderTitle}>{t('Convite para desafio')}</Text>
              <TouchableOpacity onPress={() => setShowInviteModal(false)} style={styles.iconBtn} disabled={respondingInvite}>
                <Icon name="close" size={20} color={theme?.text || '#2D3436'} />
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={styles.inviteSheetContent} showsVerticalScrollIndicator={false}>
              {activeInvite?.type === 'group_reading' && (
                <View style={styles.inviteCoverWrap}>
                  {activeInvite.bookCover
                    ? <Image source={{ uri: activeInvite.bookCover }} style={styles.inviteCover} resizeMode="cover" />
                    : <View style={[styles.inviteCover, styles.inviteCoverPlaceholder]}>
                      <Icon name="book-outline" size={40} color={theme?.textSecondary || '#636E72'} />
                    </View>}
                  {activeInvite.bookTitle ? <Text style={styles.inviteCoverTitle} numberOfLines={2}>{activeInvite.bookTitle}</Text> : null}
                  {activeInvite.bookAuthor ? <Text style={styles.inviteCoverAuthor} numberOfLines={1}>{activeInvite.bookAuthor}</Text> : null}
                </View>
              )}

              {activeInvite?.type !== 'group_reading' && (
                <View style={styles.inviteTrophyWrap}>
                  <Icon name="trophy-outline" size={52} color={theme?.primary || '#F3D00F'} />
                </View>
              )}

              <Text style={styles.inviteTitle}>{activeInvite?.title || t('Desafio sem título')}</Text>
              {activeInvite?.description
                ? <Text style={styles.inviteDescription}>{activeInvite.description}</Text>
                : null}

              <View style={styles.inviteMetaRow}>
                <View style={styles.inviteMetaItem}>
                  <Icon name="person-outline" size={15} color={theme?.textSecondary || '#636E72'} />
                  <Text style={styles.inviteMetaText}>{activeInvite?.creatorName || t('Desconhecido')}</Text>
                </View>
                {activeInvite?.startDate && (
                  <View style={styles.inviteMetaItem}>
                    <Icon name="calendar-outline" size={15} color={theme?.textSecondary || '#636E72'} />
                    <Text style={styles.inviteMetaText}>
                      {formatDateBR(activeInvite.startDate)}{activeInvite.endDate ? ` – ${formatDateBR(activeInvite.endDate)}` : ''}
                    </Text>
                  </View>
                )}
                <View style={styles.inviteMetaItem}>
                  <Icon name={activeInvite?.type === 'group_reading' ? 'book-outline' : 'layers-outline'} size={15} color={theme?.textSecondary || '#636E72'} />
                  <Text style={styles.inviteMetaText}>{activeInvite?.type === 'group_reading' ? t('Leitura em grupo') : t('Livros por mês')}</Text>
                </View>
              </View>

              {respondingInvite ? (
                <ActivityIndicator size="small" color={theme?.primary || '#F3D00F'} style={{ marginTop: 24 }} />
              ) : (
                <View style={styles.inviteActions}>
                  <TouchableOpacity style={styles.inviteDeclineBtn} onPress={() => handleRespondInvite(false)} activeOpacity={0.85}>
                    <Icon name="close-circle-outline" size={18} color={theme?.danger || '#E74C3C'} />
                    <Text style={styles.inviteDeclineText}>{t('Recusar')}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.inviteAcceptBtn} onPress={() => handleRespondInvite(true)} activeOpacity={0.85}>
                    <Icon name="checkmark-circle-outline" size={18} color={theme?.newText || '#2D3436'} />
                    <Text style={styles.inviteAcceptText}>{t('Aceitar')}</Text>
                  </TouchableOpacity>
                </View>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const createStyles = (theme, isDarkMode) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: theme?.bg || theme?.background || '#F8F9FA' },
    topBar: { height: 56, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: theme?.primary || '#F3D00F' },
    iconBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
    topBarTitle: { fontSize: 18, fontWeight: '700', color: theme?.newText || '#2D3436' },
    scrollContainer: { padding: 16, paddingBottom: 32 },

    heroCard: {
      flexDirection: 'row', alignItems: 'center',
      backgroundColor: theme?.card || '#FFFFFF',
      borderRadius: 16, padding: 16, marginBottom: 16,
      borderWidth: 1, borderColor: theme?.border || '#E0E0E0',
    },
    heroIconWrap: {
      width: 48, height: 48, borderRadius: 24,
      alignItems: 'center', justifyContent: 'center',
      backgroundColor: isDarkMode ? 'rgba(255,255,255,0.08)' : '#F1F3F5',
      marginRight: 12,
    },
    heroTextWrap: { flex: 1 },
    heroTitle: { fontSize: 16, fontWeight: '700', color: theme?.text || '#2D3436', marginBottom: 4 },
    heroSubtitle: { fontSize: 13, lineHeight: 19, color: theme?.textSecondary || '#636E72' },

    inviteAppCard: {
      flexDirection: 'row', alignItems: 'center',
      backgroundColor: theme?.card || '#FFFFFF',
      borderRadius: 16, padding: 16, marginBottom: 16,
      borderWidth: 1, borderColor: theme?.border || '#E0E0E0',
    },
    inviteLogo: { width: 56, height: 56, borderRadius: 14, marginRight: 14, backgroundColor: '#FFFFFF' },
    inviteAppContent: { flex: 1 },
    inviteAppTitle: { fontSize: 15, fontWeight: '700', color: theme?.text || '#2D3436', marginBottom: 4 },
    inviteAppText: { fontSize: 13, lineHeight: 18, color: theme?.textSecondary || '#636E72', marginBottom: 6 },
    inviteAppLink: { fontSize: 12, fontWeight: '700', color: theme?.secondary || '#4E8CFF', marginBottom: 4 },
    inviteAppVersion: { fontSize: 12, color: theme?.label || '#B2BEC3', fontWeight: '600' },

    actionsTopRow: { flexDirection: 'row', marginBottom: 16 },
    primaryActionButton: { flex: 1, height: 46, borderRadius: 12, backgroundColor: theme?.primary || '#F3D00F', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginRight: 6 },
    primaryActionButtonText: { fontSize: 14, fontWeight: '700', color: theme?.newText || '#2D3436', marginLeft: 8 },
    secondaryActionButton: { flex: 1, height: 46, borderRadius: 12, borderWidth: 1, borderColor: theme?.border || '#E0E0E0', backgroundColor: theme?.card || '#FFFFFF', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginLeft: 6 },
    secondaryActionButtonText: { fontSize: 14, fontWeight: '700', color: theme?.secondary || '#4E8CFF', marginLeft: 8 },

    tabsContainer: { flexDirection: 'row', backgroundColor: theme?.card || '#FFFFFF', borderRadius: 14, padding: 4, marginBottom: 16, borderWidth: 1, borderColor: theme?.border || '#E0E0E0' },
    tabButton: { flex: 1, paddingVertical: 10, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
    activeTabButton: { backgroundColor: theme?.primary || '#F3D00F' },
    tabText: { fontSize: 13, fontWeight: '600', color: theme?.textSecondary || '#636E72' },
    activeTabText: { color: theme?.newText || '#2D3436' },
    tabBadge: { fontSize: 12, fontWeight: '800', color: theme?.secondary || '#4E8CFF' },

    loader: { marginTop: 32 },
    emptyContainer: { alignItems: 'center', justifyContent: 'center', paddingVertical: 56, paddingHorizontal: 20 },
    emptyTitle: { fontSize: 16, fontWeight: '700', color: theme?.text || '#2D3436', marginTop: 12, marginBottom: 6, textAlign: 'center' },
    emptyText: { fontSize: 13, lineHeight: 19, color: theme?.textSecondary || '#636E72', textAlign: 'center' },
    listContainer: {},

    card: { backgroundColor: theme?.card || '#FFFFFF', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: theme?.border || '#E0E0E0', marginBottom: 14 },
    cardHeader: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 10 },
    cardCoverWrap: { marginRight: 12 },
    cardCover: { width: 52, height: 76, borderRadius: 8 },
    cardCoverPlaceholder: { backgroundColor: isDarkMode ? 'rgba(255,255,255,0.06)' : '#F1F3F5', justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: theme?.border || '#E0E0E0' },
    cardTitleBlock: { flex: 1, paddingRight: 10 },
    cardTitle: { fontSize: 16, fontWeight: '700', color: theme?.text || '#2D3436', marginBottom: 4 },
    cardSubtitle: { fontSize: 13, color: theme?.textSecondary || '#636E72', marginBottom: 2 },
    cardBookTitle: { fontSize: 12, color: theme?.secondary || '#4E8CFF', fontWeight: '600', marginTop: 2 },

    statusBadge: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999 },
    statusBadgeActive: { backgroundColor: 'rgba(40,167,69,0.12)' },
    statusBadgeFinished: { backgroundColor: 'rgba(78,140,255,0.12)' },
    statusBadgeCancelled: { backgroundColor: 'rgba(220,53,69,0.12)' },
    statusBadgeDraft: { backgroundColor: 'rgba(178,190,195,0.18)' },
    statusText: { fontSize: 12, fontWeight: '700', color: theme?.text || '#2D3436' },

    cardDescription: { fontSize: 13, lineHeight: 19, color: theme?.textSecondary || '#636E72', marginBottom: 12 },
    metaRow: { flexDirection: 'row', marginBottom: 14 },
    metaItem: { flexDirection: 'row', alignItems: 'center', flex: 1 },
    metaText: { fontSize: 12, color: theme?.textSecondary || '#636E72', marginLeft: 5 },

    progressWrapper: { marginBottom: 14 },
    progressHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
    progressLabel: { fontSize: 12, fontWeight: '600', color: theme?.textSecondary || '#636E72' },
    progressText: { fontSize: 12, fontWeight: '700', color: theme?.text || '#2D3436' },
    progressTrack: { height: 8, borderRadius: 999, backgroundColor: isDarkMode ? 'rgba(255,255,255,0.08)' : '#E9ECEF', overflow: 'hidden' },
    progressFill: { height: '100%', borderRadius: 999, backgroundColor: theme?.primary || '#F3D00F' },

    cardFooter: { flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, borderTopColor: theme?.border || '#E0E0E0', paddingTop: 12, gap: 10 },
    creatorRow: { flexDirection: 'row', alignItems: 'center', gap: 5, flex: 1, minWidth: 0 },
    creatorAvatar: { width: 22, height: 22, borderRadius: 11 },
    creatorAvatarFallback: { backgroundColor: isDarkMode ? 'rgba(255,255,255,0.08)' : '#F1F3F5', borderWidth: 1, borderColor: theme?.border || '#E0E0E0', justifyContent: 'center', alignItems: 'center' },
    creatorName: { fontSize: 12, fontWeight: '600', color: theme?.textSecondary || '#636E72', flex: 1 },
    participantsBlock: { alignItems: 'center', gap: 3 },
    avatarsRow: { flexDirection: 'row', alignItems: 'center' },
    avatarWrap: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: theme?.card || '#FFFFFF', overflow: 'hidden', backgroundColor: theme?.card || '#FFFFFF' },
    avatar: { width: '100%', height: '100%' },
    avatarFallback: { width: '100%', height: '100%', backgroundColor: isDarkMode ? 'rgba(255,255,255,0.12)' : '#E9ECEF', justifyContent: 'center', alignItems: 'center' },
    avatarInitial: { fontSize: 10, fontWeight: '700', color: theme?.textSecondary || '#636E72' },
    avatarExtra: { backgroundColor: isDarkMode ? 'rgba(255,255,255,0.14)' : '#DFE6E9', justifyContent: 'center', alignItems: 'center' },
    avatarExtraText: { fontSize: 9, fontWeight: '700', color: theme?.textSecondary || '#636E72' },
    participantsLabel: { fontSize: 10, color: theme?.textSecondary || '#636E72', fontWeight: '600' },
    shareIconBtn: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: isDarkMode ? 'rgba(78,140,255,0.12)' : 'rgba(78,140,255,0.08)' },

    inviteCard: { backgroundColor: theme?.card || '#FFFFFF', borderRadius: 16, padding: 14, borderWidth: 1, borderColor: theme?.border || '#E0E0E0', marginBottom: 14, flexDirection: 'row', alignItems: 'flex-start' },
    inviteCardCoverWrap: { marginRight: 12 },
    inviteCardCover: { width: 52, height: 76, borderRadius: 8 },
    inviteCardCoverPlaceholder: { backgroundColor: isDarkMode ? 'rgba(255,255,255,0.06)' : '#F1F3F5', justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: theme?.border || '#E0E0E0' },
    inviteCardContent: { flex: 1 },
    inviteCardTopRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 8 },
    inviteCardTitleWrap: { flex: 1, paddingRight: 8 },
    inviteCardTitle: { fontSize: 15, fontWeight: '700', color: theme?.text || '#2D3436', marginBottom: 3 },
    inviteCardType: { fontSize: 12, color: theme?.textSecondary || '#636E72', marginBottom: 2 },
    inviteCardBookTitle: { fontSize: 12, color: theme?.secondary || '#4E8CFF', fontWeight: '600' },
    invitePendingBadge: { backgroundColor: isDarkMode ? 'rgba(243,208,15,0.18)' : 'rgba(243,208,15,0.25)', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999 },
    invitePendingBadgeText: { fontSize: 11, fontWeight: '700', color: isDarkMode ? '#F3D00F' : '#8A7200' },
    inviteCardMeta: { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 4 },
    inviteCardMetaText: { fontSize: 12, color: theme?.textSecondary || '#636E72' },
    inviteCardActions: { flexDirection: 'row', gap: 8, marginTop: 10 },
    inviteCardDeclineBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingVertical: 8, borderRadius: 10, borderWidth: 1.5, borderColor: theme?.danger || '#E74C3C' },
    inviteCardDeclineText: { fontSize: 13, fontWeight: '700', color: theme?.danger || '#E74C3C' },
    inviteCardAcceptBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingVertical: 8, borderRadius: 10, backgroundColor: theme?.primary || '#F3D00F' },
    inviteCardAcceptText: { fontSize: 13, fontWeight: '700', color: theme?.newText || '#2D3436' },

    inviteOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
    inviteSheet: { backgroundColor: theme?.bg || theme?.background || '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '85%', paddingBottom: 32 },
    inviteSheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 20, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: theme?.border || '#E0E0E0' },
    inviteSheetHeaderTitle: { fontSize: 17, fontWeight: '800', color: theme?.text || '#2D3436' },
    inviteSheetContent: { padding: 20, alignItems: 'center' },
    inviteCoverWrap: { alignItems: 'center', marginBottom: 16 },
    inviteCover: { width: 110, height: 160, borderRadius: 12, backgroundColor: isDarkMode ? 'rgba(255,255,255,0.06)' : '#F1F3F5', marginBottom: 10, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.18, shadowRadius: 8, elevation: 6 },
    inviteCoverPlaceholder: { justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: theme?.border || '#E0E0E0' },
    inviteCoverTitle: { fontSize: 15, fontWeight: '700', color: theme?.text || '#2D3436', textAlign: 'center', marginBottom: 4, paddingHorizontal: 8 },
    inviteCoverAuthor: { fontSize: 13, color: theme?.textSecondary || '#636E72', textAlign: 'center' },
    inviteTrophyWrap: { marginBottom: 16, alignItems: 'center' },
    inviteTitle: { fontSize: 20, fontWeight: '800', color: theme?.text || '#2D3436', textAlign: 'center', marginBottom: 8 },
    inviteDescription: { fontSize: 14, color: theme?.textSecondary || '#636E72', textAlign: 'center', lineHeight: 20, marginBottom: 16, paddingHorizontal: 8 },
    inviteMetaRow: { width: '100%', gap: 8, marginBottom: 24 },
    inviteMetaItem: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: theme?.card || '#FFFFFF', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1, borderColor: theme?.border || '#E0E0E0' },
    inviteMetaText: { fontSize: 13, color: theme?.textSecondary || '#636E72', flex: 1 },
    inviteActions: { flexDirection: 'row', width: '100%', gap: 12 },
    inviteDeclineBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 14, borderRadius: 12, borderWidth: 1.5, borderColor: theme?.danger || '#E74C3C', backgroundColor: 'transparent' },
    inviteDeclineText: { fontSize: 15, fontWeight: '700', color: theme?.danger || '#E74C3C' },
    inviteAcceptBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 14, borderRadius: 12, backgroundColor: theme?.primary || '#F3D00F' },
    inviteAcceptText: { fontSize: 15, fontWeight: '700', color: theme?.newText || '#2D3436' },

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
  });

export default ChallengesHome;