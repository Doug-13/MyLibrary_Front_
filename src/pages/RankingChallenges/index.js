import React, { useMemo, useState, useContext, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  StatusBar,
  TouchableOpacity,
  ActivityIndicator,
  Image,
  RefreshControl,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect, useRoute } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import axios from 'axios';

import { ThemeContext } from '../../../context/ThemeContext.js';
import { AuthContext } from '../../../context/AuthContext.js';
import { API_BASE_URL } from '../../config/api.js';
import { t, getLocale } from '../../i18n';

const INITIAL_RANKING_LIMIT = 10;
const FULL_RANKING_LIMIT = 100;
const DAILY_READING_GOAL = 20;

function getOrdinal(index) {
  if (index === 0) return '1º';
  if (index === 1) return '2º';
  return '3º';
}

function ProgressBar({ value, theme }) {
  return (
    <View style={[styles.progressTrack, { backgroundColor: theme.border }]}>
      <View
        style={[
          styles.progressFill,
          {
            width: `${Math.min(Math.max(value, 0), 100)}%`,
            backgroundColor: theme.secondary,
          },
        ]}
      />
    </View>
  );
}

function AvatarCircle({ item, theme, size = 56, textSize = 22, borderColor, fallbackBg }) {
  const name = item?.name || 'U';
  const photo = item?.photo || null;

  if (photo) {
    return (
      <Image
        source={{ uri: photo }}
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: 2,
          borderColor,
          backgroundColor: theme.card,
        }}
      />
    );
  }

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        borderWidth: 2,
        borderColor,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: fallbackBg || theme.card,
      }}
    >
      <Text style={{ fontSize: textSize, fontWeight: '800', color: theme.text }}>
        {name.charAt(0).toUpperCase()}
      </Text>
    </View>
  );
}

