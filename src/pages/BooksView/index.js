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
} from 'react-native';
import { useRoute, useNavigation, useFocusEffect } from '@react-navigation/native';
import { RadioButton } from 'react-native-paper';
import LottieView from 'lottie-react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { AuthContext } from '../../../context/AuthContext.js';
import { ThemeContext } from '../../../context/ThemeContext.js';
import { API_BASE_URL } from '../../config/api.js';

// ✅ SafeArea "de verdade"
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

// ✅ AdMob
import { BannerAd, BannerAdSize, TestIds } from 'react-native-google-mobile-ads';

const RADIUS = 12;
const ELEV = 2;

/**
 * ✅ Normaliza status vindo do backend
 * e garante que o estado fique SEMPRE em:
 *  - 'lido' | 'lendo' | 'não lido'
 */
const normalizeStatus = (value) => {
  const raw = String(value || '').trim().toLowerCase();
  const plain = raw.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

  if (plain === 'lido') return 'lido';
  if (plain === 'lendo') return 'lendo';

  if (
    plain === 'nao lido' ||
    plain === 'naolido' ||
    plain === 'nao-lido' ||
    plain === 'nao_lido'
  ) {
    return 'não lido';
  }

  return 'não lido';
};

// ✅ ScreenShell FORA do componente (evita remount e perda de foco)
const ScreenShell = React.memo(function ScreenShell({ children, theme, isDark }) {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.primary }} edges={['top']}>
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor={theme.primary}
        translucent={false}
      />
      <SafeAreaView style={{ flex: 1, backgroundColor: theme.bg }} edges={['left', 'right', 'bottom']}>
        {children}
      </SafeAreaView>
    </SafeAreaView>
  );
});

