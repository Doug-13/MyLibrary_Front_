// Statiscs.js — redesigned dashboard
import React, { useState, useEffect, useContext, useCallback, useMemo, useRef } from 'react';
import {
  StyleSheet, View, Text, ScrollView, TouchableOpacity,
  Animated, StatusBar, useWindowDimensions,
} from 'react-native';
import { StackedBarChart } from 'react-native-chart-kit';
import { useNavigation } from '@react-navigation/native';
import { AuthContext } from '../../../context/AuthContext.js';
import { ThemeContext } from '../../../context/ThemeContext.js';
import LottieView from 'lottie-react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { API_BASE_URL } from '../../config/api.js';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDarkMode } from '../../hooks/useDarkMode.js';
import { BannerAdSize } from 'react-native-google-mobile-ads';
import AdBanner from '../../ads/AdBanner';
import { t } from '../../i18n';


// ─── Helpers ──────────────────────────────────────────────────────────────────
const clamp01 = (n) => Math.max(0, Math.min(1, n));
const pct     = (part, total) => (total > 0 ? Math.round((part / total) * 100) : 0);

const GENRE_PALETTE = [
  '#F3D00F','#4E8CFF','#28A745','#FF5252',
  '#9C27B0','#00BFA6','#FF9800','#607D8B',
];

// ─── AnimatedNumber ────────────────────────────────────────────────────────────
const AnimatedNumber = ({ value, style }) => {
  const anim    = useRef(new Animated.Value(0)).current;
  const display = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(anim, { toValue: value, duration: 900, useNativeDriver: false }).start();
  }, [value]);

  const text = anim.interpolate({ inputRange: [0, value || 1], outputRange: ['0', String(value)] });
  return <Animated.Text style={style}>{text}</Animated.Text>;
};

// ─── RingProgress ─────────────────────────────────────────────────────────────
// Fake SVG ring via border trick
const RingProgress = ({ percent, color, size = 72, stroke = 7, bg, label, valueStr }) => {
  const inner = size - stroke * 2;
  // We draw the ring with a rotated half-circle overlay trick
  const half = size / 2;
  const deg  = Math.round(clamp01(percent / 100) * 360);

  return (
    <View style={{ alignItems: 'center', gap: 4 }}>
      <View style={{
        width: size, height: size, borderRadius: size / 2,
        borderWidth: stroke, borderColor: bg,
        alignItems: 'center', justifyContent: 'center',
        backgroundColor: 'transparent',
      }}>
        {/* Filled arc approximation via two half-discs */}
        {deg > 0 && (
          <View style={{
            position: 'absolute', width: size, height: size,
            borderRadius: size / 2, overflow: 'hidden',
          }}>
            {/* Right half */}
            {deg > 0 && (
              <View style={{
                position: 'absolute', left: half, top: 0,
                width: half, height: size, overflow: 'hidden',
              }}>
                <View style={{
                  position: 'absolute', left: -half, top: 0,
                  width: size, height: size, borderRadius: size / 2,
                  borderWidth: stroke, borderColor: color,
                  transform: [{ rotate: `${Math.min(deg, 180) - 180}deg` }],
                }} />
              </View>
            )}
            {/* Left half — only shown when > 180° */}
            {deg > 180 && (
              <View style={{
                position: 'absolute', left: 0, top: 0,
                width: half, height: size, overflow: 'hidden',
              }}>
                <View style={{
                  position: 'absolute', left: 0, top: 0,
                  width: size, height: size, borderRadius: size / 2,
                  borderWidth: stroke, borderColor: color,
                  transform: [{ rotate: `${deg - 360}deg` }],
                }} />
              </View>
            )}
          </View>
        )}
        <Text style={{ fontSize: 16, fontWeight: '900', color }}>{valueStr}</Text>
      </View>
      {!!label && (
        <Text style={{ fontSize: 10, fontWeight: '700', textAlign: 'center' }}>{label}</Text>
      )}
    </View>
  );
};

