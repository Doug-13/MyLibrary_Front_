// SearchFriends.js
import React, { useEffect, useState, useContext, useMemo, useCallback, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  FlatList,
  TouchableOpacity,
  Image,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  Keyboard,
  TouchableWithoutFeedback,
  Platform,
  useWindowDimensions,
  Alert,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { AuthContext } from '../../../context/AuthContext.js';
import { API_BASE_URL } from '../../config/api.js';
import { ThemeContext } from '../../../context/ThemeContext.js';
import {
  APP_NAME,
  APP_VERSION,
  APP_LINK,
  APP_LOGO,
  SHARE_CONFIG,
} from '../../config/appConfig.js';

// ✅ Substituído Share nativo por RNShare (mesmo padrão do ChallengesHome)
import RNShare from 'react-native-share';
import { captureRef } from 'react-native-view-shot';

// componente externo de seguir
import FollowButton from '../../components/FolowButton.js';
import { fetchSimilarReaders } from '../../components/SimilarReaders.js';

// ✅ AdMob
import { BannerAdSize } from 'react-native-google-mobile-ads';
import AdBanner from '../../ads/AdBanner';
import { t as tr } from '../../i18n';

import NativeAdCard from '../../ads/NativeAdCard';
// Constantes visuais
const RADIUS = 12;
const ELEV = 2;

// ✅ a cada quantos amigos entra um banner
const AD_EVERY = 6;

const SearchFriends = ({ navigation }) => {
  const { userMongoId, setTimeStamp, authToken } = useContext(AuthContext);
  const { theme } = useContext(ThemeContext);


  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();

  const isSmall = width < 360;
  const isTablet = width >= 768;

  const avatarSize = isSmall ? 48 : isTablet ? 64 : 56;
  const horizontal = isSmall ? 12 : 16;
  const titleSize = isSmall ? 16 : 18;
  const rowPadding = isSmall ? 10 : 12;
  const maxContentWidth = isTablet ? 720 : '100%';

  const styles = useMemo(
    () => mkStyles(theme, { avatarSize, horizontal, titleSize, rowPadding, maxContentWidth }),
    [theme, avatarSize, horizontal, titleSize, rowPadding, maxContentWidth]
  );

  const onPrimary = '#111827';

  // estados
  const [baseUsuarios, setBaseUsuarios] = useState([]);
  const [searchResults, setSearchResults] = useState(null);
  const [textoBusca, setTextoBusca] = useState('');
  const [loadingBase, setLoadingBase] = useState(true);
  const [searching, setSearching] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  // ✅ Ref para captura do card de convite (mesmo padrão do ChallengesHome)
  const inviteCardRef = useRef(null);

  // controller para cancelar requisições de busca
  const searchControllerRef = useRef(null);

  const handleBack = useCallback(() => {
    if (navigation?.canGoBack?.()) navigation.goBack();
    else navigation.navigate('MainScreen');
  }, [navigation]);


  // ===== fetch da lista base (SUGESTÕES) =====
  // ✅ Leitores com gosto parecido (livros, autores e gêneros em comum);
  // conta nova recebe leitores ativos em vez de lista vazia
  const [coldStart, setColdStart] = useState(false);
  const fetchBaseList = useCallback(async () => {
    const out = await fetchSimilarReaders(userMongoId, 30);
    setColdStart(!!out?.coldStart);
    return (out?.items || []).filter((u) => u._id !== userMongoId);
  }, [userMongoId]);


  // ===== busca server-side com cancelamento =====
  const fetchSearchList = useCallback(
    async (q) => {
      if (searchControllerRef.current) {
        try {
          searchControllerRef.current.abort();
        } catch { }
        searchControllerRef.current = null;
      }

      if (!q) return [];

      const controller = new AbortController();
      searchControllerRef.current = controller;

      const url = `${API_BASE_URL}/users/search?q=${encodeURIComponent(q)}&limit=50`;

      try {
        setSearching(true);

        const opts = { signal: controller.signal };

        const res = await fetch(url, opts);

        if (!res.ok) {
          console.warn('fetchSearchList HTTP', res.status, url);
          return [];
        }

        const data = await res.json();
        const arr = Array.isArray(data) ? data : [];
        return arr.filter((u) => u._id !== userMongoId);
      } catch (e) {
        if (e?.name === 'AbortError') return [];
        console.warn('fetchSearchList erro', e, url);
        return [];
      } finally {
        setSearching(false);
        if (searchControllerRef.current === controller) searchControllerRef.current = null;
      }
    },
    [userMongoId]
  );

  // ===== patch follow status (se necessário) =====
  const maybePatchFollowStatus = useCallback(
    async (arr) => {
      if (!Array.isArray(arr) || arr.length === 0) return [];

      if (arr.every((u) => 'isFollowing' in u || 'isFollowedByMe' in u || 'isFollowedBack' in u)) {
        return arr;
      }

      const patched = await Promise.all(
        arr.map(async (u) => {
          try {
            const r = await fetch(`${API_BASE_URL}/connections/${userMongoId}/follow-status/${u._id}`);
            if (!r.ok) return u;
            const s = await r.json();
            return { ...u, ...s };
          } catch {
            return u;
          }
        })
      );
      return patched;
    },
    [userMongoId]
  );

  // ===== carregar base =====
  const carregarBase = useCallback(async () => {
    try {
      setLoadingBase(true);
      setError(null);
      const base = await fetchBaseList();
      const withStatus = await maybePatchFollowStatus(base);
      setBaseUsuarios(withStatus);
    } catch (e) {
      console.error('carregarBase erro', e);
      setBaseUsuarios([]);
      setError(tr('Não foi possível carregar a lista inicial.'));
    } finally {
      setLoadingBase(false);
      setRefreshing(false);
      // (antes chamava setTimeStamp aqui, o que recarregava a Home inteira,
      //  inclusive as indicações do Google, toda vez que esta tela abria)
    }
  }, [fetchBaseList, maybePatchFollowStatus]);

  useEffect(() => {
    carregarBase();
    return () => {
      if (searchControllerRef.current) {
        try {
          searchControllerRef.current.abort();
        } catch { }
      }
    };
  }, [carregarBase]);

  // ===== debounce =====
  const [debouncedText, setDebouncedText] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setDebouncedText(textoBusca.trim()), 220);
    return () => clearTimeout(t);
  }, [textoBusca]);

  // ===== executar busca =====
  useEffect(() => {
    let mounted = true;

    const doSearch = async () => {
      if (!debouncedText) {
        if (mounted) setSearchResults(null);
        return;
      }

      if (mounted) {
        setSearching(true);
        setError(null);
      }

      const results = await fetchSearchList(debouncedText);

      let finalResults = results;
      if ((!results || results.length === 0) && baseUsuarios?.length) {
        finalResults = baseUsuarios.filter((u) =>
          (u.nome_completo || '').toLowerCase().includes(debouncedText.toLowerCase())
        );
      }

      const withStatus = await maybePatchFollowStatus(finalResults);

      if (mounted) {
        setSearchResults(withStatus);
        setSearching(false);
      }
    };

    doSearch();

    return () => {
      mounted = false;
    };
  }, [debouncedText, fetchSearchList, baseUsuarios, maybePatchFollowStatus]);

  const usuariosExibir = useMemo(() => {
    return searchResults !== null ? searchResults : baseUsuarios;
  }, [searchResults, baseUsuarios]);

  // ✅ monta a lista "intercalada" com Ads
  const dataWithAds = useMemo(() => {
    const base = Array.isArray(usuariosExibir) ? usuariosExibir : [];

    const out = [];
    let adCount = 0;

    base.forEach((u, idx) => {
      out.push({ type: 'friend', key: String(u._id), user: u });

      const isMultiple = (idx + 1) % AD_EVERY === 0;
      const notLast = idx !== base.length - 1;

      if (isMultiple && notLast) {
        adCount += 1;
        out.push({ type: 'ad', key: `ad-${adCount}` });
      }
    });

    return out;
  }, [usuariosExibir]);

  // ===== atualiza follow local =====
  const handleFollowChangeLocal = useCallback((userId, isNowFollowing) => {
    // atualiza as abas de Amigos/Seguindo
    try {
      setTimeStamp(String(Date.now()));
    } catch { }
    setBaseUsuarios((prev) =>
      prev.map((u) => (u._id === userId ? { ...u, isFollowing: isNowFollowing } : u))
    );
    setSearchResults((prev) =>
      Array.isArray(prev)
        ? prev.map((u) => (u._id === userId ? { ...u, isFollowing: isNowFollowing } : u))
        : prev
    );
  }, [setTimeStamp]);

  // ✅ helper: normaliza URI para Android (mesmo padrão do ChallengesHome)
  const normalizeFileUrl = (uri) =>
    !uri ? '' : uri.startsWith('file://') ? uri : `file://${uri}`;

  // ✅ handler de convite — captureRef direto na View (sem componente ViewShot)
  const handleInvite = useCallback(async () => {
    try {
      let shareOptions;

      if (inviteCardRef.current) {
        try {
          // captureRef captura qualquer View pelo ref, sem precisar do componente ViewShot
          const rawUri = await captureRef(inviteCardRef, {
            format: 'png',
            quality: 1,
            result: 'tmpfile',
          });
          console.log('[Share] card capturado:', rawUri);
          shareOptions = {
            title: SHARE_CONFIG.INVITE_TITLE,
            subject: SHARE_CONFIG.INVITE_TITLE,
            message: `${SHARE_CONFIG.INVITE_TEXT}\n\n${SHARE_CONFIG.INVITE_SUBTEXT}\n\n${tr('Baixe o app aqui:')}\n${APP_LINK}`,
            url: normalizeFileUrl(rawUri),
            type: 'image/png',
            filename: `${APP_NAME.toLowerCase().replace(/\s/g, '-')}-convite`,
            failOnCancel: false,
            ...(Platform.OS === 'android' ? { useInternalStorage: true } : {}),
          };
        } catch (captureErr) {
          console.warn('[Share] captureRef falhou, usando fallback texto:', captureErr);
          shareOptions = null;
        }
      }

      // Fallback: só texto, se captura falhou ou ref não está pronto
      if (!shareOptions) {
        shareOptions = {
          title: SHARE_CONFIG.INVITE_TITLE,
          subject: SHARE_CONFIG.INVITE_TITLE,
          message: `${SHARE_CONFIG.INVITE_TEXT}\n\n${SHARE_CONFIG.INVITE_SUBTEXT}\n\n${tr('Baixe o app aqui:')}\n${APP_LINK}`,
          failOnCancel: false,
        };
      }

      await RNShare.open(shareOptions);
    } catch (e) {
      if (String(e?.message || '').toLowerCase().includes('cancel')) return;
      console.warn('[Share] erro:', e);
      Alert.alert(tr('Erro'), tr('Não foi possível compartilhar o convite.'));
    }
  }, []);

  // ✅ Row amigo
  const FriendRow = React.memo(({ item }) => {
    const u = item.user;
    const isFollowing = !!u.isFollowing;

    return (
      <TouchableOpacity
        style={styles.userItem}
        activeOpacity={0.9}
        onPress={() => navigation.navigate('FriendsProfile', { friendId: u._id })}
      >
        <View style={styles.avatarWrap}>
          <Image source={u.foto_perfil ? { uri: u.foto_perfil } : require('../../../assets/perfilLendo.png')} style={styles.avatar} />
        </View>

        <View style={styles.userInfo}>
          <View style={styles.nameRow}>
            <Text style={styles.userName} numberOfLines={1}>
              {u.nome_completo}
            </Text>
            <Icon name="chevron-right" size={20} color={theme.label} />
          </View>
          {!!u.reason && (
            <Text style={styles.reason} numberOfLines={1}>
              {u.reason}
            </Text>
          )}

          {/* Capas + botão Seguir na mesma linha (reduz a altura do card) */}
          <View style={styles.actionsRow}>
            <View style={styles.coversRow}>
              {Array.isArray(u.covers) &&
                u.covers.map((c, i) => (
                  <Image key={`${u._id}-c${i}`} source={{ uri: c }} style={styles.cover} />
                ))}
            </View>

            <FollowButton
              targetUserId={u._id}
              value={isFollowing}
              onChange={(isNowFollowing) => handleFollowChangeLocal(u._id, isNowFollowing)}
              onAfterChange={async () => {
                try {
                  await maybePatchFollowStatus([u]);
                } catch { }
              }}
              size="sm"
              style={styles.followBtn}
            />
          </View>
        </View>
      </TouchableOpacity>
    );
  });

  // ✅ Row anúncio
  const AdRow = React.memo(({ item }) => {
    return (
      <NativeAdCard style={{ marginBottom: 12 }} />
    );
  });

  // ✅ Banner de convite (fixo na parte inferior da tela)
  const InviteBanner = (
    <TouchableOpacity
      style={styles.inviteBanner}
      activeOpacity={0.85}
      onPress={handleInvite}
    >
      <View style={styles.inviteIconWrap}>
        <Icon name="person-add" size={22} color={theme.primary} />
      </View>
      <View style={styles.inviteTextWrap}>
        <Text style={styles.inviteTitle}>{tr('Não achou seu amigo?')}</Text>
        <Text style={styles.inviteSubtitle}>{tr('Convide compartilhando um link 🔗')}</Text>
      </View>
      <Icon name="share" size={20} color={theme.primary} />
    </TouchableOpacity>
  );

  const renderMixedItem = useCallback(
    ({ item }) => {
      if (item.type === 'ad') return <AdRow item={item} />;
      return <FriendRow item={item} />;
    },
    [AdRow, FriendRow]
  );

  // ===== Header =====
  const Header = (
    <View style={styles.hero}>
      <View style={styles.heroRow}>
        <TouchableOpacity onPress={handleBack} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Icon name="arrow-back" size={26} color={onPrimary} />
        </TouchableOpacity>

        <Text style={styles.heroTitle} numberOfLines={1}>
          {tr('Procurar Amigos')}
        </Text>

        <View style={{ width: 26 }} />
      </View>

      <View style={styles.searchWrap}>
        <Icon name="search" size={18} color={theme.textSecondary} />

        <TextInput
          style={styles.searchInput}
          placeholder={tr('Pesquise pelo nome...')}
          placeholderTextColor={theme.label}
          value={textoBusca}
          onChangeText={setTextoBusca}
          returnKeyType="search"
          autoCorrect={false}
        />

        {searching ? <ActivityIndicator size="small" color={theme.primary} style={{ marginRight: 8 }} /> : null}

        {!!textoBusca && (
          <TouchableOpacity
            onPress={() => {
              setTextoBusca('');
              setSearchResults(null);
            }}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Icon name="close" size={18} color={theme.textSecondary} />
          </TouchableOpacity>
        )}
      </View>

      {!!error && <Text style={styles.errorTxt}>{error}</Text>}
      {!textoBusca && (
        <Text style={{ color: onPrimary, marginTop: 8, fontWeight: '700' }}>
          {coldStart ? '✨ Leitores ativos no MyLibrary' : '📚 Leitores com o seu gosto de leitura'}
        </Text>
      )}
    </View>
  );

  return (
    <>
      {/*
        ✅ Card de captura FORA do TouchableWithoutFeedback e fora do SafeAreaView.
        - opacity: 1 é obrigatório — opacity < 1 impede renderização nativa no Android
        - left: -9999 garante que fica invisível ao usuário
        - pointerEvents="none" para não interceptar toques
        - collapsable={false} obrigatório para captureRef funcionar no Android
      */}
      <View pointerEvents="none" style={styles.shareCaptureRoot}>
        <View ref={inviteCardRef} collapsable={false} style={styles.shareInviteCard}>
          <View style={styles.shareInviteHeader}>
            <Image source={APP_LOGO} style={styles.shareInviteLogo} resizeMode="contain" />
            <View style={styles.shareInviteHeaderText}>
              <Text style={styles.shareInviteAppName}>{APP_NAME}</Text>
              <Text style={styles.shareInviteAppTag}>{SHARE_CONFIG.INVITE_CARD_TAG}</Text>
            </View>
          </View>
          <View style={styles.shareInviteBadge}>
            <Text style={styles.shareInviteBadgeText}>{tr('Convite especial')}</Text>
          </View>
          <Text style={styles.shareInviteTitle}>{SHARE_CONFIG.INVITE_CARD_TITLE}</Text>
          <Text style={styles.shareInviteDescription}>{SHARE_CONFIG.INVITE_CARD_DESCRIPTION}</Text>
          <View style={styles.shareInviteLinkBox}>
            <Text style={styles.shareInviteLinkLabel}>{tr('Baixe o app')}</Text>
            <Text style={styles.shareInviteLink}>{APP_LINK}</Text>
          </View>
          <View style={styles.shareInviteFooter}>
            <Text style={styles.shareInviteFooterText}>{SHARE_CONFIG.INVITE_CARD_FOOTER} • v{APP_VERSION}</Text>
          </View>
        </View>
      </View>

      <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
        <SafeAreaView style={styles.root} edges={['top', 'bottom']}>

          {Header}

        {loadingBase && baseUsuarios.length === 0 ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="large" color={theme.primary} />
            <Text style={{ color: theme.textSecondary, marginTop: 8 }}>{tr('Carregando sugestões…')}</Text>
          </View>
        ) : (
          <FlatList
            data={dataWithAds}
            keyExtractor={(item) => item.key}
            renderItem={renderMixedItem}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={[
              styles.listContent,
              { paddingBottom: insets.bottom + 100 },
            ]}
            ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
            ListEmptyComponent={
              <View style={styles.emptyWrap}>
                <Text style={styles.emptyText}>
                  {searchResults !== null
                    ? searching
                      ? tr('Buscando...')
                      : tr('Nenhum usuário encontrado para sua pesquisa.')
                    : tr('Nenhum usuário disponível.')}
                </Text>
              </View>
            }
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={async () => {
                  setRefreshing(true);

                  if (debouncedText) {
                    const results = await fetchSearchList(debouncedText);
                    const fallback =
                      results && results.length
                        ? results
                        : baseUsuarios.filter((u) =>
                          (u.nome_completo || '').toLowerCase().includes(debouncedText.toLowerCase())
                        );

                    setSearchResults(await maybePatchFollowStatus(fallback));
                    setRefreshing(false);
                  } else {
                    await carregarBase();
                  }
                }}
                tintColor={theme.primary}
                colors={[theme.primary]}
              />
            }
            initialNumToRender={10}
            windowSize={7}
            maxToRenderPerBatch={10}
            updateCellsBatchingPeriod={40}
            removeClippedSubviews={Platform.OS === 'android'}
          />
        )}

        {/* ✅ Banner fixo no rodapé da tela */}
        <View style={styles.inviteFixed}>
          {InviteBanner}
        </View>

        </SafeAreaView>
      </TouchableWithoutFeedback>
    </>
  );
};

