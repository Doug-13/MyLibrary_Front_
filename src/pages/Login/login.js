import React, { useEffect, useState, useContext, useRef } from 'react';
import {
  StatusBar,
  ActivityIndicator,
  View,
  Text,
  TouchableOpacity,
  TextInput,
  Image,
  StyleSheet,
  Platform,
  ScrollView,
  RefreshControl,
  SafeAreaView,
  Alert,
  KeyboardAvoidingView,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { AuthContext } from '../../../context/AuthContext.js';
import Feather from 'react-native-vector-icons/Feather';

import { statusCodes } from '@react-native-google-signin/google-signin';
import { t as tr } from '../../i18n';

export default function Login() {
  const navigation = useNavigation();
  const route      = useRoute();
  const { signIn, signInWithGoogle, loading } = useContext(AuthContext);
  const [googleBusy, setGoogleBusy] = useState(false);

  const [userMail,     setUserMail]     = useState('');
  const [userPass,     setUserPass]     = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [refreshing,   setRefreshing]   = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [focusedField, setFocusedField] = useState(null);

  const passRef            = useRef(null);
  const didShowRegisterMsg = useRef(false);

  useEffect(() => {
    const p = route?.params;
    if (p?.justRegistered && !didShowRegisterMsg.current) {
      didShowRegisterMsg.current = true;
      const firstName = (p?.firstName || tr('Tudo certo')).trim();
      const email     = (p?.email || '').trim();
      if (email) setUserMail(email);
      Alert.alert(
        tr('Tudo certo, {{firstName}}! ✅', { firstName }),
        tr('Conta criada com sucesso.\n\nAgora é só entrar com:\n{{email}}', { email }),
        [{ text: 'OK' }],
      );
      navigation.setParams({ justRegistered: false });
    }
  }, [route?.params, navigation]);

  const handleSignIn = async () => {
    if (!userMail || !userPass) {
      setErrorMessage(tr('Preencha e-mail e senha para continuar.'));
      return;
    }
    try {
      await signIn(userMail, userPass);
      setErrorMessage('');
    } catch (error) {
      const map = {
        'auth/invalid-email':      tr('E-mail inválido.'),
        'auth/user-not-found':     tr('Usuário não encontrado.'),
        'auth/wrong-password':     tr('Senha incorreta.'),
        'auth/invalid-credential': tr('Credenciais inválidas.'),
      };
      setErrorMessage(map[error?.code] || tr('Erro inesperado. Tente novamente.'));
    }
  };

  async function googleSignIn() {
    if (googleBusy) return;
    setErrorMessage('');
    setGoogleBusy(true);
    try {
      // O AuthContext (onAuthStateChanged) cuida de criar/buscar o usuário no back e navegar.
      await signInWithGoogle();
    } catch (error) {
      const code = String(error?.code ?? '');
      console.log('[Login] Google sign-in erro:', code, error?.message);
      if (code === statusCodes.SIGN_IN_CANCELLED) return;
      if (code === statusCodes.IN_PROGRESS) return;
      if (code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
        setErrorMessage(tr('Atualize o Google Play Services.'));
      } else if (code === '10' || /DEVELOPER_ERROR/i.test(error?.message || '')) {
        // 10 = DEVELOPER_ERROR: SHA-1 do app não cadastrado no Firebase ou webClientId errado.
        setErrorMessage(tr('Login com Google não configurado para esta versão do app (erro 10).'));
      } else if (code === '7' || code === 'auth/network-request-failed') {
        setErrorMessage(tr('Sem conexão. Tente novamente.'));
      } else {
        setErrorMessage(tr('Falha ao entrar com Google') + (code ? ` (${code})` : '') + '.');
      }
    } finally {
      setGoogleBusy(false);
    }
  }

  const onRefresh = () => {
    setRefreshing(true);
    setUserMail('');
    setUserPass('');
    setErrorMessage('');
    setTimeout(() => setRefreshing(false), 500);
  };

  const isFocused = field => focusedField === field;

  // ── Conteúdo interno reutilizado ────────────────────────────────────────
  const content = (
    <ScrollView
      contentContainerStyle={styles.scroll}
      keyboardShouldPersistTaps="always"
      keyboardDismissMode="none"
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor="#2D3436"
          colors={['#2D3436']}
        />
      }
    >
      {/* Círculos decorativos */}
      <View style={styles.circleTop} />
      <View style={styles.circleBottom} />

      {/* ── Hero ─────────────────────────────────────────────────────── */}
      <View style={styles.heroCard}>
        <View style={styles.logoWrap}>
          <Image
            source={require('../../../assets/logo_Preto.png')}
            style={styles.logo}
            resizeMode="contain"
            accessibilityLabel="Logo"
          />
        </View>
        <View style={styles.headingWrap}>
          <Text style={styles.heading}>{tr('Bem-vindo! 👋')}</Text>
          <Text style={styles.subheading}>
            {tr('Entre na sua conta para continuar sua jornada de leitura.')}
          </Text>
        </View>
      </View>

      {/* ── Formulário ───────────────────────────────────────────────── */}
      <View style={styles.formCard}>

        {/* E-mail */}
        <View style={styles.fieldWrap}>
          <Text style={styles.fieldLabel}>{tr('E-mail')}</Text>
          <View style={[styles.inputBox, isFocused('mail') && styles.inputBoxFocused]}>
            <Feather
              name="mail"
              size={17}
              color={isFocused('mail') ? '#2D3436' : '#B2BEC3'}
              style={styles.fieldIcon}
            />
            <TextInput
              style={styles.textInput}
              placeholder="seu@email.com"
              placeholderTextColor="#B2BEC3"
              value={userMail}
              onChangeText={t => { setUserMail(t); setErrorMessage(''); }}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="next"
              keyboardAppearance="light"
              onFocus={() => setFocusedField('mail')}
              onBlur={() => setFocusedField(null)}
              onSubmitEditing={() => passRef.current?.focus()}
              blurOnSubmit={false}
              underlineColorAndroid="transparent"
              textContentType="emailAddress"
            />
          </View>
        </View>

        {/* Senha */}
        <View style={styles.fieldWrap}>
          <View style={styles.labelRow}>
            <Text style={styles.fieldLabel}>{tr('Senha')}</Text>
            <TouchableOpacity
              onPress={() => navigation.navigate('ForgotPassword')}
              hitSlop={8}
              activeOpacity={0.8}
            >
              <Text style={styles.forgotLink}>{tr('Esqueci a senha')}</Text>
            </TouchableOpacity>
          </View>
          <View style={[styles.inputBox, isFocused('pass') && styles.inputBoxFocused]}>
            <Feather
              name="lock"
              size={17}
              color={isFocused('pass') ? '#2D3436' : '#B2BEC3'}
              style={styles.fieldIcon}
            />
            <TextInput
              ref={passRef}
              style={styles.textInput}
              placeholder="••••••••"
              placeholderTextColor="#B2BEC3"
              secureTextEntry={!showPassword}
              value={userPass}
              onChangeText={t => { setUserPass(t); setErrorMessage(''); }}
              returnKeyType="done"
              keyboardAppearance="light"
              onFocus={() => setFocusedField('pass')}
              onBlur={() => setFocusedField(null)}
              onSubmitEditing={handleSignIn}
              blurOnSubmit={false}
              underlineColorAndroid="transparent"
              textContentType="password"
            />
            <TouchableOpacity
              onPress={() => setShowPassword(v => !v)}
              hitSlop={8}
              style={styles.eyeBtn}
              activeOpacity={0.8}
            >
              <Feather
                name={showPassword ? 'eye' : 'eye-off'}
                size={17}
                color="#B2BEC3"
              />
            </TouchableOpacity>
          </View>
        </View>

        {/* Erro */}
        {!!errorMessage && (
          <View style={styles.errorBox}>
            <Feather name="alert-circle" size={14} color="#DC3545" />
            <Text style={styles.errorText}>{errorMessage}</Text>
          </View>
        )}

        {/* Botão entrar */}
        <TouchableOpacity
          style={[styles.btnPrimary, loading && styles.btnDisabled]}
          onPress={handleSignIn}
          disabled={loading}
          activeOpacity={0.9}
        >
          {loading ? (
            <ActivityIndicator size="small" color="#2D3436" />
          ) : (
            <>
              <Text style={styles.btnPrimaryText}>{tr('Entrar')}</Text>
              <Feather name="arrow-right" size={18} color="#2D3436" />
            </>
          )}
        </TouchableOpacity>

        {/* Divisor */}
        <View style={styles.dividerRow}>
          <View style={styles.dividerLine} />
          <Text style={styles.dividerText}>{tr('ou')}</Text>
          <View style={styles.dividerLine} />
        </View>

        {/* Botão Google */}
        <TouchableOpacity
          style={[styles.btnGoogle, (loading || googleBusy) && styles.btnDisabled]}
          onPress={googleSignIn}
          disabled={loading || googleBusy}
          activeOpacity={0.9}
          accessibilityRole="button"
          accessibilityLabel={tr('Entrar com Google')}
        >
          {googleBusy ? (
            <ActivityIndicator size="small" color="#2D3436" />
          ) : (
            <>
              <View style={styles.googleBadge}>
                <Text style={styles.googleBadgeText}>G</Text>
              </View>
              <Text style={styles.btnGoogleText}>{tr('Entrar com Google')}</Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      {/* ── Rodapé ───────────────────────────────────────────────────── */}
      <View style={styles.footer}>
        <Text style={styles.footerText}>{tr('Ainda não tem conta?')} </Text>
        <TouchableOpacity
          onPress={() => navigation.navigate('Register')}
          hitSlop={8}
          activeOpacity={0.8}
        >
          <Text style={styles.footerLink}>{tr('Criar conta')}</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.legalBox}>
        <Feather name="shield" size={13} color="#BBBBBB" />
        <Text style={styles.legal}>{tr('Seus dados estão protegidos com criptografia')}</Text>
      </View>
    </ScrollView>
  );

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" backgroundColor="#F8F9FA" translucent={false} />

      {/*
        iOS  → KeyboardAvoidingView com behavior="padding" funciona bem
        Android → KAV causa conflito com ScrollView; usamos só o ScrollView
      */}
      {Platform.OS === 'ios' ? (
        <KeyboardAvoidingView
          style={styles.flex}
          behavior="padding"
          keyboardVerticalOffset={0}
        >
          {content}
        </KeyboardAvoidingView>
      ) : (
        <View style={styles.flex}>
          {content}
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  // Google
  dividerRow: { flexDirection: 'row', alignItems: 'center', marginVertical: 16 },
  dividerLine: { flex: 1, height: 1, backgroundColor: '#EEEEEE' },
  dividerText: { marginHorizontal: 10, fontSize: 12, fontWeight: '700', color: '#B2BEC3' },
  btnGoogle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 52,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#E0E0E0',
    backgroundColor: '#FFFFFF',
  },
  googleBadge: {
    width: 22, height: 22, borderRadius: 11,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#F1F3F4', marginRight: 10,
  },
  googleBadgeText: { fontWeight: '800', color: '#4285F4', fontSize: 13 },
  btnGoogleText: { fontSize: 15, fontWeight: '700', color: '#2D3436' },

  safe:  { flex: 1, backgroundColor: '#F8F9FA' },
  flex:  { flex: 1 },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 40,
  },

  // Decoração
  circleTop: {
    position: 'absolute',
    top: -40, right: -30,
    width: 160, height: 160,
    borderRadius: 80,
    backgroundColor: 'rgba(243,208,15,0.14)',
  },
  circleBottom: {
    position: 'absolute',
    bottom: 90, left: -40,
    width: 130, height: 130,
    borderRadius: 65,
    backgroundColor: 'rgba(78,140,255,0.09)',
  },

  // Hero
  heroCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    paddingVertical: 26,
    paddingHorizontal: 22,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#EFEFEF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 12,
    elevation: 2,
  },
  logoWrap: { alignItems: 'center', marginBottom: 16 },
  logo: { width: 120, height: 120 },
  headingWrap: { alignItems: 'center' },
  heading: {
    fontSize: 26,
    fontWeight: '800',
    color: '#2D3436',
    textAlign: 'center',
    marginBottom: 8,
    letterSpacing: -0.3,
  },
  subheading: {
    fontSize: 14,
    lineHeight: 21,
    color: '#9E9E9E',
    textAlign: 'center',
    paddingHorizontal: 8,
  },

  // Formulário
  formCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: '#EFEFEF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 12,
    elevation: 2,
  },
  fieldWrap: { marginBottom: 16 },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#2D3436',
    marginBottom: 8,
  },
  forgotLink: {
    fontSize: 12,
    fontWeight: '700',
    color: '#4E8CFF',
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 52,
    borderWidth: 1.5,
    borderColor: '#EEEEEE',
    borderRadius: 14,
    backgroundColor: '#FAFAFA',
    paddingHorizontal: 14,
  },
  inputBoxFocused: {
    borderColor: '#F3D00F',
    backgroundColor: '#FFFFFF',
  },
  fieldIcon: { marginRight: 10 },
  textInput: {
    flex: 1,
    fontSize: 15,
    color: '#2D3436',
    paddingVertical: 0,
    includeFontPadding: false,    // ← Android: remove padding interno
    textAlignVertical: 'center',  // ← Android: centraliza verticalmente
  },
  eyeBtn: { padding: 6, marginLeft: 4 },

  // Erro
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFF3F3',
    borderWidth: 1,
    borderColor: '#F6C7C7',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 14,
  },
  errorText: {
    flex: 1,
    fontSize: 13,
    color: '#DC3545',
    lineHeight: 18,
    marginLeft: 6,
  },

  // Botão
  btnPrimary: {
    height: 52,
    borderRadius: 14,
    backgroundColor: '#F3D00F',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  btnDisabled: { opacity: 0.65 },
  btnPrimaryText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#2D3436',
  },

  // Rodapé
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 22,
  },
  footerText: { fontSize: 14, color: '#9E9E9E' },
  footerLink: { fontSize: 14, fontWeight: '800', color: '#4E8CFF' },

  legalBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 14,
    paddingHorizontal: 20,
  },
  legal: { fontSize: 12, color: '#CCCCCC', textAlign: 'center' },
});