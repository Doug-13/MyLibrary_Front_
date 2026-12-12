// src/i18n/index.js
// Internacionalização do app (pt-BR, en-US, es-ES) com i18next.
//
// Convenção: a CHAVE de tradução é o próprio texto em português.
//   t('Salvar')                        -> "Save" / "Guardar"
//   t('Olá, {{name}}!', { name })      -> "Hi, Douglas!"
// Se um texto ainda não tiver tradução, o app mostra o português (nunca quebra).
// Para traduzir um texto novo: use t('Texto em português') e adicione a mesma
// chave em locales/en.json e locales/es.json.
import i18next from 'i18next';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { NativeModules, Platform } from 'react-native';

import en from './locales/en.json';
import es from './locales/es.json';

export const STORAGE_KEY = 'settings.appLanguage'; // 'system' | 'pt-BR' | 'en-US' | 'es-ES'
export const DEFAULT_LANGUAGE = 'pt-BR';
export const LANGUAGES = [
  { code: 'pt-BR', label: 'Português (Brasil)' },
  { code: 'en-US', label: 'English' },
  { code: 'es-ES', label: 'Español' },
];
const SUPPORTED = LANGUAGES.map(l => l.code);

/** Converte qualquer locale ("en_GB", "es-419", "pt-PT"...) num idioma suportado. */
export function normalizeLanguage(raw) {
  const s = String(raw || '').toLowerCase().replace('_', '-');
  if (s.startsWith('en')) return 'en-US';
  if (s.startsWith('es')) return 'es-ES';
  if (s.startsWith('pt')) return 'pt-BR';
  return null;
}

/** Idioma do aparelho (sem dependência nativa extra). */
export function getDeviceLanguage() {
  const candidates = [];
  try {
    if (Platform.OS === 'ios') {
      const s = NativeModules.SettingsManager?.settings
        || NativeModules.SettingsManager?.getConstants?.()?.settings;
      candidates.push(s?.AppleLanguages?.[0], s?.AppleLocale);
    } else {
      const i18n = NativeModules.I18nManager;
      candidates.push(i18n?.localeIdentifier, i18n?.getConstants?.()?.localeIdentifier);
    }
  } catch { }
  try { candidates.push(Intl.DateTimeFormat().resolvedOptions().locale); } catch { }

  for (const c of candidates) {
    const lang = normalizeLanguage(c);
    if (lang) return lang;
  }
  // Aparelho em outro idioma (francês, alemão...): inglês é a melhor aposta.
  return candidates.some(Boolean) ? 'en-US' : DEFAULT_LANGUAGE;
}

/** Resolve a preferência salva ('system' ou código) no idioma efetivo. */
export function resolveLanguage(pref) {
  if (pref && SUPPORTED.includes(pref)) return pref;
  return getDeviceLanguage();
}

i18next.init({
  resources: {
    'pt-BR': { translation: {} },
    'en-US': { translation: en },
    'es-ES': { translation: es },
  },
  lng: getDeviceLanguage(),
  fallbackLng: false, // sem tradução -> devolve a própria chave (português)
  keySeparator: false, // chaves são frases, podem ter "." e ":"
  nsSeparator: false,
  interpolation: { escapeValue: false },
  returnEmptyString: false,
  returnNull: false,
  initAsync: false,
  compatibilityJSON: 'v4',
});

/** Traduz um texto em português para o idioma atual. */
export function t(key, options) {
  if (key === undefined || key === null || key === '') return key;
  return i18next.t(String(key), options);
}

/** Idioma atual ('pt-BR' | 'en-US' | 'es-ES'). Use em toLocaleDateString etc. */
export function getLanguage() {
  return i18next.language || DEFAULT_LANGUAGE;
}

/** Locale para datas e números (ex.: date.toLocaleDateString(getLocale())). */
export const getLocale = getLanguage;

export async function loadLanguagePref() {
  try {
    const saved = await AsyncStorage.getItem(STORAGE_KEY);
    return saved || 'system';
  } catch {
    return 'system';
  }
}

export async function applyLanguagePref(pref) {
  const lang = resolveLanguage(pref);
  if (lang !== i18next.language) await i18next.changeLanguage(lang);
  try { await AsyncStorage.setItem(STORAGE_KEY, pref || 'system'); } catch { }
  return lang;
}

export default i18next;