export default function RankingChallengesScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const { theme } = useContext(ThemeContext);
  const { userMongoId } = useContext(AuthContext);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();

  const isCompact = width < 380;
  const isVeryCompact = width < 350;

  const isDark = useMemo(() => {
    const bg = String(theme?.bg || '').toLowerCase();
    const card = String(theme?.card || '').toLowerCase();
    const text = String(theme?.text || '').toLowerCase();
    return bg === '#121212' || card === '#1e1e1e' || text === '#ffffff';
  }, [theme]);

  const handleOpenTopUser = useCallback(
    userId => {
      navigation.navigate('RankingUserDetail', {
        userId,
        returnRouteName: route.name,
      });
    },
    [navigation, route.name],
  );

  const handleOpenRankingUser = useCallback(
    userId => {
      navigation.navigate('RankingUserDetail', {
        userId,
        returnRouteName: route.name,
      });
    },
    [navigation, route.name],
  );

  const [activeTab, setActiveTab] = useState('ranking');
  const [period, setPeriod] = useState('monthly');
  const [summary, setSummary] = useState(null);
  const [rankingData, setRankingData] = useState([]);
  const [totalRankingCount, setTotalRankingCount] = useState(0);
  const [isShowingFullRanking, setIsShowingFullRanking] = useState(false);
  const [readingMeter, setReadingMeter] = useState({ totalPages: 0, entries: 0, logs: [] });
  const [recentReadingLogs, setRecentReadingLogs] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [rankingLoading, setRankingLoading] = useState(false);
  const [loadingMoreRanking, setLoadingMoreRanking] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const ui = useMemo(
    () => ({
      onPrimary: theme.newText || '#2D3436',
      onPrimaryMuted: isDark ? 'rgba(30,30,30,0.72)' : 'rgba(45,52,54,0.72)',
      headerBorder: isDark ? '#5D4F12' : '#F6E68B',
      heroCard: isDark ? '#E8DD96' : '#FFF6B0',
      heroStatCard: isDark ? 'rgba(255,255,255,0.35)' : 'rgba(255,255,255,0.78)',
      heroIconBg: isDark ? 'rgba(255,255,255,0.40)' : 'rgba(255,255,255,0.75)',
      listRowBg: 'transparent',
      currentRow: isDark ? '#2B2613' : '#FFFBE5',
      currentRowBorder: theme.primary,
      currentRowText: isDark ? '#FFFFFF' : '#2D3436',
      currentRowSubtext: isDark ? '#D9C97F' : '#636E72',
      currentRowValue: theme.primary,
      featuredCard: isDark ? '#221E10' : '#FFFBE5',
      featuredBorder: isDark ? '#594A14' : '#F7E38F',
      softBlue: isDark ? '#1C2A3B' : '#EEF4FF',
      softChip: isDark ? '#2A2A2A' : '#F2F4F5',
      whiteSoft: isDark ? 'rgba(255,255,255,0.07)' : '#FFFFFF',
      avatarFallback: isDark ? '#2B2B2B' : '#F8F9FA',
      medalGold: '#F3D00F',
      medalSilver: '#D9DDE3',
      medalBronze: '#D7A36A',
    }),
    [isDark, theme],
  );

  const currentUserIndex = useMemo(
    () => rankingData.findIndex(item => item.isCurrentUser),
    [rankingData],
  );

  const currentUser = useMemo(
    () => rankingData.find(item => item.isCurrentUser),
    [rankingData],
  );

  const topThree = useMemo(() => rankingData.slice(0, 3), [rankingData]);

  const canShowMoreButton = useMemo(
    () => !isShowingFullRanking && totalRankingCount > rankingData.length,
    [isShowingFullRanking, totalRankingCount, rankingData.length],
  );

  const getMedalColor = useCallback(
    index => {
      if (index === 0) return ui.medalGold;
      if (index === 1) return ui.medalSilver;
      return ui.medalBronze;
    },
    [ui],
  );

  const getTrendIcon = useCallback(
    trend => {
      if (trend === 'up') return { name: 'trending-up', color: theme.success };
      if (trend === 'down') return { name: 'trending-down', color: theme.error };
      return { name: 'trending-flat', color: theme.label };
    },
    [theme],
  );

  const mapRanking = useCallback(
    rankingResponse => {
      const ranking = Array.isArray(rankingResponse?.ranking) ? rankingResponse.ranking : [];

      return ranking.map((item, index) => ({
        id: String(item.userId),
        userId: String(item.userId),
        name: item.name || t('Usuário'),
        username: item.username ? `@${String(item.username).replace(/^@/, '')}` : '',
        photo: item.photo || null,
        value: item.points || 0,
        booksCompleted: item.booksCompleted || 0,
        pagesRead: item.pagesRead || 0,
        trend: index === 0 ? 'up' : 'same',
        isCurrentUser: String(item.userId) === String(userMongoId),
      }));
    },
    [userMongoId],
  );

  const mapTodayReading = useCallback(
    data => ({
      totalPages: Number(data?.totalPages || 0),
      entries: Number(data?.entries || 0),
      logs: Array.isArray(data?.logs) ? data.logs : [],
    }),
    [],
  );

  const mapRecentReadingLogs = useCallback(data => {
    const logs = Array.isArray(data) ? data : [];
    return logs.slice(0, 7).map(item => ({
      id: String(item._id || item.id),
      bookId: String(item.bookId || ''),
      pagesRead: Number(item.pagesRead || 0),
      previousPage: Number(item.previousPage || 0),
      currentPage: Number(item.currentPage || 0),
      readAt: item.readAt,
      note: item.note || '',
    }));
  }, []);

  const fetchRanking = useCallback(
    async ({ selectedPeriod, limit }) => {
      const rankingRes = await axios.get(
        `${API_BASE_URL}/gamification/ranking/${userMongoId}`,
        { params: { period: selectedPeriod, limit } },
      );

      const mapped = mapRanking(rankingRes.data);
      const total =
        rankingRes?.data?.total ??
        rankingRes?.data?.totalUsers ??
        rankingRes?.data?.count ??
        mapped.length;

      return { ranking: mapped, total };
    },
    [userMongoId, mapRanking],
  );

  const fetchInitialData = useCallback(async () => {
    try {
      setIsLoading(true);
      setIsShowingFullRanking(false);

      const [summaryRes, rankingResult, todayReadingRes, allReadingRes] = await Promise.all([
        axios.get(`${API_BASE_URL}/gamification/summary/${userMongoId}`),
        fetchRanking({ selectedPeriod: period, limit: INITIAL_RANKING_LIMIT }),
        axios.get(`${API_BASE_URL}/reading-progress/user/${userMongoId}/today`),
        axios.get(`${API_BASE_URL}/reading-progress/user/${userMongoId}`),
      ]);

      setSummary(summaryRes.data || null);
      setRankingData(rankingResult.ranking);
      setTotalRankingCount(rankingResult.total);
      setReadingMeter(mapTodayReading(todayReadingRes.data));
      setRecentReadingLogs(mapRecentReadingLogs(allReadingRes.data));
    } catch (error) {
      console.error('Erro ao carregar ranking:', error?.response?.data || error.message);
    } finally {
      setIsLoading(false);
    }
  }, [userMongoId, period, fetchRanking, mapTodayReading, mapRecentReadingLogs]);

  const fetchRankingOnly = useCallback(
    async selectedPeriod => {
      try {
        setRankingLoading(true);
        setIsShowingFullRanking(false);

        const rankingResult = await fetchRanking({
          selectedPeriod,
          limit: INITIAL_RANKING_LIMIT,
        });

        setRankingData(rankingResult.ranking);
        setTotalRankingCount(rankingResult.total);
      } catch (error) {
        console.error('Erro ao carregar ranking:', error?.response?.data || error.message);
      } finally {
        setRankingLoading(false);
      }
    },
    [fetchRanking],
  );

  const handleLoadMoreRanking = useCallback(async () => {
    try {
      setLoadingMoreRanking(true);

      const rankingResult = await fetchRanking({
        selectedPeriod: period,
        limit: FULL_RANKING_LIMIT,
      });

      setRankingData(rankingResult.ranking);
      setTotalRankingCount(rankingResult.total);
      setIsShowingFullRanking(true);
    } catch (error) {
      console.error('Erro ao carregar mais:', error?.response?.data || error.message);
    } finally {
      setLoadingMoreRanking(false);
    }
  }, [fetchRanking, period]);

  const onRefresh = useCallback(async () => {
    try {
      setRefreshing(true);
      await fetchInitialData();
    } finally {
      setRefreshing(false);
    }
  }, [fetchInitialData]);

  useFocusEffect(
    useCallback(() => {
      fetchInitialData();
    }, [fetchInitialData]),
  );

  const handleChangePeriod = useCallback(
    async newPeriod => {
      if (newPeriod === period) return;
      setPeriod(newPeriod);
      await fetchRankingOnly(newPeriod);
    },
    [period, fetchRankingOnly],
  );

  const Header = (
    <View
      style={[
        styles.header,
        {
          backgroundColor: theme.primary || '#F3D00F',
          borderBottomColor: ui.headerBorder,
        },
      ]}
    >
      <TouchableOpacity
        onPress={() => navigation.goBack()}
        style={styles.iconBtn}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        accessibilityLabel={t('Voltar')}
      >
        <Icon name="arrow-back" size={22} color={ui.onPrimary} />
      </TouchableOpacity>

      <View style={{ flex: 1, alignItems: 'center' }}>
        <Text style={styles.headerTitle}>{t('Ranking')}</Text>
        <Text style={styles.headerSub}>{t('Classificação · Leiturômetro')}</Text>
      </View>

      <View style={styles.iconBtn} />
    </View>
  );

  if (isLoading) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: theme.primary || '#F3D00F' }} edges={['top']}>
        <StatusBar barStyle="dark-content" backgroundColor={theme.primary || '#F3D00F'} translucent={false} />
        <SafeAreaView style={{ flex: 1, backgroundColor: theme.bg }} edges={['bottom']}>
          {Header}
          <View style={styles.loaderWrap}>
            <ActivityIndicator size="large" color={theme.primary} />
          </View>
        </SafeAreaView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.primary || '#F3D00F' }} edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor={theme.primary || '#F3D00F'} translucent={false} />

      <SafeAreaView style={{ flex: 1, backgroundColor: theme.bg }} edges={['bottom']}>
        {Header}

        <ScrollView
          style={{ flex: 1, backgroundColor: theme.bg }}
          contentContainerStyle={[styles.contentContainer, { paddingBottom: Math.max(28, insets.bottom + 28) }]}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={theme.primary}
              colors={[theme.primary]}
            />
          }
        >
          <View
            style={[
              styles.heroCard,
              {
                backgroundColor: ui.heroCard,
                borderColor: isDark ? '#C5B54E' : 'transparent',
                borderWidth: isDark ? 1 : 0,
              },
            ]}
          >
            <View style={styles.heroHeader}>
              <View style={[styles.heroIconWrap, { backgroundColor: ui.heroIconBg }]}>
                <Icon name="emoji-events" size={24} color={ui.onPrimary} />
              </View>

              <View style={{ flex: 1 }}>
                <Text style={[styles.heroTitle, { color: ui.onPrimary }]}>{t('Ranking & Leiturômetro')}</Text>
                <Text style={[styles.heroSubtitle, { color: ui.onPrimaryMuted }]}>
                  {t('Acompanhe sua evolução, compare com amigos e monitore sua leitura diária.')}
                </Text>
              </View>
            </View>

            <View style={styles.heroStatsRow}>
              <View style={[styles.heroStatCard, { backgroundColor: ui.heroStatCard }]}>
                <Text style={[styles.heroStatValue, { color: ui.onPrimary }]}>
                  {currentUserIndex >= 0 ? `${currentUserIndex + 1}º` : '-'}
                </Text>
                <Text style={[styles.heroStatLabel, { color: ui.onPrimaryMuted }]}>{t('Sua posição')}</Text>
              </View>

              <View style={[styles.heroStatCard, { backgroundColor: ui.heroStatCard }]}>
                <Text style={[styles.heroStatValue, { color: ui.onPrimary }]}>
                  {summary?.points ?? currentUser?.value ?? 0}
                </Text>
                <Text style={[styles.heroStatLabel, { color: ui.onPrimaryMuted }]}>{t('Pontos')}</Text>
              </View>

              <View style={[styles.heroStatCard, { backgroundColor: ui.heroStatCard }]}>
                <Text style={[styles.heroStatValue, { color: ui.onPrimary }]}>
                  {readingMeter.totalPages ?? 0}
                </Text>
                <Text style={[styles.heroStatLabel, { color: ui.onPrimaryMuted }]}>{t('Páginas hoje')}</Text>
              </View>
            </View>
          </View>

          <View style={[styles.tabContainer, { backgroundColor: theme.card, borderColor: theme.border }]}>
            {[
              { key: 'ranking', label: 'Ranking', icon: 'leaderboard' },
              { key: 'readingMeter', label: 'Leiturômetro', icon: 'local-fire-department' },
            ].map(tab => (
              <Pressable
                key={tab.key}
                style={[styles.tabButton, activeTab === tab.key && { backgroundColor: theme.primary }]}
                onPress={() => setActiveTab(tab.key)}
              >
                <Icon
                  name={tab.icon}
                  size={18}
                  color={activeTab === tab.key ? theme.newText : theme.textSecondary}
                />
                <Text
                  style={[
                    styles.tabText,
                    { color: theme.textSecondary },
                    activeTab === tab.key && { color: theme.newText },
                  ]}
                >
                  {t(tab.label)}
                </Text>
              </Pressable>
            ))}
          </View>

          {activeTab === 'ranking' ? (
            <>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
                {[
                  { key: 'weekly', label: 'Semanal' },
                  { key: 'monthly', label: 'Mensal' },
                  { key: 'all', label: 'Geral' },
                ].map(item => {
                  const isActive = period === item.key;

                  return (
                    <Pressable
                      key={item.key}
                      style={[
                        styles.filterChip,
                        {
                          backgroundColor: isDark ? '#1A1A1A' : theme.card,
                          borderColor: isDark ? '#343434' : theme.border,
                        },
                        isActive && {
                          backgroundColor: theme.secondary,
                          borderColor: theme.secondary,
                        },
                      ]}
                      onPress={() => handleChangePeriod(item.key)}
                    >
                      <Text
                        style={[
                          styles.filterChipText,
                          { color: isDark ? '#D6D6D6' : theme.textSecondary },
                          isActive && { color: '#FFFFFF' },
                        ]}
                      >
                        {t(item.label)}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              {rankingLoading && (
                <ActivityIndicator size="small" color={theme.primary} style={{ marginBottom: 16 }} />
              )}

              <View style={styles.sectionHeader}>
                <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('Top 3 leitores')}</Text>
                <Text style={[styles.sectionSubtitle, { color: theme.textSecondary }]}>
                  {t('Baseado nos pontos do período selecionado')}
                </Text>
              </View>

              <View style={[styles.topThreeRow, isCompact && styles.topThreeRowCompact]}>
                {topThree.map((user, index) => (
                  <TouchableOpacity
                    key={user.id}
                    activeOpacity={0.9}
                    onPress={() => handleOpenTopUser(user.userId)}
                    style={[
                      styles.topCard,
                      isCompact && styles.topCardCompact,
                      {
                        backgroundColor: theme.card,
                        borderColor: isDark ? '#343434' : theme.border,
                      },
                      index === 0 && styles.topCardFirst,
                      user.isCurrentUser && {
                        borderColor: theme.primary,
                        borderWidth: 2,
                      },
                    ]}
                  >
                    <View style={[styles.medalBadge, { backgroundColor: getMedalColor(index) }]}>
                      <Text style={[styles.medalBadgeText, { color: '#2D3436' }]}>
                        {getOrdinal(index)}
                      </Text>
                    </View>

                    <AvatarCircle
                      item={user}
                      theme={theme}
                      size={56}
                      textSize={22}
                      borderColor={theme.border}
                      fallbackBg={ui.avatarFallback}
                    />

                    <Text style={[styles.topUserName, { color: theme.text }]} numberOfLines={1}>
                      {user.name}
                    </Text>

                    <Text style={[styles.topUsername, { color: theme.label }]} numberOfLines={1}>
                      {user.username || ' '}
                    </Text>

                    <Text style={[styles.topScore, { color: theme.text }]}>{user.value}</Text>
                    <Text style={[styles.topScoreLabel, { color: theme.textSecondary }]}>{t('pontos')}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <View style={styles.sectionHeader}>
                <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('Classificação')}</Text>
                <Text style={[styles.sectionSubtitle, { color: theme.textSecondary }]}>
                  {isShowingFullRanking
                    ? t('Lista completa de leitores')
                    : t('Mostrando os {{count}} primeiros usuários', { count: rankingData.length })}
                </Text>
              </View>

              <View
                style={[
                  styles.listCard,
                  {
                    backgroundColor: theme.card,
                    borderColor: theme.border,
                  },
                ]}
              >
                {rankingData.map((item, index) => {
                  const trend = getTrendIcon(item.trend);
                  const isCurrent = item.isCurrentUser;

                  return (
                    <TouchableOpacity
                      key={item.id}
                      style={[
                        styles.rankRow,
                        isCompact && styles.rankRowCompact,
                        {
                          backgroundColor: isCurrent ? ui.currentRow : ui.listRowBg,
                          borderLeftWidth: isCurrent ? 3 : 0,
                          borderLeftColor: isCurrent ? ui.currentRowBorder : 'transparent',
                        },
                        index !== rankingData.length - 1 && {
                          borderBottomWidth: 1,
                          borderBottomColor: theme.border,
                        },
                      ]}
                      activeOpacity={0.9}
                      onPress={() => handleOpenRankingUser(item.userId)}
                    >
                      <View style={styles.rankLeft}>
                        <View style={styles.rankPositionWrap}>
                          <Text
                            style={[
                              styles.rankPosition,
                              { color: isCurrent ? ui.currentRowText : theme.text },
                            ]}
                          >
                            {index + 1}
                          </Text>
                        </View>

                        <View style={styles.rankAvatarSmallWrap}>
                          {item.photo ? (
                            <Image
                              source={{ uri: item.photo }}
                              style={[
                                styles.rankAvatarSmallImage,
                                {
                                  borderColor: isCurrent ? ui.currentRowBorder : theme.border,
                                  backgroundColor: theme.card,
                                },
                              ]}
                            />
                          ) : (
                            <View
                              style={[
                                styles.rankAvatarSmall,
                                {
                                  backgroundColor: isCurrent ? 'rgba(255,255,255,0.10)' : ui.softBlue,
                                  borderColor: isCurrent ? ui.currentRowBorder : theme.border,
                                },
                              ]}
                            >
                              <Text
                                style={[
                                  styles.rankAvatarSmallText,
                                  { color: isCurrent ? ui.currentRowText : theme.text },
                                ]}
                              >
                                {item.name.charAt(0)}
                              </Text>
                            </View>
                          )}
                        </View>

                        <View style={styles.rankTextWrap}>
                          <View style={styles.rankNameRow}>
                            <Text
                              style={[
                                styles.rankName,
                                { color: isCurrent ? ui.currentRowText : theme.text },
                              ]}
                              numberOfLines={1}
                            >
                              {item.name}
                            </Text>

                            {isCurrent ? (
                              <View style={styles.youBadge}>
                                <Text style={styles.youBadgeText}>{t('Você')}</Text>
                              </View>
                            ) : null}
                          </View>

                          <Text
                            style={[
                              styles.rankUsername,
                              { color: isCurrent ? ui.currentRowSubtext : theme.label },
                            ]}
                            numberOfLines={1}
                          >
                            {item.username || t('Pontuação geral')}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.rankRight}>
                        <Icon
                          name={trend.name}
                          size={18}
                          color={isCurrent ? ui.currentRowValue : trend.color}
                        />
                        <Text
                          style={[
                            styles.rankValue,
                            { color: isCurrent ? ui.currentRowValue : theme.text },
                          ]}
                        >
                          {item.value}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {canShowMoreButton && (
                <TouchableOpacity
                  style={[styles.loadMoreButton, { backgroundColor: theme.card, borderColor: theme.border }]}
                  onPress={handleLoadMoreRanking}
                  activeOpacity={0.85}
                  disabled={loadingMoreRanking}
                >
                  {loadingMoreRanking ? (
                    <ActivityIndicator size="small" color={theme.primary} />
                  ) : (
                    <>
                      <Icon name="add" size={20} color={theme.primary} />
                      <Text style={[styles.loadMoreButtonText, { color: theme.text }]}>{t('Ver mais usuários')}</Text>
                    </>
                  )}
                </TouchableOpacity>
              )}

              {currentUser && (
                <View style={[styles.tipCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
                  <Icon name="lightbulb" size={20} color={theme.primary} />
                  <Text style={[styles.tipText, { color: theme.textSecondary }]}>
                    {t('Você está em')}{' '}
                    <Text style={[styles.tipTextStrong, { color: theme.text }]}>
                      {t('{{n}}º lugar', { n: currentUserIndex + 1 })}
                    </Text>
                    {t('. Continue registrando sua leitura para evoluir no ranking.')}
                  </Text>
                </View>
              )}
            </>
          ) : (
            <>
              <View style={styles.sectionHeader}>
                <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('Leiturômetro diário')}</Text>
                <Text style={[styles.sectionSubtitle, { color: theme.textSecondary }]}>
                  {t('Acompanhe seu ritmo de leitura ao longo do dia')}
                </Text>
              </View>

              <View
                style={[
                  styles.readingMeterCard,
                  {
                    backgroundColor: ui.featuredCard,
                    borderColor: ui.featuredBorder,
                  },
                ]}
              >
                <View style={styles.readingMeterTopRow}>
                  <View style={[styles.readingMeterIconWrap, { backgroundColor: ui.heroIconBg }]}>
                    <Icon name="menu-book" size={24} color={theme.text} />
                  </View>

                  <View style={[styles.readingMeterStatusChip, { backgroundColor: ui.whiteSoft }]}>
                    <Text style={[styles.readingMeterStatusText, { color: theme.textSecondary }]}>
                      {readingMeter.totalPages >= DAILY_READING_GOAL ? t('Meta batida') : t('Em andamento')}
                    </Text>
                  </View>
                </View>

                <Text style={[styles.readingMeterTitle, { color: theme.text }]}>{t('Seu progresso de hoje')}</Text>
                <Text style={[styles.readingMeterDescription, { color: theme.textSecondary }]}>
                  {t('Registre páginas todos os dias para manter sua consistência de leitura.')}
                </Text>

                <View style={styles.readingMeterStatsRow}>
                  {[
                    { value: readingMeter.totalPages, label: 'páginas hoje' },
                    { value: readingMeter.entries, label: 'registros' },
                    { value: DAILY_READING_GOAL, label: 'meta diária' },
                  ].map(it => (
                    <View key={it.label} style={[styles.readingMeterMiniCard, { backgroundColor: ui.whiteSoft }]}>
                      <Text style={[styles.readingMeterMiniValue, { color: theme.text }]}>{it.value}</Text>
                      <Text style={[styles.readingMeterMiniLabel, { color: theme.textSecondary }]}>{t(it.label)}</Text>
                    </View>
                  ))}
                </View>

                <View style={styles.challengeProgressHeader}>
                  <Text style={[styles.challengeProgressText, { color: theme.text }]}>
                    {readingMeter.totalPages}/{DAILY_READING_GOAL}
                  </Text>
                  <Text style={[styles.challengeReward, { color: theme.secondary }]}>
                    {Math.max(DAILY_READING_GOAL - readingMeter.totalPages, 0)} pág. restantes
                  </Text>
                </View>

                <ProgressBar value={(readingMeter.totalPages / DAILY_READING_GOAL) * 100} theme={theme} />
              </View>

              <View style={styles.sectionHeader}>
                <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('Últimos registros')}</Text>
                <Text style={[styles.sectionSubtitle, { color: theme.textSecondary }]}>
                  {t('Seu histórico recente de progresso')}
                </Text>
              </View>

              {recentReadingLogs.length === 0 ? (
                <View style={[styles.emptyReadingCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
                  <Icon name="auto-stories" size={28} color={theme.textSecondary} />
                  <Text style={[styles.emptyReadingTitle, { color: theme.text }]}>{t('Nenhum registro ainda')}</Text>
                  <Text style={[styles.emptyReadingText, { color: theme.textSecondary }]}>
                    {t('Atualize a leitura de um livro para começar a acompanhar seu ritmo diário.')}
                  </Text>
                </View>
              ) : (
                recentReadingLogs.map(item => (
                  <View
                    key={item.id}
                    style={[styles.readingLogCard, { backgroundColor: theme.card, borderColor: theme.border }]}
                  >
                    <View style={styles.readingLogLeft}>
                      <View style={[styles.readingLogIconWrap, { backgroundColor: ui.softBlue }]}>
                        <Icon name="history-edu" size={20} color={theme.secondary} />
                      </View>
                    </View>

                    <View style={styles.readingLogBody}>
                      <View style={styles.challengeHeaderRow}>
                        <Text style={[styles.challengeTitle, { color: theme.text }]}>{t('+{{count}} páginas', { count: item.pagesRead })}</Text>
                        <View style={[styles.challengeBadge, { backgroundColor: ui.softChip }]}>
                          <Text style={[styles.challengeBadgeText, { color: theme.textSecondary }]}>
                            {item.readAt ? new Date(item.readAt).toLocaleDateString(getLocale()) : t('Sem data')}
                          </Text>
                        </View>
                      </View>

                      <Text style={[styles.challengeDescription, { color: theme.textSecondary }]}>
                        {t('Página')} {item.previousPage} → {item.currentPage}
                      </Text>

                      {!!item.note && (
                        <Text style={[styles.readingLogNote, { color: theme.textSecondary }]}>
                          {item.note}
                        </Text>
                      )}
                    </View>
                  </View>
                ))
              )}
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#2D3436',
    textAlign: 'center',
  },
  headerSub: {
    fontSize: 10,
    color: '#2D3436',
    opacity: 0.65,
    marginTop: 2,
    textAlign: 'center',
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },

  loaderWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  contentContainer: {
    padding: 16,
  },

  heroCard: {
    borderRadius: 20,
    padding: 18,
    marginBottom: 16,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
  },
  heroHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 18,
  },
  heroIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  heroTitle: {
    fontSize: 22,
    fontWeight: '800',
    marginBottom: 4,
  },
  heroSubtitle: {
    fontSize: 14,
    lineHeight: 20,
  },
  heroStatsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },
  heroStatCard: {
    flex: 1,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 10,
    alignItems: 'center',
  },
  heroStatValue: {
    fontSize: 20,
    fontWeight: '800',
    marginBottom: 4,
  },
  heroStatLabel: {
    fontSize: 12,
    textAlign: 'center',
  },

  tabContainer: {
    flexDirection: 'row',
    borderRadius: 14,
    padding: 6,
    marginBottom: 16,
    borderWidth: 1,
  },
  tabButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 10,
    gap: 8,
  },
  tabText: {
    fontSize: 14,
    fontWeight: '700',
  },

  filterRow: {
    paddingBottom: 4,
    gap: 10,
    marginBottom: 12,
  },
  filterChip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
  },
  filterChipText: {
    fontSize: 13,
    fontWeight: '700',
  },

  sectionHeader: {
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 4,
  },
  sectionSubtitle: {
    fontSize: 13,
  },

  topThreeRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 18,
  },
  topThreeRowCompact: {
    flexDirection: 'column',
    alignItems: 'stretch',
  },
  topCard: {
    flex: 1,
    borderRadius: 18,
    paddingVertical: 16,
    paddingHorizontal: 10,
    alignItems: 'center',
    borderWidth: 1,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 8,
  },
  topCardCompact: {
    width: '100%',
  },
  topCardFirst: {
    paddingVertical: 24,
  },
  medalBadge: {
    minWidth: 44,
    paddingHorizontal: 10,
    height: 28,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  medalBadgeText: {
    fontSize: 13,
    fontWeight: '800',
  },
  topUserName: {
    fontSize: 15,
    fontWeight: '700',
    marginTop: 10,
    marginBottom: 2,
    textAlign: 'center',
  },
  topUsername: {
    fontSize: 12,
    marginBottom: 2,
  },
  topScore: {
    fontSize: 20,
    fontWeight: '800',
  },
  topScoreLabel: {
    fontSize: 12,
  },

  listCard: {
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
    marginBottom: 16,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
  },
  rankRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 16,
  },
  rankRowCompact: {
    paddingHorizontal: 10,
  },
  rankLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  rankPositionWrap: {
    width: 30,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  rankPosition: {
    fontSize: 16,
    fontWeight: '800',
  },
  rankAvatarSmallWrap: {
    marginRight: 12,
  },
  rankAvatarSmall: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  rankAvatarSmallImage: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
  },
  rankAvatarSmallText: {
    fontSize: 16,
    fontWeight: '800',
  },
  rankTextWrap: {
    flex: 1,
    minWidth: 0,
  },
  rankNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rankName: {
    fontSize: 15,
    fontWeight: '700',
    flexShrink: 1,
  },
  rankUsername: {
    fontSize: 12,
    marginTop: 2,
  },
  youBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: '#F3D00F',
  },
  youBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#2D3436',
  },
  rankRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginLeft: 12,
  },
  rankValue: {
    fontSize: 16,
    fontWeight: '800',
  },

  loadMoreButton: {
    minHeight: 52,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 16,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  loadMoreButtonText: {
    fontSize: 14,
    fontWeight: '800',
  },

  tipCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  tipText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 20,
  },
  tipTextStrong: {
    fontWeight: '800',
  },

  readingMeterCard: {
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    marginBottom: 18,
  },
  readingMeterTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  readingMeterIconWrap: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
  },
  readingMeterStatusChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  readingMeterStatusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  readingMeterTitle: {
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 6,
  },
  readingMeterDescription: {
    fontSize: 13,
    lineHeight: 20,
    marginBottom: 16,
  },
  readingMeterStatsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },
  readingMeterMiniCard: {
    flex: 1,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 10,
    alignItems: 'center',
  },
  readingMeterMiniValue: {
    fontSize: 20,
    fontWeight: '800',
    marginBottom: 4,
  },
  readingMeterMiniLabel: {
    fontSize: 11,
    textAlign: 'center',
  },

  challengeProgressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  challengeProgressText: {
    fontSize: 13,
    fontWeight: '700',
  },
  challengeReward: {
    fontSize: 12,
    fontWeight: '700',
  },
  challengeHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 6,
  },
  challengeTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: '800',
  },
  challengeDescription: {
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 12,
  },
  challengeBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  challengeBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },

  progressTrack: {
    width: '100%',
    height: 10,
    borderRadius: 999,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
  },

  emptyReadingCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 20,
    alignItems: 'center',
    marginBottom: 16,
  },
  emptyReadingTitle: {
    fontSize: 16,
    fontWeight: '800',
    marginTop: 10,
    marginBottom: 6,
  },
  emptyReadingText: {
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'center',
  },

  readingLogCard: {
    flexDirection: 'row',
    borderRadius: 18,
    borderWidth: 1,
    padding: 14,
    marginBottom: 12,
  },
  readingLogLeft: {
    marginRight: 12,
  },
  readingLogIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  readingLogBody: {
    flex: 1,
  },
  readingLogNote: {
    fontSize: 12,
    lineHeight: 18,
    marginTop: -4,
  },
});