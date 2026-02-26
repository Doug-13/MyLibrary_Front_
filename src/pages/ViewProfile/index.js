// ProfilePage.js
import React, { useEffect, useState, useContext, useCallback, useRef, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  RefreshControl,
  InteractionManager,
  StatusBar,
  Platform,
} from 'react-native';
import FastImage from 'react-native-fast-image';
import Ionicons from 'react-native-vector-icons/Ionicons';
import axios from 'axios';
import { useNavigation } from '@react-navigation/native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { AuthContext } from '../../../context/AuthContext.js';
import { API_BASE_URL } from '../../config/api.js';
import { ThemeContext } from '../../../context/ThemeContext.js';

// ✅ AdMob
import mobileAds, { BannerAd, BannerAdSize, TestIds } from 'react-native-google-mobile-ads';

// ---------- Helpers ----------
const translateVisibility = (v) =>
  v === 'public' ? 'Pública' : v === 'private' ? 'Privada' : v === 'friends' ? 'Somente amigos' : '—';

// ✅ Data em pt-BR e sem “voltar 1 dia” quando vier como "YYYY-MM-DD"
const formatDatePTBR = (value) => {
  if (!value) return '';

  let d;

  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, day] = value.split('-').map((n) => parseInt(n, 10));
    d = new Date(y, m - 1, day);
  } else {
    d = value instanceof Date ? value : new Date(value);
  }

  if (Number.isNaN(d.getTime())) return '';

  return d.toLocaleDateString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
};

const InfoRow = ({ icon, label, value, styles, t }) => (
  <View style={styles.infoRow}>
    <View style={styles.infoIcon}>
      <Ionicons name={icon} size={16} color={t.textSecondary} />
    </View>
    <Text style={styles.infoLabel}>{label}</Text>
    <Text style={styles.infoValue} numberOfLines={2}>
      {value || 'Não informado'}
    </Text>
  </View>
);

const Chip = ({ icon, text, tone = 'default', styles, onPrimary }) => (
  <View style={[styles.chip, tone === 'dark' && styles.chipDark]}>
    {!!icon && (
      <Ionicons
        name={icon}
        size={12}
        color={tone === 'dark' ? '#fff' : onPrimary}
        style={{ marginRight: 6 }}
      />
    )}
    <Text style={[styles.chipTxt, tone === 'dark' && styles.chipTxtDark]}>{text}</Text>
  </View>
);