const BooksView = () => {
  const route = useRoute();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();

  const { timeStamp } = useContext(AuthContext);
  const { theme, navTheme } = useContext(ThemeContext);
  const isDark = !!navTheme?.dark;

  const onPrimary = '#111827';
  const { bookId } = route.params;

  const [bookDetails, setBookDetails] = useState(null);
  const [loanDetails, setLoanDetails] = useState([]);
  const [loading, setLoading] = useState(true); // ✅ só no primeiro load
  const [error, setError] = useState(null);

  const [currentPage, setCurrentPage] = useState('');
  const [isLearn, setIsLearn] = useState('não lido');
  const [isModalVisible, setModalVisible] = useState(false);
  const [selectedLoanId, setSelectedLoanId] = useState(null);
  const [showFullDescription, setShowFullDescription] = useState(false);

  // ✅ AdMob
  // DEV: TestIds.BANNER | PROD: troque pelo seu unit id real
  const adUnitId = __DEV__ ? TestIds.BANNER : 'ca-app-pub-2953229202202425/6587143312';
  const [showBanner] = useState(true);
  const bannerHeight = showBanner ? 60 : 0;

  // ✅ evita “roubar” o foco do input ao revalidar/refetch
  const editingPageRef = useRef(false);

  // ✅ impede que o fetch sobrescreva status/página quando o usuário já mexeu
  const dirtyRef = useRef({ status: false, page: false });

  // ✅ controla loading somente no primeiro carregamento (não desmonta a tela nos refresh)
  const firstLoadRef = useRef(true);

  // ✅ para focar o input ao selecionar "lendo"
  const pageInputRef = useRef(null);

  const pendingLoans = useMemo(
    () => loanDetails.filter((loan) => loan.status === 'Pendente'),
    [loanDetails]
  );
  const isBookLoaned = pendingLoans.length > 0;

  const fetchBookDetails = useCallback(async () => {
    try {
      // ✅ só mostra loading no primeiro load
      if (firstLoadRef.current) setLoading(true);
      setError(null);

      const response = await fetch(`${API_BASE_URL}/books/${bookId}/loans`);
      if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
      const data = await response.json();

      setBookDetails(data.book);
      setLoanDetails(data.loans || []);

      const statusFromApi = normalizeStatus(data.book?.status || 'não lido');

      // ✅ só atualiza status/página automaticamente se o usuário NÃO mexeu ainda
      if (!dirtyRef.current.status) {
        setIsLearn(statusFromApi);
      }

      const pageFromApi =
        data.book?.currentPage !== undefined && data.book?.currentPage !== null
          ? String(data.book.currentPage)
          : '';

      if (!dirtyRef.current.page && !editingPageRef.current) {
        setCurrentPage(pageFromApi);
      }
    } catch (err) {
      setError('Falha ao carregar os detalhes do livro');
    } finally {
      if (firstLoadRef.current) {
        firstLoadRef.current = false;
        setLoading(false);
      }
    }
  }, [bookId]);

  useFocusEffect(
    useCallback(() => {
      // ao entrar, reseta “dirty” (mas mantém enquanto estiver na tela)
      dirtyRef.current = { status: false, page: false };
      editingPageRef.current = false;

      fetchBookDetails();
      setShowFullDescription(false);

      return () => {
        editingPageRef.current = false;
      };
    }, [fetchBookDetails])
  );

  // ✅ evita double fetch no mount (porque useFocusEffect já chama)
  useEffect(() => {
    if (firstLoadRef.current) return;
    fetchBookDetails();
  }, [timeStamp, fetchBookDetails]);

  const handleUpdateProgress = useCallback(async () => {
    const normalized = normalizeStatus(isLearn);

    let parsedPage = parseInt(String(currentPage || '').trim(), 10);

    if (normalized === 'lendo' && (isNaN(parsedPage) || parsedPage <= 0)) {
      alert('Por favor, insira um número válido para a página.');
      return;
    }

    let statusToSave = normalized;
    let pageToSave = 0;

    if (normalized === 'lido') {
      statusToSave = 'lido';
      pageToSave = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 0;
    } else if (normalized === 'lendo') {
      statusToSave = 'lendo';
      pageToSave = Number.isFinite(parsedPage) ? parsedPage : 0;
    } else {
      statusToSave = 'não lido';
      pageToSave = 0;
    }

    try {
      const response = await fetch(`${API_BASE_URL}/books/${bookId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPage: pageToSave, status: statusToSave }),
      });
      if (!response.ok) throw new Error('Erro ao atualizar progresso');

      const updatedBook = await response.json();
      setBookDetails(updatedBook);

      // ✅ depois de salvar, permite “voltar a sincronizar” com backend
      dirtyRef.current.page = false;
      dirtyRef.current.status = false;

      alert('Progresso atualizado com sucesso!');
    } catch (err) {
      console.error('Erro ao atualizar progresso:', err);
      alert('Erro ao atualizar progresso.');
    }
  }, [bookId, currentPage, isLearn]);

  const handleLoanOrReturn = useCallback(() => {
    if (!bookDetails) return;

    if (isBookLoaned) {
      const firstPending = pendingLoans[0];
      if (firstPending) {
        setSelectedLoanId(firstPending._id);
        setModalVisible(true);
      }
    } else {
      navigation.navigate('Loan', {
        bookId: bookDetails._id,
        title: bookDetails.title,
        imageUrl: bookDetails.image_url,
      });
    }
  }, [bookDetails, isBookLoaned, pendingLoans, navigation]);

  const handleReturn = useCallback(async () => {
    if (!selectedLoanId) return;

    const url = `${API_BASE_URL}/loans/${String(selectedLoanId)}`;

    try {
      const response = await fetch(url, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          status: 'Devolvido',
          returnedAt: new Date().toISOString(),
        }),
      });

      const rawText = await response.text();
      let payload = null;
      try {
        payload = rawText ? JSON.parse(rawText) : null;
      } catch {}

      if (!response.ok) {
        const msg =
          (payload && (payload.message || payload.error)) ||
          rawText ||
          `HTTP ${response.status} (${response.statusText})`;
        throw new Error(msg);
      }

      setLoanDetails((prev) =>
        prev.map((loan) =>
          loan._id === selectedLoanId ? { ...loan, status: 'Devolvido' } : loan
        )
      );

      setModalVisible(false);
      setSelectedLoanId(null);

      fetchBookDetails();
    } catch (error) {
      console.error('Erro ao registrar devolução:', error);
      alert(`Erro ao registrar devolução.\n${String(error?.message || error)}`);
    }
  }, [selectedLoanId, fetchBookDetails]);

  const handleEditPress = useCallback(() => {
    if (!bookDetails) return;
    navigation.navigate('EditBooks', { bookId: bookDetails._id });
  }, [bookDetails, navigation]);

  const softTile = isDark ? 'rgba(255,255,255,0.06)' : '#F1F5F9';
  const coverBg = isDark ? '#1B1B1B' : '#F1F5F9';

  const descriptionPreview =
    bookDetails?.description
      ? bookDetails.description.length > 300
        ? `${bookDetails.description.substring(0, 300)}…`
        : bookDetails.description
      : 'Sem descrição disponível.';

  // ✅ detecta PDF
  const isPdf = useMemo(() => {
    const fmt = String(bookDetails?.book_format || '').toLowerCase();
    return fmt === 'pdf' || (!!bookDetails?.pdf_url && String(bookDetails.pdf_url).trim().length > 0);
  }, [bookDetails]);

  const prettyPdfSize = useMemo(() => {
    const s = Number(bookDetails?.pdf_size);
    if (!s || Number.isNaN(s)) return '';
    return `${(s / (1024 * 1024)).toFixed(2)} MB`;
  }, [bookDetails]);

  const goReadPdf = useCallback(() => {
    if (!bookDetails?.pdf_url) {
      alert('PDF indisponível.');
      return;
    }

    navigation.navigate('PdfReader', {
      bookId: bookDetails._id,
      title: bookDetails.title,
      pdf_url: bookDetails.pdf_url,
      pdf_name: bookDetails.pdf_name,
      pdf_size: bookDetails.pdf_size,
    });
  }, [navigation, bookDetails]);

  // ✅ “guarda” de navegação inferior (tab bar / botões do sistema)
  const TAB_BAR_GUARD = 60;

  // ✅ reserva espaço do banner (pra nada ficar atrás)
  const BANNER_GUARD = bannerHeight;

  const fabBottom = 16 + (insets.bottom || 0) + TAB_BAR_GUARD + BANNER_GUARD;

  // ✅ scroll com espaço pra banner + FAB
  const scrollBottomPadding =
    24 + (insets.bottom || 0) + TAB_BAR_GUARD + BANNER_GUARD + 110;

  if (loading) {
    return (
      <ScreenShell theme={theme} isDark={isDark}>
        <View style={[styles.loadingContainer, { backgroundColor: theme.bg }]}>
          <LottieView
            source={require('../../../assets/animation3.json')}
            autoPlay
            loop
            style={{ width: 200, height: 200 }}
          />
          <Text style={[styles.loadingText, { color: theme.textSecondary }]}>
            Carregando livro, aguarde…
          </Text>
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
            style={[
              styles.btn,
              { backgroundColor: theme.secondary, borderWidth: 1, borderColor: '#3B79E6', marginTop: 12 },
            ]}
            onPress={fetchBookDetails}
          >
            <Text style={styles.btnText}>Tentar novamente</Text>
          </TouchableOpacity>
        </View>
      </ScreenShell>
    );
  }

  if (!bookDetails) {
    return (
      <ScreenShell theme={theme} isDark={isDark}>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: theme.textSecondary }}>Nenhum dado do livro.</Text>
        </View>
      </ScreenShell>
    );
  }

  return (
    <ScreenShell theme={theme} isDark={isDark}>
      {/* AppBar */}
      <View style={[styles.hero, { backgroundColor: theme.primary, borderBottomColor: '#F6E68B' }]}>
        <View style={styles.heroRow}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Icon name="arrow-back" size={26} color={onPrimary} />
          </TouchableOpacity>

          <Text style={[styles.heroTitle, { color: onPrimary }]}>Detalhes do Livro</Text>

          <TouchableOpacity
            onPress={handleEditPress}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Icon name="edit" size={22} color={onPrimary} />
          </TouchableOpacity>
        </View>
      </View>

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
          {/* Card: capa + título/autor */}
          <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <Image
              source={
                bookDetails.image_url && String(bookDetails.image_url).trim()
                  ? { uri: bookDetails.image_url }
                  : require('../../../assets/noImageAvailable.jpg')
              }
              style={[styles.bookImage, { backgroundColor: coverBg }]}
            />
            <Text style={[styles.bookTitle, { color: theme.text }]} numberOfLines={2}>
              {bookDetails.title}
            </Text>

            {!!bookDetails.author && (
              <Text style={[styles.bookAuthor, { color: theme.textSecondary }]} numberOfLines={1}>
                {bookDetails.author}
              </Text>
            )}

            <View style={styles.metaRow}>
              {!!bookDetails.genre && (
                <View style={[styles.chip, { backgroundColor: softTile, borderColor: theme.border }]}>
                  <Icon name="category" size={14} color={theme.text} />
                  <Text style={[styles.chipText, { color: theme.text }]} numberOfLines={1}>
                    {bookDetails.genre}
                  </Text>
                </View>
              )}

              {!!bookDetails.publisher && (
                <View style={[styles.chip, { backgroundColor: softTile, borderColor: theme.border }]}>
                  <Icon name="apartment" size={14} color={theme.text} />
                  <Text style={[styles.chipText, { color: theme.text }]} numberOfLines={1}>
                    {bookDetails.publisher}
                  </Text>
                </View>
              )}
            </View>
          </View>

          {/* Detalhes */}
          <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>Detalhes</Text>

            <View style={styles.kvRow}>
              <Text style={[styles.kvKey, { color: theme.textSecondary }]}>Prateleira</Text>
              <Text style={[styles.kvVal, { color: theme.text }]} numberOfLines={1}>
                {bookDetails.prateleira || '—'}
              </Text>
            </View>

            <View style={styles.kvRow}>
              <Text style={[styles.kvKey, { color: theme.textSecondary }]}>ISBN</Text>
              <Text style={[styles.kvVal, { color: theme.text }]} numberOfLines={1}>
                {bookDetails.isbn || '—'}
              </Text>
            </View>

            <View style={styles.kvRow}>
              <Text style={[styles.kvKey, { color: theme.textSecondary }]}>Publicado</Text>
              <Text style={[styles.kvVal, { color: theme.text }]} numberOfLines={1}>
                {bookDetails.publishedDate || '—'}
              </Text>
            </View>

            <View style={styles.kvRow}>
              <Text style={[styles.kvKey, { color: theme.textSecondary }]}>Páginas</Text>
              <Text style={[styles.kvVal, { color: theme.text }]} numberOfLines={1}>
                {bookDetails.page_count != null ? String(bookDetails.page_count) : '—'}
              </Text>
            </View>

            <View style={styles.kvRow}>
              <Text style={[styles.kvKey, { color: theme.textSecondary }]}>Visibilidade</Text>
              <Text style={[styles.kvVal, { color: theme.text }]} numberOfLines={1}>
                {bookDetails.visibility || '—'}
              </Text>
            </View>

            {!!bookDetails.notes && (
              <View style={{ marginTop: 10 }}>
                <Text style={[styles.sectionTitle, { color: theme.text }]}>Anotações</Text>
                <Text style={[styles.bookDescription, { color: theme.textSecondary }]}>
                  {bookDetails.notes}
                </Text>
              </View>
            )}
          </View>

          {/* Card PDF */}
          {isPdf && (
            <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <Text style={[styles.sectionTitle, { color: theme.text }]}>Arquivo</Text>

              <View style={styles.fileRow}>
                <View style={[styles.fileIcon, { backgroundColor: softTile, borderColor: theme.border }]}>
                  <Icon name="picture-as-pdf" size={20} color={theme.text} />
                </View>

                <View style={{ flex: 1 }}>
                  <Text style={{ color: theme.text, fontWeight: '900' }} numberOfLines={1}>
                    {bookDetails.pdf_name || 'PDF do livro'}
                  </Text>
                  <Text style={{ color: theme.textSecondary, fontWeight: '700', marginTop: 2 }}>
                    {prettyPdfSize || '—'}
                  </Text>
                </View>
              </View>

              <TouchableOpacity
                style={[
                  styles.btn,
                  { backgroundColor: theme.secondary, borderWidth: 1, borderColor: '#3B79E6', marginTop: 12 },
                ]}
                onPress={goReadPdf}
              >
                <Text style={styles.btnText}>Ler PDF</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Descrição */}
          <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>Descrição</Text>
            <Text style={[styles.bookDescription, { color: theme.textSecondary }]}>
              {showFullDescription ? bookDetails.description : descriptionPreview}
            </Text>

            {bookDetails.description && bookDetails.description.length > 300 && (
              <TouchableOpacity onPress={() => setShowFullDescription(!showFullDescription)} style={styles.linkBtn}>
                <Text style={[styles.linkBtnText, { color: theme.secondary }]}>
                  {showFullDescription ? 'Ver menos' : 'Ver mais'}
                </Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Empréstimos pendentes */}
          {isBookLoaned && (
            <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <Text style={[styles.sectionTitle, { color: theme.text }]}>Empréstimo (Pendente)</Text>

              {pendingLoans.map((loan) => (
                <View key={loan._id} style={styles.loanRow}>
                  <Icon name="person" size={16} color={theme.textSecondary} />
                  <Text style={[styles.loanText, { color: theme.textSecondary }]}>
                    Solicitante: {loan.borrowerName}
                  </Text>
                  <Text style={[styles.loanText, { color: theme.textSecondary }]}>
                    Empréstimo: {new Date(loan.loanDate).toLocaleDateString()}
                  </Text>
                  <Text style={[styles.loanText, { color: theme.textSecondary }]}>
                    Devolução: {new Date(loan.returnDate).toLocaleDateString()}
                  </Text>

                  <View style={styles.badgeWarn}>
                    <Text style={styles.badgeWarnTxt}>{loan.status}</Text>
                  </View>

                  <TouchableOpacity
                    style={[
                      styles.btn,
                      { backgroundColor: '#FF9800', borderWidth: 1, borderColor: '#E58D00', marginTop: 8 },
                    ]}
                    onPress={() => {
                      setSelectedLoanId(loan._id);
                      setModalVisible(true);
                    }}
                  >
                    <Text style={styles.btnText}>Registrar devolução</Text>
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          )}

          {/* Status de leitura */}
          <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>Status de leitura</Text>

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
                        requestAnimationFrame(() => {
                          pageInputRef.current?.focus?.();
                        });
                      }

                      if (opt === 'não lido') {
                        dirtyRef.current.page = true;
                        setCurrentPage('');
                        Keyboard.dismiss();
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

            {normalizeStatus(isLearn) === 'lendo' && (
              <View style={{ marginTop: 6 }}>
                <TextInput
                  ref={pageInputRef}
                  style={[
                    styles.input,
                    { borderColor: theme.border, backgroundColor: theme.card, color: theme.text },
                  ]}
                  placeholder="Digite a página atual"
                  keyboardType={Platform.OS === 'ios' ? 'number-pad' : 'numeric'}
                  value={currentPage}
                  onFocus={() => {
                    editingPageRef.current = true;
                  }}
                  onBlur={() => {
                    editingPageRef.current = false;
                  }}
                  onChangeText={(txt) => {
                    const onlyDigits = String(txt || '').replace(/[^\d]/g, '');
                    dirtyRef.current.page = true;
                    setCurrentPage(onlyDigits);
                  }}
                  placeholderTextColor={theme.label}
                  returnKeyType="done"
                  blurOnSubmit={false}
                  selectionColor={theme.primary}
                />
              </View>
            )}

            <TouchableOpacity
              style={[
                styles.btn,
                { backgroundColor: theme.secondary, borderWidth: 1, borderColor: '#3B79E6', marginTop: 10 },
              ]}
              onPress={handleUpdateProgress}
            >
              <Text style={styles.btnText}>Atualizar progresso</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* ✅ AdMob Banner fixo no rodapé (acima do tab bar / safe area) */}
      {showBanner && (
        <View style={[styles.adFixed, { paddingBottom: insets.bottom || 0 }]}>
          <BannerAd
            unitId={adUnitId}
            size={BannerAdSize.BANNER}
            requestOptions={{ requestNonPersonalizedAdsOnly: true }}
            onAdLoaded={() => console.log('[AdMob] BooksView banner loaded')}
            onAdFailedToLoad={(e) => console.log('[AdMob] BooksView banner failed:', e)}
          />
        </View>
      )}

      {/* ✅ FAB (agora nunca fica atrás do banner/tab bar/botões do sistema) */}
      <TouchableOpacity
        style={[
          styles.fab,
          { backgroundColor: theme.primary, borderColor: '#E9CC16', bottom: fabBottom },
        ]}
        onPress={handleLoanOrReturn}
        activeOpacity={0.9}
      >
        <Icon
          name={isBookLoaned ? 'assignment-turned-in' : 'volunteer-activism'}
          size={22}
          color={onPrimary}
        />
        <Text style={[styles.fabText, { color: onPrimary }]}>
          {isBookLoaned ? 'Devolução' : 'Emprestar'}
        </Text>
      </TouchableOpacity>

      {/* Modal Devolução */}
      <Modal
        transparent
        animationType="fade"
        visible={isModalVisible}
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <Text style={[styles.modalTitle, { color: theme.text }]}>Confirmar devolução?</Text>

            <View style={styles.modalRow}>
              <TouchableOpacity
                style={[
                  styles.btn,
                  { backgroundColor: theme.secondary, borderWidth: 1, borderColor: '#3B79E6', flex: 1 },
                ]}
                onPress={handleReturn}
              >
                <Text style={styles.btnText}>Sim</Text>
              </TouchableOpacity>

              <View style={{ width: 10 }} />

              <TouchableOpacity
                style={[
                  styles.btn,
                  { backgroundColor: theme.card, borderWidth: 1, borderColor: theme.border, flex: 1 },
                ]}
                onPress={() => setModalVisible(false)}
              >
                <Text style={{ fontWeight: '800', color: theme.text }}>Cancelar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </ScreenShell>
  );
};

export default BooksView;

/* ============================ STYLES ============================ */
const styles = StyleSheet.create({
  root: { flex: 1 },

  // AppBar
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

  // Capa e textos
  bookImage: {
    width: '60%',
    height: 280,
    borderRadius: 10,
    alignSelf: 'center',
    marginBottom: 12,
    resizeMode: 'cover',
  },
  bookTitle: { fontSize: 20, fontWeight: '800', textAlign: 'center' },
  bookAuthor: { fontSize: 14, textAlign: 'center', marginTop: 4 },

  metaRow: { flexDirection: 'row', gap: 8, justifyContent: 'center', flexWrap: 'wrap', marginTop: 10 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  chipText: { fontWeight: '700', fontSize: 12 },

  // Detalhes
  kvRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 },
  kvKey: { fontSize: 12, fontWeight: '800' },
  kvVal: { fontSize: 12, fontWeight: '900', maxWidth: '60%' },

  // Arquivo PDF
  fileRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6 },
  fileIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Descrição
  sectionTitle: { fontSize: 14, fontWeight: '800', marginBottom: 8 },
  bookDescription: { fontSize: 14, lineHeight: 22, textAlign: 'justify' },
  linkBtn: { marginTop: 6, alignSelf: 'center' },
  linkBtnText: { fontWeight: '800' },

  // Empréstimo
  loanRow: { marginTop: 4 },
  loanText: { fontSize: 13, marginTop: 4 },
  badgeWarn: {
    alignSelf: 'flex-start',
    backgroundColor: '#FFF1D6',
    borderWidth: 1,
    borderColor: '#F6C87A',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    marginTop: 6,
  },
  badgeWarnTxt: { color: '#8A5A00', fontWeight: '800', fontSize: 11 },

  // Leitura
  radioGroup: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', marginTop: 4 },
  radioItem: { flexDirection: 'row', alignItems: 'center', marginRight: 16, marginBottom: 4 },
  radioLabel: { fontSize: 13 },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },

  // Botões
  btn: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 12,
    alignItems: 'center',
    elevation: ELEV,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 4 },
  },
  btnText: { color: '#fff', fontWeight: '800' },

  // FAB principal
  fab: {
    position: 'absolute',
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    paddingHorizontal: 16,
    height: 48,
    borderRadius: 999,
    elevation: ELEV,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
  fabText: { fontWeight: '800' },

  // ✅ AdMob fixo (fica acima do bottom safe area)
  adFixed: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 6,
    backgroundColor: 'transparent',
  },

  // Loading
  loadingContainer: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  loadingText: { marginTop: 10, fontSize: 16, textAlign: 'center', fontWeight: '500' },

  // Modal
  modalOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCard: { width: '84%', borderRadius: RADIUS, borderWidth: 1, padding: 16 },
  modalTitle: { fontSize: 16, fontWeight: '800', textAlign: 'center', marginBottom: 12 },
  modalRow: { flexDirection: 'row', marginTop: 6 },
});
