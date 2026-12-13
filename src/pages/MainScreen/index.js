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
  Alert,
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
import GenreOnboardingModal from '../../components/GenreOnboardingModal.js';
import HomeEngagementCard, { Cover } from '../../components/HomeEngagementCard.js';
import { redeemInviteCode } from '../InviteFriends/index.js';
import { fetchSimilarReaders } from '../../components/SimilarReaders.js';
import { track } from '../../service/analytics';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_BASE_URL } from '../../config/api.js';

import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ThemeContext } from '../../../context/ThemeContext.js';
import { useDarkMode } from '../../hooks/useDarkMode';

// ✅ AdMob
import {
  NativeAd,
  NativeAdView,
  NativeAsset,
  NativeAssetType,
  NativeMediaView,
  NativeMediaAspectRatio,
  NativeAdChoicesPlacement,
  NativeAdEventType,
} from 'react-native-google-mobile-ads';
import { AD_UNITS } from '../../ads/adUnits';
import { useAdsState, isAdFree } from '../../ads/adsManager';
import { t as tr, getLocale } from '../../i18n';

// Anúncio nativo só com consentimento resolvido, fora do período premiado e com bloco configurado.
function useNativeAdsEnabled() {
  const ads = useAdsState();
  return ads.ready && ads.canRequestAds && !isAdFree() && !!AD_UNITS.native;
}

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

// Converte a categoria do Google Books (inglês) para o gênero usado no app.
const GENRE_RULES = [
  [['science fiction', 'ficcao cientifica', 'ficção científica'], 'Ficção científica'],
  [['fantasy', 'fantasia'], 'Fantasia'],
  [['romance', 'love'], 'Romance'],
  [['thriller', 'suspense'], 'Suspense'],
  [['mystery', 'detective', 'mistério', 'misterio'], 'Mistério'],
  [['horror', 'terror'], 'Terror'],
  [['adventure', 'aventura'], 'Aventura'],
  [['biography', 'biografia'], 'Biografia'],
  [['history', 'história', 'historia'], 'História'],
  [['self-help', 'autoajuda', 'personal growth'], 'Autoajuda'],
  [['juvenile', 'infantil'], 'Infantil'],
  [['comics', 'graphic', 'mangá', 'manga'], 'HQ / Mangá'],
  [['religion', 'christian', 'religião', 'religiao'], 'Religião'],
  [['business', 'economics', 'negócios', 'negocios'], 'Negócios'],
  [['computers', 'technology', 'tecnologia'], 'Tecnologia'],
  [['education', 'educação', 'educacao'], 'Educação'],
  [['drama'], 'Drama'],
  [['nonfiction', 'não-ficção'], 'Não-ficção'],
  [['fiction', 'ficção', 'ficcao'], 'Ficção'],
];
const genreFromCategories = (cats = []) => {
  const txt = (Array.isArray(cats) ? cats : []).join(' ').toLowerCase();
  if (!txt) return 'Outro';
  for (const [keys, v] of GENRE_RULES) {
    if (keys.some((k) => txt.includes(k))) return v;
  }
  return 'Outro';
};

