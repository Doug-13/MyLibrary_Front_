// EditBooks.js
import React, { useState, useEffect, useContext, useCallback } from 'react';
import {
  SafeAreaView,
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
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useForm, Controller } from 'react-hook-form';
import { RadioButton } from 'react-native-paper';
import { Picker } from '@react-native-picker/picker';
import DateTimePickerModal from 'react-native-modal-datetime-picker';
import Icon from 'react-native-vector-icons/MaterialIcons';
// import * as ImagePicker from 'expo-image-picker';

import { storage } from '../../firebase/firebase.config.js';
import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';

import { AuthContext } from '../../../context/AuthContext.js';
import { ThemeContext } from '../../../context/ThemeContext.js';
import { API_BASE_URL } from '../../config/api.js';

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

// ---------- Helpers ----------
const uniqSorted = (arr = []) =>
  Array.from(new Set(arr.map((x) => String(x || '').trim()).filter(Boolean))).sort((a, b) =>
    a.localeCompare(b)
  );

const toArray = (v) =>
  Array.isArray(v) ? v
    : Array.isArray(v?.books) ? v.books
      : Array.isArray(v?.data) ? v.data
        : [];

// (Opcional) se você ainda receber categorias da API e quiser inferir tipo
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
    <Text style={[styles.typeChipTxt, { color: active ? theme.text : theme.textSecondary }]}>
      {label}
    </Text>
  </TouchableOpacity>
);