function mkStyles(t, { avatarSize, horizontal, titleSize, rowPadding, maxContentWidth }) {
  const onPrimary = '#111827';

  return StyleSheet.create({
    root: { flex: 1, backgroundColor: t.bg },

    // ✅ Card de captura fora da tela — opacity: 1 obrigatório para o Android renderizar
    shareCaptureRoot: { position: 'absolute', left: -9999, top: 0, width: 360 },
    shareInviteCard: { width: 360, backgroundColor: '#FFFFFF', borderRadius: 24, padding: 22, borderWidth: 1, borderColor: '#E0E0E0' },
    shareInviteHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 18 },
    shareInviteLogo: { width: 68, height: 68, borderRadius: 18, marginRight: 14, backgroundColor: '#FFFFFF' },
    shareInviteHeaderText: { flex: 1 },
    shareInviteAppName: { fontSize: 24, fontWeight: '800', color: '#2D3436', marginBottom: 4 },
    shareInviteAppTag: { fontSize: 13, lineHeight: 18, color: '#636E72' },
    shareInviteBadge: { alignSelf: 'flex-start', backgroundColor: '#F3D00F', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, marginBottom: 16 },
    shareInviteBadgeText: { fontSize: 12, fontWeight: '800', color: '#2D3436' },
    shareInviteTitle: { fontSize: 26, lineHeight: 32, fontWeight: '800', color: '#2D3436', marginBottom: 12 },
    shareInviteDescription: { fontSize: 15, lineHeight: 22, color: '#636E72', marginBottom: 18 },
    shareInviteLinkBox: { backgroundColor: '#F8F9FA', borderWidth: 1, borderColor: '#E0E0E0', borderRadius: 16, padding: 14, marginBottom: 18 },
    shareInviteLinkLabel: { fontSize: 12, fontWeight: '700', color: '#636E72', marginBottom: 6 },
    shareInviteLink: { fontSize: 13, lineHeight: 18, fontWeight: '700', color: '#4E8CFF' },
    shareInviteFooter: { paddingTop: 10, borderTopWidth: 1, borderTopColor: '#E0E0E0' },
    shareInviteFooterText: { fontSize: 13, fontWeight: '700', color: '#2D3436' },

    hero: {
      backgroundColor: t.primary,
      paddingHorizontal: horizontal,
      paddingTop: 12,
      paddingBottom: 12,
      borderBottomWidth: 1,
      borderBottomColor: '#F6E68B',
    },
    heroRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
    },
    heroTitle: { flex: 1, textAlign: 'center', fontSize: titleSize, fontWeight: '800', color: onPrimary },
    errorTxt: { marginTop: 8, color: '#DC2626', fontWeight: '700' },

    searchWrap: {
      marginTop: 10,
      paddingHorizontal: 12,
      paddingVertical: 10,
      backgroundColor: t.card,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: t.border,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      elevation: ELEV,
      shadowColor: '#000',
      shadowOpacity: 0.05,
      shadowRadius: 4,
      shadowOffset: { width: 0, height: 2 },
    },
    searchInput: { flex: 1, color: t.text, paddingVertical: 0, fontSize: 14, minWidth: 0 },

    listContent: {
      paddingTop: 12,
      paddingHorizontal: 12,
      alignSelf: 'center',
      width: '100%',
      maxWidth: maxContentWidth,
    },

    userItem: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: t.card,
      borderRadius: RADIUS,
      padding: rowPadding,
      borderWidth: 1,
      borderColor: t.border,
      elevation: ELEV,
      shadowColor: '#000',
      shadowOpacity: 0.05,
      shadowRadius: 6,
      shadowOffset: { width: 0, height: 2 },
    },
    avatarWrap: {
      width: avatarSize,
      height: avatarSize,
      borderRadius: avatarSize / 2,
      borderWidth: 2,
      borderColor: t.border,
      backgroundColor: t.bg,
      overflow: 'hidden',
      marginRight: 12,
    },
    avatar: { width: '100%', height: '100%' },

    userInfo: { flex: 1, minWidth: 0 },
    nameRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    userName: { flex: 1, fontSize: 16, fontWeight: '800', color: t.text },
    reason: { color: t.textSecondary, fontSize: 12, marginTop: 1 },
    actionsRow: {
      marginTop: 6,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    coversRow: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 4, minWidth: 0 },
    cover: { width: 22, height: 33, borderRadius: 3, backgroundColor: t.bg },
    followBtn: { minWidth: 92, paddingVertical: 7, borderRadius: 999 },

    // ✅ Ad row dentro da lista
    adRow: {
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: t.card,
      borderRadius: RADIUS,
      borderWidth: 1,
      borderColor: t.border,
      paddingVertical: 10,
      elevation: ELEV,
      shadowColor: '#000',
      shadowOpacity: 0.05,
      shadowRadius: 6,
      shadowOffset: { width: 0, height: 2 },
    },

    // ✅ Container fixo no rodapé
    inviteFixed: {
      paddingHorizontal: 12,
      paddingTop: 8,
      paddingBottom: 6,
      backgroundColor: t.bg,
      borderTopWidth: 1,
      borderTopColor: t.border,
    },

    // ✅ Banner de convite
    inviteBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: t.card,
      borderRadius: RADIUS,
      borderWidth: 1.5,
      borderColor: t.primary,
      borderStyle: 'dashed',
      padding: 14,
      gap: 12,
      elevation: ELEV,
      shadowColor: '#000',
      shadowOpacity: 0.05,
      shadowRadius: 6,
      shadowOffset: { width: 0, height: 2 },
    },
    inviteIconWrap: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: t.bg,
      borderWidth: 1.5,
      borderColor: t.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    inviteTextWrap: {
      flex: 1,
      minWidth: 0,
    },
    inviteTitle: {
      fontSize: 14,
      fontWeight: '800',
      color: t.text,
    },
    inviteSubtitle: {
      fontSize: 12,
      color: t.textSecondary,
      marginTop: 2,
    },

    emptyWrap: { alignItems: 'center', marginTop: 40, paddingHorizontal: 24 },
    emptyText: { color: t.textSecondary, textAlign: 'center' },
    loadingWrap: {
      flex: 1,
      backgroundColor: t.bg,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
}

export default SearchFriends;