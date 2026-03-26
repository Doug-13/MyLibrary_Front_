// FriendsProfile.js
import React, { useContext, useEffect, useState, useCallback, useMemo } from 'react';
import {
  Text,
  StyleSheet,
  FlatList,
  View,
  Image,
  TouchableOpacity,
  ActivityIndicator,
  TextInput,
  Keyboard,
  TouchableWithoutFeedback,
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

import { AuthContext } from '../../../context/AuthContext.js';
import ModalBook from '../../components/Modal/index.js';
import { API_BASE_URL } from '../../config/api.js';
import { ThemeContext } from '../../../context/ThemeContext.js';

import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBottomTabBarHeight } from '@react-navigation/bottom-tabs';

import mobileAds, { BannerAd, BannerAdSize, TestIds } from 'react-native-google-mobile-ads';
import axios from 'axios';

const ELEV = 2;

const AWARD_COLORS = {
  gold:   '#D4AF37',
  ruby:   '#8C1C3A',
  silver: '#B8BCC6',
  bronze: '#A97142',
};

const RARITY_CONFIG = {
  legendary: { color: '#C9A227', label: 'Lendário',  icon: 'crown',        order: 0 },
  epic:      { color: '#8E243D', label: 'Épico',     icon: 'seal-variant', order: 1 },
  rare:      { color: '#8C96A5', label: 'Raro',      icon: 'medal',        order: 2 },
  common:    { color: '#9A6B3F', label: 'Comum',     icon: 'shield-star',  order: 3 },
};

// Raridade → cor de borda/fundo dos pills abaixo do avatar
const RARITY_PILL_COLORS = {
  legendary: { bg: '#2C2410', border: '#C9A227', text: '#C9A227', icon: '#C9A227' },
  epic:      { bg: '#2B0C18', border: '#8E243D', text: '#C4566E', icon: '#C4566E' },
  rare:      { bg: '#1A1D22', border: '#8C96A5', text: '#8C96A5', icon: '#8C96A5' },
  common:    { bg: '#221A0F', border: '#9A6B3F', text: '#B88A55', icon: '#B88A55' },
};

function useMaybeTabBarHeight() {
  try { return useBottomTabBarHeight(); }
  catch { return 0; }
}

