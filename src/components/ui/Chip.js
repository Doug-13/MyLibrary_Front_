// Filtro (chip) e etiqueta de status.
import React from 'react';
import { TouchableOpacity, Text, View, StyleSheet } from 'react-native';
import useAppTheme from './useAppTheme';

export function Chip({ label, count, selected = false, onPress, style }) {
  const { theme } = useAppTheme();
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={[
        styles.chip,
        selected
          ? { backgroundColor: theme.chipOn, borderColor: theme.chipOn }
          : { backgroundColor: theme.surface, borderColor: theme.border },
        style,
      ]}
    >
      <Text style={[styles.chipText, { color: selected ? theme.onChipOn : theme.text }]}>
        {label}
        {count != null ? <Text style={{ opacity: 0.7 }}>{`  ${count}`}</Text> : null}
      </Text>
    </TouchableOpacity>
  );
}

// tone: 'primary' | 'success' | 'info' | 'error' | 'neutral'
export function StatusTag({ label, tone = 'neutral', style }) {
  const { theme } = useAppTheme();
  const m = {
    primary: [theme.primarySoft, theme.primaryText],
    success: [theme.successSoft, theme.successText],
    info: [theme.infoSoft, theme.info],
    error: [theme.errorSoft, theme.error],
    neutral: [theme.surfaceAlt, theme.textSecondary],
  }[tone] || [theme.surfaceAlt, theme.textSecondary];
  return (
    <View style={[styles.tag, { backgroundColor: m[0] }, style]}>
      <Text style={[styles.tagText, { color: m[1] }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: { height: 32, paddingHorizontal: 12, borderRadius: 16, borderWidth: 1, justifyContent: 'center' },
  chipText: { fontSize: 12, fontWeight: '700' },
  tag: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8 },
  tagText: { fontSize: 11, fontWeight: '700' },
});

export default Chip;
