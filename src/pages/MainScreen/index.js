// src/pages/MainScreen/index.js
import React, {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  memo,
} from 'react';
import {
  Text,
  StyleSheet,
  FlatList,
  View,
  Image,
  Modal,
  TouchableOpacity,
  RefreshControl,
  Pressable,
  TextInput,
  InteractionManager,
  StatusBar,
  ActivityIndicator,
  ScrollView,
  Linking,
  useWindowDimensions,
} from 'react-native';
import {
  useNavigation,
  useFocusEffect,
  useIsFocused,
  useRoute,
} from '@react-navigation/native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import Ionicons from 'react-native-vector-icons/Ionicons';

import { AuthContext } from '../../../context/AuthContext.js';
import ModalBook from '../../components/Modal/index.js';
import { API_BASE_URL } from '../../config/api.js';

import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ThemeContext } from '../../../context/ThemeContext.js';

// ✅ AdMob
import { BannerAd, BannerAdSize, TestIds } from 'react-native-google-mobile-ads';

// ---------- Subcomponentes ----------
const Rating = memo(({ rating, color, emptyColor }) => {
  const r = Number(rating);
  const safe = Number.isFinite(r) ? Math.max(0, Math.min(r, 5)) : 0;

  const full = Math.floor(safe);
  const hasHalf = safe - full >= 0.5;
  const empty = 5 - full - (hasHalf ? 1 : 0);

  const cEmpty = emptyColor || 'rgba(0,0,0,0.35)';

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2, marginTop: 6 }}>
      {Array.from({ length: full }).map((_, i) => (
        <Ionicons key={`f-${i}`} name="star" size={14} color={color} />
      ))}

      {hasHalf && <Ionicons name="star-half" size={14} color={color} />}

      {Array.from({ length: empty }).map((_, i) => (
        <Ionicons key={`e-${i}`} name="star-outline" size={14} color={cEmpty} />
      ))}
    </View>
  );
});

const fetchWithTimeout = async (url, options = {}, timeoutMs = 12000) => {
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(t);
  }
};

const Progress = memo(({ currentPage, pageCount, barColor, trackColor, textColor }) => {
  const cur = Number(currentPage);
  const total = Number(pageCount);
  if (!Number.isFinite(total) || total <= 0 || !Number.isFinite(cur) || cur < 0) return null;

  const pct = Math.min(cur / total, 1);
  const widthPct = Math.max(pct * 100, 2);

  return (
    <View
      style={{
        marginTop: 10,
        height: 8,
        borderRadius: 999,
        overflow: 'hidden',
        position: 'relative',
        width: '100%',
        backgroundColor: trackColor,
      }}
      accessibilityLabel={`Progresso de leitura ${Math.round(pct * 100)}%`}
    >
      <View
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          bottom: 0,
          width: `${widthPct}%`,
          backgroundColor: barColor,
        }}
      />
      <Text
        style={{
          position: 'absolute',
          right: 8,
          top: -18,
          fontSize: 11,
          color: textColor,
        }}
      >
        {Math.round(pct * 100)}%
      </Text>
    </View>
  );
});

const BookCard = memo(
  ({ item, onPress, styles, textColorMuted, starColor, emptyStarColor, barColor, trackColor }) => {
    const src =
      item.coverUrl && String(item.coverUrl).trim() !== ''
        ? { uri: item.coverUrl }
        : require('../../../assets/noImageAvailable.jpg');

    const isPdf = isPdfBook(item);

    return (
      <Pressable style={styles.card} onPress={() => onPress(item)}>
        {/* ✅ Capa com watermark */}
        <View style={styles.coverWrap}>
          <Image source={src} style={styles.cover} />

          {isPdf && (
            <>
              <Text style={styles.pdfWatermarkText} pointerEvents="none">
                PDF
              </Text>

              <View style={styles.pdfBadge} pointerEvents="none">
                <Ionicons name="document-text" size={12} color="#fff" />
                <Text style={styles.pdfBadgeText}>PDF</Text>
              </View>
            </>
          )}
        </View>

        <Text style={styles.cardTitle} numberOfLines={2}>
          {item.title}
        </Text>
        <Text style={[styles.cardAuthor, { color: textColorMuted }]} numberOfLines={1}>
          {item.author}
        </Text>

        <Rating rating={item.rating} color={starColor} emptyColor={emptyStarColor} />

        {item.status === 'lendo' && (
          <Progress
            currentPage={item.currentPage}
            pageCount={item.page_count}
            barColor={barColor}
            trackColor={trackColor}
            textColor={textColorMuted}
          />
        )}
      </Pressable>
    );
  }
);

const BookRow = memo(
  ({ item, onPress, styles, textColorMuted, starColor, emptyStarColor, barColor, trackColor, chevronColor }) => {
    const src =
      item.coverUrl && String(item.coverUrl).trim() !== ''
        ? { uri: item.coverUrl }
        : require('../../../assets/noImageAvailable.jpg');

    const isPdf = isPdfBook(item);

    return (
      <Pressable style={styles.row} onPress={() => onPress(item)}>
        <View style={styles.rowCoverWrap}>
          <Image source={src} style={styles.rowCover} />
          {isPdf && (
            <>
              <Text style={styles.pdfWatermarkTextRow} pointerEvents="none">
                PDF
              </Text>
              <View style={styles.pdfBadgeRow} pointerEvents="none">
                <Ionicons name="document-text" size={11} color="#fff" />
                <Text style={styles.pdfBadgeText}>PDF</Text>
              </View>
            </>
          )}
        </View>

        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.rowTitle} numberOfLines={2}>
            {item.title}
          </Text>
          <Text style={[styles.rowAuthor, { color: textColorMuted }]} numberOfLines={1}>
            {item.author}
          </Text>

          <Rating rating={item.rating} color={starColor} emptyColor={emptyStarColor} />

          {item.status === 'lendo' && (
            <Progress
              currentPage={item.currentPage}
              pageCount={item.page_count}
              barColor={barColor}
              trackColor={trackColor}
              textColor={textColorMuted}
            />
          )}
        </View>
        <Ionicons name="chevron-forward" size={18} color={chevronColor} />
      </Pressable>
    );
  }
);

// ---------- Helpers ----------
const normalizeTxt = (s = '') =>
  s
    .toString()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

const toArray = (v) =>
  Array.isArray(v)
    ? v
    : Array.isArray(v?.books)
      ? v.books
      : Array.isArray(v?.data)
        ? v.data
        : [];

const toHttps = (u) => (u ? String(u).trim().replace('http://', 'https://') : '');

const clamp = (n, min, max) => Math.max(min, Math.min(n, max));

const isPdfBook = (b) => {
  if (!b) return false;

  const fmt = String(b.book_format || b.bookFormat || b.format || '').toLowerCase();
  const pdfUrl = b.pdf_url || b.pdfUrl || b.pdfURL;
  const pdfName = String(b.pdf_name || b.pdfName || '').toLowerCase();
  const fileType = String(b.file_type || b.fileType || '').toLowerCase();

  return fmt === 'pdf' || !!pdfUrl || pdfName.endsWith('.pdf') || fileType.includes('pdf');
};



// ✅ Seção de anúncio (vira um item do FlatList principal)
const AdShelf = memo(({ styles }) => (
  <View style={styles.section}>
    {/* <Text style={styles.sectionTitle}>Patrocinado</Text> */}

    <View style={styles.adShelfCard}>
      <BannerAd
        unitId={__DEV__ ? TestIds.BANNER : 'ca-app-pub-2953229202202425/6587143312'}
        size={BannerAdSize.LARGE_BANNER}
        requestOptions={{ requestNonPersonalizedAdsOnly: true }}
        onAdLoaded={() => console.log('[AdMob] MainScreen shelf loaded')}
        onAdFailedToLoad={(e) => console.log('[AdMob] MainScreen shelf failed:', e)}
      />
    </View>
  </View>
));

// ✅ Rodapé fixo (opcional)
const AdFooter = memo(({ styles }) => (
  <View style={styles.adFooter}>
    <BannerAd
      unitId={__DEV__ ? TestIds.BANNER : 'ca-app-pub-2953229202202425/6587143312'}
      size={BannerAdSize.BANNER}
      requestOptions={{ requestNonPersonalizedAdsOnly: true }}
      onAdLoaded={() => console.log('[AdMob] MainScreen footer loaded')}
      onAdFailedToLoad={(e) => console.log('[AdMob] MainScreen footer failed:', e)}
    />
  </View>
));