const genreOnboardingKey = (userId) => `mylibrary/genreOnboarding/${userId}`;
const GENRE_SKIP_DAYS = 7;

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
      accessibilityLabel={tr('Progresso de leitura {{pct}}%', { pct: Math.round(pct * 100) })}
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
    const isPdf = isPdfBook(item);

    return (
      <Pressable style={styles.card} onPress={() => onPress(item)}>
        {/* ✅ Capa com watermark */}
        <View style={styles.coverWrap}>
          <Cover book={item} style={styles.cover} fontSize={22} />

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

        {item.badge ? (
          <Text style={[styles.cardAuthor, { color: textColorMuted }]} numberOfLines={1}>
            {item.badge}
          </Text>
        ) : (
          <Rating rating={item.rating} color={starColor} emptyColor={emptyStarColor} />
        )}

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

// Card da vitrine (Indicações / Populares): capa 108x162, título, autor e nota.
// Com `rank`, vira item do ranking: número grande + capa 88x132.
const ShowcaseCard = memo(({ item, onPress, styles, mutedColor, starColor, emptyStarColor, rank }) => {
  if (rank) {
    return (
      <Pressable style={styles.topItem} onPress={() => onPress(item)}>
        <Text style={styles.topRank}>{rank}</Text>
        <View style={styles.topBody}>
          <Cover book={item} style={styles.topCover} fontSize={16} />
          <Text style={styles.showTitle} numberOfLines={1}>
            {item.title}
          </Text>
          <Text style={[styles.showAuthor, { color: mutedColor }]} numberOfLines={1}>
            {item.badge || item.author}
          </Text>
        </View>
      </Pressable>
    );
  }
  return (
    <Pressable style={styles.showCard} onPress={() => onPress(item)}>
      <Cover book={item} style={styles.showCover} fontSize={18} />
      <Text style={styles.showTitle} numberOfLines={1}>
        {item.title}
      </Text>
      <Text style={[styles.showAuthor, { color: mutedColor }]} numberOfLines={1}>
        {item.author}
      </Text>
      {item.badge ? (
        <Text style={[styles.showAuthor, { color: mutedColor }]} numberOfLines={1}>
          {item.badge}
        </Text>
      ) : (
        <Rating rating={item.rating} color={starColor} emptyColor={emptyStarColor} />
      )}
    </Pressable>
  );
});

const BookRow = memo(
  ({ item, onPress, styles, textColorMuted, starColor, emptyStarColor, barColor, trackColor, chevronColor }) => {
    const isPdf = isPdfBook(item);

    return (
      <Pressable style={styles.row} onPress={() => onPress(item)}>
        <View style={styles.rowCoverWrap}>
          <Cover book={item} style={styles.rowCover} fontSize={13} />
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
const AdShelf = memo(({ styles }) => {
  const enabled = useNativeAdsEnabled();
  if (!enabled) return null;
  return (
    <View style={styles.adSection}>
      <NativeAdvancedAd styles={styles} />
    </View>
  );
});

// ✅ Rodapé fixo (opcional)
const AdFooter = memo(({ styles }) => {
  const enabled = useNativeAdsEnabled();
  if (!enabled) return null;
  return (
    <View style={styles.adFooter}>
      <NativeAdvancedAd styles={styles} compact />
    </View>
  );
});

const NativeAdvancedAd = memo(({ styles, compact = false }) => {
  const { npa } = useAdsState();
  const [nativeAd, setNativeAd] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const nativeAdRef = useRef(null);

  const destroyNativeAd = useCallback(() => {
    try {
      if (nativeAdRef.current) {
        nativeAdRef.current.destroy();
      }
    } catch (e) {
      console.log('[AdMob][Native] destroy error:', e);
    } finally {
      nativeAdRef.current = null;
    }
  }, []);

  const loadNativeAd = useCallback(async () => {
    setLoading(true);
    setLoadError(null);

    destroyNativeAd();

    try {
      console.log('[AdMob][Native] __DEV__ =', __DEV__);
      console.log('[AdMob][Native] unitId =', AD_UNITS.native);

      const ad = await NativeAd.createForAdRequest(AD_UNITS.native, {
        requestNonPersonalizedAdsOnly: npa,
        aspectRatio: NativeMediaAspectRatio.LANDSCAPE,
        adChoicesPlacement: NativeAdChoicesPlacement.TOP_RIGHT,
        startVideoMuted: true,
      });

      nativeAdRef.current = ad;
      setNativeAd(ad);

      console.log('[AdMob][Native] loaded');
    } catch (error) {
      console.log('[AdMob][Native] failed:', JSON.stringify(error, null, 2));
      setNativeAd(null);
      setLoadError(error);
    } finally {
      setLoading(false);
    }
  }, [destroyNativeAd, npa]);

  useEffect(() => {
    let mounted = true;

    (async () => {
      try {
        const ad = await NativeAd.createForAdRequest(AD_UNITS.native, {
          requestNonPersonalizedAdsOnly: npa,
          aspectRatio: NativeMediaAspectRatio.LANDSCAPE,
          adChoicesPlacement: NativeAdChoicesPlacement.TOP_RIGHT,
          startVideoMuted: true,
        });

        if (!mounted) {
          try {
            ad.destroy();
          } catch { }
          return;
        }

        nativeAdRef.current = ad;
        setNativeAd(ad);
        setLoadError(null);
        console.log('[AdMob][Native] loaded');
      } catch (error) {
        if (!mounted) return;
        console.log('[AdMob][Native] failed:', JSON.stringify(error, null, 2));
        setNativeAd(null);
        setLoadError(error);
      } finally {
        if (mounted) setLoading(false);
      }
    })();

    return () => {
      mounted = false;
      destroyNativeAd();
    };
  }, [destroyNativeAd, npa]);

  useEffect(() => {
    if (!nativeAd) return;

    const clickedListener = nativeAd.addAdEventListener(
      NativeAdEventType.CLICKED,
      () => console.log('[AdMob][Native] clicked')
    );

    const impressionListener = nativeAd.addAdEventListener(
      NativeAdEventType.IMPRESSION,
      () => console.log('[AdMob][Native] impression')
    );

    return () => {
      clickedListener.remove();
      impressionListener.remove();
    };
  }, [nativeAd]);

  if (loading) {
    return (
      <View style={[styles.nativeAdCard, compact && styles.nativeAdCardCompact]}>
        <Text style={styles.nativeAdLoadingText}>{tr('Carregando anúncio…')}</Text>
      </View>
    );
  }

  // Sem anúncio (sem estoque ou erro): não ocupa espaço na tela.
  if (!nativeAd) return null;

  return (
    <NativeAdView
      nativeAd={nativeAd}
      style={[styles.nativeAdCard, compact && styles.nativeAdCardCompact]}
    >
      <Text style={styles.nativeAdBadge}>{tr('Publicidade')}</Text>

      <View style={styles.nativeAdHeader}>
        {nativeAd.icon ? (
          <NativeAsset assetType={NativeAssetType.ICON}>
            <Image source={{ uri: nativeAd.icon.url }} style={styles.nativeAdIcon} />
          </NativeAsset>
        ) : (
          <View style={styles.nativeAdIconFallback}>
            <Ionicons name="megaphone-outline" size={20} color="#fff" />
          </View>
        )}

        <View style={styles.nativeAdHeaderText}>
          <NativeAsset assetType={NativeAssetType.HEADLINE}>
            <Text
              style={styles.nativeAdHeadline}
              numberOfLines={compact ? 1 : 2}
            >
              {nativeAd.headline || tr('Publicidade')}
            </Text>
          </NativeAsset>

          {!!nativeAd.advertiser && (
            <NativeAsset assetType={NativeAssetType.ADVERTISER}>
              <Text style={styles.nativeAdAdvertiser} numberOfLines={1}>
                {nativeAd.advertiser}
              </Text>
            </NativeAsset>
          )}
        </View>
      </View>

      {!compact && (
        <NativeMediaView
          style={styles.nativeAdMedia}
          resizeMode="cover"
        />
      )}

      {!!nativeAd.body && (
        <NativeAsset assetType={NativeAssetType.BODY}>
          <Text
            style={styles.nativeAdBody}
            numberOfLines={compact ? 2 : 3}
          >
            {nativeAd.body}
          </Text>
        </NativeAsset>
      )}

      {!!nativeAd.cta && (
        <NativeAsset assetType={NativeAssetType.CTA}>
          <Text style={styles.nativeAdCta} numberOfLines={1}>
            {nativeAd.cta}
          </Text>
        </NativeAsset>
      )}
    </NativeAdView>
  );
});

// ---------- Tela ----------
export default function MainScreen() {
  const navigation = useNavigation();
  const route = useRoute();

  const {
    nome_completo,
    primeiro_nome,
    foto_perfil,
    userMongoId,
    timeStamp,
    generos_favoritos,
    updateProfile,
  } = useContext(AuthContext);

  const { theme } = useContext(ThemeContext);
  const isDark = useDarkMode();
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [activeTab, setActiveTab] = useState('home'); // 'home' | 'lib'
  const [summary, setSummary] = useState(null); // sequência e livros do ano (vem do HomeEngagementCard)
  useEffect(() => setAvatarFailed(false), [foto_perfil]);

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
  const [recoColdStart, setRecoColdStart] = useState(false);

  // ✅ tr('Populares no MyLibrary') (livros mais adicionados pelos leitores)
  const [communityItems, setCommunityItems] = useState([]);
  const lastCommunityFetchRef = useRef(0);

  // ✅ tr('Leitores com seus gostos') (sugestões de amizade)
  const [readerSuggestions, setReaderSuggestions] = useState([]);
  const lastReadersFetchRef = useRef(0);

  // ✅ Card de engajamento (streak/meta/primeiros passos): muda para recarregar
  const [engagementKey, setEngagementKey] = useState(0);
  const bumpEngagement = useCallback(() => setEngagementKey((k) => k + 1), []);

  // ✅ Onboarding de gêneros + "Quero ler" em 1 toque
  const [genreModalVisible, setGenreModalVisible] = useState(false);
  const [addingReco, setAddingReco] = useState(false);
  const [addedRecoMsg, setAddedRecoMsg] = useState('');
  const [addedRecoOk, setAddedRecoOk] = useState(false);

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
        setError(tr('Falha ao carregar os livros. Tente novamente.'));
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
  const normalizeRecoItems = useCallback((payload, { shuffle = false } = {}) => {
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
          return new Intl.NumberFormat(getLocale(), { style: 'currency', currency: cc }).format(best);
        } catch {
          return `${cc} ${best.toFixed(2)}`;
        }
      }

      if (p?.saleability === 'FOR_SALE') return tr('À venda');
      if (p?.saleability === 'FREE') return tr('Grátis');

      return '';
    };

    const pickBuyLink = (it) => it?.price?.buyLink || it?.buyLink || '';
    const pickSaleability = (it) => it?.price?.saleability || it?.saleability || '';

    // ✅ Varia a vitrine: sorteia 12 entre os 24 melhores a cada carregamento
    let pool = items.filter(Boolean);
    if (shuffle && pool.length > 12) {
      pool = pool.slice(0, 24);
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
    }

    return pool
      .slice(0, 12)
      .map((it, idx) => ({
        id: it?.googleId || it?._id || it?.id || `${idx}-${it?.title || 'reco'}`,
        googleId: it?.googleId || it?.id || '',
        title: it?.title || it?.volumeInfo?.title || tr('Título'),
        author: pickAuthors(it) || tr('Autor desconhecido'),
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
        badge: it?.source === 'community' && it?.readers ? tr('👥 {{count}} leitores', { count: it.readers }) : '',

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
        const normalized = normalizeRecoItems(data, { shuffle: true });

        setRecoItems(normalized);
        setRecoColdStart(!!data?.profile?.coldStart);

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

  // ✅ Populares da comunidade (não depende do Google, responde rápido)
  const refreshCommunity = useCallback(
    async ({ force = false } = {}) => {
      if (!userMongoId) {
        setCommunityItems([]);
        return;
      }
      const now = Date.now();
      if (!force && lastCommunityFetchRef.current > 0 && now - lastCommunityFetchRef.current < RECO_TTL_MS) return;
      lastCommunityFetchRef.current = now;

      try {
        const url = `${API_BASE_URL}/recommendations/user/${encodeURIComponent(userMongoId)}/community?limit=15`;
        const res = await fetchWithTimeout(url, {}, 8000);
        if (!res.ok) throw new Error(`community ${res.status}`);
        const data = await res.json();
        setCommunityItems(normalizeRecoItems({ items: data?.items || [] }));
      } catch (e) {
        console.warn('[Community] erro:', e?.message || e);
        setCommunityItems([]);
      }
    },
    [userMongoId, normalizeRecoItems]
  );

  // ✅ Onboarding: pergunta os gêneros favoritos na primeira abertura
  const hasFavoriteGenres = Array.isArray(generos_favoritos) && generos_favoritos.length > 0;

  useEffect(() => {
    if (loading || !userMongoId || hasFavoriteGenres) return;
    let alive = true;
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(genreOnboardingKey(userMongoId));
        if (raw === 'done') return;
        const skippedAt = Number(raw || 0);
        if (skippedAt && Date.now() - skippedAt < GENRE_SKIP_DAYS * 24 * 60 * 60 * 1000) return;
        if (alive) setGenreModalVisible(true);
      } catch { }
    })();
    return () => {
      alive = false;
    };
  }, [loading, userMongoId, hasFavoriteGenres]);

  const onSaveGenres = useCallback(
    async (genres, inviteCode) => {
      // updateProfile muda o timeStamp do contexto -> a Home recarrega as indicações
      await updateProfile({ generos_favoritos: genres });
      await AsyncStorage.setItem(genreOnboardingKey(userMongoId), 'done').catch(() => { });
      track('onboarding_genres_saved', { count: genres.length, genres: genres.slice(0, 5).join(',') });
      setGenreModalVisible(false);
      lastReadersFetchRef.current = 0;

      if (inviteCode) {
        try {
          const out = await redeemInviteCode(userMongoId, inviteCode);
          const name = String(out?.inviter?.nome_completo || tr('seu amigo')).split(' ')[0];
          Alert.alert(tr('Convite aceito! 🤝'), tr('Você e {{name}} agora se seguem. +{{xp}} XP', { name, xp: out?.xp || 25 }));
        } catch (e) {
          Alert.alert(tr('Código de convite'), tr('{{error}}\n\nVocê pode tentar de novo em Menu › Convidar amigos.', { error: e?.message || tr('Código inválido.') }));
        }
      }
      bumpEngagement();
    },
    [updateProfile, userMongoId, bumpEngagement]
  );

  const onSkipGenres = useCallback(() => {
    setGenreModalVisible(false);
    track('onboarding_genres_skipped');
    AsyncStorage.getItem(genreOnboardingKey(userMongoId))
      .then((v) => (v === 'done' ? null : AsyncStorage.setItem(genreOnboardingKey(userMongoId), String(Date.now()))))
      .catch(() => { });
  }, [userMongoId]);

  // ✅ Leitores com gostos parecidos (amigo de amigo ou mesmos gêneros)
  const refreshReaders = useCallback(
    async ({ force = false } = {}) => {
      if (!userMongoId) return;
      const now = Date.now();
      if (!force && lastReadersFetchRef.current > 0 && now - lastReadersFetchRef.current < RECO_TTL_MS) return;
      lastReadersFetchRef.current = now;
      try {
        const out = await fetchSimilarReaders(userMongoId, 12);
        const list = (out?.items || [])
          .filter((u) => u && !u.isFollowing && u._id !== userMongoId)
          .slice(0, 10);
        setReaderSuggestions(list);
      } catch (e) {
        setReaderSuggestions([]);
      }
    },
    [userMongoId]
  );

  // ✅ Ações do card de engajamento / primeiros passos
  const onEngagementAction = useCallback(
    (action) => {
      switch (action) {
        case 'genres':
          setGenreModalVisible(true);
          break;
        case 'add_book':
          navigation.navigate('SearchBooks');
          break;
        case 'library': {
          const first = allSections?.[0]?.books?.[0];
          if (first?.id) navigation.navigate('BooksView', { bookId: first.id });
          else navigation.navigate('AddBooks');
          break;
        }
        case 'find_friends':
          navigation.navigate('SearchFriends');
          break;
        case 'invite':
          track('invite_open', { from: 'home' });
          navigation.navigate('InviteFriends');
          break;
        case 'import':
          navigation.navigate('ImportGoodreads');
          break;
        default:
          break;
      }
    },
    [navigation, allSections]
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
        refreshCommunity({ force });
      }
      refreshReaders({ force });
      bumpEngagement();

      return () => {
        mounted.current = false;
      };
    }, [fetchBooks, refreshRecommendations, refreshCommunity, refreshReaders, bumpEngagement, showRecoShelf, route.params?.refresh, navigation])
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
      refreshCommunity({ force: true });
      bumpEngagement();
    }
  }, [timeStamp, fetchBooks, refreshRecommendations, refreshCommunity, bumpEngagement]);


  // ---------- Handlers ----------
  const onToggleView = useCallback(() => setIsGridView((v) => !v), []);

  // ✅ Pull-to-refresh agora força rede
  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchBooks({ force: true });
    refreshRecommendations({ force: true });
    refreshCommunity({ force: true });
    refreshReaders({ force: true });
    bumpEngagement();
  }, [fetchBooks, refreshRecommendations, refreshCommunity, refreshReaders, bumpEngagement]);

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

    setAddedRecoMsg('');
    setAddedRecoOk(false);
    setSelectedReco(book);
    setRecoModalVisible(true);
    track('reco_opened', { origin: String(book?.googleId || '').startsWith('community:') || book?.badge ? 'community' : 'reco' });
  }, []);

  const closeRecoModal = useCallback(() => {
    setRecoModalVisible(false);
    setSelectedReco(null);
    setAddedRecoMsg('');
    setAddedRecoOk(false);
  }, []);

  // ✅ "Quero ler": adiciona a indicação na estante com 1 toque (prateleira "Quero ler")
  const onAddRecoToLibrary = useCallback(async () => {
    const b = selectedReco;
    if (!b || !userMongoId || addingReco) return;
    setAddingReco(true);
    setAddedRecoMsg('');
    try {
      const payload = {
        title: b.title || 'Título Desconhecido',
        author: b.author && b.author !== tr('Autor desconhecido') ? b.author : 'Autor Desconhecido',
        isbn: b.isbn || 'N/A',
        publishedDate: b.publishedDate || 'N/A',
        description: b.description || 'Sem descrição',
        image_url: b.coverUrl || '',
        status: 'não lido',
        visibility: 'private',
        owner_id: userMongoId,
        prateleira: 'Quero ler',
        genre: genreFromCategories(b.categories),
        source: {
          provider: String(b.googleId || '').startsWith('community:') ? 'community' : 'google_books',
          volumeId: String(b.googleId || '').startsWith('community:') ? null : b.googleId || null,
          from: 'home_recommendation',
        },
      };
      if (b.page_count > 0) payload.page_count = b.page_count;

      const res = await fetchWithTimeout(
        `${API_BASE_URL}/books`,
        { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) },
        12000
      );
      if (!res.ok) throw new Error(`POST /books ${res.status}`);

      setAddedRecoOk(true);
      setAddedRecoMsg(tr('Adicionado na prateleira “Quero ler”! 🎉'));
      track('reco_quero_ler', { origin: b?.badge ? 'community' : 'reco', first_book: allSections.length === 0 ? 1 : 0 });
      if (allSections.length === 0) track('first_book_added', { via: 'quero_ler' });
      bumpEngagement();
      // tira das vitrines e atualiza a biblioteca
      setRecoItems((prev) => prev.filter((x) => x.id !== b.id));
      setCommunityItems((prev) => prev.filter((x) => x.id !== b.id));
      booksCacheRef.current = null;
      lastBooksFetchRef.current = 0;
      fetchBooks({ force: true });
    } catch (e) {
      console.warn('[Reco] quero ler erro:', e?.message || e);
      setAddedRecoMsg(tr('Não foi possível adicionar agora. Tente de novo.'));
    } finally {
      setAddingReco(false);
    }
  }, [selectedReco, userMongoId, addingReco, fetchBooks, allSections.length, bumpEngagement]);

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

    // se já tiver, não duplica
    if (sections.some((s) => s?.__type === 'ad')) return sections;

    // Depois da 1ª prateleira e, em estantes grandes, a cada 4 prateleiras (máx. 3 anúncios)
    const out = [];
    let ads = 0;
    sections.forEach((sec, i) => {
      out.push(sec);
      if ((i === 0 || i % 4 === 0) && ads < 3) {
        ads += 1;
        out.push({ __type: 'ad', id: `ad-shelf-${ads}`, title: 'Patrocinado' });
      }
    });
    return out;
  }, [sections, showAdShelf]);

  const renderSection = useCallback(
    ({ item, index }) => {
      if (item?.__type === 'ad') {
        return <AdShelf styles={styles} />;
      }

      return (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{tr(item.title)}</Text>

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
          <Text style={styles.retryTxt}>{tr('Tentar novamente')}</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  if (loading) {
    return (
      <SafeAreaView style={styles.loading} edges={['left', 'right', 'bottom']}>
        <ActivityIndicator size="large" color={theme.primary} />
        <Text style={styles.loadingText}>{tr('Carregando sua biblioteca…')}</Text>
      </SafeAreaView>
    );
  }

  const hasBooks = sections.length > 0;

  // ✅ "Populares" sem repetir o que já está em "Indicações" (quando o Google falha,
  // as indicações caem nos populares e as duas prateleiras ficavam iguais)
  const bookKey = (b) => `${String(b?.title || '').toLowerCase().trim()}|${String(b?.author || '').toLowerCase().trim()}`;
  const shownReco = new Set(recoItems.map(bookKey));
  const communityVisible = communityItems.filter((b) => !shownReco.has(bookKey(b)));
  const hour = new Date().getHours();
  const greeting = hour < 12 ? tr('Bom dia') : hour < 18 ? tr('Boa tarde') : tr('Boa noite');
  const summaryLine = summary
    ? `${summary.streak === 1 ? tr('1 dia seguido') : tr('{{count}} dias seguidos', { count: summary.streak })} · ${
        summary.goalTarget
          ? tr('{{done}}/{{target}} livros em {{year}}', { done: summary.completedThisYear, target: summary.goalTarget, year: summary.year })
          : tr('{{count}} lidos em {{year}}', { count: summary.completedThisYear, year: summary.year })
      }`
    : '';
  const hasPhoto = !!(foto_perfil && String(foto_perfil).trim() !== '' && !avatarFailed);
  const avatarInitial = String(primeiro_nome || nome_completo || '?').trim().charAt(0).toUpperCase() || '?';
  const barStyle = isDark ? 'light-content' : 'dark-content';

  // Indicações, populares e leitores ("Descobrir")
  const discoverSections = (
    <>
      {/* ✅ Prateleira de indicações */}
      {showRecoShelf && (
        <View style={styles.recoSection}>
          <View style={styles.recoHeaderRow}>
            <Text style={styles.showSectionTitle}>
              {allSections.length === 0 || recoColdStart ? tr('Para começar sua estante') : tr('Indicações para você')}
            </Text>
            <TouchableOpacity
              style={styles.recoRefreshBtn}
              onPress={() => refreshRecommendations({ force: true }).catch(() => { })}
              accessibilityLabel={tr('Atualizar indicações')}
            >
              <Ionicons name="refresh" size={18} color={theme.text} />
            </TouchableOpacity>
          </View>

          {recommendationsLoading && (
            <View style={styles.recoLoadingRow}>
              <ActivityIndicator size="small" color={theme.primary} />
              <Text style={[styles.recoHint, { color: textMuted }]}>{tr('Carregando indicações…')}</Text>
            </View>
          )}

          {!recommendationsLoading && recoItems.length === 0 && (
            <Text style={[styles.recoHint, { color: textMuted }]}>
              {tr('Sem indicações no momento. Toque em atualizar.')}
            </Text>
          )}

          {!recommendationsLoading && (recoColdStart || !hasFavoriteGenres) && (
            <TouchableOpacity style={styles.genreCta} onPress={() => setGenreModalVisible(true)}>
              <Ionicons name="sparkles" size={16} color={onPrimary} />
              <Text style={styles.genreCtaTxt}>
                {hasFavoriteGenres ? tr('Ajustar meus gêneros') : tr('Escolher meus gêneros favoritos')}
              </Text>
            </TouchableOpacity>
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
                <ShowcaseCard
                  item={item}
                  onPress={onRecommendationPress}
                  styles={styles}
                  mutedColor={textMuted}
                  starColor={theme.primary}
                  emptyStarColor={theme.label}
                />
              )}
            />
          )}
        </View>
      )}

      {/* Anúncio nativo no meio da vitrine */}
      {showAdShelf && <AdShelf styles={styles} />}

      {/* ✅ Populares no MyLibrary */}
      {showRecoShelf && communityVisible.length >= 3 && (
        <View style={styles.recoSection}>
          <View style={styles.recoHeaderRow}>
            <Text style={styles.showSectionTitle}>{tr('Populares no MyLibrary')}</Text>
          </View>
          <FlatList
            data={communityVisible}
            horizontal
            nestedScrollEnabled
            showsHorizontalScrollIndicator={false}
            keyExtractor={(b) => `c-${String(b.id)}`}
            contentContainerStyle={styles.recoList}
            renderItem={({ item, index }) => (
              <ShowcaseCard
                item={item}
                rank={index + 1}
                onPress={onRecommendationPress}
                styles={styles}
                mutedColor={textMuted}
              />
            )}
          />
        </View>
      )}

      {/* ✅ Leitores com seus gostos */}
      {readerSuggestions.length > 0 && (
        <View style={styles.recoSection}>
          <View style={styles.recoHeaderRow}>
            <Text style={styles.showSectionTitle}>{tr('Leitores com seus gostos')}</Text>
            <TouchableOpacity onPress={() => navigation.navigate('SearchFriends')}>
              <Text style={[styles.recoHint, { color: theme.text, fontWeight: '800' }]}>{tr('Ver mais')}</Text>
            </TouchableOpacity>
          </View>
          <FlatList
            data={readerSuggestions}
            horizontal
            nestedScrollEnabled
            showsHorizontalScrollIndicator={false}
            keyExtractor={(u) => `r-${u._id}`}
            contentContainerStyle={styles.recoList}
            renderItem={({ item }) => {
              const shared = Number(item.sharedGenresCount || 0);
              const mutual = Number(item.mutualFollowingCount || 0);
              const why = item.reason ? item.reason : mutual > 0 ? (mutual > 1 ? tr('{{count}} amigos em comum', { count: mutual }) : tr('1 amigo em comum')) : shared > 0 ? (shared > 1 ? tr('{{count}} gêneros em comum', { count: shared }) : tr('1 gênero em comum')) : tr('Leitor do MyLibrary');
              return (
                <Pressable
                  style={styles.readerBubble}
                  onPress={() => {
                    track('reader_suggestion_open');
                    navigation.navigate('FriendsProfile', { friendId: item._id });
                  }}
                  accessibilityLabel={`${item.nome_completo || item.username || tr('Leitor')}, ${why}`}
                >
                  <Image
                    source={item.foto_perfil ? { uri: item.foto_perfil } : require('../../../assets/perfilLendo.png')}
                    style={styles.readerRing}
                  />
                  <Text style={styles.readerName} numberOfLines={1}>
                    {String(item.nome_completo || item.username || tr('Leitor')).split(' ')[0]}
                  </Text>
                  <Text style={[styles.readerWhy, { color: textMuted }]} numberOfLines={2}>
                    {why}
                  </Text>
                </Pressable>
              );
            }}
          />
        </View>
      )}
    </>
  );

  const recoCoverSrc =
    selectedReco?.coverUrl && String(selectedReco.coverUrl).trim() !== ''
      ? { uri: selectedReco.coverUrl }
      : require('../../../assets/noImageAvailable.jpg');

  const primaryRecoAction = selectedReco?.buyLink ? onBuyReco : goSearchFromReco;
  const primaryRecoLabel = selectedReco?.buyLink ? tr('Comprar') : tr('Buscar');

  return (
    <SafeAreaView style={styles.container} edges={['left', 'right', 'bottom']}>
      <StatusBar translucent backgroundColor="transparent" barStyle={barStyle} />

      {/* Top bar (fixa): saudação limpa, sem faixa amarela */}
      <View style={[styles.topBar, { paddingTop: insets.top + 10 }]}>
        <TouchableOpacity
          style={styles.iconBtn}
          onPress={() => navigation.openDrawer()}
          accessibilityLabel={tr('Abrir menu')}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <MaterialIcons name="menu" size={24} color={theme.text} />
        </TouchableOpacity>

        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.hello} numberOfLines={1}>
            {tr('Olá, {{name}}', { name: primeiro_nome || '' })}
          </Text>
          <Text
            style={[styles.helloSub, summary?.atRisk && !summary?.readToday && { color: theme.error || '#B91C1C' }]}
            numberOfLines={1}
            onPress={summary?.openGoal}
          >
            {summary ? summaryLine : greeting}
          </Text>
        </View>

        <TouchableOpacity
          onPress={() => navigation.navigate('Profile')}
          accessibilityLabel={tr('Abrir perfil')}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          {hasPhoto ? (
            <Image source={{ uri: foto_perfil }} style={styles.avatar} onError={() => setAvatarFailed(true)} />
          ) : (
            <View style={[styles.avatar, styles.avatarFallback]}>
              <Text style={styles.avatarInitial}>{avatarInitial}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      {/* Abas: Início (vitrine) e Minha estante (gestão da biblioteca) */}
      <View style={styles.tabsRow} accessibilityRole="tablist">
        {[
          { key: 'home', label: tr('Início') },
          { key: 'lib', label: counts.total > 0 ? tr('Minha estante · {{count}}', { count: counts.total }) : tr('Minha estante') },
        ].map((tb) => {
          const on = activeTab === tb.key;
          return (
            <TouchableOpacity
              key={tb.key}
              style={[styles.tabBtn, on && styles.tabBtnOn]}
              onPress={() => setActiveTab(tb.key)}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
            >
              <Text style={[styles.tabTxt, on && styles.tabTxtOn]}>{tb.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* ✅ FlatList principal (com anúncio no meio) */}
      <FlatList
        style={{ flex: 1 }}
        data={activeTab === 'lib' ? sectionsWithAd : []}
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
            {activeTab === 'home' ? (
              <View>
                {/* Continuar lendo (destaque), primeiros passos e convite */}
                <HomeEngagementCard
                  userMongoId={userMongoId}
                  theme={theme}
                  refreshKey={`${engagementKey}-${timeStamp}`}
                  onAction={onEngagementAction}
                  hasBooks={allSections.length > 0}
                  onSummary={setSummary}
                />

                {/* Vitrine: indicações, populares e leitores */}
                <View style={styles.discoverWrap}>{discoverSections}</View>
              </View>
            ) : (
            <View>
            {/* Atalhos da estante */}
            <View style={styles.quickRow}>
              {[
                { key: 'add', icon: 'add', label: tr('Adicionar'), onPress: () => navigation.navigate('SearchBooks'), primary: true }, // mesmo fluxo do + da barra inferior
                { key: 'loans', icon: 'swap-horizontal', label: tr('Empréstimos'), onPress: () => navigation.navigate('LoanBooksList', { userMongoId }) },
                { key: 'stats', icon: 'stats-chart', label: tr('Estatísticas'), onPress: () => navigation.navigate('Estatisticas') },
                { key: 'import', icon: 'download-outline', label: tr('Importar'), onPress: () => navigation.navigate('ImportGoodreads') },
              ].map((a) => (
                <TouchableOpacity key={a.key} style={styles.quickBtn} onPress={a.onPress} accessibilityLabel={a.label}>
                  <View style={[styles.quickIcon, a.primary && styles.quickIconPrimary]}>
                    <Ionicons name={a.icon} size={18} color={a.primary ? onPrimary : theme.text} />
                  </View>
                  <Text style={styles.quickTxt} numberOfLines={1}>{a.label}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Busca + grade/lista */}
            <View style={styles.searchRow}>
            <View style={[styles.searchWrap, { flex: 1, marginTop: 0, marginBottom: 0, marginRight: 0 }]}>
              <Ionicons name="search" size={18} color={textMuted} />
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder={tr('Buscar por livro ou prateleira…')}
                placeholderTextColor={theme.label}
                style={styles.searchInput}
                returnKeyType="search"
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity onPress={() => setSearchQuery('')} accessibilityLabel={tr('Limpar busca')}>
                  <Ionicons name="close-circle" size={18} color={theme.label} />
                </TouchableOpacity>
              )}
            </View>
              <TouchableOpacity
                style={styles.toggle}
                onPress={onToggleView}
                accessibilityLabel={isGridView ? tr('Ver em lista') : tr('Ver em grade')}
              >
                <Ionicons name={isGridView ? 'list' : 'grid-outline'} size={18} color={theme.text} />
              </TouchableOpacity>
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
                    <Text style={[styles.chipTxt, showAllBooks && styles.chipTxtActive]}>{tr('Todos')}</Text>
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
                      <Text style={[styles.chipTxt, showLoanedBooks && styles.chipTxtActive]}>{tr('Emprestados')}</Text>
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
                      <Text style={[styles.chipTxt, showReadBooks && styles.chipTxtActive]}>{tr('Lidos')}</Text>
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
                      <Text style={[styles.chipTxt, showUnreadBooks && styles.chipTxtActive]}>{tr('Não lidos')}</Text>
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
                      <Text style={[styles.chipTxt, showPrivateBooks && styles.chipTxtActive]}>{tr('Privados')}</Text>
                      <View style={[styles.badge, showPrivateBooks && styles.badgeActive]}>
                        <Text style={styles.badgeTxt}>{counts.priv}</Text>
                      </View>
                    </Pressable>
                  )}
                </ScrollView>
              </View>
            )}

            {/* Sem resultados */}
            {debouncedQuery.length > 0 && sections.length === 0 && (
              <View style={{ paddingHorizontal: 16, paddingTop: 10 }}>
                <Text style={{ color: textMuted }}>
                  {tr('Nenhum resultado para “{{query}}”. Tente outro termo.', { query: debouncedQuery })}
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
                <Text style={styles.emptyHello}>{tr('👋 Olá, {{name}}!', { name: nome_completo })}</Text>
                <Text style={styles.emptyTitle}>{tr('📚 Sua biblioteca está vazia')}</Text>
                <Text style={styles.emptyMsg}>
                  {tr('Toque em um livro das indicações na aba Início e em “Quero ler” para começar, ou use o “+” para cadastrar um livro que você já tem.')}
                </Text>
                <TouchableOpacity onPress={() => navigation.navigate('ImportGoodreads')}>
                  <Text style={[styles.emptyMsg, { fontWeight: '800', color: theme.text }]}>
                    {tr('Já usa o Goodreads? Importe sua estante em 1 minuto ›')}
                  </Text>
                </TouchableOpacity>
              </View>
            )}
            {/* Biblioteca vazia não tem prateleira para o anúncio entrar no meio: mostra aqui */}
            {showAdShelf && !hasBooks && debouncedQuery.length === 0 && <AdShelf styles={styles} />}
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
          communityItems,
          readerSuggestions,
          engagementKey,
          recoColdStart,
          hasFavoriteGenres,
          recommendationsLoading,
          recommendationsError,
          showAdShelf,
          showAdFooter,
          activeTab,
          summary,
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
                {selectedReco?.title || tr('Livro')}
              </Text>

              <TouchableOpacity onPress={closeRecoModal} accessibilityLabel={tr('Fechar modal')}>
                <Ionicons name="close" size={22} color={theme.text} />
              </TouchableOpacity>
            </View>

            <View style={styles.recoModalTop}>
              <Image source={recoCoverSrc} style={styles.recoModalCover} />

              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.recoModalAuthor} numberOfLines={2}>
                  {selectedReco?.author || tr('Autor desconhecido')}
                </Text>

                <Rating
                  rating={selectedReco?.rating}
                  color={theme.primary}
                  emptyColor={theme.label}
                />

                {!!selectedReco?.publishedDate && (
                  <Text style={[styles.recoMeta, { color: textMuted }]} numberOfLines={1}>
                    {tr('Publicado:')} {selectedReco.publishedDate}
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
                    <Text style={styles.recoSectionLabel}>{tr('Por que isso é para você')}</Text>
                    <Text style={[styles.recoModalDesc, { color: theme.textSecondary }]}>
                      {selectedReco.reason}
                    </Text>
                  </>
                )}

                <Text style={styles.recoSectionLabel}>{tr('Descrição')}</Text>
                <Text style={[styles.recoModalDesc, { color: theme.textSecondary }]}>
                  {selectedReco?.description?.trim()
                    ? selectedReco.description
                    : tr('Sem descrição disponível.')}
                </Text>
              </ScrollView>
            </View>

            {!!addedRecoMsg && (
              <Text style={[styles.recoHint, { color: theme.text, textAlign: 'center', marginTop: 8 }]}>
                {addedRecoMsg}
              </Text>
            )}

            <View style={styles.recoModalActions}>
              <TouchableOpacity
                style={[styles.recoActionBtn, { borderColor: theme.border }]}
                onPress={closeRecoModal}
              >
                <Text style={[styles.recoActionTxt, { color: theme.text }]}>{tr('Fechar')}</Text>
              </TouchableOpacity>

              {addedRecoOk ? (
                <TouchableOpacity
                  style={[styles.recoActionBtnPrimary, { backgroundColor: theme.primary }]}
                  onPress={closeRecoModal}
                >
                  <Text style={[styles.recoActionTxtPrimary, { color: onPrimary }]}>{tr('Pronto ✓')}</Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={[styles.recoActionBtnPrimary, { backgroundColor: theme.primary }]}
                  onPress={onAddRecoToLibrary}
                  disabled={addingReco}
                  accessibilityLabel={tr('Adicionar à minha estante')}
                >
                  {addingReco ? (
                    <ActivityIndicator color={onPrimary} />
                  ) : (
                    <Text style={[styles.recoActionTxtPrimary, { color: onPrimary }]}>{tr('＋ Quero ler')}</Text>
                  )}
                </TouchableOpacity>
              )}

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
            <Text style={styles.modalTitle}>{tr('Notificações')}</Text>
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
              <Text style={styles.closeTxt}>{tr('Fechar')}</Text>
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

      {/* ✅ Onboarding de gêneros (1ª abertura) */}
      {genreModalVisible && (
        <GenreOnboardingModal
          visible={genreModalVisible}
          theme={theme}
          initialSelected={Array.isArray(generos_favoritos) ? generos_favoritos : []}
          onSave={onSaveGenres}
          showInviteField={allSections.length === 0}
          onSkip={onSkipGenres}
        />
      )}
    </SafeAreaView>
  );
}

// ---------- Estilos dinâmicos por tema ----------
function mkStyles(t, onPrimary, recoCardHeight) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: t.bg, paddingBottom: 50 },

    topBar: {
      backgroundColor: t.bg,
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 16,
      paddingBottom: 10,
      gap: 12,
      minHeight: 56,
    },
    iconBtn: {
      width: 44,
      height: 44,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: t.card,
      borderWidth: 1,
      borderColor: t.border,
    },
    helloSub: { fontSize: 13, color: t.textSecondary },
    hello: { fontSize: 22, color: t.text, fontWeight: '900' },
    avatar: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: t.border,
      borderWidth: 2,
      borderColor: t.primary,
    },
    avatarFallback: { alignItems: 'center', justifyContent: 'center', backgroundColor: t.primarySoft || t.card },
    avatarInitial: { fontSize: 18, fontWeight: '900', color: t.primaryText || t.text },
    discoverWrap: { marginTop: 8 },
    tabsRow: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingBottom: 10, backgroundColor: t.bg },
    tabBtn: {
      height: 38,
      paddingHorizontal: 16,
      borderRadius: 19,
      borderWidth: 1,
      borderColor: t.border,
      backgroundColor: t.card,
      alignItems: 'center',
      justifyContent: 'center',
    },
    tabBtnOn: { backgroundColor: t.chipOn || t.text, borderColor: t.chipOn || t.text },
    tabTxt: { fontSize: 13, fontWeight: '800', color: t.text },
    tabTxtOn: { color: t.onChipOn || t.bg },
    showSectionTitle: { fontSize: 20, fontWeight: '900', color: t.text },
    showCard: { width: 108, marginRight: 12 },
    showCover: { width: 108, height: 162, borderRadius: 8, backgroundColor: t.border },
    showTitle: { fontSize: 13, fontWeight: '800', color: t.text, marginTop: 8 },
    showAuthor: { fontSize: 12, marginTop: 1 },
    topItem: { flexDirection: 'row', alignItems: 'flex-end', marginRight: 8 },
    topRank: { fontSize: 64, lineHeight: 64, fontWeight: '900', color: t.label, marginRight: -8, zIndex: 0 },
    topBody: { width: 88, zIndex: 1 },
    topCover: { width: 88, height: 132, borderRadius: 8, backgroundColor: t.border },
    readerBubble: { width: 84, marginRight: 12, alignItems: 'center' },
    readerRing: { width: 60, height: 60, borderRadius: 30, borderWidth: 3, borderColor: t.primary, backgroundColor: t.border },
    quickRow: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingTop: 6 },
    quickBtn: {
      flex: 1,
      height: 68,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: t.border,
      backgroundColor: t.card,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
    },
    quickIcon: { width: 30, height: 30, borderRadius: 15, backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center' },
    quickIconPrimary: { backgroundColor: t.primary },
    quickTxt: { fontSize: 11, fontWeight: '700', color: t.text },
    searchRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12, marginRight: 16 },
    discoverLabel: {
      paddingHorizontal: 16,
      fontSize: 12,
      fontWeight: '800',
      letterSpacing: 1,
      textTransform: 'uppercase',
      color: t.textSecondary,
      marginBottom: 4,
    },

    headerRow: {
      paddingHorizontal: 16,
      paddingTop: 24,
      paddingBottom: 6,
      flexDirection: 'row',
      alignItems: 'center',
    },
    headerTitleWrap: { flex: 1, flexDirection: 'row', alignItems: 'baseline', gap: 8 },
    headerTitle: { fontSize: 20, color: t.text, fontWeight: '800' },
    headerCount: { fontSize: 13, color: t.textSecondary },
    toggle: {
      width: 40,
      height: 40,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: t.card,
      borderRadius: 12,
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
    chipTxtActive: { color: t.onPrimary || '#111827' },

    badge: {
      minWidth: 22,
      height: 22,
      borderRadius: 11,
      paddingHorizontal: 6,
      backgroundColor: t.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    badgeActive: { backgroundColor: t.onPrimary || '#111827' },
    badgeTxt: { color: '#fff', fontSize: 12, fontWeight: '700' },

    listContent: { paddingBottom: 24 },

    section: { paddingHorizontal: 16, paddingTop: 14 },
    sectionTitle: { fontSize: 18, fontWeight: '800', color: t.text, marginBottom: 10 },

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
    recoSection: { paddingHorizontal: 16, paddingTop: 22, paddingBottom: 4 },
    genreCta: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      gap: 6,
      backgroundColor: t.primary,
      borderRadius: 999,
      paddingHorizontal: 14,
      paddingVertical: 8,
      marginTop: 4,
      marginBottom: 6,
    },
    genreCtaTxt: { color: onPrimary, fontWeight: '800', fontSize: 13 },
    readerCard: {
      width: 130,
      marginRight: 12,
      padding: 12,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: t.border,
      backgroundColor: t.card,
      alignItems: 'center',
    },
    readerAvatar: { width: 64, height: 64, borderRadius: 32, backgroundColor: t.border },
    readerName: { marginTop: 8, fontWeight: '800', color: t.text, fontSize: 13, textAlign: 'center' },
    readerWhy: { fontSize: 11, textAlign: 'center', marginTop: 2, minHeight: 28 },
    readerBtn: { marginTop: 8, backgroundColor: t.primary, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5 },
    readerBtnTxt: { color: onPrimary, fontWeight: '900', fontSize: 12 },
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
    adSection: { paddingHorizontal: 16, paddingTop: 24 },

    // Card de anúncio no padrão (card comum: surface + borda, raio 16)
    nativeAdCard: {
      width: '100%',
      backgroundColor: t.surface || t.card,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: t.border,
      padding: 14,
      overflow: 'hidden',
    },

    nativeAdCardCompact: {
      marginHorizontal: 16,
      padding: 10,
    },

    nativeAdBadge: {
      alignSelf: 'flex-start',
      backgroundColor: t.surfaceAlt || t.border,
      color: t.textSecondary,
      fontSize: 11,
      fontWeight: '700',
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: 8,
      overflow: 'hidden',
      marginBottom: 10,
    },

    nativeAdHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      marginBottom: 10,
      paddingRight: 28,
    },

    nativeAdHeaderText: {
      flex: 1,
      minWidth: 0,
    },

    nativeAdIcon: {
      width: 48,
      height: 48,
      borderRadius: 12,
      backgroundColor: t.surfaceAlt || t.border,
    },

    nativeAdIconFallback: {
      width: 48,
      height: 48,
      borderRadius: 12,
      backgroundColor: t.ink || '#2D3436',
      alignItems: 'center',
      justifyContent: 'center',
    },

    nativeAdHeadline: {
      color: t.text,
      fontSize: 16,
      fontWeight: '800',
    },

    nativeAdAdvertiser: {
      color: t.textSecondary,
      fontSize: 12,
      marginTop: 2,
    },

    nativeAdMedia: {
      width: '100%',
      height: 180,
      borderRadius: 12,
      backgroundColor: t.surfaceAlt || t.border,
      marginBottom: 10,
    },

    nativeAdBody: {
      color: t.textSecondary,
      fontSize: 13,
      lineHeight: 18,
      marginBottom: 10,
    },

    // Botão principal do padrão: pílula amarela, 44 de altura
    nativeAdCta: {
      alignSelf: 'stretch',
      backgroundColor: t.primary,
      color: t.onPrimary || '#111827',
      fontSize: 14,
      fontWeight: '900',
      textAlign: 'center',
      height: 44,
      lineHeight: 44,
      paddingHorizontal: 20,
      borderRadius: 22,
      overflow: 'hidden',
    },

    nativeAdLoadingText: {
      color: t.textSecondary,
      fontSize: 13,
      textAlign: 'center',
    },

    nativeAdErrorText: {
      color: t.textSecondary,
      fontSize: 13,
      textAlign: 'center',
    },

    nativeReloadBtn: {
      alignSelf: 'center',
      marginTop: 10,
      backgroundColor: t.primary,
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderRadius: 12,
    },

    nativeReloadBtnText: {
      color: '#111827',
      fontWeight: '800',
      fontSize: 13,
    },
  });
}

