// Tela inicial de Comunidades, no padrão de design do app:
// cabeçalho padrão, um card de destaque (ink), lista de ações em cards comuns,
// anúncio nativo no meio do conteúdo e banner fixo no rodapé.
import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { BannerAdSize } from 'react-native-google-mobile-ads';

import { t } from '../../../i18n';
import { ScreenHeader, AppButton, AppCard, SectionHeader, useAppTheme } from '../../../components/ui';
import NativeAdCard from '../../../ads/NativeAdCard';
import AdBanner from '../../../ads/AdBanner';

export default function CommunitiesHome() {
  const navigation = useNavigation();
  const { theme, typography, spacing } = useAppTheme();

  const actions = [
    {
      key: 'my',
      title: t('Minhas comunidades'),
      subtitle: t('Grupos em que você participa ou administra.'),
      icon: 'groups',
      onPress: () => navigation.navigate('MyCommunities'),
    },
    {
      key: 'create',
      title: t('Criar comunidade'),
      subtitle: t('Monte seu clube de leitura com regras e tipo de acesso.'),
      icon: 'add-circle-outline',
      onPress: () => navigation.navigate('CreateCommunity'),
    },
  ];

  const accessTypes = [
    { icon: 'lock-open', label: t('Aberta') },
    { icon: 'lock-outline', label: t('Fechada') },
    { icon: 'mail-outline', label: t('Privada') },
  ];

  return (
    <SafeAreaView edges={['top', 'bottom']} style={[styles.safeArea, { backgroundColor: theme.bg }]}>
      <ScreenHeader title={t('Comunidades')} style={styles.header} />

      <ScrollView
        style={styles.flex}
        contentContainerStyle={[styles.content, { padding: spacing.lg }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Destaque */}
        <AppCard variant="highlight" padding={20} style={styles.block}>
          <View style={[styles.heroIcon, { backgroundColor: theme.primary }]}>
            <Icon name="groups" size={24} color={theme.onPrimary} />
          </View>
          <Text style={[typography.title, styles.heroTitle, { color: theme.onInk }]}>
            {t('Leia em grupo')}
          </Text>
          <Text style={[typography.body, styles.heroText, { color: theme.onInk, opacity: 0.8 }]}>
            {t('Entre em clubes de leitura, compartilhe posts e encontre leitores com os mesmos gostos.')}
          </Text>
          <AppButton
            title={t('Explorar comunidades')}
            icon="explore"
            onPress={() => navigation.navigate('ExploreCommunities')}
          />
        </AppCard>

        {/* Ações */}
        <View style={styles.list}>
          {actions.map(item => (
            <AppCard key={item.key} onPress={item.onPress} padding={14}>
              <View style={styles.row}>
                <View style={[styles.rowIcon, { backgroundColor: theme.primarySoft }]}>
                  <Icon name={item.icon} size={22} color={theme.primaryText} />
                </View>
                <View style={styles.rowText}>
                  <Text style={[typography.subtitle, { color: theme.text }]}>{item.title}</Text>
                  <Text style={[typography.body, { color: theme.textSecondary }]} numberOfLines={2}>
                    {item.subtitle}
                  </Text>
                </View>
                <Icon name="chevron-right" size={22} color={theme.textSecondary} />
              </View>
            </AppCard>
          ))}
        </View>

        {/* Anúncio (card nativo do padrão) */}
        <NativeAdCard style={styles.block} />

        {/* Tipos de acesso, em uma linha só */}
        <SectionHeader title={t('Tipos de comunidade')} overline />
        <AppCard padding={12}>
          <View style={styles.accessRow}>
            {accessTypes.map(a => (
              <View key={a.label} style={styles.accessItem}>
                <Icon name={a.icon} size={20} color={theme.textSecondary} />
                <Text style={[typography.bodyStrong, { color: theme.text }]}>{a.label}</Text>
              </View>
            ))}
          </View>
        </AppCard>
      </ScrollView>

      {/* Banner fixo no rodapé */}
      <AdBanner size={BannerAdSize.BANNER} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  flex: { flex: 1 },
  header: { marginTop: 8 },
  content: { paddingTop: 8, paddingBottom: 24 },
  block: { marginBottom: 16 },
  heroIcon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  heroTitle: { marginBottom: 4 },
  heroText: { marginBottom: 16 },
  list: { gap: 12, marginBottom: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowIcon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  rowText: { flex: 1, minWidth: 0 },
  accessRow: { flexDirection: 'row', justifyContent: 'space-around' },
  accessItem: { alignItems: 'center', gap: 4, paddingVertical: 4 },
});