// ---------- Tela ----------
export default function MainScreen() {
  const navigation = useNavigation();
  const route = useRoute();

  const { nome_completo, primeiro_nome, foto_perfil, userMongoId, timeStamp } = useContext(AuthContext);

  const { theme } = useContext(ThemeContext);

  const insets = useSafeAreaInsets();
  const onPrimary = '#111827';

  const { height: screenH } = useWindowDimensions();
  const recoCardHeight = useMemo(() => {
    const h = Math.min(screenH * 0.82, screenH - 80);
    return Math.max(360, h);
  }, [screenH]);

  const styles = useMemo(
    () => mkStyles(theme, onPrimary, recoCardHeight),
    [theme, onPrimary, recoCardHeight]
  );
  const textMuted = theme.textSecondary;
  const lastStampRef = useRef(null);
  const [sections, setSections] = useState([]);
  const [allSections, setAllSections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [isGridView, setIsGridView] = useState(true);

  const [bookModalVisible, setBookModalVisible] = useState(false);
  const [notificationModalVisible, setNotificationModalVisible] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [selectedBook, setSelectedBook] = useState(null);

  const [recoModalVisible, setRecoModalVisible] = useState(false);
  const [selectedReco, setSelectedReco] = useState(null);

  // Filtros (chips)
  const [showAllBooks, setShowAllBooks] = useState(true);
  const [showPrivateBooks, setShowPrivateBooks] = useState(false);
  const [showLoanedBooks, setShowLoanedBooks] = useState(false);
  const [showReadBooks, setShowReadBooks] = useState(false);
  const [showUnreadBooks, setShowUnreadBooks] = useState(false);

  const [hasPrivateBooks, setHasPrivateBooks] = useState(false);
  const [hasLoanedBooks, setHasLoanedBooks] = useState(false);
  const [hasReadBooks, setHasReadBooks] = useState(false);
  const [hasUnreadBooks, setHasUnreadBooks] = useState(false);

  // Busca
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');

  // ✅ Recommendations shelf
  const [showRecoShelf, setShowRecoShelf] = useState(true);
  const [recoItems, setRecoItems] = useState([]);
  const [recommendationsLoading, setRecommendationsLoading] = useState(false);
  const [recommendationsError, setRecommendationsError] = useState('');

  // ✅ anúncios
  const [showAdShelf, setShowAdShelf] = useState(true);     // anúncio como seção (rolável)
  const [showAdFooter, setShowAdFooter] = useState(false);  // rodapé fixo (opcional)

  const isFocused = useIsFocused(); // (mantive, mesmo que você não use diretamente)
  const mounted = useRef(true);

  // ✅ CACHE/TTL (reduz chamadas ao entrar/voltar para a tela)
  const BOOKS_TTL_MS = 60 * 1000;           // 1 minuto
  const RECO_TTL_MS = 6 * 60 * 60 * 1000;   // 6 horas

  const lastBooksFetchRef = useRef(0);
  const lastRecoFetchRef = useRef(0);

  const booksCacheRef = useRef(null); // guarda lista "bruta" (antes de categorizar)

  // invalida caches ao trocar usuário
  useEffect(() => {
    booksCacheRef.current = null;
    lastBooksFetchRef.current = 0;
    lastRecoFetchRef.current = 0;
    lastStampRef.current = null; // ✅
  }, [userMongoId]);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(searchQuery.trim()), 300);
    return () => clearTimeout(t);
  }, [searchQuery]);

  const statusKey = useCallback((s) => normalizeTxt(String(s || '')).replace(/\s+/g, ''), []);
  const isReadStatus = useCallback(
    (status) => {
      const k = statusKey(status);
      return k === 'lido' || k === 'read' || k === 'finished' || k === 'concluido';
    },
    [statusKey]
  );
  const isUnreadStatus = useCallback(
    (status) => {
      const k = statusKey(status);
      return k === 'naolido' || k === 'naolida' || k === 'unread' || k === 'toread';
    },
    [statusKey]
  );

  // ---------- Dados ----------
  const categorizeBooksByShelf = useCallback(
    (data) => {
      const list = toArray(data);
      if (list.length === 0) return [];

      const getShelf = (book) => {
        const shelf = book?.prateleira ?? '';
        const s = String(shelf).trim();
        return s.length ? s : 'Sem prateleira';
      };

      const mapBook = (book) => ({
        id: book._id,
        title: book.title,
        author: book.author,
        coverUrl: book.image_url,
        description: book.description,
        visibility: book.visibility,
        status: book.status,
        rating: book.rating,
        currentPage: book.currentPage,
        page_count: book.page_count,
        loans: book.loans,
        prateleira: getShelf(book),

        // ✅ PDF info
        book_format: book.book_format || book.bookFormat || book.format,
        pdf_url: book.pdf_url || book.pdfUrl,
        pdf_name: book.pdf_name || book.pdfName,
        file_type: book.file_type || book.fileType,
      });

      const readingBooks = list.filter((b) => statusKey(b.status) === 'lendo');
      const readingSection = { title: 'Lendo', books: readingBooks.map(mapBook) };

      const shelves = {};
      list.forEach((book) => {
        if (statusKey(book.status) === 'lendo') return;

        const shelf = getShelf(book);
        if (!shelves[shelf]) shelves[shelf] = { title: shelf, books: [] };
        shelves[shelf].books.push(mapBook(book));
      });

      const sorted = Object.values(shelves).sort((a, b) => a.title.localeCompare(b.title));
      return readingSection.books.length ? [readingSection, ...sorted] : sorted;
    },
    [statusKey]
  );



  const applyFilters = useCallback(
    (data, query = '') => {
      const q = normalizeTxt(query);
      const safeSections = Array.isArray(data) ? data : [];

      return safeSections
        .map((section) => {
          const books = Array.isArray(section?.books) ? section.books : [];

          const baseFiltered = books.filter((book) => {
            if (showAllBooks) return true;

            if (showPrivateBooks && book.visibility === 'private') return true;

            if (showLoanedBooks && Array.isArray(book.loans) && book.loans.length) {
              const lastLoan = book.loans[book.loans.length - 1];
              return lastLoan?.status === 'Pendente';
            }

            if (showReadBooks) return isReadStatus(book.status);
            if (showUnreadBooks) return isUnreadStatus(book.status);

            return false;
          });

          if (!q) return { ...section, books: baseFiltered };

          const sectionMatches = normalizeTxt(section?.title || '').includes(q);

          const searched = sectionMatches
            ? baseFiltered
            : baseFiltered.filter((b) => {
              const t = normalizeTxt(b.title || '');
              const a = normalizeTxt(b.author || '');
              const p = normalizeTxt(b.prateleira || '');
              return t.includes(q) || a.includes(q) || p.includes(q);
            });

          return { ...section, books: searched };
        })
        .filter((s) => Array.isArray(s.books) && s.books.length > 0)
        .sort((a, b) => {
          if (a.title === 'Lendo') return -1;
          if (b.title === 'Lendo') return 1;
          return (a.title || '').localeCompare(b.title || '');
        });
    },
    [showAllBooks, showPrivateBooks, showLoanedBooks, showReadBooks, showUnreadBooks, isReadStatus, isUnreadStatus]
  );

  // ✅ fetchBooks com TTL + cache + force
  const fetchBooks = useCallback(
    async ({ force = false } = {}) => {
      try {
        if (!userMongoId) {
          setAllSections([]);
          setSections([]);
          setHasPrivateBooks(false);
          setHasLoanedBooks(false);
          setHasReadBooks(false);
          setHasUnreadBooks(false);
          setLoading(false);
          setRefreshing(false);
          return;
        }

        const now = Date.now();
        const canUseCache =
          !force &&
          booksCacheRef.current &&
          now - lastBooksFetchRef.current < BOOKS_TTL_MS;

        // ✅ usa cache (sem rede) se estiver dentro do TTL
        if (canUseCache) {
          const list = booksCacheRef.current;

          InteractionManager.runAfterInteractions(() => {
            if (!mounted.current) return;

            const formatted = categorizeBooksByShelf(list);
            setAllSections(formatted);
            setSections(applyFilters(formatted, debouncedQuery));

            setHasPrivateBooks(list.some((b) => b?.visibility === 'private'));
            setHasLoanedBooks(
              list.some(
                (b) => Array.isArray(b?.loans) && b.loans.some((l) => l?.status === 'Pendente')
              )
            );

            setHasReadBooks(list.some((b) => statusKey(b?.status) !== 'lendo' && isReadStatus(b?.status)));
            setHasUnreadBooks(list.some((b) => statusKey(b?.status) !== 'lendo' && isUnreadStatus(b?.status)));
          });

          setLoading(false);
          setRefreshing(false);
          return;
        }

        if (!refreshing) setLoading(true);
        setError(null);

        const res = await fetch(`${API_BASE_URL}/books/${userMongoId}/with-loans`);

        let raw = null;
        try {
          raw = await res.json();
        } catch {
          raw = null;
        }

        const list = toArray(raw);

        // ✅ grava cache + timestamp
        booksCacheRef.current = list;
        lastBooksFetchRef.current = now;

        InteractionManager.runAfterInteractions(() => {
          if (!mounted.current) return;

          const formatted = categorizeBooksByShelf(list);
          setAllSections(formatted);
          setSections(applyFilters(formatted, debouncedQuery));

          setHasPrivateBooks(list.some((b) => b?.visibility === 'private'));
          setHasLoanedBooks(
            list.some(
              (b) => Array.isArray(b?.loans) && b.loans.some((l) => l?.status === 'Pendente')
            )
          );

          setHasReadBooks(list.some((b) => statusKey(b?.status) !== 'lendo' && isReadStatus(b?.status)));
          setHasUnreadBooks(list.some((b) => statusKey(b?.status) !== 'lendo' && isUnreadStatus(b?.status)));
        });
      } catch (e) {
        if (!mounted.current) return;
        setError('Falha ao carregar os livros. Tente novamente.');
        setAllSections([]);
        setSections([]);
        setHasPrivateBooks(false);
        setHasLoanedBooks(false);
        setHasReadBooks(false);
        setHasUnreadBooks(false);
      } finally {
        if (!mounted.current) return;
        setLoading(false);
        setRefreshing(false);
      }
    },
    [userMongoId, applyFilters, categorizeBooksByShelf, refreshing, debouncedQuery, statusKey, isReadStatus, isUnreadStatus]
  );

  // ✅ Recommendations
  const normalizeRecoItems = useCallback((payload) => {
    const raw =
      payload?.recommendations ??
      payload?.items ??
      payload?.data ??
      payload;

    const items = Array.isArray(raw) ? raw : [];

    const pickAuthors = (it) => {
      const a = it?.authors ?? it?.author ?? it?.volumeInfo?.authors ?? it?.volumeInfo?.author;
      if (Array.isArray(a)) return a.filter(Boolean).join(', ');
      if (typeof a === 'string') return a;
      return '';
    };

    const pickRating = (it) => {
      const direct = it?.rating ?? it?.averageRating ?? it?.volumeInfo?.averageRating;
      const n = Number(direct);
      if (Number.isFinite(n)) return clamp(n, 0, 5);

      const s = Number(it?.score);
      if (Number.isFinite(s)) return clamp(s * 5, 0, 5);

      return 0;
    };

    const pickPriceText = (it) => {
      const p = it?.price || it?.saleInfo || null;

      const retail = p?.retailPrice?.display || p?.retailPrice?.amount;
      const list = p?.listPrice?.display || p?.listPrice?.amount;
      const best = retail || list;

      if (typeof best === 'string' && best.trim()) return best.trim();

      if (typeof best === 'number' && Number.isFinite(best)) {
        const cc = p?.retailPrice?.currencyCode || p?.listPrice?.currencyCode || 'BRL';
        try {
          return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: cc }).format(best);
        } catch {
          return `${cc} ${best.toFixed(2)}`;
        }
      }

      if (p?.saleability === 'FOR_SALE') return 'À venda';
      if (p?.saleability === 'FREE') return 'Grátis';

      return '';
    };

    const pickBuyLink = (it) => it?.price?.buyLink || it?.buyLink || '';
    const pickSaleability = (it) => it?.price?.saleability || it?.saleability || '';

    return items
      .filter(Boolean)
      .slice(0, 12)
      .map((it, idx) => ({
        id: it?.googleId || it?._id || it?.id || `${idx}-${it?.title || 'reco'}`,
        googleId: it?.googleId || it?.id || '',
        title: it?.title || it?.volumeInfo?.title || 'Título',
        author: pickAuthors(it) || 'Autor desconhecido',
        coverUrl: toHttps(it?.thumbnail || it?.image_url || it?.volumeInfo?.imageLinks?.thumbnail || ''),
        description: it?.description || it?.volumeInfo?.description || '',
        rating: pickRating(it),

        priceText: pickPriceText(it),
        buyLink: pickBuyLink(it),
        saleability: pickSaleability(it),

        publishedDate: it?.publishedDate || it?.published_date || it?.volumeInfo?.publishedDate || '',
        isbn: it?.isbn || '',
        categories: Array.isArray(it?.categories)
          ? it.categories
          : Array.isArray(it?.volumeInfo?.categories)
            ? it.volumeInfo.categories
            : [],
        reason: it?.reason || '',
        score: Number(it?.score),

        status: 'reco',
        visibility: 'public',
        currentPage: 0,
        page_count: it?.page_count || it?.volumeInfo?.pageCount || 0,
        loans: [],
        prateleira: 'Indicações',
      }));
  }, []);

  // ✅ refreshRecommendations com TTL + force
  const refreshRecommendations = useCallback(
    async ({ force = false } = {}) => {
      if (!userMongoId) {
        setRecoItems([]);
        setRecommendationsError('');
        setRecommendationsLoading(false);
        return;
      }

      const now = Date.now();

      // ✅ Cache baseado apenas no timestamp (cacheia inclusive resultado vazio)
      const canUseRecoCache =
        !force &&
        lastRecoFetchRef.current > 0 &&
        now - lastRecoFetchRef.current < RECO_TTL_MS;

      if (canUseRecoCache) return;

      setRecommendationsLoading(true);
      setRecommendationsError('');

      const url = `${API_BASE_URL}/recommendations/user/${encodeURIComponent(userMongoId)}?limit=40`;

      try {
        console.log('[Reco] GET:', url);

        // ✅ timeout pra não ficar infinito
        const res = await fetchWithTimeout(url, {}, 12000);

        console.log('[Reco] status:', res.status);

        if (!res.ok) throw new Error(`Falha ao carregar indicações (${res.status})`);

        const data = await res.json();
        const normalized = normalizeRecoItems(data);

        setRecoItems(normalized);

        // ✅ atualiza timestamp mesmo se vier vazio
        lastRecoFetchRef.current = now;
      } catch (e) {
        console.warn('[Reco] erro/timeout:', e?.message || e);

        // ✅ não trava a UI: considera "sem indicações"
        setRecoItems([]);
        setRecommendationsError('');

        // ✅ evita refetch infinito em loop (cacheia o "vazio" por TTL)
        lastRecoFetchRef.current = now;
      } finally {
        setRecommendationsLoading(false);
      }
    },
    [userMongoId, normalizeRecoItems]
  );

  // ✅ Foco: só busca se precisar (TTL) / e permite "force refresh" via param
  useFocusEffect(
    useCallback(() => {
      mounted.current = true;

      const force = route.params?.refresh === true;

      if (force) {
        try {
          navigation.setParams({ refresh: false });
        } catch { }
      }

      fetchBooks({ force });

      if (showRecoShelf) {
        refreshRecommendations({ force });
      }

      return () => {
        mounted.current = false;
      };
    }, [fetchBooks, refreshRecommendations, showRecoShelf, route.params?.refresh, navigation])
  );

  useEffect(() => {
    if (!allSections.length) return;
    const task = InteractionManager.runAfterInteractions(() => {
      if (!mounted.current) return;
      setSections(applyFilters(allSections, debouncedQuery));
    });
    return () => task.cancel();
  }, [allSections, applyFilters, debouncedQuery]);

  useEffect(() => {
    if (!timeStamp) return;

    // primeira vez: só registra
    if (lastStampRef.current == null) {
      lastStampRef.current = timeStamp;
      return;
    }

    // mudou: invalida cache e busca de novo
    if (lastStampRef.current !== timeStamp) {
      lastStampRef.current = timeStamp;

      // ✅ invalida cache
      booksCacheRef.current = null;
      lastBooksFetchRef.current = 0;
      lastRecoFetchRef.current = 0;

      // ✅ força rede
      setRefreshing(true);
      fetchBooks({ force: true });
      refreshRecommendations({ force: true });
    }
  }, [timeStamp, fetchBooks, refreshRecommendations]);


  // ---------- Handlers ----------
  const onToggleView = useCallback(() => setIsGridView((v) => !v), []);

  // ✅ Pull-to-refresh agora força rede
  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchBooks({ force: true });
    refreshRecommendations({ force: true });
  }, [fetchBooks, refreshRecommendations]);

  const onBookPress = useCallback(
    async (book) => {
      if (!book?.id) return;
      if (book.coverUrl) {
        try {
          await Image.prefetch(book.coverUrl);
        } catch { }
      }
      navigation.navigate('BooksView', { bookId: book.id });
    },
    [navigation]
  );

  const onRecommendationPress = useCallback(async (book) => {
    if (!book) return;

    if (book.coverUrl) {
      try {
        await Image.prefetch(book.coverUrl);
      } catch { }
    }

    setSelectedReco(book);
    setRecoModalVisible(true);
  }, []);

  const closeRecoModal = useCallback(() => {
    setRecoModalVisible(false);
    setSelectedReco(null);
  }, []);

  const goSearchFromReco = useCallback(() => {
    const q = `${selectedReco?.title || ''} ${selectedReco?.author || ''}`.trim();
    closeRecoModal();
    if (q) navigation.navigate('SearchBooks', { initialQuery: q });
  }, [selectedReco, closeRecoModal, navigation]);

  const onBuyReco = useCallback(async () => {
    const url = selectedReco?.buyLink;
    if (!url) return;
    try {
      await Linking.openURL(url);
    } catch { }
  }, [selectedReco]);

  const onEdit = useCallback(
    (book) => {
      navigation.navigate('EditBooks', { selectedBook: book });
    },
    [navigation]
  );

  // ✅ filtros (mutuamente exclusivos)
  const filterAll = useCallback(() => {
    setShowAllBooks(true);
    setShowPrivateBooks(false);
    setShowLoanedBooks(false);
    setShowReadBooks(false);
    setShowUnreadBooks(false);
  }, []);
  const filterPrivate = useCallback(() => {
    setShowAllBooks(false);
    setShowPrivateBooks(true);
    setShowLoanedBooks(false);
    setShowReadBooks(false);
    setShowUnreadBooks(false);
  }, []);
  const filterLoaned = useCallback(() => {
    setShowAllBooks(false);
    setShowPrivateBooks(false);
    setShowLoanedBooks(true);
    setShowReadBooks(false);
    setShowUnreadBooks(false);
  }, []);
  const filterRead = useCallback(() => {
    setShowAllBooks(false);
    setShowPrivateBooks(false);
    setShowLoanedBooks(false);
    setShowReadBooks(true);
    setShowUnreadBooks(false);
  }, []);
  const filterUnread = useCallback(() => {
    setShowAllBooks(false);
    setShowPrivateBooks(false);
    setShowLoanedBooks(false);
    setShowReadBooks(false);
    setShowUnreadBooks(true);
  }, []);

  const counts = useMemo(() => {
    const sectionsSafe = Array.isArray(allSections) ? allSections : [];
    const allBooksFlat = sectionsSafe.flatMap((s) => (Array.isArray(s?.books) ? s.books : []));

    const total = allBooksFlat.length;
    const priv = allBooksFlat.filter((b) => b.visibility === 'private').length;

    const loan = allBooksFlat.filter(
      (b) => Array.isArray(b.loans) && b.loans.some((l) => l?.status === 'Pendente')
    ).length;

    const read = allBooksFlat.filter((b) => statusKey(b?.status) !== 'lendo' && isReadStatus(b?.status)).length;
    const unread = allBooksFlat.filter((b) => statusKey(b?.status) !== 'lendo' && isUnreadStatus(b?.status)).length;

    return { total, priv, loan, read, unread };
  }, [allSections, statusKey, isReadStatus, isUnreadStatus]);

  const renderBookItem = useCallback(
    ({ item }) =>
      isGridView ? (
        <BookCard
          item={item}
          onPress={onBookPress}
          styles={styles}
          textColorMuted={textMuted}
          starColor={theme.primary}
          emptyStarColor={theme.label}
          barColor={theme.primary}
          trackColor={theme.border}
        />
      ) : (
        <BookRow
          item={item}
          onPress={onBookPress}
          styles={styles}
          textColorMuted={textMuted}
          starColor={theme.primary}
          emptyStarColor={theme.label}
          barColor={theme.primary}
          trackColor={theme.border}
          chevronColor={textMuted}
        />
      ),
    [isGridView, onBookPress, styles, textMuted, theme.primary, theme.border, theme.label]
  );

  // ✅ Seções + anúncio inserido no meio (rolável)
  const sectionsWithAd = useMemo(() => {
    if (!showAdShelf) return sections;
    if (!Array.isArray(sections) || sections.length === 0) return sections;

    const adItem = { __type: 'ad', id: 'ad-shelf-1', title: 'Patrocinado' };

    // se já tiver, não duplica
    if (sections.some((s) => s?.__type === 'ad')) return sections;

    const copy = [...sections];
    copy.splice(1, 0, adItem); // depois da primeira seção
    return copy;
  }, [sections, showAdShelf]);

  const renderSection = useCallback(
    ({ item, index }) => {
      if (item?.__type === 'ad') {
        return <AdShelf styles={styles} />;
      }

      return (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{item.title}</Text>

          <FlatList
            key={`${item.title}-${index}-${isGridView}-${showAllBooks}-${showPrivateBooks}-${showLoanedBooks}-${showReadBooks}-${showUnreadBooks}-${debouncedQuery}`}
            data={item.books}
            renderItem={renderBookItem}
            keyExtractor={(b) => String(b.id)}
            horizontal={isGridView}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={isGridView ? styles.hList : undefined}
            removeClippedSubviews={false}
            initialNumToRender={6}
            windowSize={10}
            nestedScrollEnabled
            scrollEnabled={isGridView}
            getItemLayout={
              isGridView ? (_, idx) => ({ length: 168, offset: 168 * idx, index: idx }) : undefined
            }
            extraData={{
              isGridView,
              showAllBooks,
              showPrivateBooks,
              showLoanedBooks,
              showReadBooks,
              showUnreadBooks,
              debouncedQuery,
            }}
          />
        </View>
      );
    },
    [
      styles,
      isGridView,
      showAllBooks,
      showPrivateBooks,
      showLoanedBooks,
      showReadBooks,
      showUnreadBooks,
      debouncedQuery,
      renderBookItem,
    ]
  );

  // ---------- Estados de erro ----------
  if (error) {
    return (
      <SafeAreaView style={[styles.container, { justifyContent: 'center' }]} edges={['left', 'right', 'bottom']}>
        <Text style={styles.errorText}>{error}</Text>
        <TouchableOpacity style={styles.retryBtn} onPress={() => fetchBooks({ force: true })}>
          <Ionicons name="refresh" size={18} color={onPrimary} />
          <Text style={styles.retryTxt}>Tentar novamente</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  if (loading) {
    return (
      <SafeAreaView style={styles.loading} edges={['left', 'right', 'bottom']}>
        <ActivityIndicator size="large" color={theme.primary} />
        <Text style={styles.loadingText}>Carregando sua biblioteca…</Text>
      </SafeAreaView>
    );
  }

  const hasBooks = sections.length > 0;
  const isDark = !!theme?.dark || theme?.mode === 'dark';
  const barStyle = isDark ? 'light-content' : 'dark-content';

  const recoCoverSrc =
    selectedReco?.coverUrl && String(selectedReco.coverUrl).trim() !== ''
      ? { uri: selectedReco.coverUrl }
      : require('../../../assets/noImageAvailable.jpg');

  const primaryRecoAction = selectedReco?.buyLink ? onBuyReco : goSearchFromReco;
  const primaryRecoLabel = selectedReco?.buyLink ? 'Comprar' : 'Buscar';

  return (
    <SafeAreaView style={styles.container} edges={['left', 'right', 'bottom']}>
      <StatusBar translucent backgroundColor="transparent" barStyle={barStyle} />

      {/* Top bar (fixa) */}
      <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity
          style={styles.iconBtn}
          onPress={() => navigation.openDrawer()}
          accessibilityLabel="Abrir menu"
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <MaterialIcons name="menu" size={26} color={onPrimary} />
        </TouchableOpacity>

        <Text style={styles.hello}>
          Olá, <Text style={{ fontWeight: '800', color: onPrimary }}>{primeiro_nome}</Text>
        </Text>

        <TouchableOpacity
          onPress={() => navigation.navigate('Profile')}
          accessibilityLabel="Abrir perfil"
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Image
            source={
              foto_perfil && foto_perfil.trim() !== ''
                ? { uri: foto_perfil }
                : require('../../../assets/perfilLendo.png')
            }
            style={styles.avatar}
          />
        </TouchableOpacity>
      </View>

      {/* ✅ FlatList principal (com anúncio no meio) */}
      <FlatList
        style={{ flex: 1 }}
        data={sectionsWithAd}
        renderItem={renderSection}
        keyExtractor={(s, i) => (s?.__type === 'ad' ? s.id : `${s.title}::${i}`)}
        contentContainerStyle={[
          styles.listContent,
          // se rodapé fixo estiver ligado, dá espaço pra ele
          showAdFooter ? { paddingBottom: 24 + 60 } : null,
        ]}
        scrollIndicatorInsets={{ right: 1 }}
        nestedScrollEnabled
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.primary} />
        }
        ListHeaderComponent={
          <View>
            {/* Header + toggle */}
            <View style={styles.headerRow}>
              <Text style={styles.headerTitle}>Minha Biblioteca</Text>
              <TouchableOpacity style={styles.toggle} onPress={onToggleView} accessibilityLabel="Alternar visualização">
                <Ionicons name={isGridView ? 'list' : 'grid'} size={18} color={theme.text} />
                <Text style={styles.toggleTxt}>{isGridView ? 'Lista' : 'Grade'}</Text>
              </TouchableOpacity>
            </View>

            {/* Busca */}
            <View style={styles.searchWrap}>
              <Ionicons name="search" size={18} color={textMuted} />
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Buscar por livro ou prateleira…"
                placeholderTextColor={theme.label}
                style={styles.searchInput}
                returnKeyType="search"
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity onPress={() => setSearchQuery('')} accessibilityLabel="Limpar busca">
                  <Ionicons name="close-circle" size={18} color={theme.label} />
                </TouchableOpacity>
              )}
            </View>

            {/* ✅ Filtros */}
            {hasBooks && (
              <View style={styles.filtersWrap}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filtersRow}>
                  <Pressable
                    onPress={filterAll}
                    style={[styles.chip, showAllBooks && styles.chipActive]}
                    accessibilityState={{ selected: showAllBooks }}
                  >
                    <Text style={[styles.chipTxt, showAllBooks && styles.chipTxtActive]}>Todos</Text>
                    <View style={[styles.badge, showAllBooks && styles.badgeActive]}>
                      <Text style={styles.badgeTxt}>{counts.total}</Text>
                    </View>
                  </Pressable>

                  {hasLoanedBooks && (
                    <Pressable
                      onPress={filterLoaned}
                      style={[styles.chip, showLoanedBooks && styles.chipActive]}
                      accessibilityState={{ selected: showLoanedBooks }}
                    >
                      <Text style={[styles.chipTxt, showLoanedBooks && styles.chipTxtActive]}>Emprestados</Text>
                      <View style={[styles.badge, showLoanedBooks && styles.badgeActive]}>
                        <Text style={styles.badgeTxt}>{counts.loan}</Text>
                      </View>
                    </Pressable>
                  )}

                  {hasReadBooks && (
                    <Pressable
                      onPress={filterRead}
                      style={[styles.chip, showReadBooks && styles.chipActive]}
                      accessibilityState={{ selected: showReadBooks }}
                    >
                      <Text style={[styles.chipTxt, showReadBooks && styles.chipTxtActive]}>Lidos</Text>
                      <View style={[styles.badge, showReadBooks && styles.badgeActive]}>
                        <Text style={styles.badgeTxt}>{counts.read}</Text>
                      </View>
                    </Pressable>
                  )}

                  {hasUnreadBooks && (
                    <Pressable
                      onPress={filterUnread}
                      style={[styles.chip, showUnreadBooks && styles.chipActive]}
                      accessibilityState={{ selected: showUnreadBooks }}
                    >
                      <Text style={[styles.chipTxt, showUnreadBooks && styles.chipTxtActive]}>Não lidos</Text>
                      <View style={[styles.badge, showUnreadBooks && styles.badgeActive]}>
                        <Text style={styles.badgeTxt}>{counts.unread}</Text>
                      </View>
                    </Pressable>
                  )}

                  {hasPrivateBooks && (
                    <Pressable
                      onPress={filterPrivate}
                      style={[styles.chip, showPrivateBooks && styles.chipActive]}
                      accessibilityState={{ selected: showPrivateBooks }}
                    >
                      <Text style={[styles.chipTxt, showPrivateBooks && styles.chipTxtActive]}>Privados</Text>
                      <View style={[styles.badge, showPrivateBooks && styles.badgeActive]}>
                        <Text style={styles.badgeTxt}>{counts.priv}</Text>
                      </View>
                    </Pressable>
                  )}
                </ScrollView>
              </View>
            )}

            {/* ✅ Prateleira de indicações */}
            {showRecoShelf && (
              <View style={styles.recoSection}>
                <View style={styles.recoHeaderRow}>
                  <Text style={styles.sectionTitle}>Indicações para você</Text>
                  <TouchableOpacity
                    style={styles.recoRefreshBtn}
                    onPress={() => refreshRecommendations({ force: true }).catch(() => { })}
                    accessibilityLabel="Atualizar indicações"
                  >
                    <Ionicons name="refresh" size={18} color={theme.text} />
                  </TouchableOpacity>
                </View>

                {recommendationsLoading && (
                  <View style={styles.recoLoadingRow}>
                    <ActivityIndicator size="small" color={theme.primary} />
                    <Text style={[styles.recoHint, { color: textMuted }]}>Carregando indicações…</Text>
                  </View>
                )}

                {!recommendationsLoading && recoItems.length === 0 && (
                  <Text style={[styles.recoHint, { color: textMuted }]}>
                    Sem indicações no momento. Toque em atualizar.
                  </Text>
                )}

                {!!recommendationsError && (
                  <Text style={[styles.recoError, { color: theme.error || '#B91C1C', marginTop: 6 }]}>
                    {recommendationsError}
                  </Text>
                )}

                {!recommendationsLoading && recoItems.length > 0 && (
                  <FlatList
                    data={recoItems}
                    horizontal
                    nestedScrollEnabled
                    showsHorizontalScrollIndicator={false}
                    keyExtractor={(b) => String(b.id)}
                    contentContainerStyle={styles.recoList}
                    renderItem={({ item }) => (
                      <BookCard
                        item={item}
                        onPress={onRecommendationPress}
                        styles={styles}
                        textColorMuted={textMuted}
                        starColor={theme.primary}
                        emptyStarColor={theme.label}
                        barColor={theme.primary}
                        trackColor={theme.border}
                      />
                    )}
                  />
                )}
              </View>
            )}

            {/* Sem resultados */}
            {debouncedQuery.length > 0 && sections.length === 0 && (
              <View style={{ paddingHorizontal: 16, paddingTop: 10 }}>
                <Text style={{ color: textMuted }}>
                  Nenhum resultado para “{debouncedQuery}”. Tente outro termo.
                </Text>
              </View>
            )}

            {/* Empty state */}
            {!hasBooks && debouncedQuery.length === 0 && (
              <View style={styles.emptyWrap}>
                <Image
                  source={require('../../../assets/emptyLibrary.jpg')}
                  style={styles.emptyImg}
                  resizeMode="contain"
                />
                <Text style={styles.emptyHello}>👋 Olá, {nome_completo}!</Text>
                <Text style={styles.emptyTitle}>📚 Sua biblioteca está vazia</Text>
                <Text style={styles.emptyMsg}>
                  Toque em “+” para adicionar seus primeiros livros e começar sua estante dos sonhos.
                </Text>
                <Text style={styles.emptyMsg}>
                  Conecte-se com amigos e descubra novas leituras juntos! 🌟
                </Text>
              </View>
            )}
          </View>
        }
        extraData={{
          isGridView,
          showAllBooks,
          showPrivateBooks,
          showLoanedBooks,
          showReadBooks,
          showUnreadBooks,
          debouncedQuery,
          recoItems,
          recommendationsLoading,
          recommendationsError,
          showAdShelf,
          showAdFooter,
        }}
      />

      {/* ✅ Rodapé fixo (se quiser ligar) */}
      {showAdFooter && <AdFooter styles={styles} />}

      {/* ✅ Modal das Indicações */}
      <Modal
        transparent
        visible={recoModalVisible}
        animationType="fade"
        onRequestClose={closeRecoModal}
      >
        <View style={styles.modalBackground}>
          <Pressable style={styles.backdrop} onPress={closeRecoModal} />

          <View style={styles.recoModalCard}>
            <View style={styles.recoModalHeader}>
              <Text style={styles.recoModalTitle} numberOfLines={2}>
                {selectedReco?.title || 'Livro'}
              </Text>

              <TouchableOpacity onPress={closeRecoModal} accessibilityLabel="Fechar modal">
                <Ionicons name="close" size={22} color={theme.text} />
              </TouchableOpacity>
            </View>

            <View style={styles.recoModalTop}>
              <Image source={recoCoverSrc} style={styles.recoModalCover} />

              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.recoModalAuthor} numberOfLines={2}>
                  {selectedReco?.author || 'Autor desconhecido'}
                </Text>

                <Rating
                  rating={selectedReco?.rating}
                  color={theme.primary}
                  emptyColor={theme.label}
                />

                {!!selectedReco?.publishedDate && (
                  <Text style={[styles.recoMeta, { color: textMuted }]} numberOfLines={1}>
                    Publicado: {selectedReco.publishedDate}
                  </Text>
                )}

                {!!selectedReco?.isbn && (
                  <Text style={[styles.recoMeta, { color: textMuted }]} numberOfLines={1}>
                    ISBN: {selectedReco.isbn}
                  </Text>
                )}
              </View>
            </View>

            <View style={styles.recoModalBody}>
              <ScrollView
                style={styles.recoModalScroll}
                contentContainerStyle={styles.recoModalScrollContent}
                showsVerticalScrollIndicator
                keyboardShouldPersistTaps="handled"
              >
                {!!selectedReco?.reason && (
                  <>
                    <Text style={styles.recoSectionLabel}>Por que isso é para você</Text>
                    <Text style={[styles.recoModalDesc, { color: theme.textSecondary }]}>
                      {selectedReco.reason}
                    </Text>
                  </>
                )}

                <Text style={styles.recoSectionLabel}>Descrição</Text>
                <Text style={[styles.recoModalDesc, { color: theme.textSecondary }]}>
                  {selectedReco?.description?.trim()
                    ? selectedReco.description
                    : 'Sem descrição disponível.'}
                </Text>
              </ScrollView>
            </View>

            <View style={styles.recoModalActions}>
              <TouchableOpacity
                style={[styles.recoActionBtn, { borderColor: theme.border }]}
                onPress={closeRecoModal}
              >
                <Text style={[styles.recoActionTxt, { color: theme.text }]}>Fechar</Text>
              </TouchableOpacity>

              {/* Se quiser reativar:
              <TouchableOpacity
                style={[styles.recoActionBtnPrimary, { backgroundColor: theme.primary }]}
                onPress={primaryRecoAction}
              >
                <Text style={[styles.recoActionTxtPrimary, { color: onPrimary }]}>{primaryRecoLabel}</Text>
              </TouchableOpacity>
              */}
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal de notificações */}
      <Modal
        transparent
        visible={notificationModalVisible}
        animationType="fade"
        onRequestClose={() => setNotificationModalVisible(false)}
      >
        <View style={styles.modalBackground}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Notificações</Text>
            <FlatList
              data={notifications}
              keyExtractor={(_, i) => `n-${i}`}
              renderItem={({ item }) => (
                <View style={styles.notifItem}>
                  <Text style={styles.notifTitle}>{item.title}</Text>
                  <Text style={styles.notifMsg}>{item.message}</Text>
                </View>
              )}
            />
            <TouchableOpacity style={styles.closeBtn} onPress={() => setNotificationModalVisible(false)}>
              <Text style={styles.closeTxt}>Fechar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Modal do livro */}
      <ModalBook
        modalVisible={bookModalVisible}
        closeModal={() => setBookModalVisible(false)}
        selectedBook={selectedBook}
        onEdit={onEdit}
        onDelete={() => fetchBooks({ force: true })}
      />
    </SafeAreaView>
  );
}

