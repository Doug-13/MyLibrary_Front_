import React, { useCallback, useContext, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  Image,
  StatusBar,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import Ionicons from 'react-native-vector-icons/Ionicons';
import axios from 'axios';

import { ThemeContext } from '../../../../context/ThemeContext.js';
import { AuthContext } from '../../../../context/AuthContext.js';
import { API_BASE_URL } from '../../../config/api.js';
import { useDarkMode } from '../../../hooks/useDarkMode.js';
import { t } from '../../../i18n';

const CARD_HEIGHT = 100;

// ── Detecta se o usuário já é membro da comunidade ───────────────────────────
// A API pode retornar membership de várias formas — cobrimos todas.
const resolveIsMember = (item, userMongoId) => {
  if (item?.isMember === true) return true;
  if (item?.membership && typeof item.membership === 'object') return true;
  if (item?.membership === true) return true;
  if (Array.isArray(item?.members) && userMongoId) {
    return item.members.some(m => {
      const id = m?.userId?._id || m?.userId || m?._id || m;
      return String(id) === String(userMongoId);
    });
  }
  return false;
};

const ExploreCommunities = () => {
  const navigation = useNavigation();
  const { theme } = useContext(ThemeContext);
  const isDarkMode = useDarkMode();
  const { userToken, userMongoId } = useContext(AuthContext);

  const [search, setSearch]           = useState('');
  const [communities, setCommunities] = useState([]);
  const [loading, setLoading]         = useState(true);
  const [refreshing, setRefreshing]   = useState(false);

  const inputTextColor = isDarkMode ? '#FFFFFF' : '#2D3436';

  const ui = useMemo(() => ({
    headerBorder:      isDarkMode ? '#3A3208'                : '#F6E68B',
    heroCard:          isDarkMode ? '#1C1600'                : '#FFF6B0',
    heroIconBg:        isDarkMode ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.75)',
    softBlue:          isDarkMode ? '#1E2C42'                : '#EEF4FF',
    whiteSoft:         isDarkMode ? 'rgba(255,255,255,0.10)' : '#FFFFFF',
    searchBg:          isDarkMode ? '#1A1A1A'                : '#FFFFFF',
    searchBorder:      isDarkMode ? '#3A3A3A'                : '#E0E0E0',
    heroTextPrimary:   isDarkMode ? '#FFFFFF'                : '#2D3436',
    heroTextSecondary: isDarkMode ? '#CCCCCC'                : '#636E72',
    memberBg:          isDarkMode ? '#0D1F18'                : '#ECFDF5',
    memberBorder:      isDarkMode ? '#1A4A35'                : '#A7F3D0',
    memberAccent:      '#0F6E56',
  }), [isDarkMode]);

  const onPrimary = '#2D3436';
  const styles    = useMemo(() => createStyles(theme, ui), [theme, ui]);

  const fetchCommunities = async (customSearch = '') => {
    try {
      const response = await axios.get(`${API_BASE_URL}/communities`, {
        params: { search: customSearch || undefined, limit: 30, page: 1, userId: userMongoId },
        headers: userToken ? { Authorization: `Bearer ${userToken}` } : undefined,
      });
      setCommunities(response?.data?.data || []);
    } catch (error) {
      console.log('Erro ao buscar comunidades:', error?.response?.data || error?.message);
      setCommunities([]);
    }
  };

  const loadInitial = async () => {
    try { setLoading(true); await fetchCommunities(search); }
    finally { setLoading(false); }
  };

  const onRefresh = async () => {
    try { setRefreshing(true); await fetchCommunities(search); }
    finally { setRefreshing(false); }
  };

  useFocusEffect(useCallback(() => { loadInitial(); }, []));

  const handleSearch = async () => {
    setLoading(true);
    await fetchCommunities(search);
    setLoading(false);
  };

  const getTypeLabel = type => ({ open: t('Aberta'), closed: t('Fechada'), private: t('Privada') }[type] || type);

  // ── Separa membros e não-membros ──────────────────────────────────────────
  const { memberCommunities, otherCommunities } = useMemo(() => {
    const member = [];
    const other  = [];
    communities.forEach(item => {
      if (resolveIsMember(item, userMongoId)) member.push(item);
      else other.push(item);
    });
    return { memberCommunities: member, otherCommunities: other };
  }, [communities, userMongoId]);

  // ── Card base ─────────────────────────────────────────────────────────────
  const renderCommunityCard = (item, isMember = false) => {
    const cardBg     = isMember ? ui.memberBg     : theme.card;
    const cardBorder = isMember ? ui.memberBorder : theme.border;

    return (
      <TouchableOpacity
        key={item._id}
        style={[styles.card, { backgroundColor: cardBg, borderColor: cardBorder }, isMember && styles.memberCard]}
        activeOpacity={0.92}
        onPress={() => navigation.navigate('CommunityDetail', { communityId: item._id })}
      >
        <View style={styles.cardRow}>

          {/* Imagem de capa */}
          <View style={styles.coverWrap}>
            {item.coverImage ? (
              <Image source={{ uri: item.coverImage }} style={styles.coverImage} resizeMode="cover" />
            ) : (
              <View style={[styles.coverPlaceholder, { backgroundColor: isMember ? `${ui.memberAccent}22` : ui.softBlue }]}>
                <Icon name="groups" size={28} color={isMember ? ui.memberAccent : (theme.secondary || '#4E8CFF')} />
              </View>
            )}

            {/* Badge de membro sobre a imagem */}
            {isMember && (
              <View style={styles.memberImageBadge}>
                <Ionicons name="checkmark" size={10} color="#FFFFFF" />
              </View>
            )}
          </View>

          {/* Conteúdo */}
          <View style={styles.cardContent}>
            <View style={styles.cardTopRow}>
              <Text style={[styles.cardTitle, { color: theme.text }]} numberOfLines={1}>
                {item.name}
              </Text>
              {isMember ? (
                <View style={[styles.memberBadge, { backgroundColor: `${ui.memberAccent}18`, borderColor: `${ui.memberAccent}44` }]}>
                  <Ionicons name="checkmark-circle" size={11} color={ui.memberAccent} />
                  <Text style={[styles.memberBadgeText, { color: ui.memberAccent }]}>{t('Membro')}</Text>
                </View>
              ) : (
                <View style={[styles.typeBadge, { backgroundColor: ui.whiteSoft }]}>
                  <Text style={[styles.typeBadgeText, { color: theme.textSecondary }]}>
                    {getTypeLabel(item.type)}
                  </Text>
                </View>
              )}
            </View>

            <Text style={[styles.cardDescription, { color: theme.textSecondary }]} numberOfLines={2}>
              {item.description || t('Sem descrição disponível.')}
            </Text>

            <View style={styles.cardMetaRow}>
              <View style={styles.metaItem}>
                <Ionicons name="people-outline" size={13} color={isMember ? ui.memberAccent : theme.textSecondary} />
                <Text style={[styles.metaText, { color: isMember ? ui.memberAccent : theme.textSecondary }]}>
                  {item.memberCount || 0} membros
                </Text>
              </View>
              {!!item.category && (
                <View style={styles.metaItem}>
                  <Ionicons name="book-outline" size={13} color={theme.textSecondary} />
                  <Text style={[styles.metaText, { color: theme.textSecondary }]} numberOfLines={1}>
                    {item.category}
                  </Text>
                </View>
              )}
            </View>
          </View>

          {/* Chevron */}
          <View style={styles.chevronWrap}>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={isMember ? ui.memberAccent : theme.textSecondary}
            />
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const HeaderBar = () => (
    <View style={[styles.header, { backgroundColor: theme.primary, borderBottomColor: ui.headerBorder }]}>
      <View style={styles.topBar}>
        <TouchableOpacity
          onPress={() => navigation.navigate('CommunitiesHome')}
          style={[styles.iconBtn, { backgroundColor: 'transparent' }]}
          accessibilityLabel={t('Voltar')}
        >
          <Ionicons name="chevron-back" size={22} color={onPrimary} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: onPrimary }]}>{t('Explorar')}</Text>
        <TouchableOpacity
          onPress={() => navigation.navigate('CommunitiesHome')}
          style={[styles.iconBtn, { backgroundColor: 'transparent' }]}
          accessibilityLabel={t('Ir para comunidades')}
        >
          <Ionicons name="home-outline" size={20} color={onPrimary} />
        </TouchableOpacity>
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
      <HeaderBar />

      <ScrollView
        style={[styles.container, { backgroundColor: theme.bg || theme.background }]}
        contentContainerStyle={styles.contentContainer}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        showsVerticalScrollIndicator={false}
      >
        {/* HERO CARD */}
        <View style={[styles.heroCard, { backgroundColor: ui.heroCard }]}>
          <View style={styles.heroHeader}>
            <View style={[styles.heroIconWrap, { backgroundColor: ui.heroIconBg }]}>
              <Icon name="travel-explore" size={24} color={ui.heroTextPrimary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.heroTitle, { color: ui.heroTextPrimary }]}>{t('Explorar comunidades')}</Text>
              <Text style={[styles.heroSubtitle, { color: ui.heroTextSecondary }]}>
                {t('Descubra clubes, leitores e espaços literários para acompanhar, participar e trocar experiências.')}
              </Text>
            </View>
          </View>

          {/* BUSCA */}
          <View style={styles.searchRow}>
            <View style={[styles.searchInputWrap, { backgroundColor: ui.searchBg, borderColor: ui.searchBorder }]}>
              <Ionicons name="search-outline" size={18} color={theme.textSecondary} />
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder={t('Buscar por nome ou categoria')}
                placeholderTextColor={theme.textSecondary}
                style={[styles.searchInput, { color: inputTextColor }]}
                returnKeyType="search"
                onSubmitEditing={handleSearch}
                keyboardAppearance={isDarkMode ? 'dark' : 'light'}
                selectionColor={isDarkMode ? '#FFD700' : '#2D3436'}
              />
            </View>
            <TouchableOpacity style={styles.searchButton} onPress={handleSearch} activeOpacity={0.9}>
              <Ionicons name="arrow-forward" size={18} color="#2D3436" />
            </TouchableOpacity>
          </View>
        </View>

        {communities.length === 0 ? (
          <View style={[styles.emptyCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <Ionicons name="people-circle-outline" size={42} color={theme.textSecondary} />
            <Text style={[styles.emptyTitle, { color: theme.text }]}>{t('Nenhuma comunidade encontrada')}</Text>
            <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
              {t('Tente outro termo de busca ou crie a primeira comunidade.')}
            </Text>
          </View>
        ) : (
          <>
            {/* ── SEÇÃO: comunidades que o usuário já participa ── */}
            {memberCommunities.length > 0 && (
              <>
                <View style={styles.sectionHeader}>
                  <View style={styles.sectionTitleRow}>
                    <View style={[styles.sectionDot, { backgroundColor: ui.memberAccent }]} />
                    <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('Suas comunidades')}</Text>
                    <View style={[styles.sectionCount, { backgroundColor: `${ui.memberAccent}18`, borderColor: `${ui.memberAccent}40` }]}>
                      <Text style={[styles.sectionCountText, { color: ui.memberAccent }]}>{memberCommunities.length}</Text>
                    </View>
                  </View>
                  <Text style={[styles.sectionSubtitle, { color: theme.textSecondary }]}>
                    {t('Comunidades das quais você já faz parte')}
                  </Text>
                </View>
                {memberCommunities.map(item => renderCommunityCard(item, true))}
              </>
            )}

            {/* ── SEÇÃO: outras comunidades ── */}
            {otherCommunities.length > 0 && (
              <>
                <View style={[styles.sectionHeader, memberCommunities.length > 0 && { marginTop: 8 }]}>
                  <View style={styles.sectionTitleRow}>
                    <View style={[styles.sectionDot, { backgroundColor: theme.textSecondary }]} />
                    <Text style={[styles.sectionTitle, { color: theme.text }]}>
                      {memberCommunities.length > 0 ? t('Outras comunidades') : t('Comunidades disponíveis')}
                    </Text>
                    <View style={[styles.sectionCount, { backgroundColor: isDarkMode ? '#2A2A2A' : '#F4F5F7', borderColor: theme.border }]}>
                      <Text style={[styles.sectionCountText, { color: theme.textSecondary }]}>{otherCommunities.length}</Text>
                    </View>
                  </View>
                  <Text style={[styles.sectionSubtitle, { color: theme.textSecondary }]}>
                    {memberCommunities.length > 0 ? t('Explore e entre em novas comunidades') : t('Visualize grupos de forma compacta e rápida')}
                  </Text>
                </View>
                {otherCommunities.map(item => renderCommunityCard(item, false))}
              </>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const createStyles = (theme, ui) =>
  StyleSheet.create({
    safeArea:         { flex: 1 },
    header:           { paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1 },
    topBar:           { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    headerTitle:      { flex: 1, textAlign: 'center', fontSize: 20, fontWeight: '800', marginHorizontal: 12 },
    iconBtn:          { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
    container:        { flex: 1 },
    contentContainer: { padding: 16, paddingBottom: 28 },
    centerState:      { flex: 1, alignItems: 'center', justifyContent: 'center' },

    heroCard:     { borderRadius: 20, padding: 18, marginBottom: 18, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 10, elevation: 2 },
    heroHeader:   { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 16 },
    heroIconWrap: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
    heroTitle:    { fontSize: 22, fontWeight: '800', marginBottom: 4 },
    heroSubtitle: { fontSize: 14, lineHeight: 20 },

    searchRow:       { flexDirection: 'row', gap: 10 },
    searchInputWrap: { flex: 1, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 14, paddingHorizontal: 12, minHeight: 48 },
    searchInput:     { flex: 1, marginLeft: 8, fontSize: 14 },
    searchButton:    { width: 48, height: 48, borderRadius: 14, backgroundColor: theme.primary || '#F3D00F', alignItems: 'center', justifyContent: 'center' },

    // Seção
    sectionHeader:    { marginBottom: 12 },
    sectionTitleRow:  { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
    sectionDot:       { width: 7, height: 7, borderRadius: 4 },
    sectionTitle:     { fontSize: 17, fontWeight: '800' },
    sectionCount:     { borderRadius: 999, borderWidth: 1, paddingHorizontal: 8, paddingVertical: 2 },
    sectionCountText: { fontSize: 11, fontWeight: '800' },
    sectionSubtitle:  { fontSize: 13, paddingLeft: 15 },

    // Card base
    card: {
      borderRadius: 16,
      borderWidth: 1,
      marginBottom: 10,
      overflow: 'hidden',
      height: CARD_HEIGHT,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.04,
      shadowRadius: 4,
      elevation: 2,
    },
    // Card membro — borda levemente mais espessa
    memberCard: {
      borderWidth: 1.5,
      elevation: 3,
    },
    cardRow:     { flexDirection: 'row', alignItems: 'stretch', height: CARD_HEIGHT },

    // Capa
    coverWrap:        { width: CARD_HEIGHT, height: CARD_HEIGHT, flexShrink: 0 },
    coverImage:       { width: CARD_HEIGHT, height: CARD_HEIGHT },
    coverPlaceholder: { width: CARD_HEIGHT, height: CARD_HEIGHT, alignItems: 'center', justifyContent: 'center' },

    // Badge de membro sobre a imagem (canto inferior esquerdo)
    memberImageBadge: {
      position: 'absolute',
      bottom: 6,
      right: 6,
      width: 18,
      height: 18,
      borderRadius: 9,
      backgroundColor: '#0F6E56',
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1.5,
      borderColor: '#FFFFFF',
    },

    cardContent:  { flex: 1, paddingVertical: 10, paddingHorizontal: 12, justifyContent: 'center' },
    cardTopRow:   { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },
    cardTitle:    { flex: 1, fontSize: 15, fontWeight: '800' },

    // Badge tipo (não-membro)
    typeBadge:     { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
    typeBadgeText: { fontSize: 11, fontWeight: '700' },

    // Badge membro
    memberBadge:     { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 999, borderWidth: 1 },
    memberBadgeText: { fontSize: 11, fontWeight: '700' },

    cardDescription: { fontSize: 12, lineHeight: 17, marginBottom: 6 },
    cardMetaRow:     { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    metaItem:        { flexDirection: 'row', alignItems: 'center', gap: 4, maxWidth: '55%' },
    metaText:        { fontSize: 11, fontWeight: '600', flexShrink: 1 },

    chevronWrap: { width: 26, alignItems: 'center', justifyContent: 'center', marginRight: 4 },

    emptyCard:  { borderRadius: 18, borderWidth: 1, padding: 22, alignItems: 'center', marginTop: 4 },
    emptyTitle: { marginTop: 10, fontSize: 16, fontWeight: '800', textAlign: 'center' },
    emptyText:  { marginTop: 6, textAlign: 'center', lineHeight: 20, fontSize: 13 },
  });

export default ExploreCommunities;