import React, { useState, useEffect, useContext, useMemo, useCallback } from 'react';
import {
  SafeAreaView,
  Text,
  TextInput,
  StyleSheet,
  ActivityIndicator,
  Alert,
  View,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  Modal,
  Image,
  Platform,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Picker } from '@react-native-picker/picker';
import { useNavigation, useRoute, useFocusEffect } from '@react-navigation/native';
import { useForm, Controller } from 'react-hook-form';
import Icon from 'react-native-vector-icons/Ionicons';
import axios from 'axios';

import { ThemeContext } from '../../../context/ThemeContext.js';
import { AuthContext } from '../../../context/AuthContext.js';
import { API_BASE_URL } from '../../config/api.js';
import { useDarkMode } from '../../hooks/useDarkMode.js';
import { maybeShowInterstitial } from '../../ads/adsManager';
import { t, getLocale } from '../../i18n';

// ── Input com cor garantida em dark mode ──────────────────────────────────────
const StyledInput = ({ isDarkMode, bgColor, borderColor, style, ...props }) => (
  <TextInput
    {...props}
    style={[
      {
        borderWidth: 1,
        borderRadius: 12,
        paddingHorizontal: 12,
        paddingVertical: 12,
        fontSize: 14,
        backgroundColor: bgColor,
        borderColor: borderColor,
      },
      style,
      { color: isDarkMode ? '#FFFFFF' : '#2D3436' },
    ]}
    keyboardAppearance={isDarkMode ? 'dark' : 'light'}
    selectionColor={isDarkMode ? '#FFD700' : '#2D3436'}
  />
);

// ─── Helpers de data ──────────────────────────────────────────────────────────
const formatDateBR = (date) => {
  if (!date) return '';
  return new Intl.DateTimeFormat(getLocale()).format(date);
};

