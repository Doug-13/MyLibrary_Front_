// src/ads/adUnits.js
// IDs de bloco de anúncio do AdMob, num lugar só.
// Em desenvolvimento usamos sempre os IDs de teste do Google (clicar em anúncio real
// durante testes pode suspender a conta AdMob).
//
// Crie os blocos "Intersticial", "Premiado" e "Nativo avançado" em admob.google.com > Apps > Bibliotech >
// Blocos de anúncios, e cole os IDs abaixo. Enquanto estiverem vazios, esses formatos
// simplesmente não aparecem em produção.

import { TestIds } from 'react-native-google-mobile-ads';

const PROD = {
  banner: 'ca-app-pub-2953229202202425/9006015685',  // bloco "Banner"
  interstitial: 'ca-app-pub-2953229202202425/9524826050', // bloco Intersticial
  rewarded: 'ca-app-pub-2953229202202425/8211744389',     // bloco Premiado
  // Anúncio nativo (MainScreen). Precisa de um bloco do tipo "Nativo avançado";
  // o ID do banner NÃO serve para nativo.
  native: 'ca-app-pub-2953229202202425/6587143312', // bloco "Bibliotech" (Nativo avançado)
};

export const AD_UNITS = __DEV__
  ? {
      banner: TestIds.ADAPTIVE_BANNER,
      interstitial: TestIds.INTERSTITIAL,
      rewarded: TestIds.REWARDED,
      native: TestIds.NATIVE,
    }
  : PROD;
