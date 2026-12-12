// screens/Settings/SettingsScreen.js
import React, { useEffect, useState, useCallback, useContext, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Alert,
  Platform,
  StatusBar,
  useWindowDimensions,
  Modal,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { AuthContext } from '../../../context/AuthContext.js';
import { ThemeContext } from '../../../context/ThemeContext.js';
import { LanguageContext } from '../../../context/LanguageContext.js';
import { API_BASE_URL } from '../../config/api.js';
import { APP_VERSION } from '../../config/appConfig';
import AdFreeRewardCard from '../../ads/AdFreeRewardCard';
import { t } from '../../i18n';

const RADIUS = 12;
const ELEV = 2;
const SPACING = { xs: 6, sm: 10, md: 16, lg: 20 };

// Ative/desative logs aqui se quiser
const DEBUG = true;
const log = (...a) => { if (DEBUG) console.log('[Settings]', ...a); };

export default function SettingsScreen() {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();

  const isSmall = width < 360;
  const sidePad = isSmall ? 12 : 16;

  const { signed, userName, userFirstName, userId, logout, user, idFirebase } = useContext(AuthContext);
  const { theme, mode, setMode } = useContext(ThemeContext);

  const [notifications, setNotifications] = useState(true);
  const [dataSaver, setDataSaver] = useState(false);
  const [autoBackup, setAutoBackup] = useState(true);
  const [libraryVisibility, setLibraryVisibility] = useState('friends');
  const { preference: languagePref, setLanguage: setAppLanguage, languages } = useContext(LanguageContext);
  const [langModal, setLangModal] = useState(false);
  const [loading, setLoading] = useState(true);

  const STORAGE_KEYS = {
    notifications: 'settings.notifications',
    libraryVisibility: 'settings.libraryVisibility',
    dataSaver: 'settings.dataSaver',
    autoBackup: 'settings.autoBackup',
  };

  // resolve id do Firebase a partir do contexto
  const firebaseId = useMemo(() => idFirebase || user?.idFirebase || user?.idfirebase || null, [idFirebase, user]);

  useEffect(() => {
    log('mounted. signed=', signed, 'firebaseId=', firebaseId, 'API_BASE_URL=', API_BASE_URL);
    (async () => {
      try {
        const [n, v, ds, ab] = await Promise.all([
          AsyncStorage.getItem(STORAGE_KEYS.notifications),
          AsyncStorage.getItem(STORAGE_KEYS.libraryVisibility),
          AsyncStorage.getItem(STORAGE_KEYS.dataSaver),
          AsyncStorage.getItem(STORAGE_KEYS.autoBackup),
        ]);
        log('AsyncStorage loaded:', { n, v, ds, ab });
        if (n !== null) setNotifications(n === 'true');
        if (v !== null) setLibraryVisibility(v);
        if (ds !== null) setDataSaver(ds === 'true');
        if (ab !== null) setAutoBackup(ab === 'true');
      } catch (e) {
        log('AsyncStorage load error:', e?.message || e);
      } finally {
        setLoading(false);
      }
    })();
  }, [signed, firebaseId]);

  const persist = useCallback(async (key, value) => {
    try {
      await AsyncStorage.setItem(key, String(value));
      log('persisted in AsyncStorage:', key, value);
    } catch (e) {
      log('persist error:', e?.message || e);
      Alert.alert(t('Não foi possível salvar sua preferência agora.'));
    }
  }, []);

  // ============ HTTP helper com LOG ============
  const patchPrefs = useCallback(async (patch) => {
    if (!signed) { log('skip patch: not signed'); return { ok: false, error: 'not signed' }; }
    if (!firebaseId) { log('skip patch: missing firebaseId'); return { ok: false, error: 'missing firebaseId' }; }

    const url = `${API_BASE_URL}/users/firebase/${firebaseId}/prefs`;
    log('PATCH →', url, 'payload=', patch);

    try {
      const res = await fetch(url, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });

      const raw = await res.text(); // pode ser JSON ou vazio
      let data = null;
      try { data = raw ? JSON.parse(raw) : null; } catch { data = raw; }

      log('PATCH ← status=', res.status, 'ok=', res.ok, 'response=', data);

      if (!res.ok) {
        const msg = (data && (data.message || data.error)) || raw || t('Erro desconhecido');
        Alert.alert(t('Falha ao salvar no servidor'), `${res.status} • ${msg}`);
        return { ok: false, status: res.status, data };
      }

      return { ok: true, status: res.status, data };
    } catch (e) {
      log('fetch error:', e?.message || e);
      Alert.alert(t('Não foi possível sincronizar com o servidor agora.'));
      return { ok: false, error: e?.message || String(e) };
    }
  }, [signed, firebaseId]);

  // === Tema ===
  const cycleTheme = useCallback(async () => {
    const order = ['system', 'light', 'dark'];
    const idx = order.indexOf(mode);
    const next = order[(idx + 1) % order.length];
    await setMode(next);
    log('theme changed →', next);
    await patchPrefs({ theme: next });
  }, [mode, setMode, patchPrefs]);

  const labelTheme = useMemo(() => (
    mode === 'system' ? t('Acompanhar sistema') : mode === 'light' ? t('Claro') : t('Escuro')
  ), [mode]);

  const profileLabel = useMemo(() => {
    if (!signed) return t('Entrar / Criar conta');
    const name = userFirstName || userName || t('Usuário');
    return name;
  }, [signed, userFirstName, userName]);

  const styles = useMemo(() => createStyles(theme, mode, isSmall), [theme, mode, isSmall]);

  const Chevron = () => <Icon name="chevron-right" size={22} color={theme.label} />;
  const Divider = () => <View style={styles.divider} />;
  const Card = ({ children }) => <View style={styles.card}>{children}</View>;

  const Row = ({ icon, title, subtitle, onPress, trailing, danger }) => (
    <Pressable onPress={onPress} android_ripple={{ color: '#00000010' }} accessibilityRole={onPress ? 'button' : undefined}>
      <View style={styles.row}>
        <View style={[styles.iconWrap, danger && { backgroundColor: '#FFF5F5', borderColor: '#FDE2E2' }]}>
          <Icon name={icon} size={22} color={danger ? theme.error : theme.textSecondary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.rowTitle, danger && { color: theme.error }]} numberOfLines={1}>
            {title}
          </Text>
          {!!subtitle && (
            <Text style={styles.rowSubtitle} numberOfLines={2}>
              {subtitle}
            </Text>
          )}
        </View>
        <View style={styles.trailing}>{trailing}</View>
      </View>
    </Pressable>
  );

  // ✅ “área” da status bar neutra (branca/tema.bg), sem amarelo
  const topSpacerH = Platform.OS === 'ios' ? insets.top : 0;
  const statusBg = theme.bg; // se seu theme.bg for branco/cinza claro, ficará “em branco”

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <StatusBar
        barStyle={mode === 'dark' ? 'light-content' : 'dark-content'}
        backgroundColor={statusBg}     // ✅ Android: pinta a status bar “branca/neutra”
        translucent={false}
      />

      {/* ✅ iOS: pinta o fundo do notch/status bar como “branco/neutro” */}
      {topSpacerH > 0 ? <View style={{ height: topSpacerH, backgroundColor: statusBg }} /> : null}

      {/* HERO */}
      <View style={[styles.hero, { paddingHorizontal: sidePad }]}>
        <View style={styles.heroRow}>
          <Pressable
            onPress={() => navigation.goBack()}
            hitSlop={10}
            style={[styles.heroIconBtn, styles.backBtn]} // ✅ desce só a seta
          >
            <Icon name="arrow-back" size={26} color={theme.newText} />
          </Pressable>

          <Text style={styles.heroTitle} numberOfLines={1}>{t('Configurações')}</Text>

          <View style={styles.heroIconBtn} />
        </View>
        <Text style={styles.heroSubtitle} numberOfLines={2}>
          {t('Personalize sua experiência no MyLibrary')}
        </Text>
      </View>

      <ScrollView
        style={styles.container}
        contentContainerStyle={{
          paddingHorizontal: sidePad,
          paddingTop: SPACING.md,
          paddingBottom: Math.max(24, insets.bottom + 24), // ✅ não fica atrás da navegação
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* Anúncios: vídeo premiado = tempo sem anúncios */}
        <AdFreeRewardCard
          colors={{ text: theme.text, subtext: theme.textSecondary, primary: theme.primary, border: theme.border, card: theme.card }}
        />

        {/* Conta */}
        <Section title={t('Conta')} styles={styles}>
          <Card>
            <Row
              icon="person-outline"
              title={profileLabel}
              subtitle={signed ? t('Toque para editar seu perfil') : t('Entre para salvar suas preferências')}
              onPress={() => (signed ? navigation.navigate('Profile') : navigation.navigate('Auth'))}
              trailing={<Chevron />}
            />
          </Card>
        </Section>

        {/* Preferências */}
        <Section title={t('Preferências')} styles={styles}>
          <Card>
            <Row icon="dark-mode" title={t('Tema')} subtitle={labelTheme} onPress={cycleTheme} trailing={<Chevron />} />
            <Divider />

            <Row
              icon="notifications-none"
              title={t('Notificações')}
              subtitle={t('Alertas de pedidos de empréstimo, retornos e amigos')}
              onPress={async () => {
                const next = !notifications;
                setNotifications(next);
                await persist(STORAGE_KEYS.notifications, next);
                log('notifications.toggle →', next);
                await patchPrefs({ notifications: { push: next } });
              }}
              trailing={<Chevron />}
            />
            <Divider />

            <Row
              icon="visibility"
              title={t('Visibilidade da biblioteca')}
              subtitle={libraryVisibility === 'public' ? t('Pública') : libraryVisibility === 'private' ? t('Somente você') : t('Apenas amigos')}
              onPress={async () => {
                const order = ['public', 'friends', 'private'];
                const idx = order.indexOf(libraryVisibility);
                const next = order[(idx + 1) % order.length];
                setLibraryVisibility(next);
                await persist(STORAGE_KEYS.libraryVisibility, next);
                log('visibility.toggle →', next);
                await patchPrefs({ visibilidade_biblioteca: next });
              }}
              trailing={<Chevron />}
            />
            <Divider />

            <Row
              icon="language"
              title={t('Idioma')}
              subtitle={languagePref === 'system'
                ? t('Idioma do aparelho')
                : (languages.find(l => l.code === languagePref)?.label || languagePref)}
              onPress={() => setLangModal(true)}
              trailing={<Chevron />}
            />
          </Card>
        </Section>

        {/* Dados & Sincronização */}
        <Section title={t('Dados e sincronização')} styles={styles}>
          <Card>
            <Row
              icon="speed"
              title={t('Economia de dados')}
              subtitle={dataSaver ? t('Ativado') : t('Desativado')}
              onPress={async () => {
                const next = !dataSaver;
                setDataSaver(next);
                await persist(STORAGE_KEYS.dataSaver, next);
                log('dataSaver.toggle →', next);
              }}
              trailing={<Chevron />}
            />
            <Divider />
            <Row
              icon="backup"
              title={t('Backup automático')}
              subtitle={autoBackup ? t('Ativado') : t('Desativado')}
              onPress={async () => {
                const next = !autoBackup;
                setAutoBackup(next);
                await persist(STORAGE_KEYS.autoBackup, next);
                log('autoBackup.toggle →', next);
              }}
              trailing={<Chevron />}
            />
          </Card>
        </Section>

        {/* Ajuda */}
        <Section title={t('Ajuda')} styles={styles}>
          <Card>
            <Row icon="help-outline" title={t('Central de ajuda')} onPress={() => navigation.navigate('HelpCenterScreen', { returnTo: 'Settings' })} trailing={<Chevron />} />
            <Divider />
            <Row icon="info-outline" title={t('Sobre o app')} onPress={() => navigation.navigate('AboutScreen', { returnTo: 'Settings' })} trailing={<Chevron />} />
            <Divider />
            <Row icon="policy" title={t('Privacidade')} onPress={() => navigation.navigate('PrivacyScreen', { returnTo: 'Settings' })} trailing={<Chevron />} />
            <Divider />
            <Row icon="article" title={t('Termos de uso')} onPress={() => navigation.navigate('TermsScreen', { returnTo: 'Settings' })} trailing={<Chevron />} />
          </Card>
        </Section>

        {/* Conta (Destrutivas) */}
        <Section title={t('Conta')} styles={styles}>
          <Card>
            <Row
              icon="logout"
              title={t('Sair')}
              onPress={() => {
                Alert.alert(
                  t('Sair da conta'),
                  t('Deseja realmente sair?'),
                  [
                    { text: t('Cancelar'), style: 'cancel' },
                    { text: t('Sair'), style: 'destructive', onPress: () => logout(() => navigation.navigate('Login')) },
                  ],
                  { cancelable: true }
                );
              }}
            />

            {signed && (
              <>
                <Divider />
                <Row
                  icon="delete-forever"
                  title={t('Excluir conta')}
                  subtitle={t('Remove permanentemente seus dados')}
                  danger
                  onPress={() => {
                    Alert.alert(t('Excluir conta'), t('Essa ação é permanente e removerá seus dados. Deseja continuar?'), [
                      { text: t('Cancelar'), style: 'cancel' },
                      {
                        text: t('Excluir'),
                        style: 'destructive',
                        onPress: async () => {
                          try {
                            const url = `${API_BASE_URL}/users/id/${userId}`;
                            log('DELETE →', url);
                            const res = await fetch(url, { method: 'DELETE' });
                            const raw = await res.text();
                            log('DELETE ← status=', res.status, 'ok=', res.ok, 'response=', raw);
                            if (!res.ok) throw new Error(raw || 'Falha ao excluir');
                            Alert.alert(t('Conta excluída com sucesso.'));
                          } catch (e) {
                            log('delete error:', e?.message || e);
                            Alert.alert(t('Não foi possível excluir sua conta.'));
                          }
                        }
                      }
                    ]);
                  }}
                />
              </>
            )}
          </Card>
        </Section>

        <View style={{ height: 12 }} />
        <Text style={styles.footerText}>{t('Versão {{version}}', { version: APP_VERSION })} • {Platform.OS === 'android' ? 'Android' : 'iOS'}</Text>
      </ScrollView>

      {/* Seleção de idioma */}
      <Modal visible={langModal} transparent animationType="fade" onRequestClose={() => setLangModal(false)}>
        <Pressable style={styles.langBackdrop} onPress={() => setLangModal(false)}>
          <Pressable style={styles.langSheet} onPress={() => { }}>
            <Text style={styles.langTitle}>{t(t('Idioma'))}</Text>
            {[{ code: 'system', label: t(t('Idioma do aparelho')) }, ...languages].map(opt => {
              const selected = languagePref === opt.code;
              return (
                <Pressable
                  key={opt.code}
                  style={styles.langOption}
                  android_ripple={{ color: '#00000010' }}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  onPress={async () => {
                    setLangModal(false);
                    if (selected) return;
                    log('language →', opt.code);
                    await setAppLanguage(opt.code);
                  }}
                >
                  <Text style={[styles.langOptionText, selected && { fontWeight: '700' }]}>{opt.label}</Text>
                  {selected ? <Icon name="check" size={20} color={theme.text} /> : null}
                </Pressable>
              );
            })}
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

function Section({ title, styles, children }) {
  return (
    <View style={{ marginBottom: 20 }}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

/* ========== STYLES (fim) ========== */
function createStyles(theme, mode, isSmall) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: theme.bg },

    langBackdrop: { flex: 1, backgroundColor: '#00000066', justifyContent: 'center', padding: 24 },
    langSheet: { backgroundColor: theme.card, borderRadius: RADIUS, paddingVertical: 8, elevation: 6 },
    langTitle: { fontSize: 16, fontWeight: '700', color: theme.text, paddingHorizontal: 16, paddingVertical: 12 },
    langOption: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
      paddingHorizontal: 16, paddingVertical: 14,
    },
    langOptionText: { fontSize: 15, color: theme.text },

    hero: {
      backgroundColor: theme.primary,
      paddingTop: 14,            // ✅ agora é fixo (sem insets.top)
      paddingBottom: 14,
      borderBottomWidth: 1,
      borderBottomColor: '#F6E68B',
    },
    heroRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
    heroIconBtn: {
      width: 38, height: 38, borderRadius: 12,
      alignItems: 'center', justifyContent: 'center',
    },
    heroTitle: {
      flex: 1,
      fontSize: isSmall ? 18 : 20,
      fontWeight: '800',
      color: theme.newText,
      textAlign: 'center',
    },
    heroSubtitle: { marginTop: 4, fontSize: 12, color: theme.newText, textAlign: 'center', opacity: 0.9 },

    container: { flex: 1 },

    sectionTitle: {
      fontSize: 13,
      fontWeight: '700',
      color: theme.label,
      textTransform: 'uppercase',
      letterSpacing: 1,
      marginBottom: 8,
    },

    card: {
      backgroundColor: theme.card,
      borderRadius: RADIUS,
      paddingHorizontal: 8,
      paddingVertical: 4,
      elevation: ELEV,
      shadowColor: '#000',
      shadowOpacity: 0.05,
      shadowRadius: 6,
      shadowOffset: { width: 0, height: ELEV },
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.border,
    },

    row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 8, minHeight: 56 },
    iconWrap: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: mode === 'dark' ? '#2A2A2A' : '#F4F5F7',
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.border,
      marginRight: 12,
    },
    backBtn: {
      marginTop: Platform.OS === 'android' ? 6 : 8, // ajuste fino
      transform: [{ translateY: 6 }]
    },
    rowTitle: { fontSize: 16, color: theme.text, fontWeight: '700' },
    rowSubtitle: { fontSize: 12, color: theme.textSecondary, marginTop: 2 },
    trailing: { marginLeft: 10 },
    divider: { height: StyleSheet.hairlineWidth, backgroundColor: theme.border, marginLeft: 56 },
    footerText: { textAlign: 'center', color: theme.label, fontSize: 12 },
  });
}
