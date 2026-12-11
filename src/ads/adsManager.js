// src/ads/adsManager.js
//
// Tudo de anúncios em um lugar:
//  1. Consentimento (UMP do Google) + inicialização do SDK    -> initAds()
//  2. Estado global (pode exibir? personalizado? sem anúncios?) -> useAdsState()
//  3. Intersticial com limite de frequência                     -> maybeShowInterstitial('placement')
//  4. Premiado: assistir vídeo = X minutos sem anúncios          -> showRewardedForAdFree()
//  5. Opções de privacidade (exigido na Europa)                  -> openAdPrivacyOptions()

import { useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import mobileAds, {
  AdsConsent,
  AdsConsentStatus,
  AdsConsentPrivacyOptionsRequirementStatus,
  AdEventType,
  InterstitialAd,
  MaxAdContentRating,
  RewardedAd,
  RewardedAdEventType,
} from 'react-native-google-mobile-ads';
import { AD_UNITS } from './adUnits';

// ───────────────── Configuração de frequência (ajuste à vontade) ─────────────────
const INTERSTITIAL_MIN_INTERVAL_MS = 4 * 60 * 1000; // no mínimo 4 min entre intersticiais
const INTERSTITIAL_MAX_PER_SESSION = 4;             // no máximo 4 por abertura do app
const INTERSTITIAL_GRACE_ACTIONS = 2;               // as 2 primeiras ações da sessão não mostram
export const AD_FREE_MINUTES = 60;                  // recompensa do vídeo premiado

const AD_FREE_KEY = '@ads/adFreeUntil';

// ───────────────── Store simples (sem libs) ─────────────────
let state = {
  ready: false,          // SDK inicializado
  canRequestAds: false,  // consentimento permite pedir anúncios
  npa: true,             // true = só anúncios não personalizados
  adFreeUntil: 0,        // timestamp até quando o usuário está sem anúncios
  privacyOptionsRequired: false,
};
const listeners = new Set();
const setState = (patch) => {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
};
const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function useAdsState() {
  return useSyncExternalStore(subscribe, () => state);
}
export const isAdFree = () => Date.now() < state.adFreeUntil;

// Quando o período sem anúncios acaba, avisa a UI para os banners voltarem.
let adFreeTimer = null;
function setAdFreeUntil(until) {
  setState({ adFreeUntil: until });
  if (adFreeTimer) clearTimeout(adFreeTimer);
  const ms = until - Date.now();
  if (ms > 0) adFreeTimer = setTimeout(() => setState({}), ms + 500);
}

// ───────────────── 1. Consentimento + init ─────────────────
let initPromise = null;

export function initAds() {
  if (initPromise) return initPromise;
  initPromise = (async () => {
    try {
      const saved = Number(await AsyncStorage.getItem(AD_FREE_KEY)) || 0;
      if (saved > Date.now()) setAdFreeUntil(saved);
    } catch {}

    let info = null;
    try {
      // Mostra o formulário de consentimento só onde a lei exige (configurado no AdMob)
      info = await AdsConsent.gatherConsent();
    } catch (e) {
      console.warn('[Ads] consentimento falhou, seguindo com não personalizados', e?.message);
    }

    // Sem resposta do UMP, ainda pedimos anúncios, mas só não personalizados.
    const canRequestAds = info ? !!info.canRequestAds : true;
    let npa = true;
    if (info?.status === AdsConsentStatus.NOT_REQUIRED) {
      npa = false; // fora da Europa/regiões reguladas: personalizado liberado
    } else if (info?.status === AdsConsentStatus.OBTAINED) {
      try {
        const choices = await AdsConsent.getUserChoices();
        npa = !choices.selectPersonalisedAds;
      } catch {}
    }

    try {
      await mobileAds().setRequestConfiguration({
        maxAdContentRating: MaxAdContentRating.T, // app de leitura: sem conteúdo adulto
      });
      await mobileAds().initialize();
    } catch (e) {
      console.warn('[Ads] falha ao inicializar SDK', e?.message);
    }

    setState({
      ready: true,
      canRequestAds,
      npa,
      privacyOptionsRequired:
        info?.privacyOptionsRequirementStatus ===
        AdsConsentPrivacyOptionsRequirementStatus.REQUIRED,
    });

    if (canRequestAds) {
      loadInterstitial();
      loadRewarded();
    }
  })();
  return initPromise;
}

export const requestOptions = () => ({ requestNonPersonalizedAdsOnly: state.npa });

// ───────────────── 3. Intersticial ─────────────────
let interstitial = null;
let interstitialLoaded = false;
let lastInterstitialAt = 0;
let shownThisSession = 0;
let actionsThisSession = 0;

function loadInterstitial() {
  if (!AD_UNITS.interstitial || !state.canRequestAds) return;
  interstitial = InterstitialAd.createForAdRequest(AD_UNITS.interstitial, requestOptions());
  interstitialLoaded = false;
  interstitial.addAdEventListener(AdEventType.LOADED, () => {
    interstitialLoaded = true;
  });
  interstitial.addAdEventListener(AdEventType.ERROR, () => {
    interstitialLoaded = false;
    setTimeout(loadInterstitial, 60 * 1000); // tenta de novo em 1 min
  });
  interstitial.load();
}

/**
 * Chame em pausas naturais (depois de salvar um livro, fechar o leitor, criar desafio...).
 * Só mostra se respeitar os limites de frequência. Retorna uma Promise que resolve
 * quando o anúncio fecha (ou imediatamente, se não mostrou) — dá para navegar depois.
 */
export function maybeShowInterstitial(placement = 'generic') {
  actionsThisSession += 1;
  const now = Date.now();
  const blocked =
    !state.ready ||
    !state.canRequestAds ||
    isAdFree() ||
    !interstitial ||
    !interstitialLoaded ||
    actionsThisSession <= INTERSTITIAL_GRACE_ACTIONS ||
    shownThisSession >= INTERSTITIAL_MAX_PER_SESSION ||
    now - lastInterstitialAt < INTERSTITIAL_MIN_INTERVAL_MS;

  if (blocked) return Promise.resolve(false);

  return new Promise((resolve) => {
    const ad = interstitial;
    const unsub = ad.addAdEventListener(AdEventType.CLOSED, () => {
      unsub();
      loadInterstitial();
      resolve(true);
    });
    lastInterstitialAt = now;
    shownThisSession += 1;
    interstitialLoaded = false;
    if (__DEV__) console.log(`[Ads] intersticial em "${placement}"`);
    ad.show().catch(() => {
      unsub();
      loadInterstitial();
      resolve(false);
    });
  });
}

// ───────────────── 4. Premiado (sem anúncios por X min) ─────────────────
let rewarded = null;
let rewardedLoaded = false;

function loadRewarded() {
  if (!AD_UNITS.rewarded || !state.canRequestAds) return;
  rewarded = RewardedAd.createForAdRequest(AD_UNITS.rewarded, requestOptions());
  rewardedLoaded = false;
  rewarded.addAdEventListener(RewardedAdEventType.LOADED, () => {
    rewardedLoaded = true;
    setState({}); // avisa a UI que o botão pode aparecer
  });
  rewarded.addAdEventListener(AdEventType.ERROR, () => {
    rewardedLoaded = false;
    setTimeout(loadRewarded, 60 * 1000);
  });
  rewarded.load();
}

export const isRewardedReady = () => !!rewarded && rewardedLoaded;

/** Mostra o vídeo premiado. Resolve true se o usuário ganhou a recompensa. */
export function showRewardedForAdFree() {
  if (!isRewardedReady()) return Promise.resolve(false);
  return new Promise((resolve) => {
    const ad = rewarded;
    let earned = false;
    const unsubEarn = ad.addAdEventListener(RewardedAdEventType.EARNED_REWARD, async () => {
      earned = true;
      const until = Math.max(Date.now(), state.adFreeUntil) + AD_FREE_MINUTES * 60 * 1000;
      setAdFreeUntil(until);
      try {
        await AsyncStorage.setItem(AD_FREE_KEY, String(until));
      } catch {}
    });
    const unsubClose = ad.addAdEventListener(AdEventType.CLOSED, () => {
      unsubEarn();
      unsubClose();
      loadRewarded();
      resolve(earned);
    });
    rewardedLoaded = false;
    setState({});
    ad.show().catch(() => {
      unsubEarn();
      unsubClose();
      loadRewarded();
      resolve(false);
    });
  });
}

// ───────────────── 5. Privacidade ─────────────────
export async function openAdPrivacyOptions() {
  try {
    await AdsConsent.showPrivacyOptionsForm();
  } catch (e) {
    console.warn('[Ads] formulário de privacidade indisponível', e?.message);
  }
}