// ---------- Estilos dinâmicos por tema ----------
function mkStyles(t, onPrimary, recoCardHeight) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: t.bg, paddingBottom: 50 },

    topBar: {
      backgroundColor: t.primary,
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 14,
      paddingBottom: 10,
      gap: 12,
      minHeight: 56,
    },
    iconBtn: { padding: 6, borderRadius: 10, backgroundColor: 'rgba(0,0,0,0.05)' },
    hello: { flex: 1, textAlign: 'center', fontSize: 20, color: onPrimary, fontWeight: '600' },
    avatar: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: '#fff',
      borderWidth: 1,
      borderColor: '#fff',
    },

    headerRow: {
      paddingHorizontal: 16,
      paddingTop: 14,
      paddingBottom: 6,
      flexDirection: 'row',
      alignItems: 'center',
    },
    headerTitle: { fontSize: 28, color: t.text, fontWeight: '800', flex: 1 },
    toggle: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: t.card,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: t.border,
    },
    toggleTxt: { color: t.text, fontWeight: '600' },

    searchWrap: {
      marginTop: 8,
      marginHorizontal: 16,
      marginBottom: 6,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: t.card,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: 14,
      paddingHorizontal: 12,
      paddingVertical: 10,
    },
    searchInput: { flex: 1, fontSize: 14, color: t.text, paddingVertical: 0 },

    filtersWrap: { paddingHorizontal: 16, paddingVertical: 8 },
    filtersRow: { flexDirection: 'row', gap: 8, paddingRight: 16 },

    chip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      borderWidth: 1,
      borderColor: t.border,
      backgroundColor: t.card,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 999,
    },
    chipActive: { backgroundColor: t.primary, borderColor: t.primary },
    chipTxt: { color: t.text, fontWeight: '600' },
    chipTxtActive: { color: '#111827' },

    badge: {
      minWidth: 22,
      height: 22,
      borderRadius: 11,
      paddingHorizontal: 6,
      backgroundColor: t.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    badgeActive: { backgroundColor: '#111827' },
    badgeTxt: { color: '#fff', fontSize: 12, fontWeight: '700' },

    listContent: { paddingBottom: 24 },

    section: { paddingHorizontal: 16, paddingTop: 14 },
    sectionTitle: { fontSize: 20, fontWeight: '800', color: t.text, marginBottom: 10 },

    hList: { paddingRight: 8 },

    card: {
      width: 132,
      backgroundColor: t.card,
      borderRadius: 16,
      padding: 10,
      marginRight: 12,
      elevation: 3,
      shadowColor: '#000',
      shadowOpacity: 0.08,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 4 },
      borderWidth: 1,
      borderColor: t.border,
    },
    cardTitle: { fontSize: 12, fontWeight: '700', color: t.text },
    cardAuthor: { fontSize: 11, marginTop: 2 },

    row: {
      backgroundColor: t.card,
      borderRadius: 16,
      padding: 12,
      marginBottom: 10,
      flexDirection: 'row',
      gap: 12,
      alignItems: 'center',
      borderWidth: 1,
      borderColor: t.border,
    },
    rowTitle: { fontSize: 14, fontWeight: '800', color: t.text },
    rowAuthor: { fontSize: 12, marginTop: 2 },

    // ✅ Recommendations
    recoSection: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 4 },
    recoHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 8,
    },
    recoRefreshBtn: {
      width: 38,
      height: 38,
      borderRadius: 12,
      backgroundColor: t.card,
      borderWidth: 1,
      borderColor: t.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    recoList: { paddingRight: 8 },
    recoLoadingRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
    recoHint: { fontSize: 13, marginBottom: 6 },
    recoError: { fontSize: 13, marginBottom: 6, fontWeight: '700' },

    // ✅ Card do anúncio (seção)
    adShelfCard: {
      backgroundColor: t.card,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: t.border,
      paddingVertical: 10,
      alignItems: 'center',
      justifyContent: 'center',
      elevation: 2,
      shadowColor: '#000',
      shadowOpacity: 0.05,
      shadowRadius: 6,
      shadowOffset: { width: 0, height: 2 },
    },

    // ✅ Rodapé fixo do anúncio
    adFooter: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      paddingBottom: 8,
      paddingTop: 8,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: t.bg,
      borderTopWidth: 1,
      borderTopColor: t.border,
    },

    emptyWrap: { paddingHorizontal: 24, paddingTop: 30, alignItems: 'center' },
    emptyImg: { width: 200, height: 200, marginBottom: 10 },
    emptyHello: { fontSize: 20, fontWeight: '800', color: t.text, marginBottom: 6, textAlign: 'center' },
    emptyTitle: { fontSize: 18, fontWeight: '700', color: t.text, marginBottom: 6, textAlign: 'center' },
    emptyMsg: { fontSize: 14, color: t.textSecondary, textAlign: 'center', lineHeight: 20, marginBottom: 4 },

    loading: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: t.bg },
    loadingText: { marginTop: 12, fontSize: 16, color: t.text, fontWeight: '600' },

    errorText: {
      color: '#B91C1C',
      textAlign: 'center',
      fontSize: 16,
      marginBottom: 12,
      paddingHorizontal: 24,
    },
    retryBtn: {
      alignSelf: 'center',
      flexDirection: 'row',
      gap: 8,
      backgroundColor: t.primary,
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: '#EAB308',
    },
    retryTxt: { color: onPrimary, fontWeight: '700' },

    // Modal (geral)
    modalBackground: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: 'rgba(0,0,0,0.6)',
      paddingHorizontal: 14,
    },
    backdrop: { ...StyleSheet.absoluteFillObject },

    modalCard: {
      width: '90%',
      backgroundColor: t.card,
      borderRadius: 20,
      padding: 20,
      elevation: 10,
      borderWidth: 1,
      borderColor: t.border,
    },
    modalTitle: { fontSize: 20, fontWeight: '800', color: t.text, marginBottom: 12, textAlign: 'center' },
    notifItem: { marginVertical: 8, padding: 14, backgroundColor: t.bg, borderRadius: 12, borderWidth: 1, borderColor: t.border },
    notifTitle: { fontWeight: '800', fontSize: 15, color: t.text, marginBottom: 4 },
    notifMsg: { fontSize: 13, color: t.textSecondary },
    closeBtn: { marginTop: 16, backgroundColor: t.primary, paddingVertical: 12, borderRadius: 12, alignItems: 'center' },
    closeTxt: { fontSize: 16, fontWeight: '800', color: onPrimary },

    // ✅ Modal das Indicações
    recoModalCard: {
      width: '100%',
      maxWidth: 520,
      height: recoCardHeight,
      backgroundColor: t.card,
      borderRadius: 22,
      padding: 14,
      borderWidth: 1,
      borderColor: t.border,
      elevation: 12,
      overflow: 'hidden',
    },

    recoModalHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
      paddingBottom: 10,
    },
    recoModalTitle: { flex: 1, fontSize: 18, fontWeight: '900', color: t.text },

    recoModalTop: { flexDirection: 'row', gap: 12, paddingBottom: 10 },
    recoModalCover: { width: 92, height: 132, borderRadius: 12, backgroundColor: '#EEE' },
    recoModalAuthor: { fontSize: 14, fontWeight: '800', color: t.text },
    recoMeta: { fontSize: 12, marginTop: 6 },

    recoModalBody: { flex: 1, minHeight: 80, marginTop: 6 },
    recoModalScroll: { flex: 1 },
    recoModalScrollContent: { paddingBottom: 6, flexGrow: 1 },

    recoSectionLabel: { fontSize: 13, fontWeight: '900', color: t.text, marginTop: 10, marginBottom: 4 },
    recoModalDesc: { fontSize: 13, lineHeight: 18 },

    recoModalActions: { flexDirection: 'row', gap: 10, marginTop: 12 },
    recoActionBtn: {
      flex: 1,
      paddingVertical: 12,
      borderRadius: 14,
      borderWidth: 1,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: t.bg,
    },
    recoActionTxt: { fontWeight: '800', fontSize: 14 },
    recoActionBtnPrimary: {
      flex: 1,
      paddingVertical: 12,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
    },
    recoActionTxtPrimary: { fontWeight: '900', fontSize: 14 },

    // ✅ wrappers para sobreposição
    coverWrap: {
      position: 'relative',
      width: '100%',
      height: 164,
      borderRadius: 10,
      overflow: 'hidden',
      marginBottom: 8,
      backgroundColor: '#EEE',
    },
    rowCoverWrap: {
      position: 'relative',
      width: 60,
      height: 88,
      borderRadius: 8,
      overflow: 'hidden',
      backgroundColor: '#EEE',
    },

    // ✅ a Image ocupa 100% do wrapper
    cover: { width: '100%', height: '100%' },
    rowCover: { width: '100%', height: '100%' },

    // ✅ selo PDF
    pdfBadge: {
      position: 'absolute',
      top: 8,
      right: 8,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 999,
      backgroundColor: 'rgba(0,0,0,0.55)',
    },
    pdfBadgeRow: {
      position: 'absolute',
      top: 6,
      right: 6,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 6,
      paddingVertical: 3,
      borderRadius: 999,
      backgroundColor: 'rgba(0,0,0,0.55)',
    },
    pdfBadgeText: { color: '#fff', fontSize: 11, fontWeight: '900' },

    // ✅ “marca d’água”
    pdfWatermarkText: {
      position: 'absolute',
      left: -10,
      top: 72,
      transform: [{ rotate: '-20deg' }],
      fontSize: 44,
      fontWeight: '900',
      color: (t?.dark || t?.mode === 'dark') ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.12)',
    },
    pdfWatermarkTextRow: {
      position: 'absolute',
      left: -8,
      top: 40,
      transform: [{ rotate: '-20deg' }],
      fontSize: 26,
      fontWeight: '900',
      color: (t?.dark || t?.mode === 'dark') ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.12)',
    },
  });
}