// ─────────────────────────────────────────────
// Componente: Pills de selos abaixo do avatar (igual à imagem)
// ─────────────────────────────────────────────
function AvatarBadgePills({ badges, theme }) {
  if (!Array.isArray(badges) || badges.length === 0) return null;

  // Pega até 4 selos mais raros para exibir
  const sorted = [...badges].sort((a, b) => {
    const oA = RARITY_CONFIG[a?.badge?.rarity]?.order ?? 99;
    const oB = RARITY_CONFIG[b?.badge?.rarity]?.order ?? 99;
    return oA - oB;
  });
  const topBadges = sorted.slice(0, 4);

  return (
    <View style={pillStyles.row}>
      {topBadges.map((badgeItem, idx) => {
        const rarity = badgeItem?.badge?.rarity || 'common';
        const config  = RARITY_CONFIG[rarity]  || RARITY_CONFIG.common;
        const colors  = RARITY_PILL_COLORS[rarity] || RARITY_PILL_COLORS.common;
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
  row: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
    marginTop: 8,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1.5,
  },
  pillText: {
    fontSize: 12,
    fontWeight: '800',
  },
});

// ─────────────────────────────────────────────
// Componente: Modal de detalhes de selo
// ─────────────────────────────────────────────
function BadgeDetailsModal({ visible, badgeItem, onClose, theme }) {
  if (!badgeItem?.badge) return null;
  const rarity = badgeItem.badge.rarity || 'common';
  const rarityConfig = RARITY_CONFIG[rarity] || RARITY_CONFIG.common;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', padding: 22 }}>
        <View style={{ backgroundColor: theme.card, borderRadius: 28, overflow: 'hidden', borderWidth: 1, borderColor: rarityConfig.color + '40' }}>
          <View style={{ height: 80, backgroundColor: rarityConfig.color + '18', borderBottomWidth: 1, borderBottomColor: rarityConfig.color + '25' }} />
          <TouchableOpacity
            onPress={onClose}
            style={{ position: 'absolute', top: 14, right: 14, width: 36, height: 36, borderRadius: 18, backgroundColor: theme.card + 'E6', alignItems: 'center', justifyContent: 'center' }}
          >
            <Icon name="close" size={22} color={theme.textSecondary} />
          </TouchableOpacity>
          <View style={{ marginTop: -38, paddingHorizontal: 22, paddingBottom: 24 }}>
            <View style={{ alignItems: 'center' }}>
              <View style={{ width: 76, height: 76, borderRadius: 22, backgroundColor: theme.card, borderWidth: 2, borderColor: rarityConfig.color, alignItems: 'center', justifyContent: 'center', shadowColor: rarityConfig.color, shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.18, shadowRadius: 12, elevation: 5 }}>
                <Icon name={badgeItem.badge.icon || 'workspace-premium'} size={36} color={rarityConfig.color} />
              </View>
              <View style={{ marginTop: 12, flexDirection: 'row', alignItems: 'center', backgroundColor: rarityConfig.color + '14', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6, borderWidth: 1, borderColor: rarityConfig.color + '28' }}>
                <IconCommunity name={rarityConfig.icon} size={14} color={rarityConfig.color} />
                <Text style={{ marginLeft: 6, color: rarityConfig.color, fontWeight: '800', fontSize: 12 }}>{rarityConfig.label}</Text>
              </View>
              <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, textAlign: 'center', marginTop: 12 }}>{badgeItem.badge.name}</Text>
              {!!badgeItem.level && (
                <View style={{ marginTop: 8, backgroundColor: rarityConfig.color + '12', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5 }}>
                  <Text style={{ fontSize: 12, fontWeight: '800', color: rarityConfig.color }}>Nível {badgeItem.level}</Text>
                </View>
              )}
              <Text style={{ fontSize: 13, lineHeight: 20, color: theme.textSecondary, textAlign: 'center', marginTop: 14, marginBottom: 16 }}>{badgeItem.badge.description}</Text>
              {!!badgeItem.earnedAt && (
                <Text style={{ color: theme.textSecondary, fontSize: 12, fontWeight: '600' }}>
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
// Componente: Aba de Conquistas (gamificação completa)
// ─────────────────────────────────────────────
function AchievementsTab({ friendId, theme, navigation }) {
  const [gamData, setGamData]       = useState(null);
  const [loading, setLoading]       = useState(true);
  const [selectedBadge, setSelectedBadge] = useState(null);
  const [expanded, setExpanded]     = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    axios
      .get(`${API_BASE_URL}/gamification/user-breakdown/${friendId}`)
      .then((res) => { if (!cancelled) { setGamData(res.data || null); setLoading(false); } })
      .catch((err) => { console.log('[AchievementsTab] erro:', err?.response?.data || err.message); if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [friendId]);

  if (loading) {
    return (
      <View style={{ paddingVertical: 32, alignItems: 'center' }}>
        <ActivityIndicator size="small" color={AWARD_COLORS.gold} />
      </View>
    );
  }

  if (!gamData) {
    return (
      <View style={{ paddingVertical: 32, alignItems: 'center' }}>
        <Text style={{ color: theme.textSecondary }}>Nenhuma conquista encontrada.</Text>
      </View>
    );
  }

  const { stats, pointsBreakdown, badges } = gamData;
  const safeFeatured = Array.isArray(badges?.featured) ? badges.featured : [];
  const safeTotal    = badges?.total || 0;

  const countByRarity = (r) => safeFeatured.filter((b) => b?.badge?.rarity === r).length;

  const pointRows = [
    { label: 'Livros adicionados',     value: stats.booksAdded,         points: pointsBreakdown.booksAddedPoints,     icon: 'library-books', color: '#C98B2E' },
    { label: 'Livros concluídos',      value: stats.booksCompleted,      points: pointsBreakdown.booksCompletedPoints, icon: 'check-circle',  color: '#2F9E74' },
    { label: 'Páginas lidas',          value: stats.pagesRead,           points: pointsBreakdown.pagesReadPoints,      icon: 'menu-book',     color: '#3F7CAC' },
    { label: 'Empréstimos concluídos', value: stats.completedLoansCount, points: pointsBreakdown.completedLoansPoints, icon: 'swap-horiz',    color: '#A97142' },
    { label: 'Amigos',                 value: stats.friendsCount,        points: pointsBreakdown.friendsPoints,        icon: 'groups',        color: '#8C1C3A' },
  ];

  const visibleBadges = expanded ? safeFeatured : safeFeatured.slice(0, 4);

  return (
    <View style={{ paddingHorizontal: 12, paddingBottom: 16 }}>
      {/* Card de pontos */}
      <View style={[styles_gam.card, { backgroundColor: theme.card, borderColor: theme.border, marginTop: 12 }]}>
        <View style={styles_gam.cardHeader}>
          <View style={styles_gam.iconWrap}>
            <Icon name="emoji-events" size={17} color={AWARD_COLORS.gold} />
          </View>
          <Text style={[styles_gam.cardTitle, { color: theme.text }]}>Conquistas</Text>
          <TouchableOpacity
            onPress={() => navigation.navigate('RankingUserDetail', { userId: friendId })}
            style={[styles_gam.detailsBtn, { borderColor: AWARD_COLORS.gold + '45' }]}
            activeOpacity={0.8}
          >
            <Text style={[styles_gam.detailsBtnText, { color: AWARD_COLORS.gold }]}>Ver tudo</Text>
            <Icon name="chevron-right" size={14} color={AWARD_COLORS.gold} />
          </TouchableOpacity>
        </View>

        {/* Total de pontos */}
        <View style={[styles_gam.pointsBox, { backgroundColor: theme.bg, borderColor: theme.border }]}>
          <View>
            <Text style={[styles_gam.pointsValue, { color: theme.text }]}>{stats.totalPoints}</Text>
            <Text style={[styles_gam.pointsLabel, { color: theme.textSecondary }]}>pontos totais</Text>
          </View>
          <View style={[styles_gam.pointsCircle, { backgroundColor: theme.bg }]}>
            <Icon name="workspace-premium" size={22} color={AWARD_COLORS.gold} />
          </View>
        </View>

        {/* Pills de raridade */}
        {safeTotal > 0 && (
          <View style={styles_gam.rarityRow}>
            {[
              { rarity: 'legendary', count: countByRarity('legendary'), iconName: 'crown', color: AWARD_COLORS.gold, bg: '#FFF8E4' },
              { rarity: 'epic',      count: countByRarity('epic'),      iconName: 'seal-variant', color: AWARD_COLORS.ruby, bg: '#FAF1F4' },
              { rarity: 'rare',      count: countByRarity('rare'),      iconName: 'medal',  color: AWARD_COLORS.silver, bg: '#F7F8FA' },
              { rarity: 'common',    count: countByRarity('common'),    iconName: 'shield-star', color: AWARD_COLORS.bronze, bg: '#FBF4EE' },
            ].filter(r => r.count > 0).map(r => (
              <View key={r.rarity} style={[styles_gam.rarityPill, { backgroundColor: r.bg, borderColor: r.color + '55' }]}>
                <IconCommunity name={r.iconName} size={13} color={r.color} />
                <Text style={[styles_gam.rarityPillText, { color: r.color }]}>{r.count}</Text>
              </View>
            ))}
          </View>
        )}

        <View style={[styles_gam.divider, { backgroundColor: theme.border }]} />

        {/* Breakdown */}
        {pointRows.map((row, idx) => (
          <View key={row.label} style={[styles_gam.pointRow, idx < pointRows.length - 1 && { borderBottomWidth: 1, borderBottomColor: theme.border }]}>
            <View style={[styles_gam.pointRowIcon, { backgroundColor: row.color + '18' }]}>
              <Icon name={row.icon} size={18} color={row.color} />
            </View>
            <Text style={[styles_gam.pointRowLabel, { color: theme.text }]} numberOfLines={1}>{row.label}</Text>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={[styles_gam.pointRowValue, { color: theme.textSecondary }]}>{row.value}</Text>
              <Text style={[styles_gam.pointRowPts, { color: AWARD_COLORS.gold }]}>{row.points} pts</Text>
            </View>
          </View>
        ))}
      </View>

      {/* Card de selos */}
      {safeTotal > 0 && (
        <View style={[styles_gam.card, { backgroundColor: theme.card, borderColor: theme.border, marginTop: 12 }]}>
          <View style={styles_gam.cardHeader}>
            <View style={styles_gam.iconWrap}>
              <IconCommunity name="medal" size={17} color={AWARD_COLORS.gold} />
            </View>
            <Text style={[styles_gam.cardTitle, { color: theme.text }]}>Selos ({safeTotal})</Text>
          </View>
          <View style={styles_gam.badgeGrid}>
            {visibleBadges.map((badgeItem, idx) => {
              if (!badgeItem?.badge) return null;
              const rarity = badgeItem.badge.rarity || 'common';
              const config = RARITY_CONFIG[rarity] || RARITY_CONFIG.common;
              return (
                <TouchableOpacity
                  key={`${badgeItem.badgeCode}-${idx}`}
                  style={[styles_gam.badgeMini, { backgroundColor: theme.bg, borderColor: config.color + '30' }]}
                  onPress={() => setSelectedBadge(badgeItem)}
                  activeOpacity={0.8}
                >
                  <View style={[styles_gam.badgeMiniIconWrap, { backgroundColor: config.color + '14' }]}>
                    <Icon name={badgeItem.badge.icon || 'workspace-premium'} size={20} color={config.color} />
                  </View>
                  <Text style={[styles_gam.badgeMiniName, { color: theme.text }]} numberOfLines={2}>{badgeItem.badge.name}</Text>
                  <View style={[styles_gam.badgeMiniRarityPill, { backgroundColor: config.color + '14' }]}>
                    <IconCommunity name={config.icon} size={9} color={config.color} />
                    <Text style={[styles_gam.badgeMiniRarityText, { color: config.color }]}>{config.label}</Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
          {safeFeatured.length > 4 && (
            <TouchableOpacity
              onPress={() => setExpanded((v) => !v)}
              style={[styles_gam.expandBtn, { borderTopColor: theme.border }]}
              activeOpacity={0.8}
            >
              <Text style={[styles_gam.expandBtnText, { color: AWARD_COLORS.gold }]}>
                {expanded ? 'Ver menos' : `Ver todos (${safeFeatured.length})`}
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

const styles_gam = StyleSheet.create({
  card: { borderRadius: 20, padding: 16, borderWidth: 1, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.07, shadowRadius: 10, elevation: 3 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 14 },
  iconWrap: { width: 30, height: 30, borderRadius: 10, backgroundColor: '#FFF7E2', alignItems: 'center', justifyContent: 'center' },
  cardTitle: { fontSize: 15, fontWeight: '900', marginLeft: 8, flex: 1, letterSpacing: 0.2 },
  detailsBtn: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5, gap: 2 },
  detailsBtnText: { fontSize: 12, fontWeight: '800' },
  pointsBox: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderRadius: 14, paddingVertical: 12, paddingHorizontal: 14, marginBottom: 12, borderWidth: 1 },
  pointsValue: { fontSize: 28, fontWeight: '900', letterSpacing: 0.4 },
  pointsLabel: { fontSize: 12, fontWeight: '600', marginTop: 2 },
  pointsCircle: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: AWARD_COLORS.gold + '40' },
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
// Componente: Aba de Livros
// ─────────────────────────────────────────────
function BooksTab({ sections, canSeeBooks, friendVisibility, isFollowing, resolveCoverUri, handleBookPress, isGridView, searchText, setSearchText, showSearch, theme, styles }) {
  if (!canSeeBooks) {
    return (
      <View style={{ padding: 32, alignItems: 'center' }}>
        <Icon name="lock" size={40} color={theme.textSecondary} style={{ marginBottom: 12, opacity: 0.5 }} />
        <Text style={{ color: theme.textSecondary, textAlign: 'center', lineHeight: 20 }}>
          {friendVisibility === 'private'
            ? 'Este perfil é privado. Não é possível visualizar os livros.'
            : 'Este perfil é visível apenas para amigos mútuos.'}
        </Text>
      </View>
    );
  }

  const renderBookItem = ({ item }) => {
    const uri = resolveCoverUri(item);
    const imageSource = uri ? { uri } : require('../../../assets/noImageAvailable.jpg');
    const title  = item?.title  || 'Sem título';
    const author = item?.author || '';

    return isGridView ? (
      <TouchableOpacity style={styles.card} onPress={() => handleBookPress(item)} activeOpacity={0.9}>
        <Image source={imageSource} style={styles.coverImage} resizeMode="cover" />
        <Text style={styles.bookTitleGrid} numberOfLines={2}>{title}</Text>
        <Text style={styles.bookAuthorGrid} numberOfLines={1}>{author}</Text>
      </TouchableOpacity>
    ) : (
      <TouchableOpacity style={styles.bookListItem} onPress={() => handleBookPress(item)} activeOpacity={0.9}>
        <Image source={imageSource} style={styles.bookCover} resizeMode="cover" />
        <View style={styles.bookDetails}>
          <Text style={styles.bookTitleList} numberOfLines={1}>{title}</Text>
          <Text style={styles.bookAuthorList} numberOfLines={1}>{author}</Text>
        </View>
      </TouchableOpacity>
    );
  };

  if (sections.length === 0) {
    return (
      <View style={{ padding: 32, alignItems: 'center' }}>
        <Icon name="library-books" size={40} color={theme.textSecondary} style={{ marginBottom: 12, opacity: 0.4 }} />
        <Text style={{ color: theme.textSecondary, textAlign: 'center' }}>Nenhum livro público encontrado.</Text>
      </View>
    );
  }

  return (
    <View style={{ paddingHorizontal: 12, paddingBottom: 16 }}>
      {sections.map((section) => (
        <View key={section.title} style={styles.sectionContainer}>
          <Text style={styles.sectionTitle} numberOfLines={1}>{section.title}</Text>
          <FlatList
            data={section.books}
            renderItem={renderBookItem}
            keyExtractor={(book, idx) => String(book?._id ?? book?.id ?? `${book?.title ?? 'book'}-${idx}`)}
            horizontal={isGridView}
            showsHorizontalScrollIndicator={false}
            nestedScrollEnabled
            removeClippedSubviews={false}
            windowSize={5}
            initialNumToRender={6}
            maxToRenderPerBatch={6}
            contentContainerStyle={isGridView ? styles.gridRowContent : null}
          />
        </View>
      ))}
    </View>
  );
}

// ─────────────────────────────────────────────
// Tela principal: FriendsProfile
// ─────────────────────────────────────────────
export default function FriendsProfile({ route }) {
  const navigation = useNavigation();
  const isFocused  = useIsFocused();
  const { userMongoId, setTimeStamp } = useContext(AuthContext);
  const { theme, navTheme } = useContext(ThemeContext);
  const barStyle = navTheme.dark ? 'light-content' : 'dark-content';

  const { width } = useWindowDimensions();
  const insets       = useSafeAreaInsets();
  const tabBarHeight = useMaybeTabBarHeight();

  const isSmall  = width < 360;
  const isTablet = width >= 768;

  const adUnitId = __DEV__ ? TestIds.BANNER : 'ca-app-pub-2953229202202425/6587143312';
  const BANNER_H = 50;

  const [adsReady, setAdsReady] = useState(false);
  useEffect(() => {
    let mounted = true;
    mobileAds().initialize()
      .then(() => mounted && setAdsReady(true))
      .catch(() => mounted && setAdsReady(false));
    return () => { mounted = false; };
  }, []);

  const baseBottom    = tabBarHeight > 0 ? tabBarHeight : insets.bottom;
  const footerPad     = BANNER_H + insets.bottom + 16;

  const AVATAR_SIZE  = isSmall ? 88 : isTablet ? 120 : 96;
  const GRID_CARD_W  = isTablet ? 160 : isSmall ? 124 : 140;
  const GRID_COVER_H = isTablet ? 190 : isSmall ? 148 : 160;

  const styles = useMemo(
    () => createStyles(theme, { isSmall, isTablet, AVATAR_SIZE, GRID_CARD_W, GRID_COVER_H, footerPad, BANNER_H, insetsBottom: insets.bottom }),
    [theme, isSmall, isTablet, AVATAR_SIZE, GRID_CARD_W, GRID_COVER_H, footerPad, BANNER_H, insets.bottom]
  );

  // ── State ──
  const [friendData, setFriendData]     = useState(null);
  const [sections, setSections]         = useState([]);
  const [topBadges, setTopBadges]       = useState([]); // selos para o avatar
  const [isFollowing, setIsFollowing]   = useState(false);
  const [isFollowedBack, setIsFollowedBack] = useState(false);
  const [loading, setLoading]           = useState(true);
  const [error, setError]               = useState(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [selectedBook, setSelectedBook] = useState(null);
  const [isGridView]                    = useState(true);
  const [showSearch, setShowSearch]     = useState(false);
  const [searchText, setSearchText]     = useState('');

  // ── NOVA: aba ativa ──
  const [activeTab, setActiveTab]       = useState('books'); // 'books' | 'achievements'
  const tabIndicatorAnim                = useState(new Animated.Value(0))[0];

  const { friendId } = route.params ?? {};

  // ── Helpers ──
  const pick = (...vals) => vals.find((v) => typeof v === 'string' && v.trim().length > 0);

  const normalizeVisibility = (v) => {
    if (v == null) return 'public';
    const s = String(v).trim().toLowerCase();
    if (['public','publico','público','pblico'].includes(s))       return 'public';
    if (['private','privado','privada'].includes(s))               return 'private';
    if (['friends','amigos','friend','mutuos','mútuos'].includes(s)) return 'friends';
    return 'public';
  };

  const isBookPublic = (book) => {
    const v = book?.visibility ?? book?.visibilidade ?? book?.visibilidade_livro ?? book?.visibilidadeLivro ?? book?.publico ?? book?.isPublic;
    if (typeof v === 'boolean') return v;
    return normalizeVisibility(v) === 'public';
  };

  const normalizeBook = (b = {}) => {
    const title        = pick(b?.title, b?.titulo, b?.nome, b?.name) || '';
    const author       = pick(b?.author, b?.autor, b?.writer) || '';
    const genre        = pick(b?.genre, b?.genero, b?.categoria) || 'Outros';
    const prateleiraRaw = pick(b?.prateleira, b?.shelf, b?.shelfName, b?.shelf_name, b?.estante);
    const prateleira   = (prateleiraRaw && String(prateleiraRaw).trim()) || 'Sem prateleira';
    return { ...b, title, author, genre, prateleira, visibilityNormalized: normalizeVisibility(b?.visibility ?? b?.visibilidade ?? b?.visibilidade_livro) };
  };

  const normalizeFriend = (u = {}) => {
    const name       = pick(u?.name, u?.nome_completo, u?.nome) || 'Amigo';
    const sobremim   = pick(u?.sobremim, u?.sobre, u?.descricao) || 'Sem informações.';
    const photo      = pick(u?.foto_perfil, u?.photoURL, u?.photoUrl, u?.photo_url, u?.avatar, u?.avatarUrl, u?.avatarURL, u?.imagem, u?.imageUrl);
    const visibility = normalizeVisibility(u?.visibility ?? u?.visibilidade_biblioteca ?? u?.visibilidadeBiblioteca ?? u?.libraryVisibility);
    return { ...u, name, sobremim, foto_perfil: photo, visibility };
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

  const parseJsonSafe = async (response) => {
    const raw = await response.text();
    try { return { ok: response.ok, status: response.status, data: JSON.parse(raw), raw }; }
    catch (e) { return { ok: false, status: response.status, data: null, raw }; }
  };

  const normalizeFriendsPayload = (data) => {
    const root = data?.data ?? data ?? {};
    const user = root?.user ?? root?.usuario ?? root?.profile ?? null;
    const booksCandidate = root?.books ?? root?.livros ?? root?.data?.books ?? root?.data?.livros ?? root;
    const booksArray = Array.isArray(booksCandidate)
      ? booksCandidate
      : Array.isArray(booksCandidate?.books)  ? booksCandidate.books
      : Array.isArray(booksCandidate?.data)   ? booksCandidate.data
      : [];
    return { user, books: booksArray };
  };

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
    try {
      const res = await fetch(`${API_BASE_URL}/connections/${userMongoId}/follow-status/${friendId}`);
      const { data } = await parseJsonSafe(res);
      if (data) { setIsFollowing(!!data.isFollowing); setIsFollowedBack(!!data.isFollowedBack); }
    } catch (err) { console.error('Erro ao buscar follow status:', err); }
  }, [userMongoId, friendId]);

  const fetchTopBadges = useCallback(async () => {
    try {
      const res = await axios.get(`${API_BASE_URL}/gamification/user-breakdown/${friendId}`);
      const featured = res?.data?.badges?.featured;
      if (Array.isArray(featured)) setTopBadges(featured);
    } catch { /* silently ignore */ }
  }, [friendId]);

  const fetchFriendData = useCallback(async () => {
    if (!friendId) return;
    try {
      setLoading(true);
      setError(null);
      const response = await fetch(`${API_BASE_URL}/users/id/${friendId}/friends`);
      const parsed   = await parseJsonSafe(response);
      if (!parsed.ok || !parsed.data) { setError('Erro ao carregar informações.'); setLoading(false); return; }
      const { user, books } = normalizeFriendsPayload(parsed.data);
      setFriendData(user ? normalizeFriend(user) : null);
      setSections(categorizeBooksByShelf((books || []).map(normalizeBook)));
      fetchFollowStatus();
      fetchTopBadges();
      setTimeStamp(new Date());
      setLoading(false);
    } catch (err) {
      console.error('Erro ao buscar dados:', err);
      setError('Erro ao carregar informações.');
      setLoading(false);
    }
  }, [friendId, categorizeBooksByShelf, fetchFollowStatus, fetchTopBadges, setTimeStamp]);

  const handleAdicionarAmizade = useCallback(async (followerId, followingId) => {
    try {
      const response = await fetch(`${API_BASE_URL}/connections`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ follower: followerId, following: followingId }) });
      if (response.ok) setIsFollowing(true);
      else alert('Erro ao seguir usuário');
    } catch (error) { console.error('Erro ao seguir usuário:', error); }
  }, []);

  const handleDeixarDeSeguir = useCallback(async (followerId, followingId) => {
    try {
      const response = await fetch(`${API_BASE_URL}/connections/${followerId}/${followingId}`, { method: 'DELETE' });
      if (response.ok) setIsFollowing(false);
      else alert('Erro ao deixar de seguir');
    } catch (error) { console.error('Erro ao deixar de seguir:', error); }
  }, []);

  const toggleFollow = useCallback(async () => {
    setTimeStamp(new Date());
    if (isFollowing) await handleDeixarDeSeguir(userMongoId, friendId);
    else await handleAdicionarAmizade(userMongoId, friendId);
    await fetchFollowStatus();
  }, [isFollowing, userMongoId, friendId, handleAdicionarAmizade, handleDeixarDeSeguir, fetchFollowStatus, setTimeStamp]);

  useEffect(() => {
    if (!friendId) return;
    setFriendData(null); setSections([]); setSearchText(''); setLoading(true);
    fetchFriendData();
  }, [friendId, fetchFriendData]);

  useEffect(() => {
    if (isFocused && friendId) fetchFriendData();
  }, [isFocused, friendId, fetchFriendData]);

  // Animação da aba
  const switchTab = (tab) => {
    setActiveTab(tab);
    Animated.spring(tabIndicatorAnim, {
      toValue: tab === 'books' ? 0 : 1,
      useNativeDriver: false,
      tension: 120,
      friction: 10,
    }).start();
  };

  const filteredSections = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) return sections;
    return sections
      .map((section) => ({ ...section, books: section.books.filter((b) => (b.title || '').toLowerCase().includes(q) || (b.author || '').toLowerCase().includes(q)) }))
      .filter((s) => s.books.length > 0);
  }, [sections, searchText]);

  const handleBookPress = (item) => {
    navigation.navigate('BookDetailsFriends', { book: { ...item, friendId }, friendId });
  };

  // ── Loading / error ──
  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <LottieView source={require('../../../assets/animation3.json')} autoPlay loop style={{ width: 200, height: 200 }} />
        <Text style={styles.loadingText}>Carregando estatísticas, aguarde...</Text>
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
        <Text style={{ color: theme.textSecondary }}>Carregando dados do usuário...</Text>
      </View>
    );
  }

  const friendVisibility = friendData?.visibility ?? 'public';
  const canSeeBooks      = friendVisibility === 'public' || (friendVisibility === 'friends' && isFollowing && isFollowedBack);

  // Largura do indicador deslizante
  const TAB_COUNT = 2;
  const indicatorLeft = tabIndicatorAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '50%'],
  });

  return (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
      <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
        <StatusBar barStyle={barStyle} backgroundColor={theme.primary} />

        {/* ── Top bar ── */}
        <View style={styles.topBar}>
          <TouchableOpacity onPress={() => navigation.goBack()} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Icon name="arrow-back" size={26} color={theme.newText} />
          </TouchableOpacity>
          <Text style={styles.heroTitle} numberOfLines={1}>Perfil do Amigo</Text>
          {activeTab === 'books' ? (
            <TouchableOpacity onPress={() => setShowSearch((s) => !s)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Icon name={showSearch ? 'close' : 'search'} size={24} color={theme.newText} />
            </TouchableOpacity>
          ) : (
            <View style={{ width: 26 }} />
          )}
        </View>

        {/* ── Scroll principal ── */}
        <FlatList
          style={{ flex: 1 }}
          nestedScrollEnabled
          removeClippedSubviews={false}
          data={[{ key: 'content' }]}
          renderItem={() => (
            activeTab === 'books' ? (
              <BooksTab
                sections={filteredSections}
                canSeeBooks={canSeeBooks}
                friendVisibility={friendVisibility}
                isFollowing={isFollowing}
                resolveCoverUri={resolveCoverUri}
                handleBookPress={handleBookPress}
                isGridView={isGridView}
                searchText={searchText}
                setSearchText={setSearchText}
                showSearch={showSearch}
                theme={theme}
                styles={styles}
              />
            ) : (
              <AchievementsTab
                friendId={friendId}
                theme={theme}
                navigation={navigation}
              />
            )
          )}
          keyExtractor={(item) => item.key}
          contentContainerStyle={[styles.list, { flexGrow: 1 }]}
          keyboardShouldPersistTaps="handled"
          scrollIndicatorInsets={{ right: 1 }}
          ListHeaderComponent={
            <>
              {/* Perfil */}
              <View style={styles.profileContainer}>
                <Image
                  source={friendData?.foto_perfil ? { uri: friendData.foto_perfil } : require('../../../assets/perfilLendo.png')}
                  style={styles.profileImageLarge}
                />
                <Text style={styles.userName} numberOfLines={1}>{friendData?.name || 'Amigo'}</Text>

                {/* ── Pills de selos abaixo do nome ── */}
                <AvatarBadgePills badges={topBadges} theme={theme} />

                <Text style={styles.userBio} numberOfLines={3}>{friendData?.sobremim || 'Sem informações.'}</Text>

                <TouchableOpacity
                  style={[styles.followButton, isFollowing && styles.unfollowButton]}
                  onPress={toggleFollow}
                  activeOpacity={0.9}
                >
                  <Text style={styles.followButtonText}>
                    {isFollowing ? 'Seguindo' : (!isFollowing && !isFollowedBack) ? 'Seguir' : 'Seguir de volta'}
                  </Text>
                </TouchableOpacity>
              </View>

              {/* ── Tabs ── */}
              <View style={[styles.tabBar, { backgroundColor: theme.card, borderColor: theme.border }]}>
                {/* Indicador deslizante */}
                <Animated.View
                  style={[
                    styles.tabIndicator,
                    { left: indicatorLeft, backgroundColor: theme.primary },
                  ]}
                />
                <TouchableOpacity
                  style={styles.tabItem}
                  onPress={() => switchTab('books')}
                  activeOpacity={0.8}
                >
                  <Icon
                    name="library-books"
                    size={17}
                    color={activeTab === 'books' ? theme.newText : theme.textSecondary}
                  />
                  <Text style={[
                    styles.tabLabel,
                    { color: activeTab === 'books' ? theme.newText : theme.textSecondary },
                    activeTab === 'books' && { fontWeight: '900' },
                  ]}>
                    Livros
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.tabItem}
                  onPress={() => switchTab('achievements')}
                  activeOpacity={0.8}
                >
                  <Icon
                    name="emoji-events"
                    size={17}
                    color={activeTab === 'achievements' ? theme.newText : theme.textSecondary}
                  />
                  <Text style={[
                    styles.tabLabel,
                    { color: activeTab === 'achievements' ? theme.newText : theme.textSecondary },
                    activeTab === 'achievements' && { fontWeight: '900' },
                  ]}>
                    Conquistas
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Barra de busca (só na aba Livros) */}
              {activeTab === 'books' && showSearch && (
                <View style={[styles.searchWrap, { marginHorizontal: 12, marginTop: 10 }]}>
                  <Icon name="search" size={18} color={theme.textSecondary} />
                  <TextInput
                    style={styles.searchInput}
                    placeholder="Buscar por título ou autor..."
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
            </>
          }
        />

        {/* ── AdMob fixo no rodapé ── */}
        {adsReady && (
          <View style={styles.adFooter} pointerEvents="box-none">
            <View pointerEvents="auto">
              <BannerAd
                unitId={adUnitId}
                size={BannerAdSize.BANNER}
                requestOptions={{ requestNonPersonalizedAdsOnly: true }}
                onAdLoaded={() => console.log('[AdMob] FriendsProfile banner loaded')}
                onAdFailedToLoad={(e) => console.log('[AdMob] FriendsProfile banner failed:', e)}
              />
            </View>
          </View>
        )}

        <ModalBook visible={modalVisible} onClose={() => { setModalVisible(false); setSelectedBook(null); }} book={selectedBook} />
      </SafeAreaView>
    </TouchableWithoutFeedback>
  );
}

/* =================== STYLES =================== */
const createStyles = (theme, opts) => {
  const { isSmall, isTablet, AVATAR_SIZE, GRID_CARD_W, GRID_COVER_H, footerPad, BANNER_H, insetsBottom } = opts;
  const titleSize = isSmall ? 17 : isTablet ? 20 : 18;
  const nameSize  = isSmall ? 18 : isTablet ? 22 : 20;

  return StyleSheet.create({
    root: { flex: 1, backgroundColor: theme.bg },
    loadingContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, backgroundColor: theme.bg, paddingHorizontal: 16 },
    loadingText: { marginTop: 8, color: theme.textSecondary, textAlign: 'center' },

    topBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingTop: Platform.OS === 'android' ? 8 : 6,
      paddingBottom: 12,
      backgroundColor: theme.primary,
      borderBottomWidth: 1,
      borderBottomColor: '#F6E68B',
    },
    heroTitle: { fontSize: titleSize, fontWeight: '800', color: theme.newText, flex: 1, textAlign: 'center' },

    searchWrap: {
      paddingHorizontal: 12,
      paddingVertical: isSmall ? 9 : 10,
      backgroundColor: theme.card,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: theme.border,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      elevation: ELEV,
      shadowColor: '#000',
      shadowOpacity: 0.05,
      shadowRadius: 4,
      shadowOffset: { width: 0, height: 2 },
      marginBottom: 8,
    },
    searchInput: { flex: 1, color: theme.text, paddingVertical: 0, fontSize: isSmall ? 13 : 14 },

    list: { paddingHorizontal: 0, paddingBottom: footerPad },

    adFooter: {
      position: 'absolute',
      left: 0, right: 0, bottom: 0,
      alignItems: 'center',
      justifyContent: 'flex-end',
      paddingBottom: insetsBottom,
      backgroundColor: theme.bg,
      borderTopWidth: 1,
      borderTopColor: theme.border,
      height: BANNER_H + insetsBottom,
    },

    profileContainer: { alignItems: 'center', paddingVertical: 16, paddingHorizontal: 12, backgroundColor: theme.bg },
    profileImageLarge: { width: AVATAR_SIZE, height: AVATAR_SIZE, borderRadius: AVATAR_SIZE / 2, borderWidth: 2, borderColor: theme.border, backgroundColor: '#F1F5F9' },
    userName: { fontSize: nameSize, fontWeight: '800', marginTop: 8, color: theme.text },
    userBio: { color: theme.textSecondary, marginTop: 8, textAlign: 'center', paddingHorizontal: 16 },

    followButton: { marginTop: 12, paddingVertical: isSmall ? 8 : 9, paddingHorizontal: 18, backgroundColor: theme.secondary, borderRadius: 999 },
    unfollowButton: { backgroundColor: theme.error },
    followButtonText: { color: '#fff', fontWeight: '800' },

    // ── Tabs ──
    tabBar: {
      flexDirection: 'row',
      marginHorizontal: 12,
      marginTop: 12,
      marginBottom: 4,
      borderRadius: 14,
      borderWidth: 1,
      overflow: 'hidden',
      position: 'relative',
      height: 46,
    },
    tabIndicator: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      width: '50%',
      borderRadius: 13,
    },
    tabItem: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      zIndex: 1,
    },
    tabLabel: {
      fontSize: isSmall ? 13 : 14,
      fontWeight: '700',
    },

    sectionContainer: { marginBottom: 16 },
    sectionTitle: { fontSize: isSmall ? 15 : 16, fontWeight: '800', marginBottom: 8, color: theme.text },

    gridRowContent: { paddingRight: 12 },
    card: { width: GRID_CARD_W, marginRight: 10, borderRadius: 12, backgroundColor: theme.card, padding: 8, borderWidth: 1, borderColor: theme.border, elevation: ELEV, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 6, shadowOffset: { width: 0, height: 2 } },
    coverImage: { width: '100%', height: GRID_COVER_H, borderRadius: 8, marginBottom: 6, backgroundColor: '#F1F5F9' },
    bookTitleGrid: { fontSize: isSmall ? 13 : 14, fontWeight: '800', color: theme.text },
    bookAuthorGrid: { fontSize: isSmall ? 11 : 12, color: theme.textSecondary },

    bookListItem: { flexDirection: 'row', alignItems: 'center', backgroundColor: theme.card, borderRadius: 12, padding: 10, marginBottom: 8, borderWidth: 1, borderColor: theme.border, elevation: 1 },
    bookCover: { width: isSmall ? 52 : 60, aspectRatio: 2 / 3, borderRadius: 6, marginRight: 10, backgroundColor: '#F1F5F9' },
    bookDetails: { flex: 1, minWidth: 0 },
    bookTitleList: { fontSize: isSmall ? 14 : 15, fontWeight: '800', color: theme.text },
    bookAuthorList: { fontSize: 12, color: theme.textSecondary, marginTop: 2 },
  });
};