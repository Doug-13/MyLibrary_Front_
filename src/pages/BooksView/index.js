// BooksView.js
import React, {
  useEffect,
  useState,
  useContext,
  useCallback,
  useMemo,
  useRef,
} from 'react';
import {
  View,
  Image,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Modal,
  StatusBar,
  KeyboardAvoidingView,
  Platform,
  Keyboard,
  Animated,
  Easing,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useRoute, useNavigation, useFocusEffect } from '@react-navigation/native';
import { RadioButton } from 'react-native-paper';
import LottieView from 'lottie-react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import IconCommunity from 'react-native-vector-icons/MaterialCommunityIcons';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { AuthContext } from '../../../context/AuthContext.js';
import { ThemeContext } from '../../../context/ThemeContext.js';
import { API_BASE_URL } from '../../config/api.js';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { BannerAdSize } from 'react-native-google-mobile-ads';
import AdBanner from '../../ads/AdBanner';
import ReadingJournal from './../Readingjournal';
import { t, getLocale } from '../../i18n';

import { ScreenHeader } from '../../components/ui';
import CelebrationModal from '../../components/CelebrationModal';
const RADIUS = 12;
const ELEV   = 2;

// ─── Utils ────────────────────────────────────────────────────────────────────
const normalizeStatus = (value) => {
  const raw   = String(value || '').trim().toLowerCase();
  const plain = raw.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (plain === 'lido')   return 'lido';
  if (plain === 'lendo')  return 'lendo';
  if (['nao lido','naolido','nao-lido','nao_lido'].includes(plain)) return 'não lido';
  return 'não lido';
};

const formatDateBR = (date) => {
  if (!date) return '';
  try {
    return new Intl.DateTimeFormat(getLocale()).format(date instanceof Date ? date : new Date(date));
  } catch {
    const d     = date instanceof Date ? date : new Date(date);
    const day   = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    return `${day}/${month}/${d.getFullYear()}`;
  }
};

const parseDateInputToDate = (value) => {
  if (!value) return new Date();
  if (value instanceof Date) return value;
  const str = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    const [y, m, d] = str.split('-').map(Number);
    return new Date(y, m - 1, d);
  }
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(str)) {
    const [d, m, y] = str.split('/').map(Number);
    return new Date(y, m - 1, d);
  }
  const parsed = new Date(str);
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
};

const toApiDate = (date) => {
  if (!date) return undefined;
  const d = date instanceof Date ? date : parseDateInputToDate(date);
  if (Number.isNaN(d.getTime())) return undefined;
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
};

// ─── Shell ────────────────────────────────────────────────────────────────────
const ScreenShell = React.memo(function ScreenShell({ children, theme, isDark }) {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.bg }} edges={['top']}>
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor={theme.bg}
        translucent={false}
      />
      <SafeAreaView style={{ flex: 1, backgroundColor: theme.bg }} edges={['left','right','bottom']}>
        {children}
      </SafeAreaView>
    </SafeAreaView>
  );
});

