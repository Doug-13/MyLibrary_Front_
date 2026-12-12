import React, { useContext, useMemo } from 'react';
import {
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  StatusBar,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/MaterialIcons';

import { ThemeContext } from '../../../../context/ThemeContext.js';
import { t } from '../../../i18n';
import { useDarkMode } from '../../../hooks/useDarkMode.js'; // ✅

export default function CommunitiesHome() {
  const navigation = useNavigation();
  const { theme } = useContext(ThemeContext);   // ✅ sem isDarkMode
  const isDarkMode = useDarkMode();             // ✅ derivado corretamente

  const ui = useMemo(() => ({
    headerBorder:       isDarkMode ? '#3A3208'                : '#F6E68B',
    heroCard:           isDarkMode ? '#1C1600'                : '#FFF6B0',
    heroStatCard:       isDarkMode ? '#2C2200'                : 'rgba(255,255,255,0.78)',
    heroStatBorder:     isDarkMode ? '#5A4A00'                : 'transparent',
    heroIconBg:         isDarkMode ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.75)',
    sectionCard:        isDarkMode ? '#1F1F1F'                : '#FFFFFF',
    featuredCard:       isDarkMode ? '#141000'                : '#FFFBE5',
    featuredBorder:     isDarkMode ? '#5A4D16'                : '#F7E38F',
    softBlue:           isDarkMode ? '#1E2C42'                : '#EEF4FF',
    softChip:           isDarkMode ? '#2A2A2A'                : '#F2F4F5',
    currentRow:         isDarkMode ? '#2C2815'                : '#FFFBE5',
    whiteSoft:          isDarkMode ? 'rgba(255,255,255,0.06)' : '#FFFFFF',
    heroTextPrimary:    isDarkMode ? '#FFFFFF'                : '#2D3436',
    heroTextSecondary:  isDarkMode ? '#CCCCCC'                : '#636E72',
    heroStatText:       isDarkMode ? '#FFFFFF'                : '#2D3436',
    heroStatSubText:    isDarkMode ? '#BBBBBB'                : '#636E72',
  }), [isDarkMode]);

  const onPrimary = '#2D3436';
  const styles    = useMemo(() => createStyles(theme, ui), [theme, ui]);

  const actions = [
    {
      key: 'explore',
      title: t('Explorar comunidades'),
      subtitle: t('Descubra grupos literários, clubes de leitura e leitores com gostos parecidos.'),
      icon: 'explore',
      onPress: () => navigation.navigate('ExploreCommunities'),
    },
    {
      key: 'my',
      title: t('Minhas comunidades'),
      subtitle: t('Acompanhe os grupos em que você participa ou administra.'),
      icon: 'groups',
      onPress: () => navigation.navigate('MyCommunities'),
    },
    {
      key: 'create',
      title: t('Criar comunidade'),
      subtitle: t('Monte seu próprio espaço literário com regras, tipo de acesso e descrição.'),
      icon: 'add-circle-outline',
      onPress: () => navigation.navigate('CreateCommunity'),
    },
  ];

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.bg || theme.background }]}>
      <StatusBar barStyle="dark-content" backgroundColor={theme.primary} translucent={false} />

      {/* HEADER */}
      <View style={[styles.header, { backgroundColor: theme.primary, borderBottomColor: ui.headerBorder }]}>
        <View style={styles.heroRow}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={[styles.iconBtn, { backgroundColor: 'transparent' }]}
            accessibilityLabel={t('Voltar')}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Icon name="arrow-back" size={22} color={onPrimary} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: onPrimary }]}>{t('Comunidades')}</Text>
          <View style={styles.iconBtn} />
        </View>
      </View>

      <ScrollView
        style={[styles.container, { backgroundColor: theme.bg || theme.background }]}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
      >
        {/* HERO CARD */}
        <View style={[styles.heroCard, { backgroundColor: ui.heroCard }]}>
          <View style={styles.heroHeader}>
            <View style={[styles.heroIconWrap, { backgroundColor: ui.heroIconBg }]}>
              <Icon name="groups" size={24} color={ui.heroTextPrimary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.heroTitle, { color: ui.heroTextPrimary }]}>
                {t('Comunidades do Bibliotech')}
              </Text>
              <Text style={[styles.heroSubtitle, { color: ui.heroTextSecondary }]}>
                {t('Organize clubes de leitura, compartilhe livros, publique posts e conecte leitores com os mesmos interesses.')}
              </Text>
            </View>
          </View>

          <View style={styles.heroStatsRow}>
            {[
              { value: t('Aberta'),  label: t('Entrada imediata') },
              { value: t('Fechada'), label: t('Solicitação') },
              { value: t('Privada'), label: t('Convite') },
            ].map(stat => (
              <View
                key={stat.value}
                style={[
                  styles.heroStatCard,
                  {
                    backgroundColor: ui.heroStatCard,
                    borderWidth: isDarkMode ? 1 : 0,
                    borderColor: ui.heroStatBorder,
                  },
                ]}
              >
                <Text style={[styles.heroStatValue, { color: ui.heroStatText }]}>{stat.value}</Text>
                <Text style={[styles.heroStatLabel, { color: ui.heroStatSubText }]}>{stat.label}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Ações principais */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle,    { color: theme.text }]}>{t('Ações principais')}</Text>
          <Text style={[styles.sectionSubtitle, { color: theme.textSecondary }]}>
            {t('Escolha como deseja navegar pelo módulo de comunidades')}
          </Text>
        </View>

        <View style={styles.actionsList}>
          {actions.map(item => (
            <TouchableOpacity
              key={item.key}
              style={[styles.actionCard, { backgroundColor: theme.card, borderColor: theme.border }]}
              activeOpacity={0.92}
              onPress={item.onPress}
            >
              <View style={[styles.actionIconWrap, { backgroundColor: ui.softBlue }]}>
                <Icon name={item.icon} size={22} color={theme.secondary || '#4E8CFF'} />
              </View>
              <View style={styles.actionContent}>
                <Text style={[styles.actionTitle,    { color: theme.text }]}>{item.title}</Text>
                <Text style={[styles.actionSubtitle, { color: theme.textSecondary }]}>{item.subtitle}</Text>
              </View>
              <Icon name="chevron-right" size={22} color={theme.textSecondary} />
            </TouchableOpacity>
          ))}
        </View>

        {/* O que você pode fazer */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle,    { color: theme.text }]}>{t('O que você pode fazer')}</Text>
          <Text style={[styles.sectionSubtitle, { color: theme.textSecondary }]}>
            {t('Recursos disponíveis dentro das comunidades')}
          </Text>
        </View>

        <View style={[styles.featuredCard, { backgroundColor: ui.featuredCard, borderColor: ui.featuredBorder }]}>
          <View style={styles.featuredTopRow}>
            <View style={[styles.featuredIconWrap, { backgroundColor: ui.heroIconBg }]}>
              <Icon name="auto-awesome" size={22} color={ui.heroTextPrimary} />
            </View>
            <View style={[styles.featuredBadge, { backgroundColor: ui.whiteSoft }]}>
              <Text style={[styles.featuredBadgeText, { color: theme.textSecondary }]}>{t('Experiência social')}</Text>
            </View>
          </View>

          <Text style={[styles.featuredTitle,       { color: ui.heroTextPrimary }]}>{t('Viva a leitura em grupo')}</Text>
          <Text style={[styles.featuredDescription, { color: ui.heroTextSecondary }]}>
            {t('Entre em comunidades abertas, solicite participação em grupos fechados e crie seu próprio espaço literário com regras, membros e posts.')}
          </Text>

          <View style={styles.infoList}>
            {[
              t('Entrar em comunidades abertas ou solicitar acesso'),
              t('Compartilhar posts, perguntas, progresso e indicações'),
              t('Gerenciar membros e aprovar solicitações pendentes'),
            ].map((text, i) => (
              <View key={i} style={styles.infoItem}>
                <Icon name="check-circle" size={18} color="#28A745" />
                <Text style={[styles.infoText, { color: ui.heroTextSecondary }]}>{text}</Text>
              </View>
            ))}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (theme, ui) =>
  StyleSheet.create({
    safeArea:          { flex: 1 },
    header:            { paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1 },
    heroRow:           { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    headerTitle:       { flex: 1, textAlign: 'center', fontSize: 20, fontWeight: '800', marginHorizontal: 12 },
    iconBtn:           { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
    container:         { flex: 1 },
    contentContainer:  { padding: 16, paddingBottom: 28 },
    heroCard:          { borderRadius: 20, padding: 18, marginBottom: 18, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 10, elevation: 2 },
    heroHeader:        { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 18 },
    heroIconWrap:      { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
    heroTitle:         { fontSize: 22, fontWeight: '800', marginBottom: 4 },
    heroSubtitle:      { fontSize: 14, lineHeight: 20 },
    heroStatsRow:      { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
    heroStatCard:      { flex: 1, borderRadius: 14, paddingVertical: 14, paddingHorizontal: 10, alignItems: 'center' },
    heroStatValue:     { fontSize: 18, fontWeight: '800', marginBottom: 4 },
    heroStatLabel:     { fontSize: 12, textAlign: 'center' },
    sectionHeader:     { marginBottom: 12 },
    sectionTitle:      { fontSize: 18, fontWeight: '800', marginBottom: 4 },
    sectionSubtitle:   { fontSize: 13 },
    actionsList:       { gap: 12, marginBottom: 20 },
    actionCard:        { borderRadius: 18, borderWidth: 1, padding: 14, flexDirection: 'row', alignItems: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.04, shadowRadius: 6, elevation: 2 },
    actionIconWrap:    { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
    actionContent:     { flex: 1, marginRight: 10 },
    actionTitle:       { fontSize: 15, fontWeight: '800', marginBottom: 4 },
    actionSubtitle:    { fontSize: 13, lineHeight: 19 },
    featuredCard:      { borderRadius: 20, padding: 16, borderWidth: 1, marginBottom: 18 },
    featuredTopRow:    { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
    featuredIconWrap:  { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
    featuredBadge:     { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999 },
    featuredBadgeText: { fontSize: 11, fontWeight: '700' },
    featuredTitle:     { fontSize: 18, fontWeight: '800', marginBottom: 6 },
    featuredDescription: { fontSize: 13, lineHeight: 20, marginBottom: 16 },
    infoList:          { gap: 12 },
    infoItem:          { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
    infoText:          { flex: 1, fontSize: 13, lineHeight: 20 },
  });