// // src/pages/MainScreen/index.js
// import React, {
//   useCallback,
//   useContext,
//   useEffect,
//   useMemo,
//   useRef,
//   useState,
//   memo,
// } from 'react';
// import {
//   Text,
//   StyleSheet,
//   FlatList,
//   View,
//   Image,
//   Modal,
//   TouchableOpacity,
//   RefreshControl,
//   Pressable,
//   TextInput,
//   InteractionManager,
//   StatusBar,
//   ActivityIndicator,
//   ScrollView,
//   Linking,
//   useWindowDimensions,
// } from 'react-native';
// import {
//   useNavigation,
//   useFocusEffect,
//   useIsFocused,
//   useRoute,
// } from '@react-navigation/native';
// import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
// import Ionicons from 'react-native-vector-icons/Ionicons';

// import { AuthContext } from '../../../context/AuthContext.js';
// import ModalBook from '../../components/Modal/index.js';
// import { API_BASE_URL } from '../../config/api.js';

// import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
// import { ThemeContext } from '../../../context/ThemeContext.js';

// // ✅ AdMob
// import { BannerAd, BannerAdSize, TestIds } from 'react-native-google-mobile-ads';

// // ---------- Subcomponentes ----------
// const Rating = memo(({ rating, color, emptyColor }) => {
//   const r = Number(rating);
//   const safe = Number.isFinite(r) ? Math.max(0, Math.min(r, 5)) : 0;

//   const full = Math.floor(safe);
//   const hasHalf = safe - full >= 0.5;
//   const empty = 5 - full - (hasHalf ? 1 : 0);

//   const cEmpty = emptyColor || 'rgba(0,0,0,0.35)';

//   return (
//     <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2, marginTop: 6 }}>
//       {Array.from({ length: full }).map((_, i) => (
//         <Ionicons key={`f-${i}`} name="star" size={14} color={color} />
//       ))}

//       {hasHalf && <Ionicons name="star-half" size={14} color={color} />}

//       {Array.from({ length: empty }).map((_, i) => (
//         <Ionicons key={`e-${i}`} name="star-outline" size={14} color={cEmpty} />
//       ))}
//     </View>
//   );
// });

// const fetchWithTimeout = async (url, options = {}, timeoutMs = 12000) => {
//   const controller = new AbortController();
//   const t = setTimeout(() => controller.abort(), timeoutMs);

//   try {
//     return await fetch(url, { ...options, signal: controller.signal });
//   } finally {
//     clearTimeout(t);
//   }
// };

// const Progress = memo(({ currentPage, pageCount, barColor, trackColor, textColor }) => {
//   const cur = Number(currentPage);
//   const total = Number(pageCount);
//   if (!Number.isFinite(total) || total <= 0 || !Number.isFinite(cur) || cur < 0) return null;

//   const pct = Math.min(cur / total, 1);
//   const widthPct = Math.max(pct * 100, 2);

//   return (
//     <View
//       style={{
//         marginTop: 10,
//         height: 8,
//         borderRadius: 999,
//         overflow: 'hidden',
//         position: 'relative',
//         width: '100%',
//         backgroundColor: trackColor,
//       }}
//       accessibilityLabel={`Progresso de leitura ${Math.round(pct * 100)}%`}
//     >
//       <View
//         style={{
//           position: 'absolute',
//           left: 0,
//           top: 0,
//           bottom: 0,
//           width: `${widthPct}%`,
//           backgroundColor: barColor,
//         }}
//       />
//       <Text
//         style={{
//           position: 'absolute',
//           right: 8,
//           top: -18,
//           fontSize: 11,
//           color: textColor,
//         }}
//       >
//         {Math.round(pct * 100)}%
//       </Text>
//     </View>
//   );
// });

