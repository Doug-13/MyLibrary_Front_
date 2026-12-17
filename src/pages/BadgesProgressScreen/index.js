import React, { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  StatusBar,
} from 'react-native';
import axios from 'axios';
import Icon from 'react-native-vector-icons/MaterialIcons';
import IconCommunity from 'react-native-vector-icons/MaterialCommunityIcons';
import { useNavigation } from '@react-navigation/native';

import { ThemeContext } from '../../../context/ThemeContext.js';
import { AuthContext } from '../../../context/AuthContext.js';
import { API_BASE_URL } from '../../config/api.js';
import { t } from '../../i18n';

import { ScreenHeader } from '../../components/ui';
// ─────────────────────────────────────────────
// Cores
// ─────────────────────────────────────────────

const RARITY_CONFIG = {
  legendary: {
    color: '#C9A227',
    lightBg: '#FFF8E1',
    darkBg: '#2E2612',
    label: 'Lendário',
    icon: 'crown',
  },
  epic: {
    color: '#8E243D',
    lightBg: '#FAF1F4',
    darkBg: '#2A1820',
    label: 'Épico',
    icon: 'seal-variant',
  },
  rare: {
    color: '#8C96A5',
    lightBg: '#F8F9FB',
    darkBg: '#1F252D',
    label: 'Raro',
    icon: 'medal',
  },
  common: {
    color: '#9A6B3F',
    lightBg: '#FBF4EE',
    darkBg: '#2A2018',
    label: 'Comum',
    icon: 'shield-star',
  },
};

const STATUS_CONFIG = {
  completed: {
    label: 'Conquistado',
    color: '#28A745',
    icon: 'check-circle',
  },
  in_progress: {
    label: 'Em progresso',
    color: '#4E8CFF',
    icon: 'trending-up',
  },
  locked: {
    label: 'Bloqueado',
    color: '#B2BEC3',
    icon: 'lock',
  },
};

// ─────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────

function clampPercent(value) {
  if (value <= 0) return 0;
  if (value >= 100) return 100;
  return value;
}

function getBadgeVisual(rarity) {
  return RARITY_CONFIG[rarity] || RARITY_CONFIG.common;
}

function getStatusVisual(status) {
  return STATUS_CONFIG[status] || STATUS_CONFIG.locked;
}

function getIsDark(theme, contextFlag) {
  if (typeof contextFlag === 'boolean') return contextFlag;
  if (typeof theme?.dark === 'boolean') return theme.dark;

  const bg = String(theme?.bg || '').toLowerCase();
  const card = String(theme?.card || '').toLowerCase();
  const text = String(theme?.text || '').toLowerCase();

  return bg === '#121212' || bg === '#101214' || card === '#1e1e1e' || card === '#1a1d20' || text === '#ffffff';
}

// ─────────────────────────────────────────────
// Card resumo
// ─────────────────────────────────────────────

function SummaryCard({ title, value, subtitle, icon, color, theme, ui }) {
  return (
    <View
      style={{
        width: '48.5%',
        borderRadius: 18,
        padding: 14,
        marginBottom: 12,
        backgroundColor: ui.summaryCardBg,
        borderWidth: 1,
        borderColor: ui.summaryCardBorder,
      }}
    >
      <View
        style={{
          width: 42,
          height: 42,
          borderRadius: 12,
          backgroundColor: color + '18',
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: 10,
        }}
      >
        <IconCommunity name={icon} size={20} color={color} />
      </View>

      <Text style={{ fontSize: 22, fontWeight: '900', color: theme.text }}>{value}</Text>
      <Text style={{ fontSize: 13, fontWeight: '800', color: theme.text, marginTop: 4 }}>
        {title}
      </Text>
      <Text style={{ fontSize: 11, color: theme.textSecondary, marginTop: 4 }}>{subtitle}</Text>
    </View>
  );
}

// ─────────────────────────────────────────────
// Barra de progresso
// ─────────────────────────────────────────────

function ProgressBar({ progressPercent, color, ui }) {
  return (
    <View
      style={{
        height: 12,
        borderRadius: 999,
        overflow: 'hidden',
        backgroundColor: ui.progressTrackBg,
      }}
    >
      <View
        style={{
          width: `${clampPercent(progressPercent)}%`,
          height: '100%',
          borderRadius: 999,
          backgroundColor: color,
        }}
      />
    </View>
  );
}

