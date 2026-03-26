import React, { useEffect, useState, useContext, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ActivityIndicator,
  TouchableOpacity,
  Image,
  ScrollView,
  Modal,
  StatusBar,
} from 'react-native';
import axios from 'axios';
import Icon from 'react-native-vector-icons/MaterialIcons';
import IconCommunity from 'react-native-vector-icons/MaterialCommunityIcons';
import { useNavigation, useRoute } from '@react-navigation/native';

import { ThemeContext } from '../../../context/ThemeContext.js';
import { API_BASE_URL } from '../../config/api.js';

// ─────────────────────────────────────────────
// Cores clássicas de premiação
// ─────────────────────────────────────────────

const AWARD_COLORS = {
  gold: '#D4AF37',
  goldSoft: '#F7E7A8',
  goldBg: '#FFF8E1',

  ruby: '#8C1C3A',
  rubySoft: '#E7C5CE',
  rubyBg: '#FAF1F4',

  silver: '#B8BCC6',
  silverSoft: '#E6E8EC',
  silverBg: '#F8F9FB',

  bronze: '#A97142',
  bronzeSoft: '#E3C7AF',
  bronzeBg: '#FBF4EE',

  darkGold: '#6E5311',
  darkRuby: '#3D1520',
  darkSilver: '#2B313A',
  darkBronze: '#4A2E18',
};

// ─────────────────────────────────────────────
// Configuração de raridade
// ─────────────────────────────────────────────

const RARITY_CONFIG = {
  legendary: {
    color: '#C9A227',
    soft: '#F6E7B0',
    bgLight: '#FFF8E1',
    bgDark: '#2F2611',
    borderColor: '#C9A227',
    label: 'Lendário',
    icon: 'crown',
    order: 0,
  },
  epic: {
    color: '#8E243D',
    soft: '#E8C7D0',
    bgLight: '#FAF1F4',
    bgDark: '#2A1820',
    borderColor: '#8E243D',
    label: 'Épico',
    icon: 'seal-variant',
    order: 1,
  },
  rare: {
    color: '#8C96A5',
    soft: '#E5E7EB',
    bgLight: '#F8F9FB',
    bgDark: '#1E252E',
    borderColor: '#8C96A5',
    label: 'Raro',
    icon: 'medal',
    order: 2,
  },
  common: {
    color: '#9A6B3F',
    soft: '#E6CCB2',
    bgLight: '#FBF4EE',
    bgDark: '#2A2018',
    borderColor: '#9A6B3F',
    label: 'Comum',
    icon: 'shield-star',
    order: 3,
  },
};

// ─────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────

function getBadgeCountByRarity(featured = [], rarity) {
  return featured.filter((b) => b?.badge?.rarity === rarity).length;
}

function getIsDark(theme, contextFlag) {
  if (typeof contextFlag === 'boolean') return contextFlag;

  const bg = String(theme?.bg || '').toLowerCase();
  const card = String(theme?.card || '').toLowerCase();
  const text = String(theme?.text || '').toLowerCase();

  return bg === '#121212' || card === '#1e1e1e' || text === '#ffffff';
}

function BadgeStatChip({ icon, value, label, color, theme, ui }) {
  return (
    <View
      style={{
        minWidth: 74,
        paddingVertical: 10,
        paddingHorizontal: 10,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: ui.summaryChipBg,
        borderWidth: 1,
        borderColor: color + '35',
      }}
    >
      <IconCommunity name={icon} size={20} color={color} />
      <Text
        style={{
          marginTop: 6,
          fontSize: 18,
          fontWeight: '900',
          color: theme.text,
        }}
      >
        {value}
      </Text>
      <Text
        style={{
          marginTop: 2,
          fontSize: 11,
          fontWeight: '600',
          color: theme.textSecondary,
        }}
      >
        {label}
      </Text>
    </View>
  );
}

// ─────────────────────────────────────────────
// Card de selo
// ─────────────────────────────────────────────