// ---------- Screen ----------
const EditBooks = ({ route }) => {
  const navigation = useNavigation();
  const { bookId } = route.params || {};
  const { userMongoId } = useContext(AuthContext);
  const { theme, navTheme } = useContext(ThemeContext);
  const isDark = navTheme.dark;

  const { control, handleSubmit, setValue, reset } = useForm();

  const [isPublic, setIsPublic] = useState(true);
  const [isLearn, setIsLearn] = useState('não lido');

  const [image, setImage] = useState(null);
  const [isImageFromAPI, setIsImageFromAPI] = useState(false);

  const [bookDetails, setBookDetails] = useState(null);

  // Gênero por chips + outro
  const [selectedGenre, setSelectedGenre] = useState('');
  const [customGenre, setCustomGenre] = useState('');
  const [isOtherGenre, setIsOtherGenre] = useState(false);

  // Prateleira (select/criar)
  const [shelves, setShelves] = useState([]);
  const [shelfMode, setShelfMode] = useState('select'); // 'select' | 'create'
  const [selectedShelf, setSelectedShelf] = useState('');
  const [newShelfName, setNewShelfName] = useState('');

  const [currentPage, setCurrentPage] = useState('');
  const [rating, setRating] = useState(0);

  const [isLoading, setIsLoading] = useState(false);
  const [isDatePickerVisible, setDatePickerVisibility] = useState(false);

  const initializeForm = useCallback(() => {
    reset();
    setImage(null);
    setIsImageFromAPI(false);

    // gênero
    setSelectedGenre('');
    setCustomGenre('');
    setIsOtherGenre(false);

    // prateleira (não limpa shelves carregadas)
    setShelfMode('select');
    setSelectedShelf('');
    setNewShelfName('');
    setValue('prateleira', '');

    setCurrentPage('');
    setRating(0);
    setIsPublic(true);
    setIsLearn('não lido');
    setBookDetails(null);
  }, [reset, setValue]);

  const formatarData = (data) => {
    const dia = String(data.getDate()).padStart(2, '0');
    const mes = String(data.getMonth() + 1).padStart(2, '0');
    const ano = data.getFullYear();
    return `${dia}/${mes}/${ano}`;
  };

  const showDatePicker = () => setDatePickerVisibility(true);
  const hideDatePicker = () => setDatePickerVisibility(false);
  const handleConfirm = (date) => {
    setValue('publishedDate', formatarData(date));
    hideDatePicker();
  };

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
        // custom
        setSelectedGenre('Outro');
        setIsOtherGenre(true);
        setCustomGenre(v);
        setValue('genre', v);
      }
    },
    [setValue]
  );

  // Carrega prateleiras (para escolher) a partir dos livros do usuário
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

      // ✅ prateleira
      const shelf = String(data.prateleira || '').trim();
      setValue('prateleira', shelf);
      setSelectedShelf(shelf);
      setShelfMode('select');
      setNewShelfName('');
      if (shelf) setShelves((prev) => uniqSorted([...(prev || []), shelf]));

      // ✅ gênero (chips)
      const initialGenre = String(data.genre || mapApiCategoryToType(data.categories) || '').trim();
      syncGenreFromValue(initialGenre);

      setImage(data.image_url || null);
      setIsImageFromAPI(!!data.image_url);

      setIsPublic((data.visibility || 'public') === 'public');
      setIsLearn(data.status || 'não lido');
      setRating(Number(data.rating) || 0);
      setCurrentPage(String(data.currentPage || ''));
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

  const handleImagePicker = async () => {
    Alert.alert(
      'Selecione da galeria!',
      // 'Você quer tirar uma foto ou escolher da galeria?',
      [
        // { text: 'Tirar Foto', onPress: () => Alert.alert('Dica', 'Ative o ImagePicker para usar a câmera.') },
        { text: 'Escolher da Galeria', onPress: () => Alert.alert('Dica', 'Ative o ImagePicker para usar a galeria.') },
        { text: 'Cancelar', style: 'cancel' },
      ],
      { cancelable: true }
    );
  };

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
        let image_url = '';

        if (image && !isImageFromAPI) {
          const response = await fetch(image);
          const blob = await response.blob();
          const imageRef = ref(storage, `images/books/${Date.now()}`);
          const snapshot = await uploadBytes(imageRef, blob);
          image_url = await getDownloadURL(snapshot.ref);
        } else if (isImageFromAPI) {
          image_url = image;
        }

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

          // gênero (chips)
          genre: isOtherGenre ? customGenre : (selectedGenre || data.genre || ''),

          // prateleira (select/criar)
          prateleira: (data.prateleira || '').trim(),

          status: isLearn,
          currentPage: isLearn === 'lendo' ? currentPage : '',
          rating,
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
      isImageFromAPI,
      isPublic,
      isOtherGenre,
      customGenre,
      selectedGenre,
      isLearn,
      currentPage,
      rating,
      userMongoId,
      navigation,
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
              if (image) {
                try {
                  const imageRef = ref(storage, decodeURIComponent(image.split('/').slice(-1)[0]));
                  await deleteObject(imageRef);
                } catch (err) {
                  console.warn('Falha ao deletar imagem do Firebase:', err?.message);
                }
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
  }, [bookId, image, navigation]);

  const renderRating = () => (
    <View style={styles.ratingContainer}>
      <Text style={[styles.label, { color: theme.textSecondary }]}>Avaliação do Livro</Text>
      <View style={styles.stars}>
        {[1, 2, 3, 4, 5].map((star) => (
          <TouchableOpacity key={star} onPress={() => setRating(star)}>
            <Icon
              name={star <= rating ? 'star' : 'star-border'}
              size={28}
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
    <SafeAreaView style={[styles.root, { backgroundColor: theme.bg }]}>
      {/* HERO */}
      <View style={[styles.hero, { backgroundColor: theme.primary, borderBottomColor: '#F6E68B' }]}>
        <View style={styles.heroRow}>
          <TouchableOpacity onPress={() => navigation.goBack()} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Icon name="arrow-back" size={26} color={theme.text} />
          </TouchableOpacity>

          <Text style={[styles.heroTitle, { color: theme.text }]}>{bookId ? 'Editar Livro' : 'Novo Livro'}</Text>

          <TouchableOpacity onPress={handleSubmit(handleSaveChanges)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Icon name="save" size={24} color={theme.text} />
          </TouchableOpacity>
        </View>
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll}>
          {/* Capa */}
          <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <View style={{ alignItems: 'center' }}>
              {image ? (
                <Image source={{ uri: image }} style={[styles.bookImage, { backgroundColor: tile }]} />
              ) : (
                <View style={[styles.placeholder, { backgroundColor: tile, borderColor: theme.border }]}>
                  <Text style={{ color: theme.textSecondary }}>Imagem não disponível</Text>
                </View>
              )}

              <TouchableOpacity
                onPress={handleImagePicker}
                style={[styles.imagePicker, { backgroundColor: theme.primary, borderColor: '#E9CC16' }]}
              >
                <Icon name="photo-camera" size={20} color={theme.text} />
                <Text style={[styles.imageText, { color: theme.text }]}> Nova Capa</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Form */}
          <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>Informações</Text>

            <Text style={[styles.label, { color: theme.textSecondary }]}>Título</Text>
            <Controller
              control={control}
              name="title"
              defaultValue=""
              render={({ field: { onChange, value } }) => (
                <TextInput
                  style={[styles.input, { backgroundColor: theme.card, borderColor: theme.border, color: theme.text }]}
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
                  style={[styles.input, { backgroundColor: theme.card, borderColor: theme.border, color: theme.text }]}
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
                  style={[styles.input, { backgroundColor: theme.card, borderColor: theme.border, color: theme.text }]}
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
                  style={[styles.input, { backgroundColor: theme.card, borderColor: theme.border, color: theme.text }]}
                  placeholder="Quantidade de páginas"
                  placeholderTextColor={theme.label}
                  keyboardType="numeric"
                  value={value ? String(value) : ''}
                  onChangeText={onChange}
                />
              )}
            />

            {/* Gênero (BOOK_TYPES + Outro) */}
            <Text style={[styles.label, { color: theme.textSecondary }]}>Gênero</Text>

            <View style={styles.rowBetween}>
              <Text style={[styles.smallMuted, { color: theme.textSecondary }]}>Toque para selecionar</Text>
              <TouchableOpacity onPress={() => Alert.alert('Gênero', 'Escolha um tipo ou use "Outro" para digitar.')}>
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
                      // não limpa o que já existe no custom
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

            {/* Prateleira (Escolher / Criar) */}
            <Text style={[styles.label, { color: theme.textSecondary }]}>Prateleira</Text>

            <View style={styles.rowBetween}>
              <Text style={[styles.smallMuted, { color: theme.textSecondary }]}>Onde este livro vai ficar?</Text>
              <TouchableOpacity onPress={() => Alert.alert('Prateleira', 'Ex.: Favoritos, 2025, Cristão, Para emprestar...')}>
                <Icon name="help-outline" size={20} color={theme.textSecondary} />
              </TouchableOpacity>
            </View>

            <View style={styles.segmented}>
              <TouchableOpacity
                style={[
                  styles.segBtn,
                  { borderColor: theme.border, backgroundColor: theme.card },
                  shelfMode === 'select' && { borderColor: theme.primary, backgroundColor: theme.primary },
                ]}
                onPress={() => setShelfMode('select')}
                activeOpacity={0.85}
              >
                <Icon name="library-books" size={18} color={shelfMode === 'select' ? theme.text : theme.textSecondary} />
                <Text style={[styles.segTxt, { color: shelfMode === 'select' ? theme.text : theme.textSecondary }]}>
                  Escolher
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.segBtn,
                  { borderColor: theme.border, backgroundColor: theme.card },
                  shelfMode === 'create' && { borderColor: theme.primary, backgroundColor: theme.primary },
                ]}
                onPress={() => setShelfMode('create')}
                activeOpacity={0.85}
              >
                <Icon name="add-circle-outline" size={18} color={shelfMode === 'create' ? theme.text : theme.textSecondary} />
                <Text style={[styles.segTxt, { color: shelfMode === 'create' ? theme.text : theme.textSecondary }]}>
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
                    <View style={[styles.pickerWrap, { borderColor: theme.border, backgroundColor: theme.card, marginTop: 10 }]}>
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
                        style={[styles.input, { backgroundColor: theme.card, borderColor: theme.border, color: theme.text }]}
                        placeholder="Nome da nova prateleira (ex.: Favoritos)"
                        placeholderTextColor={theme.label}
                        value={newShelfName}
                        onChangeText={(txt) => {
                          setNewShelfName(txt);
                          onChange(txt); // permite salvar mesmo sem clicar "Criar e selecionar"
                        }}
                      />

                      <TouchableOpacity
                        style={[styles.inlineBtn, { borderColor: theme.border, backgroundColor: theme.card }]}
                        onPress={handleCreateShelfAndSelect}
                        activeOpacity={0.85}
                      >
                        <Icon name="add" size={18} color={theme.text} />
                        <Text style={[styles.inlineBtnTxt, { color: theme.text }]}>Criar e selecionar</Text>
                      </TouchableOpacity>
                    </View>
                  )}

                  {/* Preview simples do valor atual */}
                  {!!String(value || '').trim() && (
                    <Text style={[styles.smallMuted, { color: theme.textSecondary, marginTop: 8 }]}>
                      Selecionado: <Text style={{ fontWeight: '800', color: theme.text }}>{String(value).trim()}</Text>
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
                <TouchableOpacity onPress={showDatePicker} activeOpacity={0.8}>
                  <TextInput
                    style={[styles.input, { backgroundColor: theme.card, borderColor: theme.border, color: theme.text }]}
                    placeholder="Data de publicação"
                    placeholderTextColor={theme.label}
                    value={value}
                    editable={false}
                  />
                </TouchableOpacity>
              )}
            />
            <DateTimePickerModal isVisible={isDatePickerVisible} mode="date" onConfirm={handleConfirm} onCancel={hideDatePicker} />

            <Text style={[styles.label, { color: theme.textSecondary }]}>Descrição</Text>
            <Controller
              control={control}
              name="description"
              defaultValue=""
              render={({ field: { onChange, value } }) => (
                <TextInput
                  style={[styles.textArea, { backgroundColor: theme.card, borderColor: theme.border, color: theme.text }]}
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

          {/* Opções */}
          <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>Opções</Text>

            <Text style={[styles.label, { color: theme.textSecondary }]}>Visibilidade</Text>
            <View style={styles.radioGroup}>
              <View style={styles.radioItem}>
                <RadioButton value="public" status={isPublic ? 'checked' : 'unchecked'} onPress={() => setIsPublic(true)} />
                <Text style={[styles.radioLabel, { color: theme.text }]}>Público</Text>
              </View>
              <View style={styles.radioItem}>
                <RadioButton value="private" status={!isPublic ? 'checked' : 'unchecked'} onPress={() => setIsPublic(false)} />
                <Text style={[styles.radioLabel, { color: theme.text }]}>Privado</Text>
              </View>
            </View>

            <Text style={[styles.label, { color: theme.textSecondary }]}>Status de leitura</Text>
            <View style={styles.radioGroup}>
              {['lido', 'lendo', 'não lido'].map((opt) => (
                <View key={opt} style={styles.radioItem}>
                  <RadioButton value={opt} status={isLearn === opt ? 'checked' : 'unchecked'} onPress={() => setIsLearn(opt)} />
                  <Text style={[styles.radioLabel, { color: theme.text }]}>{opt[0].toUpperCase() + opt.slice(1)}</Text>
                </View>
              ))}
            </View>

            {isLearn === 'lendo' && (
              <View style={styles.pageInputContainer}>
                <TextInput
                  style={[styles.input, { backgroundColor: theme.card, borderColor: theme.border, color: theme.text }]}
                  placeholder="Página atual"
                  placeholderTextColor={theme.label}
                  keyboardType="numeric"
                  value={currentPage}
                  onChangeText={setCurrentPage}
                />
              </View>
            )}

            {renderRating()}
          </View>

          {/* Ações */}
          <View style={styles.actionsRow}>
            <TouchableOpacity
              style={[styles.btn, styles.primaryBtn, { backgroundColor: theme.secondary, borderColor: '#3B79E6' }]}
              onPress={handleSubmit(handleSaveChanges)}
              activeOpacity={0.9}
            >
              <Text style={styles.btnText}>{bookId ? 'Salvar alterações' : 'Criar livro'}</Text>
            </TouchableOpacity>

            {!!bookId && (
              <TouchableOpacity
                style={[
                  styles.btn,
                  styles.dangerBtn,
                  { backgroundColor: theme.error, borderColor: isDark ? '#8A1621' : '#B51F2D' },
                ]}
                onPress={handleDeleteBook}
                activeOpacity={0.9}
              >
                <Text style={styles.btnTextLight}>Deletar livro</Text>
              </TouchableOpacity>
            )}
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
  );
};

