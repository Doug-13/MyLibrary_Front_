import React, { useState, useContext, useCallback, useMemo } from 'react';
import {
  SafeAreaView,
  Text,
  StyleSheet,
  View,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  RefreshControl,
  StatusBar,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/Ionicons';
import axios from 'axios';

import { ThemeContext } from '../../../context/ThemeContext.js';
import { AuthContext } from '../../../context/AuthContext.js';
import { API_BASE_URL } from '../../config/api.js';
import { t } from '../../i18n';
import { useDarkMode } from '../../hooks/useDarkMode.js'; // ✅

const ChallengeInvites = () => {
  const navigation = useNavigation();
  const { userMongoId } = useContext(AuthContext);
  const { theme }       = useContext(ThemeContext);  // ✅ sem isDarkMode
  const isDarkMode      = useDarkMode();             // ✅ derivado corretamente

  const styles = useMemo(() => createStyles(theme, isDarkMode), [theme, isDarkMode]);

  const [invites, setInvites]               = useState([]);
  const [isLoading, setIsLoading]           = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState(null);
  const [refreshing, setRefreshing]         = useState(false);

  const onPrimary = theme?.newText || '#2D3436';

  const fetchInvites = async () => {
    try {
      setIsLoading(true);
      const response = await axios.get(`${API_BASE_URL}/challenges/invites`, {
        params: { userId: userMongoId },
      });
      setInvites(Array.isArray(response.data) ? response.data : []);
    } catch (error) {
      console.error('Erro ao buscar convites:', error?.response?.data || error.message);
      Alert.alert(t('Erro'), t('Não foi possível carregar os convites.'));
    } finally {
      setIsLoading(false);
    }
  };

  useFocusEffect(useCallback(() => { fetchInvites(); }, [userMongoId]));

  const onRefresh = async () => {
    try { setRefreshing(true); await fetchInvites(); }
    finally { setRefreshing(false); }
  };

  const handleAcceptInvite = async (challengeId) => {
    try {
      setActionLoadingId(challengeId);
      await axios.post(`${API_BASE_URL}/challenges/${challengeId}/accept`, { userId: userMongoId });
      Alert.alert(t('Sucesso'), t('Convite aceito com sucesso!'));
      fetchInvites();
    } catch (error) {
      console.error('Erro ao aceitar convite:', error?.response?.data || error.message);
      Alert.alert(t('Erro'), t('Não foi possível aceitar o convite.'));
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleDeclineInvite = async (challengeId) => {
    try {
      setActionLoadingId(challengeId);
      await axios.post(`${API_BASE_URL}/challenges/${challengeId}/decline`, { userId: userMongoId });
      Alert.alert(t('Sucesso'), t('Convite recusado.'));
      fetchInvites();
    } catch (error) {
      console.error('Erro ao recusar convite:', error?.response?.data || error.message);
      Alert.alert(t('Erro'), t('Não foi possível recusar o convite.'));
    } finally {
      setActionLoadingId(null);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar
        barStyle={isDarkMode ? 'light-content' : 'dark-content'}
        backgroundColor={theme.primary}
        translucent={false}
      />

      <View style={styles.topBar}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.iconBtn}
          accessibilityLabel={t('Voltar')}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Icon name="chevron-back" size={22} color={onPrimary} />
        </TouchableOpacity>
        <Text style={styles.topBarTitle}>{t('Convites')}</Text>
        <View style={styles.iconBtnPlaceholder} />
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContainer}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.primary} />
        }
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.heroCard}>
          <View style={styles.heroIconWrap}>
            <Icon name="mail-open-outline" size={22} color={theme.text} />
          </View>
          <View style={styles.heroTextWrap}>
            <Text style={styles.heroTitle}>{t('Seus convites de desafio')}</Text>
            <Text style={styles.heroSubtitle}>
              {t('Aceite para participar com amigos ou recuse quando não quiser entrar.')}
            </Text>
          </View>
        </View>

        {isLoading ? (
          <ActivityIndicator size="large" color={theme.primary} style={styles.loader} />
        ) : invites.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Icon name="mail-open-outline" size={48} color={theme.label} />
            <Text style={styles.emptyTitle}>{t('Nenhum convite pendente')}</Text>
            <Text style={styles.emptyText}>
              {t('Quando alguém te convidar, o convite aparecerá aqui.')}
            </Text>
          </View>
        ) : (
          invites.map(item => (
            <TouchableOpacity
              key={item._id}
              style={styles.card}
              activeOpacity={0.92}
              onPress={() => navigation.navigate('ChallengeDetail', { challengeId: item._id })}
            >
              <View style={styles.cardHeader}>
                <View style={styles.cardTitleBlock}>
                  <Text style={styles.cardTitle}>{item.title}</Text>
                  <Text style={styles.cardSubtitle}>
                    {item.type === 'group_reading' ? t('Leitura em grupo') : t('Livros por mês')}
                  </Text>
                </View>
                <View style={styles.inviteBadge}>
                  <Text style={styles.inviteBadgeText}>{t('Pendente')}</Text>
                </View>
              </View>

              {!!item.description && (
                <Text style={styles.cardDescription} numberOfLines={2}>
                  {item.description}
                </Text>
              )}

              <View style={styles.actionsRow}>
                <TouchableOpacity
                  style={[styles.acceptButton, actionLoadingId === item._id && styles.disabledButton]}
                  onPress={() => handleAcceptInvite(item._id)}
                  disabled={actionLoadingId === item._id}
                  activeOpacity={0.9}
                >
                  {actionLoadingId === item._id ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <>
                      <Icon name="checkmark" size={16} color="#FFFFFF" />
                      <Text style={styles.actionText}>{t('Aceitar')}</Text>
                    </>
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.declineButton, actionLoadingId === item._id && styles.disabledButton]}
                  onPress={() => handleDeclineInvite(item._id)}
                  disabled={actionLoadingId === item._id}
                  activeOpacity={0.9}
                >
                  {actionLoadingId === item._id ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <>
                      <Icon name="close" size={16} color="#FFFFFF" />
                      <Text style={styles.actionText}>{t('Recusar')}</Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

export default ChallengeInvites;

const createStyles = (theme, isDarkMode) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: theme.bg,
    },
    topBar: {
      backgroundColor:    theme.primary,
      borderBottomWidth:  1,
      borderBottomColor:  isDarkMode ? '#3A3208' : '#F6E68B',
      paddingHorizontal:  16,
      paddingVertical:    12,
      flexDirection:      'row',
      alignItems:         'center',
      justifyContent:     'space-between',
    },
    topBarTitle: {
      flex:        1,
      textAlign:   'center',
      fontSize:    20,
      fontWeight:  '800',
      color:       theme.newText,
      marginHorizontal: 12,
    },
    iconBtn: {
      width:          40,
      height:         40,
      borderRadius:   20,
      justifyContent: 'center',
      alignItems:     'center',
      backgroundColor: 'transparent',
    },
    iconBtnPlaceholder: { width: 40, height: 40 },
    scrollContainer:    { padding: 16, paddingBottom: 30 },

    heroCard: {
      backgroundColor: isDarkMode ? '#2A2410' : '#FFF6B0',
      borderRadius:    18,
      padding:         16,
      marginBottom:    16,
      flexDirection:   'row',
      alignItems:      'flex-start',
      borderWidth:     1,
      borderColor:     isDarkMode ? '#5A4D16' : '#F7E38F',
    },
    heroIconWrap: {
      width:           42,
      height:          42,
      borderRadius:    21,
      justifyContent:  'center',
      alignItems:      'center',
      backgroundColor: isDarkMode ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.7)',
      marginRight:     12,
    },
    heroTextWrap: { flex: 1 },
    heroTitle: {
      fontSize:   18,
      fontWeight: '800',
      color:      theme.text,
      marginBottom: 4,
    },
    heroSubtitle: {
      fontSize:   13,
      lineHeight: 19,
      color:      theme.textSecondary,
    },
    loader: { marginTop: 30 },

    card: {
      backgroundColor: theme.card,
      borderRadius:    16,
      padding:         16,
      marginBottom:    14,
      borderWidth:     1,
      borderColor:     theme.border,
      elevation:       2,
      shadowColor:     '#000',
      shadowOpacity:   0.08,
      shadowRadius:    6,
      shadowOffset:    { width: 0, height: 2 },
    },
    cardHeader:     { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 8 },
    cardTitleBlock: { flex: 1 },
    cardTitle:      { fontSize: 18, fontWeight: '800', color: theme.text, marginBottom: 4 },
    cardSubtitle:   { fontSize: 14, color: theme.textSecondary, marginBottom: 2 },
    inviteBadge: {
      marginLeft:      12,
      paddingHorizontal: 10,
      paddingVertical:  5,
      borderRadius:    999,
      backgroundColor: isDarkMode ? 'rgba(78,140,255,0.12)' : '#EEF4FF',
      borderWidth:     1,
      borderColor:     theme.secondary,
    },
    inviteBadgeText: { fontSize: 11, fontWeight: '700', color: theme.secondary },
    cardDescription: { fontSize: 14, color: theme.textSecondary, marginBottom: 14, lineHeight: 20 },

    actionsRow:    { flexDirection: 'row', gap: 10, marginTop: 4 },
    acceptButton: {
      flex:            1,
      backgroundColor: theme.success,
      paddingVertical: 12,
      borderRadius:    12,
      alignItems:      'center',
      justifyContent:  'center',
      flexDirection:   'row',
      gap:             6,
    },
    declineButton: {
      flex:            1,
      backgroundColor: theme.error,
      paddingVertical: 12,
      borderRadius:    12,
      alignItems:      'center',
      justifyContent:  'center',
      flexDirection:   'row',
      gap:             6,
    },
    actionText:     { color: '#FFFFFF', fontWeight: '800', fontSize: 14 },
    disabledButton: { opacity: 0.7 },

    emptyContainer: {
      marginTop:       40,
      backgroundColor: theme.card,
      borderRadius:    16,
      padding:         24,
      alignItems:      'center',
      borderWidth:     1,
      borderColor:     theme.border,
    },
    emptyTitle: {
      fontSize:   18,
      fontWeight: '800',
      color:      theme.text,
      marginTop:  12,
      marginBottom: 8,
    },
    emptyText: {
      fontSize:   14,
      color:      theme.textSecondary,
      textAlign:  'center',
      lineHeight: 20,
    },
  });