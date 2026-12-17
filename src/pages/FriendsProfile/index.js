// FriendsProfile.js
import React, {
  useContext,
  useEffect,
  useState,
  useCallback,
  useMemo,
} from 'react';
import {
  Text,
  StyleSheet,
  FlatList,
  ScrollView,
  View,
  Image,
  TouchableOpacity,
  ActivityIndicator,
  TextInput,
  Keyboard,
  StatusBar,
  useWindowDimensions,
  Platform,
  Modal,
  Animated,
} from 'react-native';
import { useNavigation, useIsFocused } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import IconCommunity from 'react-native-vector-icons/MaterialCommunityIcons';
import LottieView from 'lottie-react-native';
import axios from 'axios';
import { BannerAdSize } from 'react-native-google-mobile-ads';
import AdBanner from '../../ads/AdBanner';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';

import { AuthContext } from '../../../context/AuthContext.js';
import { ThemeContext } from '../../../context/ThemeContext.js';
import { API_BASE_URL } from '../../config/api.js';
import { t, getLocale } from '../../i18n';

import { ScreenHeader } from '../../components/ui';
const ELEV = 2;
const REQUEST_TIMEOUT = 15000;

const AWARD_COLORS = {
  gold: '#D4AF37',
  ruby: '#8C1C3A',
  silver: '#B8BCC6',
  bronze: '#A97142',
};

const RARITY_CONFIG = {
  legendary: { color: '#C9A227', label: 'Lendário', icon: 'crown', order: 0 },
  epic: { color: '#8E243D', label: 'Épico', icon: 'seal-variant', order: 1 },
  rare: { color: '#8C96A5', label: 'Raro', icon: 'medal', order: 2 },
  common: { color: '#9A6B3F', label: 'Comum', icon: 'shield-star', order: 3 },
};

const RARITY_PILL_COLORS = {
  legendary: { bg: '#2C2410', border: '#C9A227', text: '#C9A227', icon: '#C9A227' },
  epic: { bg: '#2B0C18', border: '#8E243D', text: '#C4566E', icon: '#C4566E' },
  rare: { bg: '#1A1D22', border: '#8C96A5', text: '#8C96A5', icon: '#8C96A5' },
  common: { bg: '#221A0F', border: '#9A6B3F', text: '#B88A55', icon: '#B88A55' },
};

// ─── Config de visibilidade ───────────────────────────────────────────────────
const VISIBILITY_CONFIG = {
  public: { label: 'Aberto ao Público', icon: 'public', color: '#2F9E74', bg: '#EDFAF4' },
  friends: { label: 'Visível para Amigos', icon: 'people', color: '#C98B2E', bg: '#FFF8E4' },
  private: { label: 'Biblioteca Privada', icon: 'lock', color: '#DC3545', bg: '#FFF1F3' },
};

// ─── Pill de visibilidade ─────────────────────────────────────────────────────
function VisibilityTag({ visibility }) {
  const cfg = VISIBILITY_CONFIG[visibility] || VISIBILITY_CONFIG.public;
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        marginTop: 5,
        alignSelf: 'flex-start',
        backgroundColor: cfg.bg,
        borderRadius: 999,
        paddingHorizontal: 9,
        paddingVertical: 4,
      }}
    >
      <Icon name={cfg.icon} size={13} color={cfg.color} />
      <Text style={{ fontSize: 12, fontWeight: '700', color: cfg.color }}>
        {t(cfg.label)}
      </Text>
    </View>
  );
}