// const BookCard = memo(
//   ({ item, onPress, styles, textColorMuted, starColor, emptyStarColor, barColor, trackColor }) => {
//     const src =
//       item.coverUrl && String(item.coverUrl).trim() !== ''
//         ? { uri: item.coverUrl }
//         : require('../../../assets/noImageAvailable.jpg');

//     const isPdf = isPdfBook(item);

//     return (
//       <Pressable style={styles.card} onPress={() => onPress(item)}>
//         {/* ✅ Capa com watermark */}
//         <View style={styles.coverWrap}>
//           <Image source={src} style={styles.cover} />

//           {isPdf && (
//             <>
//               <Text style={styles.pdfWatermarkText} pointerEvents="none">
//                 PDF
//               </Text>

//               <View style={styles.pdfBadge} pointerEvents="none">
//                 <Ionicons name="document-text" size={12} color="#fff" />
//                 <Text style={styles.pdfBadgeText}>PDF</Text>
//               </View>
//             </>
//           )}
//         </View>

//         <Text style={styles.cardTitle} numberOfLines={2}>
//           {item.title}
//         </Text>
//         <Text style={[styles.cardAuthor, { color: textColorMuted }]} numberOfLines={1}>
//           {item.author}
//         </Text>

//         <Rating rating={item.rating} color={starColor} emptyColor={emptyStarColor} />

//         {item.status === 'lendo' && (
//           <Progress
//             currentPage={item.currentPage}
//             pageCount={item.page_count}
//             barColor={barColor}
//             trackColor={trackColor}
//             textColor={textColorMuted}
//           />
//         )}
//       </Pressable>
//     );
//   }
// );

// const BookRow = memo(
//   ({ item, onPress, styles, textColorMuted, starColor, emptyStarColor, barColor, trackColor, chevronColor }) => {
//     const src =
//       item.coverUrl && String(item.coverUrl).trim() !== ''
//         ? { uri: item.coverUrl }
//         : require('../../../assets/noImageAvailable.jpg');

//     const isPdf = isPdfBook(item);

//     return (
//       <Pressable style={styles.row} onPress={() => onPress(item)}>
//         <View style={styles.rowCoverWrap}>
//           <Image source={src} style={styles.rowCover} />
//           {isPdf && (
//             <>
//               <Text style={styles.pdfWatermarkTextRow} pointerEvents="none">
//                 PDF
//               </Text>
//               <View style={styles.pdfBadgeRow} pointerEvents="none">
//                 <Ionicons name="document-text" size={11} color="#fff" />
//                 <Text style={styles.pdfBadgeText}>PDF</Text>
//               </View>
//             </>
//           )}
//         </View>

//         <View style={{ flex: 1, minWidth: 0 }}>
//           <Text style={styles.rowTitle} numberOfLines={2}>
//             {item.title}
//           </Text>
//           <Text style={[styles.rowAuthor, { color: textColorMuted }]} numberOfLines={1}>
//             {item.author}
//           </Text>

//           <Rating rating={item.rating} color={starColor} emptyColor={emptyStarColor} />

//           {item.status === 'lendo' && (
//             <Progress
//               currentPage={item.currentPage}
//               pageCount={item.page_count}
//               barColor={barColor}
//               trackColor={trackColor}
//               textColor={textColorMuted}
//             />
//           )}
//         </View>
//         <Ionicons name="chevron-forward" size={18} color={chevronColor} />
//       </Pressable>
//     );
//   }
// );

// // ---------- Helpers ----------
// const normalizeTxt = (s = '') =>
//   s
//     .toString()
//     .normalize('NFD')
//     .replace(/[\u0300-\u036f]/g, '')
//     .toLowerCase();

// const toArray = (v) =>
//   Array.isArray(v)
//     ? v
//     : Array.isArray(v?.books)
//       ? v.books
//       : Array.isArray(v?.data)
//         ? v.data
//         : [];

// const toHttps = (u) => (u ? String(u).trim().replace('http://', 'https://') : '');

// const clamp = (n, min, max) => Math.max(min, Math.min(n, max));

// const isPdfBook = (b) => {
//   if (!b) return false;

//   const fmt = String(b.book_format || b.bookFormat || b.format || '').toLowerCase();
//   const pdfUrl = b.pdf_url || b.pdfUrl || b.pdfURL;
//   const pdfName = String(b.pdf_name || b.pdfName || '').toLowerCase();
//   const fileType = String(b.file_type || b.fileType || '').toLowerCase();

//   return fmt === 'pdf' || !!pdfUrl || pdfName.endsWith('.pdf') || fileType.includes('pdf');
// };

// // ✅ Seção de anúncio (vira um item do FlatList principal)
// const AdShelf = memo(({ styles }) => (
//   <View style={styles.section}>
//     <Text style={styles.sectionTitle}>Patrocinado</Text>

//     <View style={styles.adShelfCard}>
//       <BannerAd
//         unitId={__DEV__ ? TestIds.BANNER : 'ca-app-pub-2953229202202425/6587143312'}
//         size={BannerAdSize.LARGE_BANNER}
//         requestOptions={{ requestNonPersonalizedAdsOnly: true }}
//         onAdLoaded={() => console.log('[AdMob] MainScreen shelf loaded')}
//         onAdFailedToLoad={(e) => console.log('[AdMob] MainScreen shelf failed:', e)}
//       />
//     </View>
//   </View>
// ));

// // ✅ Rodapé fixo (opcional)
// const AdFooter = memo(({ styles }) => (
//   <View style={styles.adFooter}>
//     <BannerAd
//       unitId={__DEV__ ? TestIds.BANNER : 'ca-app-pub-2953229202202425/6587143312'}
//       size={BannerAdSize.BANNER}
//       requestOptions={{ requestNonPersonalizedAdsOnly: true }}
//       onAdLoaded={() => console.log('[AdMob] MainScreen footer loaded')}
//       onAdFailedToLoad={(e) => console.log('[AdMob] MainScreen footer failed:', e)}
//     />
//   </View>
// ));

// // ---------- Tela ----------
// export default function MainScreen() {
//   const navigation = useNavigation();
//   const route = useRoute();

//   const { nome_completo, primeiro_nome, foto_perfil, userMongoId } = useContext(AuthContext);
//   const { theme } = useContext(ThemeContext);

//   const insets = useSafeAreaInsets();
//   const onPrimary = '#111827';

//   const { height: screenH } = useWindowDimensions();
//   const recoCardHeight = useMemo(() => {
//     const h = Math.min(screenH * 0.82, screenH - 80);
//     return Math.max(360, h);
//   }, [screenH]);

//   const styles = useMemo(
//     () => mkStyles(theme, onPrimary, recoCardHeight),
//     [theme, onPrimary, recoCardHeight]
//   );
//   const textMuted = theme.textSecondary;

//   const [sections, setSections] = useState([]);
//   const [allSections, setAllSections] = useState([]);
//   const [loading, setLoading] = useState(true);
//   const [refreshing, setRefreshing] = useState(false);
//   const [error, setError] = useState(null);
//   const [isGridView, setIsGridView] = useState(true);

//   const [bookModalVisible, setBookModalVisible] = useState(false);
//   const [notificationModalVisible, setNotificationModalVisible] = useState(false);
//   const [notifications, setNotifications] = useState([]);
//   const [selectedBook, setSelectedBook] = useState(null);

//   const [recoModalVisible, setRecoModalVisible] = useState(false);
//   const [selectedReco, setSelectedReco] = useState(null);

//   // Filtros (chips)
//   const [showAllBooks, setShowAllBooks] = useState(true);
//   const [showPrivateBooks, setShowPrivateBooks] = useState(false);
//   const [showLoanedBooks, setShowLoanedBooks] = useState(false);
//   const [showReadBooks, setShowReadBooks] = useState(false);
//   const [showUnreadBooks, setShowUnreadBooks] = useState(false);

//   const [hasPrivateBooks, setHasPrivateBooks] = useState(false);
//   const [hasLoanedBooks, setHasLoanedBooks] = useState(false);
//   const [hasReadBooks, setHasReadBooks] = useState(false);
//   const [hasUnreadBooks, setHasUnreadBooks] = useState(false);

//   // Busca
//   const [searchQuery, setSearchQuery] = useState('');
//   const [debouncedQuery, setDebouncedQuery] = useState('');

//   // ✅ Recommendations shelf
//   const [showRecoShelf, setShowRecoShelf] = useState(true);
//   const [recoItems, setRecoItems] = useState([]);
//   const [recommendationsLoading, setRecommendationsLoading] = useState(false);
//   const [recommendationsError, setRecommendationsError] = useState('');

//   // ✅ anúncios
//   const [showAdShelf, setShowAdShelf] = useState(true);     // anúncio como seção (rolável)
//   const [showAdFooter, setShowAdFooter] = useState(false);  // rodapé fixo (opcional)

//   const isFocused = useIsFocused(); // (mantive, mesmo que você não use diretamente)
//   const mounted = useRef(true);

//   // ✅ CACHE/TTL (reduz chamadas ao entrar/voltar para a tela)
//   const BOOKS_TTL_MS = 60 * 1000;           // 1 minuto
//   const RECO_TTL_MS = 6 * 60 * 60 * 1000;   // 6 horas

//   const lastBooksFetchRef = useRef(0);
//   const lastRecoFetchRef = useRef(0);

//   const booksCacheRef = useRef(null); // guarda lista "bruta" (antes de categorizar)

//   // invalida caches ao trocar usuário
//   useEffect(() => {
//     booksCacheRef.current = null;
//     lastBooksFetchRef.current = 0;
//     lastRecoFetchRef.current = 0;
//   }, [userMongoId]);

//   useEffect(() => {
//     const t = setTimeout(() => setDebouncedQuery(searchQuery.trim()), 300);
//     return () => clearTimeout(t);
//   }, [searchQuery]);

//   const statusKey = useCallback((s) => normalizeTxt(String(s || '')).replace(/\s+/g, ''), []);
//   const isReadStatus = useCallback(
//     (status) => {
//       const k = statusKey(status);
//       return k === 'lido' || k === 'read' || k === 'finished' || k === 'concluido';
//     },
//     [statusKey]
//   );
//   const isUnreadStatus = useCallback(
//     (status) => {
//       const k = statusKey(status);
//       return k === 'naolido' || k === 'naolida' || k === 'unread' || k === 'toread';
//     },
//     [statusKey]
//   );

//   // ---------- Dados ----------
//   const categorizeBooksByShelf = useCallback(
//     (data) => {
//       const list = toArray(data);
//       if (list.length === 0) return [];

//       const getShelf = (book) => {
//         const shelf = book?.prateleira ?? '';
//         const s = String(shelf).trim();
//         return s.length ? s : 'Sem prateleira';
//       };

//       const mapBook = (book) => ({
//         id: book._id,
//         title: book.title,
//         author: book.author,
//         coverUrl: book.image_url,
//         description: book.description,
//         visibility: book.visibility,
//         status: book.status,
//         rating: book.rating,
//         currentPage: book.currentPage,
//         page_count: book.page_count,
//         loans: book.loans,
//         prateleira: getShelf(book),

//         // ✅ PDF info
//         book_format: book.book_format || book.bookFormat || book.format,
//         pdf_url: book.pdf_url || book.pdfUrl,
//         pdf_name: book.pdf_name || book.pdfName,
//         file_type: book.file_type || book.fileType,
//       });

//       const readingBooks = list.filter((b) => statusKey(b.status) === 'lendo');
//       const readingSection = { title: 'Lendo', books: readingBooks.map(mapBook) };

//       const shelves = {};
//       list.forEach((book) => {
//         if (statusKey(book.status) === 'lendo') return;

//         const shelf = getShelf(book);
//         if (!shelves[shelf]) shelves[shelf] = { title: shelf, books: [] };
//         shelves[shelf].books.push(mapBook(book));
//       });

//       const sorted = Object.values(shelves).sort((a, b) => a.title.localeCompare(b.title));
//       return readingSection.books.length ? [readingSection, ...sorted] : sorted;
//     },
//     [statusKey]
//   );

//   const applyFilters = useCallback(
//     (data, query = '') => {
//       const q = normalizeTxt(query);
//       const safeSections = Array.isArray(data) ? data : [];

//       return safeSections
//         .map((section) => {
//           const books = Array.isArray(section?.books) ? section.books : [];

//           const baseFiltered = books.filter((book) => {
//             if (showAllBooks) return true;

//             if (showPrivateBooks && book.visibility === 'private') return true;

//             if (showLoanedBooks && Array.isArray(book.loans) && book.loans.length) {
//               const lastLoan = book.loans[book.loans.length - 1];
//               return lastLoan?.status === 'Pendente';
//             }

//             if (showReadBooks) return isReadStatus(book.status);
//             if (showUnreadBooks) return isUnreadStatus(book.status);

//             return false;
//           });

//           if (!q) return { ...section, books: baseFiltered };

//           const sectionMatches = normalizeTxt(section?.title || '').includes(q);

//           const searched = sectionMatches
//             ? baseFiltered
//             : baseFiltered.filter((b) => {
//               const t = normalizeTxt(b.title || '');
//               const a = normalizeTxt(b.author || '');
//               const p = normalizeTxt(b.prateleira || '');
//               return t.includes(q) || a.includes(q) || p.includes(q);
//             });

//           return { ...section, books: searched };
//         })
//         .filter((s) => Array.isArray(s.books) && s.books.length > 0)
//         .sort((a, b) => {
//           if (a.title === 'Lendo') return -1;
//           if (b.title === 'Lendo') return 1;
//           return (a.title || '').localeCompare(b.title || '');
//         });
//     },
//     [showAllBooks, showPrivateBooks, showLoanedBooks, showReadBooks, showUnreadBooks, isReadStatus, isUnreadStatus]
//   );

//   // ✅ fetchBooks com TTL + cache + force
//   const fetchBooks = useCallback(
//     async ({ force = false } = {}) => {
//       try {
//         if (!userMongoId) {
//           setAllSections([]);
//           setSections([]);
//           setHasPrivateBooks(false);
//           setHasLoanedBooks(false);
//           setHasReadBooks(false);
//           setHasUnreadBooks(false);
//           setLoading(false);
//           setRefreshing(false);
//           return;
//         }

//         const now = Date.now();
//         const canUseCache =
//           !force &&
//           booksCacheRef.current &&
//           now - lastBooksFetchRef.current < BOOKS_TTL_MS;

//         // ✅ usa cache (sem rede) se estiver dentro do TTL
//         if (canUseCache) {
//           const list = booksCacheRef.current;

//           InteractionManager.runAfterInteractions(() => {
//             if (!mounted.current) return;

//             const formatted = categorizeBooksByShelf(list);
//             setAllSections(formatted);
//             setSections(applyFilters(formatted, debouncedQuery));

