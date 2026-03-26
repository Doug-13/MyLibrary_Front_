// ─── CommunityInfoScreen ────────────────────────────────────────────────────
import React, { useCallback, useContext, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  StatusBar,
} from 'react-native';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import Icon from 'react-native-vector-icons/MaterialIcons';
import axios from 'axios';

import { ThemeContext } from '../../../../context/ThemeContext.js';
import { AuthContext } from '../../../../context/AuthContext.js';
import { API_BASE_URL } from '../../../config/api.js';
import { useDarkMode } from '../../../hooks/useDarkMode.js'; // ✅

const CommunityInfoScreen = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const { communityId, communityName } = route.params || {};

  const { theme } = useContext(ThemeContext);   // ✅ sem isDarkMode
  const isDarkMode = useDarkMode();             // ✅ derivado
  const { userToken } = useContext(AuthContext);

  const [loading, setLoading]     = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [data, setData]           = useState(null);

  const ui = useMemo(() => ({
    headerBorder:   isDarkMode ? '#3A3208'                : '#F6E68B',
    heroCard:       isDarkMode ? '#2A2410'                : '#FFF6B0',
    heroStatCard:   isDarkMode ? '#332C12'                : 'rgba(255,255,255,0.78)',
    heroIconBg:     isDarkMode ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.75)',
    softBlue:       isDarkMode ? '#1E2C42'                : '#EEF4FF',
    whiteSoft:      isDarkMode ? 'rgba(255,255,255,0.06)' : '#FFFFFF',
  }), [isDarkMode]);

  const onPrimary = theme.newText || '#2D3436';
  const styles = useMemo(() => createInfoStyles(theme, ui), [theme, ui]);

  const handleBack = () => navigation.navigate('CommunityManage', { communityId, communityName });

  const fetchData = async () => {
    const response = await axios.get(`${API_BASE_URL}/communities/${communityId}`, {
      headers: { Authorization: `Bearer ${userToken}` },
    });
    return response?.data || null;
  };

  const load = async () => {
    try { setLoading(true); setData(await fetchData()); }
    catch (error) { console.log('Erro:', error?.message); setData(null); }
    finally { setLoading(false); }
  };

  const onRefresh = async () => {
    try { setRefreshing(true); setData(await fetchData()); }
    catch { }
    finally { setRefreshing(false); }
  };

  useFocusEffect(useCallback(() => { if (communityId) load(); }, [communityId]));

  const hasContent = !!data && Object.keys(data || {}).length > 0;

  const HeaderBar = ({ refresh = false }) => (
    <View style={[styles.header, { backgroundColor: theme.primary, borderBottomColor: ui.headerBorder }]}>
      <View style={styles.topBar}>
        <TouchableOpacity onPress={handleBack} style={styles.iconBtn}>
          <Ionicons name="chevron-back" size={22} color={onPrimary} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: onPrimary }]}>Informações</Text>
        {refresh
          ? <TouchableOpacity onPress={onRefresh} style={styles.iconBtn}><Ionicons name="refresh-outline" size={20} color={onPrimary} /></TouchableOpacity>
          : <View style={styles.iconBtn} />}
      </View>
    </View>
  );

  if (loading) {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.bg || theme.background }]}>
        <StatusBar barStyle="dark-content" backgroundColor={theme.primary} translucent={false} />
        <HeaderBar />
        <View style={styles.centerState}><ActivityIndicator size="large" color={theme.primary || '#F3D00F'} /></View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.bg || theme.background }]}>
      <StatusBar barStyle="dark-content" backgroundColor={theme.primary} translucent={false} />
      <HeaderBar refresh />

      <ScrollView
        style={[styles.container, { backgroundColor: theme.bg || theme.background }]}
        contentContainerStyle={styles.contentContainer}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.heroCard, { backgroundColor: ui.heroCard }]}>
          <View style={styles.heroHeader}>
            <View style={[styles.heroIconWrap, { backgroundColor: ui.heroIconBg }]}>
              <Icon name="info" size={24} color={theme.text} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.heroTitle, { color: theme.text }]}>Detalhes da comunidade</Text>
              <Text style={[styles.heroSubtitle, { color: theme.textSecondary }]}>
                Veja e acompanhe as informações de{' '}
                <Text style={{ fontWeight: '800', color: theme.text }}>{communityName || 'Comunidade'}</Text>.
              </Text>
            </View>
          </View>
          <View style={styles.heroStatsRow}>
            {[
              { value: hasContent ? 'OK' : '--', label: 'carregado' },
              { value: hasContent ? 'Sim' : 'Não', label: 'informações' },
              { value: 'Atualizar', label: 'ao puxar' },
            ].map(s => (
              <View key={s.value} style={[styles.heroStatCard, { backgroundColor: ui.heroStatCard }]}>
                <Text style={[styles.heroStatValue, { color: theme.text }]}>{s.value}</Text>
                <Text style={[styles.heroStatLabel, { color: theme.textSecondary }]}>{s.label}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>Conteúdo</Text>
          <Text style={[styles.sectionSubtitle, { color: theme.textSecondary }]}>Informações disponíveis nesta área</Text>
        </View>

        {!hasContent ? (
          <View style={[styles.emptyCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <Ionicons name="document-text-outline" size={42} color={theme.textSecondary} />
            <Text style={[styles.emptyTitle, { color: theme.text }]}>Nenhuma informação encontrada</Text>
            <Text style={[styles.emptyText, { color: theme.textSecondary }]}>Esta comunidade ainda não possui dados cadastrados.</Text>
          </View>
        ) : (
          <View style={[styles.contentCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            {[
              { label: 'Nome',      value: data?.name },
              { label: 'Descrição', value: data?.description },
              { label: 'Categoria', value: data?.category },
              { label: 'Tipo',      value: data?.type },
            ].map((item, idx) => (
              <React.Fragment key={item.label}>
                {idx > 0 && <View style={styles.divider} />}
                <Text style={[styles.itemLabel, { color: theme.textSecondary }]}>{item.label}</Text>
                <Text style={[styles.itemValue, { color: theme.text }]}>{item.value || 'Sem informação'}</Text>
              </React.Fragment>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const createInfoStyles = (theme, ui) => StyleSheet.create({
  safeArea: { flex: 1 },
  container: { flex: 1 },
  header: { paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerTitle: { flex: 1, textAlign: 'center', fontSize: 20, fontWeight: '800', marginHorizontal: 12 },
  iconBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  contentContainer: { padding: 16, paddingBottom: 28 },
  centerState: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  heroCard: { borderRadius: 20, padding: 18, marginBottom: 18, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 10, elevation: 2 },
  heroHeader: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 18 },
  heroIconWrap: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  heroTitle: { fontSize: 22, fontWeight: '800', marginBottom: 4 },
  heroSubtitle: { fontSize: 14, lineHeight: 20 },
  heroStatsRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  heroStatCard: { flex: 1, borderRadius: 14, paddingVertical: 14, paddingHorizontal: 10, alignItems: 'center' },
  heroStatValue: { fontSize: 18, fontWeight: '800', marginBottom: 4 },
  heroStatLabel: { fontSize: 12, textAlign: 'center' },
  sectionHeader: { marginBottom: 12 },
  sectionTitle: { fontSize: 18, fontWeight: '800', marginBottom: 4 },
  sectionSubtitle: { fontSize: 13 },
  emptyCard: { borderRadius: 18, borderWidth: 1, padding: 22, alignItems: 'center', marginTop: 4 },
  emptyTitle: { marginTop: 10, fontSize: 16, fontWeight: '800', textAlign: 'center' },
  emptyText: { marginTop: 6, textAlign: 'center', lineHeight: 20, fontSize: 13 },
  contentCard: { borderRadius: 18, borderWidth: 1, padding: 16 },
  itemLabel: { fontSize: 12, fontWeight: '700', textTransform: 'uppercase', marginBottom: 6 },
  itemValue: { fontSize: 15, lineHeight: 22, fontWeight: '600' },
  divider: { height: 1, backgroundColor: '#E0E0E0', marginVertical: 14, opacity: 0.8 },
});

export default CommunityInfoScreen;