function BadgeCard({ badgeItem, theme, ui, onPress }) {
  if (!badgeItem?.badge) return null;

  const rarity = badgeItem.badge.rarity || 'common';
  const rarityConfig = RARITY_CONFIG[rarity] || RARITY_CONFIG.common;
  const level = badgeItem.level ? `Nível ${badgeItem.level}` : '';

  return (
    <TouchableOpacity
      style={{
        width: '48%',
        borderRadius: 18,
        padding: 12,
        marginBottom: 12,
        borderWidth: 1,
        borderColor: ui.badgeCardBorder,
        backgroundColor: ui.badgeCardBg,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: ui.shadowOpacity,
        shadowRadius: 8,
        elevation: 2,
        minHeight: 184,
        overflow: 'hidden',
      }}
      onPress={() => onPress?.(badgeItem)}
      activeOpacity={0.85}
    >
      <View
        style={{
          position: 'absolute',
          top: -18,
          right: -18,
          width: 64,
          height: 64,
          borderRadius: 32,
          backgroundColor: rarityConfig.color + '0D',
        }}
      />

      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          marginBottom: 10,
        }}
      >
        <View
          style={{
            width: 44,
            height: 44,
            borderRadius: 14,
            backgroundColor: ui.badgeIconBg,
            borderWidth: 1,
            borderColor: ui.badgeIconBorder,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icon
            name={badgeItem.badge.icon || 'workspace-premium'}
            size={22}
            color={rarityConfig.color}
          />
        </View>

        {badgeItem.isPrimary ? (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              backgroundColor: rarityConfig.color + '14',
              borderWidth: 1,
              borderColor: rarityConfig.color + '22',
              borderRadius: 999,
              paddingHorizontal: 7,
              paddingVertical: 3,
            }}
          >
            <Icon name="star" size={10} color={rarityConfig.color} />
            <Text
              style={{
                marginLeft: 4,
                fontSize: 9,
                fontWeight: '800',
                color: rarityConfig.color,
              }}
            >
              PRINCIPAL
            </Text>
          </View>
        ) : (
          <View style={{ width: 52 }} />
        )}
      </View>

      <View
        style={{
          alignSelf: 'flex-start',
          flexDirection: 'row',
          alignItems: 'center',
          backgroundColor: ui.inlineChipBg,
          borderWidth: 1,
          borderColor: rarityConfig.color + '20',
          borderRadius: 999,
          paddingHorizontal: 8,
          paddingVertical: 4,
          marginBottom: 8,
        }}
      >
        <IconCommunity name={rarityConfig.icon} size={12} color={rarityConfig.color} />
        <Text
          style={{
            fontSize: 10,
            fontWeight: '800',
            color: rarityConfig.color,
            marginLeft: 4,
          }}
        >
          {rarityConfig.label}
        </Text>
      </View>

      <Text
        style={{
          fontSize: 13,
          lineHeight: 17,
          fontWeight: '800',
          color: theme.text,
          marginBottom: 6,
          minHeight: 34,
        }}
        numberOfLines={2}
      >
        {badgeItem.badge.name}
      </Text>

      {!!level && (
        <View
          style={{
            alignSelf: 'flex-start',
            backgroundColor: ui.levelChipBg,
            borderRadius: 999,
            paddingHorizontal: 8,
            paddingVertical: 4,
            marginBottom: 8,
          }}
        >
          <Text
            style={{
              fontSize: 10,
              fontWeight: '800',
              color: rarityConfig.color,
            }}
          >
            {level}
          </Text>
        </View>
      )}

      <Text
        style={{
          fontSize: 11.5,
          lineHeight: 16,
          color: theme.textSecondary,
          marginBottom: 8,
          minHeight: 32,
        }}
        numberOfLines={2}
      >
        {badgeItem.badge.description}
      </Text>

      <View
        style={{
          marginTop: 'auto',
          paddingTop: 8,
          borderTopWidth: 1,
          borderTopColor: ui.badgeDivider,
        }}
      >
        <Text
          style={{
            fontSize: 10,
            color: theme.textSecondary,
            fontWeight: '600',
          }}
          numberOfLines={1}
        >
          {badgeItem.earnedAt
            ? new Date(badgeItem.earnedAt).toLocaleDateString('pt-BR')
            : 'Bloqueado'}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

// ─────────────────────────────────────────────
// Modal de detalhes
// ─────────────────────────────────────────────

