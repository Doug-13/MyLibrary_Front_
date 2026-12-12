// src/pages/InviteFriends/index.js
//
// "Convide amigos": mostra o código do usuário, compartilha pelo WhatsApp/etc.
// e permite resgatar o código de quem convidou (nos primeiros 30 dias).
import React, { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Share,
  ScrollView,
  Pressable,
  StatusBar,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';

import { AuthContext } from '../../../context/AuthContext.js';
import { ThemeContext } from '../../../context/ThemeContext.js';
import { API_BASE_URL } from '../../config/api.js';
import CelebrationModal from '../../components/CelebrationModal';
import { track } from '../../service/analytics';
import { t as tr } from '../../i18n';

const ON_PRIMARY = '#111827';

export async function redeemInviteCode(userMongoId, code) {
  const res = await fetch(`${API_BASE_URL}/engagement/${encodeURIComponent(userMongoId)}/referral/redeem`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = Array.isArray(json?.message) ? json.message[0] : json?.message;
    throw new Error(msg || tr('Não foi possível usar o código.'));
  }
  track('referral_redeemed');
  return json;
}

export default function InviteFriends() {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { userMongoId, setTimeStamp } = useContext(AuthContext);
  const { theme } = useContext(ThemeContext);
  const styles = useMemo(() => mk(theme), [theme]);

  const [info, setInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [code, setCode] = useState('');
  const [redeeming, setRedeeming] = useState(false);
  const [redeemMsg, setRedeemMsg] = useState('');
  const [celebrate, setCelebrate] = useState(null);

  const load = useCallback(async () => {
    if (!userMongoId) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_BASE_URL}/engagement/${encodeURIComponent(userMongoId)}/referral`);
      if (!res.ok) throw new Error(`Erro ${res.status}`);
      setInfo(await res.json());
    } catch (e) {
      setError(tr('Não foi possível carregar seu convite. Puxe para tentar de novo.'));
    } finally {
      setLoading(false);
    }
  }, [userMongoId]);

  useEffect(() => {
    load();
  }, [load]);

  const share = useCallback(async () => {
    if (!info?.shareText) return;
    try {
      const r = await Share.share({ message: info.shareText });
      track('invite_shared', { action: r?.action || '' });
    } catch { }
  }, [info]);

  const redeem = useCallback(async () => {
    if (!code.trim() || redeeming) return;
    setRedeeming(true);
    setRedeemMsg('');
    try {
      const out = await redeemInviteCode(userMongoId, code);
      setCelebrate({
        emoji: '🤝',
        title: tr('Convite aceito!'),
        message: tr('Você e {{name}} agora se seguem. +{{xp}} XP', { name: String(out?.inviter?.nome_completo || tr('seu amigo')).split(' ')[0], xp: out?.xp || 25 }),
      });
      setCode('');
      setTimeStamp?.(String(Date.now()));
      load();
    } catch (e) {
      setRedeemMsg(e?.message || tr('Código inválido.'));
    } finally {
      setRedeeming(false);
    }
  }, [code, redeeming, userMongoId, load, setTimeStamp]);

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <StatusBar barStyle={theme.dark ? 'light-content' : 'dark-content'} />
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={10}>
          <Ionicons name="arrow-back" size={24} color={ON_PRIMARY} />
        </Pressable>
        <Text style={styles.headerTitle}>{tr('Convide amigos')}</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
        <Text style={styles.hero}>🎁</Text>
        <Text style={styles.title}>{tr('Ler é melhor com amigos')}</Text>
        <Text style={styles.sub}>
          {tr('Cada amigo que entrar com seu código vale')} <Text style={styles.bold}>+{info?.rewardInviter ?? 50} XP</Text> {tr('para você e')}{' '}
          <Text style={styles.bold}>+{info?.rewardInvited ?? 25} XP</Text> {tr('para ele. Vocês passam a se seguir na hora.')}
        </Text>

        {loading ? (
          <ActivityIndicator color={theme.primary} style={{ marginTop: 24 }} />
        ) : error ? (
          <TouchableOpacity onPress={load}>
            <Text style={[styles.sub, { color: theme.error || '#B91C1C', marginTop: 16 }]}>{error}</Text>
          </TouchableOpacity>
        ) : (
          <>
            <View style={styles.codeBox}>
              <Text style={styles.codeLabel}>{tr('Seu código')}</Text>
              <Text style={styles.code} selectable>
                {info?.code}
              </Text>
            </View>

            <TouchableOpacity style={styles.primary} onPress={share}>
              <Ionicons name="share-social" size={18} color={ON_PRIMARY} />
              <Text style={styles.primaryTxt}>{tr('Compartilhar convite')}</Text>
            </TouchableOpacity>

            <Text style={styles.count}>
              {info?.count
                ? (info.count === 1 ? tr('🙌 1 amigo entrou com seu convite') : tr('🙌 {{count}} amigos entraram com seu convite', { count: info.count }))
                : tr('Nenhum amigo entrou ainda. Que tal mandar no grupo da família?')}
            </Text>

            {info?.canRedeem && (
              <View style={styles.redeemBox}>
                <Text style={styles.redeemTitle}>{tr('Alguém te convidou?')}</Text>
                <Text style={styles.sub}>{tr('Digite o código para ganhar {{xp}} XP.', { xp: info?.rewardInvited ?? 25 })}</Text>
                <View style={styles.redeemRow}>
                  <TextInput
                    value={code}
                    onChangeText={(v) => setCode(v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8))}
                    placeholder={tr('Ex.: K7M2QX')}
                    placeholderTextColor={theme.label}
                    autoCapitalize="characters"
                    style={styles.input}
                  />
                  <TouchableOpacity style={styles.redeemBtn} onPress={redeem} disabled={redeeming || !code}>
                    {redeeming ? <ActivityIndicator color={ON_PRIMARY} /> : <Text style={styles.primaryTxt}>{tr('Usar')}</Text>}
                  </TouchableOpacity>
                </View>
                {!!redeemMsg && <Text style={{ color: theme.error || '#B91C1C', marginTop: 6 }}>{redeemMsg}</Text>}
              </View>
            )}
          </>
        )}
      </ScrollView>

      <CelebrationModal visible={!!celebrate} theme={theme} {...(celebrate || {})} onClose={() => setCelebrate(null)} />
    </SafeAreaView>
  );
}

function mk(t) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: t.bg },
    header: {
      backgroundColor: t.primary,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingBottom: 12,
    },
    headerTitle: { fontSize: 18, fontWeight: '900', color: ON_PRIMARY },
    hero: { fontSize: 64, textAlign: 'center' },
    title: { fontSize: 24, fontWeight: '900', color: t.text, textAlign: 'center', marginTop: 4 },
    sub: { fontSize: 14, color: t.textSecondary, textAlign: 'center', marginTop: 8, lineHeight: 20 },
    bold: { fontWeight: '900', color: t.text },
    codeBox: {
      marginTop: 24,
      borderWidth: 2,
      borderStyle: 'dashed',
      borderColor: t.primary,
      borderRadius: 16,
      padding: 16,
      alignItems: 'center',
      backgroundColor: t.card,
    },
    codeLabel: { color: t.textSecondary, fontSize: 12, fontWeight: '700' },
    code: { color: t.text, fontSize: 34, fontWeight: '900', letterSpacing: 6, marginTop: 4 },
    primary: {
      marginTop: 16,
      backgroundColor: t.primary,
      borderRadius: 14,
      paddingVertical: 14,
      flexDirection: 'row',
      justifyContent: 'center',
      alignItems: 'center',
      gap: 8,
    },
    primaryTxt: { color: ON_PRIMARY, fontWeight: '900', fontSize: 16 },
    count: { marginTop: 14, textAlign: 'center', color: t.text, fontWeight: '700' },
    redeemBox: { marginTop: 28, borderTopWidth: 1, borderTopColor: t.border, paddingTop: 20 },
    redeemTitle: { fontSize: 16, fontWeight: '900', color: t.text, textAlign: 'center' },
    redeemRow: { flexDirection: 'row', gap: 10, marginTop: 12 },
    input: {
      flex: 1,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: 12,
      paddingHorizontal: 12,
      fontSize: 18,
      letterSpacing: 3,
      color: t.text,
      backgroundColor: t.card,
    },
    redeemBtn: { backgroundColor: t.primary, borderRadius: 12, paddingHorizontal: 18, justifyContent: 'center' },
  });
}
