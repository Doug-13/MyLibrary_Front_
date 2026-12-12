import React, { useState, useEffect, useContext, useCallback, useMemo } from 'react';
import {
  StyleSheet,
  View,
  Text,
  FlatList,
  TextInput,
  SafeAreaView,
  TouchableOpacity,
  StatusBar,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import LottieView from 'lottie-react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import Ionicons from 'react-native-vector-icons/Ionicons';

import { AuthContext } from '../../../context/AuthContext.js';
import { ThemeContext } from '../../../context/ThemeContext.js';
import { API_BASE_URL } from '../../config/api.js';
import { useDarkMode } from '../../hooks/useDarkMode.js';

import { BannerAdSize } from 'react-native-google-mobile-ads';
import AdBanner from '../../ads/AdBanner';
import { t, getLocale } from '../../i18n';


// ─── Helpers ──────────────────────────────────────────────────────────────────
const fmt = (d) => {
  const v = d ? new Date(d) : null;
  return v && !isNaN(v) ? v.toLocaleDateString(getLocale()) : '—';
};

const isOverdue = (returnDate) => {
  const dt = returnDate ? new Date(returnDate) : null;
  return dt && !isNaN(dt) && dt < new Date();
};

// ─── LoanRow ──────────────────────────────────────────────────────────────────
const LoanRow = ({ loan, type, isDark }) => {
  const name = loan.borrowerName || loan.borrower_name || '—';
  const loanDate   = fmt(loan.loanDate   ?? loan.loan_date);
  const returnDate = fmt(loan.returnDate ?? loan.return_date);
  const overdue    = type === 'active' && isOverdue(loan.returnDate ?? loan.return_date);

  const bg     = type === 'active'
    ? (isDark ? 'rgba(78,140,255,0.10)' : '#F0F5FF')
    : (isDark ? 'rgba(255,255,255,0.04)' : '#F8F9FA');
  const border = type === 'active'
    ? (isDark ? 'rgba(78,140,255,0.30)' : '#C7DEFF')
    : (isDark ? 'rgba(255,255,255,0.08)' : '#E5E7EB');
  const accent = type === 'active' ? '#4E8CFF' : '#94A3B8';

  return (
    <View style={[loanRowStyles.wrap, { backgroundColor: bg, borderColor: border }]}>
      {/* Faixa lateral */}
      <View style={[loanRowStyles.bar, { backgroundColor: overdue ? '#DC3545' : accent }]} />

      <View style={loanRowStyles.content}>
        {/* Nome + badge */}
        <View style={loanRowStyles.nameRow}>
          <View style={[loanRowStyles.avatar, { backgroundColor: overdue ? '#DC354520' : accent + '22' }]}>
            <Icon name="person" size={14} color={overdue ? '#DC3545' : accent} />
          </View>
          <Text style={[loanRowStyles.name, { color: isDark ? '#FFFFFF' : '#1A202C' }]} numberOfLines={1}>
            {name}
          </Text>
          {type === 'active' && (
            <View style={[loanRowStyles.badge, { backgroundColor: overdue ? '#DC354520' : '#4E8CFF18', borderColor: overdue ? '#DC354540' : '#4E8CFF40' }]}>
              <Text style={[loanRowStyles.badgeText, { color: overdue ? '#DC3545' : '#4E8CFF' }]}>
                {overdue ? t('Atrasado') : t('Ativo')}
              </Text>
            </View>
          )}
          {type === 'returned' && (
            <View style={[loanRowStyles.badge, { backgroundColor: '#28A74518', borderColor: '#28A74540' }]}>
              <Text style={[loanRowStyles.badgeText, { color: '#28A745' }]}>{t('Devolvido')}</Text>
            </View>
          )}
        </View>

        {/* Datas */}
        <View style={loanRowStyles.datesRow}>
          <View style={loanRowStyles.dateItem}>
            <Icon name="calendar-today" size={11} color={isDark ? '#888' : '#94A3B8'} />
            <Text style={[loanRowStyles.dateLabel, { color: isDark ? '#888' : '#94A3B8' }]}>{t('Saída')}</Text>
            <Text style={[loanRowStyles.dateValue, { color: isDark ? '#CCC' : '#4A5568' }]}>{loanDate}</Text>
          </View>
          <View style={loanRowStyles.dateDivider} />
          <View style={loanRowStyles.dateItem}>
            <Icon name="event-available" size={11} color={overdue ? '#DC3545' : (isDark ? '#888' : '#94A3B8')} />
            <Text style={[loanRowStyles.dateLabel, { color: overdue ? '#DC3545' : (isDark ? '#888' : '#94A3B8') }]}>{t('Devolução')}</Text>
            <Text style={[loanRowStyles.dateValue, { color: overdue ? '#DC3545' : (isDark ? '#CCC' : '#4A5568') }]}>{returnDate}</Text>
          </View>
        </View>
      </View>
    </View>
  );
};

const loanRowStyles = StyleSheet.create({
  wrap:     { flexDirection: 'row', borderRadius: 12, borderWidth: 1, marginTop: 8, overflow: 'hidden' },
  bar:      { width: 4 },
  content:  { flex: 1, padding: 12 },
  nameRow:  { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  avatar:   { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  name:     { flex: 1, fontSize: 13, fontWeight: '700' },
  badge:    { borderWidth: 1, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  badgeText:{ fontSize: 10, fontWeight: '800' },
  datesRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  dateItem: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 4 },
  dateLabel:{ fontSize: 10, fontWeight: '600' },
  dateValue:{ fontSize: 11, fontWeight: '700' },
  dateDivider:{ width: 1, height: 16, backgroundColor: '#E5E7EB', marginHorizontal: 6 },
});

// ─── BookCard ─────────────────────────────────────────────────────────────────
const BookCard = ({ item, isDark, theme }) => {
  const [expanded, setExpanded] = useState(false);
  const activeCount   = item.activeLoans?.length   || 0;
  const returnedCount = item.returnedLoans?.length  || 0;
  const hasOverdue    = (item.activeLoans || []).some(l => isOverdue(l.returnDate ?? l.return_date));

  const cardBg     = isDark ? '#1E1E1E' : '#FFFFFF';
  const cardBorder = hasOverdue
    ? (isDark ? '#DC354540' : '#FECACA')
    : (isDark ? '#2C2C2C'   : '#E5E7EB');

  return (
    <TouchableOpacity
      activeOpacity={0.92}
      onPress={() => setExpanded(e => !e)}
      style={[bookCardStyles.card, { backgroundColor: cardBg, borderColor: cardBorder }]}
    >
      {/* Destaque atraso */}
      {hasOverdue && <View style={bookCardStyles.overdueStripe} />}

      {/* Cabeçalho */}
      <View style={bookCardStyles.header}>
        <View style={bookCardStyles.coverPlaceholder}>
          <Icon name="menu-book" size={22} color={isDark ? 'rgba(255,255,255,0.25)' : 'rgba(0,0,0,0.18)'} />
        </View>

        <View style={bookCardStyles.meta}>
          <Text style={[bookCardStyles.title, { color: isDark ? '#FFFFFF' : '#1A202C' }]} numberOfLines={2}>
            {item.title}
          </Text>
          {!!item.author && (
            <Text style={[bookCardStyles.author, { color: isDark ? '#B0B0B0' : '#636E72' }]} numberOfLines={1}>
              {item.author}
            </Text>
          )}

          <View style={bookCardStyles.pillsRow}>
            {!!item.genre && (
              <View style={[bookCardStyles.pill, { backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#F1F5F9' }]}>
                <Text style={[bookCardStyles.pillText, { color: isDark ? '#B0B0B0' : '#636E72' }]}>{item.genre}</Text>
              </View>
            )}
            {!!item.status && (
              <View style={[bookCardStyles.pill, { backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#F1F5F9' }]}>
                <Text style={[bookCardStyles.pillText, { color: isDark ? '#B0B0B0' : '#636E72' }]}>{item.status}</Text>
              </View>
            )}
          </View>
        </View>

        {/* Contadores + chevron */}
        <View style={bookCardStyles.right}>
          <View style={bookCardStyles.counters}>
            {activeCount > 0 && (
              <View style={[bookCardStyles.counter, { backgroundColor: '#4E8CFF18' }]}>
                <Text style={[bookCardStyles.counterNum, { color: '#4E8CFF' }]}>{activeCount}</Text>
                <Text style={[bookCardStyles.counterLabel, { color: '#4E8CFF' }]}>{activeCount > 1 ? t('ativos') : t('ativo')}</Text>
              </View>
            )}
            {returnedCount > 0 && (
              <View style={[bookCardStyles.counter, { backgroundColor: '#28A74518' }]}>
                <Text style={[bookCardStyles.counterNum, { color: '#28A745' }]}>{returnedCount}</Text>
                <Text style={[bookCardStyles.counterLabel, { color: '#28A745' }]}>{t('devol.')}</Text>
              </View>
            )}
          </View>
          <Icon
            name={expanded ? 'expand-less' : 'expand-more'}
            size={22}
            color={isDark ? '#888' : '#94A3B8'}
          />
        </View>
      </View>

      {/* Empréstimos expandidos */}
      {expanded && (
        <View style={bookCardStyles.loansWrap}>
          {activeCount > 0 && (
            <>
              <View style={bookCardStyles.sectionRow}>
                <Icon name="watch-later" size={13} color="#4E8CFF" />
                <Text style={[bookCardStyles.sectionTitle, { color: '#4E8CFF' }]}>{t('Empréstimos ativos')}</Text>
              </View>
              {item.activeLoans.map((loan, i) => (
                <LoanRow key={`a-${i}`} loan={loan} type="active" isDark={isDark} />
              ))}
            </>
          )}

          {returnedCount > 0 && (
            <>
              <View style={[bookCardStyles.sectionRow, activeCount > 0 && { marginTop: 14 }]}>
                <Icon name="check-circle" size={13} color="#28A745" />
                <Text style={[bookCardStyles.sectionTitle, { color: '#28A745' }]}>{t('Histórico de devoluções')}</Text>
              </View>
              {item.returnedLoans.map((loan, i) => (
                <LoanRow key={`r-${i}`} loan={loan} type="returned" isDark={isDark} />
              ))}
            </>
          )}
        </View>
      )}
    </TouchableOpacity>
  );
};

const bookCardStyles = StyleSheet.create({
  card:         { borderRadius: 16, borderWidth: 1, marginHorizontal: 16, marginTop: 10, overflow: 'hidden', elevation: 2, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 6, shadowOffset: { width: 0, height: 2 } },
  overdueStripe:{ height: 3, backgroundColor: '#DC3545' },
  header:       { flexDirection: 'row', alignItems: 'flex-start', padding: 14, gap: 12 },
  coverPlaceholder: { width: 48, height: 68, borderRadius: 8, backgroundColor: 'rgba(0,0,0,0.06)', alignItems: 'center', justifyContent: 'center' },
  meta:         { flex: 1 },
  title:        { fontSize: 15, fontWeight: '800', marginBottom: 3, lineHeight: 20 },
  author:       { fontSize: 12, marginBottom: 6 },
  pillsRow:     { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  pill:         { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  pillText:     { fontSize: 10, fontWeight: '700' },
  right:        { alignItems: 'flex-end', gap: 8 },
  counters:     { gap: 5 },
  counter:      { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4, alignItems: 'center' },
  counterNum:   { fontSize: 16, fontWeight: '900', lineHeight: 18 },
  counterLabel: { fontSize: 9, fontWeight: '700' },
  loansWrap:    { paddingHorizontal: 14, paddingBottom: 14 },
  sectionRow:   { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 2 },
  sectionTitle: { fontSize: 11, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.5 },
});

// ─── Tela principal ───────────────────────────────────────────────────────────
const LoanBooksList = () => {
  const { userMongoId } = useContext(AuthContext);
  const { theme }       = useContext(ThemeContext);
  const isDark          = useDarkMode();
  const navigation      = useNavigation();

  const bg     = isDark ? '#121212' : '#F8F9FA';
  const card   = isDark ? '#1E1E1E' : '#FFFFFF';
  const border = isDark ? '#2C2C2C' : '#E5E7EB';
  const text   = isDark ? '#FFFFFF' : '#1A202C';
  const sub    = isDark ? '#B0B0B0' : '#636E72';
  const headerBorder = isDark ? '#3A3208' : '#F6E68B';

  const [loanedBooks, setLoanedBooks] = useState([]);
  const [loading, setLoading]         = useState(true);
  const [search, setSearch]           = useState('');
  const [stats, setStats]             = useState({ activeLoans: 0, returnedLoans: 0 });

  const fetchData = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/books/${userMongoId}/with-loans`);
      const data     = await response.json();

      let activeTotal   = 0;
      let returnedTotal = 0;
      const list        = [];

      (Array.isArray(data) ? data : []).forEach((book) => {
        if (!book.loans) return;
        const activeLoans   = book.loans.filter(l => l.status !== 'Devolvido');
        const returnedLoans = book.loans.filter(l => l.status === 'Devolvido');

        activeTotal   += activeLoans.length;
        returnedTotal += returnedLoans.length;

        if (activeLoans.length > 0 || returnedLoans.length > 0) {
          list.push({ ...book, activeLoans, returnedLoans });
        }
      });

      setStats({ activeLoans: activeTotal, returnedLoans: returnedTotal });
      setLoanedBooks(list);
    } catch (error) {
      console.error('Erro ao buscar dados:', error);
      setLoanedBooks([]);
    } finally {
      setLoading(false);
    }
  }, [userMongoId]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const filteredBooks = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return loanedBooks;
    const has = (v) => (v || '').toString().toLowerCase().includes(q);
    return loanedBooks.filter((item) => {
      if (has(item.title) || has(item.author) || has(item.genre)) return true;
      return [...(item.activeLoans || []), ...(item.returnedLoans || [])].some(
        l => has(l.borrowerName) || has(l.borrower_name)
      );
    });
  }, [loanedBooks, search]);

  const overdueCount = useMemo(() =>
    loanedBooks.reduce((acc, b) =>
      acc + (b.activeLoans || []).filter(l => isOverdue(l.returnDate ?? l.return_date)).length, 0
    ), [loanedBooks]);

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: bg }]}>
        <LottieView source={require('../../../assets/animation2.json')} autoPlay loop style={{ width: 180, height: 180 }} />
        <Text style={[styles.loadingText, { color: sub }]}>{t('Carregando empréstimos...')}</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: bg }]}>
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor={theme.primary || '#F3D00F'}
        translucent={false}
      />

      {/* ── HEADER ── */}
      <View style={[styles.header, { backgroundColor: theme.primary || '#F3D00F', borderBottomColor: headerBorder }]}>
        <TouchableOpacity onPress={() => navigation.navigate('Estatisticas')} style={styles.iconBtn} accessibilityLabel={t('Voltar')}>
          <Icon name="arrow-back" size={22} color="#2D3436" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t('Livros Emprestados')}</Text>
        <View style={styles.iconBtn} />
      </View>

      <FlatList
        data={filteredBooks}
        keyExtractor={(item, i) => String(item.book_id ?? item._id ?? `${item.title}-${i}`)}
        contentContainerStyle={{ paddingBottom: 24 }}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <>
            {/* AdMob */}
            <View style={[styles.adWrap, { backgroundColor: bg }]}>
              <AdBanner
                size={BannerAdSize.BANNER}
              />
            </View>

            {/* Hero card */}
            <View style={[styles.heroCard, { backgroundColor: isDark ? '#1C1600' : '#FFF6B0', borderColor: isDark ? '#3A3208' : '#F6E68B' }]}>
              <View style={styles.heroIconWrap}>
                <Icon name="swap-horiz" size={24} color={isDark ? '#FFFFFF' : '#2D3436'} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.heroTitle, { color: isDark ? '#FFFFFF' : '#2D3436' }]}>
                  {t('Controle de empréstimos')}
                </Text>
                <Text style={[styles.heroSub, { color: isDark ? '#CCCCCC' : '#636E72' }]}>
                  {t('Acompanhe quem está com seus livros e as datas de devolução.')}
                </Text>
              </View>
            </View>

            {/* Stat chips */}
            <View style={styles.statsRow}>
              <View style={[styles.statChip, { backgroundColor: card, borderColor: border }]}>
                <View style={[styles.statIcon, { backgroundColor: '#4E8CFF18' }]}>
                  <Icon name="watch-later" size={16} color="#4E8CFF" />
                </View>
                <View>
                  <Text style={[styles.statNum, { color: text }]}>{stats.activeLoans}</Text>
                  <Text style={[styles.statLabel, { color: sub }]}>ativos</Text>
                </View>
              </View>

              <View style={[styles.statChip, { backgroundColor: card, borderColor: border }]}>
                <View style={[styles.statIcon, { backgroundColor: '#28A74518' }]}>
                  <Icon name="check-circle" size={16} color="#28A745" />
                </View>
                <View>
                  <Text style={[styles.statNum, { color: text }]}>{stats.returnedLoans}</Text>
                  <Text style={[styles.statLabel, { color: sub }]}>{t('devolvidos')}</Text>
                </View>
              </View>

              {overdueCount > 0 && (
                <View style={[styles.statChip, { backgroundColor: '#DC354510', borderColor: '#DC354540' }]}>
                  <View style={[styles.statIcon, { backgroundColor: '#DC354520' }]}>
                    <Icon name="warning" size={16} color="#DC3545" />
                  </View>
                  <View>
                    <Text style={[styles.statNum, { color: '#DC3545' }]}>{overdueCount}</Text>
                    <Text style={[styles.statLabel, { color: '#DC3545' }]}>{t('atrasados')}</Text>
                  </View>
                </View>
              )}
            </View>

            {/* Busca */}
            <View style={[styles.searchBox, { backgroundColor: card, borderColor: border }]}>
              <Icon name="search" size={18} color={sub} />
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder={t('Buscar por título, autor ou pessoa...')}
                placeholderTextColor={sub}
                style={[styles.searchInput, { color: text }]}
                returnKeyType="search"
                keyboardAppearance={isDark ? 'dark' : 'light'}
                selectionColor={isDark ? '#FFD700' : '#2D3436'}
              />
              {!!search && (
                <TouchableOpacity onPress={() => setSearch('')}>
                  <Icon name="close" size={18} color={sub} />
                </TouchableOpacity>
              )}
            </View>

            {/* Contagem */}
            <View style={styles.countRow}>
              <Text style={[styles.countText, { color: sub }]}>
                {filteredBooks.length} livro{filteredBooks.length !== 1 ? 's' : ''} encontrado{filteredBooks.length !== 1 ? 's' : ''}
              </Text>
              <Text style={[styles.countHint, { color: sub }]}>{t('Toque para expandir')}</Text>
            </View>
          </>
        }
        ListEmptyComponent={
          <View style={styles.emptyWrap}>
            <LottieView source={require('../../../assets/animation2.json')} autoPlay loop style={{ width: 140, height: 140 }} />
            <Text style={[styles.emptyTitle, { color: text }]}>{t('Nenhum empréstimo')}</Text>
            <Text style={[styles.emptyText, { color: sub }]}>
              {search ? t('Sem resultados para "{{query}}".', { query: search }) : t('Nenhum livro emprestado no momento.')}
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <BookCard item={item} isDark={isDark} theme={theme} />
        )}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root:   { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 16 },
  loadingText: { marginTop: 10, fontSize: 14, fontWeight: '600', textAlign: 'center' },

  header:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1 },
  headerTitle: { flex: 1, textAlign: 'center', fontSize: 20, fontWeight: '800', color: '#2D3436', marginHorizontal: 12 },
  iconBtn:     { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },

  adWrap: { alignItems: 'center', paddingVertical: 10 },

  heroCard:    { flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: 16, marginTop: 14, borderRadius: 16, padding: 16, borderWidth: 1 },
  heroIconWrap:{ width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.25)', alignItems: 'center', justifyContent: 'center' },
  heroTitle:   { fontSize: 16, fontWeight: '800', marginBottom: 3 },
  heroSub:     { fontSize: 12, lineHeight: 18 },

  statsRow: { flexDirection: 'row', gap: 10, marginHorizontal: 16, marginTop: 14 },
  statChip: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 14, borderWidth: 1, padding: 12, elevation: 1, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 4, shadowOffset: { width: 0, height: 1 } },
  statIcon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  statNum:  { fontSize: 20, fontWeight: '900', lineHeight: 22 },
  statLabel:{ fontSize: 11, fontWeight: '600' },

  searchBox:   { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 16, marginTop: 14, borderRadius: 14, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 10, elevation: 1, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 4, shadowOffset: { width: 0, height: 1 } },
  searchInput: { flex: 1, fontSize: 14, paddingVertical: 0 },

  countRow:  { flexDirection: 'row', justifyContent: 'space-between', marginHorizontal: 16, marginTop: 12, marginBottom: 2 },
  countText: { fontSize: 12, fontWeight: '700' },
  countHint: { fontSize: 11, fontWeight: '600' },

  emptyWrap:  { alignItems: 'center', paddingTop: 40, paddingHorizontal: 24 },
  emptyTitle: { fontSize: 18, fontWeight: '800', marginTop: 8, marginBottom: 4 },
  emptyText:  { fontSize: 14, textAlign: 'center', lineHeight: 20 },
});

export default LoanBooksList;