//             setHasPrivateBooks(list.some((b) => b?.visibility === 'private'));
//             setHasLoanedBooks(
//               list.some(
//                 (b) => Array.isArray(b?.loans) && b.loans.some((l) => l?.status === 'Pendente')
//               )
//             );

//             setHasReadBooks(list.some((b) => statusKey(b?.status) !== 'lendo' && isReadStatus(b?.status)));
//             setHasUnreadBooks(list.some((b) => statusKey(b?.status) !== 'lendo' && isUnreadStatus(b?.status)));
//           });

//           setLoading(false);
//           setRefreshing(false);
//           return;
//         }

//         if (!refreshing) setLoading(true);
//         setError(null);

//         const res = await fetch(`${API_BASE_URL}/books/${userMongoId}/with-loans`);

//         let raw = null;
//         try {
//           raw = await res.json();
//         } catch {
//           raw = null;
//         }

//         const list = toArray(raw);

//         // ✅ grava cache + timestamp
//         booksCacheRef.current = list;
//         lastBooksFetchRef.current = now;

//         InteractionManager.runAfterInteractions(() => {
//           if (!mounted.current) return;

//           const formatted = categorizeBooksByShelf(list);
//           setAllSections(formatted);
//           setSections(applyFilters(formatted, debouncedQuery));

//           setHasPrivateBooks(list.some((b) => b?.visibility === 'private'));
//           setHasLoanedBooks(
//             list.some(
//               (b) => Array.isArray(b?.loans) && b.loans.some((l) => l?.status === 'Pendente')
//             )
//           );

//           setHasReadBooks(list.some((b) => statusKey(b?.status) !== 'lendo' && isReadStatus(b?.status)));
//           setHasUnreadBooks(list.some((b) => statusKey(b?.status) !== 'lendo' && isUnreadStatus(b?.status)));
//         });
//       } catch (e) {
//         if (!mounted.current) return;
//         setError('Falha ao carregar os livros. Tente novamente.');
//         setAllSections([]);
//         setSections([]);
//         setHasPrivateBooks(false);
//         setHasLoanedBooks(false);
//         setHasReadBooks(false);
//         setHasUnreadBooks(false);
//       } finally {
//         if (!mounted.current) return;
//         setLoading(false);
//         setRefreshing(false);
//       }
//     },
//     [userMongoId, applyFilters, categorizeBooksByShelf, refreshing, debouncedQuery, statusKey, isReadStatus, isUnreadStatus]
//   );

//   // ✅ Recommendations
//   const normalizeRecoItems = useCallback((payload) => {
//     const raw =
//       payload?.recommendations ??
//       payload?.items ??
//       payload?.data ??
//       payload;

//     const items = Array.isArray(raw) ? raw : [];

//     const pickAuthors = (it) => {
//       const a = it?.authors ?? it?.author ?? it?.volumeInfo?.authors ?? it?.volumeInfo?.author;
//       if (Array.isArray(a)) return a.filter(Boolean).join(', ');
//       if (typeof a === 'string') return a;
//       return '';
//     };

//     const pickRating = (it) => {
//       const direct = it?.rating ?? it?.averageRating ?? it?.volumeInfo?.averageRating;
//       const n = Number(direct);
//       if (Number.isFinite(n)) return clamp(n, 0, 5);

//       const s = Number(it?.score);
//       if (Number.isFinite(s)) return clamp(s * 5, 0, 5);

//       return 0;
//     };

//     const pickPriceText = (it) => {
//       const p = it?.price || it?.saleInfo || null;

//       const retail = p?.retailPrice?.display || p?.retailPrice?.amount;
//       const list = p?.listPrice?.display || p?.listPrice?.amount;
//       const best = retail || list;

//       if (typeof best === 'string' && best.trim()) return best.trim();

//       if (typeof best === 'number' && Number.isFinite(best)) {
//         const cc = p?.retailPrice?.currencyCode || p?.listPrice?.currencyCode || 'BRL';
//         try {
//           return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: cc }).format(best);
//         } catch {
//           return `${cc} ${best.toFixed(2)}`;
//         }
//       }

//       if (p?.saleability === 'FOR_SALE') return 'À venda';
//       if (p?.saleability === 'FREE') return 'Grátis';

//       return '';
//     };

//     const pickBuyLink = (it) => it?.price?.buyLink || it?.buyLink || '';
//     const pickSaleability = (it) => it?.price?.saleability || it?.saleability || '';

//     return items
//       .filter(Boolean)
//       .slice(0, 12)
//       .map((it, idx) => ({
//         id: it?.googleId || it?._id || it?.id || `${idx}-${it?.title || 'reco'}`,
//         googleId: it?.googleId || it?.id || '',
//         title: it?.title || it?.volumeInfo?.title || 'Título',
//         author: pickAuthors(it) || 'Autor desconhecido',
//         coverUrl: toHttps(it?.thumbnail || it?.image_url || it?.volumeInfo?.imageLinks?.thumbnail || ''),
//         description: it?.description || it?.volumeInfo?.description || '',
//         rating: pickRating(it),

//         priceText: pickPriceText(it),
//         buyLink: pickBuyLink(it),
//         saleability: pickSaleability(it),

//         publishedDate: it?.publishedDate || it?.published_date || it?.volumeInfo?.publishedDate || '',
//         isbn: it?.isbn || '',
//         categories: Array.isArray(it?.categories)
//           ? it.categories
//           : Array.isArray(it?.volumeInfo?.categories)
//             ? it.volumeInfo.categories
//             : [],
//         reason: it?.reason || '',
//         score: Number(it?.score),

//         status: 'reco',
//         visibility: 'public',
//         currentPage: 0,
//         page_count: it?.page_count || it?.volumeInfo?.pageCount || 0,
//         loans: [],
//         prateleira: 'Indicações',
//       }));
//   }, []);

//   // ✅ refreshRecommendations com TTL + force
//   const refreshRecommendations = useCallback(
//     async ({ force = false } = {}) => {
//       if (!userMongoId) {
//         setRecoItems([]);
//         setRecommendationsError('');
//         setRecommendationsLoading(false);
//         return;
//       }

//       const now = Date.now();

//       // ✅ Cache baseado apenas no timestamp (cacheia inclusive resultado vazio)
//       const canUseRecoCache =
//         !force &&
//         lastRecoFetchRef.current > 0 &&
//         now - lastRecoFetchRef.current < RECO_TTL_MS;

//       if (canUseRecoCache) return;

//       setRecommendationsLoading(true);
//       setRecommendationsError('');

//       const url = `${API_BASE_URL}/recommendations/user/${encodeURIComponent(userMongoId)}?limit=40`;

//       try {
//         console.log('[Reco] GET:', url);

//         // ✅ timeout pra não ficar infinito
//         const res = await fetchWithTimeout(url, {}, 12000);

//         console.log('[Reco] status:', res.status);

//         if (!res.ok) throw new Error(`Falha ao carregar indicações (${res.status})`);

//         const data = await res.json();
//         const normalized = normalizeRecoItems(data);

//         setRecoItems(normalized);

//         // ✅ atualiza timestamp mesmo se vier vazio
//         lastRecoFetchRef.current = now;
//       } catch (e) {
//         console.warn('[Reco] erro/timeout:', e?.message || e);

//         // ✅ não trava a UI: considera "sem indicações"
//         setRecoItems([]);
//         setRecommendationsError('');

//         // ✅ evita refetch infinito em loop (cacheia o "vazio" por TTL)
//         lastRecoFetchRef.current = now;
//       } finally {
//         setRecommendationsLoading(false);
//       }
//     },
//     [userMongoId, normalizeRecoItems]
//   );

//   // ✅ Foco: só busca se precisar (TTL) / e permite "force refresh" via param
//   useFocusEffect(
//     useCallback(() => {
//       mounted.current = true;

//       const force = route.params?.refresh === true;

//       if (force) {
//         try {
//           navigation.setParams({ refresh: false });
//         } catch { }
//       }

//       fetchBooks({ force });

//       if (showRecoShelf) {
//         refreshRecommendations({ force });
//       }

//       return () => {
//         mounted.current = false;
//       };
//     }, [fetchBooks, refreshRecommendations, showRecoShelf, route.params?.refresh, navigation])
//   );

//   useEffect(() => {
//     if (!allSections.length) return;
//     const task = InteractionManager.runAfterInteractions(() => {
//       if (!mounted.current) return;
//       setSections(applyFilters(allSections, debouncedQuery));
//     });
//     return () => task.cancel();
//   }, [allSections, applyFilters, debouncedQuery]);

//   // ---------- Handlers ----------
//   const onToggleView = useCallback(() => setIsGridView((v) => !v), []);

//   // ✅ Pull-to-refresh agora força rede
//   const onRefresh = useCallback(() => {
//     setRefreshing(true);
//     fetchBooks({ force: true });
//     refreshRecommendations({ force: true });
//   }, [fetchBooks, refreshRecommendations]);

//   const onBookPress = useCallback(
//     async (book) => {
//       if (!book?.id) return;
//       if (book.coverUrl) {
//         try {
//           await Image.prefetch(book.coverUrl);
//         } catch { }
//       }
//       navigation.navigate('BooksView', { bookId: book.id });
//     },
//     [navigation]
//   );

//   const onRecommendationPress = useCallback(async (book) => {
//     if (!book) return;

//     if (book.coverUrl) {
//       try {
//         await Image.prefetch(book.coverUrl);
//       } catch { }
//     }

//     setSelectedReco(book);
//     setRecoModalVisible(true);
//   }, []);

//   const closeRecoModal = useCallback(() => {
//     setRecoModalVisible(false);
//     setSelectedReco(null);
//   }, []);

//   const goSearchFromReco = useCallback(() => {
//     const q = `${selectedReco?.title || ''} ${selectedReco?.author || ''}`.trim();
//     closeRecoModal();
//     if (q) navigation.navigate('SearchBooks', { initialQuery: q });
//   }, [selectedReco, closeRecoModal, navigation]);

//   const onBuyReco = useCallback(async () => {
//     const url = selectedReco?.buyLink;
//     if (!url) return;
//     try {
//       await Linking.openURL(url);
//     } catch { }
//   }, [selectedReco]);

//   const onEdit = useCallback(
//     (book) => {
//       navigation.navigate('EditBooks', { selectedBook: book });
//     },
//     [navigation]
//   );

//   // ✅ filtros (mutuamente exclusivos)
//   const filterAll = useCallback(() => {
//     setShowAllBooks(true);
//     setShowPrivateBooks(false);
//     setShowLoanedBooks(false);
//     setShowReadBooks(false);
//     setShowUnreadBooks(false);
//   }, []);
//   const filterPrivate = useCallback(() => {
//     setShowAllBooks(false);
//     setShowPrivateBooks(true);
//     setShowLoanedBooks(false);
//     setShowReadBooks(false);
//     setShowUnreadBooks(false);
//   }, []);
//   const filterLoaned = useCallback(() => {
//     setShowAllBooks(false);
//     setShowPrivateBooks(false);
//     setShowLoanedBooks(true);
//     setShowReadBooks(false);
//     setShowUnreadBooks(false);
//   }, []);
//   const filterRead = useCallback(() => {
//     setShowAllBooks(false);
//     setShowPrivateBooks(false);
//     setShowLoanedBooks(false);
//     setShowReadBooks(true);
//     setShowUnreadBooks(false);
//   }, []);
//   const filterUnread = useCallback(() => {
//     setShowAllBooks(false);
//     setShowPrivateBooks(false);
//     setShowLoanedBooks(false);
//     setShowReadBooks(false);
//     setShowUnreadBooks(true);
//   }, []);

//   const counts = useMemo(() => {
//     const sectionsSafe = Array.isArray(allSections) ? allSections : [];
//     const allBooksFlat = sectionsSafe.flatMap((s) => (Array.isArray(s?.books) ? s.books : []));

//     const total = allBooksFlat.length;
//     const priv = allBooksFlat.filter((b) => b.visibility === 'private').length;

//     const loan = allBooksFlat.filter(
//       (b) => Array.isArray(b.loans) && b.loans.some((l) => l?.status === 'Pendente')
//     ).length;

//     const read = allBooksFlat.filter((b) => statusKey(b?.status) !== 'lendo' && isReadStatus(b?.status)).length;
//     const unread = allBooksFlat.filter((b) => statusKey(b?.status) !== 'lendo' && isUnreadStatus(b?.status)).length;

//     return { total, priv, loan, read, unread };
//   }, [allSections, statusKey, isReadStatus, isUnreadStatus]);

//   const renderBookItem = useCallback(
//     ({ item }) =>
//       isGridView ? (
//         <BookCard
//           item={item}
//           onPress={onBookPress}
//           styles={styles}
//           textColorMuted={textMuted}
//           starColor={theme.primary}
//           emptyStarColor={theme.label}
//           barColor={theme.primary}
//           trackColor={theme.border}
//         />
//       ) : (
//         <BookRow
//           item={item}
//           onPress={onBookPress}
//           styles={styles}
//           textColorMuted={textMuted}
//           starColor={theme.primary}
//           emptyStarColor={theme.label}
//           barColor={theme.primary}
//           trackColor={theme.border}
//           chevronColor={textMuted}
//         />
//       ),
//     [isGridView, onBookPress, styles, textMuted, theme.primary, theme.border, theme.label]
//   );

//   // ✅ Seções + anúncio inserido no meio (rolável)
//   const sectionsWithAd = useMemo(() => {
//     if (!showAdShelf) return sections;
//     if (!Array.isArray(sections) || sections.length === 0) return sections;

//     const adItem = { __type: 'ad', id: 'ad-shelf-1', title: 'Patrocinado' };

//     // se já tiver, não duplica
//     if (sections.some((s) => s?.__type === 'ad')) return sections;

//     const copy = [...sections];
//     copy.splice(1, 0, adItem); // depois da primeira seção
//     return copy;
//   }, [sections, showAdShelf]);

//   const renderSection = useCallback(
//     ({ item, index }) => {
//       if (item?.__type === 'ad') {
//         return <AdShelf styles={styles} />;
//       }

//       return (
//         <View style={styles.section}>
//           <Text style={styles.sectionTitle}>{item.title}</Text>

