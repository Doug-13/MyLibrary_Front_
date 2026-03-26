// EditBooks.js
import React, { useState, useEffect, useContext, useCallback, useMemo } from 'react';
import {
  Text,
  TextInput,
  StyleSheet,
  Alert,
  View,
  Image,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  StatusBar,
  useWindowDimensions,
  Keyboard,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useForm, Controller } from 'react-hook-form';
import { RadioButton } from 'react-native-paper';
import { Picker } from '@react-native-picker/picker';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import Icon from 'react-native-vector-icons/MaterialIcons';

import ImagePicker from 'react-native-image-crop-picker';
import storage from '@react-native-firebase/storage';

import { AuthContext } from '../../../context/AuthContext.js';
import { ThemeContext } from '../../../context/ThemeContext.js';
import { API_BASE_URL } from '../../config/api.js';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { BannerAd, BannerAdSize, TestIds } from 'react-native-google-mobile-ads';

const RADIUS = 12;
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

const uniqSorted = (arr = []) =>
  Array.from(new Set(arr.map((x) => String(x || '').trim()).filter(Boolean))).sort((a, b) =>
    a.localeCompare(b)
  );

const toArray = (v) =>
  Array.isArray(v)
    ? v
    : Array.isArray(v?.books)
      ? v.books
      : Array.isArray(v?.data)
        ? v.data
        : [];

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

