// hooks/useDarkMode.js
// ThemeContext não exporta isDarkMode — exporta apenas `mode` e `theme`.
// Este hook deriva isDarkMode corretamente, igual ao ThemeContext faz internamente.

import { useContext } from 'react';
import { Appearance } from 'react-native';
import { ThemeContext } from '../../context/ThemeContext';

export function useDarkMode() {
  const { mode } = useContext(ThemeContext);
  const systemScheme = Appearance.getColorScheme?.() ?? 'light';
  const effectiveMode = mode === 'system' ? systemScheme : mode;
  return effectiveMode === 'dark';
}