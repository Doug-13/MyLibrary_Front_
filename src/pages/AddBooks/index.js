// AddBooks.js
import React, { useState, useEffect, useContext, useCallback, useMemo, useRef } from 'react';
import {
  Text,
  TextInput,
  StyleSheet,
  Alert,
  View,
  TouchableOpacity,
  Image,
  ScrollView,
  BackHandler,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  useWindowDimensions,
  AppState,
  InteractionManager,
  Keyboard,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { useForm, Controller } from 'react-hook-form';
import { Picker } from '@react-native-picker/picker';
import { RadioButton } from 'react-native-paper';
import Icon from 'react-native-vector-icons/MaterialIcons';
import axios from 'axios';
import { useNavigation, useRoute, useFocusEffect, useIsFocused } from '@react-navigation/native';

import { AuthContext } from '../../../context/AuthContext.js';
import { ThemeContext } from '../../../context/ThemeContext.js';
import { API_BASE_URL } from '../../config/api.js';
import { withGoogleBooksKey } from '../../config/googleBooks';

// ✅ Picker + Viewer (mesma família react-native-documents)
import { pick, types, keepLocalCopy, isErrorWithCode, errorCodes } from '@react-native-documents/picker';
import { viewDocument } from '@react-native-documents/viewer';

// ✅ Date picker Android
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';

// ✅ Firebase Storage
import storage from '@react-native-firebase/storage';

// ✅ AdMob
import { BannerAdSize } from 'react-native-google-mobile-ads';
import AdBanner from '../../ads/AdBanner';
import { maybeShowInterstitial } from '../../ads/adsManager';
import { t as tr, getLocale } from '../../i18n';

const ELEV = 2;

const BOOK_TYPES = [
  'Ficção',
  'Não-ficção',
  'Aventura',
  'Terror',
  'Romance',
  'Fantasia',
  'Ficção científica',
  'Mistério',
  'Suspense',
  'Drama',
  'Biografia',
  'História',
  'Autoajuda',
  'Infantil',
  'HQ / Mangá',
  'Religião',
  'Negócios',
  'Tecnologia',
  'Educação',
  'Outro',
];

const safeJsonParse = (val) => {
  if (typeof val !== 'string') return val;
  try {
    return JSON.parse(val);
  } catch {
    return val;
  }
};

const normalizeHttps = (url) => {
  if (!url) return '';
  const u = String(url).trim();
  return u.startsWith('http://') ? u.replace('http://', 'https://') : u;
};

const pickBestThumbnail = (imageLinks) => {
  if (!imageLinks) return '';
  return (
    imageLinks.extraLarge ||
    imageLinks.large ||
    imageLinks.medium ||
    imageLinks.small ||
    imageLinks.thumbnail ||
    imageLinks.smallThumbnail ||
    ''
  );
};

const resolveIsbn = (industryIdentifiers = []) => {
  if (!Array.isArray(industryIdentifiers) || industryIdentifiers.length === 0) return 'N/A';
  const isbn13 = industryIdentifiers.find((x) => x?.type === 'ISBN_13')?.identifier;
  const isbn10 = industryIdentifiers.find((x) => x?.type === 'ISBN_10')?.identifier;
  const first = industryIdentifiers[0]?.identifier;
  return isbn13 || isbn10 || first || 'N/A';
};

const digitsToInt = (val) => {
  const n = parseInt(String(val ?? '').replace(/[^\d]/g, ''), 10);
  return Number.isFinite(n) ? n : 0;
};

const mapApiCategoryToType = (cats = []) => {
  const txt = String(cats?.[0] || '').toLowerCase();

  const rules = [
    { k: ['fiction', 'ficção'], v: 'Ficção' },
    { k: ['nonfiction', 'não-ficção', 'nao-ficcao'], v: 'Não-ficção' },
    { k: ['horror', 'terror'], v: 'Terror' },
    { k: ['romance', 'love'], v: 'Romance' },
    { k: ['fantasy', 'fantasia'], v: 'Fantasia' },
    { k: ['science fiction', 'sci-fi', 'ficção científica'], v: 'Ficção científica' },
    { k: ['mystery', 'mistério'], v: 'Mistério' },
    { k: ['thriller', 'suspense'], v: 'Suspense' },
    { k: ['adventure', 'aventura'], v: 'Aventura' },
    { k: ['biography', 'biografia'], v: 'Biografia' },
    { k: ['history', 'história'], v: 'História' },
    { k: ['self-help', 'autoajuda'], v: 'Autoajuda' },
    { k: ['children', 'infantil'], v: 'Infantil' },
    { k: ['manga', 'comic', 'hq'], v: 'HQ / Mangá' },
    { k: ['religion', 'religião'], v: 'Religião' },
    { k: ['business', 'negócios'], v: 'Negócios' },
    { k: ['technology', 'tecnologia'], v: 'Tecnologia' },
    { k: ['education', 'educação'], v: 'Educação' },
  ];

  for (const r of rules) {
    if (r.k.some((kk) => txt.includes(kk))) return r.v;
  }
  return '';
};

const decodeHtmlEntities = (input = '') => {
  const str = String(input);

  const named = {
    amp: '&',
    lt: '<',
    gt: '>',
    quot: '"',
    apos: "'",
    nbsp: ' ',
  };

  return str.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (m, code) => {
    if (code[0] === '#') {
      const hex = code[1]?.toLowerCase() === 'x';
      const num = parseInt(hex ? code.slice(2) : code.slice(1), hex ? 16 : 10);
      if (!Number.isFinite(num)) return m;
      try {
        return String.fromCodePoint(num);
      } catch {
        return m;
      }
    }
    return named[code] ?? m;
  });
};

const htmlToText = (html = '') => {
  let txt = String(html || '');
  txt = txt.replace(/<br\s*\/?>/gi, '\n');
  txt = txt.replace(/<\/p>/gi, '\n');
  txt = txt.replace(/<p[^>]*>/gi, '');
  txt = txt.replace(/<li[^>]*>/gi, '• ');
  txt = txt.replace(/<\/li>/gi, '\n');
  txt = txt.replace(/<\/?(ul|ol)[^>]*>/gi, '');
  txt = txt.replace(/<[^>]+>/g, '');
  txt = decodeHtmlEntities(txt);
  txt = txt.replace(/\u00a0/g, ' ');
  txt = txt.replace(/[ \t]+\n/g, '\n');
  txt = txt.replace(/\n{3,}/g, '\n\n');
  return txt.trim();
};

// ✅ NORMALIZADOR: aceita vários formatos e retorna {id, selfLink, volumeInfo}
const normalizeAnyBookPayloadToVolume = (payloadRaw) => {
  let payload = safeJsonParse(payloadRaw);
  if (!payload) return null;

  if (payload?.book) payload = payload.book;
  if (payload?.data) payload = payload.data;

  if (Array.isArray(payload?.items) && payload.items.length) {
    const first = payload.items.find((x) => x?.volumeInfo) || payload.items[0];
    payload = first;
  }

  if (Array.isArray(payload) && payload.length) {
    const first = payload.find((x) => x?.volumeInfo) || payload[0];
    payload = first;
  }

  const looksLikeVolumeInfo =
    payload?.title || payload?.authors || payload?.imageLinks || payload?.industryIdentifiers;

  if (!payload?.volumeInfo && looksLikeVolumeInfo) {
    payload = { id: null, selfLink: null, volumeInfo: payload };
  }

  if (!payload?.volumeInfo) return null;
  return payload;
};

// ✅ imagem com fallback + log
const normalizeCoverUrl = (u) => {
  let s = (u ?? '').toString().trim();
  if (!s) return '';
  if (s.startsWith('http://')) s = 'https://' + s.slice(7);
  return encodeURI(s);
};

const CoverImage = React.memo(({ uri, style, labelColor }) => {
  const [failed, setFailed] = useState(false);
  const normalized = useMemo(() => normalizeCoverUrl(uri), [uri]);

  useEffect(() => setFailed(false), [normalized]);

  if (!normalized || failed) {
    return (
      <View style={[style, { alignItems: 'center', justifyContent: 'center' }]}>
        <Icon name="image-not-supported" size={34} color={labelColor} />
        <Text style={{ marginTop: 6, color: labelColor, fontWeight: '900' }}>{tr('Capa indisponível')}</Text>
      </View>
    );
  }

  return (
    <Image
      source={{ uri: normalized }}
      style={style}
      resizeMode="cover"
      onError={(e) => {
        setFailed(true);
        console.log('[AddBooks/CoverImage] FAIL:', normalized, e?.nativeEvent?.error);
      }}
    />
  );
});

