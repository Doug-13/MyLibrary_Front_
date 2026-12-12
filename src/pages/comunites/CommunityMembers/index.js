import React, { useCallback, useContext, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  StatusBar,
  Image,
} from 'react-native';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import Ionicons from 'react-native-vector-icons/Ionicons';
import axios from 'axios';

import { ThemeContext } from '../../../../context/ThemeContext.js';
import { AuthContext } from '../../../../context/AuthContext.js';
import { API_BASE_URL } from '../../../config/api.js';
import { t } from '../../../i18n';
import { useDarkMode } from '../../../hooks/useDarkMode.js'; // ✅ hook correto

const PAGE_SIZE = 10;

const CommunityMembers = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const { communityId, communityName, isManager } = route.params || {};

  const { theme } = useContext(ThemeContext);        // ✅ removido isDarkMode daqui
  const isDarkMode = useDarkMode();                  // ✅ derivado corretamente
  const { userToken, userMongoId } = useContext(AuthContext);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [members, setMembers] = useState([]);
  const [search, setSearch] = useState('');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const onPrimary      = '#2D3436';
  const headerBorder   = isDarkMode ? '#3A3208'                : '#F6E68B';
  const heroBg         = isDarkMode ? '#1C1600'                : '#FFF6B0';
  const heroText       = isDarkMode ? '#FFFFFF'                : '#2D3436';
  const heroTextSub    = isDarkMode ? '#CCCCCC'                : '#636E72';
  const statCardBg     = isDarkMode ? '#2C2200'                : 'rgba(255,255,255,0.78)';
  const statBorder     = isDarkMode ? '#5A4A00'                : 'transparent';
  const heroIconBg     = isDarkMode ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.75)';
  const softBlue       = isDarkMode ? '#1E2C42'                : '#EEF4FF';
  const whiteSoft      = isDarkMode ? 'rgba(255,255,255,0.10)' : '#FFFFFF';
  const searchBg       = isDarkMode ? '#1A1A1A'                : '#F5F5F5';
  const searchBorder   = isDarkMode ? '#3A3A3A'                : '#E0E0E0';
  const dangerSoft     = isDarkMode ? '#3A1F24'                : '#FFF1F3';
  const dangerBorder   = isDarkMode ? '#6B2C35'                : '#F1C0C6';

  const promoteButtonBg     = isDarkMode ? '#1A2535' : '#EEF5FF';
  const promoteButtonBorder = isDarkMode ? '#2A3A55' : '#CFE0FF';
  const demoteButtonBg      = isDarkMode ? '#2A1F0A' : '#FFF8EC';
  const demoteButtonBorder  = isDarkMode ? '#5A3A00' : '#FFD580';
  const removeButtonBg      = isDarkMode ? '#2A1215' : '#FFF6F7';
  const removeButtonBorder  = isDarkMode ? '#5A2030' : '#F1C0C6';

  // ✅ cor do texto dos inputs
  const inputTextColor = isDarkMode ? '#FFFFFF' : '#2D3436';

  const styles = useMemo(() => createStyles(theme), [theme]);

  const fetchMembers = async () => {
    const response = await axios.get(`${API_BASE_URL}/communities/${communityId}/members`, {
      params: { page: 1, limit: 100 },
      headers: { Authorization: `Bearer ${userToken}` },
    });
    return response?.data?.data || [];
  };

  const sortMembers = data =>
    [...data].sort((a, b) =>
      getUserName(a).toLowerCase().localeCompare(getUserName(b).toLowerCase()),
    );

  const load = async () => {
    try {
      setLoading(true);
      const data = await fetchMembers();
      setMembers(sortMembers(data));
    } catch (error) {
      console.log('Erro ao buscar membros:', error?.response?.data || error?.message);
      Alert.alert(t('Erro'), t('Não foi possível carregar os membros.'));
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    try {
      setRefreshing(true);
      const data = await fetchMembers();
      setMembers(sortMembers(data));
      setSearch('');
      setVisibleCount(PAGE_SIZE);
    } catch (error) {
      console.log('Erro ao atualizar membros:', error?.response?.data || error?.message);
    } finally {
      setRefreshing(false);
    }
  };

  useFocusEffect(useCallback(() => { if (communityId) load(); }, [communityId]));

  const promoteToModerator = async targetUserId => {
    try {
      await axios.patch(
        `${API_BASE_URL}/communities/${communityId}/members/${targetUserId}/role`,
        { role: 'moderator', userId: userMongoId },
        { headers: { Authorization: `Bearer ${userToken}` } },
      );
      Alert.alert(t('Sucesso'), t('Membro promovido para moderador.'));
      load();
    } catch (error) {
      Alert.alert(t('Erro'), error?.response?.data?.message || t('Não foi possível alterar o papel do membro.'));
    }
  };

  const demoteToMember = async targetUserId => {
    Alert.alert(t('Remover moderação'), t('Deseja remover o papel de moderador deste membro?'), [
      { text: t('Cancelar'), style: 'cancel' },
      {
        text: t('Remover'), style: 'destructive',
        onPress: async () => {
          try {
            await axios.patch(
              `${API_BASE_URL}/communities/${communityId}/members/${targetUserId}/role`,
              { role: 'member', userId: userMongoId },
              { headers: { Authorization: `Bearer ${userToken}` } },
            );
            Alert.alert(t('Sucesso'), t('Moderação removida.'));
            load();
          } catch (error) {
            Alert.alert(t('Erro'), error?.response?.data?.message || t('Não foi possível alterar o papel do membro.'));
          }
        },
      },
    ]);
  };

  const removeMember = async targetUserId => {
    Alert.alert(t('Remover membro'), t('Deseja realmente remover este membro?'), [
      { text: t('Cancelar'), style: 'cancel' },
      {
        text: t('Remover'), style: 'destructive',
        onPress: async () => {
          try {
            await axios.delete(
              `${API_BASE_URL}/communities/${communityId}/members/${targetUserId}`,
              { headers: { Authorization: `Bearer ${userToken}` } },
            );
            Alert.alert(t('Sucesso'), t('Membro removido com sucesso.'));
            load();
          } catch (error) {
            Alert.alert(t('Erro'), error?.response?.data?.message || t('Não foi possível remover o membro.'));
          }
        },
      },
    ]);
  };

  const deleteCommunity = async () => {
    Alert.alert(
      t('Excluir comunidade'),
      t('Deseja realmente excluir a comunidade "{{name}}"? Esta ação não poderá ser desfeita.', { name: communityName || t('Comunidade') }),
      [
        { text: t('Cancelar'), style: 'cancel' },
        {
          text: t('Excluir'), style: 'destructive',
          onPress: async () => {
            try {
              setDeleting(true);
              await axios.delete(`${API_BASE_URL}/communities/${communityId}`, {
                headers: { Authorization: `Bearer ${userToken}` },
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

  const getRoleLabel     = role => ({ owner: t('Criador'), moderator: t('Moderador'), member: t('Membro') }[role] || t('Participante'));
  const getUserObject    = item => (item?.user && typeof item.user === 'object') ? item.user : (item?.userId && typeof item.userId === 'object') ? item.userId : {};
  const getUserId        = item => { const u = getUserObject(item); return u?._id || u?.id || (typeof item?.userId === 'string' ? item.userId : null) || item?.participantId || null; };
  const getUserPhoto     = item => { const u = getUserObject(item); return u?.foto_perfil || u?.profileImage || null; };
  const getUserName      = item => { const u = getUserObject(item); return u?.nome_completo || u?.name || u?.nome || u?.fullName || u?.displayName || u?.username || t('Usuário'); };
  const getUserSubtitle  = item => { const u = getUserObject(item); return u?.username || u?.email || u?.apelido || getRoleLabel(item.role); };

  const filteredMembers = useMemo(() => {
    if (!search.trim()) return members;
    const q = search.trim().toLowerCase();
    return members.filter(item => {
      const name     = getUserName(item).toLowerCase();
      const subtitle = getUserSubtitle(item).toLowerCase();
      return name.includes(q) || subtitle.includes(q);
    });
  }, [members, search]);

  const visibleMembers = filteredMembers.slice(0, visibleCount);
  const hasMore        = filteredMembers.length > visibleCount;

  const handleSearchChange = text => { setSearch(text); setVisibleCount(PAGE_SIZE); };

  const renderMember = item => {
    const targetUserId = getUserId(item);
    const displayName  = getUserName(item);
    const subtitle     = getUserSubtitle(item);
    const photoUrl     = getUserPhoto(item);

    return (
      <View
        key={item._id || targetUserId || Math.random().toString()}
        style={[styles.memberCard, { backgroundColor: theme.card, borderColor: theme.border }]}
      >
        <View style={styles.memberTopRow}>
          <View style={styles.memberLeft}>
            {photoUrl ? (
              <Image source={{ uri: photoUrl }} style={[styles.avatarImage, { borderColor: theme.border }]} />
            ) : (
              <View style={[styles.avatarWrap, { backgroundColor: softBlue, borderColor: theme.border }]}>
                <Ionicons name="person-outline" size={18} color={theme.textSecondary} />
              </View>
            )}
            <View style={styles.memberInfo}>
              <Text style={[styles.memberName, { color: theme.text }]} numberOfLines={1}>{displayName}</Text>
              <Text style={[styles.memberRole, { color: theme.textSecondary }]} numberOfLines={1}>{subtitle}</Text>
            </View>
          </View>
          <View style={[styles.roleBadge, { backgroundColor: whiteSoft }]}>
            <Text style={[styles.roleBadgeText, { color: theme.textSecondary }]}>{getRoleLabel(item.role)}</Text>
          </View>
        </View>

        {isManager && item.role !== 'owner' && !!targetUserId && (
          <View style={styles.memberActions}>
            {item.role === 'member' ? (
              <TouchableOpacity
                style={[styles.promoteButton, { backgroundColor: promoteButtonBg, borderColor: promoteButtonBorder }]}
                activeOpacity={0.9}
                onPress={() => promoteToModerator(targetUserId)}
              >
                <Text style={styles.promoteButtonText}>{t('Promover moderador')}</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={[styles.demoteButton, { backgroundColor: demoteButtonBg, borderColor: demoteButtonBorder }]}
                activeOpacity={0.9}
                onPress={() => demoteToMember(targetUserId)}
              >
                <Text style={styles.demoteButtonText}>{t('Remover moderação')}</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={[styles.removeButton, { backgroundColor: removeButtonBg, borderColor: removeButtonBorder }]}
              activeOpacity={0.9}
              onPress={() => removeMember(targetUserId)}
            >
              <Text style={styles.removeButtonText}>{t('Remover')}</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.bg || theme.background }]}>
        <StatusBar barStyle="dark-content" backgroundColor={theme.primary} translucent={false} />
        <View style={[styles.header, { backgroundColor: theme.primary, borderBottomColor: headerBorder }]}>
          <View style={styles.heroRow}>
            <TouchableOpacity onPress={() => navigation.navigate('CommunityDetail', { communityId })} style={styles.iconBtn}>
              <Ionicons name="chevron-back" size={22} color={onPrimary} />
            </TouchableOpacity>
            <Text style={[styles.headerTitle, { color: onPrimary }]}>{t('Membros')}</Text>
            <View style={styles.iconBtn} />
          </View>
        </View>
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color={theme.primary || '#F3D00F'} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.bg || theme.background }]}>
      <StatusBar barStyle="dark-content" backgroundColor={theme.primary} translucent={false} />

      <View style={[styles.header, { backgroundColor: theme.primary, borderBottomColor: headerBorder }]}>
        <View style={styles.heroRow}>
          <TouchableOpacity onPress={() => navigation.navigate('CommunityDetail', { communityId })} style={styles.iconBtn} accessibilityLabel={t('Voltar')}>
            <Ionicons name="chevron-back" size={22} color={onPrimary} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: onPrimary }]}>{t('Membros')}</Text>
          <TouchableOpacity onPress={() => navigation.navigate('CommunitiesHome')} style={styles.iconBtn} accessibilityLabel={t('Ir para comunidades')}>
            <Ionicons name="home-outline" size={20} color={onPrimary} />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        style={[styles.container, { backgroundColor: theme.bg || theme.background }]}
        contentContainerStyle={styles.contentContainer}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.heroCard, { backgroundColor: heroBg }]}>
          <View style={styles.heroHeader}>
            <View style={[styles.heroIconWrap, { backgroundColor: heroIconBg }]}>
              <Icon name="groups" size={24} color={heroText} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.heroTitle, { color: heroText }]}>{t('Membros da comunidade')}</Text>
              <Text style={[styles.heroSubtitle, { color: heroTextSub }]}>
                {t('Gerencie os participantes de')}{' '}
                <Text style={{ fontWeight: '800', color: heroText }}>{communityName || t('Comunidade')}</Text>
              </Text>
            </View>
          </View>

          {/* <View style={styles.heroStatsRow}>
            {[
              { value: String(members.length), label: 'participantes' },
              { value: 'Moderação',            label: 'controle' },
              { value: 'Comunidade',           label: 'ativa' },
            ].map(stat => (
              <View
                key={stat.value}
                style={[styles.heroStatCard, { backgroundColor: statCardBg, borderWidth: isDarkMode ? 1 : 0, borderColor: statBorder }]}
              >
                <Text style={[styles.heroStatValue, { color: heroText }]}>{stat.value}</Text>
                <Text style={[styles.heroStatLabel, { color: heroTextSub }]}>{stat.label}</Text>
              </View>
            ))}
          </View> */}
        </View>

        {/* BUSCA — ✅ cor do texto corrigida */}
        <View style={[styles.searchBox, { backgroundColor: searchBg, borderColor: searchBorder }]}>
          <Ionicons name="search-outline" size={18} color={theme.textSecondary} />
          <TextInput
            style={[styles.searchInput, { color: inputTextColor }]}
            placeholder={t('Buscar membro...')}
            placeholderTextColor={theme.textSecondary}
            value={search}
            onChangeText={handleSearchChange}
            returnKeyType="search"
            clearButtonMode="while-editing"
            keyboardAppearance={isDarkMode ? 'dark' : 'light'}
            selectionColor={isDarkMode ? '#FFD700' : '#2D3436'}
          />
          {!!search && (
            <TouchableOpacity onPress={() => handleSearchChange('')}>
              <Ionicons name="close-circle" size={18} color={theme.textSecondary} />
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('Lista de membros')}</Text>
          <Text style={[styles.sectionSubtitle, { color: theme.textSecondary }]}>
            {filteredMembers.length} participante{filteredMembers.length !== 1 ? 's' : ''} encontrado{filteredMembers.length !== 1 ? 's' : ''}
          </Text>
        </View>

        {filteredMembers.length === 0 ? (
          <View style={[styles.emptyCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <Ionicons name="people-outline" size={40} color={theme.textSecondary} />
            <Text style={[styles.emptyTitle, { color: theme.text }]}>
              {search ? t('Nenhum membro encontrado') : t('Sem participantes ainda')}
            </Text>
            <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
              {search ? t('Nenhum resultado para "{{query}}".', { query: search }) : t('Quando houver participantes na comunidade, eles aparecerão aqui.')}
            </Text>
          </View>
        ) : (
          <>
            {visibleMembers.map(renderMember)}
            {hasMore && (
              <TouchableOpacity
                style={[styles.loadMoreButton, { backgroundColor: theme.card, borderColor: theme.border }]}
                activeOpacity={0.8}
                onPress={() => setVisibleCount(prev => prev + PAGE_SIZE)}
              >
                <Ionicons name="add-circle-outline" size={20} color="#4E8CFF" />
                <Text style={styles.loadMoreText}>
                  {t('Ver mais')} {Math.min(PAGE_SIZE, filteredMembers.length - visibleCount)} membros
                </Text>
              </TouchableOpacity>
            )}
          </>
        )}

        {isManager && (
          <View style={[styles.deleteCommunityCard, { backgroundColor: dangerSoft, borderColor: dangerBorder }]}>
            <View style={styles.deleteCommunityHeader}>
              <Ionicons name="warning-outline" size={20} color="#DC3545" />
              <Text style={styles.deleteCommunityTitle}>{t('Zona de perigo')}</Text>
            </View>
            <Text style={[styles.deleteCommunityText, { color: theme.textSecondary }]}>
              {t('Exclua a comunidade permanentemente. Esta ação remove a comunidade da listagem e impede novos acessos.')}
            </Text>
            <TouchableOpacity
              style={styles.deleteCommunityButton}
              activeOpacity={0.9}
              onPress={deleteCommunity}
              disabled={deleting}
            >
              {deleting
                ? <ActivityIndicator size="small" color="#FFFFFF" />
                : <Text style={styles.deleteCommunityButtonText}>{t('Excluir comunidade')}</Text>}
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const createStyles = theme =>
  StyleSheet.create({
    safeArea:                  { flex: 1 },
    header:                    { paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1 },
    heroRow:                   { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    headerTitle:               { flex: 1, textAlign: 'center', fontSize: 20, fontWeight: '800', marginHorizontal: 12 },
    iconBtn:                   { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
    container:                 { flex: 1 },
    contentContainer:          { padding: 16, paddingBottom: 28 },
    centerState:               { flex: 1, alignItems: 'center', justifyContent: 'center' },
    heroCard:                  { borderRadius: 20, padding: 18, marginBottom: 18, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 10, elevation: 2 },
    heroHeader:                { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 18 },
    heroIconWrap:              { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
    heroTitle:                 { fontSize: 22, fontWeight: '800', marginBottom: 4 },
    heroSubtitle:              { fontSize: 14, lineHeight: 20 },
    heroStatsRow:              { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
    heroStatCard:              { flex: 1, borderRadius: 14, paddingVertical: 14, paddingHorizontal: 10, alignItems: 'center' },
    heroStatValue:             { fontSize: 18, fontWeight: '800', marginBottom: 4 },
    heroStatLabel:             { fontSize: 12, textAlign: 'center' },
    searchBox:                 { flexDirection: 'row', alignItems: 'center', borderRadius: 14, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 10, marginBottom: 18, gap: 8 },
    searchInput:               { flex: 1, fontSize: 14, paddingVertical: 0 },
    sectionHeader:             { marginBottom: 12 },
    sectionTitle:              { fontSize: 18, fontWeight: '800', marginBottom: 4 },
    sectionSubtitle:           { fontSize: 13 },
    emptyCard:                 { borderRadius: 18, borderWidth: 1, padding: 22, alignItems: 'center', marginTop: 4, marginBottom: 18 },
    emptyTitle:                { marginTop: 10, fontSize: 16, fontWeight: '800', textAlign: 'center' },
    emptyText:                 { marginTop: 6, textAlign: 'center', lineHeight: 20, fontSize: 13 },
    memberCard:                { borderRadius: 18, borderWidth: 1, padding: 14, marginBottom: 12, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.04, shadowRadius: 6, elevation: 2 },
    memberTopRow:              { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
    memberLeft:                { flexDirection: 'row', alignItems: 'center', flex: 1 },
    avatarWrap:                { width: 44, height: 44, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
    avatarImage:               { width: 44, height: 44, borderRadius: 22, borderWidth: 1 },
    memberInfo:                { marginLeft: 12, flex: 1 },
    memberName:                { fontSize: 15, fontWeight: '800' },
    memberRole:                { marginTop: 4, fontSize: 13, textTransform: 'capitalize' },
    roleBadge:                 { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6 },
    roleBadgeText:             { fontSize: 11, fontWeight: '700' },
    memberActions:             { flexDirection: 'row', gap: 10, marginTop: 14 },
    promoteButton:             { flex: 1, paddingVertical: 12, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
    promoteButtonText:         { color: '#4E8CFF', fontWeight: '800' },
    demoteButton:              { flex: 1, paddingVertical: 12, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
    demoteButtonText:          { color: '#E6A817', fontWeight: '800' },
    removeButton:              { flex: 1, paddingVertical: 12, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
    removeButtonText:          { color: '#DC3545', fontWeight: '800' },
    loadMoreButton:            { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 14, borderWidth: 1, paddingVertical: 14, marginBottom: 18 },
    loadMoreText:              { color: '#4E8CFF', fontWeight: '800', fontSize: 14 },
    deleteCommunityCard:       { borderRadius: 18, borderWidth: 1, padding: 16, marginTop: 8, marginBottom: 8 },
    deleteCommunityHeader:     { flexDirection: 'row', alignItems: 'center', marginBottom: 8, gap: 8 },
    deleteCommunityTitle:      { fontSize: 16, fontWeight: '800', color: '#DC3545' },
    deleteCommunityText:       { fontSize: 13, lineHeight: 20, marginBottom: 14 },
    deleteCommunityButton:     { backgroundColor: '#DC3545', borderRadius: 12, minHeight: 46, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
    deleteCommunityButtonText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  });

export default CommunityMembers;