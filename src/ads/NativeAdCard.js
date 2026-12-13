// src/ads/NativeAdCard.js
// Card de anúncio padrão do app (mesmo visual dos cards comuns do padrão de design).
//  1. Tenta um anúncio NATIVO (bloco "Nativo avançado").
//  2. Se o nativo falhar, não tiver estoque ou demorar demais, tenta um banner
//     MEDIUM_RECTANGLE (300x250) dentro do mesmo card.
//  3. Se os dois falharem, o card some (não fica "Carregando anúncio…" nem espaço vazio).
// Enquanto carrega, nada é mostrado.
import React, { memo, useContext, useEffect, useRef, useState } from 'react';
import { View, Text, Image, StyleSheet } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import {
  NativeAd,
  NativeAdView,
  NativeAsset,
  NativeAssetType,
  NativeMediaView,
  NativeMediaAspectRatio,
  NativeAdChoicesPlacement,
  BannerAd,
  BannerAdSize,
} from 'react-native-google-mobile-ads';
import { AD_UNITS } from './adUnits';
import { useAdsState, isAdFree } from './adsManager';
import { ThemeContext } from '../../context/ThemeContext';
import { t } from '../i18n';

const NATIVE_TIMEOUT_MS = 12000;

const withTimeout = (promise, ms) =>
  new Promise((resolve, reject) => {
    const id = setTimeout(() => reject(new Error('native-timeout')), ms);
    promise.then(
      (v) => { clearTimeout(id); resolve(v); },
      (e) => { clearTimeout(id); reject(e); },
    );
  });

function NativeAdCard({ style, compact = false }) {
  const ads = useAdsState();
  const { theme } = useContext(ThemeContext);
  const enabled = ads.ready && ads.canRequestAds && !isAdFree();

  // 'loading' | 'native' | 'banner' | 'none'
  const [mode, setMode] = useState('loading');
  const [nativeAd, setNativeAd] = useState(null);
  const adRef = useRef(null);

  useEffect(() => {
    if (!enabled) return undefined;
    let alive = true;

    if (!AD_UNITS.native) {
      setMode(AD_UNITS.banner ? 'banner' : 'none');
      return undefined;
    }

    setMode('loading');
    withTimeout(
      NativeAd.createForAdRequest(AD_UNITS.native, {
        requestNonPersonalizedAdsOnly: ads.npa,
        aspectRatio: NativeMediaAspectRatio.LANDSCAPE,
        adChoicesPlacement: NativeAdChoicesPlacement.TOP_RIGHT,
        startVideoMuted: true,
      }),
      NATIVE_TIMEOUT_MS,
    )
      .then((ad) => {
        if (!alive) { try { ad.destroy(); } catch {} return; }
        adRef.current = ad;
        setNativeAd(ad);
        setMode('native');
      })
      .catch((e) => {
        if (__DEV__) console.log('[AdMob][NativeAdCard] nativo falhou, usando banner:', e?.code || e?.message);
        if (alive) setMode(AD_UNITS.banner ? 'banner' : 'none');
      });

    return () => {
      alive = false;
      try { adRef.current?.destroy(); } catch {}
      adRef.current = null;
    };
  }, [enabled, ads.npa]);

  if (!enabled || mode === 'loading' || mode === 'none') return null;

  const s = makeStyles(theme);

  if (mode === 'banner') {
    return (
      <View style={[s.card, s.bannerCard, style]}>
        <Text style={s.badge}>{t('Publicidade')}</Text>
        <BannerAd
          unitId={AD_UNITS.banner}
          size={compact ? BannerAdSize.LARGE_BANNER : BannerAdSize.MEDIUM_RECTANGLE}
          requestOptions={{ requestNonPersonalizedAdsOnly: ads.npa }}
          onAdFailedToLoad={(e) => {
            if (__DEV__) console.log('[AdMob][NativeAdCard] banner falhou:', e?.code || e?.message);
            setMode('none');
          }}
        />
      </View>
    );
  }

  return (
    <NativeAdView nativeAd={nativeAd} style={[s.card, style]}>
      <Text style={s.badge}>{t('Publicidade')}</Text>

      <View style={s.header}>
        {nativeAd.icon ? (
          <NativeAsset assetType={NativeAssetType.ICON}>
            <Image source={{ uri: nativeAd.icon.url }} style={s.icon} />
          </NativeAsset>
        ) : (
          <View style={[s.icon, s.iconFallback]}>
            <Ionicons name="megaphone-outline" size={20} color={theme.onInk || '#FFFFFF'} />
          </View>
        )}
        <View style={{ flex: 1, minWidth: 0 }}>
          <NativeAsset assetType={NativeAssetType.HEADLINE}>
            <Text style={s.headline} numberOfLines={2}>{nativeAd.headline || t('Publicidade')}</Text>
          </NativeAsset>
          {!!nativeAd.advertiser && (
            <NativeAsset assetType={NativeAssetType.ADVERTISER}>
              <Text style={s.advertiser} numberOfLines={1}>{nativeAd.advertiser}</Text>
            </NativeAsset>
          )}
        </View>
      </View>

      {!compact && <NativeMediaView style={s.media} resizeMode="cover" />}

      {!!nativeAd.body && (
        <NativeAsset assetType={NativeAssetType.BODY}>
          <Text style={s.body} numberOfLines={compact ? 2 : 3}>{nativeAd.body}</Text>
        </NativeAsset>
      )}

      {!!nativeAd.cta && (
        <NativeAsset assetType={NativeAssetType.CTA}>
          <Text style={s.cta} numberOfLines={1}>{nativeAd.cta}</Text>
        </NativeAsset>
      )}
    </NativeAdView>
  );
}

const makeStyles = (th) =>
  StyleSheet.create({
    card: {
      width: '100%',
      backgroundColor: th.surface || th.card,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: th.border,
      padding: 14,
      overflow: 'hidden',
    },
    bannerCard: { alignItems: 'center' },
    badge: {
      alignSelf: 'flex-start',
      backgroundColor: th.surfaceAlt || th.border,
      color: th.textSecondary,
      fontSize: 11,
      fontWeight: '700',
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: 8,
      overflow: 'hidden',
      marginBottom: 10,
    },
    header: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10, paddingRight: 28 },
    icon: { width: 48, height: 48, borderRadius: 12, backgroundColor: th.surfaceAlt || th.border },
    iconFallback: { backgroundColor: th.ink || '#2D3436', alignItems: 'center', justifyContent: 'center' },
    headline: { color: th.text, fontSize: 16, fontWeight: '800' },
    advertiser: { color: th.textSecondary, fontSize: 12, marginTop: 2 },
    media: { width: '100%', height: 180, borderRadius: 12, backgroundColor: th.surfaceAlt || th.border, marginBottom: 10 },
    body: { color: th.textSecondary, fontSize: 13, lineHeight: 18, marginBottom: 10 },
    cta: {
      alignSelf: 'stretch',
      backgroundColor: th.primary,
      color: th.onPrimary || '#111827',
      fontSize: 14,
      fontWeight: '900',
      textAlign: 'center',
      height: 44,
      lineHeight: 44,
      paddingHorizontal: 20,
      borderRadius: 22,
      overflow: 'hidden',
    },
  });

export default memo(NativeAdCard);
