// screens/AboutScreen/index.js
import React, { useMemo, useCallback, useContext, useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Image,
  TouchableOpacity,
  Linking,
  StatusBar,
  useWindowDimensions,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';
import { ThemeContext } from '../../../context/ThemeContext.js';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { APP_VERSION } from '../../config/appConfig.js';

// ✅ AdMob
import { BannerAd, BannerAdSize, TestIds } from 'react-native-google-mobile-ads';

const RADIUS = 12;
const ELEV = 2;

export default function AboutScreen() {
  const navigation = useNavigation();
  const { theme, navTheme } = useContext(ThemeContext);
  const isDark = navTheme.dark;

  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isSmall = width < 360;

  // ✅ imagem responsiva (não aumenta demais)
  const AVATAR = isSmall ? 112 : 128;

  // ✅ “seta mais abaixo” (ajuste fino)
  const arrowOffsetY = 6; // 4/6/8

  // ✅ AdMob
  // Em DEV usa TestIds.BANNER (não gera tráfego inválido)
  // Em PROD: troque pelo seu ID real
  const adUnitId = __DEV__ ? TestIds.BANNER : 'ca-app-pub-2953229202202425/6587143312';
  const [showAdMid] = useState(true);     // banner no meio do conteúdo
  const [showAdFooter] = useState(false); // banner fixo no rodapé (opcional)
  const adFooterHeight = showAdFooter ? 60 : 0;

  const features = useMemo(
    () => [
      { icon: 'menu-book', text: 'Gerencie sua biblioteca pessoal de livros.' },
      { icon: 'people-outline', text: 'Explore as bibliotecas dos seus amigos.' },
      { icon: 'outgoing-mail', text: 'Solicite livros emprestados de outros usuários.' },
      { icon: 'published-with-changes', text: 'Registre devoluções e acompanhe empréstimos.' },
      { icon: 'star-border', text: 'Classifique e avalie seus livros favoritos.' },
    ],
    []
  );

  // Links
  const openMail = useCallback(() => Linking.openURL('mailto:bibliotechdosdev@gmail.com'), []);
  const openPhone = useCallback(() => Linking.openURL('tel:+5551992883720'), []);
  const openSite = useCallback(() => Linking.openURL('https://www.bibliotech.com'), []);

  // Redes sociais
  const openInstagram = useCallback(() => Linking.openURL('https://www.instagram.com'), []);
  const openFacebook = useCallback(() => Linking.openURL('https://www.facebook.com'), []);
  const openLinkedIn = useCallback(
    () => Linking.openURL('https://www.linkedin.com/in/douglas-mello-13b70012a/'),
    []
  );

  const styles = useMemo(() => {
    const softTile = isDark ? 'rgba(255,255,255,0.06)' : '#F1F5F9';
    return StyleSheet.create({
      // ✅ topo (status bar) amarelo + corpo normal
      topSafe: { flex: 1, backgroundColor: theme.primary },
      bodySafe: { flex: 1, backgroundColor: theme.bg },

      hero: {
        backgroundColor: theme.primary,
        alignItems: 'center',
        paddingTop: isSmall ? 14 : 18,
        paddingBottom: 14,
        borderBottomWidth: 1,
        borderBottomColor: '#F6E68B',
      },

      // ✅ seta não “some” no status bar e pode descer um pouco
      backBtn: {
        position: 'absolute',
        left: 16,
        top: 10 + arrowOffsetY, // ✅ desce a seta
        backgroundColor: theme.primary,
        borderRadius: 20,
        padding: 6,
        elevation: ELEV,
        shadowColor: '#000',
        shadowOpacity: 0.05,
        shadowRadius: 4,
        shadowOffset: { width: 0, height: 2 },
      },

      logoWrap: {
        width: AVATAR,
        height: AVATAR,
        borderRadius: AVATAR / 2,
        backgroundColor: isDark ? '#FFFFFF' : theme.card,
        borderWidth: 2,
        borderColor: theme.border,
        elevation: ELEV,
        shadowColor: '#000',
        shadowOpacity: 0.06,
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 4 },
        overflow: 'hidden',
      },
      logoImg: { width: '100%', height: '100%' },

      appName: {
        marginTop: 10,
        fontSize: isSmall ? 22 : 24,
        fontWeight: '800',
        color: theme.text,
      },
      appTagline: {
        marginTop: 2,
        fontSize: isSmall ? 14 : 16,
        color: theme.text,
        opacity: 0.9,
        textAlign: 'center',
        paddingHorizontal: 16,
      },

      scrollView: {
        paddingHorizontal: 16,
        paddingTop: 12,
        paddingBottom: Math.max(24, (insets?.bottom || 0) + 24) + adFooterHeight,
      },

      card: {
        backgroundColor: theme.card,
        borderRadius: RADIUS,
        borderWidth: 1,
        borderColor: theme.border,
        padding: 16,
        marginBottom: 16,
        elevation: ELEV,
        shadowColor: '#000',
        shadowOpacity: 0.05,
        shadowRadius: 6,
        shadowOffset: { width: 0, height: 2 },
      },

      title: {
        fontSize: 18,
        fontWeight: '800',
        color: theme.text,
        textAlign: 'center',
        marginBottom: 8,
      },
      subTitle: { fontSize: 16, fontWeight: '800', color: theme.text, marginBottom: 8 },
      paragraph: { fontSize: 14, lineHeight: 22, color: theme.textSecondary },

      list: { marginTop: 8, gap: 8 },
      listItem: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
      listIconWrap: {
        width: 28,
        height: 28,
        borderRadius: 8,
        backgroundColor: softTile,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: theme.border,
      },
      listText: { flex: 1, fontSize: 14, lineHeight: 20, color: theme.text },

      contactRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        backgroundColor: theme.card,
        borderWidth: 1,
        borderColor: theme.border,
        borderRadius: 10,
        paddingVertical: 10,
        paddingHorizontal: 12,
        marginTop: 8,
      },
      contactIconWrap: {
        width: 28,
        height: 28,
        borderRadius: 8,
        backgroundColor: softTile,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: theme.border,
      },
      contactText: { flex: 1, color: theme.text, fontWeight: '600' },
      link: { textDecorationLine: 'underline', color: theme.secondary, fontWeight: '700' },

      socialRow: {
        flexDirection: 'row',
        justifyContent: 'flex-start',
        gap: 10,
        marginTop: 12,
      },
      socialBtn: {
        width: 40,
        height: 40,
        borderRadius: 20,
        alignItems: 'center',
        justifyContent: 'center',
      },

      version: {
        marginTop: 4,
        marginBottom: 8,
        textAlign: 'center',
        fontSize: 11,
        color: theme.label,
      },

      // ✅ AdMob (meio)
      adMidWrap: {
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 16,
        paddingVertical: 10,
        backgroundColor: theme.card,
        borderRadius: RADIUS,
        borderWidth: 1,
        borderColor: theme.border,
        elevation: ELEV,
        shadowColor: '#000',
        shadowOpacity: 0.05,
        shadowRadius: 6,
        shadowOffset: { width: 0, height: 2 },
      },

      // ✅ AdMob (rodapé fixo) — opcional
      adFooter: {
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        paddingTop: 8,
        paddingBottom: Math.max(8, (insets?.bottom ?? 0)),
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: theme.bg,
        borderTopWidth: 1,
        borderTopColor: theme.border,
      },
    });
  }, [theme, isDark, AVATAR, isSmall, insets?.bottom, arrowOffsetY, adFooterHeight]);

  return (
    // ✅ pinta a área do status bar com o amarelo do app
    <SafeAreaView style={styles.topSafe} edges={['top']}>
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor={theme.primary}
        translucent={false}
      />

      <SafeAreaView style={styles.bodySafe} edges={['bottom']}>
        {/* Faixa superior */}
        <View style={styles.hero}>
          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
            <Icon name="arrow-back" size={24} color={theme.text} />
          </TouchableOpacity>

          <View style={styles.logoWrap}>
            <Image
              source={require('../../../assets/logo_Preto.png')}
              style={styles.logoImg}
              resizeMode="contain"
            />
          </View>

          <Text style={styles.appName}>Bibliotech</Text>
          <Text style={styles.appTagline}>Sua biblioteca, do seu jeito.</Text>
        </View>

        <ScrollView contentContainerStyle={styles.scrollView} showsVerticalScrollIndicator={false}>
          {/* Apresentação */}
          <View style={styles.card}>
            <Text style={styles.title}>Bem-vindo ao Bibliotech</Text>
            <Text style={styles.paragraph}>
              O Bibliotech é o seu aplicativo pessoal para gerenciar e compartilhar sua biblioteca de
              livros. Com ele, você pode organizar seus livros, explorar bibliotecas de amigos e muito
              mais.
            </Text>
          </View>

          {/* ✅ AdMob (meio do conteúdo) */}
          {showAdMid && (
            <View style={styles.adMidWrap}>
              <BannerAd
                unitId={adUnitId}
                size={BannerAdSize.LARGE_BANNER}
                requestOptions={{ requestNonPersonalizedAdsOnly: true }}
                onAdLoaded={() => console.log('[AdMob] About mid loaded')}
                onAdFailedToLoad={(e) => console.log('[AdMob] About mid failed:', e)}
              />
            </View>
          )}

          {/* Funcionalidades */}
          <View style={styles.card}>
            <Text style={styles.subTitle}>Principais funcionalidades</Text>
            <View style={styles.list}>
              {features.map((f, idx) => (
                <View key={idx} style={styles.listItem}>
                  <View style={styles.listIconWrap}>
                    <Icon name={f.icon} size={18} color={theme.text} />
                  </View>
                  <Text style={styles.listText}>{f.text}</Text>
                </View>
              ))}
            </View>
          </View>

          {/* Missão */}
          <View style={styles.card}>
            <Text style={styles.subTitle}>Nossa missão</Text>
            <Text style={styles.paragraph}>
              Criar uma comunidade de leitores apaixonados, ajudando você a compartilhar histórias e
              conectar-se com outras pessoas por meio dos livros.
            </Text>
          </View>

          {/* Contato */}
          <View style={styles.card}>
            <Text style={styles.subTitle}>Entre em contato</Text>

            {/* E-mail */}
            <TouchableOpacity style={styles.contactRow} onPress={openMail} activeOpacity={0.85}>
              <View style={styles.contactIconWrap}>
                <Icon name="alternate-email" size={18} color={theme.text} />
              </View>
              <Text style={styles.contactText}>bibliotechdosdev@gmail.com</Text>
              <Icon name="open-in-new" size={18} color={theme.textSecondary} />
            </TouchableOpacity>

            {/* Telefone */}
            <TouchableOpacity style={styles.contactRow} onPress={openPhone} activeOpacity={0.85}>
              <View style={styles.contactIconWrap}>
                <Icon name="call" size={18} color={theme.text} />
              </View>
              <Text style={styles.contactText}>(51) 99288-3720</Text>
              <Icon name="open-in-new" size={18} color={theme.textSecondary} />
            </TouchableOpacity>

            {/* Website */}
            {/* <TouchableOpacity style={styles.contactRow} onPress={openSite} activeOpacity={0.85}>
              <View style={styles.contactIconWrap}>
                <Icon name="public" size={18} color={theme.text} />
              </View>
              <Text style={[styles.contactText, styles.link]}>www.bibliotech.com</Text>
              <Icon name="open-in-new" size={18} color={theme.textSecondary} />
            </TouchableOpacity> */}

            {/* Redes sociais */}
            <View style={styles.socialRow}>
              <TouchableOpacity
                style={[styles.socialBtn, { backgroundColor: '#E1306C' }]}
                onPress={openInstagram}
              >
                <Icon name="photo-camera" size={18} color="#fff" />
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.socialBtn, { backgroundColor: '#1877F2' }]}
                onPress={openFacebook}
              >
                <Icon name="facebook" size={18} color="#fff" />
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.socialBtn, { backgroundColor: '#0A66C2' }]}
                onPress={openLinkedIn}
              >
                <Icon name="business-center" size={18} color="#fff" />
              </TouchableOpacity>
            </View>
          </View>

          <Text style={styles.version}>Versão {APP_VERSION}</Text>


        </ScrollView>

        {/* ✅ AdMob (rodapé fixo) — opcional */}
        {showAdFooter && (
          <View style={styles.adFooter}>
            <BannerAd
              unitId={adUnitId}
              size={BannerAdSize.BANNER}
              requestOptions={{ requestNonPersonalizedAdsOnly: true }}
              onAdLoaded={() => console.log('[AdMob] About footer loaded')}
              onAdFailedToLoad={(e) => console.log('[AdMob] About footer failed:', e)}
            />
          </View>
        )}
      </SafeAreaView>
    </SafeAreaView>
  );
}
