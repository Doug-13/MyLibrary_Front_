// src/pages/Theme/paperTheme.js
import { MD3LightTheme, MD3DarkTheme } from 'react-native-paper';
import { Platform } from 'react-native';
import { LightTheme, DarkTheme } from './index';

// ---- shim de fontes MD2 (regular/medium/light/thin) ----
const legacyFonts = {
  regular: {
    fontFamily: Platform.select({ ios: 'System', android: 'sans-serif', default: 'System' }),
    fontWeight: '400',
  },
  medium: {
    fontFamily: Platform.select({ ios: 'System', android: 'sans-serif-medium', default: 'System' }),
    // no Android o "medium" costuma ser 'normal' na família -medium
    fontWeight: Platform.OS === 'android' ? 'normal' : '500',
  },
  light: {
    fontFamily: Platform.select({ ios: 'System', android: 'sans-serif-light', default: 'System' }),
    fontWeight: '300',
  },
  thin: {
    fontFamily: Platform.select({ ios: 'System', android: 'sans-serif-thin', default: 'System' }),
    fontWeight: '100',
  },
};

const mapColors = (base, t) => ({
  ...base.colors,
  primary: t.primary,
  onPrimary: t.onPrimary,
  primaryContainer: t.primarySoft,
  onPrimaryContainer: t.dark ? t.primary : t.primaryText,
  secondary: t.link,
  onSecondary: '#FFFFFF',
  secondaryContainer: t.primarySoft, // indicador ativo de abas/segmentos do Paper
  onSecondaryContainer: t.dark ? t.primary : t.primaryText,
  background: t.bg,
  onBackground: t.text,
  surface: t.surface,
  onSurface: t.text,
  surfaceVariant: t.surfaceAlt,
  onSurfaceVariant: t.textSecondary,
  surfaceDisabled: t.surfaceAlt,
  onSurfaceDisabled: t.label,
  outline: t.border,
  outlineVariant: t.divider,
  error: t.error,
  errorContainer: t.errorSoft,
  backdrop: t.scrim,
  elevation: {
    ...base.colors.elevation,
    level0: 'transparent',
    level1: t.surface,
    level2: t.surface,
    level3: t.surface,
    level4: t.surfaceAlt,
    level5: t.surfaceAlt,
  },
});

export const PaperLightTheme = {
  ...MD3LightTheme,
  colors: mapColors(MD3LightTheme, LightTheme),
  // mantém a tipografia MD3 e adiciona as chaves MD2
  fonts: { ...MD3LightTheme.fonts, ...legacyFonts },
};

export const PaperDarkTheme = {
  ...MD3DarkTheme,
  colors: mapColors(MD3DarkTheme, DarkTheme),
  fonts: { ...MD3DarkTheme.fonts, ...legacyFonts },
};