// ─── StatHero — número grande com faixa lateral colorida ──────────────────────
const StatHero = ({ value, label, sub, color, icon, isDark, onPress }) => {
  const bg     = isDark ? '#1E1E1E' : '#FFFFFF';
  const border = isDark ? '#2C2C2C' : '#EBEBEB';
  return (
    <TouchableOpacity
      activeOpacity={onPress ? 0.85 : 1}
      onPress={onPress}
      style={[sh.wrap, { backgroundColor: bg, borderColor: border }]}
    >
      <View style={[sh.stripe, { backgroundColor: color }]} />
      <View style={sh.body}>
        <View style={[sh.iconCircle, { backgroundColor: color + '20' }]}>
          <Icon name={icon} size={18} color={color} />
        </View>
        <Text style={[sh.value, { color: isDark ? '#FFF' : '#111' }]}>{value}</Text>
        <Text style={[sh.label, { color: isDark ? '#CCC' : '#4A5568' }]}>{label}</Text>
        {!!sub && <Text style={[sh.sub, { color: isDark ? '#777' : '#94A3B8' }]}>{sub}</Text>}
        {!!onPress && (
          <View style={[sh.arrow, { backgroundColor: color + '20' }]}>
            <Icon name="arrow-forward" size={11} color={color} />
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
};
const sh = StyleSheet.create({
  wrap:       { flex: 1, borderRadius: 18, borderWidth: 1, flexDirection: 'row', overflow: 'hidden', elevation: 3, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 8, shadowOffset: { width: 0, height: 3 } },
  stripe:     { width: 5 },
  body:       { flex: 1, padding: 14, alignItems: 'center' },
  iconCircle: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  value:      { fontSize: 32, fontWeight: '900', lineHeight: 34 },
  label:      { fontSize: 11, fontWeight: '700', marginTop: 3, textAlign: 'center' },
  sub:        { fontSize: 10, fontWeight: '600', marginTop: 1, textAlign: 'center' },
  arrow:      { marginTop: 8, width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
});

// ─── ProgressBar segmentada ────────────────────────────────────────────────────
const SegBar = ({ read, progress, unread, total, colors }) => {
  if (total === 0) return null;
  const rW = `${pct(read,     total)}%`;
  const pW = `${pct(progress, total)}%`;
  const uW = `${pct(unread,   total)}%`;
  return (
    <View style={{ flexDirection: 'row', height: 12, borderRadius: 999, overflow: 'hidden', gap: 2 }}>
      {read     > 0 && <View style={{ flex: read,     height: '100%', backgroundColor: colors.read,     borderRadius: 999 }} />}
      {progress > 0 && <View style={{ flex: progress, height: '100%', backgroundColor: colors.progress, borderRadius: 999 }} />}
      {unread   > 0 && <View style={{ flex: unread,   height: '100%', backgroundColor: colors.unread,   borderRadius: 999 }} />}
    </View>
  );
};

// ─── LegendChip ───────────────────────────────────────────────────────────────
const LegendChip = ({ color, label, value, percent, isDark }) => (
  <View style={[lc.wrap, { backgroundColor: isDark ? '#1E1E1E' : '#F8F9FA', borderColor: isDark ? '#2C2C2C' : '#EBEBEB', borderLeftColor: color }]}>
    <View style={[lc.dot, { backgroundColor: color }]} />
    <View>
      <Text style={[lc.label, { color: isDark ? '#AAA' : '#636E72' }]}>{label}</Text>
      <Text style={[lc.value, { color: isDark ? '#FFF' : '#111' }]}>
        {value} <Text style={{ fontSize: 10, fontWeight: '600', color: isDark ? '#666' : '#94A3B8' }}>({percent}%)</Text>
      </Text>
    </View>
  </View>
);
const lc = StyleSheet.create({
  wrap:  { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 12, borderWidth: 1, borderLeftWidth: 3, padding: 10 },
  dot:   { width: 8, height: 8, borderRadius: 4 },
  label: { fontSize: 10, fontWeight: '700' },
  value: { fontSize: 15, fontWeight: '900', marginTop: 1 },
});

// ─── GenreBar ─────────────────────────────────────────────────────────────────
const GenreBar = ({ item, max, rank, isDark }) => {
  const w = clamp01(item.count / Math.max(1, max));
  return (
    <View style={gb.row}>
      <Text style={[gb.rank, { color: isDark ? '#555' : '#CBD5E0' }]}>#{rank}</Text>
      <View style={gb.main}>
        <View style={gb.top}>
          <Text style={[gb.name, { color: isDark ? '#FFF' : '#1A202C' }]} numberOfLines={1}>{t(item.name)}</Text>
          <View style={[gb.badge, { backgroundColor: item.color + '22' }]}>
            <Text style={[gb.badgeText, { color: item.color }]}>{item.count}</Text>
          </View>
        </View>
        <View style={[gb.bg, { backgroundColor: isDark ? '#2C2C2C' : '#E5E7EB' }]}>
          <View style={[gb.fill, { width: `${Math.round(w * 100)}%`, backgroundColor: item.color }]} />
        </View>
      </View>
    </View>
  );
};
const gb = StyleSheet.create({
  row:       { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 7 },
  rank:      { width: 22, fontSize: 11, fontWeight: '800', textAlign: 'right' },
  main:      { flex: 1 },
  top:       { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 5 },
  name:      { flex: 1, fontSize: 13, fontWeight: '700' },
  badge:     { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  badgeText: { fontSize: 11, fontWeight: '800' },
  bg:        { height: 8, borderRadius: 999, overflow: 'hidden' },
  fill:      { height: '100%', borderRadius: 999 },
});

// ─── SectionCard ──────────────────────────────────────────────────────────────
const SectionCard = ({ title, icon, accent = '#4E8CFF', children, isDark, trailing }) => (
  <View style={[sc.wrap, { backgroundColor: isDark ? '#1E1E1E' : '#FFFFFF', borderColor: isDark ? '#2C2C2C' : '#EBEBEB' }]}>
    <View style={sc.head}>
      <View style={[sc.pill, { backgroundColor: accent + '18' }]}>
        <Icon name={icon} size={14} color={accent} />
        <Text style={[sc.title, { color: accent }]}>{title}</Text>
      </View>
      {trailing}
    </View>
    <View style={sc.body}>{children}</View>
  </View>
);
const sc = StyleSheet.create({
  wrap: { borderRadius: 20, borderWidth: 1, marginBottom: 14, elevation: 2, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, overflow: 'hidden' },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 14, paddingBottom: 10 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  title:{ fontSize: 12, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.6 },
  body: { paddingHorizontal: 16, paddingBottom: 16 },
});

// ─── Tela ─────────────────────────────────────────────────────────────────────
const Statiscs = () => {
  const { userMongoId }  = useContext(AuthContext);
  const { theme }        = useContext(ThemeContext);
  const isDark           = useDarkMode();
  const navigation       = useNavigation();
  const insets           = useSafeAreaInsets();
  const { width }        = useWindowDimensions();

  const isSmall  = width < 360;
  const sidePad  = isSmall ? 12 : 16;
  const chartW   = Math.max(100, width - sidePad * 2 - 32);

  const bg     = isDark ? '#111111' : '#F4F5F7';
  const text   = isDark ? '#FFFFFF' : '#1A202C';
  const sub    = isDark ? '#AAAAAA' : '#636E72';
  const border = isDark ? '#2C2C2C' : '#EBEBEB';
  const card   = isDark ? '#1E1E1E' : '#FFFFFF';
  const headerBorder = isDark ? '#3A3208' : '#F6E68B';

  const STATUS_COLORS = useMemo(() => ({
    read:     '#28A745',
    progress: '#4E8CFF',
    unread:   '#FF9800',
  }), []);

  const [showAllGenres, setShowAllGenres] = useState(false);
  const [allBooks, setAllBooks]           = useState([]);
  const [loading, setLoading]             = useState(true);
  const [bookStats, setBookStats]         = useState({
    totalBooks: 0, readBooks: 0, inProgressBooks: 0,
    unreadBooks: 0, loanedBooks: 0, genres: {},
  });

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const res  = await fetch(`${API_BASE_URL}/books/${userMongoId}/with-loans`);
      const data = await res.json();
      let total = 0, read = 0, prog = 0, unread = 0, loaned = 0;
      const genres = {};
      (Array.isArray(data) ? data : []).forEach((b) => {
        total++;
        if (b.status === 'Lido')                               read++;
        if (b.status === 'em progresso' || b.status === 'lendo') prog++;
        if (b.status === 'não lido')                           unread++;
        if (b.loans) loaned += b.loans.filter(l => l.status !== 'Devolvido').length;
        const g = b.genre || 'Sem gênero';
        genres[g] = (genres[g] || 0) + 1;
      });
      setBookStats({ totalBooks: total, readBooks: read, inProgressBooks: prog, unreadBooks: unread, loanedBooks: loaned, genres });
      setAllBooks(Array.isArray(data) ? data : []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [userMongoId]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const statusTotal = bookStats.readBooks + bookStats.inProgressBooks + bookStats.unreadBooks;
  const statusPerc  = {
    read:     pct(bookStats.readBooks,       statusTotal),
    progress: pct(bookStats.inProgressBooks, statusTotal),
    unread:   pct(bookStats.unreadBooks,     statusTotal),
  };

  const stackedData = useMemo(() => ({
    labels:    [''],
    data:      [[bookStats.readBooks, bookStats.inProgressBooks, bookStats.unreadBooks]],
    barColors: [STATUS_COLORS.read, STATUS_COLORS.progress, STATUS_COLORS.unread],
  }), [bookStats.readBooks, bookStats.inProgressBooks, bookStats.unreadBooks, STATUS_COLORS]);

  const chartConfig = useMemo(() => ({
    backgroundColor:        card,
    backgroundGradientFrom: card,
    backgroundGradientTo:   card,
    decimalPlaces:          0,
    color: () => (isDark ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.07)'),
    labelColor: (op = 1) => isDark ? `rgba(255,255,255,${op})` : `rgba(26,32,44,${op})`,
    barPercentage: 0.55,
    propsForLabels: { fontSize: isSmall ? 10 : 11 },
  }), [card, isDark, isSmall]);

  const GENRE_TOP = 6;
  const genresSorted = useMemo(() =>
    Object.entries(bookStats.genres || {})
      .sort((a, b) => b[1] - a[1])
      .map(([name, count], i) => ({ id: `g:${name}`, name, count: Number(count) || 0, color: GENRE_PALETTE[i % GENRE_PALETTE.length] })),
    [bookStats.genres]
  );

  const genresView = useMemo(() => {
    if (showAllGenres) return genresSorted;
    const top  = genresSorted.slice(0, GENRE_TOP);
    const rest = genresSorted.slice(GENRE_TOP).reduce((s, g) => s + g.count, 0);
    if (rest > 0) top.push({ id: 'others', name: 'Outros', count: rest, color: isDark ? '#444' : '#CBD5E0' });
    return top;
  }, [genresSorted, showAllGenres, isDark]);

  const maxGenre = useMemo(() => Math.max(1, ...genresView.map(g => g.count)), [genresView]);

  const readPct = pct(bookStats.readBooks, bookStats.totalBooks);

  // ── Loading ────────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: bg }}>
        <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor={bg} translucent={false} />
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: bg }}>
          <LottieView source={require('../../../assets/animation2.json')} autoPlay loop style={{ width: 180, height: 180 }} />
          <Text style={{ marginTop: 10, fontSize: 14, fontWeight: '600', color: sub, textAlign: 'center' }}>
            {t('Carregando estatísticas...')}
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.primary || '#F3D00F' }} edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor={theme.primary || '#F3D00F'} translucent={false} />

      <SafeAreaView style={{ flex: 1, backgroundColor: bg }} edges={['bottom']}>
        <ScrollView
          style={{ flex: 1, backgroundColor: bg }}
          contentContainerStyle={{ paddingBottom: Math.max(28, insets.bottom + 28) }}
          showsVerticalScrollIndicator={false}
        >
          {/* ── HEADER ──────────────────────────────────────────────────────── */}
          <View style={[styles.header, { backgroundColor: theme.primary || '#F3D00F', borderBottomColor: headerBorder, paddingHorizontal: sidePad }]}>
            <TouchableOpacity onPress={() => navigation.goBack()} style={styles.iconBtn} accessibilityLabel={t('Voltar')}>
              <Icon name="arrow-back" size={22} color="#2D3436" />
            </TouchableOpacity>
            <View style={{ flex: 1, alignItems: 'center' }}>
              <Text style={[styles.headerTitle, { fontSize: isSmall ? 17 : 20 }]}>{t('Estatísticas')}</Text>
              <Text style={styles.headerSub}>{t('Acervo · Progresso · Gêneros')}</Text>
            </View>
            <View style={styles.iconBtn} />
          </View>

          <View style={{ paddingHorizontal: sidePad, paddingTop: 16 }}>

            {/* ── AdMob ──────────────────────────────────────────────────────── */}
            <View style={{ alignItems: 'center', marginBottom: 16 }}>
              <AdBanner size={BannerAdSize.BANNER} />
            </View>

            {/* ── VISÃO GERAL: 2 big stat cards lado a lado ──────────────────── */}
            <View style={{ flexDirection: 'row', gap: 10, marginBottom: 14 }}>
              <StatHero
                value={bookStats.totalBooks}
                label={t('Total de livros')}
                sub={t('no acervo')}
                color="#F3D00F"
                icon="menu-book"
                isDark={isDark}
              />
              <StatHero
                value={bookStats.loanedBooks}
                label={t('Emprestados')}
                sub={t('ativos agora')}
                color="#4E8CFF"
                icon="swap-horiz"
                isDark={isDark}
                onPress={() => navigation.navigate('LoanBooksList', { userMongoId })}
              />
            </View>

            {/* ── PROGRESSO GERAL — ring + barra segmentada ──────────────────── */}
            <SectionCard title={t('Progresso de leitura')} icon="auto-stories" accent="#28A745" isDark={isDark}>
              {/* 3 legend chips */}
              <View style={{ flexDirection: 'row', gap: 8, marginBottom: 14 }}>
                <LegendChip color={STATUS_COLORS.read}     label={t('Lidos')}        value={bookStats.readBooks}       percent={statusPerc.read}     isDark={isDark} />
                <LegendChip color={STATUS_COLORS.progress} label={t('Progresso')}    value={bookStats.inProgressBooks} percent={statusPerc.progress} isDark={isDark} />
                <LegendChip color={STATUS_COLORS.unread}   label={t('Não lidos')}    value={bookStats.unreadBooks}     percent={statusPerc.unread}   isDark={isDark} />
              </View>

              {/* Barra segmentada */}
              {statusTotal > 0 && (
                <SegBar
                  read={bookStats.readBooks}
                  progress={bookStats.inProgressBooks}
                  unread={bookStats.unreadBooks}
                  total={statusTotal}
                  colors={STATUS_COLORS}
                />
              )}

              {/* Legenda abaixo da barra */}
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 }}>
                {[
                  { color: STATUS_COLORS.read,     label: t('Lidos'),       pct: statusPerc.read },
                  { color: STATUS_COLORS.progress, label: t('Progresso'),   pct: statusPerc.progress },
                  { color: STATUS_COLORS.unread,   label: t('Não lidos'),   pct: statusPerc.unread },
                ].map(it => (
                  <View key={it.label} style={{ alignItems: 'center', gap: 3 }}>
                    <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: it.color }} />
                    <Text style={{ fontSize: 9, fontWeight: '700', color: sub }}>{it.label}</Text>
                    <Text style={{ fontSize: 11, fontWeight: '900', color: text }}>{it.pct}%</Text>
                  </View>
                ))}
              </View>

              {/* Stacked bar chart */}
              {statusTotal > 0 && (
                <View style={{ marginTop: 16, borderRadius: 14, overflow: 'hidden' }}>
                  <StackedBarChart
                    data={stackedData}
                    width={chartW}
                    height={isSmall ? 110 : 120}
                    chartConfig={chartConfig}
                    hideLegend
                    style={{ borderRadius: 14 }}
                  />
                </View>
              )}
            </SectionCard>

            {/* ── GÊNEROS ──────────────────────────────────────────────────── */}
            <SectionCard
              title={t('Gêneros')}
              icon="local-offer"
              accent="#9C27B0"
              isDark={isDark}
              trailing={
                genresSorted.length > GENRE_TOP ? (
                  <TouchableOpacity
                    onPress={() => setShowAllGenres(s => !s)}
                    style={[styles.pill, { borderColor: isDark ? '#3A2A4A' : '#E9D5F5' }]}
                    hitSlop={8}
                  >
                    <Text style={{ fontSize: 11, fontWeight: '800', color: '#9C27B0' }}>
                      {showAllGenres ? t('Menos') : t('+{{count}} mais', { count: genresSorted.length - GENRE_TOP })}
                    </Text>
                  </TouchableOpacity>
                ) : null
              }
            >
              {genresView.length === 0 ? (
                <Text style={{ fontSize: 13, color: sub, textAlign: 'center', paddingVertical: 8 }}>
                  {t('Nenhum gênero registrado.')}
                </Text>
              ) : (
                genresView.map((g, i) => (
                  <GenreBar key={g.id} item={g} max={maxGenre} rank={i + 1} isDark={isDark} />
                ))
              )}
            </SectionCard>

            {/* ── CTA EMPRÉSTIMOS ───────────────────────────────────────────── */}
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => navigation.navigate('LoanBooksList', { userMongoId })}
              style={[styles.loanCta, { backgroundColor: card, borderColor: isDark ? '#2A3A55' : '#C7DEFF' }]}
            >
              <View style={[styles.loanCtaIconWrap, { backgroundColor: '#4E8CFF18' }]}>
                <Icon name="swap-horiz" size={26} color="#4E8CFF" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.loanCtaTitle, { color: text }]}>{t('Ver empréstimos detalhados')}</Text>
                <Text style={[styles.loanCtaSub, { color: sub }]}>
                  {bookStats.loanedBooks > 0
                    ? (bookStats.loanedBooks > 1 ? t('{{count}} empréstimos ativos', { count: bookStats.loanedBooks }) : t('1 empréstimo ativo'))
                    : t('Nenhum ativo no momento')}
                </Text>
              </View>
              <View style={[styles.loanCtaArrow, { backgroundColor: '#4E8CFF18' }]}>
                <Icon name="arrow-forward" size={16} color="#4E8CFF" />
              </View>
            </TouchableOpacity>

          </View>
        </ScrollView>
      </SafeAreaView>
    </SafeAreaView>
  );
};

export default Statiscs;

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  header:      { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1 },
  headerTitle: { fontWeight: '800', color: '#2D3436', textAlign: 'center' },
  headerSub:   { fontSize: 10, color: '#2D3436', opacity: 0.65, marginTop: 2, textAlign: 'center' },
  iconBtn:     { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },

  pill: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },

  loanCta: {
    flexDirection:  'row',
    alignItems:     'center',
    gap:            12,
    borderRadius:   18,
    borderWidth:    1,
    padding:        16,
    marginBottom:   8,
    elevation:      2,
    shadowColor:    '#4E8CFF',
    shadowOpacity:  0.10,
    shadowRadius:   8,
    shadowOffset:   { width: 0, height: 3 },
  },
  loanCtaIconWrap: { width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },
  loanCtaTitle:    { fontSize: 15, fontWeight: '800', marginBottom: 2 },
  loanCtaSub:      { fontSize: 12, lineHeight: 17 },
  loanCtaArrow:    { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
});