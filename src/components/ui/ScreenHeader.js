// Cabeçalho padrão das telas internas: fundo da tela, botão voltar/menu e título forte.
// Substitui as antigas faixas amarelas.
import React from 'react';
import { View, Text, TouchableOpacity, StatusBar, StyleSheet } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import useAppTheme from './useAppTheme';
import { t } from '../../i18n';

export function HeaderIconButton({ icon, onPress, label, color, children }) {
  const { theme } = useAppTheme();
  return (
    <TouchableOpacity
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
      style={styles.iconBtn}
    >
      {children || <Icon name={icon} size={24} color={color || theme.text} />}
    </TouchableOpacity>
  );
}

/**
 * Props:
 *  title, subtitle
 *  left: 'back' (padrão) | 'menu' | 'none'
 *  onBack: função (padrão navigation.goBack)
 *  right: elemento(s) à direita (ex.: <HeaderIconButton icon="search" />)
 *  bordered: linha inferior fina (padrão false)
 *  statusBar: controla a StatusBar (padrão true)
 */
export default function ScreenHeader({
  title,
  subtitle,
  left = 'back',
  onBack,
  right = null,
  bordered = false,
  statusBar = true,
  style,
}) {
  const navigation = useNavigation();
  const { theme, isDark, typography, spacing } = useAppTheme();

  const handleLeft = () => {
    if (left === 'menu') return navigation.openDrawer?.();
    if (onBack) return onBack();
    if (navigation.canGoBack()) return navigation.goBack();
    return navigation.navigate('HomeTabs');
  };

  return (
    <View
      style={[
        styles.wrap,
        { backgroundColor: theme.bg, paddingHorizontal: spacing.sm },
        bordered && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.border },
        style,
      ]}
    >
      {statusBar && (
        <StatusBar
          barStyle={isDark ? 'light-content' : 'dark-content'}
          backgroundColor={theme.bg}
          translucent={false}
        />
      )}

      {left !== 'none' ? (
        <HeaderIconButton
          icon={left === 'menu' ? 'menu' : 'arrow-back'}
          label={left === 'menu' ? t('Abrir menu') : t('Voltar')}
          onPress={handleLeft}
        />
      ) : (
        <View style={{ width: spacing.sm }} />
      )}

      <View style={styles.titleWrap}>
        <Text style={[typography.headline, { color: theme.text }]} numberOfLines={1}>
          {title}
        </Text>
        {!!subtitle && (
          <Text style={[typography.caption, { color: theme.textSecondary }]} numberOfLines={1}>
            {subtitle}
          </Text>
        )}
      </View>

      <View style={styles.right}>{right}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    gap: 4,
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleWrap: { flex: 1, minWidth: 0, paddingHorizontal: 4 },
  right: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
