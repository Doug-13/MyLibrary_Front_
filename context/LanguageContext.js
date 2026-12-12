// context/LanguageContext.js
import React, { createContext, useCallback, useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';
import i18next, { applyLanguagePref, getLanguage, loadLanguagePref, LANGUAGES } from '../src/i18n';

export const LanguageContext = createContext({
  language: 'pt-BR', // idioma efetivo
  preference: 'system', // 'system' | 'pt-BR' | 'en-US' | 'es-ES'
  languages: LANGUAGES,
  setLanguage: async (_pref) => { },
});

export function LanguageProvider({ children }) {
  const [language, setLang] = useState(getLanguage());
  const [preference, setPreference] = useState('system');

  useEffect(() => {
    const onChange = lng => setLang(lng);
    i18next.on('languageChanged', onChange);
    (async () => {
      const pref = await loadLanguagePref();
      setPreference(pref);
      await applyLanguagePref(pref);
    })();
    return () => i18next.off('languageChanged', onChange);
  }, []);

  // Se a preferência for "idioma do aparelho", reavalia ao voltar para o app.
  useEffect(() => {
    if (preference !== 'system') return undefined;
    const sub = AppState.addEventListener('change', s => {
      if (s === 'active') applyLanguagePref('system');
    });
    return () => sub?.remove?.();
  }, [preference]);

  const setLanguage = useCallback(async (pref) => {
    setPreference(pref);
    return applyLanguagePref(pref);
  }, []);

  const value = useMemo(
    () => ({ language, preference, languages: LANGUAGES, setLanguage }),
    [language, preference, setLanguage],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export default LanguageProvider;