// ─────────────────────────────────────────────
// Card de selo com progresso
// ─────────────────────────────────────────────

function BadgeProgressCard({ item, theme, ui, isDark }) {
  const badge = item?.badge || {};
  const rarityVisual = getBadgeVisual(badge.rarity);
  const statusVisual = getStatusVisual(item.status);

  const currentValue = Number(item.currentValue || 0);
  const currentLevel = Number(item.currentLevel || 0);
  const nextLevel = Number(item.nextLevel || 0);
  const nextTarget = Number(item.nextTarget || 0);
  const maxTarget = Number(item.maxTarget || 0);
  const progressPercent = clampPercent(Number(item.progressPercent || 0));

  const progressLabel =
    item.status === 'completed'
      ? t('Meta máxima atingida') + (maxTarget ? ` · ${currentValue}/${maxTarget}` : '')
      : nextTarget > 0
        ? `${currentValue}/${nextTarget}`
        : `${currentValue}`;

  return (
    <View
      style={{
        borderRadius: 24,
        padding: 16,
        marginBottom: 14,
        backgroundColor: ui.badgeCardBg,
        borderWidth: 1,
        borderColor: ui.badgeCardBorder,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: isDark ? 0.2 : 0.06,
        shadowRadius: 10,
        elevation: 3,
        overflow: 'hidden',
      }}
    >
      <View
        style={{
          position: 'absolute',
          top: -22,
          right: -22,
          width: 74,
          height: 74,
          borderRadius: 37,
          backgroundColor: rarityVisual.color + '10',
        }}
      />

      <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
        <View
          style={{
            width: 54,
            height: 54,
            borderRadius: 18,
            backgroundColor: ui.badgeIconBg,
            borderWidth: 1,
            borderColor: rarityVisual.color + '24',
            alignItems: 'center',
            justifyContent: 'center',
            marginRight: 12,
          }}
        >
          <Icon name={badge.icon || 'workspace-premium'} size={25} color={rarityVisual.color} />
        </View>

        <View style={{ flex: 1 }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'flex-start',
              justifyContent: 'space-between',
              gap: 10,
              marginBottom: 6,
            }}
          >
            <Text
              style={{
                flex: 1,
                fontSize: 20,
                fontWeight: '900',
                color: theme.text,
                lineHeight: 23,
              }}
              numberOfLines={2}
            >
              {badge.name}
            </Text>

            <View
              style={{
                backgroundColor: rarityVisual.color + '14',
                borderRadius: 999,
                paddingHorizontal: 10,
                paddingVertical: 5,
                borderWidth: 1,
                borderColor: rarityVisual.color + '24',
              }}
            >
              <Text
                style={{
                  fontSize: 11,
                  fontWeight: '800',
                  color: rarityVisual.color,
                }}
              >
                {t(rarityVisual.label)}
              </Text>
            </View>
          </View>

          <Text
            style={{
              fontSize: 14,
              lineHeight: 20,
              color: theme.textSecondary,
              marginBottom: 12,
            }}
            numberOfLines={3}
          >
            {badge.description}
          </Text>

          <View
            style={{
              flexDirection: 'row',
              flexWrap: 'wrap',
              gap: 8,
              marginBottom: 12,
            }}
          >
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                backgroundColor: ui.inlineChipBg,
                borderRadius: 999,
                paddingHorizontal: 10,
                paddingVertical: 6,
              }}
            >
              <IconCommunity name="trophy-outline" size={13} color={theme.textSecondary} />
              <Text
                style={{
                  marginLeft: 6,
                  fontSize: 11.5,
                  fontWeight: '800',
                  color: theme.textSecondary,
                }}
              >
                {t('Nível atual: {{level}}', { level: currentLevel })}
              </Text>
            </View>

            {item.status !== 'completed' && nextLevel > 0 ? (
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  backgroundColor: ui.inlineChipBg,
                  borderRadius: 999,
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                }}
              >
                <IconCommunity
                  name="arrow-up-bold-circle-outline"
                  size={13}
                  color={theme.textSecondary}
                />
                <Text
                  style={{
                    marginLeft: 6,
                    fontSize: 11.5,
                    fontWeight: '800',
                    color: theme.textSecondary,
                  }}
                >
                  {t('Próximo: nível {{level}}', { level: nextLevel })}
                </Text>
              </View>
            ) : null}
          </View>

          <View
            style={{
              alignSelf: 'flex-start',
              flexDirection: 'row',
              alignItems: 'center',
              backgroundColor: statusVisual.color + '14',
              borderRadius: 999,
              paddingHorizontal: 10,
              paddingVertical: 6,
              marginBottom: 14,
            }}
          >
            <Icon name={statusVisual.icon} size={13} color={statusVisual.color} />
            <Text
              style={{
                marginLeft: 6,
                fontSize: 11.5,
                fontWeight: '800',
                color: statusVisual.color,
              }}
            >
              {t(statusVisual.label)}
            </Text>
          </View>

          <View
            style={{
              backgroundColor: ui.progressPanelBg,
              borderRadius: 18,
              padding: 14,
              borderWidth: 1,
              borderColor: ui.progressPanelBorder,
            }}
          >
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 10,
              }}
            >
              <Text
                style={{
                  fontSize: 13,
                  fontWeight: '800',
                  color: theme.text,
                }}
              >
                {t('Progresso')}
              </Text>

              <Text
                style={{
                  fontSize: 18,
                  fontWeight: '900',
                  color: theme.text,
                }}
              >
                {progressPercent}%
              </Text>
            </View>

            <ProgressBar
              progressPercent={progressPercent}
              color={
                statusVisual.color === STATUS_CONFIG.locked.color
                  ? rarityVisual.color
                  : statusVisual.color
              }
              ui={ui}
            />

            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                marginTop: 10,
                alignItems: 'center',
              }}
            >
              <Text
                style={{
                  fontSize: 12,
                  color: theme.textSecondary,
                  fontWeight: '700',
                  flex: 1,
                  marginRight: 8,
                }}
              >
                {progressLabel}
              </Text>

              {item.status !== 'completed' && nextTarget > 0 ? (
                <Text
                  style={{
                    fontSize: 12,
                    color: theme.textSecondary,
                    fontWeight: '700',
                  }}
                >
                  {t('Faltam {{count}}', { count: Math.max(nextTarget - currentValue, 0) })}
                </Text>
              ) : (
                <Text
                  style={{
                    fontSize: 12,
                    color: theme.textSecondary,
                    fontWeight: '700',
                  }}
                >
                  {t('Objetivo concluído')}
                </Text>
              )}
            </View>
          </View>
        </View>
      </View>
    </View>
  );
}