//           <FlatList
//             key={`${item.title}-${index}-${isGridView}-${showAllBooks}-${showPrivateBooks}-${showLoanedBooks}-${showReadBooks}-${showUnreadBooks}-${debouncedQuery}`}
//             data={item.books}
//             renderItem={renderBookItem}
//             keyExtractor={(b) => String(b.id)}
//             horizontal={isGridView}
//             showsHorizontalScrollIndicator={false}
//             contentContainerStyle={isGridView ? styles.hList : undefined}
//             removeClippedSubviews={false}
//             initialNumToRender={6}
//             windowSize={10}
//             nestedScrollEnabled
//             scrollEnabled={isGridView}
//             getItemLayout={
//               isGridView ? (_, idx) => ({ length: 168, offset: 168 * idx, index: idx }) : undefined
//             }
//             extraData={{
//               isGridView,
//               showAllBooks,
//               showPrivateBooks,
//               showLoanedBooks,
//               showReadBooks,
//               showUnreadBooks,
//               debouncedQuery,
//             }}
//           />
//         </View>
//       );
//     },
//     [
//       styles,
//       isGridView,
//       showAllBooks,
//       showPrivateBooks,
//       showLoanedBooks,
//       showReadBooks,
//       showUnreadBooks,
//       debouncedQuery,
//       renderBookItem,
//     ]
//   );

//   // ---------- Estados de erro ----------
//   if (error) {
//     return (
//       <SafeAreaView style={[styles.container, { justifyContent: 'center' }]} edges={['left', 'right', 'bottom']}>
//         <Text style={styles.errorText}>{error}</Text>
//         <TouchableOpacity style={styles.retryBtn} onPress={() => fetchBooks({ force: true })}>
//           <Ionicons name="refresh" size={18} color={onPrimary} />
//           <Text style={styles.retryTxt}>Tentar novamente</Text>
//         </TouchableOpacity>
//       </SafeAreaView>
//     );
//   }

//   if (loading) {
//     return (
//       <SafeAreaView style={styles.loading} edges={['left', 'right', 'bottom']}>
//         <ActivityIndicator size="large" color={theme.primary} />
//         <Text style={styles.loadingText}>Carregando sua biblioteca…</Text>
//       </SafeAreaView>
//     );
//   }

//   const hasBooks = sections.length > 0;
//   const isDark = !!theme?.dark || theme?.mode === 'dark';
//   const barStyle = isDark ? 'light-content' : 'dark-content';

//   const recoCoverSrc =
//     selectedReco?.coverUrl && String(selectedReco.coverUrl).trim() !== ''
//       ? { uri: selectedReco.coverUrl }
//       : require('../../../assets/noImageAvailable.jpg');

//   const primaryRecoAction = selectedReco?.buyLink ? onBuyReco : goSearchFromReco;
//   const primaryRecoLabel = selectedReco?.buyLink ? 'Comprar' : 'Buscar';

//   return (
//     <SafeAreaView style={styles.container} edges={['left', 'right', 'bottom']}>
//       <StatusBar translucent backgroundColor="transparent" barStyle={barStyle} />

//       {/* Top bar (fixa) */}
//       <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
//         <TouchableOpacity
//           style={styles.iconBtn}
//           onPress={() => navigation.openDrawer()}
//           accessibilityLabel="Abrir menu"
//           hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
//         >
//           <MaterialIcons name="menu" size={26} color={onPrimary} />
//         </TouchableOpacity>

//         <Text style={styles.hello}>
//           Olá, <Text style={{ fontWeight: '800', color: onPrimary }}>{primeiro_nome}</Text>
//         </Text>

//         <TouchableOpacity
//           onPress={() => navigation.navigate('Profile')}
//           accessibilityLabel="Abrir perfil"
//           hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
//         >
//           <Image
//             source={
//               foto_perfil && foto_perfil.trim() !== ''
//                 ? { uri: foto_perfil }
//                 : require('../../../assets/perfilLendo.png')
//             }
//             style={styles.avatar}
//           />
//         </TouchableOpacity>
//       </View>

//       {/* ✅ FlatList principal (com anúncio no meio) */}
//       <FlatList
//         style={{ flex: 1 }}
//         data={sectionsWithAd}
//         renderItem={renderSection}
//         keyExtractor={(s, i) => (s?.__type === 'ad' ? s.id : `${s.title}::${i}`)}
//         contentContainerStyle={[
//           styles.listContent,
//           // se rodapé fixo estiver ligado, dá espaço pra ele
//           showAdFooter ? { paddingBottom: 24 + 60 } : null,
//         ]}
//         scrollIndicatorInsets={{ right: 1 }}
//         nestedScrollEnabled
//         keyboardShouldPersistTaps="handled"
//         refreshControl={
//           <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.primary} />
//         }
//         ListHeaderComponent={
//           <View>
//             {/* Header + toggle */}
//             <View style={styles.headerRow}>
//               <Text style={styles.headerTitle}>Minha Biblioteca</Text>
//               <TouchableOpacity style={styles.toggle} onPress={onToggleView} accessibilityLabel="Alternar visualização">
//                 <Ionicons name={isGridView ? 'list' : 'grid'} size={18} color={theme.text} />
//                 <Text style={styles.toggleTxt}>{isGridView ? 'Lista' : 'Grade'}</Text>
//               </TouchableOpacity>
//             </View>

//             {/* Busca */}
//             <View style={styles.searchWrap}>
//               <Ionicons name="search" size={18} color={textMuted} />
//               <TextInput
//                 value={searchQuery}
//                 onChangeText={setSearchQuery}
//                 placeholder="Buscar por livro ou prateleira…"
//                 placeholderTextColor={theme.label}
//                 style={styles.searchInput}
//                 returnKeyType="search"
//               />
//               {searchQuery.length > 0 && (
//                 <TouchableOpacity onPress={() => setSearchQuery('')} accessibilityLabel="Limpar busca">
//                   <Ionicons name="close-circle" size={18} color={theme.label} />
//                 </TouchableOpacity>
//               )}
//             </View>

//             {/* ✅ Filtros */}
//             {hasBooks && (
//               <View style={styles.filtersWrap}>
//                 <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filtersRow}>
//                   <Pressable
//                     onPress={filterAll}
//                     style={[styles.chip, showAllBooks && styles.chipActive]}
//                     accessibilityState={{ selected: showAllBooks }}
//                   >
//                     <Text style={[styles.chipTxt, showAllBooks && styles.chipTxtActive]}>Todos</Text>
//                     <View style={[styles.badge, showAllBooks && styles.badgeActive]}>
//                       <Text style={styles.badgeTxt}>{counts.total}</Text>
//                     </View>
//                   </Pressable>

//                   {hasLoanedBooks && (
//                     <Pressable
//                       onPress={filterLoaned}
//                       style={[styles.chip, showLoanedBooks && styles.chipActive]}
//                       accessibilityState={{ selected: showLoanedBooks }}
//                     >
//                       <Text style={[styles.chipTxt, showLoanedBooks && styles.chipTxtActive]}>Emprestados</Text>
//                       <View style={[styles.badge, showLoanedBooks && styles.badgeActive]}>
//                         <Text style={styles.badgeTxt}>{counts.loan}</Text>
//                       </View>
//                     </Pressable>
//                   )}

//                   {hasReadBooks && (
//                     <Pressable
//                       onPress={filterRead}
//                       style={[styles.chip, showReadBooks && styles.chipActive]}
//                       accessibilityState={{ selected: showReadBooks }}
//                     >
//                       <Text style={[styles.chipTxt, showReadBooks && styles.chipTxtActive]}>Lidos</Text>
//                       <View style={[styles.badge, showReadBooks && styles.badgeActive]}>
//                         <Text style={styles.badgeTxt}>{counts.read}</Text>
//                       </View>
//                     </Pressable>
//                   )}

//                   {hasUnreadBooks && (
//                     <Pressable
//                       onPress={filterUnread}
//                       style={[styles.chip, showUnreadBooks && styles.chipActive]}
//                       accessibilityState={{ selected: showUnreadBooks }}
//                     >
//                       <Text style={[styles.chipTxt, showUnreadBooks && styles.chipTxtActive]}>Não lidos</Text>
//                       <View style={[styles.badge, showUnreadBooks && styles.badgeActive]}>
//                         <Text style={styles.badgeTxt}>{counts.unread}</Text>
//                       </View>
//                     </Pressable>
//                   )}

//                   {hasPrivateBooks && (
//                     <Pressable
//                       onPress={filterPrivate}
//                       style={[styles.chip, showPrivateBooks && styles.chipActive]}
//                       accessibilityState={{ selected: showPrivateBooks }}
//                     >
//                       <Text style={[styles.chipTxt, showPrivateBooks && styles.chipTxtActive]}>Privados</Text>
//                       <View style={[styles.badge, showPrivateBooks && styles.badgeActive]}>
//                         <Text style={styles.badgeTxt}>{counts.priv}</Text>
//                       </View>
//                     </Pressable>
//                   )}
//                 </ScrollView>
//               </View>
//             )}

//             {/* ✅ Prateleira de indicações */}
//             {showRecoShelf && (
//               <View style={styles.recoSection}>
//                 <View style={styles.recoHeaderRow}>
//                   <Text style={styles.sectionTitle}>Indicações para você</Text>
//                   <TouchableOpacity
//                     style={styles.recoRefreshBtn}
//                     onPress={() => refreshRecommendations({ force: true }).catch(() => { })}
//                     accessibilityLabel="Atualizar indicações"
//                   >
//                     <Ionicons name="refresh" size={18} color={theme.text} />
//                   </TouchableOpacity>
//                 </View>

//                 {recommendationsLoading && (
//                   <View style={styles.recoLoadingRow}>
//                     <ActivityIndicator size="small" color={theme.primary} />
//                     <Text style={[styles.recoHint, { color: textMuted }]}>Carregando indicações…</Text>
//                   </View>
//                 )}

//                 {!recommendationsLoading && recoItems.length === 0 && (
//                   <Text style={[styles.recoHint, { color: textMuted }]}>
//                     Sem indicações no momento. Toque em atualizar.
//                   </Text>
//                 )}

//                 {!!recommendationsError && (
//                   <Text style={[styles.recoError, { color: theme.error || '#B91C1C', marginTop: 6 }]}>
//                     {recommendationsError}
//                   </Text>
//                 )}

//                 {!recommendationsLoading && recoItems.length > 0 && (
//                   <FlatList
//                     data={recoItems}
//                     horizontal
//                     nestedScrollEnabled
//                     showsHorizontalScrollIndicator={false}
//                     keyExtractor={(b) => String(b.id)}
//                     contentContainerStyle={styles.recoList}
//                     renderItem={({ item }) => (
//                       <BookCard
//                         item={item}
//                         onPress={onRecommendationPress}
//                         styles={styles}
//                         textColorMuted={textMuted}
//                         starColor={theme.primary}
//                         emptyStarColor={theme.label}
//                         barColor={theme.primary}
//                         trackColor={theme.border}
//                       />
//                     )}
//                   />
//                 )}
//               </View>
//             )}

//             {/* Sem resultados */}
//             {debouncedQuery.length > 0 && sections.length === 0 && (
//               <View style={{ paddingHorizontal: 16, paddingTop: 10 }}>
//                 <Text style={{ color: textMuted }}>
//                   Nenhum resultado para “{debouncedQuery}”. Tente outro termo.
//                 </Text>
//               </View>
//             )}

//             {/* Empty state */}
//             {!hasBooks && debouncedQuery.length === 0 && (
//               <View style={styles.emptyWrap}>
//                 <Image
//                   source={require('../../../assets/emptyLibrary.jpg')}
//                   style={styles.emptyImg}
//                   resizeMode="contain"
//                 />
//                 <Text style={styles.emptyHello}>👋 Olá, {nome_completo}!</Text>
//                 <Text style={styles.emptyTitle}>📚 Sua biblioteca está vazia</Text>
//                 <Text style={styles.emptyMsg}>
//                   Toque em “+” para adicionar seus primeiros livros e começar sua estante dos sonhos.
//                 </Text>
//                 <Text style={styles.emptyMsg}>
//                   Conecte-se com amigos e descubra novas leituras juntos! 🌟
//                 </Text>
//               </View>
//             )}
//           </View>
//         }
//         extraData={{
//           isGridView,
//           showAllBooks,
//           showPrivateBooks,
//           showLoanedBooks,
//           showReadBooks,
//           showUnreadBooks,
//           debouncedQuery,
//           recoItems,
//           recommendationsLoading,
//           recommendationsError,
//           showAdShelf,
//           showAdFooter,
//         }}
//       />

//       {/* ✅ Rodapé fixo (se quiser ligar) */}
//       {showAdFooter && <AdFooter styles={styles} />}

//       {/* ✅ Modal das Indicações */}
//       <Modal
//         transparent
//         visible={recoModalVisible}
//         animationType="fade"
//         onRequestClose={closeRecoModal}
//       >
//         <View style={styles.modalBackground}>
//           <Pressable style={styles.backdrop} onPress={closeRecoModal} />

//           <View style={styles.recoModalCard}>
//             <View style={styles.recoModalHeader}>
//               <Text style={styles.recoModalTitle} numberOfLines={2}>
//                 {selectedReco?.title || 'Livro'}
//               </Text>

//               <TouchableOpacity onPress={closeRecoModal} accessibilityLabel="Fechar modal">
//                 <Ionicons name="close" size={22} color={theme.text} />
//               </TouchableOpacity>
//             </View>

//             <View style={styles.recoModalTop}>
//               <Image source={recoCoverSrc} style={styles.recoModalCover} />

//               <View style={{ flex: 1, minWidth: 0 }}>
//                 <Text style={styles.recoModalAuthor} numberOfLines={2}>
//                   {selectedReco?.author || 'Autor desconhecido'}
//                 </Text>

//                 <Rating
//                   rating={selectedReco?.rating}
//                   color={theme.primary}
//                   emptyColor={theme.label}
//                 />

//                 {!!selectedReco?.publishedDate && (
//                   <Text style={[styles.recoMeta, { color: textMuted }]} numberOfLines={1}>
//                     Publicado: {selectedReco.publishedDate}
//                   </Text>
//                 )}

//                 {!!selectedReco?.isbn && (
//                   <Text style={[styles.recoMeta, { color: textMuted }]} numberOfLines={1}>
//                     ISBN: {selectedReco.isbn}
//                   </Text>
//                 )}
//               </View>
//             </View>

//             <View style={styles.recoModalBody}>
//               <ScrollView
//                 style={styles.recoModalScroll}
//                 contentContainerStyle={styles.recoModalScrollContent}
//                 showsVerticalScrollIndicator
//                 keyboardShouldPersistTaps="handled"
//               >
//                 {!!selectedReco?.reason && (
//                   <>
//                     <Text style={styles.recoSectionLabel}>Por que isso é para você</Text>
//                     <Text style={[styles.recoModalDesc, { color: theme.textSecondary }]}>
//                       {selectedReco.reason}
//                     </Text>
//                   </>
//                 )}

//                 <Text style={styles.recoSectionLabel}>Descrição</Text>
//                 <Text style={[styles.recoModalDesc, { color: theme.textSecondary }]}>
//                   {selectedReco?.description?.trim()
//                     ? selectedReco.description
//                     : 'Sem descrição disponível.'}
//                 </Text>
//               </ScrollView>
//             </View>