function BadgeDetailsModal({ visible, badgeItem, onClose, theme, ui }) {
  if (!badgeItem?.badge) return null;

  const rarity = badgeItem.badge.rarity || 'common';
  const rarityConfig = RARITY_CONFIG[rarity] || RARITY_CONFIG.common;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View
        style={{
          flex: 1,
          backgroundColor: 'rgba(0,0,0,0.55)',
          justifyContent: 'center',
          padding: 22,
        }}
      >
        <View
          style={{
            backgroundColor: theme.card,
            borderRadius: 28,
            overflow: 'hidden',
            borderWidth: 1,
            borderColor: rarityConfig.borderColor + '40',
          }}
        >
          <View
            style={{
              height: 96,
              backgroundColor: ui.isDark ? rarityConfig.bgDark : rarityConfig.bgLight,
              borderBottomWidth: 1,
              borderBottomColor: rarityConfig.borderColor + '25',
            }}
          />

          <TouchableOpacity
            onPress={onClose}
            style={{
              position: 'absolute',
              top: 14,
              right: 14,
              width: 36,
              height: 36,
              borderRadius: 18,
              backgroundColor: ui.modalCloseBg,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Icon name="close" size={22} color={theme.textSecondary} />
          </TouchableOpacity>

          <View style={{ marginTop: -42, paddingHorizontal: 22, paddingBottom: 24 }}>
            <View style={{ alignItems: 'center' }}>
              <View
                style={{
                  width: 84,
                  height: 84,
                  borderRadius: 24,
                  backgroundColor: ui.modalIconCardBg,
                  borderWidth: 2,
                  borderColor: rarityConfig.borderColor,
                  alignItems: 'center',
                  justifyContent: 'center',
                  shadowColor: rarityConfig.color,
                  shadowOffset: { width: 0, height: 10 },
                  shadowOpacity: 0.18,
                  shadowRadius: 14,
                  elevation: 6,
                }}
              >
                <Icon
                  name={badgeItem.badge.icon || 'workspace-premium'}
                  size={40}
                  color={rarityConfig.color}
                />
              </View>

              <View
                style={{
                  marginTop: 14,
                  flexDirection: 'row',
                  alignItems: 'center',
                  backgroundColor: rarityConfig.color + '14',
                  borderRadius: 999,
                  paddingHorizontal: 12,
                  paddingVertical: 6,
                  borderWidth: 1,
                  borderColor: rarityConfig.color + '28',
                }}
              >
                <IconCommunity name={rarityConfig.icon} size={16} color={rarityConfig.color} />
                <Text
                  style={{
                    marginLeft: 6,
                    color: rarityConfig.color,
                    fontWeight: '800',
                    fontSize: 12,
                  }}
                >
                  {rarityConfig.label}
                </Text>
              </View>

              <Text
                style={{
                  fontSize: 22,
                  fontWeight: '900',
                  color: theme.text,
                  textAlign: 'center',
                  marginTop: 14,
                }}
              >
                {badgeItem.badge.name}
              </Text>

              {!!badgeItem.level && (
                <View
                  style={{
                    marginTop: 10,
                    backgroundColor: rarityConfig.color + '12',
                    borderRadius: 999,
                    paddingHorizontal: 12,
                    paddingVertical: 6,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 13,
                      fontWeight: '800',
                      color: rarityConfig.color,
                    }}
                  >
                    Nível {badgeItem.level}
                  </Text>
                </View>
              )}

              <Text
                style={{
                  fontSize: 14,
                  lineHeight: 22,
                  color: theme.textSecondary,
                  textAlign: 'center',
                  marginTop: 16,
                  marginBottom: 18,
                }}
              >
                {badgeItem.badge.description}
              </Text>

              {badgeItem.isPrimary ? (
                <View
                  style={{
                    backgroundColor: ui.primaryBadgeBg,
                    borderColor: rarityConfig.borderColor + '32',
                    borderWidth: 1,
                    borderRadius: 16,
                    paddingHorizontal: 14,
                    paddingVertical: 8,
                    marginBottom: 14,
                  }}
                >
                  <Text
                    style={{
                      color: theme.text,
                      fontWeight: '800',
                      fontSize: 12,
                    }}
                  >
                    Este é o selo principal do perfil
                  </Text>
                </View>
              ) : null}

              {!!badgeItem.earnedAt && (
                <Text
                  style={{
                    color: theme.textSecondary,
                    fontSize: 12,
                    fontWeight: '600',
                  }}
                >
                  Conquistado em {new Date(badgeItem.earnedAt).toLocaleDateString('pt-BR')}
                </Text>
              )}
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

// ─────────────────────────────────────────────
// Seção de selos
// ─────────────────────────────────────────────

function BadgesSection({ badges, theme, ui, onOpenProgress }) {
  const [selectedBadge, setSelectedBadge] = useState(null);

  const allBadges = Array.isArray(badges?.featured) ? badges.featured : [];

  const badgesByRarity = useMemo(() => {
    const grouped = {
      legendary: [],
      epic: [],
      rare: [],
      common: [],
    };

    allBadges.forEach((b) => {
      const rarity = b?.badge?.rarity || 'common';
      if (grouped[rarity]) grouped[rarity].push(b);
      else grouped.common.push(b);
    });

    return grouped;
  }, [allBadges]);

  if (allBadges.length === 0) {
    return (
      <View
        style={{
          alignItems: 'center',
          paddingVertical: 36,
          paddingHorizontal: 16,
        }}
      >
        <View
          style={{
            width: 82,
            height: 82,
            borderRadius: 24,
            backgroundColor: ui.emptyBadgeIconBg,
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 14,
          }}
        >
          <IconCommunity name="medal-outline" size={42} color={AWARD_COLORS.gold} />
        </View>

        <Text
          style={{
            fontSize: 18,
            fontWeight: '800',
            color: theme.text,
            marginBottom: 6,
          }}
        >
          Nenhum selo conquistado
        </Text>

        <Text
          style={{
            fontSize: 13,
            lineHeight: 20,
            color: theme.textSecondary,
            textAlign: 'center',
            marginBottom: 16,
          }}
        >
          Continue lendo, interagindo e concluindo desafios para desbloquear novos selos.
        </Text>

        <TouchableOpacity
          onPress={onOpenProgress}
          activeOpacity={0.85}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            backgroundColor: ui.progressButtonBg,
            borderWidth: 1,
            borderColor: AWARD_COLORS.gold + '45',
            paddingHorizontal: 14,
            paddingVertical: 10,
            borderRadius: 999,
          }}
        >
          <IconCommunity name="chart-line" size={16} color={AWARD_COLORS.gold} />
          <Text
            style={{
              marginLeft: 8,
              fontSize: 13,
              fontWeight: '800',
              color: AWARD_COLORS.gold,
            }}
          >
            Ver progresso dos selos
          </Text>
          <Icon name="chevron-right" size={18} color={AWARD_COLORS.gold} style={{ marginLeft: 4 }} />
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View>
      <View
        style={{
          borderRadius: 22,
          backgroundColor: ui.badgesSummaryBg,
          borderWidth: 1,
          borderColor: theme.border,
          padding: 16,
          marginBottom: 20,
        }}
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 14,
            gap: 12,
          }}
        >
          <Text
            style={{
              flex: 1,
              fontSize: 15,
              fontWeight: '800',
              color: theme.text,
            }}
          >
            Resumo das conquistas
          </Text>

          <TouchableOpacity
            onPress={onOpenProgress}
            activeOpacity={0.85}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              backgroundColor: ui.progressButtonBg,
              borderWidth: 1,
              borderColor: AWARD_COLORS.gold + '40',
              paddingHorizontal: 12,
              paddingVertical: 8,
              borderRadius: 999,
            }}
          >
            <IconCommunity name="chart-line" size={15} color={AWARD_COLORS.gold} />
            <Text
              style={{
                marginLeft: 6,
                fontSize: 12,
                fontWeight: '800',
                color: AWARD_COLORS.gold,
              }}
            >
              Ver progresso
            </Text>
            <Icon name="chevron-right" size={16} color={AWARD_COLORS.gold} style={{ marginLeft: 2 }} />
          </TouchableOpacity>
        </View>

        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            gap: 10,
          }}
        >
          {['legendary', 'epic', 'rare', 'common'].map((rarity) => {
            const count = badgesByRarity[rarity]?.length || 0;
            if (count === 0) return null;

            const config = RARITY_CONFIG[rarity];
            return (
              <BadgeStatChip
                key={rarity}
                icon={config.icon}
                value={count}
                label={config.label}
                color={config.color}
                theme={theme}
                ui={ui}
              />
            );
          })}

          <BadgeStatChip
            icon="star-four-points"
            value={allBadges.length}
            label="Total"
            color={AWARD_COLORS.gold}
            theme={theme}
            ui={ui}
          />
        </View>
      </View>

      {['legendary', 'epic', 'rare', 'common'].map((rarity) => {
        const rarityBadges = badgesByRarity[rarity];
        if (!rarityBadges || rarityBadges.length === 0) return null;

        const config = RARITY_CONFIG[rarity];

        return (
          <View key={rarity} style={{ marginBottom: 22 }}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                marginBottom: 14,
                paddingBottom: 10,
                borderBottomWidth: 1,
                borderBottomColor: config.color + '30',
              }}
            >
              <View
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 12,
                  backgroundColor: config.color + '12',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <IconCommunity name={config.icon} size={18} color={config.color} />
              </View>

              <Text
                style={{
                  fontSize: 16,
                  fontWeight: '900',
                  color: theme.text,
                  marginLeft: 10,
                }}
              >
                Selos {config.label}
              </Text>

              <View
                style={{
                  marginLeft: 8,
                  backgroundColor: config.color + '12',
                  borderRadius: 999,
                  paddingHorizontal: 8,
                  paddingVertical: 3,
                }}
              >
                <Text
                  style={{
                    color: config.color,
                    fontSize: 12,
                    fontWeight: '800',
                  }}
                >
                  {rarityBadges.length}
                </Text>
              </View>
            </View>

            <View
              style={{
                flexDirection: 'row',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
              }}
            >
              {rarityBadges.map((badge, index) => (
                <BadgeCard
                  key={`${badge.badgeCode}-${index}`}
                  badgeItem={badge}
                  theme={theme}
                  ui={ui}
                  onPress={setSelectedBadge}
                />
              ))}
            </View>
          </View>
        );
      })}

      <BadgeDetailsModal
        visible={!!selectedBadge}
        badgeItem={selectedBadge}
        onClose={() => setSelectedBadge(null)}
        theme={theme}
        ui={ui}
      />
    </View>
  );
}

