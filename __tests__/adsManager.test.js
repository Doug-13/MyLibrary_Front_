// Testa os limites do intersticial e o "1h sem anúncios" do vídeo premiado.
const mockAd = () => {
  const ad = {
    handlers: {},
    addAdEventListener: jest.fn((type, fn) => {
      (ad.handlers[type] = ad.handlers[type] || []).push(fn);
      return () => {};
    }),
    load: jest.fn(() => (ad.handlers.loaded || []).forEach((f) => f())),
    show: jest.fn(async () => {
      (ad.handlers.earned_reward || []).forEach((f) => f());
      (ad.handlers.closed || []).forEach((f) => f());
    }),
  };
  return ad;
};
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => {}),
}));
jest.mock('react-native-google-mobile-ads', () => {
  const init = { setRequestConfiguration: jest.fn(async () => {}), initialize: jest.fn(async () => {}) };
  return {
    __esModule: true,
    default: () => init,
    AdsConsent: { gatherConsent: jest.fn(async () => ({ canRequestAds: true, status: 'NOT_REQUIRED' })) },
    AdsConsentStatus: { NOT_REQUIRED: 'NOT_REQUIRED', OBTAINED: 'OBTAINED' },
    AdsConsentPrivacyOptionsRequirementStatus: { REQUIRED: 'REQUIRED' },
    AdEventType: { LOADED: 'loaded', ERROR: 'error', CLOSED: 'closed' },
    RewardedAdEventType: { LOADED: 'loaded', EARNED_REWARD: 'earned_reward' },
    MaxAdContentRating: { T: 'T' },
    InterstitialAd: { createForAdRequest: jest.fn(() => mockAd()) },
    RewardedAd: { createForAdRequest: jest.fn(() => mockAd()) },
    TestIds: { ADAPTIVE_BANNER: 'tb', INTERSTITIAL: 'ti', REWARDED: 'tr' },
  };
});

// Timers falsos: o temporizador de "fim do período sem anúncios" não segura o Jest.
jest.useFakeTimers({ doNotFake: ['Date'] });

const ads = require('../src/ads/adsManager');

test('intersticial respeita carência, intervalo de 4 min e máximo por sessão', async () => {
  let now = 1_000_000;
  jest.spyOn(Date, 'now').mockImplementation(() => now);
  await ads.initAds();

  expect(await ads.maybeShowInterstitial('a')).toBe(false); // 1ª ação: carência
  expect(await ads.maybeShowInterstitial('b')).toBe(false); // 2ª ação: carência
  expect(await ads.maybeShowInterstitial('c')).toBe(true);  // 3ª: mostra
  now += 60 * 1000;
  expect(await ads.maybeShowInterstitial('d')).toBe(false); // menos de 4 min depois
  let shown = 1;
  for (let i = 0; i < 6; i++) {
    now += 4 * 60 * 1000 + 1;
    if (await ads.maybeShowInterstitial('x')) shown += 1;
  }
  expect(shown).toBe(4); // máximo 4 por sessão
});

test('vídeo premiado dá 60 min sem anúncios e depois os anúncios voltam', async () => {
  let now = 50_000_000;
  Date.now.mockImplementation(() => now);
  expect(ads.isRewardedReady()).toBe(true);
  expect(await ads.showRewardedForAdFree()).toBe(true);
  expect(ads.isAdFree()).toBe(true);
  now += 59 * 60 * 1000;
  expect(ads.isAdFree()).toBe(true);
  now += 2 * 60 * 1000;
  expect(ads.isAdFree()).toBe(false);
});
