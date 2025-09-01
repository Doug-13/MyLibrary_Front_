import React, { useState, useEffect, useContext, useCallback, useMemo } from 'react';
import {
  SafeAreaView,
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
} from 'react-native';
import { useForm, Controller } from 'react-hook-form';
import { Picker } from '@react-native-picker/picker';
import { RadioButton } from 'react-native-paper';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { AuthContext } from '../../../context/AuthContext.js';
import { ThemeContext } from '../../../context/ThemeContext.js';
import { useNavigation, useRoute, useFocusEffect } from '@react-navigation/native';
import axios from 'axios';
import { API_BASE_URL } from '../../config/api.js';

const RADIUS = 12;
const ELEV = 2;

const AddBooks = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const { book } = route.params || {};
  const { userMongoId, userId } = useContext(AuthContext);
  const { theme, navTheme } = useContext(ThemeContext);
  const isDark = navTheme.dark;

  const { control, handleSubmit, getValues, setValue, reset } = useForm({
    defaultValues: { genre: '' },
  });

  const [bookDetails, setBookDetails] = useState(null);
  const [genres, setGenres] = useState([]);
  const [selectedGenre, setSelectedGenre] = useState('');
  const [customGenre, setCustomGenre] = useState('');
  const [isOtherGenre, setIsOtherGenre] = useState(false);

  const [isPublic, setIsPublic] = useState(false);
  const [notifyFriends, setNotifyFriends] = useState(false);

  // UI (Português com maiúsculas/acento)
  const [statusUi, setStatusUi] = useState('Não lido'); // 'Lido' | 'Lendo' | 'Não lido'
  const [rating, setRating] = useState(0);
  const [currentPage, setCurrentPage] = useState('');
  const [image, setImage] = useState('');
  const [isImageFromAPI, setIsImageFromAPI] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const clamp = (n, min, max) => Math.min(Math.max(n, min), max);
  const styles = useMemo(() => makeStyles(theme, isDark), [theme, isDark]);

  useEffect(() => {
    const unsub = navigation.addListener('blur', () => {
      reset();
      setBookDetails(null);
      setImage('');
      setSelectedGenre('');
      setCustomGenre('');
      setIsOtherGenre(false);
      setIsPublic(false);
      setNotifyFriends(false);
      setStatusUi('Não lido');
      setRating(0);
      setCurrentPage('');
    });
    return unsub;
  }, [navigation, reset]);

  useFocusEffect(
    useCallback(() => {
      const onBackPress = () => {
        Alert.alert('Voltar', 'Deseja salvar as alterações antes de sair?', [
          { text: 'Não', style: 'cancel', onPress: () => navigation.goBack() },
          { text: 'Sim', onPress: handleSubmit(handleSaveChanges) },
        ]);
        return true;
      };
      const sub = BackHandler.addEventListener('hardwareBackPress', onBackPress);
      return () => sub.remove();
    }, [navigation, handleSubmit])
  );

  useEffect(() => {
    if (book?.volumeInfo) {
      setBookDetails(book);
      const thumb = book.volumeInfo.imageLinks?.thumbnail || '';
      setImage(thumb);
      setIsImageFromAPI(!!thumb);

      const firstCat = (book.volumeInfo.categories && book.volumeInfo.categories[0]) || '';
      if (firstCat) setValue('genre', firstCat);

      const apiRatingRaw =
        book.volumeInfo.averageRating ??
        book.volumeInfo.ratingsAverage ??
        null;

      if (apiRatingRaw != null) {
        const normalized = clamp(Math.round(Number(apiRatingRaw)), 1, 5);
        setRating(normalized);
      }
    }
  }, [book, setValue]);

  useEffect(() => {
    const fetchGenres = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/books/${userMongoId}/genres`);
        if (res.ok) {
          const data = await res.json();
          const filtered = Array.isArray(data) ? data.filter(Boolean).sort((a, b) => a.localeCompare(b)) : [];
          setGenres(filtered);
        } else {
          setGenres([]);
          Alert.alert('Informação', 'Crie suas prateleiras para organizar seus livros.');
        }
      } catch {
        setGenres([]);
        Alert.alert('Informação', 'Crie suas prateleiras para organizar seus livros.');
      }
    };
    if (userMongoId) fetchGenres();
  }, [userMongoId]);

  // normaliza para o back (minúsculas, com acento)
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

  const numberOrZero = (val) => {
    const n = parseInt(String(val ?? '').replace(/[^\d]/g, ''), 10);
    return Number.isFinite(n) ? n : 0;
  };

  const title = (getValues('title') || bookDetails?.volumeInfo?.title || '').trim();
  const authors = (getValues('author') || (bookDetails?.volumeInfo?.authors || []).join(', ')).trim();
  const publisher = (getValues('publisher') || bookDetails?.volumeInfo?.publisher || '').trim();
  const publishedDate = (getValues('publishedDate') || bookDetails?.volumeInfo?.publishedDate || '').trim();
  const description = (getValues('description') || bookDetails?.volumeInfo?.description || '').trim();
  const pageCountRaw = getValues('page_count') || bookDetails?.volumeInfo?.pageCount || 0;
  const pageCount = numberOrZero(pageCountRaw);
  const categories = bookDetails?.volumeInfo?.categories || [];

  const deriveShelf = () => {
    if (selectedGenre === 'Outro' && customGenre.trim()) return customGenre.trim();
    if (selectedGenre && selectedGenre !== 'Outro') return selectedGenre;

    const firstCategory =
      Array.isArray(categories) && categories.length > 0 ? String(categories[0]).trim() : '';
    if (firstCategory) return firstCategory;

    const formGenre = String(getValues('genre') || '').trim();
    if (formGenre) return formGenre;

    return 'Outros';
  };

  const handleSaveChanges = async () => {
    try {
      setIsLoading(true);

      const shelf = deriveShelf();
      const image_url = image || '';

      const payloadBase = {
        title: title || 'Título Desconhecido',
        author: authors || 'Autor Desconhecido',
        isbn:
          bookDetails?.volumeInfo?.industryIdentifiers?.[0]?.identifier ||
          getValues('isbn') ||
          'N/A',
        publisher: publisher || 'Desconhecido',
        publishedDate: publishedDate || 'N/A',
        description: description || 'Sem descrição',
        image_url,
        visibility: isPublic ? 'public' : 'private',
        status: normStatusForApi(statusUi),
        owner_id: userMongoId,
        prateleira: shelf,
        genre: shelf,
      };

      if (pageCount > 0) payloadBase.page_count = pageCount;

      const ratingNum = numberOrZero(rating);
      if (ratingNum >= 1) payloadBase.rating = ratingNum;

      const currentPageNum = numberOrZero(currentPage);
      if (statusUi === 'Lendo' && currentPageNum > 0) {
        payloadBase.currentPage = pageCount > 0 ? Math.min(currentPageNum, pageCount) : currentPageNum;
      }

      console.log('Payload:', JSON.stringify(payloadBase));

      const res = await fetch(`${API_BASE_URL}/books`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payloadBase),
      });

      if (!res.ok) {
        const msg = await res.text().catch(() => 'Erro ao cadastrar o livro');
        throw new Error(msg || 'Erro ao cadastrar o livro');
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

      Alert.alert('Sucesso', 'Livro cadastrado com sucesso!');
      navigation.navigate('HomeTabs', { screen: 'HomeMainScreen', params: { newBookAdded: true } });
    } catch (e) {
      console.error(e);
      Alert.alert('Erro', 'Não foi possível cadastrar o livro.');
    } finally {
      setIsLoading(false);
    }
  };

  const onSubmit = () => handleSaveChanges();

  return (
    <SafeAreaView style={styles.root}>
      {/* AppBar */}
      <View style={styles.appbar}>
        <TouchableOpacity onPress={() => navigation.goBack()} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Icon name="arrow-back" size={26} color={theme.text} />
        </TouchableOpacity>
        <Text style={styles.appbarTitle}>Adicionar Livro</Text>
        <TouchableOpacity onPress={handleSubmit(onSubmit)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Icon name="check" size={24} color={theme.text} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Card: capa + meta */}
        <View style={styles.card}>
          {image ? (
            <Image source={{ uri: image }} style={styles.cover} />
          ) : (
            <View style={[styles.cover, { alignItems: 'center', justifyContent: 'center' }]}>
              <Text style={{ color: theme.label, fontWeight: '700' }}>Sem imagem</Text>
            </View>
          )}
          {!!title && <Text style={styles.title} numberOfLines={2}>{title}</Text>}
          {!!authors && <Text style={styles.subtitle} numberOfLines={1}>{authors}</Text>}
          <View style={styles.metaRow}>
            {!!publisher && (
              <View style={styles.chip}>
                <Icon name="apartment" size={14} color={theme.text} />
                <Text style={styles.chipTxt} numberOfLines={1}>{publisher}</Text>
              </View>
            )}
            {!!publishedDate && (
              <View style={styles.chip}>
                <Icon name="event" size={14} color={theme.text} />
                <Text style={styles.chipTxt}>{publishedDate}</Text>
              </View>
            )}
            {pageCount ? (
              <View style={styles.chip}>
                <Icon name="menu-book" size={14} color={theme.text} />
                <Text style={styles.chipTxt}>{pageCount} págs</Text>
              </View>
            ) : null}
          </View>
          {categories?.length > 0 && (
            <Text style={styles.smallMuted}>Categorias: {categories.join(', ')}</Text>
          )}
          {!!description && (
            <Text style={styles.desc} numberOfLines={6}>{description}</Text>
          )}
        </View>

        {/* Card: prateleira */}
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.sectionTitle}>Prateleira</Text>
            <TouchableOpacity
              onPress={() =>
                Alert.alert(
                  'O que é a Prateleira?',
                  'Organize seus livros como quiser: favoritos, por autor, gênero ou qualquer outro critério.'
                )
              }
            >
              <Icon name="help-outline" size={20} color={theme.textSecondary} />
            </TouchableOpacity>
          </View>

          <Controller
            control={control}
            name="genre"
            render={({ field: { onChange } }) => (
              <>
                <View style={styles.pickerWrap}>
                  <Picker
                    selectedValue={selectedGenre}
                    onValueChange={(val) => {
                      setSelectedGenre(val);
                      onChange(val);
                      const isOutro = val === 'Outro';
                      setIsOtherGenre(isOutro);
                      if (!isOutro) setCustomGenre('');
                    }}
                    style={styles.pickerStyle}
                    dropdownIconColor={theme.text}
                  >
                    <Picker.Item label="Selecione ou crie uma prateleira" value="" />
                    {genres.map((g) => (
                      <Picker.Item key={g} label={g} value={g} />
                    ))}
                    <Picker.Item label="Outro" value="Outro" />
                  </Picker>
                </View>

                {isOtherGenre && (
                  <TextInput
                    style={styles.input}
                    placeholder="Nome da nova prateleira"
                    value={customGenre}
                    onChangeText={(t) => {
                      setCustomGenre(t);
                      onChange(t);
                    }}
                    placeholderTextColor={theme.label}
                  />
                )}
              </>
            )}
          />
        </View>

        {/* Card: visibilidade e notificação */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Opções</Text>

          <Text style={styles.label}>Deixar visível?</Text>
          <View style={styles.radioRow}>
            <RadioButton
              value="public"
              status={isPublic ? 'checked' : 'unchecked'}
              onPress={() => setIsPublic(true)}
              color={theme.primary}
              uncheckedColor={theme.label}
            />
            <Text style={styles.radioTxt}>Público</Text>

            <View style={{ width: 18 }} />
            <RadioButton
              value="private"
              status={!isPublic ? 'checked' : 'unchecked'}
              onPress={() => setIsPublic(false)}
              color={theme.primary}
              uncheckedColor={theme.label}
            />
            <Text style={styles.radioTxt}>Privado</Text>
          </View>

          <Text style={[styles.label, { marginTop: 10 }]}>Notificar amigos?</Text>
          <View style={styles.radioRow}>
            <RadioButton
              value="yes"
              status={notifyFriends ? 'checked' : 'unchecked'}
              onPress={() => setNotifyFriends(true)}
              color={theme.primary}
              uncheckedColor={theme.label}
            />
            <Text style={styles.radioTxt}>Sim</Text>

            <View style={{ width: 18 }} />
            <RadioButton
              value="no"
              status={!notifyFriends ? 'checked' : 'unchecked'}
              onPress={() => setNotifyFriends(false)}
              color={theme.primary}
              uncheckedColor={theme.label}
            />
            <Text style={styles.radioTxt}>Não</Text>
          </View>
        </View>

        {/* Card: status, página e rating */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Leitura</Text>

          <RadioButton.Group
            onValueChange={(val) => {
              setStatusUi(val);
              if (val === 'Não lido') setCurrentPage('');
            }}
            value={statusUi}
          >
            <View style={styles.radioRowWrap}>
              {['Lido', 'Lendo', 'Não lido'].map((opt) => (
                <View key={opt} style={styles.radioItem}>
                  <RadioButton
                    value={opt}
                    color={theme.primary}
                    uncheckedColor={theme.label}
                  />
                  <Text style={styles.radioTxt}>{opt}</Text>
                </View>
              ))}
            </View>
          </RadioButton.Group>

          {statusUi === 'Lendo' && (
            <TextInput
              style={[styles.input, { marginTop: 6 }]}
              placeholder="Página atual"
              keyboardType="numeric"
              value={currentPage}
              onChangeText={setCurrentPage}
              placeholderTextColor={theme.label}
            />
          )}

          <Text style={[styles.label, { marginTop: 10 }]}>Avaliação</Text>
          <View style={styles.stars}>
            {[1, 2, 3, 4, 5].map((star) => (
              <TouchableOpacity
                key={star}
                onPress={() => setRating(star)}
                hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
              >
                <Icon
                  name={star <= rating ? 'star' : 'star-border'}
                  size={28}
                />
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <TouchableOpacity style={[styles.btn, styles.primaryBtn]} onPress={handleSubmit(onSubmit)}>
          <Text style={styles.btnTxt}>Adicionar Livro</Text>
        </TouchableOpacity>

        <View style={{ height: 24 }} />
      </ScrollView>

      {isLoading && (
        <View style={styles.loadingOverlay}>
          <View style={styles.loadingCard}>
            <ActivityIndicator size="large" color={theme.secondary} />
            <Text style={{ marginTop: 8, color: theme.textSecondary }}>Salvando…</Text>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
};

export default AddBooks;

/* ========================= STYLES NO FIM ========================= */
function makeStyles(theme, isDark) {
  const coverBg = isDark ? '#1B1B1B' : '#F1F5F9';
  const chipBg = isDark ? 'rgba(255,255,255,0.06)' : '#F8FAFC';
  const chipBorder = theme.border;

  return StyleSheet.create({
    root: { flex: 1, backgroundColor: theme.bg },

    // AppBar
    appbar: {
      backgroundColor: theme.primary,
      paddingHorizontal: 16,
      paddingTop: 12,
      paddingBottom: 12,
      borderBottomWidth: 1,
      borderBottomColor: '#F6E68B',
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    appbarTitle: { fontSize: 18, fontWeight: '800', color: theme.text },

    scroll: { padding: 16 },

    // Card base
    card: {
      backgroundColor: theme.card,
      borderRadius: RADIUS,
      borderWidth: 1,
      borderColor: theme.border,
      padding: 14,
      marginBottom: 12,
      elevation: ELEV,
      shadowColor: '#000',
      shadowOpacity: 0.05,
      shadowRadius: 6,
      shadowOffset: { width: 0, height: 2 },
    },

    // Capa + meta
    cover: {
      width: 140,
      height: 210,
      borderRadius: 10,
      backgroundColor: coverBg,
      alignSelf: 'center',
      marginBottom: 10,
    },
    title: { fontSize: 18, fontWeight: '800', textAlign: 'center', color: theme.text },
    subtitle: { fontSize: 13, color: theme.textSecondary, textAlign: 'center', marginTop: 4 },
    metaRow: { flexDirection: 'row', gap: 8, justifyContent: 'center', flexWrap: 'wrap', marginTop: 8 },
    chip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: chipBg,
      borderWidth: 1,
      borderColor: chipBorder,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 999,
    },
    chipTxt: { color: theme.text, fontWeight: '700', fontSize: 12 },
    smallMuted: { fontSize: 12, color: theme.textSecondary, textAlign: 'center', marginTop: 8 },
    desc: { marginTop: 10, color: theme.textSecondary, fontSize: 13, lineHeight: 20, textAlign: 'justify' },

    // Seções
    sectionTitle: { fontSize: 14, fontWeight: '800', color: theme.text, marginBottom: 8 },
    rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },

    // Inputs
    input: {
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: 10,
      paddingHorizontal: 12,
      paddingVertical: 10,
      backgroundColor: theme.card,
      color: theme.text,
    },
    pickerWrap: {
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: 10,
      overflow: 'hidden',
      backgroundColor: theme.card,
    },
    pickerStyle: {
      color: theme.text,
    },

    // Radios
    radioRow: { flexDirection: 'row', alignItems: 'center', marginTop: 2 },
    radioRowWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    radioItem: { flexDirection: 'row', alignItems: 'center' },
    radioTxt: { color: theme.text },

    // Stars
    stars: { flexDirection: 'row', gap: 4, marginTop: 6 },

    // Botões
    btn: {
      paddingVertical: 12,
      paddingHorizontal: 16,
      borderRadius: 12,
      alignItems: 'center',
      elevation: ELEV,
      shadowColor: '#000',
      shadowOpacity: 0.06,
      shadowRadius: 6,
      shadowOffset: { width: 0, height: 4 },
    },
    primaryBtn: { backgroundColor: theme.primary, borderWidth: 1, borderColor: '#E9CC16' },
    btnTxt: { color: theme.text, fontWeight: '800' },

    // Loading overlay
    loadingOverlay: {
      ...StyleSheet.absoluteFillObject,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: 'rgba(0,0,0,0.25)',
    },
    loadingCard: {
      backgroundColor: theme.card,
      borderRadius: RADIUS,
      borderWidth: 1,
      borderColor: theme.border,
      padding: 16,
      alignItems: 'center',
    },
    label: { color: theme.text, marginTop: 6, marginBottom: 2 },
  });
}
