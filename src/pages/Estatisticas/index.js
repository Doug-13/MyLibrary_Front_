// Statiscs.js
import React, { useState, useEffect, useContext, useCallback, useMemo } from 'react';
import {
  StyleSheet,
  View,
  Pressable,
  Text,
  FlatList,
  useWindowDimensions,
  StatusBar,
} from 'react-native';
import { StackedBarChart } from 'react-native-chart-kit';
import { useNavigation } from '@react-navigation/native';
import { Card } from 'react-native-paper';
import { AuthContext } from '../../../context/AuthContext.js';
import { ThemeContext } from '../../../context/ThemeContext.js';
import LottieView from 'lottie-react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { API_BASE_URL } from '../../config/api.js';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

// ✅ AdMob
import { BannerAd, BannerAdSize, TestIds } from 'react-native-google-mobile-ads';

const RADIUS = 12;
const ELEV = 2;

const clamp01 = (n) => Math.max(0, Math.min(1, n));
const pct = (part, total) => (total > 0 ? Math.round((part / total) * 100) : 0);

const Statiscs = () => {
  const { userMongoId } = useContext(AuthContext);
  const { theme, navTheme } = useContext(ThemeContext);
  const isDark = navTheme.dark;
  const navigation = useNavigation();

  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();

  // ✅ AdMob
  // DEV: TestIds.BANNER | PROD: troque pelo seu Ad Unit real
  const adUnitId = __DEV__ ? TestIds.BANNER : 'ca-app-pub-2953229202202425/6587143312';

  // responsivo
  const isSmall = width < 360;
  const sidePad = isSmall ? 12 : 16;
  const availableW = Math.max(0, width - sidePad * 2);

  // ✅ cor de contraste no amarelo
  const onPrimary = '#111827';

  // ✅ ajuste fino: seta mais baixa (entre título e subtítulo)
  const arrowOffsetY = 6; // ajuste: 4 / 6 / 8

  const [showAllBooksList, setShowAllBooksList] = useState(false);
  const [showLoanedBooksList, setShowLoanedBooksList] = useState(false); // compat
  const [showAllGenres, setShowAllGenres] = useState(false);

  const [allBooks, setAllBooks] = useState([]);
  const [loanedBooks, setLoanedBooks] = useState([]);
  const [loading, setLoading] = useState(true);

  const [bookStats, setBookStats] = useState({
    totalBooks: 0,
    readBooks: 0,
    inProgressBooks: 0,
    unreadBooks: 0,
    loanedBooks: 0,
    genres: {},
  });

  // paleta p/ gêneros (ranking)
  const genreColors = useMemo(
    () => ['#4E8CFF', '#28A745', '#FF9800', '#9C27B0', '#00BFA6', '#FF5252', '#795548', '#607D8B'],
    []
  );
  const colorForIndex = useCallback((i) => genreColors[i % genreColors.length], [genreColors]);

  const STATUS_COLORS = useMemo(
    () => ({
      read: theme?.success || '#28A745',
      progress: theme?.secondary || '#4E8CFF',
      unread: '#FF9800',
    }),
    [theme?.success, theme?.secondary]
  );

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}/books/${userMongoId}/with-loans`);
      const data = await response.json();

      let totalBooks = 0,
        readBooks = 0,
        inProgressBooks = 0,
        unreadBooks = 0,
        loanedBooksCount = 0;

      const genres = {};
      const loanedBooksList = [];

      (Array.isArray(data) ? data : []).forEach((book) => {
        totalBooks++;

        if (book.status === 'Lido') readBooks++;
        if (book.status === 'em progresso' || book.status === 'lendo') inProgressBooks++;
        if (book.status === 'não lido') unreadBooks++;

        if (book.loans) {
          const allLoans = book.loans;
          const activeLoans = allLoans.filter((loan) => loan.status !== 'Devolvido');
          const returnedLoans = allLoans.filter((loan) => loan.status === 'Devolvido');
          loanedBooksCount += activeLoans.length;

          if (activeLoans.length > 0 || returnedLoans.length > 0) {
            loanedBooksList.push({ ...book, activeLoans, returnedLoans });
          }
        }

        const g = book.genre || 'Sem gênero';
        genres[g] = (genres[g] || 0) + 1;
      });

      setBookStats({
        totalBooks,
        readBooks,
        inProgressBooks,
        unreadBooks,
        loanedBooks: loanedBooksCount,
        genres,
      });

      setAllBooks(Array.isArray(data) ? data : []);
      setLoanedBooks(loanedBooksList);
    } catch (error) {
      console.error('Erro ao buscar dados:', error);
      setAllBooks([]);
      setLoanedBooks([]);
      setBookStats({
        totalBooks: 0,
        readBooks: 0,
        inProgressBooks: 0,
        unreadBooks: 0,
        loanedBooks: 0,
        genres: {},
      });
    } finally {
      setLoading(false);
    }
  }, [userMongoId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // ====== STATUS ======
  const statusTotal = useMemo(
    () => bookStats.readBooks + bookStats.inProgressBooks + bookStats.unreadBooks,
    [bookStats.readBooks, bookStats.inProgressBooks, bookStats.unreadBooks]
  );

  const statusPerc = useMemo(
    () => ({
      read: pct(bookStats.readBooks, statusTotal),
      progress: pct(bookStats.inProgressBooks, statusTotal),
      unread: pct(bookStats.unreadBooks, statusTotal),
    }),
    [bookStats.readBooks, bookStats.inProgressBooks, bookStats.unreadBooks, statusTotal]
  );

  const stackedStatusData = useMemo(
    () => ({
      labels: [''],
      data: [[bookStats.readBooks, bookStats.inProgressBooks, bookStats.unreadBooks]],
      barColors: [STATUS_COLORS.read, STATUS_COLORS.progress, STATUS_COLORS.unread],
    }),
    [bookStats.readBooks, bookStats.inProgressBooks, bookStats.unreadBooks, STATUS_COLORS]
  );

  const stackedConfig = useMemo(
    () => ({
      backgroundColor: theme.card,
      backgroundGradientFrom: theme.card,
      backgroundGradientTo: theme.card,
      decimalPlaces: 0,
      color: (opacity = 1) => `rgba(78,140,255,${opacity})`,
      labelColor: (opacity = 1) =>
        isDark ? `rgba(255,255,255,${opacity})` : `rgba(45,52,54,${opacity})`,
      barPercentage: 0.7,
      propsForLabels: { fontSize: isSmall ? 10 : 11 },
    }),
    [theme.card, isDark, isSmall]
  );

  // ====== GÊNEROS (ranking) ======
  const genresSorted = useMemo(() => {
    const entries = Object.entries(bookStats.genres || {});
    entries.sort((a, b) => (b?.[1] || 0) - (a?.[1] || 0));
    return entries.map(([name, count], idx) => ({
      id: `genre:${name}`,
      name,
      count: Number(count) || 0,
      color: colorForIndex(idx),
    }));
  }, [bookStats.genres, colorForIndex]);

  const GENRE_TOP_N = 6;

  const genresForView = useMemo(() => {
    if (showAllGenres) return genresSorted;

    const top = genresSorted.slice(0, GENRE_TOP_N);
    const rest = genresSorted.slice(GENRE_TOP_N);
    const restSum = rest.reduce((acc, g) => acc + (g.count || 0), 0);

    if (restSum > 0) {
      top.push({
        id: 'agg:others',
        name: 'Outros',
        count: restSum,
        color: theme?.border || '#B2BEC3',
      });
    }
    return top;
  }, [genresSorted, showAllGenres, theme?.border]);

  const maxGenreCount = useMemo(() => {
    const m = genresForView.reduce((acc, g) => Math.max(acc, g.count || 0), 0);
    return Math.max(1, m);
  }, [genresForView]);

  const listData = showAllBooksList ? allBooks : showLoanedBooksList ? loanedBooks : [];

  const handleLoanPress = (id) => navigation.navigate('LoanBooksList', { userMongoId: id });

  const StatChip = ({ label, value, percent, color }) => (
    <View
      style={[
        styles.chip,
        {
          borderColor: theme.border,
          backgroundColor: theme.bg,
          borderLeftColor: color,
        },
      ]}
    >
      <View style={{ flex: 1 }}>
        <Text style={[styles.chipLabel, { color: theme.textSecondary }]} numberOfLines={1}>
          {label}
        </Text>
        <Text style={[styles.chipValue, { color: theme.text }]} numberOfLines={1}>
          {value}{' '}
          <Text style={{ color: theme.textSecondary, fontWeight: '700' }}>({percent}%)</Text>
        </Text>
      </View>
    </View>
  );

  const GenreRow = ({ item }) => {
    const w = clamp01(item.count / maxGenreCount);

    return (
      <View style={styles.genreRow}>
        <View style={[styles.genreDot, { backgroundColor: item.color }]} />
        <View style={{ flex: 1 }}>
          <View style={styles.genreRowTop}>
            <Text style={[styles.genreName, { color: theme.text }]} numberOfLines={1}>
              {item.name}
            </Text>
            <Text style={[styles.genreCount, { color: theme.textSecondary }]}>{item.count}</Text>
          </View>

          <View style={[styles.genreBarBg, { backgroundColor: theme.border }]}>
            <View
              style={[
                styles.genreBarFill,
                { width: `${Math.round(w * 100)}%`, backgroundColor: item.color },
              ]}
            />
          </View>
        </View>
      </View>
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: theme.primary }} edges={['top']}>
        <StatusBar barStyle="dark-content" backgroundColor={theme.primary} translucent={false} />
        <SafeAreaView style={{ flex: 1, backgroundColor: theme.bg }} edges={['bottom']}>
          <View style={[styles.loadingContainer, { backgroundColor: theme.bg }]}>
            <LottieView
              source={require('../../../assets/animation2.json')}
              autoPlay
              loop
              style={{ width: 200, height: 200 }}
            />
            <Text style={[styles.loadingText, { color: theme.textSecondary }]}>
              Carregando estatísticas, aguarde...
            </Text>
          </View>
        </SafeAreaView>
      </SafeAreaView>
    );
  }

  return (
    // ✅ pinta a área do STATUS BAR de amarelo
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.primary }} edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor={theme.primary} translucent={false} />

      {/* conteúdo normal do app */}
      <SafeAreaView style={{ flex: 1, backgroundColor: theme.bg }} edges={['bottom']}>
        <FlatList
          style={{ flex: 1, backgroundColor: theme.bg }}
          contentContainerStyle={{
            paddingBottom: Math.max(24, insets.bottom + 24),
          }}
          ListHeaderComponent={
            <>
              {/* HERO */}
              <View
                style={[
                  styles.hero,
                  {
                    backgroundColor: theme.primary,
                    borderBottomColor: '#F6E68B',
                    paddingHorizontal: sidePad,
                  },
                ]}
              >
                <View style={styles.heroTop}>
                  <Pressable
                    onPress={() => navigation.goBack()}
                    hitSlop={10}
                    style={[
                      styles.navSlot,
                      { transform: [{ translateY: arrowOffsetY }] },
                    ]}
                  >
                    <Icon name="arrow-back" size={26} color={onPrimary} />
                  </Pressable>

                  <View style={styles.heroCenter}>
                    <Text
                      style={[
                        styles.heroTitle,
                        { color: onPrimary, fontSize: isSmall ? 18 : 20 },
                      ]}
                      numberOfLines={1}
                    >
                      Estatísticas de Livros
                    </Text>

                    <Text style={[styles.heroSubtitle, { color: onPrimary }]} numberOfLines={2}>
                      Visão geral do seu acervo, progresso e empréstimos.
                    </Text>
                  </View>

                  <View style={styles.navSlot} />
                </View>
              </View>

             

              {/* Total de livros */}
              <Card
                style={[
                  styles.card,
                  { backgroundColor: theme.card, borderColor: theme.border, marginHorizontal: sidePad },
                ]}
              >
                <Text style={[styles.cardTitle, { color: theme.text }]}>Total de Livros</Text>
                <Text style={[styles.info, { color: theme.textSecondary }]}>
                  Você possui um total de{' '}
                  <Text style={[styles.infoStrong, { color: theme.text }]}>{bookStats.totalBooks}</Text>{' '}
                  livros cadastrados.
                </Text>

                <Pressable
                  style={[
                    styles.actionButton,
                    { backgroundColor: theme.primary, borderColor: '#E9CC16' },
                  ]}
                  onPress={() => setShowAllBooksList((s) => !s)}
                >
                  <Text style={[styles.actionButtonText, { color: '#111827' }]}>
                    {showAllBooksList ? 'Ocultar Lista de Livros' : 'Mostrar Lista de Livros'}
                  </Text>
                </Pressable>
              </Card>

              {/* ✅ AdMob (banner logo após o HERO) */}
              <View style={[styles.adWrap, { marginHorizontal: sidePad }]}>
                <BannerAd
                  unitId={adUnitId}
                  size={BannerAdSize.BANNER}
                  requestOptions={{ requestNonPersonalizedAdsOnly: true }}
                  onAdLoaded={() => console.log('[AdMob] Statiscs banner loaded')}
                  onAdFailedToLoad={(e) => console.log('[AdMob] Statiscs banner failed:', e)}
                />
              </View>

              {/* Livros emprestados */}
              <Card
                style={[
                  styles.card,
                  { backgroundColor: theme.card, borderColor: theme.border, marginHorizontal: sidePad },
                ]}
              >
                <Text style={[styles.cardTitle, { color: theme.text }]}>Livros Emprestados</Text>
                <Text style={[styles.info, { color: theme.textSecondary }]}>
                  Total de livros emprestados:{' '}
                  <Text style={[styles.infoStrong, { color: theme.text }]}>{bookStats.loanedBooks}</Text>
                </Text>

                <Pressable
                  style={[
                    styles.actionButton,
                    { backgroundColor: theme.secondary, borderColor: '#3B79E6' },
                  ]}
                  onPress={() => handleLoanPress(userMongoId)}
                >
                  <Text style={[styles.actionButtonText, { color: '#fff' }]}>
                    Lista de Livros Emprestados
                  </Text>
                </Pressable>
              </Card>
            </>
          }
          data={listData}
          keyExtractor={(item) => String(item?._id)}
          renderItem={({ item }) => (
            <Card
              style={[
                styles.card,
                { backgroundColor: theme.card, borderColor: theme.border, marginHorizontal: sidePad },
              ]}
            >
              <Text style={[styles.bookTitle, { color: theme.text }]} numberOfLines={1}>
                {item.title}
              </Text>
              <Text style={[styles.bookDetails, { color: theme.textSecondary }]} numberOfLines={1}>
                Autor: {item.author}
              </Text>
              <Text style={[styles.bookDetails, { color: theme.textSecondary }]}>
                Status: {item.status}
              </Text>

              {!!item.activeLoans?.length && (
                <>
                  <Text style={[styles.sectionLabel, { color: theme.error }]}>Empréstimos Pendentes</Text>
                  {item.activeLoans.map((loan, index) => (
                    <View key={index} style={[styles.loanItem, { borderLeftColor: theme.secondary }]}>
                      <Text style={[styles.bookDetails, { color: theme.textSecondary }]}>
                        Emprestado para {loan.borrowerName}
                      </Text>
                      <Text style={[styles.bookDetails, { color: theme.textSecondary }]}>
                        Data de Empréstimo: {loan.loan_date}
                      </Text>
                    </View>
                  ))}
                </>
              )}

              {!!item.returnedLoans?.length && (
                <>
                  <Text style={[styles.sectionLabel, { color: theme.text }]}>Histórico de Empréstimos</Text>
                  {item.returnedLoans.map((loan, index) => (
                    <View key={index} style={[styles.loanItem, { borderLeftColor: theme.secondary }]}>
                      <Text style={[styles.bookDetails, { color: theme.textSecondary }]}>
                        Emprestado para {loan.borrowerName}
                      </Text>
                      <Text style={[styles.bookDetails, { color: theme.textSecondary }]}>
                        Data de Empréstimo: {loan.loan_date}
                      </Text>
                      <Text style={[styles.bookDetails, { color: theme.textSecondary }]}>
                        Data de Devolução: {loan.return_date}
                      </Text>
                    </View>
                  ))}
                </>
              )}
            </Card>
          )}
          ListFooterComponent={
            <>
              {/* STATUS (StackedBar + chips) */}
              <Card
                style={[
                  styles.card,
                  { backgroundColor: theme.card, borderColor: theme.border, marginHorizontal: sidePad },
                ]}
              >
                <Text style={[styles.cardTitle, { color: theme.text }]}>Status dos Livros</Text>

                <View style={styles.chipsRow}>
                  <StatChip
                    label="Lidos"
                    value={bookStats.readBooks}
                    percent={statusPerc.read}
                    color={STATUS_COLORS.read}
                  />
                  <StatChip
                    label="Em progresso"
                    value={bookStats.inProgressBooks}
                    percent={statusPerc.progress}
                    color={STATUS_COLORS.progress}
                  />
                  <StatChip
                    label="Não lidos"
                    value={bookStats.unreadBooks}
                    percent={statusPerc.unread}
                    color={STATUS_COLORS.unread}
                  />
                </View>

                <View style={{ marginTop: 10 }}>
                  <StackedBarChart
                    data={stackedStatusData}
                    width={availableW}
                    height={isSmall ? 120 : 130}
                    chartConfig={stackedConfig}
                    hideLegend={false}
                    style={[
                      styles.chart,
                      {
                        backgroundColor: theme.card,
                        width: availableW,
                        paddingVertical: 6,
                      },
                    ]}
                  />
                </View>
              </Card>

              {/* GÊNEROS (ranking em barras) */}
              <Card
                style={[
                  styles.card,
                  { backgroundColor: theme.card, borderColor: theme.border, marginHorizontal: sidePad },
                ]}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Text style={[styles.cardTitle, { color: theme.text, flex: 1 }]}>Gêneros de Livros</Text>

                  {genresSorted.length > GENRE_TOP_N && (
                    <Pressable
                      onPress={() => setShowAllGenres((s) => !s)}
                      style={[styles.smallBtn, { borderColor: theme.border }]}
                      hitSlop={10}
                    >
                      <Text style={[styles.smallBtnText, { color: theme.secondary }]}>
                        {showAllGenres ? 'Ver menos' : 'Ver todos'}
                      </Text>
                    </Pressable>
                  )}
                </View>

                <View style={{ marginTop: 8 }}>
                  {genresForView.length === 0 ? (
                    <Text style={[styles.info, { color: theme.textSecondary, marginBottom: 0 }]}>
                      Nenhum gênero encontrado.
                    </Text>
                  ) : (
                    genresForView.map((g) => <GenreRow key={g.id} item={g} />)
                  )}
                </View>
              </Card>

              <View style={{ height: 24 }} />
            </>
          }
        />
      </SafeAreaView>
    </SafeAreaView>
  );
};

export default Statiscs;

/* =================== STYLES (deixe no fim) =================== */
const styles = StyleSheet.create({
  // HERO
  hero: {
    paddingTop: 10,
    paddingBottom: 10,
    borderBottomWidth: 1,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 56,
  },
  navSlot: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  heroTitle: {
    fontWeight: '800',
    textAlign: 'center',
  },
  heroSubtitle: {
    marginTop: 2,
    fontSize: 12,
    textAlign: 'center',
    opacity: 0.9,
  },

  // ✅ AdMob
  adWrap: {
    marginTop: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Cards base (MD3)
  card: {
    marginTop: 12,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 8,
  },
  info: {
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 10,
  },
  infoStrong: { fontWeight: '800' },

  // Botões
  actionButton: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 4 },
    borderWidth: 1,
  },
  actionButtonText: {
    fontSize: 14,
    fontWeight: '800',
  },

  // Itens de livro
  bookTitle: { fontSize: 15, fontWeight: '800' },
  bookDetails: { fontSize: 13, marginTop: 2 },
  sectionLabel: {
    marginTop: 10,
    fontSize: 12,
    fontWeight: '800',
  },
  loanItem: {
    marginTop: 6,
    paddingLeft: 10,
    borderLeftWidth: 2,
  },

  // Gráficos
  chart: {
    marginTop: 6,
    borderRadius: 12,
  },

  // Chips (status)
  chipsRow: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  chip: {
    flexGrow: 1,
    flexBasis: '31%',
    minWidth: 110,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderLeftWidth: 4,
    borderLeftColor: '#000',
  },
  chipLabel: {
    fontSize: 11,
    fontWeight: '700',
  },
  chipValue: {
    fontSize: 13,
    fontWeight: '900',
    marginTop: 1,
  },

  // Gêneros (ranking)
  genreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
  },
  genreDot: {
    width: 10,
    height: 10,
    borderRadius: 999,
    marginTop: 2,
  },
  genreRowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  genreName: {
    fontSize: 13,
    fontWeight: '800',
    flex: 1,
  },
  genreCount: {
    fontSize: 12,
    fontWeight: '800',
  },
  genreBarBg: {
    height: 8,
    borderRadius: 999,
    overflow: 'hidden',
    marginTop: 6,
  },
  genreBarFill: {
    height: 8,
    borderRadius: 999,
  },

  // Botão pequeno
  smallBtn: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  smallBtnText: {
    fontSize: 12,
    fontWeight: '900',
  },

  // Loading
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  loadingText: {
    marginTop: 8,
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
});