// Prateleira "Quero ler" = lista de desejos: o livro ainda NÃO está na estante do usuário
const WISHLIST_SHELF = 'Quero ler';
const shelfKey = (value) =>
  String(value || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const isWishlistShelf = (value) => shelfKey(value) === shelfKey(WISHLIST_SHELF);
const DEFAULT_SHELF = 'Outros';

const VISIBILITY_LABELS = { public: 'Público', private: 'Privado', friends: 'Amigos', hidden: 'Oculto' };

// ─── Tab bar ──────────────────────────────────────────────────────────────────
const TABS = [
  { key: 'details', label: 'Detalhes', icon: 'book-open-page-variant-outline' },
  { key: 'journal', label: 'Diário',   icon: 'notebook-edit-outline' },
];

function BookTabBar({ active, onChange, theme, isDark, journalCount }) {
  const indicatorAnim = useRef(new Animated.Value(0)).current;

  const switchTab = (key) => {
    onChange(key);
    Animated.spring(indicatorAnim, {
      toValue: key === 'details' ? 0 : 1,
      useNativeDriver: false,
      tension: 130,
      friction: 11,
    }).start();
  };

  const indicatorLeft = indicatorAnim.interpolate({
    inputRange:  [0, 1],
    outputRange: ['0%', '50%'],
  });

  return (
    <View style={[tabStyles.wrap, { backgroundColor: theme.card, borderColor: theme.border }]}>
      {/* Indicador deslizante */}
      <Animated.View
        style={[
          tabStyles.indicator,
          { left: indicatorLeft, backgroundColor: theme.primary },
        ]}
      />

      {TABS.map((tab) => {
        const isActive = active === tab.key;
        const color    = isActive ? '#111827' : theme.textSecondary;
        return (
          <TouchableOpacity
            key={tab.key}
            style={tabStyles.tab}
            onPress={() => switchTab(tab.key)}
            activeOpacity={0.8}
          >
            <IconCommunity name={tab.icon} size={16} color={color} />
            <Text style={[tabStyles.label, { color }, isActive && tabStyles.labelActive]}>
              {t(tab.label)}
            </Text>
            {/* Badge de contagem no Diário */}
            {tab.key === 'journal' && journalCount > 0 && (
              <View style={[tabStyles.badge, { backgroundColor: isActive ? '#11182720' : theme.border }]}>
                <Text style={[tabStyles.badgeText, { color }]}>{journalCount}</Text>
              </View>
            )}
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const tabStyles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    marginBottom: 12,
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden',
    height: 48,
    position: 'relative',
  },
  indicator: {
    position: 'absolute',
    top: 0, bottom: 0,
    width: '50%',
    borderRadius: 13,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    zIndex: 1,
  },
  label: { fontSize: 14, fontWeight: '700' },
  labelActive: { fontWeight: '900' },
  badge: {
    minWidth: 18, height: 18,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  badgeText: { fontSize: 10, fontWeight: '900' },
});

// ─────────────────────────────────────────────────────────────────────────────
// Tela principal
// ─────────────────────────────────────────────────────────────────────────────
const BooksView = () => {
  const route      = useRoute();
  const navigation = useNavigation();
  const insets     = useSafeAreaInsets();

  const { timeStamp, userMongoId }  = useContext(AuthContext);
  const { theme, navTheme } = useContext(ThemeContext);
  const isDark              = !!navTheme?.dark;
  const onPrimary           = '#111827';
  const { bookId }          = route.params;

  // ── Book state ────────────────────────────────────────────────────────────
  const [bookDetails, setBookDetails] = useState(null);
  const [loanDetails, setLoanDetails] = useState([]);
  const [loading, setLoading]         = useState(true);
  const [error, setError]             = useState(null);

  const [currentPage,      setCurrentPage]      = useState('');
  const [isLearn,          setIsLearn]          = useState('não lido');
  const [readingStartDate, setReadingStartDate] = useState('');
  const [readingEndDate,   setReadingEndDate]   = useState('');
  const [readingComment,   setReadingComment]   = useState('');
  const [review,           setReview]           = useState('');

  const [isModalVisible,     setModalVisible]      = useState(false);
  const [selectedLoanId,     setSelectedLoanId]    = useState(null);
  const [showFullDescription,setShowFullDescription] = useState(false);

  // ── Tab state ─────────────────────────────────────────────────────────────
  const [activeTab,    setActiveTab]    = useState('details');
  const [journalCount, setJournalCount] = useState(0); // badge do Diário

  // ── Atualizar progresso: carregando + mensagem de sucesso amigável ──────
  const [savingProgress, setSavingProgress] = useState(false);
  const [progressFeedback, setProgressFeedback] = useState(null); // { emoji, title, message }

  // ── Quero ler x Na prateleira ─────────────────────────────────────────────
  const [shelfModalVisible, setShelfModalVisible] = useState(false);
  const [shelves,           setShelves]           = useState([]);
  const [selectedShelf,     setSelectedShelf]     = useState('');
  const [newShelfName,      setNewShelfName]      = useState('');
  const [movingToShelf,     setMovingToShelf]     = useState(false);
  const [removing,          setRemoving]          = useState(false);

  const [showBanner] = useState(true);
  const bannerHeight = showBanner ? 60 : 0;

  const editingPageRef = useRef(false);
  const dirtyRef       = useRef({
    status: false, page: false, startDate: false,
    endDate: false, comment: false, review: false,
  });
  const firstLoadRef = useRef(true);
  const pageInputRef = useRef(null);

  const pendingLoans = useMemo(() => loanDetails.filter((l) => l.status === 'Pendente'), [loanDetails]);
  const isBookLoaned = pendingLoans.length > 0;

  // ── Fetch livro ───────────────────────────────────────────────────────────
  const fetchBookDetails = useCallback(async () => {
    try {
      if (firstLoadRef.current) setLoading(true);
      setError(null);
      const response = await fetch(`${API_BASE_URL}/books/${bookId}/loans`);
      if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
      const data = await response.json();

      setBookDetails(data.book);
      setLoanDetails(data.loans || []);

      if (!dirtyRef.current.status)
        setIsLearn(normalizeStatus(data.book?.status || 'não lido'));
      if (!dirtyRef.current.page && !editingPageRef.current)
        setCurrentPage(data.book?.currentPage != null ? String(data.book.currentPage) : '');
      if (!dirtyRef.current.startDate)
        setReadingStartDate(data.book?.readingStartDate ? toApiDate(data.book.readingStartDate) : '');
      if (!dirtyRef.current.endDate)
        setReadingEndDate(data.book?.readingEndDate ? toApiDate(data.book.readingEndDate) : '');
      if (!dirtyRef.current.comment)
        setReadingComment(String(data.book?.readingComment || ''));
      if (!dirtyRef.current.review)
        setReview(String(data.book?.review || ''));
    } catch {
      setError(t('Falha ao carregar os detalhes do livro'));
    } finally {
      if (firstLoadRef.current) { firstLoadRef.current = false; setLoading(false); }
    }
  }, [bookId]);

  useFocusEffect(
    useCallback(() => {
      dirtyRef.current = { status: false, page: false, startDate: false, endDate: false, comment: false, review: false };
      editingPageRef.current = false;
      fetchBookDetails();
      setShowFullDescription(false);
      return () => { editingPageRef.current = false; };
    }, [fetchBookDetails])
  );

  useEffect(() => {
    if (firstLoadRef.current) return;
    fetchBookDetails();
  }, [timeStamp, fetchBookDetails]);

  // ── Datas ─────────────────────────────────────────────────────────────────
  const openStartDatePicker = useCallback(() => {
    Keyboard.dismiss();
    DateTimePickerAndroid.open({
      value: parseDateInputToDate(readingStartDate), mode: 'date', is24Hour: true,
      onChange: (_, d) => { if (d) { dirtyRef.current.startDate = true; setReadingStartDate(toApiDate(d)); } },
    });
  }, [readingStartDate]);

  const openEndDatePicker = useCallback(() => {
    Keyboard.dismiss();
    DateTimePickerAndroid.open({
      value: parseDateInputToDate(readingEndDate), mode: 'date', is24Hour: true,
      onChange: (_, d) => { if (d) { dirtyRef.current.endDate = true; setReadingEndDate(toApiDate(d)); } },
    });
  }, [readingEndDate]);

  // ── Atualizar progresso ───────────────────────────────────────────────────
  const handleUpdateProgress = useCallback(async () => {
    if (savingProgress) return;
    const normalized = normalizeStatus(isLearn);
    let parsedPage   = parseInt(String(currentPage || '').trim(), 10);

    if ((normalized === 'lendo' || normalized === 'lido') && (isNaN(parsedPage) || parsedPage <= 0)) {
      alert(t('Por favor, insira um número válido para a página.')); return;
    }
    if (bookDetails?.page_count && Number.isFinite(parsedPage) && parsedPage > Number(bookDetails.page_count)) {
      alert(t('A página atual não pode ser maior que o total de páginas do livro.')); return;
    }

    let statusToSave = normalized;
    let pageToSave   = 0;
    if (normalized === 'lido') {
      statusToSave = 'lido';
      pageToSave   = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : Number(bookDetails?.page_count || 0);
    } else if (normalized === 'lendo') {
      statusToSave = 'lendo';
      pageToSave   = Number.isFinite(parsedPage) ? parsedPage : 0;
    }

    setSavingProgress(true);
    Keyboard.dismiss();
    try {
      const payload = {
        currentPage:      pageToSave,
        status:           statusToSave,
        readingStartDate: readingStartDate ? toApiDate(readingStartDate) : null,
        readingEndDate:   statusToSave === 'lido' && readingEndDate ? toApiDate(readingEndDate) : null,
        readingComment:   readingComment?.trim() || '',
        review:           statusToSave === 'lido' ? review?.trim() || '' : '',
      };

      const response = await fetch(`${API_BASE_URL}/reading-progress/book/${bookId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const raw  = await response.text();
      let data   = null;
      try { data = raw ? JSON.parse(raw) : null; } catch { data = null; }
      if (!response.ok) throw new Error(data?.message || data?.error || raw || t('Erro ao atualizar progresso'));

      const u = data;
      setBookDetails(u);
      setCurrentPage(String(u?.currentPage ?? pageToSave));
      setIsLearn(normalizeStatus(u?.status ?? statusToSave));
      setReadingStartDate(u?.readingStartDate ? toApiDate(u.readingStartDate) : '');
      setReadingEndDate(u?.readingEndDate ? toApiDate(u.readingEndDate) : '');
      setReadingComment(String(u?.readingComment || ''));
      setReview(String(u?.review || ''));
      dirtyRef.current = { status: false, page: false, startDate: false, endDate: false, comment: false, review: false };
      await fetchBookDetails();

      const savedStatus = normalizeStatus(u?.status ?? statusToSave);
      const savedPage   = Number(u?.currentPage ?? pageToSave) || 0;
      const totalPages  = Number(bookDetails?.page_count || u?.page_count || 0);
      if (savedStatus === 'lido') {
        setProgressFeedback({
          emoji: '🎉',
          title: t('Parabéns, você terminou!'),
          message: t('Que leitura! Que tal deixar sua resenha e escolher o próximo livro?'),
        });
      } else if (savedStatus === 'lendo' && totalPages > 0) {
        const pct = Math.min(100, Math.round((savedPage / totalPages) * 100));
        setProgressFeedback({
          emoji: '📖',
          title: t('Boa leitura!'),
          message: t('Você está na página {{page}} de {{total}} ({{pct}}%). Continue assim!', { page: savedPage, total: totalPages, pct }),
        });
      } else if (savedStatus === 'lendo') {
        setProgressFeedback({
          emoji: '📖',
          title: t('Boa leitura!'),
          message: t('Anotamos que você está na página {{page}}. Continue assim!', { page: savedPage }),
        });
      } else {
        setProgressFeedback({
          emoji: '👍',
          title: t('Tudo certo!'),
          message: t('Suas informações de leitura foram salvas.'),
        });
      }
    } catch (err) {
      alert(t('Erro ao atualizar progresso.\n{{error}}', { error: String(err?.message || err) }));
    } finally {
      setSavingProgress(false);
    }
  }, [savingProgress, bookId, currentPage, isLearn, readingStartDate, readingEndDate, readingComment, review, bookDetails, fetchBookDetails]);

  // ── Empréstimo ────────────────────────────────────────────────────────────
  const handleLoanOrReturn = useCallback(() => {
    if (!bookDetails) return;
    if (isBookLoaned) {
      const fp = pendingLoans[0];
      if (fp) { setSelectedLoanId(fp._id); setModalVisible(true); }
    } else {
      navigation.navigate('Loan', { bookId: bookDetails._id, title: bookDetails.title, imageUrl: bookDetails.image_url });
    }
  }, [bookDetails, isBookLoaned, pendingLoans, navigation]);

  const handleReturn = useCallback(async () => {
    if (!selectedLoanId) return;
    try {
      const response = await fetch(`${API_BASE_URL}/loans/${String(selectedLoanId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ status: 'Devolvido', returnedAt: new Date().toISOString() }),
      });
      const rawText = await response.text();
      let payload   = null;
      try { payload = rawText ? JSON.parse(rawText) : null; } catch {}
      if (!response.ok) throw new Error((payload?.message || payload?.error) || rawText || `HTTP ${response.status}`);
      setLoanDetails((prev) => prev.map((l) => l._id === selectedLoanId ? { ...l, status: 'Devolvido' } : l));
      setModalVisible(false);
      setSelectedLoanId(null);
      fetchBookDetails();
    } catch (error) {
      alert(t('Erro ao registrar devolução.\n{{error}}', { error: String(error?.message || error) }));
    }
  }, [selectedLoanId, fetchBookDetails]);

  const handleEditPress = useCallback(() => {
    if (!bookDetails) return;
    navigation.navigate('EditBooks', { bookId: bookDetails._id });
  }, [bookDetails, navigation]);

  // ── Quero ler → Adicionar à prateleira ───────────────────────────────────
  const isWishlist = isWishlistShelf(bookDetails?.prateleira);

  const openShelfModal = useCallback(async () => {
    setSelectedShelf('');
    setNewShelfName('');
    setShelfModalVisible(true);
    if (!userMongoId) return;
    try {
      const resp = await fetch(`${API_BASE_URL}/books/${userMongoId}/shelves`);
      const list = resp.ok ? await resp.json() : [];
      const clean = (Array.isArray(list) ? list : [])
        .map((s) => String(s || '').trim())
        .filter((s) => s && !isWishlistShelf(s) && shelfKey(s) !== 'indicacoes');
      if (!clean.some((s) => shelfKey(s) === shelfKey(DEFAULT_SHELF))) clean.push(DEFAULT_SHELF);
      setShelves(clean.sort((a, b) => a.localeCompare(b, getLocale())));
    } catch {
      setShelves([DEFAULT_SHELF]);
    }
  }, [userMongoId]);

  const handleMoveToShelf = useCallback(async () => {
    if (movingToShelf || !bookDetails?._id) return;
    const target = (newShelfName.trim() || selectedShelf || '').replace(/\s+/g, ' ').trim();
    if (!target) { Alert.alert(t('Atenção'), t('Escolha uma prateleira ou digite o nome de uma nova.')); return; }
    if (isWishlistShelf(target)) { Alert.alert(t('Atenção'), t('Escolha uma prateleira diferente de “Quero ler”.')); return; }
    setMovingToShelf(true);
    try {
      const resp = await fetch(`${API_BASE_URL}/books/${bookDetails._id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prateleira: target }),
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      setShelfModalVisible(false);
      await fetchBookDetails();
      setProgressFeedback({
        emoji: '📚',
        title: t('Livro na sua estante!'),
        message: t('Adicionado à prateleira “{{shelf}}”. Agora você pode registrar sua leitura.', { shelf: target }),
      });
    } catch (e) {
      Alert.alert(t('Erro'), t('Não foi possível adicionar à prateleira. Tente de novo.'));
    } finally {
      setMovingToShelf(false);
    }
  }, [movingToShelf, bookDetails, newShelfName, selectedShelf, fetchBookDetails]);

  // ── Remover (com confirmação) ─────────────────────────────────────────────
  const handleRemove = useCallback(() => {
    if (!bookDetails?._id || removing) return;
    const wish = isWishlistShelf(bookDetails.prateleira);
    Alert.alert(
      wish ? t('Remover de “Quero ler”?') : t('Remover da prateleira?'),
      wish
        ? t('“{{title}}” sairá da sua lista “Quero ler”.', { title: bookDetails.title })
        : t('“{{title}}” será removido da sua estante, junto com o progresso de leitura. Essa ação não pode ser desfeita.', { title: bookDetails.title }),
      [
        { text: t('Cancelar'), style: 'cancel' },
        {
          text: t('Remover'),
          style: 'destructive',
          onPress: async () => {
            setRemoving(true);
            try {
              const resp = await fetch(`${API_BASE_URL}/books/${bookDetails._id}`, { method: 'DELETE' });
              if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
              navigation.goBack();
            } catch {
              Alert.alert(t('Erro'), t('Não foi possível remover o livro. Tente de novo.'));
            } finally {
              setRemoving(false);
            }
          },
        },
      ],
      { cancelable: true }
    );
  }, [bookDetails, removing, navigation]);

  // ── Derivados ─────────────────────────────────────────────────────────────
  const softTile = isDark ? 'rgba(255,255,255,0.06)' : '#F1F5F9';
  const coverBg  = isDark ? '#1B1B1B' : '#F1F5F9';

  const descriptionPreview = bookDetails?.description
    ? bookDetails.description.length > 300
      ? `${bookDetails.description.substring(0, 300)}…`
      : bookDetails.description
    : t('Sem descrição disponível.');

  const isPdf = useMemo(() => {
    const fmt = String(bookDetails?.book_format || '').toLowerCase();
    return fmt === 'pdf' || (!!bookDetails?.pdf_url && String(bookDetails.pdf_url).trim().length > 0);
  }, [bookDetails]);

  const prettyPdfSize = useMemo(() => {
    const s = Number(bookDetails?.pdf_size);
    return (!s || Number.isNaN(s)) ? '' : `${(s / (1024 * 1024)).toFixed(2)} MB`;
  }, [bookDetails]);

  const goReadPdf = useCallback(() => {
    if (!bookDetails?.pdf_url) { alert(t('PDF indisponível.')); return; }
    navigation.navigate('PdfReader', {
      bookId:   bookDetails._id, title:    bookDetails.title,
      pdf_url:  bookDetails.pdf_url, pdf_name: bookDetails.pdf_name,
      pdf_size: bookDetails.pdf_size,
    });
  }, [navigation, bookDetails]);

  const TAB_BAR_GUARD       = 60;
  const fabBottom           = 24 + (insets.bottom || 0) + TAB_BAR_GUARD + bannerHeight + 40;
  const scrollBottomPadding = 24 + (insets.bottom || 0) + TAB_BAR_GUARD + bannerHeight + 110;

  // ── Loading / Error ───────────────────────────────────────────────────────
  if (loading) {
    return (
      <ScreenShell theme={theme} isDark={isDark}>
        <View style={[styles.loadingContainer, { backgroundColor: theme.bg }]}>
          <LottieView source={require('../../../assets/animation3.json')} autoPlay loop style={{ width: 200, height: 200 }} />
          <Text style={[styles.loadingText, { color: theme.textSecondary }]}>{t('Carregando livro, aguarde…')}</Text>
        </View>
      </ScreenShell>
    );
  }

  if (error) {
    return (
      <ScreenShell theme={theme} isDark={isDark}>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 }}>
          <Text style={{ color: theme.error }}>{error}</Text>
          <TouchableOpacity
            style={[styles.btn, { backgroundColor: theme.secondary, borderWidth: 1, borderColor: '#3B79E6', marginTop: 12 }]}
            onPress={fetchBookDetails}
          >
            <Text style={styles.btnText}>{t('Tentar novamente')}</Text>
          </TouchableOpacity>
        </View>
      </ScreenShell>
    );
  }

  if (!bookDetails) {
    return (
      <ScreenShell theme={theme} isDark={isDark}>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: theme.textSecondary }}>{t('Nenhum dado do livro.')}</Text>
        </View>
      </ScreenShell>
    );
  }

  // ── Render: livro em "Quero ler" (ainda não está na estante) ─────────────
  //    Mesmo formato do modal da página inicial: só informações + ações.
  if (isWishlist) {
    const avg = Number(bookDetails.api_average_rating || 0);
    const wishBottom = (insets.bottom || 0) + bannerHeight + 12;
    return (
      <ScreenShell theme={theme} isDark={isDark}>
        <ScreenHeader title={bookDetails.title || t('Detalhes do Livro')} />

        <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: wishBottom + 90 }]}>
          <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <View style={[styles.wishBadge, { backgroundColor: softTile, borderColor: theme.border }]}>
              <IconCommunity name="bookmark-outline" size={14} color={theme.text} />
              <Text style={[styles.wishBadgeTxt, { color: theme.text }]}>{t('Na sua lista “Quero ler”')}</Text>
            </View>

            <View style={styles.wishTop}>
              <Image
                source={
                  bookDetails.image_url && String(bookDetails.image_url).trim()
                    ? { uri: bookDetails.image_url }
                    : require('../../../assets/noImageAvailable.jpg')
                }
                style={[styles.wishCover, { backgroundColor: coverBg }]}
              />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[styles.wishTitle, { color: theme.text }]} numberOfLines={3}>{bookDetails.title}</Text>
                {!!bookDetails.author && (
                  <Text style={[styles.wishAuthor, { color: theme.text }]} numberOfLines={2}>{bookDetails.author}</Text>
                )}
                {avg > 0 && (
                  <View style={styles.wishStars}>
                    {[1, 2, 3, 4, 5].map((i) => (
                      <Icon
                        key={i}
                        name={avg >= i ? 'star' : avg >= i - 0.5 ? 'star-half' : 'star-border'}
                        size={18}
                        color={avg >= i - 0.5 ? theme.primary : theme.label}
                      />
                    ))}
                  </View>
                )}
                {!!bookDetails.publishedDate && bookDetails.publishedDate !== 'N/A' && (
                  <Text style={[styles.wishMeta, { color: theme.textSecondary }]} numberOfLines={1}>
                    {t('Publicado:')} {bookDetails.publishedDate}
                  </Text>
                )}
                {!!bookDetails.isbn && bookDetails.isbn !== 'N/A' && (
                  <Text style={[styles.wishMeta, { color: theme.textSecondary }]} numberOfLines={1}>ISBN: {bookDetails.isbn}</Text>
                )}
                {Number(bookDetails.page_count) > 0 && (
                  <Text style={[styles.wishMeta, { color: theme.textSecondary }]} numberOfLines={1}>
                    {t('Páginas')}: {bookDetails.page_count}
                  </Text>
                )}
              </View>
            </View>
          </View>

          <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('Descrição')}</Text>
            <Text style={[styles.bookDescription, { color: theme.textSecondary }]}>
              {showFullDescription ? bookDetails.description : descriptionPreview}
            </Text>
            {bookDetails.description && bookDetails.description.length > 300 && (
              <TouchableOpacity onPress={() => setShowFullDescription(!showFullDescription)} style={styles.linkBtn}>
                <Text style={[styles.linkBtnText, { color: theme.secondary }]}>
                  {showFullDescription ? t('Ver menos') : t('Ver mais')}
                </Text>
              </TouchableOpacity>
            )}
          </View>

          <Text style={[styles.wishHint, { color: theme.textSecondary }]}>
            {t('Já tem o livro ou começou a ler? Adicione à sua prateleira para registrar o progresso.')}
          </Text>
        </ScrollView>

        {/* Ações fixas no rodapé (como no modal da página inicial) */}
        <View style={[styles.wishActions, { bottom: wishBottom, backgroundColor: theme.bg }]}>
          <TouchableOpacity
            style={[styles.wishBtn, { borderColor: theme.border, backgroundColor: theme.card }]}
            onPress={handleRemove}
            disabled={removing}
            activeOpacity={0.85}
          >
            {removing
              ? <ActivityIndicator size="small" color={theme.text} />
              : <Text style={[styles.wishBtnTxt, { color: theme.text }]}>{t('Remover')}</Text>}
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.wishBtnPrimary, { backgroundColor: theme.primary }]}
            onPress={openShelfModal}
            activeOpacity={0.9}
          >
            <Text style={[styles.wishBtnTxtPrimary, { color: onPrimary }]}>{t('＋ Adicionar à prateleira')}</Text>
          </TouchableOpacity>
        </View>

        {showBanner && (
          <View style={[styles.adFixed, { paddingBottom: insets.bottom || 0 }]}>
            <AdBanner size={BannerAdSize.BANNER} />
          </View>
        )}

        {/* Escolher prateleira */}
        <Modal transparent animationType="fade" visible={shelfModalVisible} onRequestClose={() => setShelfModalVisible(false)}>
          <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <View style={styles.modalOverlay}>
              <View style={[styles.modalCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
                <Text style={[styles.modalTitle, { color: theme.text }]}>{t('Adicionar à prateleira')}</Text>
                <Text style={[styles.wishMeta, { color: theme.textSecondary, marginTop: 0, marginBottom: 10 }]}>
                  {t('Em qual prateleira você quer guardar este livro?')}
                </Text>

                <View style={styles.shelfChips}>
                  {shelves.map((s) => {
                    const active = !newShelfName.trim() && selectedShelf === s;
                    return (
                      <TouchableOpacity
                        key={s}
                        onPress={() => { setSelectedShelf(s); setNewShelfName(''); }}
                        style={[
                          styles.shelfChip,
                          { borderColor: active ? theme.primary : theme.border, backgroundColor: active ? theme.primary : softTile },
                        ]}
                      >
                        <Text style={{ fontWeight: '800', color: active ? onPrimary : theme.text }} numberOfLines={1}>{s}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <Text style={[styles.fieldLabel, { color: theme.text }]}>{t('Ou crie uma nova')}</Text>
                <TextInput
                  style={[styles.input, { borderColor: theme.border, backgroundColor: theme.card, color: theme.text }]}
                  placeholder={t('Nome da nova prateleira (ex.: Favoritos)')}
                  placeholderTextColor={theme.label}
                  value={newShelfName}
                  onChangeText={setNewShelfName}
                  selectionColor={theme.primary}
                />

                <View style={[styles.modalRow, { marginTop: 14 }]}>
                  <TouchableOpacity
                    style={[styles.btn, { backgroundColor: theme.card, borderWidth: 1, borderColor: theme.border, flex: 1 }]}
                    onPress={() => setShelfModalVisible(false)}
                  >
                    <Text style={{ fontWeight: '800', color: theme.text }}>{t('Cancelar')}</Text>
                  </TouchableOpacity>
                  <View style={{ width: 10 }} />
                  <TouchableOpacity
                    style={[styles.btn, { backgroundColor: theme.primary, flex: 1 }, movingToShelf && { opacity: 0.8 }]}
                    onPress={handleMoveToShelf}
                    disabled={movingToShelf}
                  >
                    {movingToShelf
                      ? <ActivityIndicator size="small" color={onPrimary} />
                      : <Text style={{ fontWeight: '900', color: onPrimary }}>{t('Adicionar')}</Text>}
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </KeyboardAvoidingView>
        </Modal>
      </ScreenShell>
    );
  }

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <ScreenShell theme={theme} isDark={isDark}>

      {/* Top bar */}
      <ScreenHeader
        title={bookDetails.title || t('Detalhes do Livro')}
        right={
          <TouchableOpacity onPress={handleEditPress} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Icon name="edit" size={22} color={theme.text} />
          </TouchableOpacity>
        }
      />

      {/* ── Tabs ── ficam dentro do ScrollView após a capa */}

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}
      >
        <ScrollView
          contentContainerStyle={[styles.scroll, { paddingBottom: scrollBottomPadding }]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'ios' ? 'on-drag' : 'none'}
        >

          {/* ── Capa — sempre visível, acima das abas ── */}
          <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <Image
              source={
                bookDetails.image_url && String(bookDetails.image_url).trim()
                  ? { uri: bookDetails.image_url }
                  : require('../../../assets/noImageAvailable.jpg')
              }
              style={[styles.bookImage, { backgroundColor: coverBg }]}
            />
            <Text style={[styles.bookTitle, { color: theme.text }]} numberOfLines={2}>{bookDetails.title}</Text>
            {!!bookDetails.author && (
              <Text style={[styles.bookAuthor, { color: theme.textSecondary }]} numberOfLines={1}>{bookDetails.author}</Text>
            )}
            <View style={styles.metaRow}>
              {!!bookDetails.genre && (
                <View style={[styles.chip, { backgroundColor: softTile, borderColor: theme.border }]}>
                  <Icon name="category" size={14} color={theme.text} />
                  <Text style={[styles.chipText, { color: theme.text }]} numberOfLines={1}>{bookDetails.genre}</Text>
                </View>
              )}
              {!!bookDetails.publisher && (
                <View style={[styles.chip, { backgroundColor: softTile, borderColor: theme.border }]}>
                  <Icon name="apartment" size={14} color={theme.text} />
                  <Text style={[styles.chipText, { color: theme.text }]} numberOfLines={1}>{bookDetails.publisher}</Text>
                </View>
              )}
            </View>
          </View>

          {/* ── Tab bar — abaixo da capa, dentro do scroll ── */}
          <BookTabBar
            active={activeTab}
            onChange={setActiveTab}
            theme={theme}
            isDark={isDark}
            journalCount={journalCount}
          />

          {/* ══════════════════════════════════════════
              ABA DETALHES
          ══════════════════════════════════════════ */}
          {activeTab === 'details' && (
            <>
              {/* Detalhes */}
              <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
                <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('Detalhes')}</Text>
                {[
                  { label: 'Prateleira',   val: bookDetails.prateleira },
                  { label: 'ISBN',         val: bookDetails.isbn },
                  { label: 'Publicado',    val: bookDetails.publishedDate },
                  { label: 'Páginas',      val: bookDetails.page_count != null ? String(bookDetails.page_count) : null },
                  { label: 'Visibilidade', val: bookDetails.visibility ? t(VISIBILITY_LABELS[bookDetails.visibility] || bookDetails.visibility) : null },
                ].map((row) => (
                  <View key={row.label} style={styles.kvRow}>
                    <Text style={[styles.kvKey, { color: theme.textSecondary }]}>{t(row.label)}</Text>
                    <Text style={[styles.kvVal, { color: theme.text }]} numberOfLines={1}>{row.val || '—'}</Text>
                  </View>
                ))}
                {!!bookDetails.notes && (
                  <View style={{ marginTop: 10 }}>
                    <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('Anotações')}</Text>
                    <Text style={[styles.bookDescription, { color: theme.textSecondary }]}>{bookDetails.notes}</Text>
                  </View>
                )}
              </View>

              {/* PDF */}
              {isPdf && (
                <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
                  <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('Arquivo')}</Text>
                  <View style={styles.fileRow}>
                    <View style={[styles.fileIcon, { backgroundColor: softTile, borderColor: theme.border }]}>
                      <Icon name="picture-as-pdf" size={20} color={theme.text} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: theme.text, fontWeight: '900' }} numberOfLines={1}>{bookDetails.pdf_name || t('PDF do livro')}</Text>
                      <Text style={{ color: theme.textSecondary, fontWeight: '700', marginTop: 2 }}>{prettyPdfSize || '—'}</Text>
                    </View>
                  </View>
                  <TouchableOpacity
                    style={[styles.btn, { backgroundColor: theme.secondary, borderWidth: 1, borderColor: '#3B79E6', marginTop: 12 }]}
                    onPress={goReadPdf}
                  >
                    <Text style={styles.btnText}>{t('Ler PDF')}</Text>
                  </TouchableOpacity>
                </View>
              )}

              {/* Descrição */}
              <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
                <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('Descrição')}</Text>
                <Text style={[styles.bookDescription, { color: theme.textSecondary }]}>
                  {showFullDescription ? bookDetails.description : descriptionPreview}
                </Text>
                {bookDetails.description && bookDetails.description.length > 300 && (
                  <TouchableOpacity onPress={() => setShowFullDescription(!showFullDescription)} style={styles.linkBtn}>
                    <Text style={[styles.linkBtnText, { color: theme.secondary }]}>
                      {showFullDescription ? t('Ver menos') : t('Ver mais')}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>

              {/* Empréstimo pendente */}
              {isBookLoaned && (
                <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
                  <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('Empréstimo (Pendente)')}</Text>
                  {pendingLoans.map((loan) => (
                    <View key={loan._id} style={styles.loanRow}>
                      <Icon name="person" size={16} color={theme.textSecondary} />
                      <Text style={[styles.loanText, { color: theme.textSecondary }]}>{t('Solicitante:')} {loan.borrowerName}</Text>
                      <Text style={[styles.loanText, { color: theme.textSecondary }]}>{t('Empréstimo:')} {new Date(loan.loanDate).toLocaleDateString(getLocale())}</Text>
                      <Text style={[styles.loanText, { color: theme.textSecondary }]}>{t('Devolução:')} {new Date(loan.returnDate).toLocaleDateString(getLocale())}</Text>
                      <View style={styles.badgeWarn}><Text style={styles.badgeWarnTxt}>{t(loan.status)}</Text></View>
                      <TouchableOpacity
                        style={[styles.btn, { backgroundColor: '#FF9800', borderWidth: 1, borderColor: '#E58D00', marginTop: 8 }]}
                        onPress={() => { setSelectedLoanId(loan._id); setModalVisible(true); }}
                      >
                        <Text style={styles.btnText}>{t('Registrar devolução')}</Text>
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              )}

              {/* Progresso da leitura */}
              <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
                <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('Progresso da leitura')}</Text>

                <View style={styles.radioGroup}>
                  {['lido', 'lendo', 'não lido'].map((opt) => (
                    <View key={opt} style={styles.radioItem}>
                      <RadioButton
                        value={opt}
                        status={normalizeStatus(isLearn) === opt ? 'checked' : 'unchecked'}
                        onPress={() => {
                          dirtyRef.current.status = true;
                          setIsLearn(opt);
                          if (opt === 'lendo') {
                            if (!readingStartDate) { dirtyRef.current.startDate = true; setReadingStartDate(toApiDate(new Date())); }
                            requestAnimationFrame(() => { pageInputRef.current?.focus?.(); });
                          }
                          if (opt === 'lido') {
                            const today = toApiDate(new Date());
                            if (!readingStartDate) { dirtyRef.current.startDate = true; setReadingStartDate(today); }
                            if (!readingEndDate)   { dirtyRef.current.endDate   = true; setReadingEndDate(today); }
                            if (!currentPage && Number(bookDetails?.page_count || 0) > 0) {
                              dirtyRef.current.page = true; setCurrentPage(String(bookDetails.page_count));
                            }
                          }
                          if (opt === 'não lido') {
                            dirtyRef.current.page = true; dirtyRef.current.startDate = true; dirtyRef.current.endDate = true;
                            setCurrentPage(''); setReadingStartDate(''); setReadingEndDate('');
                            Keyboard.dismiss();
                          }
                        }}
                        color={theme.primary}
                        uncheckedColor={theme.label}
                      />
                      <Text style={[styles.radioLabel, { color: theme.text }]}>
                        {opt === 'não lido' ? t('Não lido') : opt === 'lido' ? t('Lido') : t('Lendo')}
                      </Text>
                    </View>
                  ))}
                </View>

                {normalizeStatus(isLearn) === 'lendo' && (
                  <>
                    <Text style={[styles.fieldLabel, { color: theme.text }]}>{t('Data de início da leitura')}</Text>
                    <TouchableOpacity
                      style={[styles.inputFake, { borderColor: theme.border, backgroundColor: theme.card }]}
                      onPress={openStartDatePicker} activeOpacity={0.85}
                    >
                      <Icon name="calendar-month" size={18} color={theme.textSecondary} />
                      <Text style={[styles.inputFakeText, { color: readingStartDate ? theme.text : theme.label }]}>
                        {readingStartDate ? formatDateBR(readingStartDate) : t('Selecionar data')}
                      </Text>
                    </TouchableOpacity>
                  </>
                )}

                {normalizeStatus(isLearn) === 'lido' && (
                  <View style={styles.dateRow}>
                    <View style={styles.dateCol}>
                      <Text style={[styles.fieldLabel, { color: theme.text }]}>{t('Data de início')}</Text>
                      <TouchableOpacity
                        style={[styles.inputFake, { borderColor: theme.border, backgroundColor: theme.card }]}
                        onPress={openStartDatePicker} activeOpacity={0.85}
                      >
                        <Icon name="calendar-month" size={18} color={theme.textSecondary} />
                        <Text style={[styles.inputFakeText, { color: readingStartDate ? theme.text : theme.label }]}>
                          {readingStartDate ? formatDateBR(readingStartDate) : t('Selecionar')}
                        </Text>
                      </TouchableOpacity>
                    </View>
                    <View style={styles.dateCol}>
                      <Text style={[styles.fieldLabel, { color: theme.text }]}>{t('Data de conclusão')}</Text>
                      <TouchableOpacity
                        style={[styles.inputFake, { borderColor: theme.border, backgroundColor: theme.card }]}
                        onPress={openEndDatePicker} activeOpacity={0.85}
                      >
                        <Icon name="event" size={18} color={theme.textSecondary} />
                        <Text style={[styles.inputFakeText, { color: readingEndDate ? theme.text : theme.label }]}>
                          {readingEndDate ? formatDateBR(readingEndDate) : t('Selecionar')}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}

                {(normalizeStatus(isLearn) === 'lendo' || normalizeStatus(isLearn) === 'lido') && (
                  <>
                    <Text style={[styles.fieldLabel, { color: theme.text }]}>
                      {normalizeStatus(isLearn) === 'lido' ? t('Páginas lidas / página final') : t('Página atual')}
                    </Text>
                    <TextInput
                      ref={pageInputRef}
                      style={[styles.input, { borderColor: theme.border, backgroundColor: theme.card, color: theme.text }]}
                      placeholder={normalizeStatus(isLearn) === 'lido' ? t('Ex.: 320') : t('Ex.: 120')}
                      keyboardType={Platform.OS === 'ios' ? 'number-pad' : 'numeric'}
                      value={currentPage}
                      onFocus={() => { editingPageRef.current = true; }}
                      onBlur={() =>  { editingPageRef.current = false; }}
                      onChangeText={(txt) => {
                        dirtyRef.current.page = true;
                        setCurrentPage(String(txt || '').replace(/[^\d]/g, ''));
                      }}
                      placeholderTextColor={theme.label}
                      returnKeyType="done"
                      blurOnSubmit={false}
                      selectionColor={theme.primary}
                    />
                    <Text style={[styles.fieldLabel, { color: theme.text }]}>{t('Comentários sobre a leitura')}</Text>
                    <TextInput
                      style={[styles.input, styles.textArea, { borderColor: theme.border, backgroundColor: theme.card, color: theme.text }]}
                      placeholder={t('Escreva comentários, impressões ou observações')}
                      value={readingComment}
                      onChangeText={(txt) => { dirtyRef.current.comment = true; setReadingComment(txt); }}
                      placeholderTextColor={theme.label}
                      multiline textAlignVertical="top"
                    />
                  </>
                )}

                {normalizeStatus(isLearn) === 'lido' && (
                  <>
                    <Text style={[styles.fieldLabel, { color: theme.text }]}>{t('Resenha')}</Text>
                    <TextInput
                      style={[styles.input, styles.textArea, { borderColor: theme.border, backgroundColor: theme.card, color: theme.text }]}
                      placeholder={t('Escreva sua opinião sobre o livro')}
                      value={review}
                      onChangeText={(txt) => { dirtyRef.current.review = true; setReview(txt); }}
                      placeholderTextColor={theme.label}
                      multiline textAlignVertical="top"
                    />
                  </>
                )}

                <TouchableOpacity
                  style={[
                    styles.btn,
                    { backgroundColor: theme.secondary, borderWidth: 1, borderColor: '#3B79E6', marginTop: 12 },
                    savingProgress && { opacity: 0.8 },
                  ]}
                  onPress={handleUpdateProgress}
                  disabled={savingProgress}
                  accessibilityState={{ busy: savingProgress, disabled: savingProgress }}
                >
                  {savingProgress ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <ActivityIndicator size="small" color="#fff" />
                      <Text style={[styles.btnText, { marginLeft: 8 }]}>{t('Salvando seu progresso...')}</Text>
                    </View>
                  ) : (
                    <Text style={styles.btnText}>{t('Atualizar progresso')}</Text>
                  )}
                </TouchableOpacity>
              </View>

              {/* Remover da prateleira (pede confirmação) */}
              <TouchableOpacity
                style={[styles.removeBtn, { borderColor: theme.error || '#EF4444' }]}
                onPress={handleRemove}
                disabled={removing}
                activeOpacity={0.85}
              >
                {removing ? (
                  <ActivityIndicator size="small" color={theme.error || '#EF4444'} />
                ) : (
                  <>
                    <Icon name="delete-outline" size={18} color={theme.error || '#EF4444'} />
                    <Text style={[styles.removeBtnTxt, { color: theme.error || '#EF4444' }]}>{t('Remover da prateleira')}</Text>
                  </>
                )}
              </TouchableOpacity>
            </>
          )}

          {/* ══════════════════════════════════════════
              ABA DIÁRIO
          ══════════════════════════════════════════ */}
          {activeTab === 'journal' && (
            <ReadingJournal
              bookId={bookId}
              userId={userMongoId}
              theme={theme}
              isDark={isDark}
              API_BASE_URL={API_BASE_URL}
              onCountChange={setJournalCount}
            />
          )}

        </ScrollView>
      </KeyboardAvoidingView>

      {/* Banner AdMob */}
      {showBanner && (
        <View style={[styles.adFixed, { paddingBottom: insets.bottom || 0 }]}>
          <AdBanner
            size={BannerAdSize.BANNER}
            onAdLoaded={() => console.log('[AdMob] BooksView banner loaded')}
            onAdFailedToLoad={(e) => console.log('[AdMob] BooksView banner failed:', e)}
          />
        </View>
      )}

      {/* FAB Empréstimo */}
      <TouchableOpacity
        style={[
          styles.fab,
          {
            backgroundColor: theme.primary,
            borderColor: '#E9CC16',
            bottom: (insets.bottom || 0) + bannerHeight + 8,
          },
        ]}
        onPress={handleLoanOrReturn}
        activeOpacity={0.9}
      >
        <Icon name={isBookLoaned ? 'assignment-turned-in' : 'volunteer-activism'} size={22} color={onPrimary} />
        <Text style={[styles.fabText, { color: onPrimary }]}>{isBookLoaned ? t('Devolução') : t('Emprestar')}</Text>
      </TouchableOpacity>

      {/* Modal devolução */}
      <Modal transparent animationType="fade" visible={isModalVisible} onRequestClose={() => setModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <Text style={[styles.modalTitle, { color: theme.text }]}>{t('Confirmar devolução?')}</Text>
            <View style={styles.modalRow}>
              <TouchableOpacity
                style={[styles.btn, { backgroundColor: theme.secondary, borderWidth: 1, borderColor: '#3B79E6', flex: 1 }]}
                onPress={handleReturn}
              >
                <Text style={styles.btnText}>{t('Sim')}</Text>
              </TouchableOpacity>
              <View style={{ width: 10 }} />
              <TouchableOpacity
                style={[styles.btn, { backgroundColor: theme.card, borderWidth: 1, borderColor: theme.border, flex: 1 }]}
                onPress={() => setModalVisible(false)}
              >
                <Text style={{ fontWeight: '800', color: theme.text }}>{t('Cancelar')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Mensagem de sucesso ao atualizar o progresso */}
      <CelebrationModal
        visible={!!progressFeedback}
        theme={theme}
        {...(progressFeedback || {})}
        onClose={() => setProgressFeedback(null)}
      />
    </ScreenShell>
  );
};

export default BooksView;

const styles = StyleSheet.create({
  hero: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12, borderBottomWidth: 1 },
  heroRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  heroTitle: { fontSize: 17, fontWeight: '800', flex: 1, textAlign: 'center', marginHorizontal: 8 },
  scroll: { padding: 16 },
  card: {
    borderRadius: RADIUS, borderWidth: 1, padding: 14, marginBottom: 12,
    elevation: ELEV, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  bookImage: { width: '60%', height: 280, borderRadius: 10, alignSelf: 'center', marginBottom: 12, resizeMode: 'cover' },
  bookTitle:  { fontSize: 20, fontWeight: '800', textAlign: 'center' },
  bookAuthor: { fontSize: 14, textAlign: 'center', marginTop: 4 },
  metaRow: { flexDirection: 'row', gap: 8, justifyContent: 'center', flexWrap: 'wrap', marginTop: 10 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999 },
  chipText: { fontWeight: '700', fontSize: 12 },
  kvRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 },
  kvKey: { fontSize: 12, fontWeight: '800' },
  kvVal: { fontSize: 12, fontWeight: '900', maxWidth: '60%' },
  fileRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6 },
  fileIcon: { width: 40, height: 40, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  sectionTitle: { fontSize: 14, fontWeight: '800', marginBottom: 8 },
  bookDescription: { fontSize: 14, lineHeight: 22, textAlign: 'justify' },
  linkBtn: { marginTop: 6, alignSelf: 'center' },
  linkBtnText: { fontWeight: '800' },
  loanRow: { marginTop: 4 },
  loanText: { fontSize: 13, marginTop: 4 },
  badgeWarn: {
    alignSelf: 'flex-start', backgroundColor: '#FFF1D6',
    borderWidth: 1, borderColor: '#F6C87A',
    paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999, marginTop: 6,
  },
  badgeWarnTxt: { color: '#8A5A00', fontWeight: '800', fontSize: 11 },
  radioGroup: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', marginTop: 4 },
  radioItem:  { flexDirection: 'row', alignItems: 'center', marginRight: 16, marginBottom: 4 },
  radioLabel: { fontSize: 13 },
  fieldLabel: { marginTop: 12, marginBottom: 6, fontWeight: '800', fontSize: 13 },
  dateRow:    { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  dateCol:    { width: '48%' },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10 },
  inputFake: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },
  inputFakeText: { fontWeight: '700', fontSize: 14 },
  textArea: { minHeight: 110, lineHeight: 18, paddingTop: 12 },
  btn: {
    paddingVertical: 10, paddingHorizontal: 14, borderRadius: 12, alignItems: 'center',
    elevation: ELEV, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 6,
    shadowOffset: { width: 0, height: 4 },
  },
  btnText: { color: '#fff', fontWeight: '800' },

  // Remover da prateleira
  removeBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    borderWidth: 1, borderRadius: RADIUS, paddingVertical: 12, marginTop: 4, marginBottom: 12,
  },
  removeBtnTxt: { fontWeight: '800', fontSize: 14 },

  // Modo "Quero ler" (livro fora da estante)
  wishBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start',
    borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, marginBottom: 12,
  },
  wishBadgeTxt: { fontSize: 12, fontWeight: '800' },
  wishTop: { flexDirection: 'row', gap: 14 },
  wishCover: { width: 110, height: 160, borderRadius: 12 },
  wishTitle: { fontSize: 18, fontWeight: '900' },
  wishAuthor: { fontSize: 14, fontWeight: '800', marginTop: 6 },
  wishStars: { flexDirection: 'row', marginTop: 6 },
  wishMeta: { fontSize: 13, marginTop: 6 },
  wishHint: { fontSize: 13, textAlign: 'center', marginTop: 4, paddingHorizontal: 8 },
  wishActions: {
    position: 'absolute', left: 16, right: 16, flexDirection: 'row', gap: 10,
  },
  wishBtn: {
    flex: 1, paddingVertical: 14, borderRadius: 14, borderWidth: 1,
    alignItems: 'center', justifyContent: 'center',
  },
  wishBtnTxt: { fontWeight: '800', fontSize: 15 },
  wishBtnPrimary: {
    flex: 1.4, paddingVertical: 14, borderRadius: 14,
    alignItems: 'center', justifyContent: 'center',
  },
  wishBtnTxtPrimary: { fontWeight: '900', fontSize: 15 },
  shelfChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 6 },
  shelfChip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7, maxWidth: '100%' },
  fab: {
    position: 'absolute', right: 16,
    flexDirection: 'row', alignItems: 'center', gap: 8,
    borderWidth: 1, paddingHorizontal: 16, height: 48, borderRadius: 999,
    elevation: ELEV, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
  fabText: { fontWeight: '800' },
  adFixed: {
    position: 'absolute', left: 0, right: 0, bottom: 0,
    alignItems: 'center', justifyContent: 'center',
    paddingTop: 6, backgroundColor: 'transparent',
  },
  loadingContainer: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  loadingText: { marginTop: 10, fontSize: 16, textAlign: 'center', fontWeight: '500' },
  modalOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center', justifyContent: 'center',
  },
  modalCard: { width: '84%', borderRadius: RADIUS, borderWidth: 1, padding: 16 },
  modalTitle: { fontSize: 16, fontWeight: '800', textAlign: 'center', marginBottom: 12 },
  modalRow: { flexDirection: 'row', marginTop: 6 },
});