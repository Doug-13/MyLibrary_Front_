import React, { useCallback, useContext, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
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
import { t } from '../../../i18n';
import { useDarkMode } from '../../../hooks/useDarkMode.js'; // ✅

const MyCommunities = () => {
  const navigation = useNavigation();
  const { theme } = useContext(ThemeContext);   // ✅ sem isDarkMode
  const isDarkMode = useDarkMode();             // ✅ derivado corretamente
  const { userToken, userMongoId } = useContext(AuthContext);

  const [loading, setLoading]         = useState(true);
  const [refreshing, setRefreshing]   = useState(false);
  const [communities, setCommunities] = useState([]);

  const onPrimary    = '#2D3436';
  const headerBorder = isDarkMode ? '#3A3208'                : '#F6E68B';
  const heroBg       = isDarkMode ? '#1C1600'                : '#FFF6B0';
  const heroText     = isDarkMode ? '#FFFFFF'                : '#2D3436';
  const heroTextSub  = isDarkMode ? '#CCCCCC'                : '#636E72';
  const statCardBg   = isDarkMode ? '#2C2200'                : 'rgba(255,255,255,0.78)';
  const statBorder   = isDarkMode ? '#5A4A00'                : 'transparent';
  const heroIconBg   = isDarkMode ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.75)';
  const softBlue     = isDarkMode ? '#1E2C42'                : '#EEF4FF';
  const whiteSoft    = isDarkMode ? 'rgba(255,255,255,0.10)' : '#FFFFFF';

  const styles = useMemo(() => createStyles(theme), [theme]);

  const fetchMyCommunities = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/communities`, {
        params: { limit: 100, page: 1, userId: userMongoId },
        headers: { Authorization: `Bearer ${userToken}` },
      });
      const all = response?.data?.data || [];
      const mine = all.filter(item => {
        const ownerId =
          typeof item?.ownerId === 'string' ? item.ownerId : item?.ownerId?._id || item?.ownerId;
        return String(ownerId) === String(userMongoId) || !!item?.membership;
      });
      setCommunities(mine);
    } catch (error) {
      console.log('Erro ao buscar minhas comunidades:', error?.response?.data || error?.message);
      setCommunities([]);
    }
  };

  const load      = async () => { try { setLoading(true); await fetchMyCommunities(); } finally { setLoading(false); } };
  const onRefresh = async () => { try { setRefreshing(true); await fetchMyCommunities(); } finally { setRefreshing(false); } };

  useFocusEffect(useCallback(() => { load(); }, []));

  const getRoleLabel = item => {
    const ownerId =
      typeof item?.ownerId === 'string' ? item.ownerId : item?.ownerId?._id || item?.ownerId;
    if (String(ownerId) === String(userMongoId)) return t('Criador');
    if (item?.membership?.role === 'moderator') return t('Moderador');
    if (item?.membership?.role === 'member') return t('Membro');
    return t('Participante');
  };

  const Header = ({ showAdd = false }) => (
    <View style={[styles.header, { backgroundColor: theme.primary, borderBottomColor: headerBorder }]}>
      <View style={styles.heroRow}>
        <TouchableOpacity
          onPress={() => navigation.navigate('CommunitiesHome')}
          style={styles.iconBtn}
          accessibilityLabel={t('Voltar')}
        >
          <Ionicons name="chevron-back" size={22} color={onPrimary} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: onPrimary }]}>{t('Minhas comunidades')}</Text>
        {showAdd ? (
          <TouchableOpacity
            onPress={() => navigation.navigate('CreateCommunity')}
            style={styles.iconBtn}
            accessibilityLabel={t('Criar comunidade')}
          >
            <Ionicons name="add" size={22} color={onPrimary} />
          </TouchableOpacity>
        ) : (
          <View style={styles.iconBtn} />
        )}
      </View>
    </View>
  );

  if (loading) {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.bg || theme.background }]}>
        <StatusBar barStyle="dark-content" backgroundColor={theme.primary} translucent={false} />
        <Header />
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color={theme.primary || '#F3D00F'} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.bg || theme.background }]}>
      <StatusBar barStyle="dark-content" backgroundColor={theme.primary} translucent={false} />
      <Header showAdd />

      <ScrollView
        style={[styles.container, { backgroundColor: theme.bg || theme.background }]}
        contentContainerStyle={styles.contentContainer}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        showsVerticalScrollIndicator={false}
      >
        {/* HERO CARD */}
        <View style={[styles.heroCard, { backgroundColor: heroBg }]}>
          <View style={styles.heroHeader}>
            <View style={[styles.heroIconWrap, { backgroundColor: heroIconBg }]}>
              <Icon name="groups" size={24} color={heroText} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.heroTitle, { color: heroText }]}>{t('Seu espaço entre leitores')}</Text>
              <Text style={[styles.heroSubtitle, { color: heroTextSub }]}>
                {t('Acompanhe as comunidades em que você participa, administra ou criou no Bibliotech.')}
              </Text>
            </View>
          </View>

          <View style={styles.heroStatsRow}>
            {[
              { value: String(communities.length), label: t('comunidades') },
              { value: t('Leitura'), label: t('em grupo') },
              { value: t('Social'), label: t('conexão') },
            ].map(stat => (
              <View
                key={stat.label}
                style={[
                  styles.heroStatCard,
                  {
                    backgroundColor: statCardBg,
                    borderWidth: isDarkMode ? 1 : 0,
                    borderColor: statBorder,
                  },
                ]}
              >
                <Text style={[styles.heroStatValue, { color: heroText }]}>{stat.value}</Text>
                <Text style={[styles.heroStatLabel, { color: heroTextSub }]}>{stat.label}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* SEÇÃO */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('Comunidades em que você está')}</Text>
          <Text style={[styles.sectionSubtitle, { color: theme.textSecondary }]}>
            {t('Entre, acompanhe e gerencie seus grupos literários')}
          </Text>
        </View>

        {/* LISTA */}
        {communities.length === 0 ? (
          <View style={[styles.emptyCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <Ionicons name="library-outline" size={42} color={theme.textSecondary} />
            <Text style={[styles.emptyTitle, { color: theme.text }]}>
              {t('Você ainda não participa de comunidades')}
            </Text>
            <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
              {t('Explore comunidades literárias ou crie a sua própria.')}
            </Text>
            <TouchableOpacity
              style={[styles.primaryButton, { backgroundColor: theme.primary || '#F3D00F' }]}
              onPress={() => navigation.navigate('ExploreCommunities')}
              activeOpacity={0.9}
            >
              <Text style={styles.primaryButtonText}>{t('Explorar comunidades')}</Text>
            </TouchableOpacity>
          </View>
        ) : (
          communities.map(item => (
            <TouchableOpacity
              key={item._id}
              style={[styles.communityCard, { backgroundColor: theme.card, borderColor: theme.border }]}
              activeOpacity={0.92}
              onPress={() => navigation.navigate('CommunityDetail', { communityId: item._id })}
            >
              {/* ── IMAGEM PEQUENA À ESQUERDA ── */}
              <View style={styles.coverWrap}>
                {item.coverImage ? (
                  <Image source={{ uri: item.coverImage }} style={styles.coverImage} />
                ) : (
                  <View style={[styles.coverFallback, { backgroundColor: softBlue }]}>
                    <Icon name="menu-book" size={22} color={theme.secondary || '#4E8CFF'} />
                  </View>
                )}
              </View>

              {/* ── CONTEÚDO À DIREITA ── */}
              <View style={styles.communityContent}>
                <View style={styles.communityTopRow}>
                  <Text style={[styles.cardTitle, { color: theme.text }]} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <View style={[styles.roleBadge, { backgroundColor: whiteSoft }]}>
                    <Text style={[styles.roleBadgeText, { color: theme.textSecondary }]}>
                      {getRoleLabel(item)}
                    </Text>
                  </View>
                </View>

                {!!item.description && (
                  <Text style={[styles.cardDescription, { color: theme.textSecondary }]} numberOfLines={2}>
                    {item.description}
                  </Text>
                )}

                <View style={styles.communityFooter}>
                  <View style={styles.footerMeta}>
                    <Icon name="groups" size={12} color={theme.textSecondary} />
                    <Text style={[styles.footerMetaText, { color: theme.textSecondary }]}>
                      {item.memberCount || 0} membros
                    </Text>
                  </View>
                  {!!item.category && (
                    <View style={styles.footerMeta}>
                      <Icon name="sell" size={12} color={theme.textSecondary} />
                      <Text style={[styles.footerMetaText, { color: theme.textSecondary }]} numberOfLines={1}>
                        {item.category}
                      </Text>
                    </View>
                  )}
                </View>
              </View>

              {/* ── CHEVRON ── */}
              <Ionicons name="chevron-forward" size={18} color={theme.textSecondary} style={styles.chevron} />
            </TouchableOpacity>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const createStyles = theme =>
  StyleSheet.create({
    safeArea:          { flex: 1 },
    header:            { paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1 },
    heroRow:           { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    headerTitle:       { flex: 1, textAlign: 'center', fontSize: 20, fontWeight: '800', marginHorizontal: 12 },
    iconBtn:           { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
    container:         { flex: 1 },
    contentContainer:  { padding: 16, paddingBottom: 28 },
    centerState:       { flex: 1, alignItems: 'center', justifyContent: 'center' },
    heroCard: {
      borderRadius: 20, padding: 18, marginBottom: 18,
      shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 10, elevation: 2,
    },
    heroHeader:        { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 18 },
    heroIconWrap:      { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
    heroTitle:         { fontSize: 22, fontWeight: '800', marginBottom: 4 },
    heroSubtitle:      { fontSize: 14, lineHeight: 20 },
    heroStatsRow:      { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
    heroStatCard:      { flex: 1, borderRadius: 14, paddingVertical: 14, paddingHorizontal: 10, alignItems: 'center' },
    heroStatValue:     { fontSize: 18, fontWeight: '800', marginBottom: 4 },
    heroStatLabel:     { fontSize: 12, textAlign: 'center' },
    sectionHeader:     { marginBottom: 12 },
    sectionTitle:      { fontSize: 18, fontWeight: '800', marginBottom: 4 },
    sectionSubtitle:   { fontSize: 13 },
    emptyCard:         { borderRadius: 18, borderWidth: 1, padding: 22, alignItems: 'center', marginTop: 4 },
    emptyTitle:        { marginTop: 10, fontSize: 16, fontWeight: '800', textAlign: 'center' },
    emptyText:         { marginTop: 6, textAlign: 'center', lineHeight: 20, fontSize: 13 },
    primaryButton:     { marginTop: 16, borderRadius: 14, paddingHorizontal: 18, paddingVertical: 13 },
    primaryButtonText: { color: '#2D3436', fontWeight: '800', fontSize: 14 },

    // ── Card horizontal compacto ──
    communityCard: {
      flexDirection: 'row',
      alignItems: 'center',
      borderRadius: 16,
      borderWidth: 1,
      marginBottom: 10,
      overflow: 'hidden',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.04,
      shadowRadius: 4,
      elevation: 2,
    },
    coverWrap: {
      width: 80,
      height: 80,
    },
    coverImage: {
      width: '100%',
      height: '100%',
    },
    coverFallback: {
      width: '100%',
      height: '100%',
      alignItems: 'center',
      justifyContent: 'center',
    },
    communityContent:  { flex: 1, paddingVertical: 10, paddingHorizontal: 12 },
    communityTopRow:   { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 4 },
    cardTitle:         { flex: 1, fontSize: 14, fontWeight: '800' },
    roleBadge:         { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 4 },
    roleBadgeText:     { fontSize: 10, fontWeight: '700' },
    cardDescription:   { fontSize: 12, lineHeight: 17, marginBottom: 6 },
    communityFooter:   { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
    footerMeta:        { flexDirection: 'row', alignItems: 'center', gap: 4 },
    footerMetaText:    { fontSize: 11, fontWeight: '600' },
    chevron:           { paddingRight: 10 },
  });

export default MyCommunities;