export default EditBooks;

/* ===================== STYLES (deixe no fim) ===================== */
const styles = StyleSheet.create({
  root: { flex: 1 },

  // HERO
  hero: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  heroRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  heroTitle: { fontSize: 18, fontWeight: '800' },

  scroll: { padding: 16 },

  // Cards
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

  // Imagem
  bookImage: {
    width: 140,
    height: 210,
    borderRadius: 10,
    marginBottom: 10,
  },
  placeholder: {
    width: 140,
    height: 210,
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

  // Form
  sectionTitle: { fontSize: 14, fontWeight: '800', marginBottom: 8 },
  label: { fontSize: 12, fontWeight: '800', marginTop: 8, marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  textArea: {
    height: 120,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    textAlignVertical: 'top',
  },
  pickerWrap: {
    borderWidth: 1,
    borderRadius: 10,
    overflow: 'hidden',
  },

  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  smallMuted: { fontSize: 12, marginBottom: 6 },

  // Chips de tipo
  pillsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 },
  typeChip: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
  },
  typeChipTxt: { fontSize: 12, fontWeight: '800' },

  // Prateleira (segmentado)
  segmented: { flexDirection: 'row', gap: 10, marginTop: 10 },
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

  // Radios
  radioGroup: { flexDirection: 'row', alignItems: 'center', marginTop: 6, flexWrap: 'wrap' },
  radioItem: { flexDirection: 'row', alignItems: 'center', marginRight: 16, marginBottom: 4 },
  radioLabel: { fontSize: 13 },

  // Rating
  ratingContainer: { marginTop: 14 },
  stars: { flexDirection: 'row', marginTop: 6 },

  // Página atual
  pageInputContainer: { marginTop: 8 },

  // Ações
  actionsRow: { flexDirection: 'row', gap: 10, marginTop: 8 },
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
  primaryBtn: {},
  dangerBtn: {},
  btnText: { color: '#fff', fontWeight: '800' },
  btnTextLight: { color: '#fff', fontWeight: '800' },

  // Loading Overlay
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
