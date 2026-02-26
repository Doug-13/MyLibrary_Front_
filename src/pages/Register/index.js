// Register.js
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

// ✅ AdMob
import { BannerAd, BannerAdSize, TestIds } from 'react-native-google-mobile-ads';

function resolveBaseUrl(url) {
  if (Platform.OS === 'android' && typeof url === 'string') {
    return url.replace('localhost', '10.0.2.2');
  }
  return url;
}

export default function Register() {
  const navigation = useNavigation();
  const ctx = useContext(AuthContext);

  // ✅ AdMob (DEV: TestIds.BANNER | PROD: troque pelo seu Ad Unit real)
  const adUnitId = __DEV__ ? TestIds.BANNER : 'ca-app-pub-2953229202202425/6587143312';

  const [userName, setUserName] = useState('');
  const [userMail, setUserMail] = useState('');
  const [userPass, setUserPass] = useState('');
  const [userRePass, setUserRePass] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const resolvedBaseURL = resolveBaseUrl(API_BASE_URL);

  const api = axios.create({
    baseURL: resolvedBaseURL,
    timeout: 15000,
  });

  const toggleShowPassword = () => setShowPassword((v) => !v);

  // ✅ TRAVA ao entrar na tela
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
      Alert.alert('Campos obrigatórios', 'Todos os campos devem ser preenchidos');
      return false;
    }
    if (userPass !== userRePass) {
      Alert.alert('Atenção', 'A senha e confirmação devem ser iguais');
      return false;
    }
    if (userPass.length < 6) {
      Alert.alert('Atenção', 'A senha deve ter pelo menos 6 caracteres');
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

      // 1) Cria no Firebase (usando função do contexto se disponível)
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

      // 2) Salva no backend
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

      // 3) ✅ DESLOGA IMEDIATAMENTE (antes do Alert)
      // Isso garante que o onAuthStateChanged não vai redirecionar
      try {
        console.log('[REGISTER] Deslogando para evitar redirecionamento...');
        await auth().signOut();
        console.log('[REGISTER] SignOut OK');
      } catch (signOutErr) {
        console.log('[REGISTER] Erro ao deslogar:', signOutErr?.message);
      }

      // 4) Mostra mensagem de sucesso
      if (didShowSuccessRef.current) {
        console.log('[REGISTER] Alert já foi mostrado, ignorando');
        return;
      }
      didShowSuccessRef.current = true;

      const firstName = name.split(' ')[0] || 'Tudo certo';

      console.log('[REGISTER] Mostrando Alert de sucesso');
      Alert.alert(
        `Tudo certo, ${firstName}! ✅`,
        `Conta criada com sucesso.\n\nAgora é só entrar com:\n${email}`,
        [
          {
            text: 'Ir para o login',
            onPress: () => {
              console.log('[REGISTER] Usuário confirmou - navegando para Login');
              // Destrava antes de navegar
              try {
                ctx?.unlockAuth?.();
              } catch (e) {
                console.log('[REGISTER] Erro ao destravar no onPress:', e);
              }

              // Navega para Login com email preenchido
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

      // Rollback: se criou no Firebase mas falhou no backend
      try {
        if (createdUser && !createdUser.isAnonymous) {
          console.log('[REGISTER] Rollback - deletando usuário do Firebase...');
          await createdUser.delete();
          console.log('[REGISTER] Rollback OK');
        }
      } catch (e) {
        console.log('[REGISTER] Rollback falhou:', e?.message || e);
      }

      // Garante que está deslogado
      try {
        await auth().signOut();
      } catch (e) {
        console.log('[REGISTER] SignOut no catch falhou:', e);
      }

      // Mensagens amigáveis
      if (error?.code === 'auth/email-already-in-use') {
        Alert.alert('Atenção', 'Este e-mail já está em uso. Por favor, use outro.');
      } else if (error?.code === 'auth/invalid-email') {
        Alert.alert('Atenção', 'E-mail inválido. Verifique e tente novamente.');
      } else if (error?.code === 'auth/network-request-failed') {
        Alert.alert('Rede', 'Falha de rede. Verifique sua conexão e tente novamente.');
      } else {
        Alert.alert('Erro', error?.message || 'Falha ao cadastrar. Tente novamente.');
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
    // Destrava antes de voltar
    try {
      ctx?.unlockAuth?.();
    } catch (e) {
      console.log('[REGISTER] Erro ao destravar no goBack:', e);
    }
    navigation.goBack();
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: BRAND_BG }}>
      <StatusBar barStyle="dark-content" backgroundColor={BRAND_BG} />
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.brandRow}>
              <Image
                source={require('../../../assets/logo_Preto.png')}
                style={styles.logo}
                resizeMode="contain"
                accessible
                accessibilityLabel="Logo do aplicativo"
              />
            </View>

            {/* ✅ AdMob Banner (logo abaixo do header) */}
            <View style={styles.adWrap}>
              <BannerAd
                unitId={adUnitId}
                size={BannerAdSize.BANNER}
                requestOptions={{ requestNonPersonalizedAdsOnly: true }}
                onAdLoaded={() => console.log('[AdMob] Register banner loaded')}
                onAdFailedToLoad={(e) => console.log('[AdMob] Register banner failed:', e)}
              />
            </View>

            <Text style={styles.headline}>Crie sua conta ✨</Text>
            <Text style={styles.subtitle}>Leve sua biblioteca com você</Text>
          </View>

          {/* Card */}
          <View style={styles.card}>
            {/* Nome */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Nome</Text>
              <View style={styles.inputWrapper}>
                <Feather name="user" size={20} style={styles.inputIcon} />
                <TextInput
                  placeholder="Digite seu nome"
                  placeholderTextColor="#8A8A8A"
                  style={styles.input}
                  value={userName}
                  onChangeText={setUserName}
                  returnKeyType="next"
                  accessibilityLabel="Campo de nome completo"
                />
              </View>
            </View>

            {/* Email */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>E-mail</Text>
              <View style={styles.inputWrapper}>
                <Feather name="mail" size={20} style={styles.inputIcon} />
                <TextInput
                  placeholder="Digite seu e-mail"
                  placeholderTextColor="#8A8A8A"
                  style={styles.input}
                  value={userMail}
                  onChangeText={setUserMail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  returnKeyType="next"
                  accessibilityLabel="Campo de e-mail"
                />
              </View>
            </View>

            {/* Senha */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Senha</Text>
              <View style={styles.inputWrapper}>
                <Feather name="lock" size={20} style={styles.inputIcon} />
                <TextInput
                  secureTextEntry={!showPassword}
                  placeholder="Digite sua senha"
                  placeholderTextColor="#8A8A8A"
                  style={styles.input}
                  value={userPass}
                  onChangeText={setUserPass}
                  returnKeyType="next"
                  accessibilityLabel="Campo de senha"
                />
                <TouchableOpacity
                  onPress={toggleShowPassword}
                  style={styles.trailingIconBtn}
                  accessibilityRole="button"
                  accessibilityLabel={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                >
                  <Feather name={showPassword ? 'eye' : 'eye-off'} size={20} />
                </TouchableOpacity>
              </View>
            </View>

            {/* Confirmar senha */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Confirmação de senha</Text>
              <View style={styles.inputWrapper}>
                <Feather name="lock" size={20} style={styles.inputIcon} />
                <TextInput
                  secureTextEntry={!showPassword}
                  placeholder="Repita sua senha"
                  placeholderTextColor="#8A8A8A"
                  style={styles.input}
                  value={userRePass}
                  onChangeText={setUserRePass}
                  returnKeyType="done"
                  accessibilityLabel="Campo de confirmação de senha"
                />
              </View>
            </View>

            {/* Botão */}
            <TouchableOpacity
              style={[styles.primaryBtn, loading && styles.disabledBtn]}
              onPress={newUser}
              disabled={loading}
              accessibilityRole="button"
              accessibilityLabel="Cadastrar"
            >
              {loading ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <>
                  <Feather name="user-plus" size={18} color="#fff" style={styles.btnIcon} />
                  <Text style={styles.primaryBtnText}>Cadastrar</Text>
                </>
              )}
            </TouchableOpacity>

            {/* Link voltar */}
            <View style={styles.linksRow}>
              <TouchableOpacity onPress={goBackToLogin}>
                <Text style={styles.linkText}>Já tem conta? Entrar</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Rodapé */}
          <Text style={styles.footerNote}>
            Ao continuar, você concorda com os Termos e a Política
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/** Paleta e estilos */
const BRAND_BG = '#a1faf3ff';
const TEXT_PRIMARY = '#111111';
const TEXT_SECONDARY = '#555';
const SURFACE = '#FFFFFF';
const BORDER = '#E8E8E8';
const FIELD_BG = '#F7F7F7';

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: BRAND_BG },
  scrollContent: { flexGrow: 1, paddingHorizontal: 20, paddingBottom: 24 },

  header: { paddingTop: 16, alignItems: 'center' },
  brandRow: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  logo: { width: 220, height: 120, borderRadius: 16 },

  // ✅ AdMob wrapper
  adWrap: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
    marginBottom: 8,
  },

  headline: { fontSize: 24, fontWeight: '700', color: TEXT_PRIMARY, marginTop: 4 },
  subtitle: { fontSize: 14, color: TEXT_SECONDARY, marginTop: 4 },

  card: {
    backgroundColor: SURFACE,
    marginTop: 16,
    borderRadius: 20,
    padding: 16,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 5,
  },

  inputGroup: { marginTop: 14 },
  label: { fontSize: 14, color: TEXT_PRIMARY, marginBottom: 8, fontWeight: '600' },

  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: FIELD_BG,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 14,
    paddingHorizontal: 12,
    height: 48,
  },
  inputIcon: { marginRight: 8, color: '#444' },
  input: { flex: 1, color: TEXT_PRIMARY, fontSize: 16 },

  trailingIconBtn: { padding: 6, marginLeft: 8 },

  primaryBtn: {
    marginTop: 18,
    backgroundColor: '#111111',
    height: 50,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  disabledBtn: { opacity: 0.6 },
  btnIcon: { marginRight: 8 },
  primaryBtnText: { color: '#fff', fontWeight: '700' },

  linksRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 16,
  },
  linkText: {
    color: TEXT_PRIMARY,
    textDecorationLine: 'underline',
    fontSize: 14,
  },

  footerNote: {
    textAlign: 'center',
    color: TEXT_SECONDARY,
    fontSize: 12,
    marginTop: 18,
  },
});
