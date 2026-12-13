// Botões padrão. variant: 'primary' (amarelo) | 'secondary' (contorno) | 'dark' | 'text' | 'danger'
import React from 'react';
import { TouchableOpacity, Text, View, ActivityIndicator, StyleSheet } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import useAppTheme from './useAppTheme';

export default function AppButton({
  title,
  onPress,
  variant = 'primary',
  icon,
  loading = false,
  disabled = false,
  compact = false,
  style,
  textStyle,
  accessibilityLabel,
}) {
  const { theme, typography } = useAppTheme();

  const v = {
    primary: { bg: theme.primary, fg: theme.onPrimary, bd: theme.primary },
    secondary: { bg: theme.surface, fg: theme.text, bd: theme.border },
    dark: { bg: theme.ink, fg: theme.onInk, bd: theme.inkBorder },
    text: { bg: 'transparent', fg: theme.link, bd: 'transparent' },
    danger: { bg: theme.errorSoft, fg: theme.error, bd: theme.errorSoft },
  }[variant] || {};

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled || loading}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || title}
      style={[
        styles.base,
        compact && styles.compact,
        { backgroundColor: v.bg, borderColor: v.bd, opacity: disabled ? 0.5 : 1 },
        variant === 'text' && { paddingHorizontal: 8 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={v.fg} />
      ) : (
        <View style={styles.row}>
          {!!icon && <Icon name={icon} size={18} color={v.fg} />}
          <Text style={[typography.button, { color: v.fg }, textStyle]} numberOfLines={1}>
            {title}
          </Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  base: {
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compact: { height: 36, borderRadius: 18, paddingHorizontal: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
