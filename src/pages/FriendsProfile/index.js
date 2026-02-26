// FriendsProfile.js
import React, { useContext, useEffect, useState, useCallback, useMemo } from 'react';
import {
  Text,
  StyleSheet,
  FlatList,
  View,
  Image,
  TouchableOpacity,
  ActivityIndicator,
  TextInput,
  Keyboard,
  TouchableWithoutFeedback,
  StatusBar,
  useWindowDimensions,
  Platform,
} from 'react-native';
import { useNavigation, useIsFocused } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import LottieView from 'lottie-react-native';

import { AuthContext } from '../../../context/AuthContext.js';
import ModalBook from '../../components/Modal/index.js';
import { API_BASE_URL } from '../../config/api.js';
import { ThemeContext } from '../../../context/ThemeContext.js';

import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBottomTabBarHeight } from '@react-navigation/bottom-tabs';

// ✅ AdMob
import mobileAds, { BannerAd, BannerAdSize, TestIds } from 'react-native-google-mobile-ads';

const ELEV = 2;

// Hook “seguro” (não quebra se a tela não estiver dentro de BottomTabs)
function useMaybeTabBarHeight() {
  try {
    return useBottomTabBarHeight();
  } catch {
    return 0;
  }
}

export default function FriendsProfile({ route }) {
  const navigation = useNavigation();
  const isFocused = useIsFocused();
  const { userMongoId, setTimeStamp } = useContext(AuthContext);
  const { theme, navTheme } = useContext(ThemeContext);
  const barStyle = navTheme.dark ? 'light-content' : 'dark-content';

  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const tabBarHeight = useMaybeTabBarHeight();

  const isSmall = width < 360;
  const isTablet = width >= 768;

  // ✅ AdMob
  const adUnitId = __DEV__ ? TestIds.BANNER : 'ca-app-pub-2953229202202425/6587143312';
  const BANNER_H = 50; // BannerAdSize.BANNER ~50dp

  // ✅ Ads init (evita crash em alguns devices/versões)
  const [adsReady, setAdsReady] = useState(false);
  useEffect(() => {
    let mounted = true;
    mobileAds()
      .initialize()
      .then(() => mounted && setAdsReady(true))
      .catch((e) => {
        console.log('[AdMob] initialize failed:', e);
        mounted && setAdsReady(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  // ✅ padding inferior “seguro”
  const baseBottom = tabBarHeight > 0 ? tabBarHeight : insets.bottom;
  const safeBottomPad = baseBottom + 16;
  const footerPad = BANNER_H + insets.bottom + 16; // ✅ espaço pro banner fixo

  // ✅ tamanhos responsivos
  const AVATAR_SIZE = isSmall ? 88 : isTablet ? 120 : 96;

  // cards (grid horizontal) responsivo
  const GRID_CARD_W = isTablet ? 160 : isSmall ? 124 : 140;
  const GRID_COVER_H = isTablet ? 190 : isSmall ? 148 : 160;

  const styles = useMemo(
    () =>
      createStyles(theme, {
        isSmall,
        isTablet,
        AVATAR_SIZE,
        GRID_CARD_W,
        GRID_COVER_H,
        footerPad,
        BANNER_H,
        insetsBottom: insets.bottom,
      }),
    [theme, isSmall, isTablet, AVATAR_SIZE, GRID_CARD_W, GRID_COVER_H, footerPad, BANNER_H, insets.bottom]
  );

  const [friendData, setFriendData] = useState(null);
  const [sections, setSections] = useState([]);
  const [isFollowing, setIsFollowing] = useState(false);
  const [isFollowedBack, setIsFollowedBack] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [modalVisible, setModalVisible] = useState(false);
  const [selectedBook, setSelectedBook] = useState(null);

  const [isGridView] = useState(true);

  // busca
  const [showSearch, setShowSearch] = useState(false);
  const [searchText, setSearchText] = useState('');

  // friendId apenas uma vez
  const { friendId } = route.params ?? {};

  // ---------- Helpers ----------
  const pick = (...vals) => vals.find((v) => typeof v === 'string' && v.trim().length > 0);

  const normalizeVisibility = (v) => {
    if (v == null) return 'public';
    const s = String(v).trim().toLowerCase();

    if (['public', 'publico', 'público', 'pblico'].includes(s)) return 'public';
    if (['private', 'privado', 'privada'].includes(s)) return 'private';
    if (['friends', 'amigos', 'friend', 'mutuos', 'mútuos'].includes(s)) return 'friends';

    return 'public';
  };

  const isBookPublic = (book) => {
    const v =
      book?.visibility ??
      book?.visibilidade ??
      book?.visibilidade_livro ??
      book?.visibilidadeLivro ??
      book?.publico ??
      book?.isPublic;

    if (typeof v === 'boolean') return v;

    const vis = normalizeVisibility(v);
    return vis === 'public';
  };

  const normalizeBook = (b = {}) => {
    const title = pick(b?.title, b?.titulo, b?.nome, b?.name) || '';
    const author = pick(b?.author, b?.autor, b?.writer) || '';
    const genre = pick(b?.genre, b?.genero, b?.categoria) || 'Outros';

    const prateleiraRaw = pick(b?.prateleira, b?.shelf, b?.shelfName, b?.shelf_name, b?.estante);
    const prateleira = (prateleiraRaw && String(prateleiraRaw).trim()) || 'Sem prateleira';

    return {
      ...b,
      title,
      author,
      genre,
      prateleira,
      visibilityNormalized: normalizeVisibility(
        b?.visibility ?? b?.visibilidade ?? b?.visibilidade_livro
      ),
    };
  };

  const normalizeFriend = (u = {}) => {
    const name = pick(u?.name, u?.nome_completo, u?.nome) || 'Amigo';
    const sobremim = pick(u?.sobremim, u?.sobre, u?.descricao) || 'Sem informações.';
    const photo = pick(
      u?.foto_perfil,
      u?.photoURL,
      u?.photoUrl,
      u?.photo_url,
      u?.avatar,
      u?.avatarUrl,
      u?.avatarURL,
      u?.imagem,
      u?.imageUrl
    );

    const visibility = normalizeVisibility(
      u?.visibility ?? u?.visibilidade_biblioteca ?? u?.visibilidadeBiblioteca ?? u?.libraryVisibility
    );

    return { ...u, name, sobremim, foto_perfil: photo, visibility };
  };

  const joinUrl = (base, path) => {
    if (!base) return path;
    const b = String(base).replace(/\/+$/, '');
    const p = String(path).replace(/^\/+/, '');
    return `${b}/${p}`;
  };

  const resolveCoverUri = (book) => {
    const raw =
      pick(
        book?.coverUrl,
        book?.coverURL,
        book?.imageBook,
        book?.image_url,
        book?.cover,
        book?.thumbnail,
        book?.photo,
        book?.photoURL,
        book?.coverImageUrl
      ) || '';
    if (!raw) return null;

    const trimmed = raw.trim();
    if (/^(https?:|data:|blob:)/i.test(trimmed)) return trimmed;

    return joinUrl(API_BASE_URL, trimmed);
  };

  const parseJsonSafe = async (response) => {
    const raw = await response.text();

    console.log('[FriendsProfile] status:', response.status);
    console.log('[FriendsProfile] rawLength:', raw?.length ?? 0);

    try {
      return { ok: response.ok, status: response.status, data: JSON.parse(raw), raw };
    } catch (e) {
      console.log('[FriendsProfile] JSON parse error:', e);
      console.log('[FriendsProfile] RAW:', raw);
      return { ok: false, status: response.status, data: null, raw };
    }
  };

  const normalizeFriendsPayload = (data) => {
    const root = data?.data ?? data ?? {};
    const user = root?.user ?? root?.usuario ?? root?.profile ?? null;

    const booksCandidate =
      root?.books ?? root?.livros ?? root?.data?.books ?? root?.data?.livros ?? root;

    const booksArray = Array.isArray(booksCandidate)
      ? booksCandidate
      : Array.isArray(booksCandidate?.books)
        ? booksCandidate.books
        : Array.isArray(booksCandidate?.data)
          ? booksCandidate.data
          : [];

    return { user, books: booksArray };
  };
  // ---------------------------------------

  const categorizeBooksByShelf = useCallback((data = []) => {
    const categories = {};
    const normalized = (Array.isArray(data) ? data : [])
      .map(normalizeBook)
      .filter(isBookPublic);

    normalized.forEach((book) => {
      const shelf = book.prateleira || 'Sem prateleira';
      if (!categories[shelf]) categories[shelf] = { title: shelf, books: [] };
      categories[shelf].books.push(book);
    });

    // ✅ Fallback seguro (evita problemas em alguns devices)
    const hasIntl = typeof Intl !== 'undefined';
    return Object.values(categories).sort((a, b) => {
      const A = String(a.title || '');
      const B = String(b.title || '');
      return hasIntl ? A.localeCompare(B, 'pt-BR') : A.localeCompare(B);
    });
  }, []);

  const fetchFollowStatus = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/connections/${userMongoId}/follow-status/${friendId}`);
      const { data } = await parseJsonSafe(res);
      if (data) {
        setIsFollowing(!!data.isFollowing);
        setIsFollowedBack(!!data.isFollowedBack);
      }
    } catch (err) {
      console.error('Erro ao buscar follow status:', err);
    }
  }, [userMongoId, friendId]);

  const fetchFriendData = useCallback(async () => {
    if (!friendId) return;

    try {
      setLoading(true);
      setError(null);

      const response = await fetch(`${API_BASE_URL}/users/id/${friendId}/friends`);
      const parsed = await parseJsonSafe(response);

      if (!parsed.ok || !parsed.data) {
        setError('Erro ao carregar informações.');
        setLoading(false);
        return;
      }

      const { user, books } = normalizeFriendsPayload(parsed.data);

      const normalizedUser = user ? normalizeFriend(user) : null;
      const normalizedBooks = (books || []).map(normalizeBook);

      console.log('[FriendsProfile] friend:', normalizedUser?.name);
      console.log('[FriendsProfile] booksReceived:', books?.length ?? 0);
      console.log('[FriendsProfile] booksNormalized:', normalizedBooks.length);

      setFriendData(normalizedUser);
      setSections(categorizeBooksByShelf(normalizedBooks));

      fetchFollowStatus();

      setTimeStamp(new Date());
      setLoading(false);
    } catch (err) {
      console.error('Erro ao buscar dados:', err);
      setError('Erro ao carregar informações.');
      setLoading(false);
    }
  }, [friendId, categorizeBooksByShelf, fetchFollowStatus, setTimeStamp]);

  const handleAdicionarAmizade = useCallback(async (followerId, followingId) => {
    try {
      const response = await fetch(`${API_BASE_URL}/connections`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ follower: followerId, following: followingId }),
      });
      if (response.ok) setIsFollowing(true);
      else alert('Erro ao seguir usuário');
    } catch (error) {
      console.error('Erro ao seguir usuário:', error);
    }
  }, []);

  const handleDeixarDeSeguir = useCallback(async (followerId, followingId) => {
    try {
      const response = await fetch(`${API_BASE_URL}/connections/${followerId}/${followingId}`, {
        method: 'DELETE',
      });
      if (response.ok) setIsFollowing(false);
      else alert('Erro ao deixar de seguir');
    } catch (error) {
      console.error('Erro ao deixar de seguir:', error);
    }
  }, []);

  const toggleFollow = useCallback(async () => {
    setTimeStamp(new Date());
    if (isFollowing) await handleDeixarDeSeguir(userMongoId, friendId);
    else await handleAdicionarAmizade(userMongoId, friendId);
    await fetchFollowStatus();
  }, [
    isFollowing,
    userMongoId,
    friendId,
    handleAdicionarAmizade,
    handleDeixarDeSeguir,
    fetchFollowStatus,
    setTimeStamp,
  ]);

  useEffect(() => {
    if (!friendId) return;

    setFriendData(null);
    setSections([]);
    setSearchText('');
    setLoading(true);

    fetchFriendData();
  }, [friendId, fetchFriendData]);

  useEffect(() => {
    if (isFocused && friendId) fetchFriendData();
  }, [isFocused, friendId, fetchFriendData]);

  // ===== Busca local (título/autor) =====
  const filteredSections = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) return sections;

    return sections
      .map((section) => {
        const books = section.books.filter((b) => {
          const t = (b.title || '').toLowerCase();
          const a = (b.author || '').toLowerCase();
          return t.includes(q) || a.includes(q);
        });
        return { ...section, books };
      })
      .filter((s) => s.books.length > 0);
  }, [sections, searchText]);

  // === UI ===
  const handleBookPress = (item) => {
    navigation.navigate('BookDetailsFriends', {
      book: { ...item, friendId },
      friendId,
    });
  };

  const renderBookItem = ({ item }) => {
    const uri = resolveCoverUri(item);
    const imageSource = uri ? { uri } : require('../../../assets/noImageAvailable.jpg');

    const title = item?.title || 'Sem título';
    const author = item?.author || '';

    return isGridView ? (
      <TouchableOpacity style={styles.card} onPress={() => handleBookPress(item)} activeOpacity={0.9}>
        <Image source={imageSource} style={styles.coverImage} resizeMode="cover" />
        <Text style={styles.bookTitleGrid} numberOfLines={2}>
          {title}
        </Text>
        <Text style={styles.bookAuthorGrid} numberOfLines={1}>
          {author}
        </Text>
      </TouchableOpacity>
    ) : (
      <TouchableOpacity style={styles.bookListItem} onPress={() => handleBookPress(item)} activeOpacity={0.9}>
        <Image source={imageSource} style={styles.bookCover} resizeMode="cover" />
        <View style={styles.bookDetails}>
          <Text style={styles.bookTitleList} numberOfLines={1}>
            {title}
          </Text>
          <Text style={styles.bookAuthorList} numberOfLines={1}>
            {author}
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  const renderSection = ({ item }) => (
    <View style={styles.sectionContainer}>
      <Text style={styles.sectionTitle} numberOfLines={1}>
        {item.title}
      </Text>

      <FlatList
        data={item.books}
        renderItem={renderBookItem}
        keyExtractor={(book, idx) =>
          String(book?._id ?? book?.id ?? `${book?.title ?? 'book'}-${book?.author ?? 'na'}-${idx}`)
        }
        horizontal={isGridView}
        showsHorizontalScrollIndicator={false}
        nestedScrollEnabled
        // ✅ estabilidade/perf em Android antigo
        removeClippedSubviews={false}
        windowSize={5}
        initialNumToRender={6}
        maxToRenderPerBatch={6}
        updateCellsBatchingPeriod={50}
        contentContainerStyle={isGridView ? styles.gridRowContent : null}
      />
    </View>
  );

  const closeModal = () => {
    setModalVisible(false);
    setSelectedBook(null);
  };

  // ===== Estados de carregamento/erro =====
  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <LottieView
          source={require('../../../assets/animation3.json')}
          autoPlay
          loop
          style={{ width: 200, height: 200 }}
        />
        <Text style={styles.loadingText}>Carregando estatísticas, aguarde...</Text>
      </View>
    );
  }

  if (error) {
    return (
      <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
        <Text style={{ color: theme.error, textAlign: 'center' }}>{error}</Text>
      </SafeAreaView>
    );
  }

  if (!friendData) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={theme.primary} />
        <Text style={{ color: theme.textSecondary }}>Carregando dados do usuário...</Text>
      </View>
    );
  }

  const friendVisibility = friendData?.visibility ?? 'public';
  const canSeeBooks =
    friendVisibility === 'public' || (friendVisibility === 'friends' && isFollowing && isFollowedBack);

  return (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
      <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
        <StatusBar barStyle={barStyle} backgroundColor={theme.primary} />

        {/* ✅ FIXO: apenas o topo com o TÍTULO */}
        <View style={styles.topBar}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Icon name="arrow-back" size={26} color={theme.newText} />
          </TouchableOpacity>

          <Text style={styles.heroTitle} numberOfLines={1}>
            Perfil do Amigo
          </Text>

          <TouchableOpacity
            onPress={() => setShowSearch((s) => !s)}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Icon name={showSearch ? 'close' : 'search'} size={24} color={theme.newText} />
          </TouchableOpacity>
        </View>

        {/* ✅ SCROLL: do subtitle para baixo */}
        <FlatList
          style={{ flex: 1 }}
          nestedScrollEnabled
          removeClippedSubviews={false}
          data={canSeeBooks ? filteredSections : []}
          renderItem={canSeeBooks ? renderSection : null}
          keyExtractor={(section, idx) => String(section?.title ?? idx)}
          contentContainerStyle={[styles.list, { flexGrow: 1 }]}
          keyboardShouldPersistTaps="handled"
          scrollIndicatorInsets={{ right: 1 }}
          ListHeaderComponent={
            <>
              {/* Subtitle + busca (rola) */}
              {/* <View style={styles.heroBody}> */}
                {/* <Text style={styles.heroSubtitle} numberOfLines={2}>
                  Veja os livros públicos deste usuário
                </Text> */}

                {showSearch && (
                  <View style={styles.searchWrap}>
                    <Icon name="search" size={18} color={theme.textSecondary} />
                    <TextInput
                      style={styles.searchInput}
                      placeholder="Buscar por título ou autor..."
                      placeholderTextColor={theme.label}
                      value={searchText}
                      onChangeText={setSearchText}
                      returnKeyType="search"
                    />
                    {!!searchText && (
                      <TouchableOpacity
                        onPress={() => setSearchText('')}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      >
                        <Icon name="close" size={18} color={theme.textSecondary} />
                      </TouchableOpacity>
                    )}
                  </View>
                )}
              {/* </View> */}

              {/* Perfil (rola) */}
              <View style={styles.profileContainer}>
                <Image
                  source={
                    friendData?.foto_perfil
                      ? { uri: friendData.foto_perfil }
                      : require('../../../assets/perfilLendo.png')
                  }
                  style={styles.profileImageLarge}
                />
                <Text style={styles.userName} numberOfLines={1}>
                  {friendData?.name || 'Amigo'}
                </Text>
                <Text style={styles.userBio} numberOfLines={3}>
                  {friendData?.sobremim || 'Sem informações.'}
                </Text>

                <TouchableOpacity
                  style={[styles.followButton, isFollowing && styles.unfollowButton]}
                  onPress={toggleFollow}
                  activeOpacity={0.9}
                >
                  <Text style={styles.followButtonText}>
                    {isFollowing
                      ? 'Seguindo'
                      : !isFollowing && !isFollowedBack
                        ? 'Seguir'
                        : 'Seguir de volta'}
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Mensagens (rola) */}
              {!canSeeBooks && (
                <View style={styles.privateProfileMessage}>
                  <Text style={styles.privateProfileText}>
                    {friendVisibility === 'private'
                      ? 'Este perfil é privado. Não é possível visualizar os livros.'
                      : 'Este perfil é visível apenas para amigos mútuos.'}
                  </Text>
                </View>
              )}
            </>
          }
          ListEmptyComponent={
            canSeeBooks ? (
              <View style={{ padding: 16 }}>
                <Text style={{ color: theme.textSecondary, textAlign: 'center' }}>
                  Nenhum livro público encontrado.
                </Text>
              </View>
            ) : null
          }
        />

        {/* ✅ AdMob FIXO no rodapé (não trava scroll) */}
        {adsReady && (
          <View style={styles.adFooter} pointerEvents="box-none">
            <View pointerEvents="auto">
              <BannerAd
                unitId={adUnitId}
                size={BannerAdSize.BANNER}
                requestOptions={{ requestNonPersonalizedAdsOnly: true }}
                onAdLoaded={() => console.log('[AdMob] FriendsProfile banner loaded')}
                onAdFailedToLoad={(e) => console.log('[AdMob] FriendsProfile banner failed:', e)}
              />
            </View>
          </View>
        )}

        {/* Modal de livro */}
        <ModalBook visible={modalVisible} onClose={closeModal} book={selectedBook} />
      </SafeAreaView>
    </TouchableWithoutFeedback>
  );
}

/* =================== STYLES =================== */
const createStyles = (theme, opts) => {
  const {
    isSmall,
    isTablet,
    AVATAR_SIZE,
    GRID_CARD_W,
    GRID_COVER_H,
    footerPad,
    BANNER_H,
    insetsBottom,
  } = opts;

  const titleSize = isSmall ? 17 : isTablet ? 20 : 18;
  const nameSize = isSmall ? 18 : isTablet ? 22 : 20;

  return StyleSheet.create({
    root: { flex: 1, backgroundColor: theme.bg },

    loadingContainer: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 12,
      backgroundColor: theme.bg,
      paddingHorizontal: 16,
    },
    loadingText: { marginTop: 8, color: theme.textSecondary, textAlign: 'center' },

    // ✅ TOP BAR FIXA (só o título)
    topBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingTop: Platform.OS === 'android' ? 8 : 6,
      paddingBottom: 12,
      backgroundColor: theme.primary,
      borderBottomWidth: 1,
      borderBottomColor: '#F6E68B',
    },

    heroTitle: {
      fontSize: titleSize,
      fontWeight: '800',
      color: theme.newText,
      flex: 1,
      textAlign: 'center',
    },

    // ✅ Parte rolável do "hero" (subtitle + busca)
    heroBody: {
      paddingHorizontal: 16,
      paddingTop: 10,
      paddingBottom: 10,
      backgroundColor: theme.primary,
      borderBottomWidth: 1,
      borderBottomColor: '#F6E68B',
    },

    heroSubtitle: { marginTop: 0, fontSize: 12, color: theme.newText, textAlign: 'center' },

    searchWrap: {
      marginTop: 10,
      paddingHorizontal: 12,
      paddingVertical: isSmall ? 9 : 10,
      backgroundColor: theme.card,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: theme.border,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      elevation: ELEV,
      shadowColor: '#000',
      shadowOpacity: 0.05,
      shadowRadius: 4,
      shadowOffset: { width: 0, height: 2 },
    },
    searchInput: { flex: 1, color: theme.text, paddingVertical: 0, fontSize: isSmall ? 13 : 14 },

    // Lista principal (✅ espaço pro banner fixo)
    list: {
      paddingHorizontal: 12,
      paddingBottom: footerPad,
    },

    // AdMob fixo (rodapé)
    adFooter: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      alignItems: 'center',
      justifyContent: 'flex-end',
      paddingBottom: insetsBottom,
      backgroundColor: theme.bg,
      borderTopWidth: 1,
      borderTopColor: theme.border,
      // altura mínima do container (banner + inset) — não fica "faixa gigante"
      height: BANNER_H + insetsBottom,
    },

    // Perfil
    profileContainer: {
      alignItems: 'center',
      paddingVertical: 16,
      paddingHorizontal: 12,
      backgroundColor: theme.bg,
    },
    profileImageLarge: {
      width: AVATAR_SIZE,
      height: AVATAR_SIZE,
      borderRadius: AVATAR_SIZE / 2,
      borderWidth: 2,
      borderColor: theme.border,
      backgroundColor: '#F1F5F9',
    },
    userName: { fontSize: nameSize, fontWeight: '800', marginTop: 8, color: theme.text },
    userBio: { color: theme.textSecondary, marginTop: 4, textAlign: 'center', paddingHorizontal: 16 },

    followButton: {
      marginTop: 12,
      paddingVertical: isSmall ? 8 : 9,
      paddingHorizontal: 18,
      backgroundColor: theme.secondary,
      borderRadius: 999,
    },
    unfollowButton: { backgroundColor: theme.error },
    followButtonText: { color: '#fff', fontWeight: '800' },

    sectionContainer: { marginBottom: 16 },
    sectionTitle: {
      fontSize: isSmall ? 15 : 16,
      fontWeight: '800',
      marginBottom: 8,
      color: theme.text,
    },

    // GRID (horizontal)
    gridRowContent: {
      paddingRight: 12,
    },
    card: {
      width: GRID_CARD_W,
      marginRight: 10,
      borderRadius: 12,
      backgroundColor: theme.card,
      padding: 8,
      borderWidth: 1,
      borderColor: theme.border,
      elevation: ELEV,
      shadowColor: '#000',
      shadowOpacity: 0.05,
      shadowRadius: 6,
      shadowOffset: { width: 0, height: 2 },
    },
    coverImage: {
      width: '100%',
      height: GRID_COVER_H,
      borderRadius: 8,
      marginBottom: 6,
      backgroundColor: '#F1F5F9',
    },

    bookTitleGrid: { fontSize: isSmall ? 13 : 14, fontWeight: '800', color: theme.text },
    bookAuthorGrid: { fontSize: isSmall ? 11 : 12, color: theme.textSecondary },

    // LIST (vertical)
    bookListItem: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.card,
      borderRadius: 12,
      padding: 10,
      marginBottom: 8,
      borderWidth: 1,
      borderColor: theme.border,
      elevation: 1,
    },
    bookCover: {
      width: isSmall ? 52 : 60,
      aspectRatio: 2 / 3,
      borderRadius: 6,
      marginRight: 10,
      backgroundColor: '#F1F5F9',
    },
    bookDetails: { flex: 1, minWidth: 0 },
    bookTitleList: { fontSize: isSmall ? 14 : 15, fontWeight: '800', color: theme.text },
    bookAuthorList: { fontSize: 12, color: theme.textSecondary, marginTop: 2 },

    privateProfileMessage: { padding: 16, alignItems: 'center' },
    privateProfileText: { textAlign: 'center', color: theme.textSecondary },
  });
};