const formatDateBR = (date) => {
  if (!date) return '';
  try {
    return new Intl.DateTimeFormat('pt-BR').format(date instanceof Date ? date : new Date(date));
  } catch {
    const d = date instanceof Date ? date : new Date(date);
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${day}/${month}/${year}`;
  }
};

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

const toApiDate = (date) => {
  if (!date) return undefined;
  const d = date instanceof Date ? date : parseDateInputToDate(date);
  if (Number.isNaN(d.getTime())) return undefined;

  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
};

const normalizeStatus = (value) => {
  const raw = String(value || '').trim().toLowerCase();
  const plain = raw.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

  if (plain === 'lido') return 'lido';
  if (plain === 'lendo') return 'lendo';
  if (plain === 'nao lido' || plain === 'naolido' || plain === 'nao-lido' || plain === 'nao_lido') {
    return 'não lido';
  }
  return 'não lido';
};

const TypeChip = ({ label, active, onPress, theme }) => (
  <TouchableOpacity
    onPress={onPress}
    activeOpacity={0.85}
    style={[
      styles.typeChip,
      {
        borderColor: active ? theme.primary : theme.border,
        backgroundColor: active ? theme.primary : theme.card,
      },
    ]}
  >
    <Text style={[styles.typeChipTxt, { color: active ? '#111827' : theme.textSecondary }]}>
      {label}
    </Text>
  </TouchableOpacity>
);

const EditBooks = ({ route }) => {
  const navigation = useNavigation();
  const { bookId } = route.params || {};
  const { userMongoId } = useContext(AuthContext);
  const { theme, navTheme } = useContext(ThemeContext);
  const isDark = navTheme.dark;

  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();

  const adUnitId = __DEV__ ? TestIds.BANNER : 'ca-app-pub-2953229202202425/6587143312';

  const isNarrow = width < 360;
  const cardMaxWidth = 720;

  const coverW = Math.min(190, Math.max(120, Math.round(width * 0.42)));
  const coverH = Math.round(coverW * 1.5);

  const starSize = isNarrow ? 24 : 28;

  const { control, handleSubmit, setValue, reset, getValues } = useForm();

  const [isPublic, setIsPublic] = useState(true);
  const [isLearn, setIsLearn] = useState('não lido');

  const [image, setImage] = useState(null);
  const [originalImageUrl, setOriginalImageUrl] = useState(null);

  const [bookDetails, setBookDetails] = useState(null);

  const [selectedGenre, setSelectedGenre] = useState('');
  const [customGenre, setCustomGenre] = useState('');
  const [isOtherGenre, setIsOtherGenre] = useState(false);

  const [shelves, setShelves] = useState([]);
  const [shelfMode, setShelfMode] = useState('select');
  const [selectedShelf, setSelectedShelf] = useState('');
  const [newShelfName, setNewShelfName] = useState('');

  const [currentPage, setCurrentPage] = useState('');
  const [rating, setRating] = useState(0);

  const [readingStartDate, setReadingStartDate] = useState('');
  const [readingEndDate, setReadingEndDate] = useState('');
  const [readingComment, setReadingComment] = useState('');
  const [review, setReview] = useState('');

  const [isLoading, setIsLoading] = useState(false);

  const initializeForm = useCallback(() => {
    reset();

    setImage(null);
    setOriginalImageUrl(null);

    setSelectedGenre('');
    setCustomGenre('');
    setIsOtherGenre(false);

    setShelfMode('select');
    setSelectedShelf('');
    setNewShelfName('');
    setValue('prateleira', '');

    setCurrentPage('');
    setRating(0);
    setIsPublic(true);
    setIsLearn('não lido');
    setBookDetails(null);

    setReadingStartDate('');
    setReadingEndDate('');
    setReadingComment('');
    setReview('');
    setValue('readingComment', '');
    setValue('review', '');
  }, [reset, setValue]);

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

  const syncGenreFromValue = useCallback(
    (val) => {
      const v = String(val || '').trim();

      if (!v) {
        setSelectedGenre('');
        setIsOtherGenre(false);
        setCustomGenre('');
        setValue('genre', '');
        return;
      }

      const isInList = BOOK_TYPES.includes(v);
      if (isInList && v !== 'Outro') {
        setSelectedGenre(v);
        setIsOtherGenre(false);
        setCustomGenre('');
        setValue('genre', v);
      } else {
        setSelectedGenre('Outro');
        setIsOtherGenre(true);
        setCustomGenre(v);
        setValue('genre', v);
      }
    },
    [setValue]
  );

  const handleImagePick = useCallback(() => {
    ImagePicker.openPicker({
      width: 600,
      height: 900,
      cropping: true,
      compressImageQuality: 0.85,
      mediaType: 'photo',
      includeBase64: false,
      cropperToolbarTitle: 'Cortar capa',
    })
      .then((img) => {
        setImage(img.path);
      })
      .catch((error) => {
        if (error?.code !== 'E_PICKER_CANCELLED') {
          Alert.alert('Erro', 'Não foi possível selecionar a imagem');
        }
      });
  }, []);

  const deleteOldPhotoIfNeeded = useCallback(async (oldUrl, newLocalPath) => {
    if (!oldUrl) return;
    if (newLocalPath && !/^https?:\/\//i.test(newLocalPath) && newLocalPath !== oldUrl) {
      try {
        await storage().refFromURL(oldUrl).delete();
      } catch {}
    }
  }, []);

  const uploadNewPhotoIfNeeded = useCallback(async (localOrRemote, uid) => {
    if (!localOrRemote) return null;

    if (/^https?:\/\//i.test(localOrRemote)) return localOrRemote;

    let uploadUri = localOrRemote;
    if (Platform.OS === 'ios' && uploadUri.startsWith('file://')) {
      uploadUri = uploadUri.replace('file://', '');
    }

    const fileName = `${uid}-${Date.now()}.jpg`;
    const ref = storage().ref(`images/books/${uid}/${fileName}`);
    await ref.putFile(uploadUri);
    return await ref.getDownloadURL();
  }, []);

  useEffect(() => {
    let alive = true;

    (async () => {
      if (!userMongoId) {
        if (alive) setShelves([]);
        return;
      }

      try {
        const resp = await fetch(`${API_BASE_URL}/books/${userMongoId}/with-loans`);
        const raw = await resp.json().catch(() => null);
        const list = toArray(raw);
        const found = uniqSorted(list.map((b) => b?.prateleira));
        if (alive) setShelves(found);
      } catch {
        if (alive) setShelves([]);
      }
    })();

    return () => {
      alive = false;
    };
  }, [userMongoId]);

  const fetchBookDetails = useCallback(async () => {
    if (!bookId) return initializeForm();

    try {
      setIsLoading(true);
      const resp = await fetch(`${API_BASE_URL}/books/${bookId}/book`);
      const data = await resp.json();
      if (!resp.ok) throw new Error('Não foi possível obter os detalhes do livro');

      setBookDetails(data);

      setValue('title', data.title || '');
      setValue('author', data.author || '');
      setValue('publisher', data.publisher || '');
      setValue('publishedDate', data.publishedDate || '');
      setValue('description', data.description || '');
      setValue('page_count', data.page_count || '');
      setValue('visibility', data.visibility || 'public');
      setValue('rating', data.rating || 0);
      setValue('status', data.status || 'não lido');
      setValue('currentPage', data.currentPage || '');
      setValue('readingComment', data.readingComment || '');
      setValue('review', data.review || '');

      const shelf = String(data.prateleira || '').trim();
      setValue('prateleira', shelf);
      setSelectedShelf(shelf);
      setShelfMode('select');
      setNewShelfName('');
      if (shelf) setShelves((prev) => uniqSorted([...(prev || []), shelf]));

      const initialGenre = String(data.genre || mapApiCategoryToType(data.categories) || '').trim();
      syncGenreFromValue(initialGenre);

      const url = data.image_url || null;
      setOriginalImageUrl(url);
      setImage(url);

      setIsPublic((data.visibility || 'public') === 'public');
      setIsLearn(normalizeStatus(data.status || 'não lido'));
      setRating(Number(data.rating) || 0);
      setCurrentPage(String(data.currentPage || ''));
      setReadingStartDate(data.readingStartDate ? toApiDate(data.readingStartDate) : '');
      setReadingEndDate(data.readingEndDate ? toApiDate(data.readingEndDate) : '');
      setReadingComment(String(data.readingComment || ''));
      setReview(String(data.review || ''));
    } catch (e) {
      console.error(e);
      Alert.alert('Erro', e.message || 'Erro ao buscar detalhes do livro.');
    } finally {
      setIsLoading(false);
    }
  }, [bookId, initializeForm, setValue, syncGenreFromValue]);

  useFocusEffect(
    React.useCallback(() => {
      fetchBookDetails();
      return () => {};
    }, [fetchBookDetails])
  );

  const handleCreateShelfAndSelect = useCallback(() => {
    const name = String(newShelfName || '').trim();
    if (!name) {
      Alert.alert('Atenção', 'Digite um nome para a nova prateleira.');
      return;
    }

    setShelves((prev) => uniqSorted([...(prev || []), name]));
    setSelectedShelf(name);
    setShelfMode('select');
    setNewShelfName('');
    setValue('prateleira', name);
  }, [newShelfName, setValue]);

  const handleSaveChanges = useCallback(
    async (data) => {
      setIsLoading(true);
      try {
        const pageCountNum = parseInt(String(data.page_count || 0).replace(/[^\d]/g, ''), 10) || 0;
        const currentPageNum = parseInt(String(currentPage || 0).replace(/[^\d]/g, ''), 10) || 0;

        if ((isLearn === 'lendo' || isLearn === 'lido') && pageCountNum > 0 && currentPageNum > pageCountNum) {
          Alert.alert('Atenção', 'A página atual não pode ser maior que o total de páginas do livro.');
          setIsLoading(false);
          return;
        }

        if (isLearn === 'lido' && pageCountNum > 0 && currentPageNum === 0) {
          Alert.alert('Atenção', 'Informe a página final do livro.');
          setIsLoading(false);
          return;
        }

        await deleteOldPhotoIfNeeded(originalImageUrl, image);
        const image_url = (await uploadNewPhotoIfNeeded(image, userMongoId)) ?? originalImageUrl ?? '';

        const payload = {
          title: data.title,
          author: data.author,
          publisher: data.publisher,
          publishedDate: data.publishedDate,
          description: data.description,
          page_count: data.page_count,
          visibility: isPublic ? 'public' : 'private',
          image_url,
          owner_id: userMongoId,

          genre: isOtherGenre ? customGenre : selectedGenre || data.genre || '',
          prateleira: (data.prateleira || '').trim(),

          status: isLearn,
          currentPage:
            isLearn === 'lendo' || isLearn === 'lido'
              ? currentPageNum
              : 0,
          rating,

          readingStartDate: readingStartDate ? toApiDate(readingStartDate) : null,
          readingEndDate: isLearn === 'lido' && readingEndDate ? toApiDate(readingEndDate) : null,
          readingComment: String(getValues('readingComment') || readingComment || '').trim(),
          review: isLearn === 'lido' ? String(getValues('review') || review || '').trim() : '',
        };

        const url = bookId ? `${API_BASE_URL}/books/${bookId}` : `${API_BASE_URL}/books`;
        const method = bookId ? 'PUT' : 'POST';

        const resp = await fetch(url, {
          method,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });

        if (!resp.ok) {
          throw new Error(bookId ? 'Não foi possível atualizar o livro.' : 'Não foi possível criar o livro.');
        }

        Alert.alert('Sucesso', bookId ? 'Livro atualizado com sucesso!' : 'Livro criado com sucesso!');
        navigation.goBack();
      } catch (e) {
        console.error('Erro ao salvar:', e);
        Alert.alert('Erro', e.message || 'Erro ao salvar os dados.');
      } finally {
        setIsLoading(false);
      }
    },
    [
      bookId,
      image,
      originalImageUrl,
      isPublic,
      isOtherGenre,
      customGenre,
      selectedGenre,
      isLearn,
      currentPage,
      rating,
      userMongoId,
      navigation,
      deleteOldPhotoIfNeeded,
      uploadNewPhotoIfNeeded,
      readingStartDate,
      readingEndDate,
      readingComment,
      review,
      getValues,
    ]
  );

  const handleDeleteBook = useCallback(() => {
    if (!bookId) return;
    Alert.alert(
      'Confirmação',
      'Tem certeza de que deseja deletar este livro?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Deletar',
          style: 'destructive',
          onPress: async () => {
            try {
              setIsLoading(true);

              const urlToDelete = originalImageUrl || image;
              if (urlToDelete && /^https?:\/\//i.test(urlToDelete)) {
                try {
                  await storage().refFromURL(urlToDelete).delete();
                } catch {}
              }

              const resp = await fetch(`${API_BASE_URL}/books/${bookId}`, { method: 'DELETE' });
              if (!resp.ok) throw new Error('Não foi possível deletar o livro.');
              Alert.alert('Sucesso', 'Livro deletado com sucesso!');
              navigation.goBack();
            } catch (e) {
              Alert.alert('Erro', e.message || 'Erro ao deletar o livro.');
            } finally {
              setIsLoading(false);
            }
          },
        },
      ],
      { cancelable: true }
    );
  }, [bookId, originalImageUrl, image, navigation]);

  const renderRating = () => (
    <View style={styles.ratingContainer}>
      <Text style={[styles.label, { color: theme.textSecondary }]}>Avaliação do Livro</Text>
      <View style={styles.stars}>
        {[1, 2, 3, 4, 5].map((star) => (
          <TouchableOpacity
            key={star}
            onPress={() => setRating(star)}
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
          >
            <Icon
              name={star <= rating ? 'star' : 'star-border'}
              size={starSize}
              color="#fdd835"
              style={{ marginRight: 4 }}
            />
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );

  const tile = isDark ? 'rgba(255,255,255,0.06)' : '#F1F5F9';

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.primary }} edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor={theme.primary} translucent={false} />

      <SafeAreaView style={[styles.root, { backgroundColor: theme.bg }]} edges={['left', 'right', 'bottom']}>
        <View style={[styles.hero, { backgroundColor: theme.primary, borderBottomColor: '#F6E68B' }]}>
          <View style={styles.heroRow}>
            <TouchableOpacity
              onPress={() => navigation.goBack()}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Icon name="arrow-back" size={26} color="#111827" />
            </TouchableOpacity>

            <Text style={[styles.heroTitle, { color: '#111827' }]} numberOfLines={1}>
              {bookId ? 'Editar Livro' : 'Novo Livro'}
            </Text>

            <TouchableOpacity
              onPress={handleSubmit(handleSaveChanges)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Icon name="save" size={24} color="#111827" />
            </TouchableOpacity>
          </View>
        </View>

        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={{ flex: 1 }}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}
        >
          <ScrollView
            contentContainerStyle={[
              styles.scroll,
              { paddingBottom: 24 + insets.bottom, alignItems: 'center' },
            ]}
            keyboardShouldPersistTaps="handled"
          >
            <View style={[styles.adWrap, { maxWidth: cardMaxWidth }]}>
              <BannerAd
                unitId={adUnitId}
                size={BannerAdSize.BANNER}
                requestOptions={{ requestNonPersonalizedAdsOnly: true }}
                onAdLoaded={() => console.log('[AdMob] EditBooks banner loaded')}
                onAdFailedToLoad={(e) => console.log('[AdMob] EditBooks banner failed:', e)}
              />
            </View>

            <View
              style={[
                styles.card,
                styles.cardLimit,
                { backgroundColor: theme.card, borderColor: theme.border, maxWidth: cardMaxWidth },
              ]}
            >
              <View style={{ alignItems: 'center' }}>
                {image ? (
                  <Image
                    source={{ uri: image }}
                    style={[styles.bookImage, { width: coverW, height: coverH, backgroundColor: tile }]}
                  />
                ) : (
                  <View
                    style={[
                      styles.placeholder,
                      { width: coverW, height: coverH, backgroundColor: tile, borderColor: theme.border },
                    ]}
                  >
                    <Text style={{ color: theme.textSecondary }}>Imagem não disponível</Text>
                  </View>
                )}

                <TouchableOpacity
                  onPress={handleImagePick}
                  style={[styles.imagePicker, { backgroundColor: theme.primary, borderColor: '#E9CC16' }]}
                  activeOpacity={0.9}
                >
                  <Icon name="photo-library" size={20} color="#111827" />
                  <Text style={[styles.imageText, { color: '#111827' }]}> Nova Capa</Text>
                </TouchableOpacity>
              </View>
            </View>

            <View
              style={[
                styles.card,
                styles.cardLimit,
                { backgroundColor: theme.card, borderColor: theme.border, maxWidth: cardMaxWidth },
              ]}
            >
              <Text style={[styles.sectionTitle, { color: theme.text }]}>Informações</Text>

              <Text style={[styles.label, { color: theme.textSecondary }]}>Título</Text>
              <Controller
                control={control}
                name="title"
                defaultValue=""
                render={({ field: { onChange, value } }) => (
                  <TextInput
                    style={[
                      styles.input,
                      { backgroundColor: theme.card, borderColor: theme.border, color: theme.text },
                    ]}
                    placeholder="Digite o título do livro"
                    placeholderTextColor={theme.label}
                    value={value}
                    onChangeText={onChange}
                  />
                )}
              />

              <Text style={[styles.label, { color: theme.textSecondary }]}>Autor</Text>
              <Controller
                control={control}
                name="author"
                defaultValue=""
                render={({ field: { onChange, value } }) => (
                  <TextInput
                    style={[
                      styles.input,
                      { backgroundColor: theme.card, borderColor: theme.border, color: theme.text },
                    ]}
                    placeholder="Digite o autor do livro"
                    placeholderTextColor={theme.label}
                    value={value}
                    onChangeText={onChange}
                  />
                )}
              />

              <Text style={[styles.label, { color: theme.textSecondary }]}>Editora</Text>
              <Controller
                control={control}
                name="publisher"
                defaultValue=""
                render={({ field: { onChange, value } }) => (
                  <TextInput
                    style={[
                      styles.input,
                      { backgroundColor: theme.card, borderColor: theme.border, color: theme.text },
                    ]}
                    placeholder="Digite a editora"
                    placeholderTextColor={theme.label}
                    value={value}
                    onChangeText={onChange}
                  />
                )}
              />

              <Text style={[styles.label, { color: theme.textSecondary }]}>Número de páginas</Text>
              <Controller
                control={control}
                name="page_count"
                defaultValue=""
                render={({ field: { onChange, value } }) => (
                  <TextInput
                    style={[
                      styles.input,
                      { backgroundColor: theme.card, borderColor: theme.border, color: theme.text },
                    ]}
                    placeholder="Quantidade de páginas"
                    placeholderTextColor={theme.label}
                    keyboardType="numeric"
                    value={value ? String(value) : ''}
                    onChangeText={onChange}
                  />
                )}
              />

              <Text style={[styles.label, { color: theme.textSecondary }]}>Gênero</Text>

              <View style={styles.rowBetween}>
                <Text style={[styles.smallMuted, { color: theme.textSecondary }]}>Toque para selecionar</Text>
                <TouchableOpacity
                  onPress={() => Alert.alert('Gênero', 'Escolha um tipo ou use "Outro" para digitar.')}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Icon name="help-outline" size={20} color={theme.textSecondary} />
                </TouchableOpacity>
              </View>

              <View style={styles.pillsWrap}>
                {BOOK_TYPES.map((t) => (
                  <TypeChip
                    key={t}
                    label={t}
                    active={selectedGenre === t}
                    theme={theme}
                    onPress={() => {
                      if (t === 'Outro') {
                        setSelectedGenre('Outro');
                        setIsOtherGenre(true);
                        setValue('genre', customGenre || '');
                        return;
                      }

                      setSelectedGenre(t);
                      setIsOtherGenre(false);
                      setCustomGenre('');
                      setValue('genre', t);
                    }}
                  />
                ))}
              </View>

              {isOtherGenre && (
                <TextInput
                  style={[
                    styles.input,
                    { marginTop: 10, backgroundColor: theme.card, borderColor: theme.border, color: theme.text },
                  ]}
                  placeholder="Digite o gênero (ex.: Distopia)"
                  placeholderTextColor={theme.label}
                  value={customGenre}
                  onChangeText={(txt) => {
                    setCustomGenre(txt);
                    setValue('genre', txt);
                  }}
                />
              )}

              <Text style={[styles.label, { color: theme.textSecondary }]}>Prateleira</Text>

              <View style={styles.rowBetween}>
                <Text style={[styles.smallMuted, { color: theme.textSecondary }]}>Onde este livro vai ficar?</Text>
                <TouchableOpacity
                  onPress={() => Alert.alert('Prateleira', 'Ex.: Favoritos, 2025, Para emprestar...')}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Icon name="help-outline" size={20} color={theme.textSecondary} />
                </TouchableOpacity>
              </View>

              <View style={[styles.segmented, isNarrow && { flexDirection: 'column' }]}>
                <TouchableOpacity
                  style={[
                    styles.segBtn,
                    { borderColor: theme.border, backgroundColor: theme.card },
                    shelfMode === 'select' && { borderColor: theme.primary, backgroundColor: theme.primary },
                    isNarrow && { width: '100%' },
                  ]}
                  onPress={() => setShelfMode('select')}
                  activeOpacity={0.85}
                >
                  <Icon
                    name="library-books"
                    size={18}
                    color={shelfMode === 'select' ? '#111827' : theme.textSecondary}
                  />
                  <Text
                    style={[
                      styles.segTxt,
                      { color: shelfMode === 'select' ? '#111827' : theme.textSecondary },
                    ]}
                  >
                    Escolher
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.segBtn,
                    { borderColor: theme.border, backgroundColor: theme.card },
                    shelfMode === 'create' && { borderColor: theme.primary, backgroundColor: theme.primary },
                    isNarrow && { width: '100%' },
                  ]}
                  onPress={() => setShelfMode('create')}
                  activeOpacity={0.85}
                >
                  <Icon
                    name="add-circle-outline"
                    size={18}
                    color={shelfMode === 'create' ? '#111827' : theme.textSecondary}
                  />
                  <Text
                    style={[
                      styles.segTxt,
                      { color: shelfMode === 'create' ? '#111827' : theme.textSecondary },
                    ]}
                  >
                    Criar
                  </Text>
                </TouchableOpacity>
              </View>

              <Controller
                control={control}
                name="prateleira"
                defaultValue=""
                render={({ field: { onChange, value } }) => (
                  <>
                    {shelfMode === 'select' ? (
                      <View
                        style={[
                          styles.pickerWrap,
                          { borderColor: theme.border, backgroundColor: theme.card, marginTop: 10 },
                        ]}
                      >
                        <Picker
                          selectedValue={selectedShelf}
                          onValueChange={(val) => {
                            setSelectedShelf(val);
                            onChange(val);
                          }}
                          dropdownIconColor={theme.textSecondary}
                          mode="dropdown"
                        >
                          <Picker.Item label="Selecione uma prateleira" value="" />
                          {shelves.map((s) => (
                            <Picker.Item key={s} label={s} value={s} />
                          ))}
                        </Picker>
                      </View>
                    ) : (
                      <View style={{ marginTop: 10 }}>
                        <TextInput
                          style={[
                            styles.input,
                            { backgroundColor: theme.card, borderColor: theme.border, color: theme.text },
                          ]}
                          placeholder="Nome da nova prateleira (ex.: Favoritos)"
                          placeholderTextColor={theme.label}
                          value={newShelfName}
                          onChangeText={(txt) => {
                            setNewShelfName(txt);
                            onChange(txt);
                          }}
                        />

                        <TouchableOpacity
                          style={[
                            styles.inlineBtn,
                            { borderColor: theme.border, backgroundColor: theme.card },
                          ]}
                          onPress={handleCreateShelfAndSelect}
                          activeOpacity={0.85}
                        >
                          <Icon name="add" size={18} color={theme.text} />
                          <Text style={[styles.inlineBtnTxt, { color: theme.text }]}>Criar e selecionar</Text>
                        </TouchableOpacity>
                      </View>
                    )}

                    {!!String(value || '').trim() && (
                      <Text style={[styles.smallMuted, { color: theme.textSecondary, marginTop: 8 }]}>
                        Selecionado:{' '}
                        <Text style={{ fontWeight: '800', color: theme.text }}>{String(value).trim()}</Text>
                      </Text>
                    )}
                  </>
                )}
              />

              <Text style={[styles.label, { color: theme.textSecondary }]}>Data de publicação</Text>
              <Controller
                control={control}
                name="publishedDate"
                defaultValue=""
                render={({ field: { value } }) => (
                  <TextInput
                    style={[
                      styles.input,
                      { backgroundColor: theme.card, borderColor: theme.border, color: theme.text },
                    ]}
                    placeholder="Data de publicação"
                    placeholderTextColor={theme.label}
                    value={value}
                    editable
                  />
                )}
              />

              <Text style={[styles.label, { color: theme.textSecondary }]}>Descrição</Text>
              <Controller
                control={control}
                name="description"
                defaultValue=""
                render={({ field: { onChange, value } }) => (
                  <TextInput
                    style={[
                      styles.textArea,
                      { backgroundColor: theme.card, borderColor: theme.border, color: theme.text },
                    ]}
                    placeholder="Descrição"
                    placeholderTextColor={theme.label}
                    value={value}
                    onChangeText={onChange}
                    multiline
                    numberOfLines={8}
                  />
                )}
              />
            </View>

            <View
              style={[
                styles.card,
                styles.cardLimit,
                { backgroundColor: theme.card, borderColor: theme.border, maxWidth: cardMaxWidth },
              ]}
            >
              <Text style={[styles.sectionTitle, { color: theme.text }]}>Progresso da leitura</Text>

              <Text style={[styles.label, { color: theme.textSecondary }]}>Visibilidade</Text>
              <View style={styles.radioGroup}>
                <View style={styles.radioItem}>
                  <RadioButton
                    value="public"
                    status={isPublic ? 'checked' : 'unchecked'}
                    onPress={() => setIsPublic(true)}
                    color={theme.primary}
                    uncheckedColor={theme.label}
                  />
                  <Text style={[styles.radioLabel, { color: theme.text }]}>Público</Text>
                </View>
                <View style={styles.radioItem}>
                  <RadioButton
                    value="private"
                    status={!isPublic ? 'checked' : 'unchecked'}
                    onPress={() => setIsPublic(false)}
                    color={theme.primary}
                    uncheckedColor={theme.label}
                  />
                  <Text style={[styles.radioLabel, { color: theme.text }]}>Privado</Text>
                </View>
              </View>

              <Text style={[styles.label, { color: theme.textSecondary }]}>Status de leitura</Text>
              <View style={styles.radioGroup}>
                {['lido', 'lendo', 'não lido'].map((opt) => (
                  <View key={opt} style={styles.radioItem}>
                    <RadioButton
                      value={opt}
                      status={isLearn === opt ? 'checked' : 'unchecked'}
                      onPress={() => {
                        setIsLearn(opt);

                        if (opt === 'lendo' && !readingStartDate) {
                          setReadingStartDate(toApiDate(new Date()));
                        }

                        if (opt === 'lido') {
                          const today = toApiDate(new Date());

                          if (!readingStartDate) setReadingStartDate(today);
                          if (!readingEndDate) setReadingEndDate(today);

                          const pageCountNum = parseInt(String(getValues('page_count') || 0).replace(/[^\d]/g, ''), 10) || 0;
                          if (!currentPage && pageCountNum > 0) {
                            setCurrentPage(String(pageCountNum));
                          }
                        }

                        if (opt === 'não lido') {
                          setCurrentPage('');
                          setReadingStartDate('');
                          setReadingEndDate('');
                        }
                      }}
                      color={theme.primary}
                      uncheckedColor={theme.label}
                    />
                    <Text style={[styles.radioLabel, { color: theme.text }]}>
                      {opt === 'não lido' ? 'Não lido' : opt[0].toUpperCase() + opt.slice(1)}
                    </Text>
                  </View>
                ))}
              </View>

              {isLearn === 'lendo' && (
                <>
                  <Text style={[styles.fieldLabel, { color: theme.text }]}>Data de início da leitura</Text>
                  <TouchableOpacity
                    style={[styles.inputFake, { borderColor: theme.border, backgroundColor: theme.card }]}
                    onPress={openStartDatePicker}
                    activeOpacity={0.85}
                  >
                    <Icon name="calendar-month" size={18} color={theme.textSecondary} />
                    <Text
                      style={[
                        styles.inputFakeText,
                        { color: readingStartDate ? theme.text : theme.label },
                      ]}
                    >
                      {readingStartDate ? formatDateBR(readingStartDate) : 'Selecionar data'}
                    </Text>
                  </TouchableOpacity>
                </>
              )}

              {isLearn === 'lido' && (
                <View style={styles.dateRow}>
                  <View style={styles.dateCol}>
                    <Text style={[styles.fieldLabel, { color: theme.text }]}>Data de início</Text>
                    <TouchableOpacity
                      style={[styles.inputFake, { borderColor: theme.border, backgroundColor: theme.card }]}
                      onPress={openStartDatePicker}
                      activeOpacity={0.85}
                    >
                      <Icon name="calendar-month" size={18} color={theme.textSecondary} />
                      <Text
                        style={[
                          styles.inputFakeText,
                          { color: readingStartDate ? theme.text : theme.label },
                        ]}
                      >
                        {readingStartDate ? formatDateBR(readingStartDate) : 'Selecionar'}
                      </Text>
                    </TouchableOpacity>
                  </View>

                  <View style={styles.dateCol}>
                    <Text style={[styles.fieldLabel, { color: theme.text }]}>Data de conclusão</Text>
                    <TouchableOpacity
                      style={[styles.inputFake, { borderColor: theme.border, backgroundColor: theme.card }]}
                      onPress={openEndDatePicker}
                      activeOpacity={0.85}
                    >
                      <Icon name="event" size={18} color={theme.textSecondary} />
                      <Text
                        style={[
                          styles.inputFakeText,
                          { color: readingEndDate ? theme.text : theme.label },
                        ]}
                      >
                        {readingEndDate ? formatDateBR(readingEndDate) : 'Selecionar'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}

              {(isLearn === 'lendo' || isLearn === 'lido') && (
                <>
                  <Text style={[styles.fieldLabel, { color: theme.text }]}>
                    {isLearn === 'lido' ? 'Páginas lidas / página final' : 'Página atual'}
                  </Text>
                  <TextInput
                    style={[
                      styles.input,
                      { backgroundColor: theme.card, borderColor: theme.border, color: theme.text },
                    ]}
                    placeholder={isLearn === 'lido' ? 'Ex.: 320' : 'Ex.: 120'}
                    placeholderTextColor={theme.label}
                    keyboardType="numeric"
                    value={currentPage}
                    onChangeText={setCurrentPage}
                  />

                  <Text style={[styles.fieldLabel, { color: theme.text }]}>Comentários sobre a leitura</Text>
                  <Controller
                    control={control}
                    name="readingComment"
                    defaultValue=""
                    render={({ field: { onChange, value } }) => (
                      <TextInput
                        style={[
                          styles.textArea,
                          { backgroundColor: theme.card, borderColor: theme.border, color: theme.text },
                        ]}
                        placeholder="Escreva comentários, impressões ou observações"
                        placeholderTextColor={theme.label}
                        value={value ?? readingComment}
                        onChangeText={(txt) => {
                          setReadingComment(txt);
                          onChange(txt);
                        }}
                        multiline
                        numberOfLines={5}
                      />
                    )}
                  />
                </>
              )}

              {isLearn === 'lido' && (
                <>
                  <Text style={[styles.fieldLabel, { color: theme.text }]}>Resenha</Text>
                  <Controller
                    control={control}
                    name="review"
                    defaultValue=""
                    render={({ field: { onChange, value } }) => (
                      <TextInput
                        style={[
                          styles.textArea,
                          { backgroundColor: theme.card, borderColor: theme.border, color: theme.text },
                        ]}
                        placeholder="Escreva sua opinião sobre o livro"
                        placeholderTextColor={theme.label}
                        value={value ?? review}
                        onChangeText={(txt) => {
                          setReview(txt);
                          onChange(txt);
                        }}
                        multiline
                        numberOfLines={5}
                      />
                    )}
                  />
                </>
              )}

              {renderRating()}
            </View>

            <View style={[styles.actionsWrap, { maxWidth: cardMaxWidth }]}>
              <View style={[styles.actionsRow, isNarrow && { flexDirection: 'column' }]}>
                <TouchableOpacity
                  style={[
                    styles.btn,
                    { backgroundColor: theme.secondary, borderColor: '#3B79E6' },
                    isNarrow && { width: '100%' },
                  ]}
                  onPress={handleSubmit(handleSaveChanges)}
                  activeOpacity={0.9}
                >
                  <Text style={styles.btnText}>{bookId ? 'Salvar alterações' : 'Criar livro'}</Text>
                </TouchableOpacity>

                {!!bookId && (
                  <TouchableOpacity
                    style={[
                      styles.btn,
                      { backgroundColor: theme.error, borderColor: isDark ? '#8A1621' : '#B51F2D' },
                      isNarrow && { width: '100%' },
                    ]}
                    onPress={handleDeleteBook}
                    activeOpacity={0.9}
                  >
                    <Text style={styles.btnText}>Deletar livro</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>

            <View style={{ height: 24 }} />
          </ScrollView>
        </KeyboardAvoidingView>

        {isLoading && (
          <View
            style={[
              styles.loadingOverlay,
              { backgroundColor: isDark ? 'rgba(0,0,0,0.45)' : 'rgba(255,255,255,0.6)' },
            ]}
          >
            <ActivityIndicator size="large" color={theme.secondary} />
          </View>
        )}
      </SafeAreaView>
    </SafeAreaView>
  );
};

export default EditBooks;

const styles = StyleSheet.create({
  root: { flex: 1 },

  hero: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  heroRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  heroTitle: { fontSize: 18, fontWeight: '800', flex: 1, textAlign: 'center' },

  scroll: { padding: 16, width: '100%' },

  adWrap: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },

  cardLimit: {
    width: '100%',
    alignSelf: 'center',
  },

  card: {
    borderRadius: RADIUS,
    borderWidth: 1,
    padding: 14,
    marginBottom: 12,
    elevation: ELEV,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },

  bookImage: {
    borderRadius: 10,
    marginBottom: 10,
    resizeMode: 'cover',
  },
  placeholder: {
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
    borderWidth: 1,
  },
  imagePicker: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  imageText: { fontWeight: '800' },

  sectionTitle: { fontSize: 14, fontWeight: '800', marginBottom: 8 },
  label: { fontSize: 12, fontWeight: '800', marginTop: 8, marginBottom: 6 },
  fieldLabel: { fontSize: 13, fontWeight: '800', marginTop: 12, marginBottom: 6 },

  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    width: '100%',
  },
  inputFake: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  inputFakeText: {
    fontWeight: '700',
    fontSize: 14,
  },
  textArea: {
    minHeight: 120,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    textAlignVertical: 'top',
    width: '100%',
  },
  pickerWrap: {
    borderWidth: 1,
    borderRadius: 10,
    overflow: 'hidden',
    width: '100%',
  },

  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  smallMuted: { fontSize: 12, marginBottom: 6 },

  pillsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 6,
  },
  typeChip: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    marginRight: 8,
    marginBottom: 8,
  },
  typeChipTxt: { fontSize: 12, fontWeight: '800' },

  segmented: { flexDirection: 'row', marginTop: 10, gap: 10 },
  segBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  segTxt: { marginLeft: 8, fontWeight: '800', fontSize: 12 },

  inlineBtn: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  inlineBtnTxt: { marginLeft: 8, fontWeight: '800' },

  radioGroup: { flexDirection: 'row', alignItems: 'center', marginTop: 6, flexWrap: 'wrap' },
  radioItem: { flexDirection: 'row', alignItems: 'center', marginRight: 16, marginBottom: 4 },
  radioLabel: { fontSize: 13 },

  dateRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  dateCol: {
    width: '48%',
  },

  ratingContainer: { marginTop: 14 },
  stars: { flexDirection: 'row', marginTop: 6, flexWrap: 'wrap' },

  actionsWrap: {
    width: '100%',
    alignSelf: 'center',
    paddingHorizontal: 0,
    marginTop: 4,
  },
  actionsRow: { flexDirection: 'row', gap: 10 },

  btn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    elevation: ELEV,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 4 },
    borderWidth: 1,
  },
  btnText: { color: '#fff', fontWeight: '800' },

  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
});