//             <View style={styles.recoModalActions}>
//               <TouchableOpacity
//                 style={[styles.recoActionBtn, { borderColor: theme.border }]}
//                 onPress={closeRecoModal}
//               >
//                 <Text style={[styles.recoActionTxt, { color: theme.text }]}>Fechar</Text>
//               </TouchableOpacity>

//               {/* Se quiser reativar:
//               <TouchableOpacity
//                 style={[styles.recoActionBtnPrimary, { backgroundColor: theme.primary }]}
//                 onPress={primaryRecoAction}
//               >
//                 <Text style={[styles.recoActionTxtPrimary, { color: onPrimary }]}>{primaryRecoLabel}</Text>
//               </TouchableOpacity>
//               */}
//             </View>
//           </View>
//         </View>
//       </Modal>

//       {/* Modal de notificações */}
//       <Modal
//         transparent
//         visible={notificationModalVisible}
//         animationType="fade"
//         onRequestClose={() => setNotificationModalVisible(false)}
//       >
//         <View style={styles.modalBackground}>
//           <View style={styles.modalCard}>
//             <Text style={styles.modalTitle}>Notificações</Text>
//             <FlatList
//               data={notifications}
//               keyExtractor={(_, i) => `n-${i}`}
//               renderItem={({ item }) => (
//                 <View style={styles.notifItem}>
//                   <Text style={styles.notifTitle}>{item.title}</Text>
//                   <Text style={styles.notifMsg}>{item.message}</Text>
//                 </View>
//               )}
//             />
//             <TouchableOpacity style={styles.closeBtn} onPress={() => setNotificationModalVisible(false)}>
//               <Text style={styles.closeTxt}>Fechar</Text>
//             </TouchableOpacity>
//           </View>
//         </View>
//       </Modal>

//       {/* Modal do livro */}
//       <ModalBook
//         modalVisible={bookModalVisible}
//         closeModal={() => setBookModalVisible(false)}
//         selectedBook={selectedBook}
//         onEdit={onEdit}
//         onDelete={() => fetchBooks({ force: true })}
//       />
//     </SafeAreaView>
//   );
// }

// // ---------- Estilos dinâmicos por tema ----------
// function mkStyles(t, onPrimary, recoCardHeight) {
//   return StyleSheet.create({
//     container: { flex: 1, backgroundColor: t.bg, paddingBottom: 50 },

//     topBar: {
//       backgroundColor: t.primary,
//       flexDirection: 'row',
//       alignItems: 'center',
//       paddingHorizontal: 14,
//       paddingBottom: 10,
//       gap: 12,
//       minHeight: 56,
//     },
//     iconBtn: { padding: 6, borderRadius: 10, backgroundColor: 'rgba(0,0,0,0.05)' },
//     hello: { flex: 1, textAlign: 'center', fontSize: 20, color: onPrimary, fontWeight: '600' },
//     avatar: {
//       width: 44,
//       height: 44,
//       borderRadius: 22,
//       backgroundColor: '#fff',
//       borderWidth: 1,
//       borderColor: '#fff',
//     },

//     headerRow: {
//       paddingHorizontal: 16,
//       paddingTop: 14,
//       paddingBottom: 6,
//       flexDirection: 'row',
//       alignItems: 'center',
//     },
//     headerTitle: { fontSize: 28, color: t.text, fontWeight: '800', flex: 1 },
//     toggle: {
//       flexDirection: 'row',
//       alignItems: 'center',
//       gap: 6,
//       backgroundColor: t.card,
//       paddingHorizontal: 12,
//       paddingVertical: 8,
//       borderRadius: 999,
//       borderWidth: 1,
//       borderColor: t.border,
//     },
//     toggleTxt: { color: t.text, fontWeight: '600' },

//     searchWrap: {
//       marginTop: 8,
//       marginHorizontal: 16,
//       marginBottom: 6,
//       flexDirection: 'row',
//       alignItems: 'center',
//       gap: 8,
//       backgroundColor: t.card,
//       borderWidth: 1,
//       borderColor: t.border,
//       borderRadius: 14,
//       paddingHorizontal: 12,
//       paddingVertical: 10,
//     },
//     searchInput: { flex: 1, fontSize: 14, color: t.text, paddingVertical: 0 },

//     filtersWrap: { paddingHorizontal: 16, paddingVertical: 8 },
//     filtersRow: { flexDirection: 'row', gap: 8, paddingRight: 16 },

//     chip: {
//       flexDirection: 'row',
//       alignItems: 'center',
//       gap: 8,
//       borderWidth: 1,
//       borderColor: t.border,
//       backgroundColor: t.card,
//       paddingHorizontal: 12,
//       paddingVertical: 8,
//       borderRadius: 999,
//     },
//     chipActive: { backgroundColor: t.primary, borderColor: t.primary },
//     chipTxt: { color: t.text, fontWeight: '600' },
//     chipTxtActive: { color: '#111827' },

//     badge: {
//       minWidth: 22,
//       height: 22,
//       borderRadius: 11,
//       paddingHorizontal: 6,
//       backgroundColor: t.border,
//       alignItems: 'center',
//       justifyContent: 'center',
//     },
//     badgeActive: { backgroundColor: '#111827' },
//     badgeTxt: { color: '#fff', fontSize: 12, fontWeight: '700' },

//     listContent: { paddingBottom: 24 },

//     section: { paddingHorizontal: 16, paddingTop: 14 },
//     sectionTitle: { fontSize: 20, fontWeight: '800', color: t.text, marginBottom: 10 },

//     hList: { paddingRight: 8 },

//     card: {
//       width: 132,
//       backgroundColor: t.card,
//       borderRadius: 16,
//       padding: 10,
//       marginRight: 12,
//       elevation: 3,
//       shadowColor: '#000',
//       shadowOpacity: 0.08,
//       shadowRadius: 8,
//       shadowOffset: { width: 0, height: 4 },
//       borderWidth: 1,
//       borderColor: t.border,
//     },
//     cardTitle: { fontSize: 12, fontWeight: '700', color: t.text },
//     cardAuthor: { fontSize: 11, marginTop: 2 },

//     row: {
//       backgroundColor: t.card,
//       borderRadius: 16,
//       padding: 12,
//       marginBottom: 10,
//       flexDirection: 'row',
//       gap: 12,
//       alignItems: 'center',
//       borderWidth: 1,
//       borderColor: t.border,
//     },
//     rowTitle: { fontSize: 14, fontWeight: '800', color: t.text },
//     rowAuthor: { fontSize: 12, marginTop: 2 },

//     // ✅ Recommendations
//     recoSection: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 4 },
//     recoHeaderRow: {
//       flexDirection: 'row',
//       alignItems: 'center',
//       justifyContent: 'space-between',
//       marginBottom: 8,
//     },
//     recoRefreshBtn: {
//       width: 38,
//       height: 38,
//       borderRadius: 12,
//       backgroundColor: t.card,
//       borderWidth: 1,
//       borderColor: t.border,
//       alignItems: 'center',
//       justifyContent: 'center',
//     },
//     recoList: { paddingRight: 8 },
//     recoLoadingRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
//     recoHint: { fontSize: 13, marginBottom: 6 },
//     recoError: { fontSize: 13, marginBottom: 6, fontWeight: '700' },

//     // ✅ Card do anúncio (seção)
//     adShelfCard: {
//       backgroundColor: t.card,
//       borderRadius: 16,
//       borderWidth: 1,
//       borderColor: t.border,
//       paddingVertical: 10,
//       alignItems: 'center',
//       justifyContent: 'center',
//       elevation: 2,
//       shadowColor: '#000',
//       shadowOpacity: 0.05,
//       shadowRadius: 6,
//       shadowOffset: { width: 0, height: 2 },
//     },

//     // ✅ Rodapé fixo do anúncio
//     adFooter: {
//       position: 'absolute',
//       left: 0,
//       right: 0,
//       bottom: 0,
//       paddingBottom: 8,
//       paddingTop: 8,
//       alignItems: 'center',
//       justifyContent: 'center',
//       backgroundColor: t.bg,
//       borderTopWidth: 1,
//       borderTopColor: t.border,
//     },

//     emptyWrap: { paddingHorizontal: 24, paddingTop: 30, alignItems: 'center' },
//     emptyImg: { width: 200, height: 200, marginBottom: 10 },
//     emptyHello: { fontSize: 20, fontWeight: '800', color: t.text, marginBottom: 6, textAlign: 'center' },
//     emptyTitle: { fontSize: 18, fontWeight: '700', color: t.text, marginBottom: 6, textAlign: 'center' },
//     emptyMsg: { fontSize: 14, color: t.textSecondary, textAlign: 'center', lineHeight: 20, marginBottom: 4 },

//     loading: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: t.bg },
//     loadingText: { marginTop: 12, fontSize: 16, color: t.text, fontWeight: '600' },

//     errorText: {
//       color: '#B91C1C',
//       textAlign: 'center',
//       fontSize: 16,
//       marginBottom: 12,
//       paddingHorizontal: 24,
//     },
//     retryBtn: {
//       alignSelf: 'center',
//       flexDirection: 'row',
//       gap: 8,
//       backgroundColor: t.primary,
//       paddingHorizontal: 14,
//       paddingVertical: 10,
//       borderRadius: 12,
//       borderWidth: 1,
//       borderColor: '#EAB308',
//     },
//     retryTxt: { color: onPrimary, fontWeight: '700' },

//     // Modal (geral)
//     modalBackground: {
//       flex: 1,
//       justifyContent: 'center',
//       alignItems: 'center',
//       backgroundColor: 'rgba(0,0,0,0.6)',
//       paddingHorizontal: 14,
//     },
//     backdrop: { ...StyleSheet.absoluteFillObject },

//     modalCard: {
//       width: '90%',
//       backgroundColor: t.card,
//       borderRadius: 20,
//       padding: 20,
//       elevation: 10,
//       borderWidth: 1,
//       borderColor: t.border,
//     },
//     modalTitle: { fontSize: 20, fontWeight: '800', color: t.text, marginBottom: 12, textAlign: 'center' },
//     notifItem: { marginVertical: 8, padding: 14, backgroundColor: t.bg, borderRadius: 12, borderWidth: 1, borderColor: t.border },
//     notifTitle: { fontWeight: '800', fontSize: 15, color: t.text, marginBottom: 4 },
//     notifMsg: { fontSize: 13, color: t.textSecondary },
//     closeBtn: { marginTop: 16, backgroundColor: t.primary, paddingVertical: 12, borderRadius: 12, alignItems: 'center' },
//     closeTxt: { fontSize: 16, fontWeight: '800', color: onPrimary },

//     // ✅ Modal das Indicações
//     recoModalCard: {
//       width: '100%',
//       maxWidth: 520,
//       height: recoCardHeight,
//       backgroundColor: t.card,
//       borderRadius: 22,
//       padding: 14,
//       borderWidth: 1,
//       borderColor: t.border,
//       elevation: 12,
//       overflow: 'hidden',
//     },

//     recoModalHeader: {
//       flexDirection: 'row',
//       alignItems: 'center',
//       justifyContent: 'space-between',
//       gap: 10,
//       paddingBottom: 10,
//     },
//     recoModalTitle: { flex: 1, fontSize: 18, fontWeight: '900', color: t.text },

//     recoModalTop: { flexDirection: 'row', gap: 12, paddingBottom: 10 },
//     recoModalCover: { width: 92, height: 132, borderRadius: 12, backgroundColor: '#EEE' },
//     recoModalAuthor: { fontSize: 14, fontWeight: '800', color: t.text },
//     recoMeta: { fontSize: 12, marginTop: 6 },

//     recoModalBody: { flex: 1, minHeight: 80, marginTop: 6 },
//     recoModalScroll: { flex: 1 },
//     recoModalScrollContent: { paddingBottom: 6, flexGrow: 1 },

//     recoSectionLabel: { fontSize: 13, fontWeight: '900', color: t.text, marginTop: 10, marginBottom: 4 },
//     recoModalDesc: { fontSize: 13, lineHeight: 18 },

//     recoModalActions: { flexDirection: 'row', gap: 10, marginTop: 12 },
//     recoActionBtn: {
//       flex: 1,
//       paddingVertical: 12,
//       borderRadius: 14,
//       borderWidth: 1,
//       alignItems: 'center',
//       justifyContent: 'center',
//       backgroundColor: t.bg,
//     },
//     recoActionTxt: { fontWeight: '800', fontSize: 14 },
//     recoActionBtnPrimary: {
//       flex: 1,
//       paddingVertical: 12,
//       borderRadius: 14,
//       alignItems: 'center',
//       justifyContent: 'center',
//     },
//     recoActionTxtPrimary: { fontWeight: '900', fontSize: 14 },

//     // ✅ wrappers para sobreposição
//     coverWrap: {
//       position: 'relative',
//       width: '100%',
//       height: 164,
//       borderRadius: 10,
//       overflow: 'hidden',
//       marginBottom: 8,
//       backgroundColor: '#EEE',
//     },
//     rowCoverWrap: {
//       position: 'relative',
//       width: 60,
//       height: 88,
//       borderRadius: 8,
//       overflow: 'hidden',
//       backgroundColor: '#EEE',
//     },

//     // ✅ a Image ocupa 100% do wrapper
//     cover: { width: '100%', height: '100%' },
//     rowCover: { width: '100%', height: '100%' },

//     // ✅ selo PDF
//     pdfBadge: {
//       position: 'absolute',
//       top: 8,
//       right: 8,
//       flexDirection: 'row',
//       alignItems: 'center',
//       gap: 4,
//       paddingHorizontal: 8,
//       paddingVertical: 4,
//       borderRadius: 999,
//       backgroundColor: 'rgba(0,0,0,0.55)',
//     },
//     pdfBadgeRow: {
//       position: 'absolute',
//       top: 6,
//       right: 6,
//       flexDirection: 'row',
//       alignItems: 'center',
//       gap: 4,
//       paddingHorizontal: 6,
//       paddingVertical: 3,
//       borderRadius: 999,
//       backgroundColor: 'rgba(0,0,0,0.55)',
//     },
//     pdfBadgeText: { color: '#fff', fontSize: 11, fontWeight: '900' },

//     // ✅ “marca d’água”
//     pdfWatermarkText: {
//       position: 'absolute',
//       left: -10,
//       top: 72,
//       transform: [{ rotate: '-20deg' }],
//       fontSize: 44,
//       fontWeight: '900',
//       color: (t?.dark || t?.mode === 'dark') ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.12)',
//     },
//     pdfWatermarkTextRow: {
//       position: 'absolute',
//       left: -8,
//       top: 40,
//       transform: [{ rotate: '-20deg' }],
//       fontSize: 26,
//       fontWeight: '900',
//       color: (t?.dark || t?.mode === 'dark') ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.12)',
//     },
//   });
// }
