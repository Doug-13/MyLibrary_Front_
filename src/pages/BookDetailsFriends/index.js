// screens/BookDetailsFriends/index.js  (ou o caminho que você usa)
import React, { useState, useContext, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Pressable,
  StatusBar,
  useWindowDimensions,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import axios from 'axios';
import { AuthContext } from '../../../context/AuthContext.js';
import { ThemeContext } from '../../../context/ThemeContext.js';
import { useNavigation } from '@react-navigation/native';
import { API_BASE_URL } from '../../config/api.js';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

// ✅ AdMob
import { BannerAd, BannerAdSize, TestIds } from 'react-native-google-mobile-ads';

const RADIUS = 12;
const ELEV = 2;

// altura “aproximada” do footer (para dar espaço no ScrollView)
// (agora inclui o banner)
const FOOTER_BASE_HEIGHT = 72;

export default function BookDetailsFriends({ route }) {
  const navigation = useNavigation();
  const { book } = route.params || {};
  const { userMongoId } = useContext(AuthContext);
  const { theme, navTheme } = useContext(ThemeContext);
  const isDark = navTheme.dark;

  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();

  const [loanRequested, setLoanRequested] = useState(false);
  const [isRequesting, setIsRequesting] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  // ✅ AdMob
  // DEV: TestIds.BANNER | PROD: troque pelo seu unit id real
  const adUnitId = __DEV__ ? TestIds.BANNER : 'ca-app-pub-2953229202202425/6587143312';
  const [showFooterAd] = useState(true); // banner acima do botão
  const footerAdHeight = showFooterAd ? 60 : 0;

  const bookId = book?._id || book?.id;
  const backFriendId = route.params?.friendId || book?.friendId || book?.ownerId || null;

  const barStyle = navTheme.dark ? 'light-content' : 'dark-content';

  const coverUri = useMemo(() => {
    const candidate =
      book?.coverUrl ||
      book?.coverURL ||
      book?.imageBook ||
      book?.image_url ||
      book?.cover ||
      book?.thumbnail ||
      book?.photo ||
      book?.photoURL ||
      book?.coverImageUrl ||
      '';
    return (candidate && String(candidate).trim()) || null;
  }, [book]);

  const imageSource = coverUri ? { uri: coverUri } : require('../../../assets/noImageAvailable.jpg');

  useEffect(() => {
    setLoanRequested(false);
    setIsRequesting(false);
    setIsExpanded(false);
  }, [bookId]);

  const handleLoanRequest = async () => {
    if (!backFriendId || !userMongoId || loanRequested || isRequesting) {
      Alert.alert('Aviso', 'Não é possível enviar a solicitação neste momento.');
      return;
    }
    setIsRequesting(true);
    try {
      const payload = {
        messageType: 'loanRequest',
        recipient_id: backFriendId,
        book_id: bookId,
        user_id: userMongoId,
        created_at: new Date().toISOString(),
      };
      const response = await axios.post(`${API_BASE_URL}/notifications`, payload);
      if (response.status === 201) {
        setLoanRequested(true);
        Alert.alert('Sucesso', 'Solicitação de empréstimo enviada com sucesso!');
      } else {
        throw new Error('Resposta inesperada do servidor.');
      }
    } catch (error) {
      console.error('Erro ao enviar solicitação:', error);
      Alert.alert('Erro', 'Não foi possível enviar a solicitação. Tente novamente mais tarde.');
    } finally {
      setIsRequesting(false);
    }
  };

  const statusText = book?.status === 'available' ? 'Disponível' : 'Indisponível';
  const statusStyle = useMemo(
    () => ({ backgroundColor: book?.status === 'available' ? theme.success : theme.error }),
    [book?.status, theme.success, theme.error]
  );

  const descriptionText = book?.description || 'Sem descrição disponível.';
  const shortDesc = descriptionText.length > 160 ? `${descriptionText.slice(0, 160)}...` : descriptionText;

  // fundos sutis que mudam no dark
  const neutralTile = isDark ? 'rgba(255,255,255,0.06)' : '#F1F5F9';
  const coverBg = isDark ? '#1B1B1B' : '#F1F5F9';

  // ✅ capa responsiva (limites)
  const coverW = Math.min(240, Math.max(130, Math.floor(width * 0.46)));

  // ✅ padding do conteúdo para NÃO ficar por trás do footer + banner + navbar
  const scrollPadBottom =
    FOOTER_BASE_HEIGHT + footerAdHeight + insets.bottom + 20;

  // ✅ padding do footer respeitando safe area (android navbar / iPhone)
  const footerPadBottom = 12 + insets.bottom;

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: theme.bg }]} edges={['top', 'bottom']}>
      <StatusBar barStyle={barStyle} backgroundColor={theme.primary} />

      {/* AppBar */}
      <View
        style={[
          styles.appbar,
          {
            backgroundColor: theme.primary,
            borderBottomColor: '#F6E68B',
            paddingLeft: 12 + insets.left,
            paddingRight: 12 + insets.right,
          },
        ]}
      >
        <TouchableOpacity
          onPress={() => {
            if (backFriendId) navigation.navigate('FriendsProfile', { friendId: backFriendId });
            else navigation.goBack();
          }}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Icon name="arrow-back" size={24} color={theme.text} />
        </TouchableOpacity>

        <Text style={[styles.appbarTitle, { color: theme.text }]} numberOfLines={1}>
          {book?.title || 'Detalhes'}
        </Text>

        <View style={{ width: 24 }} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: scrollPadBottom }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Card Capa + título */}
        <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <View style={styles.coverWrap}>
            <Image
              source={imageSource}
              style={[
                styles.cover,
                {
                  width: coverW,
                  maxHeight: 260,
                  backgroundColor: coverBg,
                },
              ]}
            />
          </View>

          <Text style={[styles.title, { color: theme.text }]} numberOfLines={2}>
            {book?.title || 'Título não informado'}
          </Text>

          {!!book?.author && (
            <Text style={[styles.subtitle, { color: theme.textSecondary }]} numberOfLines={1}>
              por {book.author}
            </Text>
          )}

          {/* Badges */}
          <View style={styles.badgeRow}>
            <View
              style={[
                styles.badge,
                {
                  backgroundColor: neutralTile,
                  borderWidth: 1,
                  borderColor: theme.border,
                },
              ]}
            >
              <Icon name="category" size={14} color={theme.text} />
              <Text style={[styles.badgeTxt, { color: theme.text }]} numberOfLines={1}>
                {book?.genre || 'Gênero não informado'}
              </Text>
            </View>

            <View style={[styles.badge, statusStyle]}>
              <Icon
                name={book?.status === 'available' ? 'check-circle' : 'block'}
                size={14}
                color="#fff"
              />
              <Text style={[styles.badgeTxt, { color: '#fff' }]} numberOfLines={1}>
                {statusText}
              </Text>
            </View>
          </View>
        </View>

        {/* Descrição */}
        <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>Descrição</Text>
          <Text style={[styles.desc, { color: theme.textSecondary }]}>
            {isExpanded ? descriptionText : shortDesc}
          </Text>
          {descriptionText.length > 160 && (
            <Pressable onPress={() => setIsExpanded((v) => !v)} hitSlop={8}>
              <Text style={[styles.readMore, { color: theme.secondary }]}>
                {isExpanded ? 'Ler menos' : 'Ler mais'}
              </Text>
            </Pressable>
          )}
        </View>

        {/* Empréstimos */}
        <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>Empréstimos</Text>
          <Text style={[styles.infoText, { color: theme.text }]}>
            {Number.isFinite(book?.loans)
              ? `${book.loans} empréstimo${book.loans === 1 ? '' : 's'}`
              : 'Nenhum empréstimo registrado.'}
          </Text>
        </View>
      </ScrollView>

      {/* Barra inferior fixa (safe-area aware) */}
      <View
        style={[
          styles.footerBar,
          {
            backgroundColor: theme.card,
            borderTopColor: theme.border,
            paddingBottom: footerPadBottom,
            paddingLeft: 12 + insets.left,
            paddingRight: 12 + insets.right,
          },
        ]}
      >
        {/* ✅ AdMob (banner acima do botão) */}
        {showFooterAd && (
          <View style={styles.adWrap}>
            <BannerAd
              unitId={adUnitId}
              size={BannerAdSize.BANNER}
              requestOptions={{ requestNonPersonalizedAdsOnly: true }}
              onAdLoaded={() => console.log('[AdMob] BookDetailsFriends footer loaded')}
              onAdFailedToLoad={(e) => console.log('[AdMob] BookDetailsFriends footer failed:', e)}
            />
          </View>
        )}

        <TouchableOpacity
          style={[
            styles.primaryBtn,
            { backgroundColor: theme.primary, borderColor: '#E9CC16' },
            (loanRequested || isRequesting) && styles.primaryBtnDisabled,
          ]}
          onPress={handleLoanRequest}
          disabled={loanRequested || isRequesting}
          activeOpacity={0.9}
        >
          <Text style={styles.primaryBtnTxt}>
            {isRequesting ? 'Enviando…' : loanRequested ? 'Solicitação enviada!' : 'Me empresta?'}
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