// ─────────────────────────────────────────────
// Tela principal
// ─────────────────────────────────────────────

export default function RankingUserDetail() {
  const navigation = useNavigation();
  const route = useRoute();
  const { userId } = route.params || {};
  const { theme, isDarkMode } = useContext(ThemeContext);

  const isDark = useMemo(() => getIsDark(theme, isDarkMode), [theme, isDarkMode]);

  const ui = useMemo(() => {
    return {
      isDark,
      onPrimary: theme.newText || '#2D3436',

      topBarBorder: isDark ? '#5D4F12' : '#E7D58B',

      pageCardBg: theme.card,
      pageCardBorder: theme.border,

      profileGlowLeft: isDark ? '#3D2D0A' : '#FFF4CC',
      profileGlowRight: isDark ? '#241713' : '#FAEEF1',

      pointsBoxBg: isDark ? '#141414' : '#FBF8F1',
      pointsCircleBg: isDark ? '#2C2411' : '#FFF8E1',

      tabRowBg: isDark ? '#141414' : '#F6F4EE',
      tabActiveBg: theme.card,

      rowValueBadgeBg: isDark ? '#181818' : '#F7F5EF',
      pointsBadgeBg: isDark ? '#2B2413' : '#FFF8E1',

      summaryChipBg: isDark ? '#181818' : '#FFFFFF',

      badgeCardBg: isDark ? '#151515' : '#FFFFFF',
      badgeCardBorder: isDark ? '#2B2B2B' : '#E5E7EB',
      badgeIconBg: isDark ? '#222222' : '#F3F4F6',
      badgeIconBorder: isDark ? '#2F2F2F' : '#E5E7EB',
      inlineChipBg: isDark ? '#1E1E1E' : '#F9FAFB',
      levelChipBg: isDark ? '#202020' : '#F3F4F6',
      badgeDivider: isDark ? '#262626' : '#EFEFEF',

      modalCloseBg: isDark ? '#1A1A1A' : '#FFFFFFE6',
      modalIconCardBg: isDark ? '#171717' : '#FFFFFF',
      primaryBadgeBg: isDark ? '#181818' : '#FAF7EC',

      badgesSummaryBg: isDark ? '#141414' : '#FBF8F1',
      progressButtonBg: isDark ? '#181818' : '#FFFFFF',
      emptyBadgeIconBg: isDark ? '#1A1A1A' : '#FFF8E7',

      shadowOpacityStrong: isDark ? 0.16 : 0.08,
      shadowOpacitySoft: isDark ? 0.12 : 0.06,
    };
  }, [theme, isDark]);

  const styles = useMemo(() => createStyles(theme, ui), [theme, ui]);

  const [data, setData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('points');

  const fetchBreakdown = useCallback(async () => {
    try {
      setIsLoading(true);
      const response = await axios.get(`${API_BASE_URL}/gamification/user-breakdown/${userId}`);
      setData(response.data || null);
    } catch (error) {
      console.error('Erro ao buscar conquistas:', error?.response?.data || error.message);
    } finally {
      setIsLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    fetchBreakdown();
  }, [fetchBreakdown]);

  const handleOpenBadgesProgress = () => {
    navigation.navigate('BadgesProgressScreen', { userId });
  };

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" backgroundColor={theme.primary} translucent={false} />
        <ActivityIndicator size="large" color={theme.primary} />
      </SafeAreaView>
    );
  }

  if (!data) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" backgroundColor={theme.primary} translucent={false} />
        <Text style={styles.title}>Não foi possível carregar os dados.</Text>
      </SafeAreaView>
    );
  }

  const { user, stats, pointsBreakdown, badges } = data;

  const safeBadges =
    badges && typeof badges === 'object'
      ? {
          ...badges,
          featured: Array.isArray(badges.featured) ? badges.featured : [],
          total: badges.total || 0,
        }
      : { featured: [], total: 0 };

  const rows = [
    {
      label: 'Livros adicionados',
      value: stats.booksAdded,
      points: pointsBreakdown.booksAddedPoints,
      icon: 'library-books',
      color: '#C98B2E',
    },
    {
      label: 'Livros concluídos',
      value: stats.booksCompleted,
      points: pointsBreakdown.booksCompletedPoints,
      icon: 'check-circle',
      color: '#2F9E74',
    },
    {
      label: 'Páginas lidas',
      value: stats.pagesRead,
      points: pointsBreakdown.pagesReadPoints,
      icon: 'menu-book',
      color: '#3F7CAC',
    },
    {
      label: 'Empréstimos concluídos',
      value: stats.completedLoansCount,
      points: pointsBreakdown.completedLoansPoints,
      icon: 'swap-horiz',
      color: '#A97142',
    },
    {
      label: 'Amigos',
      value: stats.friendsCount,
      points: pointsBreakdown.friendsPoints,
      icon: 'groups',
      color: '#8C1C3A',
    },
  ];

  const legendaryCount = getBadgeCountByRarity(safeBadges.featured, 'legendary');
  const epicCount = getBadgeCountByRarity(safeBadges.featured, 'epic');
  const rareCount = getBadgeCountByRarity(safeBadges.featured, 'rare');
  const commonCount = getBadgeCountByRarity(safeBadges.featured, 'common');

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={theme.primary} translucent={false} />

      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.iconBtn}>
          <Icon name="arrow-back" size={24} color={ui.onPrimary} />
        </TouchableOpacity>
        <Text style={styles.topTitle}>Conquistas</Text>
        <View style={styles.iconBtn} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.profileCard}>
          <View style={styles.profileGlowLeft} />
          <View style={styles.profileGlowRight} />

          <View style={styles.avatarContainer}>
            {user.photo ? (
              <Image source={{ uri: user.photo }} style={styles.avatar} />
            ) : (
              <View style={styles.avatarFallback}>
                <Text style={styles.avatarText}>{user.name?.charAt(0)?.toUpperCase()}</Text>
              </View>
            )}
            <View style={styles.badgeOnline} />
          </View>

          <Text style={styles.name}>{user.name}</Text>
          {!!user.username && <Text style={styles.username}>@{user.username}</Text>}

          {safeBadges.total > 0 && (
            <View style={styles.rarityPillRow}>
              {legendaryCount > 0 && (
                <View style={[styles.rarityPill, styles.rarityPillLegendary]}>
                  <IconCommunity name="crown" size={15} color={AWARD_COLORS.gold} />
                  <Text style={[styles.rarityPillText, { color: AWARD_COLORS.gold }]}>
                    {legendaryCount}
                  </Text>
                </View>
              )}

              {epicCount > 0 && (
                <View style={[styles.rarityPill, styles.rarityPillEpic]}>
                  <IconCommunity name="seal-variant" size={15} color={AWARD_COLORS.ruby} />
                  <Text style={[styles.rarityPillText, { color: AWARD_COLORS.ruby }]}>
                    {epicCount}
                  </Text>
                </View>
              )}

              {rareCount > 0 && (
                <View style={[styles.rarityPill, styles.rarityPillRare]}>
                  <IconCommunity name="medal" size={15} color={AWARD_COLORS.silver} />
                  <Text style={[styles.rarityPillText, { color: AWARD_COLORS.silver }]}>
                    {rareCount}
                  </Text>
                </View>
              )}

              {commonCount > 0 && (
                <View style={[styles.rarityPill, styles.rarityPillCommon]}>
                  <IconCommunity name="shield-star" size={15} color={AWARD_COLORS.bronze} />
                  <Text style={[styles.rarityPillText, { color: AWARD_COLORS.bronze }]}>
                    {commonCount}
                  </Text>
                </View>
              )}
            </View>
          )}

          <View style={styles.pointsBox}>
            <View>
              <Text style={styles.pointsValue}>{stats.totalPoints}</Text>
              <Text style={styles.pointsLabel}>pontos totais</Text>
            </View>

            <View style={styles.pointsCircle}>
              <Icon name="workspace-premium" size={26} color={AWARD_COLORS.gold} />
            </View>
          </View>
        </View>

        <View style={styles.tabRow}>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'points' && styles.tabActive]}
            onPress={() => setActiveTab('points')}
          >
            <Icon
              name="emoji-events"
              size={18}
              color={activeTab === 'points' ? AWARD_COLORS.gold : theme.textSecondary}
            />
            <Text style={[styles.tabText, activeTab === 'points' && styles.tabTextActive]}>
              Pontos
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tab, activeTab === 'badges' && styles.tabActive]}
            onPress={() => setActiveTab('badges')}
          >
            <IconCommunity
              name="medal"
              size={18}
              color={activeTab === 'badges' ? AWARD_COLORS.gold : theme.textSecondary}
            />
            <Text style={[styles.tabText, activeTab === 'badges' && styles.tabTextActive]}>
              Selos ({safeBadges.total || 0})
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.section}>
          {activeTab === 'points' ? (
            <>
              <View style={styles.sectionHeader}>
                <View style={styles.sectionIconWrap}>
                  <Icon name="emoji-events" size={18} color={AWARD_COLORS.gold} />
                </View>
                <Text style={styles.sectionTitle}>Como os pontos foram conquistados</Text>
              </View>

              {rows.map((item, index) => (
                <View
                  key={item.label}
                  style={[styles.rowCard, index === rows.length - 1 && styles.rowCardLast]}
                >
                  <View style={styles.rowLeft}>
                    <View style={[styles.rowIcon, { backgroundColor: item.color + '18' }]}>
                      <Icon name={item.icon} size={22} color={item.color} />
                    </View>

                    <View style={styles.rowContent}>
                      <Text style={styles.rowLabel}>{item.label}</Text>
                      <View style={styles.rowValueBadge}>
                        <Text style={styles.rowValue}>{item.value}</Text>
                      </View>
                    </View>
                  </View>

                  <View style={styles.pointsBadge}>
                    <Text style={styles.rowPoints}>{item.points}</Text>
                    <Text style={styles.pointsUnit}>pts</Text>
                  </View>
                </View>
              ))}
            </>
          ) : (
            <>
              <View style={styles.sectionHeader}>
                <View style={styles.sectionIconWrap}>
                  <IconCommunity name="medal" size={18} color={AWARD_COLORS.gold} />
                </View>
                <Text style={styles.sectionTitle}>Selos conquistados</Text>
              </View>

              <BadgesSection
                badges={safeBadges}
                theme={theme}
                ui={ui}
                onOpenProgress={handleOpenBadgesProgress}
              />
            </>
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
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 3 },
      shadowOpacity: 0.08,
      shadowRadius: 6,
      elevation: 4,
    },

    iconBtn: {
      width: 40,
      height: 40,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 12,
    },

    topTitle: {
      flex: 1,
      textAlign: 'center',
      color: ui.onPrimary,
      fontSize: 22,
      fontWeight: '800',
      letterSpacing: 0.4,
      marginHorizontal: 12,
    },

    content: {
      padding: 16,
      paddingBottom: 30,
    },

    profileCard: {
      backgroundColor: ui.pageCardBg,
      borderRadius: 28,
      padding: 24,
      borderWidth: 1,
      borderColor: ui.pageCardBorder,
      alignItems: 'center',
      marginBottom: 16,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 12 },
      shadowOpacity: ui.shadowOpacityStrong,
      shadowRadius: 18,
      elevation: 8,
      overflow: 'hidden',
    },

    profileGlowLeft: {
      position: 'absolute',
      top: -34,
      left: -24,
      width: 110,
      height: 110,
      borderRadius: 55,
      backgroundColor: ui.profileGlowLeft,
    },

    profileGlowRight: {
      position: 'absolute',
      bottom: -30,
      right: -20,
      width: 100,
      height: 100,
      borderRadius: 50,
      backgroundColor: ui.profileGlowRight,
    },

    avatarContainer: {
      position: 'relative',
      marginBottom: 14,
    },

    avatar: {
      width: 92,
      height: 92,
      borderRadius: 46,
      borderWidth: 3,
      borderColor: AWARD_COLORS.gold,
    },

    avatarFallback: {
      width: 92,
      height: 92,
      borderRadius: 46,
      backgroundColor: theme.primary,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 3,
      borderColor: AWARD_COLORS.gold,
    },

    avatarText: {
      fontSize: 36,
      fontWeight: '800',
      color: theme.newText,
    },

    badgeOnline: {
      position: 'absolute',
      bottom: 2,
      right: 2,
      width: 18,
      height: 18,
      borderRadius: 9,
      backgroundColor: '#2F9E74',
      borderWidth: 2.5,
      borderColor: theme.card,
    },

    name: {
      fontSize: 24,
      fontWeight: '900',
      color: theme.text,
      marginBottom: 4,
      letterSpacing: 0.2,
    },

    username: {
      fontSize: 14,
      color: theme.textSecondary,
      marginBottom: 14,
      fontWeight: '500',
    },

    rarityPillRow: {
      flexDirection: 'row',
      gap: 8,
      marginBottom: 16,
      flexWrap: 'wrap',
      justifyContent: 'center',
    },

    rarityPill: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 999,
      borderWidth: 1,
      gap: 4,
    },

    rarityPillLegendary: {
      backgroundColor: ui.isDark ? '#2D2410' : '#FFF8E4',
      borderColor: AWARD_COLORS.gold + '55',
    },

    rarityPillEpic: {
      backgroundColor: ui.isDark ? '#26161B' : '#FAF1F4',
      borderColor: AWARD_COLORS.ruby + '55',
    },

    rarityPillRare: {
      backgroundColor: ui.isDark ? '#1D232B' : '#F7F8FA',
      borderColor: AWARD_COLORS.silver + '55',
    },

    rarityPillCommon: {
      backgroundColor: ui.isDark ? '#241D18' : '#FBF4EE',
      borderColor: AWARD_COLORS.bronze + '55',
    },

    rarityPillText: {
      fontSize: 13,
      fontWeight: '900',
    },

    pointsBox: {
      marginTop: 2,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: ui.pointsBoxBg,
      borderRadius: 18,
      paddingVertical: 14,
      paddingHorizontal: 18,
      width: '100%',
      borderWidth: 1,
      borderColor: theme.border,
    },

    pointsCircle: {
      width: 56,
      height: 56,
      borderRadius: 28,
      backgroundColor: ui.pointsCircleBg,
      alignItems: 'center',
      justifyContent: 'center',
      marginLeft: 12,
      borderWidth: 1,
      borderColor: AWARD_COLORS.gold + '40',
    },

    pointsValue: {
      fontSize: 32,
      fontWeight: '900',
      color: theme.text,
      letterSpacing: 0.5,
    },

    pointsLabel: {
      fontSize: 13,
      color: theme.textSecondary,
      marginTop: 4,
      fontWeight: '600',
      letterSpacing: 0.2,
    },

    tabRow: {
      flexDirection: 'row',
      backgroundColor: ui.tabRowBg,
      borderRadius: 18,
      padding: 4,
      marginBottom: 16,
      borderWidth: 1,
      borderColor: theme.border,
    },

    tab: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 11,
      borderRadius: 14,
      gap: 6,
    },

    tabActive: {
      backgroundColor: ui.tabActiveBg,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: ui.shadowOpacitySoft,
      shadowRadius: 4,
      elevation: 2,
    },

    tabText: {
      fontSize: 14,
      fontWeight: '700',
      color: theme.textSecondary,
    },

    tabTextActive: {
      color: AWARD_COLORS.gold,
    },

    section: {
      backgroundColor: ui.pageCardBg,
      borderRadius: 28,
      padding: 20,
      borderWidth: 1,
      borderColor: ui.pageCardBorder,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 5 },
      shadowOpacity: ui.shadowOpacitySoft,
      shadowRadius: 12,
      elevation: 4,
    },

    sectionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 18,
    },

    sectionIconWrap: {
      width: 34,
      height: 34,
      borderRadius: 12,
      backgroundColor: ui.isDark ? '#2B2413' : '#FFF7E2',
      alignItems: 'center',
      justifyContent: 'center',
    },

    sectionTitle: {
      fontSize: 18,
      fontWeight: '900',
      color: theme.text,
      marginLeft: 10,
      letterSpacing: 0.2,
      flex: 1,
    },

    rowCard: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 16,
      paddingHorizontal: 12,
      borderBottomWidth: 1,
      borderBottomColor: theme.border,
      borderRadius: 14,
      marginBottom: 4,
    },

    rowCardLast: {
      borderBottomWidth: 0,
      marginBottom: 0,
    },

    rowLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      flex: 1,
    },

    rowIcon: {
      width: 48,
      height: 48,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 14,
    },

    rowContent: {
      flex: 1,
    },

    rowLabel: {
      fontSize: 15,
      fontWeight: '700',
      color: theme.text,
      marginBottom: 6,
      letterSpacing: 0.2,
    },

    rowValueBadge: {
      backgroundColor: ui.rowValueBadgeBg,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 10,
      alignSelf: 'flex-start',
      borderWidth: 1,
      borderColor: theme.border,
    },

    rowValue: {
      fontSize: 13,
      color: theme.textSecondary,
      fontWeight: '700',
    },

    pointsBadge: {
      backgroundColor: ui.pointsBadgeBg,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 12,
      alignItems: 'center',
      marginLeft: 12,
      borderWidth: 1,
      borderColor: AWARD_COLORS.gold + '35',
      minWidth: 62,
    },

    rowPoints: {
      fontSize: 16,
      fontWeight: '900',
      color: AWARD_COLORS.gold,
      letterSpacing: 0.3,
    },

    pointsUnit: {
      fontSize: 11,
      fontWeight: '700',
      color: theme.textSecondary,
      marginTop: 2,
    },

    title: {
      textAlign: 'center',
      color: theme.text,
      fontSize: 16,
      fontWeight: '700',
    },
  });