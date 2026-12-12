import React, { useContext, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  StatusBar,
  ActivityIndicator,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import Ionicons from 'react-native-vector-icons/Ionicons';
import axios from 'axios';

import { ThemeContext } from '../../../../context/ThemeContext.js';
import { AuthContext } from '../../../../context/AuthContext.js';
import { API_BASE_URL } from '../../../config/api.js';
import { t } from '../../../i18n';
import { useDarkMode } from '../../../hooks/useDarkMode.js'; // ✅ hook correto

const CommunityManage = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const { communityId, communityName } = route.params || {};

  const [community, setCommunity] = useState(null);
  const [loadingCommunity, setLoadingCommunity] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const { theme } = useContext(ThemeContext);        // ✅ removido isDarkMode daqui
  const isDarkMode = useDarkMode();                  // ✅ derivado corretamente
  const auth = useContext(AuthContext);

  const userMongoId =
    auth?.userMongoId ||
    auth?.user?._id ||
    null;

  const ui = useMemo(() => {
    return {
      headerBorder:   isDarkMode ? '#3A3208'              : '#F6E68B',
      heroCard:       isDarkMode ? '#2A2410'              : '#FFF6B0',
      heroStatCard:   isDarkMode ? '#332C12'              : 'rgba(255,255,255,0.78)',
      heroIconBg:     isDarkMode ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.75)',
      featuredCard:   isDarkMode ? '#2A2410'              : '#FFFBE5',
      featuredBorder: isDarkMode ? '#5A4D16'              : '#F7E38F',
      softBlue:       isDarkMode ? '#1E2C42'              : '#EEF4FF',
      whiteSoft:      isDarkMode ? 'rgba(255,255,255,0.06)' : '#FFFFFF',
      dangerCard:     isDarkMode ? '#2B171B'              : '#FFF6F7',
      dangerBorder:   isDarkMode ? '#5C2A31'              : '#F1C0C6',
      dangerSoftIcon: isDarkMode ? 'rgba(220,53,69,0.15)' : '#FFE6E9',
      debugCard:      isDarkMode ? '#1F1F1F'              : '#F8F9FA',
    };
  }, [isDarkMode]);

  const onPrimary = theme.newText || '#2D3436';
  const styles = useMemo(() => createStyles(theme, ui), [theme, ui]);

  useEffect(() => {
    const loadCommunity = async () => {
      if (!communityId) return;
      try {
        setLoadingCommunity(true);
        const response = await axios.get(`${API_BASE_URL}/communities/${communityId}`);
        setCommunity(response.data);
      } catch (error) {
        console.log('Erro ao carregar comunidade:', error?.message);
        setCommunity(null);
      } finally {
        setLoadingCommunity(false);
      }
    };
    loadCommunity();
  }, [communityId, userMongoId]);

  const ownerIdFromApi =
    community?.ownerId?._id ||
    community?.ownerId?.id ||
    community?.ownerId ||
    null;

  const roleFromApi = community?.membership?.role || null;

  const isOwnerByRole = roleFromApi === 'owner';
  const isOwnerById =
    ownerIdFromApi && userMongoId
      ? String(ownerIdFromApi) === String(userMongoId)
      : false;

  const canDeleteCommunity = Boolean(isOwnerByRole || isOwnerById);

  const deleteCommunity = async () => {
    if (!communityId) { Alert.alert(t('Erro'), t('Comunidade não encontrada.')); return; }
    if (!userMongoId) { Alert.alert(t('Erro'), t('Usuário não identificado.')); return; }

    Alert.alert(
      t('Excluir comunidade'),
      t('Deseja realmente excluir a comunidade "{{name}}"? Esta ação não poderá ser desfeita.', { name: communityName || t('Comunidade') }),
      [
        { text: t('Cancelar'), style: 'cancel' },
        {
          text: t('Excluir'),
          style: 'destructive',
          onPress: async () => {
            try {
              setDeleting(true);
              await axios.delete(`${API_BASE_URL}/communities/${communityId}`, {
                data: { userId: userMongoId },
              });
              Alert.alert(t('Sucesso'), t('Comunidade excluída com sucesso.'), [
                { text: 'OK', onPress: () => navigation.navigate('CommunitiesHome') },
              ]);
            } catch (error) {
              Alert.alert(t('Erro'), error?.response?.data?.message || t('Não foi possível excluir a comunidade.'));
            } finally {
              setDeleting(false);
            }
          },
        },
      ],
    );
  };

  const actions = [
    {
      key: 'edit',
      icon: 'edit',
      title: t('Editar comunidade'),
      description: t('Atualize nome, descrição, regras, tipo e visibilidade.'),
      onPress: () => navigation.navigate('EditCommunity', { communityId }),
    },
    {
      key: 'members',
      icon: 'groups',
      title: t('Gerenciar membros'),
      description: t('Veja membros, promova moderadores e remova participantes.'),
      onPress: () => navigation.navigate('CommunityMembers', { communityId, communityName }),
    },
    {
      key: 'requests',
      icon: 'mail',
      title: t('Solicitações pendentes'),
      description: t('Aprove ou rejeite pedidos de entrada na comunidade.'),
      onPress: () => navigation.navigate('CommunityPendingRequests', { communityId, communityName }),
    },
    {
      key: 'post',
      icon: 'chat',
      title: t('Criar novo post'),
      description: t('Publique recados, leituras, perguntas e indicações.'),
      onPress: () => navigation.navigate('CreateCommunityPost', { communityId, communityName }),
    },
  ];

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.bg || theme.background }]}>
      <StatusBar barStyle="dark-content" backgroundColor={theme.primary} translucent={false} />

      <View style={[styles.header, { backgroundColor: theme.primary, borderBottomColor: ui.headerBorder }]}>
        <View style={styles.heroRow}>
          <TouchableOpacity
            onPress={() => navigation.navigate('CommunitiesHome')}
            style={[styles.iconBtn, { backgroundColor: 'transparent' }]}
            accessibilityLabel={t('Voltar')}
          >
            <Ionicons name="chevron-back" size={22} color={onPrimary} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: onPrimary }]}>{t('Gerenciar')}</Text>
          <View style={styles.iconBtn} />
        </View>
      </View>

      <ScrollView
        style={[styles.container, { backgroundColor: theme.bg || theme.background }]}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.heroCard, { backgroundColor: ui.heroCard }]}>
          <View style={styles.heroHeader}>
            <View style={[styles.heroIconWrap, { backgroundColor: ui.heroIconBg }]}>
              <Icon name="admin-panel-settings" size={24} color={theme.text} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.heroTitle, { color: theme.text }]}>{t('Painel administrativo')}</Text>
              <Text style={[styles.heroSubtitle, { color: theme.textSecondary }]}>
                {t('Organize a comunidade')}{' '}
                <Text style={{ fontWeight: '800', color: theme.text }}>
                  {communityName || t('Comunidade')}
                </Text>{' '}
                e gerencie membros, posts e solicitações.
              </Text>
            </View>
          </View>

          {/* <View style={styles.heroStatsRow}>
            {[
              { value: 'Editar',   label: 'Informações' },
              { value: 'Membros',  label: 'Moderação' },
              { value: 'Posts',    label: 'Conteúdo' },
            ].map(stat => (
              <View key={stat.value} style={[styles.heroStatCard, { backgroundColor: ui.heroStatCard }]}>
                <Text style={[styles.heroStatValue, { color: theme.text }]}>{stat.value}</Text>
                <Text style={[styles.heroStatLabel, { color: theme.textSecondary }]}>{stat.label}</Text>
              </View>
            ))}
          </View> */}
        </View>

        {/* <View style={[styles.debugCard, { backgroundColor: ui.debugCard, borderColor: theme.border }]}>
          <Text style={[styles.debugTitle, { color: theme.text }]}>Debug owner</Text>
          <Text style={[styles.debugText, { color: theme.textSecondary }]}>ownerId API: {String(ownerIdFromApi || 'null')}</Text>
          <Text style={[styles.debugText, { color: theme.textSecondary }]}>userMongoId: {String(userMongoId || 'null')}</Text>
          <Text style={[styles.debugText, { color: theme.textSecondary }]}>role: {String(roleFromApi || 'null')}</Text>
          <Text style={[styles.debugText, { color: theme.textSecondary }]}>canDeleteCommunity: {String(canDeleteCommunity)}</Text>
        </View> */}

        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('Ações disponíveis')}</Text>
          <Text style={[styles.sectionSubtitle, { color: theme.textSecondary }]}>
            {t('Gerencie as principais funcionalidades da comunidade')}
          </Text>
        </View>

        <View style={styles.actionsWrap}>
          {actions.map(item => (
            <TouchableOpacity
              key={item.key}
              style={[styles.actionCard, { backgroundColor: theme.card, borderColor: theme.border }]}
              activeOpacity={0.92}
              onPress={item.onPress}
            >
              <View style={[styles.iconWrap, { backgroundColor: ui.softBlue }]}>
                <Icon name={item.icon} size={22} color={theme.secondary || '#4E8CFF'} />
              </View>
              <View style={styles.actionContent}>
                <Text style={[styles.actionTitle, { color: theme.text }]}>{item.title}</Text>
                <Text style={[styles.actionDescription, { color: theme.textSecondary }]}>{item.description}</Text>
              </View>
              <Icon name="chevron-right" size={22} color={theme.textSecondary || '#636E72'} />
            </TouchableOpacity>
          ))}
        </View>

        {canDeleteCommunity && (
          <View style={[styles.dangerCard, { backgroundColor: ui.dangerCard, borderColor: ui.dangerBorder }]}>
            <View style={styles.dangerHeader}>
              <View style={[styles.dangerIconWrap, { backgroundColor: ui.dangerSoftIcon }]}>
                <Ionicons name="trash-outline" size={20} color="#DC3545" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.dangerTitle, { color: theme.text }]}>{t('Zona de perigo')}</Text>
                <Text style={[styles.dangerDescription, { color: theme.textSecondary }]}>
                  {t('Exclua a comunidade permanentemente. Esta ação não poderá ser desfeita.')}
                </Text>
              </View>
            </View>
            <TouchableOpacity
              onPress={deleteCommunity}
              style={styles.dangerButton}
              activeOpacity={0.9}
              disabled={deleting}
            >
              {deleting
                ? <ActivityIndicator size="small" color="#DC3545" />
                : (
                  <>
                    <Ionicons name="trash-outline" size={18} color="#DC3545" />
                    <Text style={styles.dangerButtonText}>{t('Excluir comunidade')}</Text>
                  </>
                )}
            </TouchableOpacity>
          </View>
        )}

        {loadingCommunity && (
          <View style={styles.ownerLoadingWrap}>
            <ActivityIndicator size="small" color={theme.primary || '#F3D00F'} />
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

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
    debugCard:         { borderWidth: 1, borderRadius: 16, padding: 14, marginBottom: 18 },
    debugTitle:        { fontSize: 14, fontWeight: '800', marginBottom: 8 },
    debugText:         { fontSize: 12, marginBottom: 4 },
    sectionHeader:     { marginBottom: 12 },
    sectionTitle:      { fontSize: 18, fontWeight: '800', marginBottom: 4 },
    sectionSubtitle:   { fontSize: 13 },
    actionsWrap:       { gap: 12, marginBottom: 18 },
    actionCard:        { borderWidth: 1, borderRadius: 18, padding: 14, flexDirection: 'row', alignItems: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.04, shadowRadius: 6, elevation: 2 },
    iconWrap:          { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
    actionContent:     { flex: 1, marginRight: 10 },
    actionTitle:       { fontSize: 15, fontWeight: '800', marginBottom: 4 },
    actionDescription: { fontSize: 13, lineHeight: 18 },
    ownerLoadingWrap:  { paddingVertical: 16, alignItems: 'center', justifyContent: 'center' },
    dangerCard:        { borderWidth: 1, borderRadius: 20, padding: 16, marginBottom: 8 },
    dangerHeader:      { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 14 },
    dangerIconWrap:    { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
    dangerTitle:       { fontSize: 16, fontWeight: '800', marginBottom: 4 },
    dangerDescription: { fontSize: 13, lineHeight: 20 },
    dangerButton:      { borderWidth: 1, borderColor: '#F1C0C6', backgroundColor: '#FFF6F7', borderRadius: 14, paddingVertical: 15, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
    dangerButtonText:  { color: '#DC3545', fontWeight: '800', fontSize: 14 },
  });

export default CommunityManage;