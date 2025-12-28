// SearchBooks.js
import React, { useState, useEffect, useCallback, useMemo, useContext } from 'react';
import {
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  View,
  Image,
  ActivityIndicator,
  FlatList,
  Keyboard,
  TouchableWithoutFeedback,
  RefreshControl,
  StatusBar,
  useWindowDimensions,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';
import { ThemeContext } from '../../../context/ThemeContext.js';

// ===== Constantes =====
const RADIUS = 12;
const ELEV = 2;
const PAGE_SIZE = 18;
const LANG_RESTRICT = ''; // 'pt' se quiser restringir

const toHttps = (u) => (u ? String(u).trim().replace('http://', 'https://') : null);

// ===== Chips de modo =====
const MODES = [
  { key: 'auto', label: 'Auto', icon: 'auto-awesome' },
  { key: 'title', label: 'Título', icon: 'menu-book' },
  { key: 'author', label: 'Autor', icon: 'person' },
  { key: 'isbn', label: 'ISBN', icon: 'tag' },
];

const SearchBooks = () => {
  const navigation = useNavigation();
  const { theme } = useContext(ThemeContext);
  const { width } = useWindowDimensions();

  // ✅ responsivo: 2 colunas em telas bem pequenas
  const numColumns = width < 360 ? 2 : 3;

  const onPrimary = '#111827';
  const styles = useMemo(() => mkStyles(theme, numColumns), [theme, numColumns]);

  const [query, setQuery] = useState('');
  const [mode, setMode] = useState('auto'); // auto | title | author | isbn

  const [books, setBooks] = useState([]); // slim list
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(false);
  const [openingId, setOpeningId] = useState(null);

  const [refreshing, setRefreshing] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState(null);

  // ✅ BACK seguro: volta para MainScreen SEMPRE
  // Ajuste "HomeTabs" / "HomeMainScreen" para os nomes reais do seu app, se forem diferentes.
  const goBackToMain = useCallback(() => {
    try {
      if (navigation.canGoBack?.()) {
        navigation.goBack();
        return;
      }

      // tenta no navigator pai (caso esteja dentro de stack/drawer/tab)
      const parent = navigation.getParent?.();
      if (parent?.canGoBack?.()) {
        parent.goBack();
        return;
      }

      // fallback garantido
      navigation.navigate('HomeTabs', { screen: 'MainScreen' });
    } catch {
      // fallback final
      navigation.navigate('HomeTabs', { screen: 'MainScreen' });
    }
  }, [navigation]);

  // reset ao sair
  useEffect(() => {
    const unsub = navigation.addListener('blur', () => {
      setQuery('');
      setMode('auto');
      setBooks([]);
      setPage(0);
      setHasMore(false);
      setError(null);
      setOpeningId(null);
    });
    return unsub;
  }, [navigation]);

  // debounce
  const [debounced, setDebounced] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setDebounced(query.trim()), 250);
    return () => clearTimeout(t);
  }, [query]);

  // ===== monta query para Google Books =====
  const buildQuery = useCallback(
    (raw) => {
      const text = (raw || '').trim();
      if (!text) return '';

      const normalized = text.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

      const onlyDigits = text.replace(/[^\dxX]/g, '');
      const looksIsbn = onlyDigits.length === 10 || onlyDigits.length === 13;

      if (mode === 'auto') {
        if (looksIsbn) return `isbn:${onlyDigits}`;
        return normalized;
      }

      if (mode === 'isbn') return `isbn:${onlyDigits || normalized}`;
      if (mode === 'author') return `inauthor:${normalized}`;
      return `intitle:${normalized}`;
    },
    [mode]
  );

  // ===== monta URL =====
  const buildBooksUrl = useCallback(({ q, startIndex }) => {
    const params = new URLSearchParams({
      q,
      maxResults: String(PAGE_SIZE),
      startIndex: String(startIndex),
      printType: 'books',
      projection: 'full',
      orderBy: 'relevance',
      maxAllowedMaturityRating: 'not-mature',
      fields:
        'totalItems,items(id,selfLink,volumeInfo/title,volumeInfo/subtitle,volumeInfo/authors,volumeInfo/publisher,volumeInfo/publishedDate,volumeInfo/description,volumeInfo/averageRating,volumeInfo/ratingsCount,volumeInfo/industryIdentifiers,volumeInfo/imageLinks,volumeInfo/printType,volumeInfo/pageCount,volumeInfo/categories,volumeInfo/language)',
    });

    if (LANG_RESTRICT) params.set('langRestrict', LANG_RESTRICT);

    return `https://www.googleapis.com/books/v1/volumes?${params.toString()}`;
  }, []);

  // ===== filtro anti “revistas/artigos” =====
  const filterOnlyRealBooks = useCallback((items) => {
    const list = Array.isArray(items) ? items : [];
    return list.filter((it) => {
      const vi = it?.volumeInfo || {};

      if (vi.printType && String(vi.printType).toUpperCase() !== 'BOOK') return false;

      const cats = Array.isArray(vi.categories) ? vi.categories : [];
      const looksPeriodical = cats.some((c) =>
        /(magazines?|periodicals?|journals?|revistas?|periódicos?|artigos?)/i.test(c || '')
      );
      if (looksPeriodical) return false;

      const ids = Array.isArray(vi.industryIdentifiers) ? vi.industryIdentifiers : [];
      const hasISSN = ids.some((id) => (id?.type || '').toUpperCase() === 'ISSN');
      if (hasISSN) return false;

      if (Number.isFinite(vi.pageCount) && vi.pageCount > 0 && vi.pageCount < 10) return false;

      return true;
    });
  }, []);

  // ===== isbn (mantém para uso interno) =====
  const extractIsbns = useCallback((industryIdentifiers = []) => {
    if (!Array.isArray(industryIdentifiers)) return [];
    const isbn = industryIdentifiers
      .map((id) => ({ type: (id?.type || '').toUpperCase(), value: id?.identifier || '' }))
      .filter((i) => i.value)
      .map((i) =>
        i.type === 'ISBN_13'
          ? `ISBN-13:${i.value}`
          : i.type === 'ISBN_10'
            ? `ISBN-10:${i.value}`
            : `${i.type}:${i.value}`
      );
    return Array.from(new Set(isbn));
  }, []);

  // ===== slim item + RAW =====
  const toSlimBook = useCallback(
    (raw) => {
      const vi = raw?.volumeInfo || {};
      const thumb = vi.imageLinks?.thumbnail || vi.imageLinks?.smallThumbnail || null;

      const ratingNum =
        vi.averageRating === null || vi.averageRating === undefined ? null : Number(vi.averageRating);

      const countNum =
        vi.ratingsCount === null || vi.ratingsCount === undefined ? 0 : Number(vi.ratingsCount);

      return {
        id: raw?.id,
        title: vi.title || 'Título não disponível',
        authors: Array.isArray(vi.authors) ? vi.authors : vi.authors ? [vi.authors] : [],
        isbn: extractIsbns(vi.industryIdentifiers),
        rating: Number.isFinite(ratingNum) ? ratingNum : null,
        ratingsCount: Number.isFinite(countNum) ? countNum : 0,
        thumb: toHttps(thumb),
        raw,
      };
    },
    [extractIsbns]
  );

  const fetchBooks = useCallback(
    async ({ reset = false } = {}) => {
      const q = buildQuery(debounced || query);
      if (!q) return;

      setLoading(true);
      setError(null);

      try {
        const startIndex = reset ? 0 : page * PAGE_SIZE;
        const url = buildBooksUrl({ q, startIndex });

        const res = await fetch(url);
        if (!res.ok) throw new Error(`Google Books error: ${res.status}`);

        const data = await res.json();
        const rawItems = Array.isArray(data.items) ? data.items : [];

        const filtered = filterOnlyRealBooks(rawItems);
        const slim = filtered.map(toSlimBook);

        const totalItems = Number(data.totalItems || 0);
        const moreByTotal = startIndex + rawItems.length < totalItems;
        const moreByPageSize = rawItems.length === PAGE_SIZE;
        setHasMore(moreByTotal || moreByPageSize);

        if (reset) {
          setBooks(slim);
          setPage(1);
        } else {
          setBooks((prev) => [...prev, ...slim]);
          setPage((p) => p + 1);
        }
      } catch (e) {
        console.error('[SearchBooks] Erro ao buscar:', e);
        setError('Não foi possível buscar os livros.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [debounced, query, page, buildQuery, buildBooksUrl, filterOnlyRealBooks, toSlimBook]
  );

  useEffect(() => {
    if (!debounced) {
      setBooks([]);
      setHasMore(false);
      setPage(0);
      setError(null);
      return;
    }
    fetchBooks({ reset: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced, mode]);

  const onSubmit = () => {
    if (!query.trim()) return;
    fetchBooks({ reset: true });
  };

  const onRefresh = () => {
    if (!debounced) return;
    setRefreshing(true);
    fetchBooks({ reset: true });
  };

  // ✅ navegação “segura”
  const navigateToAddBooks = useCallback(
    (params) => {
      const currentNames = navigation.getState?.()?.routeNames || [];
      if (currentNames.includes('AddBooks')) return navigation.navigate('AddBooks', params);

      const parent = navigation.getParent?.();
      const parentNames = parent?.getState?.()?.routeNames || [];
      if (parent && parentNames.includes('AddBooks')) return parent.navigate('AddBooks', params);

      console.warn('[SearchBooks] Rota AddBooks não encontrada no navigator atual/parent.', {
        currentNames,
        parentNames,
      });
      navigation.navigate('AddBooks', params);
    },
    [navigation]
  );

  // ✅ ao clicar, busca detalhes completos do volume e envia para AddBooks
  const openBook = useCallback(
    async (item) => {
      try {
        Keyboard.dismiss();
        setOpeningId(item?.id || null);

        const volumeId = item?.id;
        if (!volumeId) {
          return navigateToAddBooks({ book: item?.raw || item, volumeId: null });
        }

        const detailsUrl =
          `https://www.googleapis.com/books/v1/volumes/${encodeURIComponent(volumeId)}` +
          `?projection=full&fields=id,selfLink,volumeInfo(title,subtitle,authors,publisher,publishedDate,description,averageRating,ratingsCount,industryIdentifiers,imageLinks,pageCount,categories,language)`;

        const res = await fetch(detailsUrl);
        const full = res.ok ? await res.json() : null;

        const bookToSend = full?.volumeInfo ? full : item?.raw || null;

        requestAnimationFrame(() => {
          navigateToAddBooks({ book: bookToSend, volumeId });
        });
      } catch (e) {
        console.error('[SearchBooks] Falha ao abrir livro:', e);
        requestAnimationFrame(() => {
          navigateToAddBooks({ book: item?.raw || null, volumeId: item?.id || null });
        });
      } finally {
        setOpeningId(null);
      }
    },
    [navigateToAddBooks]
  );

  const placeholder = useMemo(() => {
    if (mode === 'isbn') return 'Digite o ISBN (10 ou 13 dígitos)';
    if (mode === 'author') return 'Digite o nome do autor';
    if (mode === 'title') return 'Digite o título do livro';
    return 'ISBN, autor ou título (auto)';
  }, [mode]);

  const ModeChips = () => (
    <View style={styles.chipsRow}>
      {MODES.map((m) => {
        const active = m.key === mode;
        return (
          <TouchableOpacity
            key={m.key}
            style={[styles.chip, active && styles.chipActive]}
            onPress={() => setMode(m.key)}
            activeOpacity={0.9}
          >
            <Icon name={m.icon} size={16} color={active ? onPrimary : theme.textSecondary} />
            <Text style={[styles.chipTxt, active && styles.chipTxtActive]}>{m.label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );

  const BookCard = React.memo(({ item }) => {
    const hasRating = Number.isFinite(item.rating);
    return (
      <TouchableOpacity style={styles.card} activeOpacity={0.9} onPress={() => openBook(item)}>
        <View style={styles.coverWrap}>
          <Image
            source={item.thumb ? { uri: item.thumb } : require('../../../assets/noImageAvailable.jpg')}
            style={styles.cover}
            resizeMode="cover"
          />

          {openingId === item.id && (
            <View style={styles.coverOverlay}>
              <ActivityIndicator color={theme.secondary} />
            </View>
          )}
        </View>

        <Text style={styles.title} numberOfLines={2}>
          {item.title}
        </Text>

        <Text style={styles.author} numberOfLines={1}>
          {item.authors?.length ? item.authors.join(', ') : 'Autor não disponível'}
        </Text>

        <View style={styles.ratingRow}>
          <Icon name="star" size={14} color={hasRating ? theme.primary : theme.label} />
          <Text style={styles.ratingText} numberOfLines={1}>
            {hasRating
              ? `${Number(item.rating).toFixed(1)}${item.ratingsCount ? ` (${item.ratingsCount})` : ''}`
              : 'Sem avaliações'}
          </Text>
        </View>
      </TouchableOpacity>
    );
  });

  return (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
      <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
        {/* ✅ evita “cortar” em alguns aparelhos */}
        <StatusBar translucent={false} backgroundColor={theme.primary} barStyle="dark-content" />

        {/* Header */}
        <View style={styles.hero}>
          <View style={styles.heroRow}>
            <TouchableOpacity
              onPress={goBackToMain} // ✅ aqui está a correção
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Icon name="arrow-back" size={26} color={onPrimary} />
            </TouchableOpacity>

            <Text style={styles.heroTitle} numberOfLines={1}>
              Buscar Livros
            </Text>

            <View style={{ width: 26 }} />
          </View>

          <ModeChips />

          <View style={styles.searchWrap}>
            <Icon name="search" size={18} color={theme.textSecondary} />
            <TextInput
              style={styles.searchInput}
              placeholder={placeholder}
              placeholderTextColor={theme.label}
              value={query}
              onChangeText={setQuery}
              onSubmitEditing={onSubmit}
              returnKeyType="search"
              autoCorrect={false}
              autoCapitalize="none"
            />
            {!!query && (
              <TouchableOpacity
                onPress={() => setQuery('')}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Icon name="close" size={18} color={theme.textSecondary} />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Lista */}
        <FlatList
          data={books}
          keyExtractor={(item) => String(item.id)}
          numColumns={numColumns}
          renderItem={({ item }) => <BookCard item={item} />}
          columnWrapperStyle={styles.row}
          contentContainerStyle={styles.listContent}
          ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            !loading && (
              <View style={styles.emptyWrap}>
                <Text style={styles.emptyText}>{error ? error : 'Digite algo para buscar.'}</Text>
                <Text style={styles.emptySubtext}>
                  Exemplos: "1984", "Machado de Assis", "9788595086333"
                </Text>
              </View>
            )
          }
          ListFooterComponent={
            <View style={{ paddingVertical: 12, alignItems: 'center' }}>
              {loading && <ActivityIndicator color={theme.secondary} />}
              {!loading && hasMore && (
                <TouchableOpacity
                  onPress={() => fetchBooks()}
                  style={[styles.moreBtn, styles.secondaryButton]}
                  activeOpacity={0.9}
                >
                  <Text style={styles.moreBtnText}>Carregar mais</Text>
                </TouchableOpacity>
              )}
            </View>
          }
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (!loading && hasMore) fetchBooks();
          }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={theme.primary}
              colors={[theme.primary]}
            />
          }
          initialNumToRender={12}
          windowSize={7}
          maxToRenderPerBatch={12}
          updateCellsBatchingPeriod={40}
          removeClippedSubviews={Platform.OS === 'android'}
        />
      </SafeAreaView>
    </TouchableWithoutFeedback>
  );
};

function mkStyles(t, numColumns) {
  const onPrimary = '#111827';

  return StyleSheet.create({
    root: { flex: 1, backgroundColor: t.bg },

    hero: {
      backgroundColor: t.primary,
      paddingHorizontal: 16,
      paddingTop: 12,
      paddingBottom: 12,
      borderBottomWidth: 1,
      borderBottomColor: '#F6E68B',
    },
    heroRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    heroTitle: { fontSize: 18, fontWeight: '800', color: onPrimary },

    chipsRow: {
      flexDirection: 'row',
      gap: 8,
      marginTop: 10,
      flexWrap: 'wrap',
    },
    chip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 10,
      paddingVertical: 8,
      borderRadius: 999,
      backgroundColor: 'rgba(0,0,0,0.06)',
      borderWidth: 1,
      borderColor: 'rgba(0,0,0,0.08)',
    },
    chipActive: {
      backgroundColor: '#FDE68A',
      borderColor: '#FACC15',
    },
    chipTxt: { color: t.textSecondary, fontWeight: '800', fontSize: 12 },
    chipTxtActive: { color: onPrimary },

    searchWrap: {
      marginTop: 10,
      paddingHorizontal: 12,
      paddingVertical: 10,
      backgroundColor: t.card,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: t.border,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      elevation: ELEV,
      shadowColor: '#000',
      shadowOpacity: 0.05,
      shadowRadius: 4,
      shadowOffset: { width: 0, height: 2 },
    },
    searchInput: { flex: 1, color: t.text, paddingVertical: 0, fontSize: 14 },

    row: { justifyContent: 'space-between', paddingHorizontal: 12 },

    listContent: { paddingBottom: 24, paddingTop: 8, paddingHorizontal: 12 },

    card: {
      flex: 1,
      marginHorizontal: 4,
      backgroundColor: t.card,
      borderRadius: RADIUS,
      borderWidth: 1,
      borderColor: t.border,
      padding: 8,
      alignItems: 'center',
      elevation: ELEV,
      shadowColor: '#000',
      shadowOpacity: 0.05,
      shadowRadius: 6,
      shadowOffset: { width: 0, height: 2 },
      minHeight: 210,
    },

    // ✅ capa responsiva
    coverWrap: {
      width: '100%',
      aspectRatio: 2 / 3,
      borderRadius: 8,
      overflow: 'hidden',
      marginBottom: 8,
      backgroundColor: '#F1F5F9',
    },
    cover: { width: '100%', height: '100%' },
    coverOverlay: {
      position: 'absolute',
      left: 0,
      top: 0,
      right: 0,
      bottom: 0,
      backgroundColor: 'rgba(255,255,255,0.65)',
      alignItems: 'center',
      justifyContent: 'center',
    },

    title: { fontSize: 13, fontWeight: '700', color: t.text, textAlign: 'center' },
    author: { fontSize: 11, color: t.textSecondary, textAlign: 'center', marginTop: 2 },

    ratingRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 4,
      marginTop: 4,
    },
    ratingText: { fontSize: 10, color: t.textSecondary, fontWeight: '700' },

    emptyWrap: { alignItems: 'center', marginTop: 32, paddingHorizontal: 24 },
    emptyText: { color: t.text, textAlign: 'center', fontSize: 15, fontWeight: '700' },
    emptySubtext: { color: t.textSecondary, textAlign: 'center', fontSize: 12, marginTop: 8 },

    moreBtn: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 10 },
    secondaryButton: { backgroundColor: t.secondary, borderWidth: 1, borderColor: '#3B79E6' },
    moreBtnText: { color: '#fff', fontWeight: '800', fontSize: 13 },
  });
}

export default SearchBooks;
