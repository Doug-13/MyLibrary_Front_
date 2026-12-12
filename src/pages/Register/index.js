import React, { useState, useContext, useEffect, useRef } from 'react';
import {
  StatusBar,
  ActivityIndicator,
  KeyboardAvoidingView,
  View,
  Text,
  TouchableOpacity,
  TextInput,
  Image,
  StyleSheet,
  Platform,
  ScrollView,
  RefreshControl,
  Alert,
  SafeAreaView,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import Feather from 'react-native-vector-icons/Feather';
import axios from 'axios';
import auth from '@react-native-firebase/auth';

import { AuthContext } from '../../../context/AuthContext.js';
import { API_BASE_URL } from '../../config/api.js';

import { BannerAdSize } from 'react-native-google-mobile-ads';
import AdBanner from '../../ads/AdBanner';
import { attachAuth } from '../../service/api/authHeaders';
import { t } from '../../i18n';

function resolveBaseUrl(url) {
  if (Platform.OS === 'android' && typeof url === 'string') {
    return url.replace('localhost', '10.0.2.2');
  }
  return url;
}

export default function Register() {
  const navigation = useNavigation();
  const ctx = useContext(AuthContext);


  const [userName, setUserName] = useState('');
  const [userMail, setUserMail] = useState('');
  const [userPass, setUserPass] = useState('');
  const [userRePass, setUserRePass] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const resolvedBaseURL = resolveBaseUrl(API_BASE_URL);

  const api = attachAuth(
    axios.create({
      baseURL: resolvedBaseURL,
      timeout: 15000,
    }),
  );

  const toggleShowPassword = () => setShowPassword((v) => !v);

  useEffect(() => {
    console.log('[Register] Montando componente - travando auth');
    try {
      ctx?.lockAuth?.();
    } catch (e) {
      console.log('[Register] Erro ao travar auth:', e);
    }

    return () => {
      console.log('[Register] Desmontando componente - destravando auth');
      try {
        ctx?.unlockAuth?.();
      } catch (e) {
        console.log('[Register] Erro ao destravar auth:', e);
      }
    };
  }, [ctx]);

  const validate = () => {
    const email = userMail.trim();

    if (!userName.trim() || !email || !userPass || !userRePass) {
      Alert.alert(t('Campos obrigatórios'), t('Todos os campos devem ser preenchidos'));
      return false;
    }
    if (userPass !== userRePass) {
      Alert.alert(t('Atenção'), t('A senha e confirmação devem ser iguais'));
      return false;
    }
    if (userPass.length < 6) {
      Alert.alert(t('Atenção'), t('A senha deve ter pelo menos 6 caracteres'));
      return false;
    }
    return true;
  };

  const didShowSuccessRef = useRef(false);

  const newUser = async () => {
    if (!validate()) return;

    const email = userMail.trim();
    const name = userName.trim();

    setLoading(true);
    const t0 = Date.now();
    let createdUser = null;

    try {
      console.log('[REGISTER] Iniciando cadastro', { email, baseURL: resolvedBaseURL });

      if (typeof ctx?.register === 'function') {
        console.log('[REGISTER] Usando ctx.register...');
        createdUser = await ctx.register(email, userPass);
      } else {
        console.log('[REGISTER] Usando Firebase direto...');
        const cred = await auth().createUserWithEmailAndPassword(email, userPass);
        createdUser = cred.user;
      }

      console.log('[REGISTER] Firebase OK', {
        uid: createdUser?.uid,
        email: createdUser?.email,
        ms: Date.now() - t0,
      });

      const userData = {
        idFirebase: createdUser.uid,
        nome_completo: name,
        email,
      };

      console.log('[REGISTER] Salvando no backend...', userData);
      const response = await api.post('/users/register', userData);

      console.log('[REGISTER] Backend OK', {
        status: response.status,
        ms: Date.now() - t0,
      });

      try {
        console.log('[REGISTER] Deslogando para evitar redirecionamento...');
        await auth().signOut();
        console.log('[REGISTER] SignOut OK');
      } catch (signOutErr) {
        console.log('[REGISTER] Erro ao deslogar:', signOutErr?.message);
      }

      if (didShowSuccessRef.current) {
        console.log('[REGISTER] Alert já foi mostrado, ignorando');
        return;
      }
      didShowSuccessRef.current = true;

      const firstName = name.split(' ')[0] || t('Tudo certo');

      console.log('[REGISTER] Mostrando Alert de sucesso');
      Alert.alert(
        t('Tudo certo, {{firstName}}! ✅', { firstName }),
        t('Conta criada com sucesso.\n\nAgora é só entrar com:\n{{email}}', { email }),
        [
          {
            text: t('Ir para o login'),
            onPress: () => {
              console.log('[REGISTER] Usuário confirmou - navegando para Login');
              try {
                ctx?.unlockAuth?.();
              } catch (e) {
                console.log('[REGISTER] Erro ao destravar no onPress:', e);
              }

              navigation.reset({
                index: 0,
                routes: [{ name: 'Login', params: { email } }],
              });
            },
          },
        ],
        { cancelable: false }
      );
    } catch (error) {
      console.log('[REGISTER] ERRO', error?.code, error?.message, error);

      try {
        if (createdUser && !createdUser.isAnonymous) {
          console.log('[REGISTER] Rollback - deletando usuário do Firebase...');
          await createdUser.delete();
          console.log('[REGISTER] Rollback OK');
        }
      } catch (e) {
        console.log('[REGISTER] Rollback falhou:', e?.message || e);
      }

      try {
        await auth().signOut();
      } catch (e) {
        console.log('[REGISTER] SignOut no catch falhou:', e);
      }

      if (error?.code === 'auth/email-already-in-use') {
        Alert.alert(t('Atenção'), t('Este e-mail já está em uso. Por favor, use outro.'));
      } else if (error?.code === 'auth/invalid-email') {
        Alert.alert(t('Atenção'), t('E-mail inválido. Verifique e tente novamente.'));
      } else if (error?.code === 'auth/network-request-failed') {
        Alert.alert(t('Rede'), t('Falha de rede. Verifique sua conexão e tente novamente.'));
      } else {
        Alert.alert(t('Erro'), error?.message || t('Falha ao cadastrar. Tente novamente.'));
      }
    } finally {
      console.log('[REGISTER] Finalizando', { ms: Date.now() - t0 });
      setLoading(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    setUserName('');
    setUserMail('');
    setUserPass('');
    setUserRePass('');
    setRefreshing(false);
  };

  const goBackToLogin = () => {
    console.log('[REGISTER] Voltando para Login');
    try {
      ctx?.unlockAuth?.();
    } catch (e) {
      console.log('[REGISTER] Erro ao destravar no goBack:', e);
    }
    navigation.goBack();
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.background} />
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
          <View style={styles.circleTop} />
          <View style={styles.circleBottom} />

          <View style={styles.heroCard}>
            <View style={styles.brandRow}>
              <Image
                source={require('../../../assets/logo_Preto.png')}
                style={styles.logo}
                resizeMode="contain"
                accessible
                accessibilityLabel={t('Logo do aplicativo')}
              />
            </View>

            <Text style={styles.headline}>{t('Crie sua conta')}</Text>
            <Text style={styles.subtitle}>
              {t('Monte sua biblioteca, acompanhe leituras e participe da comunidade.')}
            </Text>

            <View style={styles.badgesRow}>
              <View style={styles.badge}>
                <Feather name="book-open" size={14} color={COLORS.textPrimary} />
                <Text style={styles.badgeText}>{t('Biblioteca')}</Text>
              </View>

              <View style={styles.badge}>
                <Feather name="users" size={14} color={COLORS.textPrimary} />
                <Text style={styles.badgeText}>{t('Comunidade')}</Text>
              </View>

              <View style={styles.badge}>
                <Feather name="shield" size={14} color={COLORS.textPrimary} />
                <Text style={styles.badgeText}>{t('Seguro')}</Text>
              </View>
            </View>
          </View>

          <View style={styles.adWrap}>
            <AdBanner
              size={BannerAdSize.BANNER}
              onAdLoaded={() => console.log('[AdMob] Register banner loaded')}
              onAdFailedToLoad={(e) => console.log('[AdMob] Register banner failed:', e)}
            />
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>{t('Cadastrar')}</Text>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>{t('Nome')}</Text>
              <View style={styles.inputWrapper}>
                <Feather name="user" size={18} style={styles.inputIcon} />
                <TextInput
                  placeholder={t('Digite seu nome')}
                  placeholderTextColor={COLORS.textSoft}
                  style={styles.input}
                  value={userName}
                  onChangeText={setUserName}
                  returnKeyType="next"
                  accessibilityLabel={t('Campo de nome completo')}
                />
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>{t('E-mail')}</Text>
              <View style={styles.inputWrapper}>
                <Feather name="mail" size={18} style={styles.inputIcon} />
                <TextInput
                  placeholder={t('Digite seu e-mail')}
                  placeholderTextColor={COLORS.textSoft}
                  style={styles.input}
                  value={userMail}
                  onChangeText={setUserMail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  returnKeyType="next"
                  accessibilityLabel={t('Campo de e-mail')}
                />
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>{t('Senha')}</Text>
              <View style={styles.inputWrapper}>
                <Feather name="lock" size={18} style={styles.inputIcon} />
                <TextInput
                  secureTextEntry={!showPassword}
                  placeholder={t('Digite sua senha')}
                  placeholderTextColor={COLORS.textSoft}
                  style={styles.input}
                  value={userPass}
                  onChangeText={setUserPass}
                  returnKeyType="next"
                  accessibilityLabel={t('Campo de senha')}
                />
                <TouchableOpacity
                  onPress={toggleShowPassword}
                  style={styles.trailingIconBtn}
                  accessibilityRole="button"
                  accessibilityLabel={showPassword ? t('Ocultar senha') : t('Mostrar senha')}
                  activeOpacity={0.8}
                >
                  <Feather name={showPassword ? 'eye' : 'eye-off'} size={18} color={COLORS.textSoft} />
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>{t('Confirmação de senha')}</Text>
              <View style={styles.inputWrapper}>
                <Feather name="lock" size={18} style={styles.inputIcon} />
                <TextInput
                  secureTextEntry={!showPassword}
                  placeholder={t('Repita sua senha')}
                  placeholderTextColor={COLORS.textSoft}
                  style={styles.input}
                  value={userRePass}
                  onChangeText={setUserRePass}
                  returnKeyType="done"
                  accessibilityLabel={t('Campo de confirmação de senha')}
                />
              </View>
            </View>

            <TouchableOpacity
              style={[styles.primaryBtn, loading && styles.disabledBtn]}
              onPress={newUser}
              disabled={loading}
              accessibilityRole="button"
              accessibilityLabel={t('Cadastrar')}
              activeOpacity={0.9}
            >
              {loading ? (
                <ActivityIndicator size="small" color={COLORS.textPrimary} />
              ) : (
                <>
                  <Feather name="user-plus" size={18} color={COLORS.textPrimary} style={styles.btnIcon} />
                  <Text style={styles.primaryBtnText}>{t('Cadastrar')}</Text>
                </>
              )}
            </TouchableOpacity>
          </View>

          <View style={styles.footerCard}>
            <TouchableOpacity onPress={goBackToLogin} style={styles.backButton} activeOpacity={0.85}>
              <Feather name="arrow-left" size={15} color={COLORS.secondary} />
              <Text style={styles.linkText}>{t('Já tem conta? Entrar')}</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.footerNoteWrap}>
            <Feather name="shield" size={14} color={COLORS.textSecondary} />
            <Text style={styles.footerNote}>
              {t('Ao continuar, você concorda com os Termos e a Política')}
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const COLORS = {
  primary: '#F3D00F',
  secondary: '#4E8CFF',
  background: '#F8F9FA',
  surface: '#FFFFFF',
  textPrimary: '#2D3436',
  textSecondary: '#636E72',
  textSoft: '#B2BEC3',
  border: '#E0E0E0',
  fieldBackground: '#FAFAFA',
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 28,
  },

  circleTop: {
    position: 'absolute',
    top: -40,
    right: -30,
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: 'rgba(243, 208, 15, 0.16)',
  },

  circleBottom: {
    position: 'absolute',
    bottom: 90,
    left: -40,
    width: 130,
    height: 130,
    borderRadius: 65,
    backgroundColor: 'rgba(78, 140, 255, 0.10)',
  },

  heroCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 24,
    paddingVertical: 24,
    paddingHorizontal: 22,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#EFEFEF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.05,
    shadowRadius: 16,
    elevation: 3,
  },

  brandRow: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },

  logo: {
    width: 120,
    height: 120,
  },

  headline: {
    fontSize: 28,
    fontWeight: '800',
    color: COLORS.textPrimary,
    textAlign: 'center',
    marginBottom: 8,
  },

  subtitle: {
    fontSize: 14,
    lineHeight: 21,
    color: COLORS.textSecondary,
    textAlign: 'center',
    paddingHorizontal: 10,
  },

  badgesRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    flexWrap: 'wrap',
    marginTop: 16,
  },

  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF8D6',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginHorizontal: 4,
    marginVertical: 4,
    borderWidth: 1,
    borderColor: '#F4E38E',
  },

  badgeText: {
    marginLeft: 6,
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },

  adWrap: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    minHeight: 52,
  },

  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: '#EFEFEF',
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  },

  sectionTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: 18,
  },

  inputGroup: {
    marginBottom: 16,
  },

  label: {
    fontSize: 13,
    color: COLORS.textPrimary,
    marginBottom: 8,
    fontWeight: '700',
  },

  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 54,
    backgroundColor: COLORS.fieldBackground,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 16,
    paddingHorizontal: 14,
  },

  inputIcon: {
    marginRight: 10,
    color: COLORS.textSoft,
  },

  input: {
    flex: 1,
    color: COLORS.textPrimary,
    fontSize: 15,
    paddingVertical: 0,
    includeFontPadding: false,
    textAlignVertical: 'center',
  },

  trailingIconBtn: {
    paddingLeft: 10,
    paddingVertical: 6,
  },

  primaryBtn: {
    marginTop: 4,
    backgroundColor: COLORS.primary,
    height: 54,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },

  disabledBtn: {
    opacity: 0.65,
  },

  btnIcon: {
    marginRight: 8,
  },

  primaryBtnText: {
    color: COLORS.textPrimary,
    fontWeight: '800',
    fontSize: 15,
  },

  footerCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    paddingVertical: 16,
    paddingHorizontal: 20,
    marginTop: 14,
    borderWidth: 1,
    borderColor: '#EFEFEF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.03,
    shadowRadius: 10,
    elevation: 2,
    alignItems: 'center',
  },

  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 40,
    paddingHorizontal: 8,
  },

  linkText: {
    marginLeft: 6,
    color: COLORS.secondary,
    fontSize: 14,
    fontWeight: '700',
  },

  footerNoteWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 18,
    paddingHorizontal: 12,
  },

  footerNote: {
    marginLeft: 6,
    textAlign: 'center',
    color: COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 18,
  },
});