// ✅ util: tamanho legível
const formatBytes = (bytes) => {
  const n = Number(bytes);
  if (!Number.isFinite(n) || n <= 0) return '';
  const units = ['B', 'KB', 'MB', 'GB'];
  let v = n;
  let u = 0;
  while (v >= 1024 && u < units.length - 1) {
    v /= 1024;
    u++;
  }
  return `${v.toFixed(u === 0 ? 0 : 1)} ${units[u]}`;
};

// ✅ util: sanitiza nome de arquivo
const sanitizeFileName = (name) =>
  String(name || 'livro.pdf')
    .replace(/[\/\\?%*:|"<>]/g, '_')
    .replace(/\s+/g, ' ')
    .trim();

// ✅ data BR para exibição
const formatDateBR = (date) => {
  if (!date) return '';
  try {
    return new Intl.DateTimeFormat(getLocale()).format(date instanceof Date ? date : new Date(date));
  } catch {
    const d = date instanceof Date ? date : new Date(date);
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${day}/${month}/${year}`;
  }
};

// ✅ aceita yyyy-mm-dd e dd/mm/yyyy
const parseDateInputToDate = (value) => {
  if (!value) return new Date();

  if (value instanceof Date) return value;

  const str = String(value).trim();

  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    const [year, month, day] = str.split('-').map(Number);
    return new Date(year, month - 1, day);
  }

  if (/^\d{2}\/\d{2}\/\d{4}$/.test(str)) {
    const [day, month, year] = str.split('/').map(Number);
    return new Date(year, month - 1, day);
  }

  const parsed = new Date(str);
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
};

// ✅ envia para API em formato seguro yyyy-mm-dd
const toApiDate = (date) => {
  if (!date) return undefined;
  const d = date instanceof Date ? date : parseDateInputToDate(date);
  if (Number.isNaN(d.getTime())) return undefined;

  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
};

// ✅ aguarda app ficar ativo (evita Activity null)
async function waitAppActive() {
  if (AppState.currentState === 'active') return;
  await new Promise((resolve) => {
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') {
        sub.remove?.();
        resolve();
      }
    });
  });
}

// ✅ aguarda terminar transições/animações
async function waitInteractions() {
  await new Promise((resolve) => InteractionManager.runAfterInteractions(resolve));
  await new Promise((r) => setTimeout(r, 120));
}

// ✅ AdMob Banner (meio)
const AdMid = React.memo(function AdMid({ styles }) {
  return (
    <View style={styles.adMidWrap}>
      <AdBanner
        size={BannerAdSize.LARGE_BANNER}
        onAdLoaded={() => console.log('[AdMob] AddBooks mid loaded')}
        onAdFailedToLoad={(e) => console.log('[AdMob] AddBooks mid failed:', e)}
      />
    </View>
  );
});

// ✅ AdMob Banner fixo (rodapé)
const AdFooter = React.memo(function AdFooter({ styles }) {
  return (
    <View style={styles.adFooter}>
      <AdBanner
        size={BannerAdSize.BANNER}
        onAdLoaded={() => console.log('[AdMob] AddBooks footer loaded')}
        onAdFailedToLoad={(e) => console.log('[AdMob] AddBooks footer failed:', e)}
      />
    </View>
  );
});

export default function AddBooks() {
  const navigation = useNavigation();
  const route = useRoute();
  const insets = useSafeAreaInsets();
  const isFocused = useIsFocused();
  const isFocusedRef = useRef(isFocused);

  useEffect(() => {
    isFocusedRef.current = isFocused;
  }, [isFocused]);

  const { width } = useWindowDimensions();

  const rawParam =
    route.params?.book ??
    route.params?.item ??
    route.params?.selectedBook ??
    route.params?.data ??
    null;

  const { userMongoId } = useContext(AuthContext);
  const { theme, navTheme } = useContext(ThemeContext);
  const isDark = navTheme?.dark;

  // ✅ AdMob
  const [showAdMid] = useState(true);
  const [showAdFooter] = useState(false);
  const adFooterHeight = showAdFooter ? 60 : 0;

  const coverHeight = useMemo(() => {
    const h = Math.round(width * 1.25);
    return Math.max(180, Math.min(300, h));
  }, [width]);

  const styles = useMemo(
    () => makeStyles(theme, isDark, insets, coverHeight),
    [theme, isDark, insets.top, insets.bottom, coverHeight]
  );

  const { control, handleSubmit, setValue, getValues, reset } = useForm({
    defaultValues: {
      shelf: '',
      bookType: '',
      notes: '',
      readingComment: '',
      review: '',
    },
  });

  const [bookDetails, setBookDetails] = useState(null);
  const [loadingDetails, setLoadingDetails] = useState(false);

  const [shelves, setShelves] = useState([]);
  const [shelvesLoading, setShelvesLoading] = useState(false);
  const [shelvesError, setShelvesError] = useState(null);

  const [shelfMode, setShelfMode] = useState('select');
  const [selectedShelf, setSelectedShelf] = useState('');
  const [newShelfName, setNewShelfName] = useState('');

  const [selectedType, setSelectedType] = useState('');
  const [isOtherType, setIsOtherType] = useState(false);
  const [customType, setCustomType] = useState('');

  const [isPublic, setIsPublic] = useState(false);
  const [notifyFriends, setNotifyFriends] = useState(false);

  const [statusUi, setStatusUi] = useState('Não lido');
  const [rating, setRating] = useState(0);
  const [currentPage, setCurrentPage] = useState('');

  const [readingStartDate, setReadingStartDate] = useState('');
  const [readingEndDate, setReadingEndDate] = useState('');
  const [readingComment, setReadingComment] = useState('');
  const [review, setReview] = useState('');

  const [apiAverageRating, setApiAverageRating] = useState(null);
  const [apiRatingsCount, setApiRatingsCount] = useState(0);

  const [image, setImage] = useState('');

  const [bookFormat, setBookFormat] = useState('physical'); // 'physical' | 'pdf'
  const [pdfFile, setPdfFile] = useState(null);

  const [notes, setNotes] = useState('');

  const [savingMsg, setSavingMsg] = useState(tr('Salvando…'));
  const [isSaving, setIsSaving] = useState(false);

  // ✅ trava para não abrir picker 2x
  const [isPickingPdf, setIsPickingPdf] = useState(false);

  const clamp = (n, min, max) => Math.min(Math.max(n, min), max);

  useEffect(() => {
    if (bookFormat === 'physical') setPdfFile(null);
  }, [bookFormat]);

  useEffect(() => {
    if (shelfMode !== 'select') return;
    if (!selectedShelf) return;
    const exists = shelves.some((s) => s === selectedShelf);
    if (!exists) setSelectedShelf('');
  }, [shelves, shelfMode, selectedShelf]);

  const goBackToSearchBooks = useCallback(() => {
    const current = navigation.getState?.();
    const currentNames = current?.routeNames || [];
    if (currentNames.includes('SearchBooks')) {
      navigation.navigate('SearchBooks');
      return;
    }

    const parent = navigation.getParent?.();
    const parentState = parent?.getState?.();
    const parentNames = parentState?.routeNames || [];
    if (parent && parentNames.includes('SearchBooks')) {
      parent.navigate('SearchBooks');
      return;
    }

    if (navigation.canGoBack?.()) navigation.goBack();
  }, [navigation]);

  useEffect(() => {
    const unsub = navigation.addListener('blur', () => {
      reset();
      setBookDetails(null);
      setLoadingDetails(false);

      setImage('');

      setShelfMode('select');
      setSelectedShelf('');
      setNewShelfName('');

      setSelectedType('');
      setIsOtherType(false);
      setCustomType('');

      setIsPublic(false);
      setNotifyFriends(false);

      setStatusUi('Não lido');
      setRating(0);
      setCurrentPage('');

      setReadingStartDate('');
      setReadingEndDate('');
      setReadingComment('');
      setReview('');

      setApiAverageRating(null);
      setApiRatingsCount(0);

      setBookFormat('physical');
      setPdfFile(null);

      setNotes('');
      setValue('notes', '');
      setValue('readingComment', '');
      setValue('review', '');

      setSavingMsg(tr('Salvando…'));
      setIsSaving(false);
      setIsPickingPdf(false);
    });
    return unsub;
  }, [navigation, reset, setValue]);

  // ✅ Picker seguro
  const handlePickPdf = useCallback(async () => {
    if (isSaving || isPickingPdf) return;

    try {
      setIsPickingPdf(true);
      Keyboard.dismiss();

      if (!isFocusedRef.current) return;
      await waitAppActive();
      await waitInteractions();
      if (!isFocusedRef.current) return;

      const [file] = await pick({
        type: [types.pdf],
        mode: 'import',
        allowMultiSelection: false,
      });

      if (!file?.uri) return;

      const name = sanitizeFileName(file.name || 'livro.pdf');

      const [copy] = await keepLocalCopy({
        destination: 'documentDirectory',
        files: [{ uri: file.uri, fileName: name }],
      });

      let localUri = file.uri;
      if (copy?.status === 'success' && copy?.localUri) {
        localUri = copy.localUri;
      }

      setPdfFile({
        name,
        uri: file.uri,
        localUri,
        size: file.size ?? null,
        type: file.type ?? 'application/pdf',
        downloadUrl: null,
        storagePath: null,
      });

      setTimeout(() => Alert.alert(tr('PDF selecionado'), name), 0);
    } catch (err) {
      if (isErrorWithCode(err)) {
        if (err.code === errorCodes.OPERATION_CANCELED) return;
        if (err.code === errorCodes.IN_PROGRESS) {
          Alert.alert(tr('Atenção'), tr('A seleção de arquivo já está aberta.'));
          return;
        }
      }
      console.error('[AddBooks] pick pdf error:', err);
      Alert.alert(
        tr('Erro'),
        tr('Não foi possível selecionar o PDF. Se estiver em transição de telas, tente novamente após 1 segundo.')
      );
    } finally {
      setIsPickingPdf(false);
    }
  }, [isSaving, isPickingPdf]);

  const handlePreviewPdf = useCallback(async () => {
    const uri = pdfFile?.localUri || pdfFile?.uri;
    if (!uri) return;
    try {
      await viewDocument({
        uri,
        mimeType: 'application/pdf',
        headerTitle: pdfFile?.name || 'PDF',
      });
    } catch (e) {
      console.warn('[AddBooks] preview pdf failed:', e?.message || e);
      Alert.alert(tr('Erro'), tr('Não foi possível abrir o PDF.'));
    }
  }, [pdfFile]);

  const openStartDatePicker = useCallback(() => {
    Keyboard.dismiss();

    DateTimePickerAndroid.open({
      value: parseDateInputToDate(readingStartDate),
      mode: 'date',
      is24Hour: true,
      onChange: (_, selectedDate) => {
        if (selectedDate) {
          setReadingStartDate(toApiDate(selectedDate));
        }
      },
    });
  }, [readingStartDate]);

  const openEndDatePicker = useCallback(() => {
    Keyboard.dismiss();

    DateTimePickerAndroid.open({
      value: parseDateInputToDate(readingEndDate),
      mode: 'date',
      is24Hour: true,
      onChange: (_, selectedDate) => {
        if (selectedDate) {
          setReadingEndDate(toApiDate(selectedDate));
        }
      },
    });
  }, [readingEndDate]);

  const stripFileScheme = (uri) => {
    if (!uri) return '';
    return uri.startsWith('file://') ? uri.replace('file://', '') : uri;
  };

  const withTimeout = (promise, ms = 90000) =>
    Promise.race([
      promise,
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error(tr('Timeout no upload do PDF (90s).'))), ms)
      ),
    ]);

  const uploadPdfIfNeeded = useCallback(
    async (fileObj) => {
      if (!fileObj?.localUri && !fileObj?.uri) return null;

      // Já upado?
      if (fileObj?.downloadUrl && fileObj?.storagePath) {
        return { downloadUrl: fileObj.downloadUrl, storagePath: fileObj.storagePath };
      }

      if (!userMongoId) throw new Error('userMongoId vazio');

      const safeName = sanitizeFileName(fileObj.name || 'livro.pdf');
      const key = `${Date.now()}_${Math.random().toString(16).slice(2)}`;
      const path = `users/${userMongoId}/books_pdfs/${key}_${safeName}`;

      const uri = fileObj.localUri || fileObj.uri;
      const localPath = stripFileScheme(uri);

      console.log('[PDF] localUri:', uri);
      console.log('[PDF] putFile path:', path);

      const ref = storage().ref(path);

      const task = ref.putFile(localPath, {
        contentType: 'application/pdf',
      });

      const unsubscribe = task.on('state_changed', (snap) => {
        const total = snap.totalBytes || 0;
        const transferred = snap.bytesTransferred || 0;
        const pct = total > 0 ? Math.round((transferred / total) * 100) : null;

        if (pct != null) setSavingMsg(tr('Enviando PDF… {{pct}}%', { pct }));
        else setSavingMsg(tr('Enviando PDF…'));
      });

      try {
        await withTimeout(task, 90000);
      } finally {
        unsubscribe?.();
      }

      const url = await ref.getDownloadURL();

      console.log('[PDF] downloadURL:', url);

      return { downloadUrl: url, storagePath: path };
    },
    [userMongoId]
  );

  const handleSaveChanges = useCallback(async () => {
    try {
      if (!bookDetails?.volumeInfo) {
        Alert.alert(tr('Atenção'), tr('Não foi possível carregar os dados do livro pela API.'));
        return;
      }

      if (bookFormat === 'pdf' && !pdfFile?.localUri && !pdfFile?.uri) {
        Alert.alert(tr('Atenção'), tr('Selecione um arquivo PDF para continuar.'));
        return;
      }

      setIsSaving(true);
      setSavingMsg(tr('Salvando…'));

      const normStatusForApi = (ui) => {
        switch (ui) {
          case 'Lido':
            return 'lido';
          case 'Lendo':
            return 'lendo';
          default:
            return 'não lido';
        }
      };

      const currentPageNum = digitsToInt(currentPage);
      const pageCountFromApi = digitsToInt(bookDetails?.volumeInfo?.pageCount || 0);

      if ((statusUi === 'Lendo' || statusUi === 'Lido') && pageCountFromApi > 0 && currentPageNum > pageCountFromApi) {
        Alert.alert(tr('Atenção'), tr('A página atual não pode ser maior que o total de páginas do livro.'));
        return;
      }

      if (statusUi === 'Lido' && pageCountFromApi > 0 && currentPageNum === 0) {
        Alert.alert(tr('Atenção'), tr('Informe a página final do livro.'));
        return;
      }

      let pdfPayload = null;
      if (bookFormat === 'pdf') {
        setSavingMsg(tr('Enviando PDF…'));

        if (!pdfFile?.localUri && !pdfFile?.uri) {
          throw new Error('PDF sem URI/localUri');
        }

        const up = await uploadPdfIfNeeded(pdfFile);

        pdfPayload = {
          pdf_url: up.downloadUrl,
          pdf_name: pdfFile?.name ?? undefined,
          pdf_size: pdfFile?.size ?? undefined,
          pdf_storage_path: up.storagePath ?? undefined,
        };
      }

      setSavingMsg(tr('Salvando…'));

      const vi = bookDetails?.volumeInfo || {};
      const title = String(vi.title || '').trim();
      const authors = Array.isArray(vi.authors) ? vi.authors.join(', ') : String(vi.authors || '').trim();
      const publisher = String(vi.publisher || '').trim();
      const publishedDate = String(vi.publishedDate || '').trim();
      const descriptionRaw = (vi.description ?? bookDetails?.searchInfo?.textSnippet ?? '').toString();
      const description = htmlToText(descriptionRaw);
      const pageCount = digitsToInt(vi.pageCount || 0);
      const categories = Array.isArray(vi.categories) ? vi.categories : [];
      const isbn = resolveIsbn(vi.industryIdentifiers || []);

      const deriveShelf = () => {
        const created = newShelfName.trim();
        if (shelfMode === 'create' && created) return created;
        if (selectedShelf) return selectedShelf;

        const fromForm = String(getValues('shelf') || '').trim();
        if (fromForm) return fromForm;

        const firstCategory = categories?.[0] ? String(categories[0]).trim() : '';
        if (firstCategory) return firstCategory;

        return 'Outros';
      };

      const deriveBookType = () => {
        if (selectedType === 'Outro') {
          const ct = customType.trim();
          return ct || 'Outro';
        }
        if (selectedType && selectedType !== 'Outro') return selectedType;

        const mapped = mapApiCategoryToType(categories);
        if (mapped) return mapped;

        const fromForm = String(getValues('bookType') || '').trim();
        if (fromForm) return fromForm;

        return 'Outro';
      };

      const shelf = deriveShelf();
      const bookType = deriveBookType();

      const provider =
        bookDetails?.openLibrary?.workPath || bookDetails?.openLibrary?.rawWork ? 'openlibrary' : 'google_books';

      const notesFromForm = String(getValues('notes') || notes || '').trim();
      const readingCommentFromForm = String(getValues('readingComment') || readingComment || '').trim();
      const reviewFromForm = String(getValues('review') || review || '').trim();

      const payloadBase = {
        title: title || 'Título Desconhecido',
        author: authors || 'Autor Desconhecido',
        isbn: isbn || 'N/A',
        publisher: publisher || 'Desconhecido',
        publishedDate: publishedDate || 'N/A',
        description: description || 'Sem descrição',
        image_url: image || '',
        page_count: pageCount > 0 ? pageCount : undefined,

        visibility: isPublic ? 'public' : 'private',
        status: normStatusForApi(statusUi),
        owner_id: userMongoId,

        prateleira: shelf,
        genre: bookType,

        api_average_rating: undefined,
        api_ratings_count: undefined,

        book_format: bookFormat,
        ...(pdfPayload || {}),

        notes: notesFromForm || undefined,
        readingComment: readingCommentFromForm || undefined,
        review: reviewFromForm || undefined,
        readingStartDate: readingStartDate ? toApiDate(readingStartDate) : undefined,
        readingEndDate:
          statusUi === 'Lido' && readingEndDate ? toApiDate(readingEndDate) : undefined,

        source: {
          provider,
          volumeId: bookDetails?.id || null,
          selfLink: bookDetails?.selfLink || null,
          workPath: bookDetails?.openLibrary?.workPath || null,
        },
      };

      if (apiAverageRating != null) payloadBase.api_average_rating = apiAverageRating;
      if (apiRatingsCount != null) payloadBase.api_ratings_count = apiRatingsCount;

      Object.keys(payloadBase).forEach((k) => payloadBase[k] === undefined && delete payloadBase[k]);

      const ratingNum = digitsToInt(rating);
      if (ratingNum >= 1) payloadBase.rating = ratingNum;

      if ((statusUi === 'Lendo' || statusUi === 'Lido') && currentPageNum > 0) {
        payloadBase.currentPage = pageCount > 0 ? Math.min(currentPageNum, pageCount) : currentPageNum;
      }

      if (statusUi === 'Lido' && pageCount > 0 && !payloadBase.currentPage) {
        payloadBase.currentPage = pageCount;
      }

      console.log(payloadBase);

      const res = await fetch(`${API_BASE_URL}/books`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payloadBase),
      });

      if (!res.ok) {
        const msg = await res.text().catch(() => tr('Erro ao cadastrar o livro'));
        throw new Error(msg || tr('Erro ao cadastrar o livro'));
      }

      const created = await res.json();

      if (notifyFriends && created?._id) {
        try {
          await axios.post(`${API_BASE_URL}/notifications`, {
            messageType: 'bookAdded',
            recipient_id: 'allFriends',
            book_id: created._id,
            user_id: userMongoId,
            created_at: new Date().toISOString(),
          });
        } catch (err) {
          console.warn('Falha ao notificar amigos:', err?.response?.data || err?.message);
        }
      }

      // Pausa natural: intersticial (respeita limites de frequência em adsManager)
      await maybeShowInterstitial('add_book_saved');
      Alert.alert(tr('Sucesso'), tr('Livro cadastrado com sucesso!'));
      navigation.navigate('HomeTabs', { screen: 'HomeMainScreen', params: { newBookAdded: true } });
    } catch (e) {
      console.error(e);
      Alert.alert(tr('Erro'), tr('Não foi possível cadastrar o livro.'));
    } finally {
      setIsSaving(false);
      setSavingMsg(tr('Salvando…'));
    }
  }, [
    bookDetails,
    bookFormat,
    pdfFile,
    uploadPdfIfNeeded,
    getValues,
    newShelfName,
    selectedShelf,
    shelfMode,
    selectedType,
    customType,
    image,
    isPublic,
    statusUi,
    currentPage,
    rating,
    apiAverageRating,
    apiRatingsCount,
    notifyFriends,
    navigation,
    userMongoId,
    notes,
    readingStartDate,
    readingEndDate,
    readingComment,
    review,
  ]);

  useFocusEffect(
    useCallback(() => {
      const onBackPress = () => {
        Alert.alert(tr('Voltar'), tr('Deseja salvar as alterações antes de sair?'), [
          { text: tr('Não'), style: 'cancel', onPress: () => navigation.goBack() },
          { text: tr('Sim'), onPress: handleSubmit(handleSaveChanges) },
        ]);
        return true;
      };
      const sub = BackHandler.addEventListener('hardwareBackPress', onBackPress);
      return () => sub.remove();
    }, [navigation, handleSubmit, handleSaveChanges])
  );

  useEffect(() => {
    let alive = true;

    const applyFromVolume = (vol) => {
      if (!alive || !vol?.volumeInfo) return;

      setBookDetails(vol);
      const vi = vol.volumeInfo;

      const thumb = normalizeHttps(pickBestThumbnail(vi.imageLinks));
      setImage(thumb);

      const cats = vi.categories || [];
      const mapped = mapApiCategoryToType(cats);
      if (mapped) {
        setSelectedType(mapped);
        setValue('bookType', mapped);
        setIsOtherType(false);
        setCustomType('');
      }

      const apiRatingRaw = vi.averageRating ?? vi.ratingsAverage ?? route.params?.apiRating ?? null;
      const apiCountRaw = vi.ratingsCount ?? route.params?.apiRatingsCount ?? 0;

      if (apiRatingRaw != null && !Number.isNaN(Number(apiRatingRaw))) {
        const avg = Number(apiRatingRaw);
        setApiAverageRating(avg);
        setApiRatingsCount(digitsToInt(apiCountRaw));
        setRating(clamp(Math.round(avg), 1, 5));
      } else {
        setApiAverageRating(null);
        setApiRatingsCount(0);
      }
    };

    const fetchDetailIfPossible = async (vol) => {
      const selfLink = normalizeHttps(vol?.selfLink);
      const id = vol?.id;
      if (!selfLink && !id) return;

      try {
        setLoadingDetails(true);

        const url =
          selfLink ||
          `https://www.googleapis.com/books/v1/volumes/${encodeURIComponent(
            id
          )}?projection=full&fields=id,selfLink,volumeInfo(title,subtitle,authors,publisher,publishedDate,description,averageRating,ratingsCount,industryIdentifiers,imageLinks,pageCount,categories,language)`;

        const res = await fetch(withGoogleBooksKey(url));
        if (!res.ok) return;
        const data = await res.json();
        applyFromVolume(data);
      } catch {
        // ignore
      } finally {
        if (alive) setLoadingDetails(false);
      }
    };

    const normalized = normalizeAnyBookPayloadToVolume(rawParam);

    if (!normalized) {
      setBookDetails(null);
      setImage('');
      setApiAverageRating(null);
      setApiRatingsCount(0);
      return () => {
        alive = false;
      };
    }

    applyFromVolume(normalized);
    fetchDetailIfPossible(normalized);

    return () => {
      alive = false;
    };
  }, [rawParam, route.params?.apiRating, route.params?.apiRatingsCount, setValue]);

  useFocusEffect(
    useCallback(() => {
      let isActive = true;

      const normalizeShelf = (s) => String(s || '').trim().replace(/\s+/g, ' ');

      const pickList = (data) => {
        if (Array.isArray(data)) return data;
        if (Array.isArray(data?.shelves)) return data.shelves;
        if (Array.isArray(data?.data)) return data.data;
        if (Array.isArray(data?.result)) return data.result;
        return [];
      };

      const fetchShelves = async () => {
        if (!userMongoId) {
          if (!isActive) return;
          setShelves([]);
          setSelectedShelf('');
          return;
        }

        if (!isActive) return;
        setShelvesLoading(true);
        setShelvesError(null);

        try {
          const url = `${API_BASE_URL}/books/${userMongoId}/shelves`;
          const res = await fetch(url);
          const txt = await res.text();

          if (!isActive) return;

          if (!res.ok) {
            setShelves([]);
            setSelectedShelf('');
            setShelvesError(tr('Erro ao carregar prateleiras ({{status}})', { status: res.status }));
            return;
          }

          const data = safeJsonParse(txt);
          const list = pickList(data);

          const normalized = list
            .map(normalizeShelf)
            .filter(Boolean)
            .filter((s, i, arr) => arr.findIndex((x) => x.toLowerCase() === s.toLowerCase()) === i)
            .sort((a, b) => a.localeCompare(b, 'pt-BR'));

          setShelves(normalized);

          if (normalized.length === 0) {
            setShelfMode('create');
            setSelectedShelf('');
            setValue('shelf', '');
          } else {
            setShelfMode('select');

            setSelectedShelf((prev) => {
              const exists = normalized.some((s) => s === prev);
              const nextShelf = exists ? prev : normalized[0];
              setValue('shelf', nextShelf);
              return nextShelf;
            });
          }
        } catch (e) {
          if (!isActive) return;
          setShelves([]);
          setSelectedShelf('');
          setShelvesError(tr('Falha ao carregar prateleiras'));
        } finally {
          if (isActive) setShelvesLoading(false);
        }
      };

      fetchShelves();

      return () => {
        isActive = false;
      };
    }, [userMongoId, setValue])
  );

  const vi = bookDetails?.volumeInfo || {};
  const title = String(vi.title || '').trim();
  const authors = Array.isArray(vi.authors) ? vi.authors.join(', ') : String(vi.authors || '').trim();
  const publisher = String(vi.publisher || '').trim();
  const publishedDate = String(vi.publishedDate || '').trim();
  const descriptionRaw = (vi.description ?? bookDetails?.searchInfo?.textSnippet ?? '').toString();
  const description = htmlToText(descriptionRaw);
  const pageCount = digitsToInt(vi.pageCount || 0);
  const categories = Array.isArray(vi.categories) ? vi.categories : [];
  const isbn = resolveIsbn(vi.industryIdentifiers || []);

  const handleCreateShelfAndSelect = () => {
    const name = newShelfName.trim();
    if (!name) {
      Alert.alert(tr('Atenção'), tr('Digite o nome da prateleira.'));
      return;
    }

    setShelves((prev) => {
      const arr = Array.isArray(prev) ? prev : [];
      const exists = arr.some((s) => String(s).toLowerCase() === name.toLowerCase());
      const next = exists ? arr : [...arr, name];
      return next.sort((a, b) => String(a).localeCompare(String(b), 'pt-BR'));
    });

    setSelectedShelf(name);
    setValue('shelf', name);
    setShelfMode('select');
    Alert.alert(tr('Pronto!'), tr('Prateleira "{{name}}" selecionada.', { name }));
  };

  const TypeChip = ({ label }) => {
    const active = selectedType === label;
    return (
      <TouchableOpacity
        onPress={() => {
          setSelectedType(label);
          setValue('bookType', label);

          const other = label === 'Outro';
          setIsOtherType(other);
          if (!other) setCustomType('');
        }}
        activeOpacity={0.85}
        style={[styles.pill, active && styles.pillSelected]}
      >
        <Icon
          name={active ? 'check-circle' : 'local-offer'}
          size={14}
          color={active ? styles.pillIconSelected.color : styles.pillIcon.color}
          style={styles.pillIcon}
        />
        <Text style={[styles.pillTxt, active && styles.pillTxtSelected]} numberOfLines={1}>
          {tr(label)}
        </Text>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      {/* Appbar */}
      <View style={styles.appbar}>
        <TouchableOpacity onPress={goBackToSearchBooks} style={styles.iconBtn}>
          <Icon name="arrow-back" size={24} color={styles.onPrimary.color} />
        </TouchableOpacity>

        <Text style={styles.appbarTitle} numberOfLines={1} ellipsizeMode="tail">
          {tr('Adicionar Livro')}
        </Text>

        <TouchableOpacity
          onPress={handleSubmit(handleSaveChanges)}
          style={[styles.iconBtn, styles.iconBtnRight]}
          disabled={isPickingPdf}
        >
          <Icon name="check" size={22} color={styles.onPrimary.color} />
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scroll,
            { paddingBottom: 28 + (insets?.bottom ?? 0) + adFooterHeight },
          ]}
          keyboardShouldPersistTaps="always"
        >
          {/* Card: capa + infos */}
          <View style={styles.card}>
            {loadingDetails ? (
              <View style={[styles.cover, styles.coverEmpty]}>
                <ActivityIndicator size="large" color={styles.secondary.color} />
                <Text style={[styles.smallMuted, { marginTop: 10 }]}>{tr('Carregando dados da API…')}</Text>
              </View>
            ) : (
              <CoverImage uri={image} style={styles.cover} labelColor={styles.label.color} />
            )}

            <Text style={styles.title} numberOfLines={2}>
              {title || tr('Título indisponível na API')}
            </Text>

            <Text style={styles.subtitle} numberOfLines={1}>
              {authors || tr('Autor indisponível na API')}
            </Text>

            <View style={styles.metaRow}>
              {!!publisher && (
                <View style={styles.metaChip}>
                  <Icon name="apartment" size={14} color={styles.text.color} />
                  <Text style={styles.metaChipTxt} numberOfLines={1}>
                    {publisher}
                  </Text>
                </View>
              )}

              {!!publishedDate && (
                <View style={styles.metaChip}>
                  <Icon name="event" size={14} color={styles.text.color} />
                  <Text style={styles.metaChipTxt}>{publishedDate}</Text>
                </View>
              )}

              <View style={styles.metaChip}>
                <Icon name="menu-book" size={14} color={styles.text.color} />
                <Text style={styles.metaChipTxt}>
                  {pageCount > 0 ? tr('{{count}} págs', { count: pageCount }) : tr('Páginas: não informado')}
                </Text>
              </View>

              {!!isbn && isbn !== 'N/A' && (
                <View style={styles.metaChip}>
                  <Icon name="qr-code" size={14} color={styles.text.color} />
                  <Text style={styles.metaChipTxt} numberOfLines={1}>
                    {isbn}
                  </Text>
                </View>
              )}

              <View style={styles.metaChip}>
                <Icon name="star" size={14} color={styles.primary.color} />
                <Text style={styles.metaChipTxt}>
                  {apiAverageRating != null
                    ? `${apiAverageRating.toFixed(1)}${apiRatingsCount > 0 ? ` (${apiRatingsCount})` : ''}`
                    : tr('Sem nota (API)')}
                </Text>
              </View>
            </View>

            <Text style={styles.smallMuted} numberOfLines={2}>
              {tr('Categorias (API):')} {categories?.length ? categories.join(', ') : tr('não informado')}
            </Text>

            {description ? (
              <Text style={styles.desc} numberOfLines={8}>
                {description}
              </Text>
            ) : (
              <Text style={styles.desc}>{tr('Descrição não informada pela API.')}</Text>
            )}
          </View>

          {/* ✅ AdMob (meio) */}
          {showAdMid && !isSaving && <AdMid styles={styles} />}

          {/* ✅ Observações / Comentários */}
          <View style={styles.card}>
            <View style={styles.rowBetween}>
              <Text style={styles.sectionTitle}>{tr('Observações')}</Text>
              <TouchableOpacity
                onPress={() =>
                  Alert.alert(
                    tr('Observações'),
                    tr('Anote suas impressões, trechos, comentários ou lembretes sobre este livro.')
                  )
                }
              >
                <Icon name="help-outline" size={20} color={styles.textSecondary.color} />
              </TouchableOpacity>
            </View>

            <Text style={styles.smallMuted}>{tr('Comentários pessoais (não precisam ser públicos).')}</Text>

            <Controller
              control={control}
              name="notes"
              render={({ field: { onChange, value } }) => (
                <TextInput
                  style={[styles.input, styles.textArea]}
                  placeholder={tr('Escreva aqui suas observações…')}
                  placeholderTextColor={styles.label.color}
                  value={value ?? notes}
                  onChangeText={(txt) => {
                    setNotes(txt);
                    onChange(txt);
                  }}
                  multiline
                  textAlignVertical="top"
                  maxLength={2000}
                />
              )}
            />

            <Text style={[styles.smallMuted, { marginTop: 8 }]}>
              {(String(getValues('notes') || notes || '').length || 0)}/2000
            </Text>
          </View>

          {/* ✅ Formato: Físico | PDF */}
          <View style={styles.card}>
            <View style={styles.rowBetween}>
              <Text style={styles.sectionTitle}>{tr('Formato do livro')}</Text>
              <TouchableOpacity
                onPress={() =>
                  Alert.alert(
                    tr('Formato'),
                    tr('Escolha "PDF" para anexar um arquivo e ler no app. Em "Físico", você registra o livro normalmente.')
                  )
                }
              >
                <Icon name="help-outline" size={20} color={styles.textSecondary.color} />
              </TouchableOpacity>
            </View>

            <View style={styles.segmented}>
              <TouchableOpacity
                style={[styles.segBtn, bookFormat === 'physical' && styles.segBtnActive]}
                onPress={() => setBookFormat('physical')}
                activeOpacity={0.85}
                disabled={isPickingPdf}
              >
                <Icon
                  name="menu-book"
                  size={18}
                  color={bookFormat === 'physical' ? styles.text.color : styles.textSecondary.color}
                />
                <Text style={[styles.segTxt, bookFormat === 'physical' && styles.segTxtActive]}>{tr('Físico')}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.segBtn, bookFormat === 'pdf' && styles.segBtnActive]}
                onPress={() => setBookFormat('pdf')}
                activeOpacity={0.85}
                disabled={isPickingPdf}
              >
                <Icon
                  name="picture-as-pdf"
                  size={18}
                  color={bookFormat === 'pdf' ? styles.text.color : styles.textSecondary.color}
                />
                <Text style={[styles.segTxt, bookFormat === 'pdf' && styles.segTxtActive]}>PDF</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.smallMuted}>
              {bookFormat === 'pdf' ? tr('Você poderá anexar um PDF para leitura.') : tr('Registro do livro físico (sem arquivo).')}
            </Text>
          </View>

          {/* ✅ PDF: só aparece quando formato = PDF */}
          {bookFormat === 'pdf' && (
            <View style={styles.card}>
              <View style={styles.rowBetween}>
                <Text style={styles.sectionTitle}>{tr('Arquivo PDF')}</Text>
                <TouchableOpacity
                  onPress={() =>
                    Alert.alert(
                      'PDF',
                      tr('Selecione um PDF do seu dispositivo. Ele será enviado para o Storage e o link ficará salvo no livro.')
                    )
                  }
                >
                  <Icon name="help-outline" size={20} color={styles.textSecondary.color} />
                </TouchableOpacity>
              </View>

              {!pdfFile?.name ? (
                <>
                  <Text style={styles.smallMuted}>{tr('Nenhum PDF selecionado.')}</Text>

                  <TouchableOpacity
                    style={[styles.btn, styles.secondaryBtn]}
                    onPress={handlePickPdf}
                    activeOpacity={0.85}
                    disabled={isPickingPdf || isSaving}
                  >
                    {isPickingPdf ? (
                      <ActivityIndicator />
                    ) : (
                      <>
                        <Icon name="attach-file" size={18} color={styles.text.color} />
                        <Text style={[styles.btnTxt, { marginLeft: 8, color: styles.text.color }]}>
                          {tr('Selecionar PDF')}
                        </Text>
                      </>
                    )}
                  </TouchableOpacity>
                </>
              ) : (
                <>
                  <View style={[styles.metaRow, { marginTop: 10 }]}>
                    <View style={styles.metaChip}>
                      <Icon name="picture-as-pdf" size={16} color={styles.text.color} />
                      <Text style={styles.metaChipTxt} numberOfLines={1}>
                        {pdfFile.name}
                        {pdfFile.size ? ` • ${formatBytes(pdfFile.size)}` : ''}
                      </Text>
                    </View>
                  </View>

                  <View style={{ flexDirection: 'row', gap: 10, marginTop: 10, flexWrap: 'wrap' }}>
                    <TouchableOpacity
                      style={[styles.btn, styles.secondaryBtn, { flexGrow: 1, minWidth: 160 }]}
                      onPress={handlePickPdf}
                      activeOpacity={0.85}
                      disabled={isPickingPdf || isSaving}
                    >
                      <Icon name="swap-horiz" size={18} color={styles.text.color} />
                      <Text style={[styles.btnTxt, { marginLeft: 8, color: styles.text.color }]}>{tr('Trocar PDF')}</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.btn, styles.secondaryBtn, { flexGrow: 1, minWidth: 160 }]}
                      onPress={handlePreviewPdf}
                      activeOpacity={0.85}
                      disabled={isPickingPdf}
                    >
                      <Icon name="visibility" size={18} color={styles.text.color} />
                      <Text style={[styles.btnTxt, { marginLeft: 8, color: styles.text.color }]}>{tr('Pré-visualizar')}</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.btn, { flexGrow: 1, minWidth: 160, borderColor: '#DC3545' }]}
                      onPress={() => setPdfFile(null)}
                      activeOpacity={0.85}
                      disabled={isPickingPdf || isSaving}
                    >
                      <Text style={[styles.btnTxt, { color: '#DC3545' }]}>{tr('Remover PDF')}</Text>
                    </TouchableOpacity>
                  </View>
                </>
              )}
            </View>
          )}

          {/* Tipo do livro */}
          <View style={styles.card}>
            <View style={styles.rowBetween}>
              <Text style={styles.sectionTitle}>{tr('Gênero do livro')}</Text>
              <TouchableOpacity onPress={() => Alert.alert(tr('Tipo do livro'), tr('Você pode ajustar manualmente.'))}>
                <Icon name="help-outline" size={20} color={styles.textSecondary.color} />
              </TouchableOpacity>
            </View>

            <Text style={styles.smallMuted}>{tr('Toque para selecionar')}</Text>

            <View style={styles.pillsWrap}>
              {BOOK_TYPES.map((t) => (
                <TypeChip key={t} label={t} />
              ))}
            </View>

            {isOtherType && (
              <TextInput
                style={[styles.input, { marginTop: 10 }]}
                placeholder={tr('Digite o tipo (ex.: Distopia)')}
                value={customType}
                onChangeText={(txt) => {
                  setCustomType(txt);
                  setValue('bookType', txt);
                }}
                placeholderTextColor={styles.label.color}
              />
            )}
          </View>

          {/* Prateleira */}
          <View style={styles.card}>
            <View style={styles.rowBetween}>
              <Text style={styles.sectionTitle}>{tr('Prateleira')}</Text>
              <TouchableOpacity onPress={() => Alert.alert(tr('Prateleira'), tr('Organize como quiser (Favoritos, 2025, etc).'))}>
                <Icon name="help-outline" size={20} color={styles.textSecondary.color} />
              </TouchableOpacity>
            </View>

            <Text style={styles.smallMuted}>{tr('Onde este livro vai ficar?')}</Text>

            <View style={styles.segmented}>
              <TouchableOpacity
                style={[styles.segBtn, shelfMode === 'select' && styles.segBtnActive]}
                onPress={() => setShelfMode('select')}
                activeOpacity={0.85}
              >
                <Icon
                  name="library-books"
                  size={18}
                  color={shelfMode === 'select' ? styles.text.color : styles.textSecondary.color}
                />
                <Text style={[styles.segTxt, shelfMode === 'select' && styles.segTxtActive]}>{tr('Escolher')}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.segBtn, shelfMode === 'create' && styles.segBtnActive]}
                onPress={() => setShelfMode('create')}
                activeOpacity={0.85}
              >
                <Icon
                  name="add-circle-outline"
                  size={18}
                  color={shelfMode === 'create' ? styles.text.color : styles.textSecondary.color}
                />
                <Text style={[styles.segTxt, shelfMode === 'create' && styles.segTxtActive]}>{tr('Criar')}</Text>
              </TouchableOpacity>
            </View>

            {shelvesLoading && (
              <View style={{ marginTop: 10, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <ActivityIndicator color={styles.secondary.color} />
                <Text style={styles.smallMuted}>{tr('Carregando estante/prateleiras…')}</Text>
              </View>
            )}

            {!!shelvesError && <Text style={[styles.smallMuted, { color: '#DC3545' }]}>{shelvesError}</Text>}

            {!shelvesLoading && shelfMode === 'select' && shelves.length === 0 && (
              <View style={{ marginTop: 10 }}>
                <Text style={styles.smallMuted}>{tr('Você ainda não tem estantes cadastradas.')}</Text>
                <TouchableOpacity
                  style={[styles.btn, styles.secondaryBtn]}
                  onPress={() => setShelfMode('create')}
                  activeOpacity={0.85}
                >
                  <Icon name="add" size={18} color={styles.text.color} />
                  <Text style={[styles.btnTxt, { marginLeft: 8, color: styles.text.color }]}>{tr('Criar estante/prateleira')}</Text>
                </TouchableOpacity>
              </View>
            )}

            <Controller
              control={control}
              name="shelf"
              render={({ field: { onChange } }) => (
                <>
                  {shelfMode === 'select' ? (
                    <View style={styles.pickerWrap}>
                      <Picker
                        key={`shelf-${shelfMode}-${shelves.length}`}
                        selectedValue={selectedShelf ?? ''}
                        enabled={!shelvesLoading && shelves.length > 0}
                        mode={Platform.OS === 'android' ? 'dropdown' : undefined}
                        prompt={tr('Selecione uma estante/prateleira')}
                        onValueChange={(val) => {
                          setSelectedShelf(val);
                          onChange(val);
                        }}
                        style={styles.pickerStyle}
                        dropdownIconColor={styles.text.color}
                      >
                        <Picker.Item label={tr('Selecione uma estante/prateleira')} value="" />
                        {shelves.map((s) => (
                          <Picker.Item key={s} label={s} value={s} />
                        ))}
                      </Picker>
                    </View>
                  ) : (
                    <View style={{ marginTop: 10 }}>
                      <TextInput
                        style={styles.input}
                        placeholder={tr('Nome da nova estante/prateleira (ex.: Favoritos)')}
                        value={newShelfName}
                        onChangeText={(txt) => {
                          setNewShelfName(txt);
                          onChange(txt);
                        }}
                        placeholderTextColor={styles.label.color}
                      />

                      <TouchableOpacity
                        style={[styles.btn, styles.secondaryBtn]}
                        onPress={handleCreateShelfAndSelect}
                        activeOpacity={0.85}
                      >
                        <Icon name="add" size={18} color={styles.text.color} />
                        <Text style={[styles.btnTxt, { marginLeft: 8, color: styles.text.color }]}>
                          {tr('Criar e selecionar')}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </>
              )}
            />
          </View>

          {/* ✅ AdMob (meio) */}
          {showAdMid && !isSaving && <AdMid styles={styles} />}

          {/* Opções */}
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>{tr('Opções')}</Text>

            <Text style={styles.labelText}>{tr('Deixar visível?')}</Text>
            <View style={styles.radioRow}>
              <RadioButton
                value="public"
                status={isPublic ? 'checked' : 'unchecked'}
                onPress={() => setIsPublic(true)}
                color={styles.primary.color}
                uncheckedColor={styles.label.color}
              />
              <Text style={styles.radioTxt}>{tr('Público')}</Text>

              <View style={{ width: 18 }} />
              <RadioButton
                value="private"
                status={!isPublic ? 'checked' : 'unchecked'}
                onPress={() => setIsPublic(false)}
                color={styles.primary.color}
                uncheckedColor={styles.label.color}
              />
              <Text style={styles.radioTxt}>{tr('Privado')}</Text>
            </View>

            <Text style={[styles.labelText, { marginTop: 10 }]}>{tr('Notificar amigos?')}</Text>
            <View style={styles.radioRow}>
              <RadioButton
                value="yes"
                status={notifyFriends ? 'checked' : 'unchecked'}
                onPress={() => setNotifyFriends(true)}
                color={styles.primary.color}
                uncheckedColor={styles.label.color}
              />
              <Text style={styles.radioTxt}>{tr(tr('Sim'))}</Text>

              <View style={{ width: 18 }} />
              <RadioButton
                value="no"
                status={!notifyFriends ? 'checked' : 'unchecked'}
                onPress={() => setNotifyFriends(false)}
                color={styles.primary.color}
                uncheckedColor={styles.label.color}
              />
              <Text style={styles.radioTxt}>{tr(tr('Não'))}</Text>
            </View>
          </View>

          {/* Leitura + Avaliação */}
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>{tr('Leitura')}</Text>

            <RadioButton.Group
              onValueChange={(val) => {
                setStatusUi(val);

                if (val === 'Não lido') {
                  setCurrentPage('');
                  setReadingStartDate('');
                  setReadingEndDate('');
                }

                if (val === 'Lendo' && !readingStartDate) {
                  const today = new Date().toISOString().split('T')[0];
                  setReadingStartDate(today);
                }

                if (val === 'Lido') {
                  const today = new Date().toISOString().split('T')[0];

                  if (!readingStartDate) setReadingStartDate(today);
                  if (!readingEndDate) setReadingEndDate(today);
                  if (!currentPage && pageCount > 0) setCurrentPage(String(pageCount));
                }
              }}
              value={statusUi}
            >
              <View style={styles.radioRowWrap}>
                {['Lido', 'Lendo', 'Não lido'].map((opt) => (
                  <View key={opt} style={styles.radioItem}>
                    <RadioButton value={opt} color={styles.primary.color} uncheckedColor={styles.label.color} />
                    <Text style={styles.radioTxt}>{tr(opt)}</Text>
                  </View>
                ))}
              </View>
            </RadioButton.Group>

            {statusUi === 'Lendo' && (
              <>
                <Text style={styles.fieldLabel}>{tr('Data de início da leitura')}</Text>
                <TouchableOpacity
                  style={styles.inputFake}
                  onPress={openStartDatePicker}
                  activeOpacity={0.85}
                >
                  <Icon name="calendar-month" size={18} color={styles.textSecondary.color} />
                  <Text
                    style={[
                      styles.inputFakeText,
                      !readingStartDate && { color: styles.label.color },
                    ]}
                  >
                    {readingStartDate ? formatDateBR(readingStartDate) : tr('Selecionar data')}
                  </Text>
                </TouchableOpacity>
              </>
            )}

            {statusUi === 'Lido' && (
              <View style={styles.dateRow}>
                <View style={styles.dateCol}>
                  <Text style={styles.fieldLabel}>{tr('Data de início')}</Text>
                  <TouchableOpacity
                    style={styles.inputFake}
                    onPress={openStartDatePicker}
                    activeOpacity={0.85}
                  >
                    <Icon name="calendar-month" size={18} color={styles.textSecondary.color} />
                    <Text
                      style={[
                        styles.inputFakeText,
                        !readingStartDate && { color: styles.label.color },
                      ]}
                    >
                      {readingStartDate ? formatDateBR(readingStartDate) : tr('Selecionar')}
                    </Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.dateCol}>
                  <Text style={styles.fieldLabel}>{tr('Data de conclusão')}</Text>
                  <TouchableOpacity
                    style={styles.inputFake}
                    onPress={openEndDatePicker}
                    activeOpacity={0.85}
                  >
                    <Icon name="event" size={18} color={styles.textSecondary.color} />
                    <Text
                      style={[
                        styles.inputFakeText,
                        !readingEndDate && { color: styles.label.color },
                      ]}
                    >
                      {readingEndDate ? formatDateBR(readingEndDate) : tr('Selecionar')}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {(statusUi === 'Lendo' || statusUi === 'Lido') && (
              <>
                <Text style={styles.fieldLabel}>
                  {statusUi === 'Lido' ? tr('Páginas lidas / página final') : tr('Página atual')}
                </Text>
                <TextInput
                  style={styles.input}
                  placeholder={statusUi === 'Lido' ? tr('Ex.: 320') : tr('Ex.: 120')}
                  keyboardType="numeric"
                  value={currentPage}
                  onChangeText={setCurrentPage}
                  placeholderTextColor={styles.label.color}
                />

                <Text style={styles.fieldLabel}>{tr('Comentários sobre a leitura')}</Text>
                <Controller
                  control={control}
                  name="readingComment"
                  render={({ field: { onChange, value } }) => (
                    <TextInput
                      style={[styles.input, styles.textArea]}
                      placeholder={tr('Escreva comentários, impressões ou observações')}
                      value={value ?? readingComment}
                      onChangeText={(txt) => {
                        setReadingComment(txt);
                        onChange(txt);
                      }}
                      placeholderTextColor={styles.label.color}
                      multiline
                      textAlignVertical="top"
                    />
                  )}
                />
              </>
            )}

            {statusUi === 'Lido' && (
              <>
                <Text style={styles.fieldLabel}>{tr('Resenha')}</Text>
                <Controller
                  control={control}
                  name="review"
                  render={({ field: { onChange, value } }) => (
                    <TextInput
                      style={[styles.input, styles.textArea]}
                      placeholder={tr('Escreva sua opinião sobre o livro')}
                      value={value ?? review}
                      onChangeText={(txt) => {
                        setReview(txt);
                        onChange(txt);
                      }}
                      placeholderTextColor={styles.label.color}
                      multiline
                      textAlignVertical="top"
                    />
                  )}
                />
              </>
            )}

            <Text style={[styles.labelText, { marginTop: 10 }]}>{tr('Avaliação')}</Text>

            {apiAverageRating != null ? (
              <Text style={styles.smallMuted}>
                {tr('Avaliação Google:')} {apiAverageRating.toFixed(1)}
                {apiRatingsCount > 0 ? tr(' ({{count}} avaliações)', { count: apiRatingsCount }) : ''}
              </Text>
            ) : (
              <Text style={styles.smallMuted}>{tr('Avaliação Google: não informada')}</Text>
            )}

            <View style={styles.stars}>
              {[1, 2, 3, 4, 5].map((star) => (
                <TouchableOpacity key={star} onPress={() => setRating(star)} activeOpacity={0.8}>
                  <Icon
                    name={star <= rating ? 'star' : 'star-border'}
                    size={28}
                    color={star <= rating ? styles.primary.color : styles.border.color}
                  />
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <TouchableOpacity
            style={[styles.btn, styles.primaryBtn]}
            onPress={handleSubmit(handleSaveChanges)}
            activeOpacity={0.9}
            disabled={isPickingPdf || isSaving}
          >
            <Text style={styles.btnTxt}>{tr('Adicionar Livro')}</Text>
          </TouchableOpacity>

          <View style={{ height: 24 }} />
        </ScrollView>
      </KeyboardAvoidingView>

      {isSaving && (
        <View style={styles.loadingOverlay}>
          <View style={styles.loadingCard}>
            <ActivityIndicator size="large" color={styles.secondary.color} />
            <Text style={{ marginTop: 8, color: styles.textSecondary.color, fontWeight: '700' }}>
              {savingMsg}
            </Text>
          </View>
        </View>
      )}

      {/* ✅ AdMob (rodapé fixo) */}
      {showAdFooter && !isSaving && <AdFooter styles={styles} />}
    </SafeAreaView>
  );
}

// ---------- Styles ----------
function makeStyles(theme, isDark, insets, coverHeight) {
  const t = theme || {};
  const bg = t.bg ?? (isDark ? '#0B1220' : '#F8F9FA');
  const card = t.card ?? '#FFFFFF';
  const border = t.border ?? '#E0E0E0';
  const text = t.text ?? '#2D3436';
  const textSecondary = t.textSecondary ?? '#636E72';
  const label = t.label ?? '#B2BEC3';
  const primary = t.primary ?? '#F3D00F';
  const secondary = t.secondary ?? '#4E8CFF';
  const onPrimary = '#111827';

  return StyleSheet.create({
    root: { flex: 1, backgroundColor: bg },

    onPrimary: { color: onPrimary },
    primary: { color: primary },
    secondary: { color: secondary },
    text: { color: text },
    textSecondary: { color: textSecondary },
    label: { color: label },
    border: { color: border },

    appbar: {
      backgroundColor: primary,
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 12,
      paddingTop: Math.max(10, (insets?.top ?? 0) + 6),
      paddingBottom: 10,
      borderBottomWidth: 1,
      borderBottomColor: '#F6E68B',
      gap: 10,
    },

    iconBtn: {
      width: 42,
      height: 42,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: 'rgba(0,0,0,0.05)',
    },
    iconBtnRight: { backgroundColor: '#FDE68A' },
    appbarTitle: { flex: 1, textAlign: 'center', fontSize: 18, fontWeight: '900', color: onPrimary },

    scroll: { padding: 16 },

    card: {
      backgroundColor: card,
      borderRadius: 16,
      padding: 14,
      borderWidth: 1,
      borderColor: border,
      marginBottom: 12,
      elevation: ELEV,
      shadowColor: '#000',
      shadowOpacity: 0.05,
      shadowRadius: 6,
      shadowOffset: { width: 0, height: 2 },
    },

    cover: {
      width: '100%',
      height: coverHeight,
      borderRadius: 12,
      backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#EEE',
    },
    coverEmpty: { alignItems: 'center', justifyContent: 'center' },

    title: { marginTop: 10, fontSize: 18, fontWeight: '900', color: text },
    subtitle: { marginTop: 4, fontSize: 13, fontWeight: '700', color: textSecondary },

    metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
    metaChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: border,
      backgroundColor: bg,
      maxWidth: '100%',
      flexShrink: 1,
    },
    metaChipTxt: { fontSize: 12, fontWeight: '800', color: text, flexShrink: 1, minWidth: 0 },

    smallMuted: { marginTop: 10, color: textSecondary, fontSize: 12, fontWeight: '700' },
    desc: { marginTop: 8, color: textSecondary, lineHeight: 18 },

    rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    sectionTitle: { fontSize: 14, fontWeight: '900', color: text },

    pillsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 12 },
    pill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingVertical: 10,
      paddingHorizontal: 12,
      borderRadius: 999,
      backgroundColor: card,
      borderWidth: 1,
      borderColor: border,
      maxWidth: '100%',
    },
    pillSelected: { backgroundColor: primary, borderColor: '#F6E68B' },
    pillIcon: { color: '#6B7280' },
    pillIconSelected: { color: onPrimary },
    pillTxt: { color: text, fontWeight: '900', fontSize: 13, flexShrink: 1 },
    pillTxtSelected: { color: onPrimary },

    segmented: { flexDirection: 'row', gap: 10, marginTop: 12, flexWrap: 'wrap' },
    segBtn: {
      flexGrow: 1,
      minWidth: 140,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      paddingVertical: 10,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: border,
      backgroundColor: card,
    },
    segBtnActive: {
      borderColor: '#F6E68B',
      backgroundColor: isDark ? 'rgba(243,208,15,0.12)' : 'rgba(243,208,15,0.18)',
    },
    segTxt: { fontSize: 13, fontWeight: '900', color: textSecondary },
    segTxtActive: { color: text },

    pickerWrap: {
      marginTop: 10,
      borderWidth: 1,
      borderColor: border,
      borderRadius: 12,
      backgroundColor: card,
      minHeight: 56,
      justifyContent: 'center',
      overflow: Platform.OS === 'ios' ? 'hidden' : 'visible',
    },

    pickerStyle: {
      color: text,
      width: '100%',
      height: Platform.OS === 'ios' ? 180 : 56,
      minHeight: Platform.OS === 'ios' ? 180 : 56,
    },

    input: {
      marginTop: 10,
      borderWidth: 1,
      borderColor: border,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 10,
      color: text,
      backgroundColor: card,
      fontWeight: '700',
    },

    inputFake: {
      marginTop: 10,
      borderWidth: 1,
      borderColor: border,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 14,
      backgroundColor: card,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },

    inputFakeText: {
      color: text,
      fontWeight: '700',
      fontSize: 14,
    },

    textArea: {
      minHeight: 120,
      lineHeight: 18,
      paddingTop: 12,
    },

    labelText: { marginTop: 8, color: textSecondary, fontWeight: '800' },

    radioRow: { flexDirection: 'row', alignItems: 'center', marginTop: 6, flexWrap: 'wrap' },
    radioRowWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 6 },
    radioItem: { flexDirection: 'row', alignItems: 'center' },
    radioTxt: { color: text, fontWeight: '800' },

    stars: { flexDirection: 'row', gap: 6, marginTop: 6, flexWrap: 'wrap' },

    btn: {
      marginTop: 4,
      borderRadius: 12,
      paddingVertical: 12,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: border,
      backgroundColor: card,
    },
    primaryBtn: { backgroundColor: primary, borderColor: '#F6E68B' },
    secondaryBtn: {
      marginTop: 10,
      backgroundColor: 'transparent',
      borderColor: border,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
    },
    btnTxt: { fontWeight: '900', color: onPrimary },

    loadingOverlay: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: 'rgba(0,0,0,0.25)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    loadingCard: {
      backgroundColor: card,
      borderRadius: 16,
      padding: 16,
      borderWidth: 1,
      borderColor: border,
      width: 220,
      alignItems: 'center',
      elevation: 3,
    },

    // ✅ AdMob (meio)
    adMidWrap: {
      marginTop: 4,
      marginBottom: 12,
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 8,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: border,
      backgroundColor: card,
      elevation: ELEV,
      shadowColor: '#000',
      shadowOpacity: 0.05,
      shadowRadius: 6,
      shadowOffset: { width: 0, height: 2 },
    },

    // ✅ AdMob (rodapé fixo)
    adFooter: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      paddingTop: 8,
      paddingBottom: Math.max(8, (insets?.bottom ?? 0)),
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: bg,
      borderTopWidth: 1,
      borderTopColor: border,
    },
    fieldLabel: {
      marginTop: 12,
      marginBottom: 6,
      color: text,
      fontWeight: '800',
      fontSize: 13,
    },

    dateRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginTop: 4,
    },

    dateCol: {
      width: '48%',
    },
  });
}