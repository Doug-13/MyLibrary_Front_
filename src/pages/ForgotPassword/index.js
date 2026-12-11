import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  Image,
  ActivityIndicator,
  SafeAreaView,
} from 'react-native';
import { sendPasswordResetEmail } from 'firebase/auth';
import { auth } from '../../firebase/firebase.config.js';
import { useNavigation } from '@react-navigation/native';
import Feather from 'react-native-vector-icons/Feather';

// ✅ AdMob
import { BannerAd, BannerAdSize, TestIds } from 'react-native-google-mobile-ads';

export default function ForgotPassword() {
  const [userMail, setUserEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const navigation = useNavigation();

  // ✅ AdMob
  const adUnitId = __DEV__ ? TestIds.BANNER : 'ca-app-pub-2953229202202425/6587143312';

  function replacePass() {
    if (userMail !== '') {
      setLoading(true);
      sendPasswordResetEmail(auth, userMail)
        .then(() => {
          Alert.alert('E-mail enviado', 'Enviamos instruções de redefinição para o seu e-mail.');
          navigation.goBack();
        })
        .catch((error) => {
          const errorMessage = error?.message || 'Tente novamente.';
          Alert.alert('Ops', 'Algo não deu certo. ' + errorMessage);
        })
        .finally(() => setLoading(false));
    } else {
      Alert.alert('Atenção', 'Informe um e-mail válido para redefinir a senha.');
    }
  }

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
        >
          <View style={styles.circleTop} />
          <View style={styles.circleBottom} />

          {/* Header */}
          <View style={styles.heroCard}>
            <View style={styles.brandRow}>
              <Image
                source={require('../../../assets/logo_Preto.png')}
                style={styles.logo}
                resizeMode="contain"
                accessible
                accessibilityLabel="Logo do aplicativo"
              />
            </View>

            <Text style={styles.headline}>Redefinir senha</Text>
            <Text style={styles.subtitle}>
              Informe seu e-mail para receber as instruções de recuperação da sua conta.
            </Text>

            <View style={styles.badgesRow}>
              <View style={styles.badge}>
                <Feather name="mail" size={14} color={COLORS.textPrimary} />
                <Text style={styles.badgeText}>E-mail</Text>
              </View>

              <View style={styles.badge}>
                <Feather name="shield" size={14} color={COLORS.textPrimary} />
                <Text style={styles.badgeText}>Seguro</Text>
              </View>

              <View style={styles.badge}>
                <Feather name="key" size={14} color={COLORS.textPrimary} />
                <Text style={styles.badgeText}>Recuperação</Text>
              </View>
            </View>
          </View>

          {/* ✅ AdMob */}
          <View style={styles.adWrap}>
            <BannerAd
              unitId={adUnitId}
              size={BannerAdSize.BANNER}
              requestOptions={{ requestNonPersonalizedAdsOnly: true }}
              onAdLoaded={() => console.log('[AdMob] ForgotPassword banner loaded')}
              onAdFailedToLoad={(e) => console.log('[AdMob] ForgotPassword banner failed:', e)}
            />
          </View>

          {/* Card */}
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Recuperar acesso</Text>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>E-mail</Text>

              <View style={styles.inputWrapper}>
                <Feather name="mail" size={18} style={styles.inputIcon} />
                <TextInput
                  placeholder="Digite seu e-mail"
                  placeholderTextColor={COLORS.textSoft}
                  style={styles.input}
                  value={userMail}
                  onChangeText={setUserEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  returnKeyType="done"
                  accessibilityLabel="Campo de e-mail"
                />
              </View>
            </View>

            <TouchableOpacity
              style={[styles.primaryBtn, loading && styles.disabledBtn]}
              onPress={replacePass}
              disabled={loading}
              accessibilityRole="button"
              accessibilityLabel="Enviar instruções por e-mail"
              activeOpacity={0.9}
            >
              {loading ? (
                <ActivityIndicator size="small" color={COLORS.textPrimary} />
              ) : (
                <>
                  <Feather name="send" size={18} color={COLORS.textPrimary} style={styles.btnIcon} />
                  <Text style={styles.primaryBtnText}>Enviar instruções</Text>
                </>
              )}
            </TouchableOpacity>
          </View>

          <View style={styles.footerCard}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => navigation.goBack()}
              activeOpacity={0.85}
            >
              <Feather name="arrow-left" size={15} color={COLORS.secondary} />
              <Text style={styles.linkText}>Voltar para o login</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.footerNoteWrap}>
            <Feather name="info" size={14} color={COLORS.textSecondary} />
            <Text style={styles.footerNote}>
              Verifique também a caixa de spam ou promoções.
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
    marginBottom: 12,
    alignItems: 'center',
    justifyContent: 'center',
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
    marginBottom: 4,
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

  primaryBtn: {
    marginTop: 18,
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