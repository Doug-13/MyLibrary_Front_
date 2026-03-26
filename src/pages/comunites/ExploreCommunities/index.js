import React, { useCallback, useContext, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  Image,
  StatusBar,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import Ionicons from 'react-native-vector-icons/Ionicons';
import axios from 'axios';

import { ThemeContext } from '../../../../context/ThemeContext.js';
import { API_BASE_URL } from '../../../config/api.js';
import { useDarkMode } from '../../../hooks/useDarkMode.js';

const CARD_HEIGHT = 100; // ✅ altura fixa do card — controla tudo

const ExploreCommunities = () => {
  const navigation = useNavigation();
  const { theme } = useContext(ThemeContext);
  const isDarkMode = useDarkMode();

  const [search, setSearch]           = useState('');
  const [communities, setCommunities] = useState([]);
  const [loading, setLoading]         = useState(true);
  const [refreshing, setRefreshing]   = useState(false);

  const inputTextColor = isDarkMode ? '#FFFFFF' : '#2D3436';

  const ui = useMemo(() => ({
    headerBorder:      isDarkMode ? '#3A3208'                : '#F6E68B',
    heroCard:          isDarkMode ? '#1C1600'                : '#FFF6B0',
    heroIconBg:        isDarkMode ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.75)',
    softBlue:          isDarkMode ? '#1E2C42'                : '#EEF4FF',
    whiteSoft:         isDarkMode ? 'rgba(255,255,255,0.10)' : '#FFFFFF',
    searchBg:          isDarkMode ? '#1A1A1A'                : '#FFFFFF',
    searchBorder:      isDarkMode ? '#3A3A3A'                : '#E0E0E0',
    heroTextPrimary:   isDarkMode ? '#FFFFFF'                : '#2D3436',
    heroTextSecondary: isDarkMode ? '#CCCCCC'                : '#636E72',
  }), [isDarkMode]);

  const onPrimary = '#2D3436';
  const styles    = useMemo(() => createStyles(theme, ui), [theme, ui]);

  const fetchCommunities = async (customSearch = '') => {
    try {
      const response = await axios.get(`${API_BASE_URL}/communities`, {
        params: { search: customSearch || undefined, limit: 30, page: 1 },
      });
      setCommunities(response?.data?.data || []);
    } catch (error) {
      console.log('Erro ao buscar comunidades:', error?.response?.data || error?.message);
      setCommunities([]);
    }
  };

  const loadInitial = async () => {
    try { setLoading(true); await fetchCommunities(search); }
    finally { setLoading(false); }
  };

  const onRefresh = async () => {
    try { setRefreshing(true); await fetchCommunities(search); }
    finally { setRefreshing(false); }
  };

  useFocusEffect(useCallback(() => { loadInitial(); }, []));

  const handleSearch = async () => {
    setLoading(true);
    await fetchCommunities(search);
    setLoading(false);
  };

  const getTypeLabel = type => ({ open: 'Aberta', closed: 'Fechada', private: 'Privada' }[type] || type);

  const renderCommunityCard = item => (
    <TouchableOpacity
      key={item._id}
      style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}
      activeOpacity={0.92}
      onPress={() => navigation.navigate('CommunityDetail', { communityId: item._id })}
    >
      <View style={styles.cardRow}>

        {/* ✅ Imagem com dimensões fixas e resizeMode correto */}
        <View style={styles.coverWrap}>
          {item.coverImage
            ? (
              <Image
                source={{ uri: item.coverImage }}
                style={styles.coverImage}
                resizeMode="cover"
              />
            )
            : (
              <View style={[styles.coverPlaceholder, { backgroundColor: ui.softBlue }]}>
                <Icon name="groups" size={28} color={theme.secondary || '#4E8CFF'} />
              </View>
            )}
        </View>

        {/* Conteúdo */}
        <View style={styles.cardContent}>
          <View style={styles.cardTopRow}>
            <Text style={[styles.cardTitle, { color: theme.text }]} numberOfLines={1}>
              {item.name}
            </Text>
            <View style={[styles.typeBadge, { backgroundColor: ui.whiteSoft }]}>
              <Text style={[styles.typeBadgeText, { color: theme.textSecondary }]}>
                {getTypeLabel(item.type)}
              </Text>
            </View>
          </View>

          <Text
            style={[styles.cardDescription, { color: theme.textSecondary }]}
            numberOfLines={2}
          >
            {item.description || 'Sem descrição disponível.'}
          </Text>

          <View style={styles.cardMetaRow}>
            <View style={styles.metaItem}>
              <Ionicons name="people-outline" size={13} color={theme.textSecondary} />
              <Text style={[styles.metaText, { color: theme.textSecondary }]}>
                {item.memberCount || 0} membros
              </Text>
            </View>
            {!!item.category && (
              <View style={styles.metaItem}>
                <Ionicons name="book-outline" size={13} color={theme.textSecondary} />
                <Text
                  style={[styles.metaText, { color: theme.textSecondary }]}
                  numberOfLines={1}
                >
                  {item.category}
                </Text>
              </View>
            )}
          </View>
        </View>

        {/* Chevron */}
        <View style={styles.chevronWrap}>
          <Ionicons name="chevron-forward" size={18} color={theme.textSecondary} />
        </View>

      </View>
    </TouchableOpacity>
  );

  const HeaderBar = () => (
    <View style={[styles.header, { backgroundColor: theme.primary, borderBottomColor: ui.headerBorder }]}>
      <View style={styles.topBar}>
        <TouchableOpacity
          onPress={() => navigation.navigate('CommunitiesHome')}
          style={[styles.iconBtn, { backgroundColor: 'transparent' }]}
          accessibilityLabel="Voltar"
        >
          <Ionicons name="chevron-back" size={22} color={onPrimary} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: onPrimary }]}>Explorar</Text>
        <TouchableOpacity
          onPress={() => navigation.navigate('CommunitiesHome')}
          style={[styles.iconBtn, { backgroundColor: 'transparent' }]}
          accessibilityLabel="Ir para comunidades"
        >
          <Ionicons name="home-outline" size={20} color={onPrimary} />
        </TouchableOpacity>
      </View>
    </View>
  );

  if (loading) {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.bg || theme.background }]}>
        <StatusBar barStyle="dark-content" backgroundColor={theme.primary} translucent={false} />
        <HeaderBar />
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color={theme.primary || '#F3D00F'} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.bg || theme.background }]}>
      <StatusBar barStyle="dark-content" backgroundColor={theme.primary} translucent={false} />
      <HeaderBar />

      <ScrollView
        style={[styles.container, { backgroundColor: theme.bg || theme.background }]}
        contentContainerStyle={styles.contentContainer}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        showsVerticalScrollIndicator={false}
      >
        {/* HERO CARD */}
        <View style={[styles.heroCard, { backgroundColor: ui.heroCard }]}>
          <View style={styles.heroHeader}>
            <View style={[styles.heroIconWrap, { backgroundColor: ui.heroIconBg }]}>
              <Icon name="travel-explore" size={24} color={ui.heroTextPrimary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.heroTitle, { color: ui.heroTextPrimary }]}>Explorar comunidades</Text>
              <Text style={[styles.heroSubtitle, { color: ui.heroTextSecondary }]}>
                Descubra clubes, leitores e espaços literários para acompanhar, participar e trocar experiências.
              </Text>
            </View>
          </View>

          {/* BUSCA */}
          <View style={styles.searchRow}>
            <View style={[styles.searchInputWrap, { backgroundColor: ui.searchBg, borderColor: ui.searchBorder }]}>
              <Ionicons name="search-outline" size={18} color={theme.textSecondary} />
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder="Buscar por nome ou categoria"
                placeholderTextColor={theme.textSecondary}
                style={[styles.searchInput, { color: inputTextColor }]}
                returnKeyType="search"
                onSubmitEditing={handleSearch}
                keyboardAppearance={isDarkMode ? 'dark' : 'light'}
                selectionColor={isDarkMode ? '#FFD700' : '#2D3436'}
              />
            </View>
            <TouchableOpacity style={styles.searchButton} onPress={handleSearch} activeOpacity={0.9}>
              <Ionicons name="arrow-forward" size={18} color="#2D3436" />
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle,    { color: theme.text }]}>Comunidades disponíveis</Text>
          <Text style={[styles.sectionSubtitle, { color: theme.textSecondary }]}>
            Visualize grupos de forma mais compacta e rápida
          </Text>
        </View>

        {communities.length === 0 ? (
          <View style={[styles.emptyCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <Ionicons name="people-circle-outline" size={42} color={theme.textSecondary} />
            <Text style={[styles.emptyTitle, { color: theme.text }]}>Nenhuma comunidade encontrada</Text>
            <Text style={[styles.emptyText,  { color: theme.textSecondary }]}>
              Tente outro termo de busca ou crie a primeira comunidade.
            </Text>
          </View>
        ) : communities.map(renderCommunityCard)}
      </ScrollView>
    </SafeAreaView>
  );
};

