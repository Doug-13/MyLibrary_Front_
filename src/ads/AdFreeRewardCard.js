// src/ads/AdFreeRewardCard.js
// Cartão "Assista um vídeo e fique 1h sem anúncios" + link de privacidade de anúncios.
// Usado na tela de Configurações.

import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import {
  AD_FREE_MINUTES,
  isRewardedReady,
  openAdPrivacyOptions,
  showRewardedForAdFree,
  useAdsState,
} from './adsManager';
import { t } from '../i18n';

function fmt(ms) {
  const m = Math.max(0, Math.ceil(ms / 60000));
  return m >= 60 ? `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}` : `${m} min`;
}

export default function AdFreeRewardCard({ colors = {} }) {
  const ads = useAdsState();
  const [busy, setBusy] = useState(false);
  const [, tick] = useState(0);

  // atualiza o contador a cada 30s
  useEffect(() => {
    const id = setInterval(() => tick((n) => n + 1), 30000);
    return () => clearInterval(id);
  }, []);

  const remaining = ads.adFreeUntil - Date.now();
  const ready = isRewardedReady();
  const text = colors.text || '#222';
  const sub = colors.subtext || '#666';
  const primary = colors.primary || '#5B4BDB';

  if (!ads.ready) return null;

  return (
    <View style={[styles.card, { borderColor: colors.border || '#ddd', backgroundColor: colors.card || 'transparent' }]}>
      <Text style={[styles.title, { color: text }]}>{t('Navegar sem anúncios')}</Text>
      {remaining > 0 ? (
        <Text style={[styles.desc, { color: sub }]}>{t('Você está sem anúncios por mais {{time}}. 🎉', { time: fmt(remaining) })}</Text>
      ) : (
        <Text style={[styles.desc, { color: sub }]}>
          {t('Assista um vídeo curto e use o app {{minutes}} minutos sem anúncios.', { minutes: AD_FREE_MINUTES })}
        </Text>
      )}

      {ads.canRequestAds && (
        <TouchableOpacity
          disabled={!ready || busy}
          onPress={async () => {
            setBusy(true);
            await showRewardedForAdFree();
            setBusy(false);
          }}
          style={[styles.btn, { backgroundColor: primary, opacity: ready && !busy ? 1 : 0.5 }]}
        >
          {busy ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.btnText}>
              {ready ? (remaining > 0 ? t('Somar +{{minutes}} min', { minutes: AD_FREE_MINUTES }) : t('Assistir vídeo')) : t('Carregando vídeo...')}
            </Text>
          )}
        </TouchableOpacity>
      )}

      {ads.privacyOptionsRequired && (
        <TouchableOpacity onPress={openAdPrivacyOptions} style={styles.link}>
          <Text style={{ color: primary }}>{t('Privacidade dos anúncios')}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 12, padding: 16, marginVertical: 12 },
  title: { fontSize: 16, fontWeight: '700', marginBottom: 4 },
  desc: { fontSize: 14, marginBottom: 12 },
  btn: { borderRadius: 10, paddingVertical: 12, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: '700' },
  link: { marginTop: 12, alignItems: 'center' },
});
