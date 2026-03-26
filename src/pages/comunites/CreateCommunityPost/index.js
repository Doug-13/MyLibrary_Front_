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
import { Picker } from '@react-native-picker/picker';
import { useNavigation, useRoute } from '@react-navigation/native';
import axios from 'axios';
import Icon from 'react-native-vector-icons/MaterialIcons';
import Ionicons from 'react-native-vector-icons/Ionicons';

import { ThemeContext } from '../../../../context/ThemeContext.js';
import { AuthContext } from '../../../../context/AuthContext.js';
import { API_BASE_URL } from '../../../config/api.js';
import { useDarkMode } from '../../../hooks/useDarkMode.js'; // ✅

// ✅ Wrapper garante cor do texto no Android em dark mode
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
      { color: isDarkMode ? '#FFFFFF' : '#2D3436' }, // sempre último — prioridade no Android
    ]}
    keyboardAppearance={isDarkMode ? 'dark' : 'light'}
    selectionColor={isDarkMode ? '#FFD700' : '#2D3436'}
  />
);

const CreateCommunityPost = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const { communityId, communityName } = route.params || {};

  const { theme } = useContext(ThemeContext);   // ✅ sem isDarkMode
  const isDarkMode = useDarkMode();             // ✅ derivado corretamente
  const { userToken, userMongoId } = useContext(AuthContext);

  const [saving, setSaving]               = useState(false);
  const [loadingBooks, setLoadingBooks]   = useState(false);
  const [type, setType]                   = useState('text');
  const [content, setContent]             = useState('');
  const [bookId, setBookId]               = useState('');
  const [books, setBooks]                 = useState([]);
  const [selectedBook, setSelectedBook]   = useState(null);
  const [showBookModal, setShowBookModal] = useState(false);

  // ── Cores calculadas diretamente ──
  const onPrimary       = '#2D3436';
  const heroBg          = isDarkMode ? '#1C1600'                : '#FFF6B0';
  const heroText        = isDarkMode ? '#FFFFFF'                : '#2D3436';
  const heroTextSub     = isDarkMode ? '#CCCCCC'                : '#636E72';
  const statCardBg      = isDarkMode ? '#2C2200'                : 'rgba(255,255,255,0.78)';
  const statBorder      = isDarkMode ? '#5A4A00'                : 'transparent';
  const heroIconBg      = isDarkMode ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.75)';
  const featuredBg      = isDarkMode ? '#141000'                : '#FFFBE5';
  const featuredBorder  = isDarkMode ? '#5A4D16'                : '#F7E38F';
  const featuredBadgeBg = isDarkMode ? 'rgba(255,255,255,0.10)' : '#FFFFFF';
  const fieldBg         = isDarkMode ? '#1A1A1A'                : '#FFFFFF';
  const fieldBorder     = isDarkMode ? '#3A3A3A'                : '#E0E0E0';
  const pickerText      = isDarkMode ? '#FFFFFF'                : '#2D3436';
  const headerBorder    = isDarkMode ? '#3A3208'                : '#F6E68B';

  const styles = useMemo(() => createStyles(theme), [theme]);

  useEffect(() => { fetchBooks(); }, []);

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
      const shelfName = book.shelf || book.shelfName || book.section || book.genre || 'Sem prateleira';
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

  const handleCreatePost = async () => {
    if (!content.trim())             { Alert.alert('Atenção', 'Digite o conteúdo do post.'); return; }
    if (!userMongoId)                { Alert.alert('Erro', 'Não foi possível identificar o usuário.'); return; }
    if (type === 'book' && !bookId)  { Alert.alert('Atenção', 'Selecione um livro para este post.'); return; }
    try {
      setSaving(true);
      const payload = { userId: userMongoId, type, content: content.trim(), ...(bookId ? { bookId } : {}) };
      await axios.post(`${API_BASE_URL}/communities/${communityId}/posts`, payload, {
        headers: { Authorization: `Bearer ${userToken}` },
      });
      Alert.alert('Sucesso', 'Post criado com sucesso.');
      navigation.navigate('CommunitiesHome');
    } catch (error) {
      Alert.alert('Erro', error?.response?.data?.message || 'Não foi possível criar o post.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.bg || theme.background }]}>
      <StatusBar barStyle="dark-content" backgroundColor={theme.primary} translucent={false} />

      {/* HEADER */}
      <View style={[styles.header, { backgroundColor: theme.primary, borderBottomColor: headerBorder }]}>
        <View style={styles.topBar}>
          <TouchableOpacity onPress={() => navigation.navigate('CommunitiesHome')} style={styles.iconBtn}>
            <Ionicons name="chevron-back" size={22} color={onPrimary} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: onPrimary }]}>Novo post</Text>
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
      >
        {/* HERO CARD */}
        <View style={[styles.heroCard, { backgroundColor: heroBg }]}>
          <View style={styles.heroHeader}>
            <View style={[styles.heroIconWrap, { backgroundColor: heroIconBg }]}>
              <Icon name="chat" size={24} color={heroText} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.heroTitle, { color: heroText }]}>Compartilhe com a comunidade</Text>
              <Text style={[styles.heroSubtitle, { color: heroTextSub }]}>
                Publique pensamentos, leituras, perguntas e progresso no grupo{' '}
                <Text style={{ fontWeight: '800', color: heroText }}>{communityName || 'Comunidade'}</Text>.
              </Text>
            </View>
          </View>

          <View style={styles.heroStatsRow}>
            {[
              { value: 'Texto',     label: 'Mensagens e reflexões' },
              { value: 'Livro',     label: 'Indicação ou referência' },
              { value: 'Progresso', label: 'Evolução da leitura' },
            ].map(stat => (
              <View
                key={stat.value}
                style={[styles.heroStatCard, { backgroundColor: statCardBg, borderWidth: isDarkMode ? 1 : 0, borderColor: statBorder }]}
              >
                <Text style={[styles.heroStatValue, { color: heroText }]}>{stat.value}</Text>
                <Text style={[styles.heroStatLabel, { color: heroTextSub }]}>{stat.label}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* SEÇÃO */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>Conteúdo do post</Text>
          <Text style={[styles.sectionSubtitle, { color: theme.textSecondary }]}>
            Escolha o tipo do post e escreva o que deseja compartilhar
          </Text>
        </View>

        {/* FORM CARD */}
        <View style={[styles.formCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <Text style={[styles.label, { color: theme.text }]}>Tipo do post</Text>

          <View style={[styles.pickerWrap, { backgroundColor: fieldBg, borderColor: fieldBorder }]}>
            <Picker
              selectedValue={type}
              onValueChange={value => setType(value)}
              style={{ color: pickerText }}
              dropdownIconColor={pickerText}
            >
              <Picker.Item label="Texto"     value="text"     color={pickerText} style={{ backgroundColor: fieldBg }} />
              <Picker.Item label="Livro"     value="book"     color={pickerText} style={{ backgroundColor: fieldBg }} />
              <Picker.Item label="Enquete"   value="poll"     color={pickerText} style={{ backgroundColor: fieldBg }} />
              <Picker.Item label="Progresso" value="progress" color={pickerText} style={{ backgroundColor: fieldBg }} />
            </Picker>
          </View>

          {type === 'book' && (
            <>
              <Text style={[styles.label, { color: theme.text }]}>Livro do post</Text>
              {loadingBooks ? (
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
                          {selectedBook.title || 'Livro sem título'}
                        </Text>
                        <Text style={[styles.selectedBookAuthor, { color: theme.textSecondary }]} numberOfLines={1}>
                          {selectedBook.author || 'Autor desconhecido'}
                        </Text>
                        <Text style={[styles.selectedBookShelf, { color: theme.secondary || '#4E8CFF' }]} numberOfLines={1}>
                          {selectedBook.shelf || selectedBook.shelfName || selectedBook.section || selectedBook.genre || 'Sem prateleira'}
                        </Text>
                      </View>
                      <Ionicons name="chevron-forward" size={20} color={theme.textSecondary} />
                    </View>
                  ) : (
                    <View style={styles.bookSelectorEmpty}>
                      <Text style={[styles.bookSelectorText, { color: theme.textSecondary }]}>Selecionar livro</Text>
                      <Ionicons name="chevron-forward" size={20} color={theme.textSecondary} />
                    </View>
                  )}
                </TouchableOpacity>
              )}
            </>
          )}

          {/* ✅ TextInput do conteúdo com StyledInput */}
          <Text style={[styles.label, { color: theme.text }]}>Conteúdo</Text>
          <StyledInput
            isDarkMode={isDarkMode}
            fieldBg={fieldBg}
            fieldBorder={fieldBorder}
            style={styles.textArea}
            value={content}
            onChangeText={setContent}
            placeholder="Compartilhe uma leitura, reflexão, pergunta ou indicação"
            placeholderTextColor={theme.textSecondary}
            multiline
          />
        </View>

        {/* FEATURED CARD */}
        <View style={[styles.featuredCard, { backgroundColor: featuredBg, borderColor: featuredBorder }]}>
          <View style={styles.featuredTopRow}>
            <View style={[styles.featuredIconWrap, { backgroundColor: heroIconBg }]}>
              <Icon name="auto-awesome" size={22} color={heroText} />
            </View>
            <View style={[styles.featuredBadge, { backgroundColor: featuredBadgeBg }]}>
              <Text style={[styles.featuredBadgeText, { color: heroTextSub }]}>Dica</Text>
            </View>
          </View>
          <Text style={[styles.featuredTitle, { color: heroText }]}>
            Posts mais claros geram mais interação
          </Text>
          <Text style={[styles.featuredDescription, { color: heroTextSub }]}>
            Use textos objetivos, compartilhe contexto da leitura e aproveite o espaço para incentivar a participação dos outros membros.
          </Text>
        </View>

        {/* BOTÃO PUBLICAR */}
        <TouchableOpacity
          style={[styles.submitButton, { backgroundColor: theme.primary || '#F3D00F' }, saving && { opacity: 0.7 }]}
          activeOpacity={0.9}
          onPress={handleCreatePost}
          disabled={saving}
        >
          <Text style={styles.submitButtonText}>{saving ? 'Publicando...' : 'Publicar post'}</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* MODAL — Selecionar livro */}
      <Modal visible={showBookModal} animationType="slide" transparent={false}>
        <SafeAreaView style={[styles.modalContainer, { backgroundColor: theme.bg || theme.background }]}>
          <View style={[styles.modalTopBar, { backgroundColor: theme.card, borderBottomColor: theme.border }]}>
            <TouchableOpacity onPress={() => setShowBookModal(false)} style={styles.iconBtn}>
              <Ionicons name="close" size={22} color={theme.text} />
            </TouchableOpacity>
            <Text style={[styles.modalTitle, { color: theme.text }]}>Selecionar livro</Text>
            <View style={styles.iconBtnPlaceholder} />
          </View>

          <ScrollView contentContainerStyle={styles.modalContent}>
            {groupedBooks.length === 0 ? (
              <View style={[styles.emptyContainer, { backgroundColor: theme.card, borderColor: theme.border }]}>
                <Ionicons name="book-outline" size={48} color={theme.label || theme.textSecondary} />
                <Text style={[styles.emptyTitle, { color: theme.text }]}>Nenhum livro encontrado</Text>
                <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
                  Adicione livros à sua biblioteca para criar posts com indicação de leitura.
                </Text>
              </View>
            ) : (
              groupedBooks.map(([shelfName, shelfBooks]) => (
                <View key={shelfName} style={styles.shelfBlock}>
                  <Text style={[styles.shelfTitle, { color: theme.text }]}>{shelfName}</Text>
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
                          {book.title || 'Livro sem título'}
                        </Text>
                        <Text style={[styles.bookAuthor, { color: theme.textSecondary }]} numberOfLines={1}>
                          {book.author || 'Autor desconhecido'}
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
    safeArea:                { flex: 1 },
    header:                  { paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1 },
    topBar:                  { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    headerTitle:             { flex: 1, textAlign: 'center', fontSize: 20, fontWeight: '800', marginHorizontal: 12 },
    iconBtn:                 { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
    iconBtnPlaceholder:      { width: 40, height: 40 },
    container:               { flex: 1 },
    contentContainer:        { padding: 16, paddingBottom: 28 },
    heroCard:                { borderRadius: 20, padding: 18, marginBottom: 18, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 10, elevation: 2 },
    heroHeader:              { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 18 },
    heroIconWrap:            { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
    heroTitle:               { fontSize: 22, fontWeight: '800', marginBottom: 4 },
    heroSubtitle:            { fontSize: 14, lineHeight: 20 },
    heroStatsRow:            { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
    heroStatCard:            { flex: 1, borderRadius: 14, paddingVertical: 14, paddingHorizontal: 10, alignItems: 'center' },
    heroStatValue:           { fontSize: 18, fontWeight: '800', marginBottom: 4 },
    heroStatLabel:           { fontSize: 12, textAlign: 'center' },
    sectionHeader:           { marginBottom: 12 },
    sectionTitle:            { fontSize: 18, fontWeight: '800', marginBottom: 4 },
    sectionSubtitle:         { fontSize: 13 },
    formCard:                { borderRadius: 18, borderWidth: 1, padding: 16, marginBottom: 18, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.04, shadowRadius: 6, elevation: 2 },
    label:                   { marginTop: 8, marginBottom: 8, fontSize: 14, fontWeight: '700' },
    pickerWrap:              { borderRadius: 12, borderWidth: 1, overflow: 'hidden', marginBottom: 6 },
    textArea:                { minHeight: 140, textAlignVertical: 'top' },
    inlineLoader:            { marginBottom: 16 },
    bookSelector:            { borderWidth: 1, borderRadius: 12, marginBottom: 12, padding: 12 },
    bookSelectorEmpty:       { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    bookSelectorText:        { fontSize: 14, fontWeight: '600' },
    selectedBookRow:         { flexDirection: 'row', alignItems: 'center' },
    selectedBookCover:       { width: 44, height: 64, borderRadius: 8 },
    selectedBookPlaceholder: { width: 44, height: 64, borderRadius: 8, justifyContent: 'center', alignItems: 'center', borderWidth: 1 },
    selectedBookInfo:        { flex: 1, marginLeft: 12 },
    selectedBookTitle:       { fontSize: 15, fontWeight: '700', marginBottom: 4 },
    selectedBookAuthor:      { fontSize: 13, marginBottom: 4 },
    selectedBookShelf:       { fontSize: 12, fontWeight: '700' },
    featuredCard:            { borderRadius: 20, padding: 16, borderWidth: 1, marginBottom: 18 },
    featuredTopRow:          { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
    featuredIconWrap:        { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
    featuredBadge:           { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999 },
    featuredBadgeText:       { fontSize: 11, fontWeight: '700' },
    featuredTitle:           { fontSize: 18, fontWeight: '800', marginBottom: 6 },
    featuredDescription:     { fontSize: 13, lineHeight: 20 },
    submitButton:            { marginTop: 4, borderRadius: 14, paddingVertical: 15, alignItems: 'center', justifyContent: 'center' },
    submitButtonText:        { color: '#2D3436', fontWeight: '800', fontSize: 15 },
    modalContainer:          { flex: 1 },
    modalTopBar:             { borderBottomWidth: 1, paddingHorizontal: 16, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    modalTitle:              { flex: 1, textAlign: 'center', fontSize: 18, fontWeight: '800', marginHorizontal: 12 },
    modalContent:            { padding: 16, paddingBottom: 30 },
    shelfBlock:              { marginBottom: 18 },
    shelfTitle:              { fontSize: 16, fontWeight: '800', marginBottom: 10 },
    bookItem:                { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 12, padding: 10, marginBottom: 10 },
    bookCover:               { width: 42, height: 62, borderRadius: 8 },
    bookCoverPlaceholder:    { width: 42, height: 62, borderRadius: 8, justifyContent: 'center', alignItems: 'center', borderWidth: 1 },
    bookInfo:                { flex: 1, marginLeft: 12 },
    bookTitle:               { fontSize: 14, fontWeight: '700', marginBottom: 4 },
    bookAuthor:              { fontSize: 13 },
    emptyContainer:          { marginTop: 40, borderRadius: 16, padding: 24, alignItems: 'center', borderWidth: 1 },
    emptyTitle:              { fontSize: 18, fontWeight: '800', marginTop: 12, marginBottom: 8 },
    emptyText:               { fontSize: 14, textAlign: 'center', lineHeight: 20 },
  });

export default CreateCommunityPost;