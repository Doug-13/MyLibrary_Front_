// src/ads/AdBanner.js
// Banner único do app. Substitui os <BannerAd ...> espalhados pelas telas.
//  - usa o ID central (adUnits.js) e IDs de teste em debug
//  - respeita o consentimento (personalizado só quando permitido -> paga mais)
//  - BANNER (320x50) vira banner ADAPTATIVO (largura da tela -> eCPM maior)
//  - some quando o usuário ganhou "tempo sem anúncios" ou quando falha ao carregar

import React, { useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { BannerAd, BannerAdSize } from 'react-native-google-mobile-ads';
import { AD_UNITS } from './adUnits';
import { useAdsState, isAdFree } from './adsManager';

export default function AdBanner({ size = BannerAdSize.BANNER, style, onAdLoaded, onAdFailedToLoad }) {
  const ads = useAdsState();
  const [failed, setFailed] = useState(false);

  if (!ads.ready || !ads.canRequestAds || isAdFree() || failed || !AD_UNITS.banner) return null;

  const finalSize = size === BannerAdSize.BANNER ? BannerAdSize.ANCHORED_ADAPTIVE_BANNER : size;

  return (
    <View style={[styles.wrap, style]}>
      <BannerAd
        unitId={AD_UNITS.banner}
        size={finalSize}
        requestOptions={{ requestNonPersonalizedAdsOnly: ads.npa }}
        onAdLoaded={onAdLoaded}
        onAdFailedToLoad={(e) => {
          setFailed(true);
          onAdFailedToLoad?.(e);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', width: '100%' },
});