const createStyles = (theme, ui) =>
  StyleSheet.create({
    safeArea:         { flex: 1 },
    header:           { paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1 },
    topBar:           { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    headerTitle:      { flex: 1, textAlign: 'center', fontSize: 20, fontWeight: '800', marginHorizontal: 12 },
    iconBtn:          { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
    container:        { flex: 1 },
    contentContainer: { padding: 16, paddingBottom: 28 },
    centerState:      { flex: 1, alignItems: 'center', justifyContent: 'center' },

    heroCard:     { borderRadius: 20, padding: 18, marginBottom: 18, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 10, elevation: 2 },
    heroHeader:   { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 16 },
    heroIconWrap: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
    heroTitle:    { fontSize: 22, fontWeight: '800', marginBottom: 4 },
    heroSubtitle: { fontSize: 14, lineHeight: 20 },

    searchRow:       { flexDirection: 'row', gap: 10 },
    searchInputWrap: { flex: 1, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 14, paddingHorizontal: 12, minHeight: 48 },
    searchInput:     { flex: 1, marginLeft: 8, fontSize: 14 },
    searchButton:    { width: 48, height: 48, borderRadius: 14, backgroundColor: theme.primary || '#F3D00F', alignItems: 'center', justifyContent: 'center' },

    sectionHeader:   { marginBottom: 12 },
    sectionTitle:    { fontSize: 18, fontWeight: '800', marginBottom: 4 },
    sectionSubtitle: { fontSize: 13 },

    // ✅ Card: altura fixa, sem overflow para não cortar a imagem
    card:    {
      borderRadius: 16,
      borderWidth: 1,
      marginBottom: 10,
      overflow: 'hidden',
      height: CARD_HEIGHT,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.04,
      shadowRadius: 4,
      elevation: 2,
    },
    // ✅ Row ocupa exatamente a altura do card
    cardRow: {
      flexDirection: 'row',
      alignItems: 'stretch',
      height: CARD_HEIGHT,
    },
    // ✅ coverWrap: largura fixa, altura total do card
    coverWrap: {
      width: CARD_HEIGHT,          // quadrado — mesma medida da altura
      height: CARD_HEIGHT,
      flexShrink: 0,
    },
    // ✅ coverImage preenche o quadrado inteiro com resizeMode="cover"
    coverImage: {
      width: CARD_HEIGHT,
      height: CARD_HEIGHT,
    },
    coverPlaceholder: {
      width: CARD_HEIGHT,
      height: CARD_HEIGHT,
      alignItems: 'center',
      justifyContent: 'center',
    },

    cardContent:  { flex: 1, paddingVertical: 10, paddingHorizontal: 12, justifyContent: 'center' },
    cardTopRow:   { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },
    cardTitle:    { flex: 1, fontSize: 15, fontWeight: '800' },
    typeBadge:    { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
    typeBadgeText:{ fontSize: 11, fontWeight: '700' },

    cardDescription: { fontSize: 12, lineHeight: 17, marginBottom: 6 },
    cardMetaRow:     { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    metaItem:        { flexDirection: 'row', alignItems: 'center', gap: 4, maxWidth: '55%' },
    metaText:        { fontSize: 11, fontWeight: '600', flexShrink: 1 },

    chevronWrap: { width: 26, alignItems: 'center', justifyContent: 'center', marginRight: 4 },

    emptyCard:  { borderRadius: 18, borderWidth: 1, padding: 22, alignItems: 'center', marginTop: 4 },
    emptyTitle: { marginTop: 10, fontSize: 16, fontWeight: '800', textAlign: 'center' },
    emptyText:  { marginTop: 6, textAlign: 'center', lineHeight: 20, fontSize: 13 },
  });

export default ExploreCommunities;