// ─────────────────────────────────────────────
// Tela principal
// ─────────────────────────────────────────────

export default function BadgesProgressScreen() {
  const navigation = useNavigation();
  const { theme, isDark: isDarkCtx } = useContext(ThemeContext);
  const { userMongoId } = useContext(AuthContext);

  const isDark = useMemo(() => getIsDark(theme, isDarkCtx), [theme, isDarkCtx]);

  const ui = useMemo(() => {
    return {
      topBarBorder: isDark ? '#5D4F12' : '#F6E68B',
      onPrimary: theme.newText || '#2D3436',

      heroCardBg: isDark ? '#1B1B1B' : theme.card,
      heroCardBorder: isDark ? '#2C2C2C' : theme.border,

      summaryCardBg: isDark ? '#151515' : '#FFFFFF',
      summaryCardBorder: isDark ? '#262626' : '#ECECEC',

      filterChipBg: isDark ? '#161616' : '#FFFFFF',
      filterChipBorder: isDark ? '#2E2E2E' : theme.border,
      filterChipActiveBg: theme.primary,
      filterChipActiveBorder: theme.primary,
      filterChipActiveText: theme.newText || '#2D3436',

      sectionCardBg: isDark ? '#1B1B1B' : theme.card,
      sectionCardBorder: isDark ? '#2C2C2C' : theme.border,

      sectionIconBg: isDark ? '#2B2413' : '#FFF7E2',

      badgeCardBg: isDark ? '#151515' : '#FFFFFF',
      badgeCardBorder: isDark ? '#272727' : '#EAECEF',
      badgeIconBg: isDark ? '#202020' : '#F5F6F8',
      inlineChipBg: isDark ? '#1D1D1D' : '#F8F9FB',
      progressPanelBg: isDark ? '#181818' : '#FAFBFC',
      progressPanelBorder: isDark ? '#242424' : '#EEF1F4',
      progressTrackBg: isDark ? '#252525' : '#E9EDF2',
    };
  }, [theme, isDark]);

  const styles = useMemo(() => createStyles(theme, ui), [theme, ui]);

  const [loading, setLoading] = useState(true);
  const [badgesData, setBadgesData] = useState([]);
  const [summary, setSummary] = useState(null);
  const [filter, setFilter] = useState('closest');

  const fetchBadgesProgress = useCallback(async () => {
    try {
      setLoading(true);

      const response = await axios.get(
        `${API_BASE_URL}/badges/user/${userMongoId}/progress`,
      );

      const payload = response.data || {};
      setBadgesData(Array.isArray(payload.badges) ? payload.badges : []);
      setSummary(payload.summary || null);
    } catch (error) {
      console.error('Erro ao buscar progresso dos selos:', error?.response?.data || error.message);
      setBadgesData([]);
      setSummary(null);
    } finally {
      setLoading(false);
    }
  }, [userMongoId]);

  useEffect(() => {
    fetchBadgesProgress();
  }, [fetchBadgesProgress]);

  const sortedBadges = useMemo(() => {
    const list = [...badgesData];

    if (filter === 'closest') {
      return list.sort((a, b) => {
        const aCompleted = a.status === 'completed' ? 1 : 0;
        const bCompleted = b.status === 'completed' ? 1 : 0;
        if (aCompleted !== bCompleted) return aCompleted - bCompleted;
        return (b.progressPercent || 0) - (a.progressPercent || 0);
      });
    }

    if (filter === 'rarity') {
      const order = { legendary: 0, epic: 1, rare: 2, common: 3 };
      return list.sort((a, b) => {
        const aOrder = order[a?.badge?.rarity] ?? 99;
        const bOrder = order[b?.badge?.rarity] ?? 99;
        return aOrder - bOrder;
      });
    }

    if (filter === 'category') {
      return list.sort((a, b) =>
        String(a?.badge?.category || '').localeCompare(String(b?.badge?.category || '')),
      );
    }

    return list;
  }, [badgesData, filter]);

  const completedCount = sortedBadges.filter((item) => item.status === 'completed').length;
  const inProgressCount = sortedBadges.filter((item) => item.status === 'in_progress').length;
  const lockedCount = sortedBadges.filter((item) => item.status === 'locked').length;

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle={theme.dark ? 'light-content' : 'dark-content'} backgroundColor={theme.bg} translucent={false} />
        <ActivityIndicator size="large" color={theme.primary} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle={theme.dark ? 'light-content' : 'dark-content'} backgroundColor={theme.bg} translucent={false} />

      <ScreenHeader
        title={t('Progresso dos Selos')}
        right={
          <TouchableOpacity onPress={fetchBadgesProgress} style={styles.iconBtn}>
            <Icon name="refresh" size={22} color={theme.text} />
          </TouchableOpacity>
        }
      />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.heroCard}>
          <Text style={styles.heroTitle}>{t('Acompanhe sua evolução')}</Text>
          <Text style={styles.heroSubtitle}>
            {t('Veja quanto já conquistou e o que falta para alcançar os próximos níveis dos selos.')}
          </Text>

          <View style={styles.summaryGrid}>
            <SummaryCard
              title={t('Conquistados')}
              value={summary?.completed ?? completedCount}
              subtitle={t('selos no nível máximo')}
              icon="check-decagram"
              color="#28A745"
              theme={theme}
              ui={ui}
            />

            <SummaryCard
              title={t('Em progresso')}
              value={summary?.inProgress ?? inProgressCount}
              subtitle={t('mais próximos de evoluir')}
              icon="chart-line"
              color="#4E8CFF"
              theme={theme}
              ui={ui}
            />

            <SummaryCard
              title={t('Bloqueados')}
              value={summary?.locked ?? lockedCount}
              subtitle={t('ainda sem avanço')}
              icon="lock-outline"
              color="#B2BEC3"
              theme={theme}
              ui={ui}
            />

            <SummaryCard
              title={t('Total')}
              value={summary?.total ?? sortedBadges.length}
              subtitle={t('selos no catálogo')}
              icon="medal-outline"
              color="#C9A227"
              theme={theme}
              ui={ui}
            />
          </View>
        </View>

        <View style={styles.filterRow}>
          <TouchableOpacity
            style={[styles.filterChip, filter === 'closest' && styles.filterChipActive]}
            onPress={() => setFilter('closest')}
          >
            <Text style={[styles.filterChipText, filter === 'closest' && styles.filterChipTextActive]}>
              {t('Mais próximos')}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.filterChip, filter === 'rarity' && styles.filterChipActive]}
            onPress={() => setFilter('rarity')}
          >
            <Text style={[styles.filterChipText, filter === 'rarity' && styles.filterChipTextActive]}>
              {t('Raridade')}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.filterChip, filter === 'category' && styles.filterChipActive]}
            onPress={() => setFilter('category')}
          >
            <Text style={[styles.filterChipText, filter === 'category' && styles.filterChipTextActive]}>
              {t('Categoria')}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionIconWrap}>
              <IconCommunity name="trophy-award" size={18} color="#C9A227" />
            </View>
            <Text style={styles.sectionTitle}>{t('Todos os selos')}</Text>
          </View>

          {sortedBadges.length === 0 ? (
            <View style={styles.emptyBox}>
              <IconCommunity name="medal-outline" size={40} color={theme.textSecondary} />
              <Text style={styles.emptyTitle}>{t('Nenhum dado de progresso encontrado')}</Text>
              <Text style={styles.emptySubtitle}>
                {t('Verifique se o endpoint de progresso dos selos já está retornando os dados.')}
              </Text>
            </View>
          ) : (
            sortedBadges.map((item, index) => (
              <BadgeProgressCard
                key={`${item.badgeCode || 'badge'}-${index}`}
                item={item}
                theme={theme}
                ui={ui}
                isDark={isDark}
              />
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

// ─────────────────────────────────────────────
// Estilos
// ─────────────────────────────────────────────

const createStyles = (theme, ui) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: theme.bg,
      justifyContent: 'center',
    },

    topBar: {
      backgroundColor: theme.primary,
      paddingHorizontal: 16,
      paddingVertical: 14,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      borderBottomWidth: 1,
      borderBottomColor: ui.topBarBorder,
    },

    iconBtn: {
      width: 40,
      height: 40,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },

    topTitle: {
      flex: 1,
      textAlign: 'center',
      color: ui.onPrimary,
      fontSize: 20,
      fontWeight: '900',
      marginHorizontal: 12,
    },

    content: {
      padding: 16,
      paddingBottom: 28,
    },

    heroCard: {
      backgroundColor: ui.heroCardBg,
      borderRadius: 24,
      padding: 18,
      borderWidth: 1,
      borderColor: ui.heroCardBorder,
      marginBottom: 16,
    },

    heroTitle: {
      fontSize: 22,
      fontWeight: '900',
      color: theme.text,
      marginBottom: 6,
    },

    heroSubtitle: {
      fontSize: 13,
      lineHeight: 19,
      color: theme.textSecondary,
      marginBottom: 16,
    },

    summaryGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
    },

    filterRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      marginBottom: 16,
      gap: 8,
    },

    filterChip: {
      backgroundColor: ui.filterChipBg,
      borderWidth: 1,
      borderColor: ui.filterChipBorder,
      borderRadius: 999,
      paddingHorizontal: 12,
      paddingVertical: 9,
    },

    filterChipActive: {
      backgroundColor: ui.filterChipActiveBg,
      borderColor: ui.filterChipActiveBorder,
    },

    filterChipText: {
      fontSize: 12,
      fontWeight: '700',
      color: theme.textSecondary,
    },

    filterChipTextActive: {
      color: ui.filterChipActiveText,
    },

    section: {
      backgroundColor: ui.sectionCardBg,
      borderRadius: 24,
      padding: 18,
      borderWidth: 1,
      borderColor: ui.sectionCardBorder,
    },

    sectionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 16,
    },

    sectionIconWrap: {
      width: 34,
      height: 34,
      borderRadius: 12,
      backgroundColor: ui.sectionIconBg,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 10,
    },

    sectionTitle: {
      fontSize: 18,
      fontWeight: '900',
      color: theme.text,
    },

    emptyBox: {
      alignItems: 'center',
      paddingVertical: 32,
      paddingHorizontal: 16,
    },

    emptyTitle: {
      fontSize: 16,
      fontWeight: '800',
      color: theme.text,
      marginTop: 10,
    },

    emptySubtitle: {
      fontSize: 13,
      lineHeight: 19,
      color: theme.textSecondary,
      textAlign: 'center',
      marginTop: 6,
    },
  });