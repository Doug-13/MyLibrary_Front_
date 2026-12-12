import React, { useContext, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  StatusBar,
  ActivityIndicator,
  Modal,
  Image,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import axios from 'axios';
import Icon from 'react-native-vector-icons/MaterialIcons';
import Ionicons from 'react-native-vector-icons/Ionicons';

import { ThemeContext } from '../../../../context/ThemeContext.js';
import { AuthContext } from '../../../../context/AuthContext.js';
import { API_BASE_URL } from '../../../config/api.js';
import { useDarkMode } from '../../../hooks/useDarkMode.js';
import { t as tr } from '../../../i18n';

// ── Tipos de post com identidade visual ───────────────────────────────────────
const POST_TYPES = [
  {
    value: 'text',
    label: 'Texto',
    desc: 'Reflexões e pensamentos',
    color: '#888780',
    bg: '#F1EFE8',
    bgDark: '#2C2C2A',
    colorDark: '#D3D1C7',
    icon: 'chatbubble-outline',
  },
  {
    value: 'book',
    label: 'Livro indicado',
    desc: 'Indique uma leitura',
    color: '#185FA5',
    bg: '#E6F1FB',
    bgDark: '#042C53',
    colorDark: '#85B7EB',
    icon: 'book-outline',
  },
  {
    value: 'poll',
    label: 'Enquete',
    desc: 'Crie uma votação',
    color: '#854F0B',
    bg: '#FAEEDA',
    bgDark: '#412402',
    colorDark: '#EF9F27',
    icon: 'bar-chart-outline',
  },
  {
    value: 'progress',
    label: 'Progresso',
    desc: 'Sua evolução de leitura',
    color: '#0F6E56',
    bg: '#E1F5EE',
    bgDark: '#04342C',
    colorDark: '#5DCAA5',
    icon: 'trending-up-outline',
  },
];

// ── Wrapper garante cor do texto no Android em dark mode ──────────────────────
const StyledInput = ({ isDarkMode, fieldBg, fieldBorder, style, ...props }) => (
  <TextInput
    {...props}
    style={[
      {
        borderRadius: 12,
        borderWidth: 1,
        paddingHorizontal: 14,
        paddingVertical: 12,
        fontSize: 14,
        backgroundColor: fieldBg,
        borderColor: fieldBorder,
      },
      style,
      { color: isDarkMode ? '#FFFFFF' : '#2D3436' },
    ]}
    keyboardAppearance={isDarkMode ? 'dark' : 'light'}
    selectionColor={isDarkMode ? '#FFD700' : '#2D3436'}
  />
);

const CreateCommunityPost = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const { communityId, communityName } = route.params || {};

  const { theme } = useContext(ThemeContext);
  const isDarkMode = useDarkMode();
  const { userToken, userMongoId } = useContext(AuthContext);

  // ── Estados gerais ──
  const [saving, setSaving] = useState(false);
  const [loadingBooks, setLoadingBooks] = useState(false);
  const [type, setType] = useState('text');
  const [books, setBooks] = useState([]);
  const [selectedBook, setSelectedBook] = useState(null);
  const [bookId, setBookId] = useState('');
  const [showBookModal, setShowBookModal] = useState(false);

  // ── Texto ──
  const [content, setContent] = useState('');

  // ── Enquete ──
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState(['', '']);
  const [pollDuration, setPollDuration] = useState('1d');

  // ── Progresso ──
  const [currentPage, setCurrentPage] = useState('');
  const [progressNote, setProgressNote] = useState('');

  // ── Tipo ativo ──
  const activeType = useMemo(() => POST_TYPES.find(t => t.value === type), [type]);
  const typeColor = isDarkMode ? activeType.colorDark : activeType.color;
  const typeBg    = isDarkMode ? activeType.bgDark    : activeType.bg;

  // ── Cores base ──
  const onPrimary     = '#2D3436';
  const fieldBg       = isDarkMode ? '#1A1A1A' : '#FFFFFF';
  const fieldBorder   = isDarkMode ? '#3A3A3A' : '#E0E0E0';
  const headerBorder  = isDarkMode ? '#3A3208' : '#F6E68B';
  const heroIconBg    = isDarkMode ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.75)';
  const featuredBg    = isDarkMode ? '#141000' : '#FFFBE5';
  const featuredBorder = isDarkMode ? '#5A4D16' : '#F7E38F';
  const heroTextSub   = isDarkMode ? '#CCCCCC' : '#636E72';

  const styles = useMemo(() => createStyles(theme), [theme]);

  useEffect(() => { fetchBooks(); }, []);

  // ── Reset campos ao trocar tipo ──
  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      setType('text');
      setContent('');
      setSelectedBook(null);
      setBookId('');
      setPollQuestion('');
      setPollOptions(['', '']);
      setPollDuration('1d');
      setCurrentPage('');
      setProgressNote('');
    });
    return unsubscribe;
  }, [navigation]);

  const fetchBooks = async () => {
    if (!userMongoId) return;
    try {
      setLoadingBooks(true);
      const response = await axios.get(`${API_BASE_URL}/books/${userMongoId}`, {
        headers: userToken ? { Authorization: `Bearer ${userToken}` } : undefined,
      });
      setBooks(Array.isArray(response.data) ? response.data : []);
    } catch (error) {
      console.log('Erro ao buscar livros:', error?.response?.data || error?.message);
      setBooks([]);
    } finally {
      setLoadingBooks(false);
    }
  };

  const groupedBooks = useMemo(() => {
    const groups = {};
    books.forEach(book => {
      const shelfName = book.shelf || book.shelfName || book.section || book.genre || tr('Sem prateleira');
      if (!groups[shelfName]) groups[shelfName] = [];
      groups[shelfName].push(book);
    });
    return Object.entries(groups)
      .sort((a, b) => a[0].localeCompare(b[0], 'pt-BR', { sensitivity: 'base' }))
      .map(([shelfName, shelfBooks]) => [
        shelfName,
        [...shelfBooks].sort((a, b) =>
          (a.title || '').localeCompare(b.title || '', 'pt-BR', { sensitivity: 'base' }),
        ),
      ]);
  }, [books]);

  const handleSelectBook = book => {
    setSelectedBook(book);
    setBookId(book._id);
    setShowBookModal(false);
  };

  // ── Helpers de enquete ──
  const addPollOption = () => {
    if (pollOptions.length < 5) setPollOptions([...pollOptions, '']);
  };
  const removePollOption = i => {
    if (pollOptions.length > 2) setPollOptions(pollOptions.filter((_, idx) => idx !== i));
  };
  const updatePollOption = (i, val) => {
    const next = [...pollOptions];
    next[i] = val;
    setPollOptions(next);
  };

  // ── Progresso: percentual calculado ──
  const progressPercent = useMemo(() => {
    const cur = Number(currentPage);
    if (!cur || cur <= 0) return 0;
    return Math.min(100, Math.round(cur));
  }, [currentPage]);

  // ── Build payload por tipo ──
  const buildPayload = () => {
    const base = { userId: userMongoId, type };
    if (type === 'text')     return { ...base, content: content.trim() };
    if (type === 'book')     return { ...base, bookId, content: content.trim() };
    if (type === 'progress') return { ...base, bookId, currentPage: Number(currentPage), content: progressNote.trim() };
    if (type === 'poll')     return {
      ...base,
      content: pollQuestion.trim(),
      pollOptions: pollOptions.map(o => o.trim()).filter(Boolean),
      pollDuration,
    };
    return base;
  };

  // ── Validação por tipo ──
  const validate = () => {
    if (!userMongoId) { Alert.alert(tr('Erro'), tr('Não foi possível identificar o usuário.')); return false; }
    if (type === 'text') {
      if (!content.trim()) { Alert.alert(tr('Atenção'), tr('Digite o conteúdo do post.')); return false; }
    }
    if (type === 'book') {
      if (!bookId)          { Alert.alert(tr('Atenção'), tr('Selecione um livro.')); return false; }
      if (!content.trim())  { Alert.alert(tr('Atenção'), tr('Digite o texto do post.')); return false; }
    }
    if (type === 'progress') {
      if (!bookId)                    { Alert.alert(tr('Atenção'), tr('Selecione um livro.')); return false; }
      if (!currentPage.trim())        { Alert.alert(tr('Atenção'), tr('Informe a página atual.')); return false; }
      if (Number(currentPage) <= 0)   { Alert.alert(tr('Atenção'), tr('Página atual deve ser maior que zero.')); return false; }
    }
    if (type === 'poll') {
      if (!pollQuestion.trim()) { Alert.alert(tr('Atenção'), tr('Digite a pergunta da enquete.')); return false; }
      const filled = pollOptions.filter(o => o.trim());
      if (filled.length < 2)   { Alert.alert(tr('Atenção'), tr('Adicione pelo menos 2 opções.')); return false; }
    }
    return true;
  };

  const handleCreatePost = async () => {
    if (!validate()) return;
    try {
      setSaving(true);
      const payload = buildPayload();
      await axios.post(`${API_BASE_URL}/communities/${communityId}/posts`, payload, {
        headers: { Authorization: `Bearer ${userToken}` },
      });
      Alert.alert(tr('Sucesso'), tr('Post criado com sucesso.'), [
        { text: 'OK', onPress: () => navigation.navigate('MyCommunities') },
      ]);
    } catch (error) {
      Alert.alert(tr('Erro'), error?.response?.data?.message || tr('Não foi possível criar o post.'));
    } finally {
      setSaving(false);
    }
  };

  // ── Seletor de livro reutilizável ──
  const BookSelector = () => (
    loadingBooks ? (
      <ActivityIndicator size="small" color={theme.primary} style={styles.inlineLoader} />
    ) : (
      <TouchableOpacity
        style={[styles.bookSelector, { backgroundColor: fieldBg, borderColor: fieldBorder }]}
        onPress={() => setShowBookModal(true)}
        activeOpacity={0.9}
      >
        {selectedBook ? (
          <View style={styles.selectedBookRow}>
            {selectedBook.image_url ? (
              <Image source={{ uri: selectedBook.image_url }} style={[styles.selectedBookCover, { backgroundColor: theme.card }]} />
            ) : (
              <View style={[styles.selectedBookPlaceholder, { backgroundColor: theme.card, borderColor: theme.border }]}>
                <Ionicons name="book-outline" size={22} color={theme.textSecondary} />
              </View>
            )}
            <View style={styles.selectedBookInfo}>
              <Text style={[styles.selectedBookTitle, { color: theme.text }]} numberOfLines={1}>
                {selectedBook.title || tr('Livro sem título')}
              </Text>
              <Text style={[styles.selectedBookAuthor, { color: theme.textSecondary }]} numberOfLines={1}>
                {selectedBook.author || tr('Autor desconhecido')}
              </Text>
              <Text style={[styles.selectedBookShelf, { color: theme.secondary || '#4E8CFF' }]} numberOfLines={1}>
                {selectedBook.shelf || selectedBook.shelfName || selectedBook.section || selectedBook.genre || tr('Sem prateleira')}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={theme.textSecondary} />
          </View>
        ) : (
          <View style={styles.bookSelectorEmpty}>
            <Text style={[styles.bookSelectorText, { color: theme.textSecondary }]}>{tr('Selecionar livro')}</Text>
            <Ionicons name="chevron-forward" size={20} color={theme.textSecondary} />
          </View>
        )}
      </TouchableOpacity>
    )
  );

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.bg || theme.background }]}>
      <StatusBar barStyle="dark-content" backgroundColor={theme.primary} translucent={false} />

      {/* HEADER */}
      <View style={[styles.header, { backgroundColor: theme.primary, borderBottomColor: headerBorder }]}>
        <View style={styles.topBar}>
          <TouchableOpacity onPress={() => navigation.navigate('MyCommunities')} style={styles.iconBtn}>
            <Ionicons name="chevron-back" size={22} color={onPrimary} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: onPrimary }]}>{tr('Novo post')}</Text>
          <TouchableOpacity onPress={handleCreatePost} style={styles.iconBtn} disabled={saving}>
            {saving
              ? <ActivityIndicator size="small" color={onPrimary} />
              : <Ionicons name="checkmark" size={22} color={onPrimary} />}
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        style={[styles.container, { backgroundColor: theme.bg || theme.background }]}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* HERO CARD — cor dinâmica conforme tipo selecionado */}
        <View style={[styles.heroCard, { backgroundColor: typeBg }]}>
          <View style={styles.heroHeader}>
            <View style={[styles.heroIconWrap, { backgroundColor: heroIconBg }]}>
              <Ionicons name={activeType.icon} size={24} color={typeColor} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.heroTitle, { color: typeColor }]}>{tr(activeType.label)}</Text>
              <Text style={[styles.heroSubtitle, { color: heroTextSub }]}>
                {tr('{{what}} na comunidade', { what: tr(activeType.desc) })}{' '}
                <Text style={{ fontWeight: '800', color: typeColor }}>{communityName || tr('Comunidade')}</Text>.
              </Text>
            </View>
          </View>
        </View>

        {/* ── SELETOR DE TIPO — cards visuais ── */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>{tr('Tipo do post')}</Text>
          <Text style={[styles.sectionSubtitle, { color: theme.textSecondary }]}>
            {tr('Escolha como deseja publicar')}
          </Text>
        </View>

        <View style={styles.typeGrid}>
          {POST_TYPES.map(t => {
            const isActive  = type === t.value;
            const cardColor = isDarkMode ? t.colorDark : t.color;
            const cardBg    = isDarkMode ? t.bgDark    : t.bg;
            return (
              <TouchableOpacity
                key={t.value}
                activeOpacity={0.85}
                onPress={() => setType(t.value)}
                style={[
                  styles.typeCard,
                  {
                    backgroundColor: cardBg,
                    borderColor: isActive ? cardColor : cardColor + '55',
                    borderWidth: isActive ? 2 : 1,
                  },
                ]}
              >
                <View style={[styles.typeCardIcon, { backgroundColor: cardColor + '22' }]}>
                  <Ionicons name={t.icon} size={20} color={cardColor} />
                </View>
                <Text style={[styles.typeCardLabel, { color: cardColor }]}>{tr(t.label)}</Text>
                <Text style={[styles.typeCardDesc,  { color: cardColor, opacity: 0.75 }]}>{tr(t.desc)}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* ── FORM CARD ── */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>{tr('Conteúdo do post')}</Text>
          <Text style={[styles.sectionSubtitle, { color: theme.textSecondary }]}>
            {tr('Preencha as informações abaixo')}
          </Text>
        </View>

        <View style={[styles.formCard, { backgroundColor: theme.card, borderColor: theme.border }]}>

          {/* ── TEXTO ── */}
          {type === 'text' && (
            <>
              <Text style={[styles.label, { color: theme.text }]}>{tr('Conteúdo')}</Text>
              <StyledInput
                isDarkMode={isDarkMode}
                fieldBg={fieldBg}
                fieldBorder={fieldBorder}
                style={styles.textArea}
                value={content}
                onChangeText={setContent}
                placeholder={tr('Compartilhe uma reflexão, pergunta ou pensamento')}
                placeholderTextColor={theme.textSecondary}
                multiline
              />
            </>
          )}

          {/* ── LIVRO ── */}
          {type === 'book' && (
            <>
              <Text style={[styles.label, { color: theme.text }]}>{tr('Livro')}</Text>
              <BookSelector />
              <Text style={[styles.label, { color: theme.text }]}>{tr('Texto')}</Text>
              <StyledInput
                isDarkMode={isDarkMode}
                fieldBg={fieldBg}
                fieldBorder={fieldBorder}
                style={styles.textArea}
                value={content}
                onChangeText={setContent}
                placeholder={tr('Por que você indica este livro? Compartilhe sua opinião...')}
                placeholderTextColor={theme.textSecondary}
                multiline
              />
            </>
          )}

          {/* ── ENQUETE ── */}
          {type === 'poll' && (
            <>
              <Text style={[styles.label, { color: theme.text }]}>{tr('Pergunta')}</Text>
              <StyledInput
                isDarkMode={isDarkMode}
                fieldBg={fieldBg}
                fieldBorder={fieldBorder}
                value={pollQuestion}
                onChangeText={setPollQuestion}
                placeholder={tr('Ex: Qual é o melhor livro do autor?')}
                placeholderTextColor={theme.textSecondary}
              />

              <Text style={[styles.label, { color: theme.text }]}>
                {tr('Opções de resposta')}{' '}
                <Text style={[styles.labelHint, { color: theme.textSecondary }]}>{tr('(mín. 2, máx. 5)')}</Text>
              </Text>

              {pollOptions.map((opt, i) => (
                <View key={i} style={styles.pollOptionRow}>
                  <View style={[styles.pollOptionBullet, { backgroundColor: theme.primary }]}>
                    <Text style={[styles.pollOptionBulletText, { color: onPrimary }]}>
                      {String.fromCharCode(65 + i)}
                    </Text>
                  </View>
                  <StyledInput
                    isDarkMode={isDarkMode}
                    fieldBg={fieldBg}
                    fieldBorder={fieldBorder}
                    style={{ flex: 1 }}
                    value={opt}
                    onChangeText={v => updatePollOption(i, v)}
                    placeholder={tr('Opção {{letter}}', { letter: String.fromCharCode(65 + i) })}
                    placeholderTextColor={theme.textSecondary}
                  />
                  {pollOptions.length > 2 && (
                    <TouchableOpacity
                      onPress={() => removePollOption(i)}
                      style={styles.pollRemoveBtn}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                      <Ionicons name="close-circle" size={22} color="#FF6B6B" />
                    </TouchableOpacity>
                  )}
                </View>
              ))}

              {pollOptions.length < 5 && (
                <TouchableOpacity
                  style={[styles.addOptionBtn, { borderColor: theme.primary }]}
                  onPress={addPollOption}
                  activeOpacity={0.8}
                >
                  <Ionicons name="add-circle-outline" size={18} color={theme.primary} />
                  <Text style={[styles.addOptionText, { color: theme.primary }]}>{tr('Adicionar opção')}</Text>
                </TouchableOpacity>
              )}

              <Text style={[styles.label, { color: theme.text }]}>{tr('Duração')}</Text>
              <View style={styles.durationRow}>
                {[
                  { label: tr('1 dia'),    value: '1d'   },
                  { label: tr('3 dias'),   value: '3d'   },
                  { label: tr('1 semana'), value: '7d'   },
                  { label: tr('Sem prazo'), value: 'none' },
                ].map(opt => {
                  const active = pollDuration === opt.value;
                  return (
                    <TouchableOpacity
                      key={opt.value}
                      style={[
                        styles.durationChip,
                        {
                          borderColor: theme.primary,
                          backgroundColor: active ? theme.primary : 'transparent',
                        },
                      ]}
                      onPress={() => setPollDuration(opt.value)}
                    >
                      <Text style={[styles.durationChipText, { color: active ? onPrimary : theme.text }]}>
                        {tr(opt.label)}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </>
          )}

          {/* ── PROGRESSO ── */}
          {type === 'progress' && (
            <>
              <Text style={[styles.label, { color: theme.text }]}>{tr('Livro')}</Text>
              <BookSelector />

              <Text style={[styles.label, { color: theme.text }]}>{tr('Página atual')}</Text>
              <StyledInput
                isDarkMode={isDarkMode}
                fieldBg={fieldBg}
                fieldBorder={fieldBorder}
                value={currentPage}
                onChangeText={text => setCurrentPage(text.replace(/[^0-9]/g, ''))}
                placeholder={tr('Ex: 142')}
                placeholderTextColor={theme.textSecondary}
                keyboardType="numeric"
                returnKeyType="done"
              />

              {Number(currentPage) > 0 && (
                <View style={styles.progressSection}>
                  <View style={[styles.progressBarBg, { backgroundColor: fieldBorder }]}>
                    <View
                      style={[
                        styles.progressBarFill,
                        { backgroundColor: theme.primary, width: `${progressPercent}%` },
                      ]}
                    />
                  </View>
                  <Text style={[styles.progressLabel, { color: theme.textSecondary }]}>
                    {tr('Página')} {currentPage}
                  </Text>
                </View>
              )}

              <Text style={[styles.label, { color: theme.text }]}>
                {tr('Comentário')}{' '}
                <Text style={[styles.labelHint, { color: theme.textSecondary }]}>{tr('(opcional)')}</Text>
              </Text>
              <StyledInput
                isDarkMode={isDarkMode}
                fieldBg={fieldBg}
                fieldBorder={fieldBorder}
                style={[styles.textArea, { minHeight: 90 }]}
                value={progressNote}
                onChangeText={setProgressNote}
                placeholder={tr('Como está sendo a leitura até aqui?')}
                placeholderTextColor={theme.textSecondary}
                multiline
              />
            </>
          )}
        </View>

        {/* FEATURED CARD */}
        <View style={[styles.featuredCard, { backgroundColor: featuredBg, borderColor: featuredBorder }]}>
          <View style={styles.featuredTopRow}>
            <View style={[styles.featuredIconWrap, { backgroundColor: heroIconBg }]}>
              <Icon name="auto-awesome" size={22} color={theme.text} />
            </View>
            <View style={[styles.featuredBadge, { backgroundColor: isDarkMode ? 'rgba(255,255,255,0.10)' : '#FFFFFF' }]}>
              <Text style={[styles.featuredBadgeText, { color: heroTextSub }]}>{tr('Dica')}</Text>
            </View>
          </View>
          <Text style={[styles.featuredTitle, { color: theme.text }]}>
            {tr('Posts mais claros geram mais interação')}
          </Text>
          <Text style={[styles.featuredDescription, { color: heroTextSub }]}>
            {tr('Use textos objetivos, compartilhe contexto da leitura e aproveite o espaço para incentivar a participação dos outros membros.')}
          </Text>
        </View>

        {/* BOTÃO PUBLICAR — cor dinâmica conforme tipo */}
        <TouchableOpacity
          style={[
            styles.submitButton,
            { backgroundColor: isDarkMode ? activeType.colorDark : activeType.color },
            saving && { opacity: 0.7 },
          ]}
          activeOpacity={0.9}
          onPress={handleCreatePost}
          disabled={saving}
        >
          <Text style={[styles.submitButtonText, { color: isDarkMode ? activeType.bgDark : '#FFFFFF' }]}>
            {saving ? tr('Publicando...') : tr('Publicar {{type}}', { type: tr(activeType.label) })}
          </Text>
        </TouchableOpacity>
      </ScrollView>

      {/* MODAL — Selecionar livro */}
      <Modal visible={showBookModal} animationType="slide" transparent={false}>
        <SafeAreaView style={[styles.modalContainer, { backgroundColor: theme.bg || theme.background }]}>
          <View style={[styles.modalTopBar, { backgroundColor: theme.card, borderBottomColor: theme.border }]}>
            <TouchableOpacity onPress={() => setShowBookModal(false)} style={styles.iconBtn}>
              <Ionicons name="close" size={22} color={theme.text} />
            </TouchableOpacity>
            <Text style={[styles.modalTitle, { color: theme.text }]}>{tr('Selecionar livro')}</Text>
            <View style={styles.iconBtnPlaceholder} />
          </View>

          <ScrollView contentContainerStyle={styles.modalContent}>
            {groupedBooks.length === 0 ? (
              <View style={[styles.emptyContainer, { backgroundColor: theme.card, borderColor: theme.border }]}>
                <Ionicons name="book-outline" size={48} color={theme.label || theme.textSecondary} />
                <Text style={[styles.emptyTitle, { color: theme.text }]}>{tr('Nenhum livro encontrado')}</Text>
                <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
                  {tr('Adicione livros à sua biblioteca para criar posts com indicação de leitura.')}
                </Text>
              </View>
            ) : (
              groupedBooks.map(([shelfName, shelfBooks]) => (
                <View key={shelfName} style={styles.shelfBlock}>
                  <Text style={[styles.shelfTitle, { color: theme.text }]}>{tr(shelfName)}</Text>
                  {shelfBooks.map(book => (
                    <TouchableOpacity
                      key={book._id}
                      style={[styles.bookItem, { backgroundColor: theme.card, borderColor: theme.border }]}
                      onPress={() => handleSelectBook(book)}
                      activeOpacity={0.9}
                    >
                      {book.image_url ? (
                        <Image source={{ uri: book.image_url }} style={[styles.bookCover, { backgroundColor: theme.bg || theme.background }]} />
                      ) : (
                        <View style={[styles.bookCoverPlaceholder, { backgroundColor: theme.bg || theme.background, borderColor: theme.border }]}>
                          <Ionicons name="book-outline" size={22} color={theme.textSecondary} />
                        </View>
                      )}
                      <View style={styles.bookInfo}>
                        <Text style={[styles.bookTitle, { color: theme.text }]} numberOfLines={1}>
                          {book.title || tr('Livro sem título')}
                        </Text>
                        <Text style={[styles.bookAuthor, { color: theme.textSecondary }]} numberOfLines={1}>
                          {book.author || tr('Autor desconhecido')}
                        </Text>
                      </View>
                      <Ionicons name="chevron-forward" size={18} color={theme.textSecondary} />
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

const createStyles = theme =>
  StyleSheet.create({
    safeArea:            { flex: 1 },
    header:              { paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1 },
    topBar:              { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    headerTitle:         { flex: 1, textAlign: 'center', fontSize: 20, fontWeight: '800', marginHorizontal: 12 },
    iconBtn:             { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
    iconBtnPlaceholder:  { width: 40, height: 40 },
    container:           { flex: 1 },
    contentContainer:    { padding: 16, paddingBottom: 28 },

    // Hero
    heroCard:       { borderRadius: 20, padding: 18, marginBottom: 18, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 10, elevation: 2 },
    heroHeader:     { flexDirection: 'row', alignItems: 'flex-start' },
    heroIconWrap:   { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
    heroTitle:      { fontSize: 20, fontWeight: '800', marginBottom: 4 },
    heroSubtitle:   { fontSize: 14, lineHeight: 20 },

    // Seletor de tipo
    typeGrid:       { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 18 },
    typeCard:       { width: '47.5%', borderRadius: 16, padding: 14, gap: 6 },
    typeCardIcon:   { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginBottom: 2 },
    typeCardLabel:  { fontSize: 14, fontWeight: '800' },
    typeCardDesc:   { fontSize: 11, lineHeight: 16 },

    // Seção
    sectionHeader:   { marginBottom: 12 },
    sectionTitle:    { fontSize: 18, fontWeight: '800', marginBottom: 4 },
    sectionSubtitle: { fontSize: 13 },

    // Form
    formCard:    { borderRadius: 18, borderWidth: 1, padding: 16, marginBottom: 18, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.04, shadowRadius: 6, elevation: 2 },
    label:       { marginTop: 8, marginBottom: 8, fontSize: 14, fontWeight: '700' },
    labelHint:   { fontSize: 12, fontWeight: '400' },
    textArea:    { minHeight: 140, textAlignVertical: 'top' },
    inlineLoader: { marginBottom: 16 },

    // Book selector
    bookSelector:          { borderWidth: 1, borderRadius: 12, marginBottom: 12, padding: 12 },
    bookSelectorEmpty:     { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    bookSelectorText:      { fontSize: 14, fontWeight: '600' },
    selectedBookRow:       { flexDirection: 'row', alignItems: 'center' },
    selectedBookCover:     { width: 44, height: 64, borderRadius: 8 },
    selectedBookPlaceholder: { width: 44, height: 64, borderRadius: 8, justifyContent: 'center', alignItems: 'center', borderWidth: 1 },
    selectedBookInfo:      { flex: 1, marginLeft: 12 },
    selectedBookTitle:     { fontSize: 15, fontWeight: '700', marginBottom: 4 },
    selectedBookAuthor:    { fontSize: 13, marginBottom: 4 },
    selectedBookShelf:     { fontSize: 12, fontWeight: '700' },

    // Enquete
    pollOptionRow:       { flexDirection: 'row', alignItems: 'center', marginBottom: 8, gap: 8 },
    pollOptionBullet:    { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
    pollOptionBulletText: { fontWeight: '800', fontSize: 13 },
    pollRemoveBtn:       { padding: 2 },
    addOptionBtn:        { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1.5, borderStyle: 'dashed', borderRadius: 12, padding: 10, marginTop: 2, marginBottom: 4, justifyContent: 'center' },
    addOptionText:       { fontWeight: '700', fontSize: 14 },
    durationRow:         { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
    durationChip:        { borderWidth: 1.5, borderRadius: 20, paddingVertical: 7, paddingHorizontal: 14 },
    durationChipText:    { fontSize: 13, fontWeight: '700' },

    // Progresso
    progressSection: { marginTop: 10, marginBottom: 14 },
    progressBarBg:   { height: 8, borderRadius: 999, overflow: 'hidden', marginBottom: 6 },
    progressBarFill: { height: 8, borderRadius: 999 },
    progressLabel:   { fontSize: 12, fontWeight: '600', textAlign: 'right' },

    // Featured
    featuredCard:        { borderRadius: 20, padding: 16, borderWidth: 1, marginBottom: 18 },
    featuredTopRow:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
    featuredIconWrap:    { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
    featuredBadge:       { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999 },
    featuredBadgeText:   { fontSize: 11, fontWeight: '700' },
    featuredTitle:       { fontSize: 18, fontWeight: '800', marginBottom: 6 },
    featuredDescription: { fontSize: 13, lineHeight: 20 },

    // Submit
    submitButton:     { marginTop: 4, borderRadius: 14, paddingVertical: 15, alignItems: 'center', justifyContent: 'center' },
    submitButtonText: { fontWeight: '800', fontSize: 15 },

    // Modal
    modalContainer:  { flex: 1 },
    modalTopBar:     { borderBottomWidth: 1, paddingHorizontal: 16, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    modalTitle:      { flex: 1, textAlign: 'center', fontSize: 18, fontWeight: '800', marginHorizontal: 12 },
    modalContent:    { padding: 16, paddingBottom: 30 },
    shelfBlock:      { marginBottom: 18 },
    shelfTitle:      { fontSize: 16, fontWeight: '800', marginBottom: 10 },
    bookItem:        { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 12, padding: 10, marginBottom: 10 },
    bookCover:       { width: 42, height: 62, borderRadius: 8 },
    bookCoverPlaceholder: { width: 42, height: 62, borderRadius: 8, justifyContent: 'center', alignItems: 'center', borderWidth: 1 },
    bookInfo:        { flex: 1, marginLeft: 12 },
    bookTitle:       { fontSize: 14, fontWeight: '700', marginBottom: 4 },
    bookAuthor:      { fontSize: 13 },
    emptyContainer:  { marginTop: 40, borderRadius: 16, padding: 24, alignItems: 'center', borderWidth: 1 },
    emptyTitle:      { fontSize: 18, fontWeight: '800', marginTop: 12, marginBottom: 8 },
    emptyText:       { fontSize: 14, textAlign: 'center', lineHeight: 20 },
  });

export default CreateCommunityPost;