export default function ProfilePage() {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();

  const { userMongoId, timeStamp } = useContext(AuthContext);
  const { theme, navTheme } = useContext(ThemeContext);
  const isDark = navTheme?.dark;

  const styles = useMemo(() => mkStyles(theme, insets), [theme, insets]);
  const onPrimary = '#111827';

  const [userData, setUserData] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const mounted = useRef(true);

  // ✅ AdMob states (debug)
  const [adLoaded, setAdLoaded] = useState(false);
  const [adError, setAdError] = useState('');

  // ✅ Use TestIds no dev SEMPRE
  const adUnitId = __DEV__ ? TestIds.BANNER : 'ca-app-pub-2953229202202425/6587143312';

  // ✅ Inicializa o SDK do AdMob (importante)
  useEffect(() => {
    let alive = true;

    (async () => {
      try {
        await mobileAds().initialize();
        if (!alive) return;
        console.log('[AdMob] initialize OK');
      } catch (e) {
        console.log('[AdMob] initialize FAIL:', e?.message || e);
      }
    })();

    return () => {
      alive = false;
    };
  }, []);

  const fetchUserData = useCallback(async () => {
    try {
      const res = await axios.get(`${API_BASE_URL}/users/id/${userMongoId}`);
      const data = res.data;

      if (data?.foto_perfil) {
        try {
          await FastImage.preload([{ uri: data.foto_perfil }]);
        } catch { }
      }

      if (!mounted.current) return;
      setUserData(data);
    } catch (e) {
      // opcional: exibir toast/alert
    } finally {
      if (!mounted.current) return;
      setRefreshing(false);
    }
  }, [userMongoId]);

  useEffect(() => {
    mounted.current = true;
    const task = InteractionManager.runAfterInteractions(() => {
      fetchUserData();
    });
    return () => {
      mounted.current = false;
      task.cancel?.();
    };
  }, [fetchUserData, timeStamp]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchUserData();
  }, [fetchUserData]);

  const handleEditProfile = useCallback(() => navigation.navigate('Profile'), [navigation]);

  const genresText = userData?.generos_favoritos?.length
    ? userData.generos_favoritos.join(', ')
    : 'Não informado';

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right', 'bottom']}>
      <StatusBar
        barStyle={isDark ? 'dark-content' : 'dark-content'}
        backgroundColor={theme.primary}
        translucent={false}
      />

      <View style={styles.topBar}>
        <TouchableOpacity style={styles.iconBtn} onPress={() => navigation.goBack()} accessibilityLabel="Voltar">
          <Ionicons name="chevron-back" size={22} color={onPrimary} />
        </TouchableOpacity>

        <Text style={styles.topTitle}>Meu Perfil</Text>

        <TouchableOpacity
          style={[styles.iconBtn, styles.editBtn]}
          onPress={handleEditProfile}
          accessibilityLabel="Editar perfil"
        >
          <Ionicons name="pencil" size={18} color={onPrimary} />
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.container}
        contentInsetAdjustmentBehavior="never"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.primary} />}
      >
        <View style={styles.cardHeader}>
          <View style={styles.avatarWrap}>
            <FastImage
              source={
                userData?.foto_perfil
                  ? { uri: userData.foto_perfil, priority: FastImage.priority.normal }
                  : require('../../../assets/perfilLendo.png')
              }
              style={styles.avatar}
              resizeMode={FastImage.resizeMode.cover}
            />
          </View>

          <Text style={styles.name} numberOfLines={1}>
            {userData?.nome_completo || '—'}
          </Text>

          <View style={styles.chipsRow}>
            {userData?.role?.isReader ? (
              <Chip icon="book" text="Leitor" tone="dark" styles={styles} onPrimary={onPrimary} />
            ) : null}
            {userData?.role?.isWriter ? (
              <Chip icon="pencil" text="Escritor" tone="dark" styles={styles} onPrimary={onPrimary} />
            ) : null}
            <Chip
              icon="lock-closed"
              text={translateVisibility(userData?.visibilidade_biblioteca)}
              styles={styles}
              onPrimary={onPrimary}
            />
          </View>

          <Text style={styles.bio} numberOfLines={3}>
            {userData?.sobremim ? `"${userData.sobremim}"` : 'Nenhuma descrição disponível.'}
          </Text>

          <TouchableOpacity style={styles.cta} onPress={handleEditProfile} activeOpacity={0.9}>
            <Ionicons name="create" size={16} color={onPrimary} />
            <Text style={styles.ctaTxt}>Editar perfil</Text>
          </TouchableOpacity>
        </View>

        {/* ✅ AdMob Banner (TESTE com BANNER fixo) */}
        <View style={styles.adWrap}>
          <BannerAd
            unitId={adUnitId}
            size={BannerAdSize.BANNER}
            requestOptions={{ requestNonPersonalizedAdsOnly: true }}
            onAdLoaded={() => {
              console.log('[AdMob][ProfilePage] loaded ✅');
              setAdLoaded(true);
              setAdError('');
            }}
            onAdFailedToLoad={(err) => {
              console.log('[AdMob][ProfilePage] failed ❌', {
                code: err?.code,
                message: err?.message,
                domain: err?.domain,
                cause: err?.cause,
                responseInfo: err?.responseInfo,
              });
              setAdLoaded(false);
              setAdError(err?.message || 'Falhou ao carregar banner');
            }}
          />

          {/* ✅ Debug visual: se não aparecer, você vê o motivo */}
          {!adLoaded && !!adError ? (
            <Text style={styles.adDebugText}>AdMob: {adError}</Text>
          ) : null}
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Detalhes</Text>

          <InfoRow icon="call" label="Telefone" value={userData?.telefone} styles={styles} t={theme} />

          <InfoRow
            icon="calendar"
            label="Data de nascimento"
            value={userData?.data_nascimento ? formatDatePTBR(userData.data_nascimento) : 'Não informado'}
            styles={styles}
            t={theme}
          />

          <InfoRow icon="pricetags" label="Gêneros favoritos" value={genresText} styles={styles} t={theme} />

          <InfoRow
            icon="eye"
            label="Visibilidade da biblioteca"
            value={translateVisibility(userData?.visibilidade_biblioteca)}
            styles={styles}
            t={theme}
          />
        </View>

        <View style={{ height: 12 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

// ---------- Estilos dinâmicos ----------
const AVATAR_SIZE = 120;
const ELEV = 2;

function mkStyles(t, insets) {
  const onPrimary = '#111827';

  const topPad = Platform.OS === 'android' ? 10 : 12;
  const bottomPad = Math.max(insets.bottom, 12) + 16;

  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.bg },

    topBar: {
      backgroundColor: t.primary,
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 14,
      paddingTop: topPad,
      paddingBottom: 10,
      gap: 12,
      borderBottomWidth: 1,
      borderBottomColor: '#F6E68B',
    },

    iconBtn: {
      width: 44,
      height: 44,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: 'rgba(0,0,0,0.05)',
    },
    editBtn: { backgroundColor: '#FDE68A' },
    topTitle: { flex: 1, textAlign: 'center', fontSize: 18, color: onPrimary, fontWeight: '800' },

    container: {
      paddingHorizontal: 16,
      paddingTop: 14,
      paddingBottom: bottomPad,
    },

    cardHeader: {
      backgroundColor: t.card,
      borderRadius: 20,
      padding: 16,
      alignItems: 'center',
      borderWidth: 1,
      borderColor: t.border,
      marginBottom: 12,
      elevation: ELEV,
      shadowColor: '#000',
      shadowOpacity: 0.05,
      shadowRadius: 6,
      shadowOffset: { width: 0, height: 2 },
    },
    avatarWrap: {
      width: AVATAR_SIZE,
      height: AVATAR_SIZE,
      borderRadius: AVATAR_SIZE / 2,
      padding: 4,
      backgroundColor: t.card,
      borderWidth: 1,
      borderColor: t.card,
      elevation: 2,
    },
    avatar: {
      width: '100%',
      height: '100%',
      borderRadius: AVATAR_SIZE / 2,
      backgroundColor: '#EEE',
    },

    name: { fontSize: 20, fontWeight: '800', color: t.text, marginTop: 10, textAlign: 'center' },
    chipsRow: {
      flexDirection: 'row',
      gap: 8,
      marginTop: 8,
      flexWrap: 'wrap',
      justifyContent: 'center',
    },
    chip: {
      flexDirection: 'row',
      alignItems: 'center',
      borderRadius: 999,
      paddingHorizontal: 10,
      paddingVertical: 6,
      backgroundColor: t.primary,
      borderWidth: 1,
      borderColor: t.primary,
    },
    chipDark: { backgroundColor: '#111827', borderColor: '#111827' },
    chipTxt: { color: onPrimary, fontSize: 12, fontWeight: '800' },
    chipTxtDark: { color: '#fff' },

    bio: { marginTop: 8, color: t.textSecondary, textAlign: 'center' },

    cta: {
      marginTop: 12,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: t.primary,
      borderColor: '#FACC15',
      borderWidth: 1,
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderRadius: 12,
    },
    ctaTxt: { color: onPrimary, fontWeight: '800' },

    // ✅ wrapper do banner (com altura mínima pra garantir layout)
    adWrap: {
      width: '100%',
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 12,
      borderRadius: 12,
      paddingVertical: 6,
      minHeight: 60,
    },
    adDebugText: {
      marginTop: 6,
      fontSize: 11,
      color: t.textSecondary,
      textAlign: 'center',
    },

    card: {
      backgroundColor: t.card,
      borderRadius: 16,
      padding: 14,
      borderWidth: 1,
      borderColor: t.border,
      elevation: ELEV,
      shadowColor: '#000',
      shadowOpacity: 0.05,
      shadowRadius: 6,
      shadowOffset: { width: 0, height: 2 },
    },
    sectionTitle: { fontSize: 14, fontWeight: '800', color: t.text, marginBottom: 8 },

    infoRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 10,
      borderTopWidth: 1,
      borderTopColor: t.border,
    },
    infoIcon: {
      width: 26,
      height: 26,
      borderRadius: 13,
      backgroundColor: t.bg,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 10,
    },
    infoLabel: { width: 150, color: t.textSecondary, fontWeight: '700' },
    infoValue: { flex: 1, color: t.text, fontWeight: '600' },
  });
}
