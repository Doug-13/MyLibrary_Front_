// Card padrão (borda fina, raio 16) e card de destaque escuro (variant="highlight").
import React from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import useAppTheme from './useAppTheme';

export default function AppCard({ children, variant = 'default', onPress, style, padding = 16 }) {
  const { theme, radius } = useAppTheme();
  const isHighlight = variant === 'highlight';
  const s = [
    styles.base,
    {
      padding,
      borderRadius: isHighlight ? radius.xl : radius.lg,
      backgroundColor: isHighlight ? theme.ink : theme.surface,
      borderColor: isHighlight ? theme.inkBorder : theme.border,
    },
    style,
  ];
  if (onPress) {
    return (
      <TouchableOpacity activeOpacity={0.9} onPress={onPress} style={s}>
        {children}
      </TouchableOpacity>
    );
  }
  return <View style={s}>{children}</View>;
}

const styles = StyleSheet.create({ base: { borderWidth: 1 } });