// ─────────────────────────────────────────────
// Pills de selos abaixo do avatar
// ─────────────────────────────────────────────
function AvatarBadgePills({ badges }) {
  if (!Array.isArray(badges) || badges.length === 0) return null;

  const sorted = [...badges].sort((a, b) => {
    const orderA = RARITY_CONFIG[a?.badge?.rarity]?.order ?? 99;
    const orderB = RARITY_CONFIG[b?.badge?.rarity]?.order ?? 99;
    return orderA - orderB;
  });

  const topBadges = sorted.slice(0, 4);

  return (
    <View style={pillStyles.row}>
      {topBadges.map((badgeItem, idx) => {
        const rarity = badgeItem?.badge?.rarity || 'common';
        const colors = RARITY_PILL_COLORS[rarity] || RARITY_PILL_COLORS.common;
        const iconName = badgeItem?.badge?.icon || 'workspace-premium';

        return (
          <View
            key={`pill-${idx}`}
            style={[
              pillStyles.pill,
              { backgroundColor: colors.bg, borderColor: colors.border },
            ]}
          >
            <Icon name={iconName} size={13} color={colors.icon} />
            <Text style={[pillStyles.pillText, { color: colors.text }]}>
              {badgeItem.level ?? 1}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const pillStyles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 8 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, borderWidth: 1.5 },
  pillText: { fontSize: 12, fontWeight: '800' },
});

// ─────────────────────────────────────────────
// Modal de detalhes de selo
// ─────────────────────────────────────────────
function BadgeDetailsModal({ visible, badgeItem, onClose, theme }) {
  if (!badgeItem?.badge) return null;

  const rarity = badgeItem.badge.rarity || 'common';
  const rarityConfig = RARITY_CONFIG[rarity] || RARITY_CONFIG.common;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', padding: 22 }}>
        <View
          style={{
            backgroundColor: theme.card,
            borderRadius: 28,
            overflow: 'hidden',
            borderWidth: 1,
            borderColor: `${rarityConfig.color}40`,
          }}
        >
          <View
            style={{
              height: 80,
              backgroundColor: `${rarityConfig.color}18`,
              borderBottomWidth: 1,
              borderBottomColor: `${rarityConfig.color}25`,
            }}
          />

          <TouchableOpacity
            onPress={onClose}
            style={{
              position: 'absolute', top: 14, right: 14,
              width: 36, height: 36, borderRadius: 18,
              backgroundColor: `${theme.card}E6`,
              alignItems: 'center', justifyContent: 'center',
            }}
          >
            <Icon name="close" size={22} color={theme.textSecondary} />
          </TouchableOpacity>

          <View style={{ marginTop: -38, paddingHorizontal: 22, paddingBottom: 24 }}>
            <View style={{ alignItems: 'center' }}>
              <View
                style={{
                  width: 76, height: 76, borderRadius: 22,
                  backgroundColor: theme.card,
                  borderWidth: 2, borderColor: rarityConfig.color,
                  alignItems: 'center', justifyContent: 'center',
                  shadowColor: rarityConfig.color,
                  shadowOffset: { width: 0, height: 8 },
                  shadowOpacity: 0.18, shadowRadius: 12, elevation: 5,
                }}
              >
                <Icon name={badgeItem.badge.icon || 'workspace-premium'} size={36} color={rarityConfig.color} />
              </View>

              <View
                style={{
                  marginTop: 12, flexDirection: 'row', alignItems: 'center',
                  backgroundColor: `${rarityConfig.color}14`,
                  borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6,
                  borderWidth: 1, borderColor: `${rarityConfig.color}28`,
                }}
              >
                <IconCommunity name={rarityConfig.icon} size={14} color={rarityConfig.color} />
                <Text style={{ marginLeft: 6, color: rarityConfig.color, fontWeight: '800', fontSize: 12 }}>
                  {t(rarityConfig.label)}
                </Text>
              </View>

              <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, textAlign: 'center', marginTop: 12 }}>
                {badgeItem.badge.name}
              </Text>

              {!!badgeItem.level && (
                <View style={{ marginTop: 8, backgroundColor: `${rarityConfig.color}12`, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5 }}>
                  <Text style={{ fontSize: 12, fontWeight: '800', color: rarityConfig.color }}>
                    {t('Nível {{level}}', { level: badgeItem.level })}
                  </Text>
                </View>
              )}

              <Text style={{ fontSize: 13, lineHeight: 20, color: theme.textSecondary, textAlign: 'center', marginTop: 14, marginBottom: 16 }}>
                {badgeItem.badge.description}
              </Text>

              {!!badgeItem.earnedAt && (
                <Text style={{ color: theme.textSecondary, fontSize: 12, fontWeight: '600' }}>
                  {t('Conquistado em {{date}}', { date: new Date(badgeItem.earnedAt).toLocaleDateString(getLocale()) })}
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
// Aba de Conquistas
// ─────────────────────────────────────────────

function AchievementsTab({ friendId, theme, navigation, mutualFriendsCount }) {
  const [gamData, setGamData]             = useState(null);
  const [loading, setLoading]             = useState(true);
  const [selectedBadge, setSelectedBadge] = useState(null);
  const [expanded, setExpanded]           = useState(false);

  useEffect(() => {
    let cancelled = false;
    const loadAchievements = async () => {
      try {
        setLoading(true);
        const res = await axios.get(`${API_BASE_URL}/gamification/user-breakdown/${friendId}`, { timeout: REQUEST_TIMEOUT });
        if (!cancelled) setGamData(res.data || null);
      } catch {
        if (!cancelled) setGamData(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    if (friendId) {
      loadAchievements();
    } else {
      setGamData(null);
      setLoading(false);
    }

    return () => { cancelled = true; };
  }, [friendId]);

  if (loading) {
    return (
      <View style={{ paddingHorizontal: 12, paddingBottom: 16 }}>
        <View style={{ paddingVertical: 32, alignItems: 'center' }}>
          <ActivityIndicator size="small" color={AWARD_COLORS.gold} />
        </View>
      </View>
    );
  }

  if (!gamData) {
    return (
      <View style={{ paddingHorizontal: 12, paddingBottom: 16 }}>
        <View style={{ paddingVertical: 32, alignItems: 'center' }}>
          <Text style={{ color: theme.textSecondary }}>{t('Nenhuma conquista encontrada.')}</Text>
        </View>
      </View>
    );
  }

  const { stats, pointsBreakdown, badges } = gamData;
  const safeFeatured = Array.isArray(badges?.featured) ? badges.featured : [];
  const safeTotal    = badges?.total || 0;

  const countByRarity = (rarity) => safeFeatured.filter((b) => b?.badge?.rarity === rarity).length;

  const pointRows = [
    { label: 'Livros adicionados',     value: stats.booksAdded,          points: pointsBreakdown.booksAddedPoints,     icon: 'library-books', color: '#C98B2E' },
    { label: 'Livros concluídos',      value: stats.booksCompleted,      points: pointsBreakdown.booksCompletedPoints, icon: 'check-circle',  color: '#2F9E74' },
    { label: 'Páginas lidas',          value: stats.pagesRead,           points: pointsBreakdown.pagesReadPoints,      icon: 'menu-book',     color: '#3F7CAC' },
    { label: 'Empréstimos concluídos', value: stats.completedLoansCount, points: pointsBreakdown.completedLoansPoints, icon: 'swap-horiz',    color: '#A97142' },
    {
      label:  'Amigos',
      value:  mutualFriendsCount ?? stats.friendsCount, // ← usa a contagem real de mútuos, com fallback para o valor da API
      points: pointsBreakdown.friendsPoints,
      icon:   'groups',
      color:  '#8C1C3A',
    },
  ];

  const visibleBadges = expanded ? safeFeatured : safeFeatured.slice(0, 4);

  return (
    <View style={{ paddingHorizontal: 12, paddingBottom: 16 }}>
      {/* Card de pontos */}
      <View style={[stylesGam.card, { backgroundColor: theme.card, borderColor: theme.border, marginTop: 12 }]}>
        <View style={stylesGam.cardHeader}>
          <View style={stylesGam.iconWrap}>
            <Icon name="emoji-events" size={17} color={AWARD_COLORS.gold} />
          </View>
          <Text style={[stylesGam.cardTitle, { color: theme.text }]}>{t('Conquistas')}</Text>
          <TouchableOpacity
            onPress={() => navigation.navigate('RankingUserDetail', { userId: friendId })}
            style={[stylesGam.detailsBtn, { borderColor: `${AWARD_COLORS.gold}45` }]}
            activeOpacity={0.8}
          >
            <Text style={[stylesGam.detailsBtnText, { color: AWARD_COLORS.gold }]}>{t('Ver tudo')}</Text>
            <Icon name="chevron-right" size={14} color={AWARD_COLORS.gold} />
          </TouchableOpacity>
        </View>

        <View style={[stylesGam.pointsBox, { backgroundColor: theme.bg, borderColor: theme.border }]}>
          <View>
            <Text style={[stylesGam.pointsValue, { color: theme.text }]}>{stats.totalPoints}</Text>
            <Text style={[stylesGam.pointsLabel, { color: theme.textSecondary }]}>{t('pontos totais')}</Text>
          </View>
          <View style={[stylesGam.pointsCircle, { backgroundColor: theme.bg }]}>
            <Icon name="workspace-premium" size={22} color={AWARD_COLORS.gold} />
          </View>
        </View>

        {safeTotal > 0 && (
          <View style={stylesGam.rarityRow}>
            {[
              { rarity: 'legendary', count: countByRarity('legendary'), iconName: 'crown',        color: AWARD_COLORS.gold,   bg: '#FFF8E4' },
              { rarity: 'epic',      count: countByRarity('epic'),      iconName: 'seal-variant', color: AWARD_COLORS.ruby,   bg: '#FAF1F4' },
              { rarity: 'rare',      count: countByRarity('rare'),      iconName: 'medal',        color: AWARD_COLORS.silver, bg: '#F7F8FA' },
              { rarity: 'common',    count: countByRarity('common'),    iconName: 'shield-star',  color: AWARD_COLORS.bronze, bg: '#FBF4EE' },
            ]
              .filter((r) => r.count > 0)
              .map((r) => (
                <View key={r.rarity} style={[stylesGam.rarityPill, { backgroundColor: r.bg, borderColor: `${r.color}55` }]}>
                  <IconCommunity name={r.iconName} size={13} color={r.color} />
                  <Text style={[stylesGam.rarityPillText, { color: r.color }]}>{r.count}</Text>
                </View>
              ))}
          </View>
        )}

        <View style={[stylesGam.divider, { backgroundColor: theme.border }]} />

        {pointRows.map((row, idx) => (
          <View
            key={row.label}
            style={[
              stylesGam.pointRow,
              idx < pointRows.length - 1 && { borderBottomWidth: 1, borderBottomColor: theme.border },
            ]}
          >
            <View style={[stylesGam.pointRowIcon, { backgroundColor: `${row.color}18` }]}>
              <Icon name={row.icon} size={18} color={row.color} />
            </View>
            <Text style={[stylesGam.pointRowLabel, { color: theme.text }]} numberOfLines={1}>{t(row.label)}</Text>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={[stylesGam.pointRowValue, { color: theme.textSecondary }]}>{row.value}</Text>
              <Text style={[stylesGam.pointRowPts, { color: AWARD_COLORS.gold }]}>{row.points} pts</Text>
            </View>
          </View>
        ))}
      </View>

      {/* Card de selos */}
      {safeTotal > 0 && (
        <View style={[stylesGam.card, { backgroundColor: theme.card, borderColor: theme.border, marginTop: 12 }]}>
          <View style={stylesGam.cardHeader}>
            <View style={stylesGam.iconWrap}>
              <IconCommunity name="medal" size={17} color={AWARD_COLORS.gold} />
            </View>
            <Text style={[stylesGam.cardTitle, { color: theme.text }]}>{t('Selos ({{count}})', { count: safeTotal })}</Text>
          </View>

          <View style={stylesGam.badgeGrid}>
            {visibleBadges.map((badgeItem, idx) => {
              if (!badgeItem?.badge) return null;
              const rarity = badgeItem.badge.rarity || 'common';
              const config = RARITY_CONFIG[rarity] || RARITY_CONFIG.common;

              return (
                <TouchableOpacity
                  key={`${badgeItem.badgeCode}-${idx}`}
                  style={[stylesGam.badgeMini, { backgroundColor: theme.bg, borderColor: `${config.color}30` }]}
                  onPress={() => setSelectedBadge(badgeItem)}
                  activeOpacity={0.8}
                >
                  <View style={[stylesGam.badgeMiniIconWrap, { backgroundColor: `${config.color}14` }]}>
                    <Icon name={badgeItem.badge.icon || 'workspace-premium'} size={20} color={config.color} />
                  </View>
                  <Text style={[stylesGam.badgeMiniName, { color: theme.text }]} numberOfLines={2}>
                    {badgeItem.badge.name}
                  </Text>
                  <View style={[stylesGam.badgeMiniRarityPill, { backgroundColor: `${config.color}14` }]}>
                    <IconCommunity name={config.icon} size={9} color={config.color} />
                    <Text style={[stylesGam.badgeMiniRarityText, { color: config.color }]}>{t(config.label)}</Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>

          {safeFeatured.length > 4 && (
            <TouchableOpacity
              onPress={() => setExpanded((v) => !v)}
              style={[stylesGam.expandBtn, { borderTopColor: theme.border }]}
              activeOpacity={0.8}
            >
              <Text style={[stylesGam.expandBtnText, { color: AWARD_COLORS.gold }]}>
                {expanded ? t('Ver menos') : t('Ver todos ({{count}})', { count: safeFeatured.length })}
              </Text>
              <Icon name={expanded ? 'expand-less' : 'expand-more'} size={18} color={AWARD_COLORS.gold} />
            </TouchableOpacity>
          )}
        </View>
      )}

      <BadgeDetailsModal
        visible={!!selectedBadge}
        badgeItem={selectedBadge}
        onClose={() => setSelectedBadge(null)}
        theme={theme}
      />
    </View>
  );
}

const stylesGam = StyleSheet.create({
  card: { borderRadius: 20, padding: 16, borderWidth: 1, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.07, shadowRadius: 10, elevation: 3 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 14 },
  iconWrap: { width: 30, height: 30, borderRadius: 10, backgroundColor: '#FFF7E2', alignItems: 'center', justifyContent: 'center' },
  cardTitle: { fontSize: 15, fontWeight: '900', marginLeft: 8, flex: 1, letterSpacing: 0.2 },
  detailsBtn: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5, gap: 2 },
  detailsBtnText: { fontSize: 12, fontWeight: '800' },
  pointsBox: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderRadius: 14, paddingVertical: 12, paddingHorizontal: 14, marginBottom: 12, borderWidth: 1 },
  pointsValue: { fontSize: 28, fontWeight: '900', letterSpacing: 0.4 },
  pointsLabel: { fontSize: 12, fontWeight: '600', marginTop: 2 },
  pointsCircle: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: `${AWARD_COLORS.gold}40` },
  rarityRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 },
  rarityPill: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999, borderWidth: 1, gap: 4 },
  rarityPillText: { fontSize: 12, fontWeight: '900' },
  divider: { height: 1, marginBottom: 10 },
  pointRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, gap: 10 },
  pointRowIcon: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  pointRowLabel: { flex: 1, fontSize: 13, fontWeight: '700' },
  pointRowValue: { fontSize: 13, fontWeight: '700' },
  pointRowPts: { fontSize: 11, fontWeight: '800', marginTop: 1 },
  badgeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  badgeMini: { width: '47%', borderRadius: 14, padding: 10, borderWidth: 1, alignItems: 'flex-start' },
  badgeMiniIconWrap: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  badgeMiniName: { fontSize: 12, fontWeight: '800', lineHeight: 16, marginBottom: 6, minHeight: 32 },
  badgeMiniRarityPill: { flexDirection: 'row', alignItems: 'center', borderRadius: 999, paddingHorizontal: 6, paddingVertical: 3, gap: 3 },
  badgeMiniRarityText: { fontSize: 9, fontWeight: '800' },
  expandBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 12, paddingTop: 12, borderTopWidth: 1, gap: 4 },
  expandBtnText: { fontSize: 13, fontWeight: '800' },
});

// ─────────────────────────────────────────────
// Aba de Livros
// ─────────────────────────────────────────────
function BooksTab({ sections, canSeeBooks, friendVisibility, resolveCoverUri, handleBookPress, isGridView, theme, styles }) {
  if (!canSeeBooks) {
    return (
      <View style={{ padding: 32, alignItems: 'center' }}>
        <Icon name="lock" size={40} color={theme.textSecondary} style={{ marginBottom: 12, opacity: 0.5 }} />
        <Text style={{ color: theme.textSecondary, textAlign: 'center', lineHeight: 20 }}>
          {friendVisibility === 'private'
            ? t('Este perfil é privado. Não é possível visualizar os livros.')
            : t('Este perfil é visível apenas para amigos mútuos.')}
        </Text>
      </View>
    );
  }

  if (sections.length === 0) {
    return (
      <View style={{ padding: 32, alignItems: 'center' }}>
        <Icon name="library-books" size={40} color={theme.textSecondary} style={{ marginBottom: 12, opacity: 0.4 }} />
        <Text style={{ color: theme.textSecondary, textAlign: 'center' }}>{t('Nenhum livro público encontrado.')}</Text>
      </View>
    );
  }

  const renderGridItem = ({ item }) => {
    const uri = resolveCoverUri(item);
    const imageSource = uri ? { uri } : require('../../../assets/noImageAvailable.jpg');
    return (
      <TouchableOpacity style={styles.card} onPress={() => handleBookPress(item)} activeOpacity={0.9}>
        <Image source={imageSource} style={styles.coverImage} resizeMode="cover" />
        <Text style={styles.bookTitleGrid} numberOfLines={2}>{item?.title || t('Sem título')}</Text>
        <Text style={styles.bookAuthorGrid} numberOfLines={1}>{item?.author || ''}</Text>
      </TouchableOpacity>
    );
  };

  return (
    <View style={{ paddingHorizontal: 12, paddingBottom: 16 }}>
      {sections.map((section) => (
        <View key={section.title} style={styles.sectionContainer}>
          <Text style={styles.sectionTitle} numberOfLines={1}>{t(section.title)}</Text>

          {isGridView ? (
            <FlatList
              data={section.books}
              renderItem={renderGridItem}
              keyExtractor={(book, idx) => String(book?._id ?? book?.id ?? `${book?.title ?? 'book'}-${idx}`)}
              horizontal
              showsHorizontalScrollIndicator={false}
              nestedScrollEnabled
              removeClippedSubviews={false}
              windowSize={5}
              initialNumToRender={6}
              maxToRenderPerBatch={6}
              contentContainerStyle={styles.gridRowContent}
            />
          ) : (
            section.books.map((item, idx) => {
              const uri = resolveCoverUri(item);
              const imageSource = uri ? { uri } : require('../../../assets/noImageAvailable.jpg');
              return (
                <TouchableOpacity
                  key={String(item?._id ?? item?.id ?? `${item?.title ?? 'book'}-${idx}`)}
                  style={styles.bookListItem}
                  onPress={() => handleBookPress(item)}
                  activeOpacity={0.9}
                >
                  <Image source={imageSource} style={styles.bookCover} resizeMode="cover" />
                  <View style={styles.bookDetails}>
                    <Text style={styles.bookTitleList} numberOfLines={1}>{item?.title || t('Sem título')}</Text>
                    <Text style={styles.bookAuthorList} numberOfLines={1}>{item?.author || ''}</Text>
                  </View>
                </TouchableOpacity>
              );
            })
          )}
        </View>
      ))}
    </View>
  );
}

// ─────────────────────────────────────────────
// Aba de Amigos  ✅ com VisibilityTag
// ─────────────────────────────────────────────
function FriendsTab({
  friends,
  loading,
  currentUserId,
  followMap,
  followLoadingMap,
  theme,
  styles,
  onOpenFriend,
  onToggleFollow,
}) {
  if (loading) {
    return (
      <View style={{ paddingHorizontal: 12, paddingBottom: 16 }}>
        <View style={{ paddingVertical: 32, alignItems: 'center' }}>
          <ActivityIndicator size="small" color={theme.primary} />
        </View>
      </View>
    );
  }

  if (!Array.isArray(friends) || friends.length === 0) {
    return (
      <View style={{ padding: 32, alignItems: 'center' }}>
        <Icon name="groups" size={40} color={theme.textSecondary} style={{ marginBottom: 12, opacity: 0.4 }} />
        <Text style={{ color: theme.textSecondary, textAlign: 'center' }}>
          {t('Nenhum amigo encontrado para este perfil.')}
        </Text>
      </View>
    );
  }

  return (
    <View style={{ paddingHorizontal: 12, paddingBottom: 16, paddingTop: 12 }}>
      {friends.map((item) => {
        const itemId = String(item?._id ?? '');
        const status = followMap[itemId] || { isFollowing: false, isFollowedBack: false };
        const isSelf = itemId === String(currentUserId);
        const loadingItem = !!followLoadingMap[itemId];
        const visibility = item?.visibility ?? 'public';

        let buttonLabel = t('Seguir');
        if (status.isFollowing) {
          buttonLabel = t('Seguindo');
        } else if (!status.isFollowing && status.isFollowedBack) {
          buttonLabel = t('Seguir de volta');
        }

        return (
          <TouchableOpacity
            key={itemId}
            style={styles.friendCard}
            activeOpacity={0.92}
            onPress={() => onOpenFriend(item)}
          >
            <View style={styles.friendCardLeft}>
              <Image
                source={
                  item?.foto_perfil
                    ? { uri: item.foto_perfil }
                    : require('../../../assets/perfilLendo.png')
                }
                style={styles.friendAvatar}
              />

              <View style={styles.friendInfo}>
                <Text style={styles.friendName} numberOfLines={1}>
                  {item?.name || t('Amigo')}
                </Text>

                {/* ✅ Badge de visibilidade no lugar do sobremim */}
                <VisibilityTag visibility={visibility} />
              </View>
            </View>

            {isSelf ? (
              <View style={styles.youBadge}>
                <Text style={styles.youBadgeText}>{t('Você')}</Text>
              </View>
            ) : (
              <TouchableOpacity
                style={[
                  styles.friendFollowButton,
                  status.isFollowing && styles.friendUnfollowButton,
                  loadingItem && { opacity: 0.7 },
                ]}
                disabled={loadingItem}
                onPress={() => onToggleFollow(itemId)}
                activeOpacity={0.9}
              >
                {loadingItem ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.friendFollowButtonText}>{buttonLabel}</Text>
                )}
              </TouchableOpacity>
            )}
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

// ─────────────────────────────────────────────
// Tela principal
// ─────────────────────────────────────────────
export default function FriendsProfile({ route }) {
  const navigation = useNavigation();
  const isFocused = useIsFocused();
  const { userMongoId, setTimeStamp } = useContext(AuthContext);
  const { theme, navTheme } = useContext(ThemeContext);
  const barStyle = navTheme.dark ? 'light-content' : 'dark-content';

  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const isSmall = width < 360;
  const isTablet = width >= 768;

  const BANNER_H = 50;


  const footerPad = BANNER_H + insets.bottom + 16;
  const AVATAR_SIZE = isSmall ? 88 : isTablet ? 120 : 96;
  const GRID_CARD_W = isTablet ? 160 : isSmall ? 124 : 140;
  const GRID_COVER_H = isTablet ? 190 : isSmall ? 148 : 160;

  const styles = useMemo(
    () => createStyles(theme, { isSmall, isTablet, AVATAR_SIZE, GRID_CARD_W, GRID_COVER_H, footerPad, BANNER_H, insetsBottom: insets.bottom }),
    [theme, isSmall, isTablet, AVATAR_SIZE, GRID_CARD_W, GRID_COVER_H, footerPad, BANNER_H, insets.bottom],
  );

  const [friendData, setFriendData] = useState(null);
  const [sections, setSections] = useState([]);
  const [profileFriends, setProfileFriends] = useState([]);
  const [topBadges, setTopBadges] = useState([]);
  const [isFollowing, setIsFollowing] = useState(false);
  const [isFollowedBack, setIsFollowedBack] = useState(false);
  const [profileFriendsLoading, setProfileFriendsLoading] = useState(false);
  const [friendsFollowMap, setFriendsFollowMap] = useState({});
  const [friendsFollowLoadingMap, setFriendsFollowLoadingMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isGridView] = useState(true);
  const [showSearch, setShowSearch] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [activeTab, setActiveTab] = useState('books');
  const tabIndicatorAnim = useState(new Animated.Value(0))[0];

  const { friendId } = route.params ?? {};

  const pick = (...vals) => vals.find((v) => typeof v === 'string' && v.trim().length > 0);

  const normalizeVisibility = (v) => {
    if (v == null) return 'public';
    const s = String(v).trim().toLowerCase();
    if (['public', 'publico', 'público', 'pblico'].includes(s)) return 'public';
    if (['private', 'privado', 'privada'].includes(s)) return 'private';
    if (['friends', 'amigos', 'friend', 'mutuos', 'mútuos'].includes(s)) return 'friends';
    return 'public';
  };

  const normalizeFriend = useCallback((u = {}) => {
    const name = pick(u?.name, u?.nome_completo, u?.nome, u?.username) || t('Amigo');
    const sobremim = pick(u?.sobremim, u?.sobre, u?.descricao) || t('Sem informações.');
    const photo = pick(u?.foto_perfil, u?.photoURL, u?.photoUrl, u?.photo_url, u?.avatar, u?.avatarUrl, u?.avatarURL, u?.imagem, u?.imageUrl);
    const visibility = normalizeVisibility(
      u?.visibility ?? u?.visibilidade_biblioteca ?? u?.visibilidadeBiblioteca ?? u?.libraryVisibility,
    );
    return {
      ...u,
      _id: String(u?._id ?? u?.id ?? u?.userId ?? u?.friendId ?? ''),
      name,
      sobremim,
      foto_perfil: photo,
      visibility,
    };
  }, []);

  const dedupeFriendsById = useCallback((list = []) => {
    const map = new Map();
    for (const item of list) {
      const id = String(item?._id ?? item?.id ?? item?.userId ?? item?.friendId ?? '');
      if (!id) continue;
      if (!map.has(id)) map.set(id, item);
    }
    return Array.from(map.values());
  }, []);

  const isBookPublic = (book) => {
    const v = book?.visibility ?? book?.visibilidade ?? book?.visibilidade_livro ?? book?.visibilidadeLivro ?? book?.publico ?? book?.isPublic;
    if (typeof v === 'boolean') return v;
    return normalizeVisibility(v) === 'public';
  };

  const normalizeBook = (b = {}) => {
    const title = pick(b?.title, b?.titulo, b?.nome, b?.name) || '';
    const author = pick(b?.author, b?.autor, b?.writer) || '';
    const genre = pick(b?.genre, b?.genero, b?.categoria) || 'Outros';
    const prateleiraRaw = pick(b?.prateleira, b?.shelf, b?.shelfName, b?.shelf_name, b?.estante);
    const prateleira = (prateleiraRaw && String(prateleiraRaw).trim()) || 'Sem prateleira';
    return {
      ...b,
      title,
      author,
      genre,
      prateleira,
      visibilityNormalized: normalizeVisibility(b?.visibility ?? b?.visibilidade ?? b?.visibilidade_livro),
    };
  };

  const joinUrl = (base, path) => {
    if (!base) return path;
    const b = String(base).replace(/\/+$/, '');
    const p = String(path).replace(/^\/+/, '');
    return `${b}/${p}`;
  };

  const resolveCoverUri = (book) => {
    const raw = pick(book?.coverUrl, book?.coverURL, book?.imageBook, book?.image_url, book?.cover, book?.thumbnail, book?.photo, book?.photoURL, book?.coverImageUrl) || '';
    if (!raw) return null;
    const trimmed = raw.trim();
    if (/^(https?:|data:|blob:)/i.test(trimmed)) return trimmed;
    return joinUrl(API_BASE_URL, trimmed);
  };

  const normalizeFriendsPayload = useCallback((data) => {
    const root = data?.data ?? data ?? {};
    const user = root?.user ?? root?.usuario ?? root?.profile ?? null;
    const booksCandidate = root?.books ?? root?.livros ?? root?.data?.books ?? root?.data?.livros ?? root;
    const booksArray = Array.isArray(booksCandidate) ? booksCandidate :
      Array.isArray(booksCandidate?.books) ? booksCandidate.books :
        Array.isArray(booksCandidate?.data) ? booksCandidate.data : [];
    return { user, books: booksArray };
  }, []);

  const categorizeBooksByShelf = useCallback((data = []) => {
    const categories = {};
    const normalized = (Array.isArray(data) ? data : []).map(normalizeBook).filter(isBookPublic);
    normalized.forEach((book) => {
      const shelf = book.prateleira || 'Sem prateleira';
      if (!categories[shelf]) categories[shelf] = { title: shelf, books: [] };
      categories[shelf].books.push(book);
    });
    const hasIntl = typeof Intl !== 'undefined';
    return Object.values(categories).sort((a, b) => {
      const A = String(a.title || '');
      const B = String(b.title || '');
      return hasIntl ? A.localeCompare(B, 'pt-BR') : A.localeCompare(B);
    });
  }, []);

  const fetchFollowStatus = useCallback(async () => {
    if (!userMongoId || !friendId) return;
    try {
      const res = await axios.get(`${API_BASE_URL}/connections/${userMongoId}/follow-status/${friendId}`, { timeout: REQUEST_TIMEOUT });
      const payload = res?.data?.data ?? res?.data ?? {};
      setIsFollowing(!!payload.isFollowing);
      setIsFollowedBack(!!payload.isFollowedBack);
    } catch {
      setIsFollowing(false);
      setIsFollowedBack(false);
    }
  }, [userMongoId, friendId]);

  const fetchTopBadges = useCallback(async () => {
    if (!friendId) return;
    try {
      const res = await axios.get(`${API_BASE_URL}/gamification/user-breakdown/${friendId}`, { timeout: REQUEST_TIMEOUT });
      const featured = res?.data?.badges?.featured;
      setTopBadges(Array.isArray(featured) ? featured : []);
    } catch {
      setTopBadges([]);
    }
  }, [friendId]);

  const fetchProfileFriends = useCallback(async () => {
    if (!friendId) { setProfileFriends([]); return; }
    try {
      setProfileFriendsLoading(true);
      const res = await axios.get(`${API_BASE_URL}/connections/${friendId}/mutual-friends`, { timeout: REQUEST_TIMEOUT });
      const payload = res?.data?.data ?? res?.data ?? [];
      const normalized = dedupeFriendsById((Array.isArray(payload) ? payload : []).map((item) => normalizeFriend(item)));
      setProfileFriends(normalized);
    } catch {
      setProfileFriends([]);
    } finally {
      setProfileFriendsLoading(false);
    }
  }, [friendId, normalizeFriend, dedupeFriendsById]);

  const fetchFriendsFollowStatus = useCallback(async (friendsList = []) => {
    if (!userMongoId || !Array.isArray(friendsList) || friendsList.length === 0) {
      setFriendsFollowMap({});
      return;
    }
    try {
      const results = await Promise.allSettled(
        friendsList.map(async (item) => {
          const targetId = String(item?._id ?? '');
          if (!targetId) return null;
          const res = await axios.get(`${API_BASE_URL}/connections/${userMongoId}/follow-status/${targetId}`, { timeout: REQUEST_TIMEOUT });
          const payload = res?.data?.data ?? res?.data ?? {};
          return { targetId, isFollowing: !!payload.isFollowing, isFollowedBack: !!payload.isFollowedBack };
        }),
      );
      const nextMap = {};
      for (const result of results) {
        if (result.status !== 'fulfilled' || !result.value?.targetId) continue;
        nextMap[result.value.targetId] = { isFollowing: result.value.isFollowing, isFollowedBack: result.value.isFollowedBack };
      }
      setFriendsFollowMap(nextMap);
    } catch {
      setFriendsFollowMap({});
    }
  }, [userMongoId]);

  const fetchFriendData = useCallback(async () => {
    if (!friendId) { setLoading(false); setError(t('Amigo não informado.')); return; }
    try {
      setLoading(true);
      setError(null);
      const res = await axios.get(`${API_BASE_URL}/users/id/${friendId}/friends`, { timeout: REQUEST_TIMEOUT });
      const { user, books } = normalizeFriendsPayload(res.data);
      setFriendData(user ? normalizeFriend(user) : null);
      setSections(categorizeBooksByShelf(Array.isArray(books) ? books : []));
      await Promise.allSettled([fetchFollowStatus(), fetchTopBadges(), fetchProfileFriends()]);
      setTimeStamp(new Date());
    } catch {
      setError(t('Erro ao carregar informações.'));
      setFriendData(null);
      setSections([]);
      setTopBadges([]);
      setProfileFriends([]);
      setIsFollowing(false);
      setIsFollowedBack(false);
      setFriendsFollowMap({});
    } finally {
      setLoading(false);
    }
  }, [friendId, normalizeFriendsPayload, normalizeFriend, categorizeBooksByShelf, fetchFollowStatus, fetchTopBadges, fetchProfileFriends, setTimeStamp]);

  const handleAdicionarAmizade = useCallback(async (followerId, followingId) => {
    await axios.post(`${API_BASE_URL}/connections`, { follower: followerId, following: followingId }, { timeout: REQUEST_TIMEOUT, headers: { 'Content-Type': 'application/json' } });
  }, []);

  const handleDeixarDeSeguir = useCallback(async (followerId, followingId) => {
    await axios.delete(`${API_BASE_URL}/connections/${followerId}/${followingId}`, { timeout: REQUEST_TIMEOUT });
  }, []);

  const toggleFollow = useCallback(async () => {
    setTimeStamp(new Date());
    try {
      if (isFollowing) {
        await handleDeixarDeSeguir(userMongoId, friendId);
      } else {
        await handleAdicionarAmizade(userMongoId, friendId);
      }
      await fetchFollowStatus();
    } catch {
      alert(isFollowing ? t('Erro ao deixar de seguir') : t('Erro ao seguir usuário'));
    }
  }, [isFollowing, userMongoId, friendId, handleAdicionarAmizade, handleDeixarDeSeguir, fetchFollowStatus, setTimeStamp]);

  const handleToggleFollowFriend = useCallback(async (targetFriendId) => {
    if (!userMongoId || !targetFriendId) return;
    const currentStatus = friendsFollowMap[targetFriendId] || { isFollowing: false, isFollowedBack: false };
    setFriendsFollowLoadingMap((prev) => ({ ...prev, [targetFriendId]: true }));
    try {
      if (currentStatus.isFollowing) {
        await handleDeixarDeSeguir(userMongoId, targetFriendId);
      } else {
        await handleAdicionarAmizade(userMongoId, targetFriendId);
      }
      const res = await axios.get(`${API_BASE_URL}/connections/${userMongoId}/follow-status/${targetFriendId}`, { timeout: REQUEST_TIMEOUT });
      const payload = res?.data?.data ?? res?.data ?? {};
      setFriendsFollowMap((prev) => ({
        ...prev,
        [targetFriendId]: { isFollowing: !!payload.isFollowing, isFollowedBack: !!payload.isFollowedBack },
      }));
      if (String(targetFriendId) === String(friendId)) {
        setIsFollowing(!!payload.isFollowing);
        setIsFollowedBack(!!payload.isFollowedBack);
      }
      setTimeStamp(new Date());
    } catch {
      alert(currentStatus.isFollowing ? t('Erro ao deixar de seguir usuário') : t('Erro ao seguir usuário'));
    } finally {
      setFriendsFollowLoadingMap((prev) => ({ ...prev, [targetFriendId]: false }));
    }
  }, [userMongoId, friendId, friendsFollowMap, handleAdicionarAmizade, handleDeixarDeSeguir, setTimeStamp]);

  useEffect(() => {
    if (!friendId || !isFocused) return;
    setFriendData(null);
    setSections([]);
    setProfileFriends([]);
    setFriendsFollowMap({});
    setFriendsFollowLoadingMap({});
    setSearchText('');
    setLoading(true);
    fetchFriendData();
  }, [friendId, isFocused, fetchFriendData]);

  useEffect(() => {
    if (!profileFriends.length) { setFriendsFollowMap({}); return; }
    fetchFriendsFollowStatus(profileFriends);
  }, [profileFriends, fetchFriendsFollowStatus]);

  const switchTab = (tab) => {
    setActiveTab(tab);
    const toValue = tab === 'books' ? 0 : tab === 'achievements' ? 1 : 2;
    Animated.spring(tabIndicatorAnim, { toValue, useNativeDriver: false, tension: 120, friction: 10 }).start();
  };

  const filteredSections = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) return sections;
    return sections
      .map((section) => ({
        ...section,
        books: section.books.filter(
          (b) => (b.title || '').toLowerCase().includes(q) || (b.author || '').toLowerCase().includes(q),
        ),
      }))
      .filter((s) => s.books.length > 0);
  }, [sections, searchText]);

  const handleBookPress = (item) => navigation.navigate('BookDetailsFriends', { book: { ...item, friendId }, friendId });
  const handleOpenFriend = useCallback((item) => {
    const targetFriendId = String(item?._id ?? '');
    if (!targetFriendId || targetFriendId === String(friendId)) return;
    if (typeof navigation.push === 'function') {
      navigation.push('FriendsProfile', { friendId: targetFriendId });
      return;
    }
    navigation.navigate('FriendsProfile', { friendId: targetFriendId });
  }, [navigation, friendId]);

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <LottieView source={require('../../../assets/animation3.json')} autoPlay loop style={{ width: 200, height: 200 }} />
        <Text style={styles.loadingText}>{t('Carregando estatísticas, aguarde...')}</Text>
      </View>
    );
  }

  if (error) {
    return (
      <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
        <Text style={{ color: theme.error, textAlign: 'center' }}>{error}</Text>
      </SafeAreaView>
    );
  }

  if (!friendData) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={theme.primary} />
        <Text style={{ color: theme.textSecondary }}>{t('Carregando dados do usuário...')}</Text>
      </View>
    );
  }

  const friendVisibility = friendData?.visibility ?? 'public';
  const canSeeBooks =
    friendVisibility === 'public' ||
    (friendVisibility === 'friends' && isFollowing && isFollowedBack);

  // (sem hook: este trecho vem depois dos returns antecipados de loading/erro)
  const totalBooks = sections.reduce((acc, sec) => acc + (Array.isArray(sec?.books) ? sec.books.length : 0), 0);

  const indicatorLeft = tabIndicatorAnim.interpolate({
    inputRange: [0, 1, 2],
    outputRange: ['0%', '33.333333%', '66.666666%'],
  });

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <StatusBar barStyle={barStyle} backgroundColor={theme.bg} />

      <ScreenHeader
        title={t('Perfil do Amigo')}
        right={
          activeTab === 'books' ? (
              <TouchableOpacity onPress={() => setShowSearch((s) => !s)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <Icon name={showSearch ? 'close' : 'search'} size={24} color={theme.text} />
              </TouchableOpacity>
            ) : (
              <View style={{ width: 26 }} />
            )
        }
      />

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        nestedScrollEnabled
        onScrollBeginDrag={Keyboard.dismiss}
        scrollEventThrottle={16}
      >
        {/* Avatar + nome + badges + bio + estatísticas + botão seguir */}
        <View style={styles.profileCard}>
          <View style={styles.profileCover} />
          <View style={styles.profileAvatarRing}>
            <Image
              source={friendData?.foto_perfil ? { uri: friendData.foto_perfil } : require('../../../assets/perfilLendo.png')}
              style={styles.profileImageLarge}
            />
          </View>

          <Text style={styles.userName} numberOfLines={1}>{friendData?.name || t('Amigo')}</Text>

          <View style={styles.metaRow}>
            <VisibilityTag visibility={friendVisibility} />
            {isFollowedBack && (
              <View style={styles.followsYouTag}>
                <Icon name="sync-alt" size={12} color={theme.textSecondary} />
                <Text style={styles.followsYouText}>{t('Segue você')}</Text>
              </View>
            )}
          </View>

          <AvatarBadgePills badges={topBadges} />

          <Text style={styles.userBio} numberOfLines={3}>{friendData?.sobremim || t('Sem informações.')}</Text>

          <View style={styles.statsRow}>
            {[
              { value: canSeeBooks ? totalBooks : '—', label: 'Livros' },
              { value: canSeeBooks ? sections.length : '—', label: 'Prateleiras' },
              { value: profileFriends.length, label: 'Amigos' },
            ].map((s, i) => (
              <React.Fragment key={s.label}>
                {i > 0 && <View style={styles.statDivider} />}
                <View style={styles.statItem}>
                  <Text style={styles.statValue}>{s.value}</Text>
                  <Text style={styles.statLabel}>{t(s.label)}</Text>
                </View>
              </React.Fragment>
            ))}
          </View>

          <TouchableOpacity
            style={[styles.followButton, isFollowing && styles.unfollowButton]}
            onPress={toggleFollow}
            activeOpacity={0.9}
          >
            <Icon name={isFollowing ? 'check' : 'person-add-alt-1'} size={18} color={isFollowing ? theme.text : '#fff'} />
            <Text style={[styles.followButtonText, isFollowing && { color: theme.text }]}>
              {isFollowing ? t('Seguindo') : !isFollowing && !isFollowedBack ? t('Seguir') : t('Seguir de volta')}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Tab bar */}
        <View style={[styles.tabBar, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <Animated.View style={[styles.tabIndicator, { left: indicatorLeft, backgroundColor: theme.primary }]} />

          {[
            { key: 'books', icon: 'library-books', label: 'Livros' },
            { key: 'achievements', icon: 'emoji-events', label: 'Conquistas' },
            { key: 'friends', icon: 'groups', label: 'Amigos' },
          ].map((tab) => (
            <TouchableOpacity key={tab.key} style={styles.tabItem} onPress={() => switchTab(tab.key)} activeOpacity={0.8}>
              <Icon
                name={tab.icon}
                size={17}
                color={activeTab === tab.key ? theme.newText : theme.textSecondary}
              />
              <Text
                style={[
                  styles.tabLabel,
                  { color: activeTab === tab.key ? theme.newText : theme.textSecondary },
                  activeTab === tab.key && { fontWeight: '900' },
                ]}
              >
                {t(tab.label)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Busca (só na aba livros) */}
        {activeTab === 'books' && showSearch && (
          <View style={[styles.searchWrap, { marginHorizontal: 12, marginTop: 10 }]}>
            <Icon name="search" size={18} color={theme.textSecondary} />
            <TextInput
              style={styles.searchInput}
              placeholder={t('Buscar por título ou autor...')}
              placeholderTextColor={theme.label}
              value={searchText}
              onChangeText={setSearchText}
              returnKeyType="search"
            />
            {!!searchText && (
              <TouchableOpacity onPress={() => setSearchText('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <Icon name="close" size={18} color={theme.textSecondary} />
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* Conteúdo das abas */}
        {activeTab === 'books' ? (
          <BooksTab
            sections={filteredSections}
            canSeeBooks={canSeeBooks}
            friendVisibility={friendVisibility}
            resolveCoverUri={resolveCoverUri}
            handleBookPress={handleBookPress}
            isGridView={isGridView}
            theme={theme}
            styles={styles}
          />
        ) : activeTab === 'achievements' ? (
          <AchievementsTab friendId={friendId} theme={theme} navigation={navigation} mutualFriendsCount={profileFriends.length}/>
        ) : (
          <FriendsTab
            friends={profileFriends}
            loading={profileFriendsLoading}
            currentUserId={userMongoId}
            followMap={friendsFollowMap}
            followLoadingMap={friendsFollowLoadingMap}
            theme={theme}
            styles={styles}
            onOpenFriend={handleOpenFriend}
            onToggleFollow={handleToggleFollowFriend}
          />
        )}
      </ScrollView>

      {(
        <View style={styles.adFooter} pointerEvents="box-none">
          <View pointerEvents="auto">
            <AdBanner
              size={BannerAdSize.BANNER}
              onAdLoaded={() => console.log('[AdMob] FriendsProfile banner loaded')}
              onAdFailedToLoad={(e) => console.log('[AdMob] FriendsProfile banner failed:', e)}
            />
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}

/* =================== STYLES =================== */
const createStyles = (theme, opts) => {
  const { isSmall, isTablet, AVATAR_SIZE, GRID_CARD_W, GRID_COVER_H, footerPad, BANNER_H, insetsBottom } = opts;
  const titleSize = isSmall ? 17 : isTablet ? 20 : 18;
  const nameSize = isSmall ? 18 : isTablet ? 22 : 20;

  return StyleSheet.create({
    root: { flex: 1, backgroundColor: theme.bg },
    loadingContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, backgroundColor: theme.bg, paddingHorizontal: 16 },
    loadingText: { marginTop: 8, color: theme.textSecondary, textAlign: 'center' },
    topBar: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingTop: Platform.OS === 'android' ? 8 : 6,
      paddingBottom: 12,
      backgroundColor: theme.primary,
      borderBottomWidth: 1,
      borderBottomColor: '#F6E68B',
    },
    heroTitle: { fontSize: titleSize, fontWeight: '800', color: theme.newText, flex: 1, textAlign: 'center' },
    scrollContent: { paddingBottom: footerPad },
    searchWrap: {
      paddingHorizontal: 12, paddingVertical: isSmall ? 9 : 10,
      backgroundColor: theme.card, borderRadius: 999, borderWidth: 1, borderColor: theme.border,
      flexDirection: 'row', alignItems: 'center', gap: 8,
      elevation: ELEV, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 4, shadowOffset: { width: 0, height: 2 },
      marginBottom: 8,
    },
    searchInput: { flex: 1, color: theme.text, paddingVertical: 0, fontSize: isSmall ? 13 : 14 },
    adFooter: {
      position: 'absolute', left: 0, right: 0, bottom: 0,
      alignItems: 'center', justifyContent: 'flex-end',
      paddingBottom: insetsBottom, backgroundColor: theme.bg,
      borderTopWidth: 1, borderTopColor: theme.border,
      height: BANNER_H + insetsBottom,
    },
    profileCard: {
      marginHorizontal: 12, marginTop: 12, paddingBottom: 16, paddingHorizontal: 16,
      alignItems: 'center', backgroundColor: theme.card, borderRadius: 20,
      borderWidth: 1, borderColor: theme.border, overflow: 'hidden',
      elevation: ELEV, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 8, shadowOffset: { width: 0, height: 3 },
    },
    profileCover: {
      position: 'absolute', top: 0, left: 0, right: 0,
      height: AVATAR_SIZE / 2 + 18, backgroundColor: theme.primary, opacity: 0.9,
    },
    profileAvatarRing: {
      marginTop: 18, padding: 4, borderRadius: AVATAR_SIZE / 2 + 4, backgroundColor: theme.card,
    },
    profileImageLarge: { width: AVATAR_SIZE, height: AVATAR_SIZE, borderRadius: AVATAR_SIZE / 2, backgroundColor: '#F1F5F9' },
    userName: { fontSize: nameSize, fontWeight: '900', marginTop: 8, color: theme.text, textAlign: 'center' },
    metaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', gap: 6 },
    followsYouTag: {
      flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 5,
      paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999,
      backgroundColor: theme.bg, borderWidth: 1, borderColor: theme.border,
    },
    followsYouText: { fontSize: 12, fontWeight: '700', color: theme.textSecondary },
    userBio: { color: theme.textSecondary, marginTop: 10, textAlign: 'center', lineHeight: 20, paddingHorizontal: 4 },
    statsRow: {
      flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch', marginTop: 14,
      paddingVertical: 10, borderRadius: 14, backgroundColor: theme.bg, borderWidth: 1, borderColor: theme.border,
    },
    statItem: { flex: 1, alignItems: 'center' },
    statValue: { fontSize: isSmall ? 16 : 18, fontWeight: '900', color: theme.text },
    statLabel: { fontSize: 11, fontWeight: '700', color: theme.textSecondary, marginTop: 2 },
    statDivider: { width: 1, height: 28, backgroundColor: theme.border },
    followButton: {
      marginTop: 14, alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
      paddingVertical: isSmall ? 10 : 12, backgroundColor: theme.secondary, borderRadius: 14,
    },
    unfollowButton: { backgroundColor: theme.bg, borderWidth: 1, borderColor: theme.border },
    followButtonText: { color: '#fff', fontWeight: '800', fontSize: 15 },

    tabBar: {
      flexDirection: 'row', marginHorizontal: 12, marginTop: 12, marginBottom: 4,
      borderRadius: 14, borderWidth: 1, overflow: 'hidden', position: 'relative', height: 46,
    },
    tabIndicator: { position: 'absolute', top: 0, bottom: 0, width: '33.333333%', borderRadius: 13 },
    tabItem: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, zIndex: 1 },
    tabLabel: { fontSize: isSmall ? 12 : 13, fontWeight: '700' },

    sectionContainer: { marginBottom: 16 },
    sectionTitle: { fontSize: isSmall ? 15 : 16, fontWeight: '800', marginBottom: 8, color: theme.text },
    gridRowContent: { paddingRight: 12 },
    card: {
      width: GRID_CARD_W, marginRight: 10, borderRadius: 12,
      backgroundColor: theme.card, padding: 8, borderWidth: 1, borderColor: theme.border,
      elevation: ELEV, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 6, shadowOffset: { width: 0, height: 2 },
    },
    coverImage: { width: '100%', height: GRID_COVER_H, borderRadius: 8, marginBottom: 6, backgroundColor: '#F1F5F9' },
    bookTitleGrid: { fontSize: isSmall ? 13 : 14, fontWeight: '800', color: theme.text },
    bookAuthorGrid: { fontSize: isSmall ? 11 : 12, color: theme.textSecondary },
    bookListItem: {
      flexDirection: 'row', alignItems: 'center',
      backgroundColor: theme.card, borderRadius: 12, padding: 10, marginBottom: 8,
      borderWidth: 1, borderColor: theme.border, elevation: 1,
    },
    bookCover: { width: isSmall ? 52 : 60, aspectRatio: 2 / 3, borderRadius: 6, marginRight: 10, backgroundColor: '#F1F5F9' },
    bookDetails: { flex: 1, minWidth: 0 },
    bookTitleList: { fontSize: isSmall ? 14 : 15, fontWeight: '800', color: theme.text },
    bookAuthorList: { fontSize: 12, color: theme.textSecondary, marginTop: 2 },

    friendCard: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12,
      backgroundColor: theme.card, borderRadius: 14, borderWidth: 1, borderColor: theme.border,
      padding: 12, marginBottom: 10,
      elevation: ELEV, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 6, shadowOffset: { width: 0, height: 2 },
    },
    friendCardLeft: { flexDirection: 'row', alignItems: 'center', flex: 1, minWidth: 0 },
    friendAvatar: {
      width: isSmall ? 52 : 58, height: isSmall ? 52 : 58,
      borderRadius: isSmall ? 26 : 29, borderWidth: 1, borderColor: theme.border,
      backgroundColor: '#F1F5F9', marginRight: 12,
    },
    friendInfo: { flex: 1, minWidth: 0 },
    friendName: { fontSize: isSmall ? 14 : 15, fontWeight: '800', color: theme.text },
    friendFollowButton: { minWidth: 96, paddingHorizontal: 14, paddingVertical: 10, backgroundColor: theme.secondary, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
    friendUnfollowButton: { backgroundColor: theme.error },
    friendFollowButtonText: { color: '#FFFFFF', fontWeight: '800', fontSize: 12 },
    youBadge: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, backgroundColor: theme.bg, borderWidth: 1, borderColor: theme.border },
    youBadgeText: { color: theme.textSecondary, fontWeight: '800', fontSize: 12 },
  });
};