const formatDateISOInput = (date) => {
  if (!date) return '';
  const year  = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day   = `${date.getDate()}`.padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const parseISODate = (value) => {
  if (!value) return null;
  if (value instanceof Date) return isNaN(value.getTime()) ? null : value;
  const str = String(value).trim();
  // ISO completo: 2024-01-15T00:00:00.000Z → pega só a parte da data em UTC
  // para evitar deslocamento de fuso que jogaria o dia para o dia anterior
  const datePart = str.split('T')[0];
  const [year, month, day] = datePart.split('-').map(Number);
  if (!year || !month || !day) return null;
  return new Date(year, month - 1, day); // meia-noite local, sem fuso
};

// ─────────────────────────────────────────────────────────────────────────────
const CreateChallenge = () => {
  const navigation      = useNavigation();
  const route           = useRoute();
  const { userMongoId } = useContext(AuthContext);
  const { theme }       = useContext(ThemeContext);
  const isDarkMode      = useDarkMode();

  // ── Detecta modo: 'edit' ou 'create' ──────────────────────────────────────
  const routeMode         = route?.params?.mode;
  const isEdit            = routeMode === 'edit';
  const editChallengeId   = route?.params?.challengeId;
  const existingChallenge = route?.params?.challenge || null;

  // initialValues: pode vir direto ou a partir do challenge completo
  const iv = route?.params?.initialValues || existingChallenge || {};

  // Helper: converte qualquer valor de data em string YYYY-MM-DD para o form
  const toFormDate = (val) => {
    if (!val) return '';
    const d = parseISODate(val);
    return d ? formatDateISOInput(d) : '';
  };

  const styles = useMemo(() => createStyles(theme, isDarkMode), [theme, isDarkMode]);

  const inputBg     = isDarkMode ? '#1A1A1A' : theme.bg;
  const inputBorder = isDarkMode ? '#3A3A3A' : theme.border;
  const pickerText  = isDarkMode ? '#FFFFFF'  : theme.text;

  // ── Defaults: em modo edição usa os valores existentes ────────────────────
  const { control, handleSubmit, watch, setValue, reset } = useForm({
    defaultValues: {
      title:       iv.title       || '',
      description: iv.description || '',
      type:        iv.type        || 'group_reading',
      bookId:      String(iv.bookId || iv.book?._id || ''),
      targetValue: iv.targetValue ? String(iv.targetValue) : '1',
      startDate:   toFormDate(iv.startDate),
      endDate:     toFormDate(iv.endDate),
    },
  });

  const challengeType  = watch('type');
  const startDateValue = watch('startDate');
  const endDateValue   = watch('endDate');

  const [friends, setFriends]                   = useState([]);
  const [selectedFriends, setSelectedFriends]   = useState([]);
  const [books, setBooks]                       = useState([]);
  const [selectedBook, setSelectedBook]         = useState(null);
  const [showBookModal, setShowBookModal]       = useState(false);
  const [showStartPicker, setShowStartPicker]   = useState(false);
  const [showEndPicker, setShowEndPicker]       = useState(false);
  const [isLoading, setIsLoading]               = useState(false);
  const [loadingInitialData, setLoadingInitialData] = useState(false);

  const onPrimary = theme?.newText || '#2D3436';

  // ── Helper: calcula defaultValues a partir dos params atuais ────────────────
  const buildDefaults = useCallback(() => {
    const params = route?.params || {};
    const challenge = params.challenge || null;
    const iv2 = params.initialValues || challenge || {};
    return {
      title:       iv2.title       || '',
      description: iv2.description || '',
      type:        iv2.type        || 'group_reading',
      bookId:      String(iv2.bookId || iv2.book?._id || ''),
      targetValue: iv2.targetValue ? String(iv2.targetValue) : '1',
      startDate:   toFormDate(iv2.startDate),
      endDate:     toFormDate(iv2.endDate),
    };
  }, [route?.params]);

  // ── Ao focar: reseta form + estados locais + busca dados frescos ─────────────
  useFocusEffect(
    useCallback(() => {
      // Reseta o form com os valores corretos para o modo atual
      reset(buildDefaults());

      // Limpa seleções locais
      setSelectedFriends([]);
      setSelectedBook(null);
      setShowBookModal(false);
      setShowStartPicker(false);
      setShowEndPicker(false);

      // Busca amigos e livros frescos
      fetchInitialData();

      // Cleanup ao perder foco: limpa tudo
      return () => {
        setSelectedFriends([]);
        setSelectedBook(null);
        setFriends([]);
        setBooks([]);
      };
    }, [buildDefaults, reset]),
  );

  // Em modo edição, pré-seleciona o livro quando a lista carrega ───────────────
  useEffect(() => {
    if (!isEdit || books.length === 0) return;
    const bookIdStr = String(
      existingChallenge?.bookId || iv.bookId || iv.book?._id || '',
    );
    if (!bookIdStr) return;
    const found = books.find(
      (b) => String(b._id) === bookIdStr || String(b.id) === bookIdStr,
    );
    if (found) {
      setSelectedBook(found);
      setValue('bookId', found._id);
    }
  }, [books, isEdit]);

  const fetchInitialData = async () => {
    try {
      setLoadingInitialData(true);
      const [friendsResponse, booksResponse] = await Promise.all([
        axios.get(`${API_BASE_URL}/connections/${userMongoId}/mutual-friends`),
        axios.get(`${API_BASE_URL}/books/${userMongoId}`),
      ]);
      setFriends(Array.isArray(friendsResponse.data) ? friendsResponse.data : []);
      setBooks(Array.isArray(booksResponse.data) ? booksResponse.data : []);
    } catch (error) {
      console.error('Erro ao buscar dados iniciais:', error?.response?.data || error.message);
      Alert.alert(t('Erro'), t('Não foi possível carregar livros e amigos do usuário.'));
    } finally {
      setLoadingInitialData(false);
    }
  };

  const normalizedFriends = useMemo(() => {
    // /mutual-friends já retorna objetos planos: { _id, nome_completo, username, foto_perfil }
    return friends
      .filter((u) => u?._id)
      .map((u) => ({
        id:    String(u._id),
        name:  u.nome_completo || u.username || t('Usuário'),
        photo: u.foto_perfil   || u.foto_url  || null,
      }))
      // já vem ordenado do backend, mas garantimos aqui também
      .sort((a, b) =>
        a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' }),
      );
  }, [friends]);

  const groupedBooks = useMemo(() => {
    const groups = {};
    books.forEach((book) => {
      const shelfName = book.shelf || book.shelfName || book.section || book.genre || 'Sem prateleira';
      if (!groups[shelfName]) groups[shelfName] = [];
      groups[shelfName].push(book);
    });
    return Object.entries(groups)
      .sort((a, b) => a[0].localeCompare(b[0], 'pt-BR', { sensitivity: 'base' }))
      .map(([shelfName, shelfBooks]) => [
        shelfName,
        [...shelfBooks].sort((a, b) => (a.title || '').localeCompare(b.title || '', 'pt-BR', { sensitivity: 'base' })),
      ]);
  }, [books]);

  // ── Handlers ───────────────────────────────────────────────────────────────
  const toggleFriendSelection = (friendId) => {
    setSelectedFriends((prev) =>
      prev.includes(friendId) ? prev.filter((id) => id !== friendId) : [...prev, friendId],
    );
  };

  const handleSelectBook = (book) => {
    setSelectedBook(book);
    setValue('bookId', book._id);
    setShowBookModal(false);
  };

  const handleStartDateChange = (_event, selectedDate) => {
    if (Platform.OS === 'android') setShowStartPicker(false);
    if (selectedDate) setValue('startDate', formatDateISOInput(selectedDate));
  };

  const handleEndDateChange = (_event, selectedDate) => {
    if (Platform.OS === 'android') setShowEndPicker(false);
    if (selectedDate) setValue('endDate', formatDateISOInput(selectedDate));
  };

  // ── Submit: cria ou edita ──────────────────────────────────────────────────
  const onSubmit = async (data) => {
    if (!data.title?.trim()) {
      Alert.alert(t('Atenção'), t('Informe o nome do desafio.')); return;
    }
    if (!data.startDate?.trim() || !data.endDate?.trim()) {
      Alert.alert(t('Atenção'), t('Informe as datas de início e fim.')); return;
    }
    if (challengeType === 'group_reading' && !data.bookId) {
      Alert.alert(t('Atenção'), t('Selecione um livro para a leitura em grupo.')); return;
    }
    if (!isEdit && selectedFriends.length === 0) {
      Alert.alert(t('Atenção'), t('Selecione ao menos um amigo para convidar.')); return;
    }

    const start = parseISODate(data.startDate);
    const end   = parseISODate(data.endDate);
    if (!start || !end) {
      Alert.alert(t('Atenção'), t('Selecione datas válidas para início e fim.')); return;
    }
    if (end <= start) {
      Alert.alert(t('Atenção'), t('A data de fim deve ser após a data de início.')); return;
    }

    const payload = {
      title:       data.title,
      description: data.description,
      type:        data.type,
      mode:        'competitive',
      visibility:  'private',
      bookId:      data.type === 'group_reading' ? data.bookId : undefined,
      targetValue: Number(data.targetValue || 1),
      targetUnit:  data.type === 'group_reading' ? 'pages' : 'books',
      startDate:   start.toISOString(),
      endDate:     end.toISOString(),
    };

    try {
      setIsLoading(true);

      if (isEdit) {
        await axios.put(
          `${API_BASE_URL}/challenges/${editChallengeId}`,
          { ...payload, userId: userMongoId },
        );
        Alert.alert(t('Sucesso'), t('Desafio atualizado com sucesso!'));
        reset(buildDefaults()); // limpa para valores originais
        navigation.navigate('ChallengeDetail', { challengeId: editChallengeId });
      } else {
        const createResponse = await axios.post(`${API_BASE_URL}/challenges`, {
          ...payload,
          userId:    userMongoId,
          creatorId: userMongoId,
        });
        const createdChallenge = createResponse.data;

        await axios.post(`${API_BASE_URL}/challenges/${createdChallenge._id}/invite`, {
          userId:  userMongoId,
          userIds: selectedFriends,
        });

        // Limpa tudo antes de navegar
        reset({ title: '', description: '', type: 'group_reading', bookId: '', targetValue: '1', startDate: '', endDate: '' });
        setSelectedFriends([]);
        setSelectedBook(null);

        await maybeShowInterstitial('challenge_created');
        Alert.alert(t('Sucesso'), t('Desafio criado com sucesso!'));
        navigation.navigate('ChallengesHome');
      }
    } catch (error) {
      console.error('Erro ao salvar desafio:', error?.response?.data || error.message);
      Alert.alert(t('Erro'), isEdit
        ? t('Não foi possível atualizar o desafio.')
        : t('Não foi possível criar o desafio.'),
      );
    } finally {
      setIsLoading(false);
    }
  };

  // ─────────────────────────────────────────────────────────────────────────
  return (
    <SafeAreaView style={styles.container}>
      <StatusBar
        barStyle={isDarkMode ? 'light-content' : 'dark-content'}
        backgroundColor={theme.primary}
        translucent={false}
      />

      {/* HEADER */}
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.iconBtn}>
          <Icon name="chevron-back" size={22} color={onPrimary} />
        </TouchableOpacity>
        <Text style={styles.topBarTitle}>
          {isEdit ? t('Editar Desafio') : t('Criar Desafio')}
        </Text>
        <View style={styles.iconBtnPlaceholder} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContainer} showsVerticalScrollIndicator={false}>

        {/* HERO CARD */}
        <View style={styles.heroCard}>
          <View style={styles.heroIconWrap}>
            <Icon name={isEdit ? 'pencil-outline' : 'flag-outline'} size={22} color={theme.text} />
          </View>
          <View style={styles.heroTextWrap}>
            <Text style={styles.heroTitle}>
              {isEdit ? t('Editar desafio existente') : t('Monte um novo desafio')}
            </Text>
            <Text style={styles.heroSubtitle}>
              {isEdit
                ? t('Altere as informações do desafio. Os participantes já convidados não serão afetados.')
                : t('Defina as regras, escolha amigos para convidar e acompanhe a leitura em grupo.')}
            </Text>
          </View>
        </View>

        {/* FORM */}
        <View style={styles.formCard}>

          {/* Nome */}
          <Text style={styles.label}>{t('Nome do desafio')}</Text>
          <Controller
            control={control} name="title"
            render={({ field: { onChange, value } }) => (
              <StyledInput
                isDarkMode={isDarkMode} bgColor={inputBg} borderColor={inputBorder}
                style={styles.inputMargin}
                placeholder={t('Digite o nome do desafio')}
                placeholderTextColor={theme.label}
                value={value} onChangeText={onChange}
              />
            )}
          />

          {/* Descrição */}
          <Text style={styles.label}>{t('Descrição')}</Text>
          <Controller
            control={control} name="description"
            render={({ field: { onChange, value } }) => (
              <StyledInput
                isDarkMode={isDarkMode} bgColor={inputBg} borderColor={inputBorder}
                style={styles.textArea}
                placeholder={t('Descreva o desafio')}
                placeholderTextColor={theme.label}
                value={value} onChangeText={onChange}
                multiline numberOfLines={4}
              />
            )}
          />

          {/* Tipo — bloqueado em modo edição para não quebrar participações */}
          <Text style={styles.label}>{t('Tipo de desafio')}</Text>
          {isEdit ? (
            <View style={[styles.pickerWrapper, { backgroundColor: inputBg, borderColor: inputBorder, opacity: 0.6 }]}>
              <View style={styles.lockedRow}>
                <Icon name="lock-closed-outline" size={14} color={theme.textSecondary} />
                <Text style={[styles.lockedText, { color: theme.textSecondary }]}>
                  {challengeType === 'group_reading' ? t('Leitura em grupo') : t('Livros por mês')}
                  {'  ·  ' + t('não editável')}
                </Text>
              </View>
            </View>
          ) : (
            <Controller
              control={control} name="type"
              render={({ field: { onChange, value } }) => (
                <View style={[styles.pickerWrapper, { backgroundColor: inputBg, borderColor: inputBorder }]}>
                  <Picker
                    selectedValue={value}
                    style={[styles.picker, { color: pickerText }]}
                    dropdownIconColor={pickerText}
                    onValueChange={(itemValue) => onChange(itemValue)}
                  >
                    <Picker.Item label={t('Leitura em grupo')} value="group_reading"   color={pickerText} style={{ backgroundColor: inputBg }} />
                    <Picker.Item label={t('Livros por mês')}   value="books_per_month" color={pickerText} style={{ backgroundColor: inputBg }} />
                  </Picker>
                </View>
              )}
            />
          )}

          {/* Livro (só para leitura em grupo) */}
          {challengeType === 'group_reading' && (
            <>
              <Text style={styles.label}>{t('Livro do desafio')}</Text>
              <TouchableOpacity
                style={[styles.bookSelector, { backgroundColor: inputBg, borderColor: inputBorder }]}
                onPress={() => setShowBookModal(true)}
                activeOpacity={0.9}
              >
                {selectedBook ? (
                  <View style={styles.selectedBookRow}>
                    {selectedBook.image_url ? (
                      <Image source={{ uri: selectedBook.image_url }} style={[styles.selectedBookCover, { backgroundColor: theme.card }]} />
                    ) : (
                      <View style={[styles.selectedBookPlaceholder, { backgroundColor: theme.card, borderColor: inputBorder }]}>
                        <Icon name="book-outline" size={22} color={theme.textSecondary} />
                      </View>
                    )}
                    <View style={styles.selectedBookInfo}>
                      <Text style={[styles.selectedBookTitle, { color: isDarkMode ? '#FFFFFF' : '#2D3436' }]} numberOfLines={1}>
                        {selectedBook.title || t('Livro sem título')}
                      </Text>
                      <Text style={[styles.selectedBookAuthor, { color: theme.textSecondary }]} numberOfLines={1}>
                        {selectedBook.author || t('Autor desconhecido')}
                      </Text>
                      <Text style={[styles.selectedBookShelf, { color: theme.secondary }]} numberOfLines={1}>
                        {t(selectedBook.shelf || selectedBook.shelfName || selectedBook.section || selectedBook.genre || 'Sem prateleira')}
                      </Text>
                    </View>
                    <Icon name="chevron-forward" size={20} color={theme.textSecondary} />
                  </View>
                ) : (
                  <View style={styles.bookSelectorEmpty}>
                    <Text style={[styles.bookSelectorText, { color: theme.textSecondary }]}>{t('Selecionar livro')}</Text>
                    <Icon name="chevron-forward" size={20} color={theme.textSecondary} />
                  </View>
                )}
              </TouchableOpacity>
            </>
          )}

          {/* Meta */}
          <Text style={styles.label}>
            {challengeType === 'group_reading' ? t('Meta (páginas/percentual)') : t('Meta (livros)')}
          </Text>
          <Controller
            control={control} name="targetValue"
            render={({ field: { onChange, value } }) => (
              <StyledInput
                isDarkMode={isDarkMode} bgColor={inputBg} borderColor={inputBorder}
                style={styles.inputMargin}
                placeholder={t('Digite a meta')}
                placeholderTextColor={theme.label}
                value={value} onChangeText={onChange}
                keyboardType="numeric"
              />
            )}
          />

          {/* Data início */}
          <Text style={styles.label}>{t('Data de início')}</Text>
          <TouchableOpacity
            style={[styles.dateSelector, { backgroundColor: inputBg, borderColor: inputBorder }]}
            onPress={() => setShowStartPicker(true)}
            activeOpacity={0.9}
          >
            <Text style={[styles.dateSelectorText, { color: isDarkMode ? '#FFFFFF' : '#2D3436' }, !startDateValue && styles.datePlaceholder]}>
              {startDateValue ? formatDateBR(parseISODate(startDateValue)) : t('Selecionar data')}
            </Text>
            <Icon name="calendar-outline" size={20} color={theme.textSecondary} />
          </TouchableOpacity>

          {/* Data fim */}
          <Text style={styles.label}>{t('Data de fim')}</Text>
          <TouchableOpacity
            style={[styles.dateSelector, { backgroundColor: inputBg, borderColor: inputBorder }]}
            onPress={() => setShowEndPicker(true)}
            activeOpacity={0.9}
          >
            <Text style={[styles.dateSelectorText, { color: isDarkMode ? '#FFFFFF' : '#2D3436' }, !endDateValue && styles.datePlaceholder]}>
              {endDateValue ? formatDateBR(parseISODate(endDateValue)) : t('Selecionar data')}
            </Text>
            <Icon name="calendar-outline" size={20} color={theme.textSecondary} />
          </TouchableOpacity>

          {showStartPicker && (
            <DateTimePicker
              value={parseISODate(startDateValue) || new Date()}
              mode="date"
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              onChange={handleStartDateChange}
            />
          )}
          {showEndPicker && (
            <DateTimePicker
              value={parseISODate(endDateValue) || new Date()}
              mode="date"
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              onChange={handleEndDateChange}
            />
          )}

          {/* Amigos — só exibido no modo criação */}
          {!isEdit && (
            <>
              <Text style={styles.label}>{t('Selecionar amigos')}</Text>
              {loadingInitialData ? (
                <ActivityIndicator size="small" color={theme.primary} style={styles.inlineLoader} />
              ) : normalizedFriends.length === 0 ? (
                <Text style={styles.infoText}>{t('Nenhum amigo encontrado para convidar.')}</Text>
              ) : (
                <View style={styles.friendsContainer}>
                  {normalizedFriends.map((friend, index) => {
                    const isSelected = selectedFriends.includes(friend.id);
                    return (
                      <TouchableOpacity
                        key={`${friend.id}-${index}`}
                        style={[
                          styles.friendItem,
                          { backgroundColor: inputBg, borderColor: inputBorder },
                          isSelected && styles.friendItemSelected,
                        ]}
                        onPress={() => toggleFriendSelection(friend.id)}
                        activeOpacity={0.9}
                      >
                        <View style={styles.friendRow}>
                          {friend.photo ? (
                            <Image source={{ uri: friend.photo }} style={[styles.friendAvatar, { backgroundColor: theme.card }]} />
                          ) : (
                            <View style={[styles.friendAvatarFallback, { backgroundColor: theme.card, borderColor: inputBorder }]}>
                              <Icon name="person-outline" size={18} color={theme.textSecondary} />
                            </View>
                          )}
                          <Text style={[styles.friendName, { color: isDarkMode ? '#FFFFFF' : '#2D3436' }]}>
                            {friend.name}
                          </Text>
                          <Icon
                            name={isSelected ? 'checkbox' : 'square-outline'}
                            size={22}
                            color={isSelected ? theme.success : theme.textSecondary}
                          />
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}
            </>
          )}

          {/* Aviso no modo edição sobre convites */}
          {isEdit && (
            <View style={[styles.editInfoBanner, { backgroundColor: theme.primary + '18', borderColor: theme.primary + '40' }]}>
              <Icon name="information-circle-outline" size={18} color={theme.primary} />
              <Text style={[styles.editInfoText, { color: theme.text }]}>
                {t('Para convidar novos participantes, use o botão')}{' '}
                <Text style={{ fontWeight: '800' }}>{t('Convidar')}</Text> {t('dentro do desafio.')}
              </Text>
            </View>
          )}

          {/* Botão principal */}
          <View style={styles.buttonSpacing}>
            {isLoading ? (
              <ActivityIndicator size="small" color={theme.primary} />
            ) : (
              <TouchableOpacity style={styles.saveButton} onPress={handleSubmit(onSubmit)}>
                <Icon
                  name={isEdit ? 'checkmark-done-circle-outline' : 'checkmark-circle-outline'}
                  size={18}
                  color={theme.newText}
                />
                <Text style={styles.saveButtonText}>
                  {isEdit ? t('Salvar alterações') : t('Criar Desafio')}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </ScrollView>

      {/* MODAL — Selecionar livro */}
      <Modal visible={showBookModal} animationType="slide" transparent={false}>
        <SafeAreaView style={[styles.modalContainer, { backgroundColor: theme.bg }]}>
          <View style={[styles.modalTopBar, { backgroundColor: theme.card, borderBottomColor: inputBorder }]}>
            <TouchableOpacity onPress={() => setShowBookModal(false)} style={styles.iconBtn}>
              <Icon name="close" size={22} color={theme.text} />
            </TouchableOpacity>
            <Text style={[styles.modalTitle, { color: theme.text }]}>{t('Selecionar livro')}</Text>
            <View style={styles.iconBtnPlaceholder} />
          </View>

          <ScrollView contentContainerStyle={styles.modalContent}>
            {groupedBooks.length === 0 ? (
              <View style={[styles.emptyContainer, { backgroundColor: theme.card, borderColor: inputBorder }]}>
                <Icon name="book-outline" size={48} color={theme.label} />
                <Text style={[styles.emptyTitle, { color: theme.text }]}>{t('Nenhum livro encontrado')}</Text>
                <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
                  {t('Adicione livros para criar um desafio de leitura em grupo.')}
                </Text>
              </View>
            ) : (
              groupedBooks.map(([shelfName, shelfBooks]) => (
                <View key={shelfName} style={styles.shelfBlock}>
                  <Text style={[styles.shelfTitle, { color: theme.text }]}>{t(shelfName)}</Text>
                  {shelfBooks.map((book) => (
                    <TouchableOpacity
                      key={book._id}
                      style={[
                        styles.bookItem,
                        { backgroundColor: theme.card, borderColor: inputBorder },
                        selectedBook?._id === book._id && { borderColor: theme.primary, backgroundColor: theme.primary + '10' },
                      ]}
                      onPress={() => handleSelectBook(book)}
                      activeOpacity={0.9}
                    >
                      {book.image_url ? (
                        <Image source={{ uri: book.image_url }} style={[styles.bookCover, { backgroundColor: inputBg }]} />
                      ) : (
                        <View style={[styles.bookCoverPlaceholder, { backgroundColor: inputBg, borderColor: inputBorder }]}>
                          <Icon name="book-outline" size={22} color={theme.textSecondary} />
                        </View>
                      )}
                      <View style={styles.bookInfo}>
                        <Text style={[styles.bookTitle, { color: isDarkMode ? '#FFFFFF' : '#2D3436' }]} numberOfLines={1}>
                          {book.title || t('Livro sem título')}
                        </Text>
                        <Text style={[styles.bookAuthor, { color: theme.textSecondary }]} numberOfLines={1}>
                          {book.author || t('Autor desconhecido')}
                        </Text>
                      </View>
                      {selectedBook?._id === book._id ? (
                        <Icon name="checkmark-circle" size={20} color={theme.primary} />
                      ) : (
                        <Icon name="chevron-forward" size={18} color={theme.textSecondary} />
                      )}
                    </TouchableOpacity>
                  ))}
                </View>
              ))
            )}
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
};

export default CreateChallenge;

// ─── Estilos ──────────────────────────────────────────────────────────────────
const createStyles = (theme, isDarkMode) =>
  StyleSheet.create({
    container:       { flex: 1, backgroundColor: theme.bg },
    topBar: {
      backgroundColor:   theme.primary,
      borderBottomWidth: 1,
      borderBottomColor: isDarkMode ? '#3A3208' : '#F6E68B',
      paddingHorizontal: 16,
      paddingVertical:   12,
      flexDirection:     'row',
      alignItems:        'center',
      justifyContent:    'space-between',
    },
    topBarTitle: {
      flex: 1, textAlign: 'center',
      fontSize: 20, fontWeight: '800',
      color: theme.newText, marginHorizontal: 12,
    },
    iconBtn:            { width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center' },
    iconBtnPlaceholder: { width: 40, height: 40 },
    scrollContainer:    { flexGrow: 1, padding: 16, paddingBottom: 30 },

    heroCard: {
      backgroundColor: isDarkMode ? '#2A2410' : '#FFF6B0',
      borderRadius:    18,
      padding:         16,
      marginBottom:    16,
      flexDirection:   'row',
      alignItems:      'flex-start',
      borderWidth:     1,
      borderColor:     isDarkMode ? '#5A4D16' : '#F7E38F',
    },
    heroIconWrap: {
      width: 42, height: 42, borderRadius: 21,
      justifyContent: 'center', alignItems: 'center',
      backgroundColor: isDarkMode ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.7)',
      marginRight: 12,
    },
    heroTextWrap: { flex: 1 },
    heroTitle:    { fontSize: 18, fontWeight: '800', color: theme.text, marginBottom: 4 },
    heroSubtitle: { fontSize: 13, lineHeight: 19, color: theme.textSecondary },

    formCard: {
      padding:         16,
      backgroundColor: theme.card,
      borderRadius:    16,
      borderWidth:     1,
      borderColor:     theme.border,
      elevation:       2,
      shadowColor:     '#000',
      shadowOffset:    { width: 0, height: 2 },
      shadowOpacity:   0.08,
      shadowRadius:    6,
      marginVertical:  4,
    },
    label:       { fontSize: 15, fontWeight: '800', color: theme.text, marginBottom: 8 },
    inputMargin: { marginBottom: 14 },
    textArea:    { minHeight: 100, textAlignVertical: 'top', marginBottom: 14 },

    pickerWrapper: { borderWidth: 1, borderRadius: 12, marginBottom: 16, overflow: 'hidden' },
    picker:        { height: 50, width: '100%' },

    lockedRow: {
      flexDirection: 'row', alignItems: 'center', gap: 8,
      paddingHorizontal: 14, paddingVertical: 14,
    },
    lockedText: { fontSize: 14, fontWeight: '600' },

    inlineLoader:     { marginBottom: 12 },
    infoText:         { color: theme.textSecondary, marginBottom: 12, lineHeight: 20 },
    friendsContainer: { marginTop: 4, marginBottom: 12 },
    friendItem: {
      padding: 12, borderRadius: 12,
      marginBottom: 10, borderWidth: 1,
    },
    friendItemSelected: {
      borderColor:     theme.success,
      backgroundColor: isDarkMode ? 'rgba(40,167,69,0.10)' : theme.card,
    },
    friendRow:            { flexDirection: 'row', alignItems: 'center' },
    friendAvatar:         { width: 38, height: 38, borderRadius: 19, marginRight: 10 },
    friendAvatarFallback: { width: 38, height: 38, borderRadius: 19, marginRight: 10, justifyContent: 'center', alignItems: 'center', borderWidth: 1 },
    friendName:           { fontSize: 15, fontWeight: '600', flex: 1 },

    editInfoBanner: {
      flexDirection: 'row', alignItems: 'flex-start', gap: 10,
      borderWidth: 1, borderRadius: 12,
      padding: 12, marginBottom: 16,
    },
    editInfoText: { flex: 1, fontSize: 13, lineHeight: 19 },

    buttonSpacing: { marginTop: 10 },
    saveButton: {
      backgroundColor: theme.primary,
      paddingVertical: 14,
      borderRadius:    12,
      alignItems:      'center',
      justifyContent:  'center',
      flexDirection:   'row',
      gap:             8,
    },
    saveButtonText: { color: theme.newText, fontWeight: '800', fontSize: 16 },

    dateSelector: {
      borderWidth: 1, borderRadius: 12,
      paddingHorizontal: 12, paddingVertical: 14,
      marginBottom: 14,
      flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    },
    dateSelectorText: { fontSize: 14, fontWeight: '600' },
    datePlaceholder:  { color: theme.label, fontWeight: '500' },

    bookSelector:       { borderWidth: 1, borderRadius: 12, marginBottom: 16, padding: 12 },
    bookSelectorEmpty:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    bookSelectorText:   { fontSize: 14, fontWeight: '600' },
    selectedBookRow:    { flexDirection: 'row', alignItems: 'center' },
    selectedBookCover:  { width: 44, height: 64, borderRadius: 8 },
    selectedBookPlaceholder: { width: 44, height: 64, borderRadius: 8, justifyContent: 'center', alignItems: 'center', borderWidth: 1 },
    selectedBookInfo:   { flex: 1, marginLeft: 12 },
    selectedBookTitle:  { fontSize: 15, fontWeight: '700', marginBottom: 4 },
    selectedBookAuthor: { fontSize: 13, marginBottom: 4 },
    selectedBookShelf:  { fontSize: 12, fontWeight: '700' },

    modalContainer: { flex: 1 },
    modalTopBar: {
      borderBottomWidth: 1,
      paddingHorizontal: 16, paddingVertical: 12,
      flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    },
    modalTitle:   { flex: 1, textAlign: 'center', fontSize: 18, fontWeight: '800', marginHorizontal: 12 },
    modalContent: { padding: 16, paddingBottom: 30 },
    shelfBlock:   { marginBottom: 18 },
    shelfTitle:   { fontSize: 16, fontWeight: '800', marginBottom: 10 },
    bookItem:     { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 12, padding: 10, marginBottom: 10 },
    bookCover:    { width: 42, height: 62, borderRadius: 8 },
    bookCoverPlaceholder: { width: 42, height: 62, borderRadius: 8, justifyContent: 'center', alignItems: 'center', borderWidth: 1 },
    bookInfo:     { flex: 1, marginLeft: 12 },
    bookTitle:    { fontSize: 14, fontWeight: '700', marginBottom: 4 },
    bookAuthor:   { fontSize: 13 },
    emptyContainer:{ marginTop: 40, borderRadius: 16, padding: 24, alignItems: 'center', borderWidth: 1 },
    emptyTitle:   { fontSize: 18, fontWeight: '800', marginTop: 12, marginBottom: 8 },
    emptyText:    { fontSize: 14, textAlign: 'center', lineHeight: 20 },
  });