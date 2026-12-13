// Título de seção com ação opcional ("Ver mais").
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import useAppTheme from './useAppTheme';

export default function SectionHeader({ title, actionLabel, onAction, overline = false, style }) {
  const { theme, typography } = useAppTheme();
  return (
    <View style={[styles.row, style]}>
      <Text
        style={[overline ? typography.overline : typography.title, { color: overline ? theme.textSecondary : theme.text, flex: 1 }]}
        numberOfLines={1}
      >
        {title}
      </Text>
      {!!actionLabel && (
        <TouchableOpacity onPress={onAction} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <Text style={{ color: theme.link, fontSize: 14, fontWeight: '700' }}>{actionLabel}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 12, gap: 12 },
});