/* === estilos (mantidos por último) === */
const styles = StyleSheet.create({
  root: { flex: 1 },

  appbar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  appbarTitle: { flex: 1, textAlign: 'center', fontSize: 16, fontWeight: '800' },

  scroll: { padding: 16 },

  card: {
    borderRadius: RADIUS,
    borderWidth: 1,
    padding: 12,
    marginBottom: 12,
    elevation: ELEV,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },

  coverWrap: { alignItems: 'center' },

  // ✅ responsivo: width vem do componente; height via aspectRatio
  cover: {
    aspectRatio: 2 / 3,
    borderRadius: 10,
    resizeMode: 'cover',
  },

  title: { fontSize: 20, fontWeight: '800', textAlign: 'center', marginTop: 10 },
  subtitle: { fontSize: 14, textAlign: 'center', marginTop: 2 },

  // ✅ wrap para telas pequenas
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 10,
    justifyContent: 'center',
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    maxWidth: '100%',
  },
  badgeTxt: { fontSize: 12, fontWeight: '700', maxWidth: 220 },

  sectionTitle: { fontSize: 16, fontWeight: '800', marginBottom: 8 },
  desc: { fontSize: 14, lineHeight: 20 },
  readMore: { marginTop: 6, fontSize: 13, fontWeight: '700' },

  infoText: { fontSize: 14 },

  footerBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopWidth: 1,
    paddingTop: 10,
    paddingHorizontal: 12,
    // sombra para “separar” do conteúdo
    elevation: 8,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: -2 },
  },

  // ✅ AdMob container
  adWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },

  primaryBtn: {
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    borderWidth: 1,
  },
  primaryBtnDisabled: { opacity: 0.6 },
  primaryBtnTxt: { fontWeight: '800', color: '#111827' }, // texto escuro no botão amarelo
});
