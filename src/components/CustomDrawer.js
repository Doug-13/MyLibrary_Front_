import React, { useState, useEffect, useContext, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Image,
  StyleSheet,
  Alert,
} from 'react-native';
import { DrawerContentScrollView } from '@react-navigation/drawer';
import { useNavigation } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import IconCommunity from 'react-native-vector-icons/MaterialCommunityIcons';
import { AuthContext } from '../../context/AuthContext';
import { ThemeContext } from '../../context/ThemeContext';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDarkMode } from '../../src/hooks/useDarkMode.js'; // ✅ ajuste o caminho se necessário
import { APP_VERSION } from '../config/appConfig.js';
import { t } from '../i18n';

const RADIUS = 12;
const ELEV   = 2;
const SP     = 16;
const AVATAR = 72;

// ── Cores dinâmicas baseadas no modo ─────────────────────────────────────────
const getColors = (isDark) => ({
  primary:       '#F3D00F',
  secondary:     '#4E8CFF',
  bg:            isDark ? '#121212' : '#F8F9FA',
  card:          isDark ? '#1E1E1E' : '#FFFFFF',
  cardAlt:       isDark ? '#2A2A2A' : '#FFFFFF',  // cards de menu
  text:          isDark ? '#FFFFFF' : '#2D3436',
  textSecondary: isDark ? '#B0B0B0' : '#636E72',
  label:         isDark ? '#555555' : '#B2BEC3',
  border:        isDark ? '#2C2C2C' : '#E0E0E0',
  borderActive:  '#F3D00F',
  itemActive:    isDark ? '#2C2200' : '#FFF7CC',
  iconBg:        isDark ? '#2A2A2A' : '#F1F5F9',
  iconBgActive:  isDark ? '#4A3A00' : '#FDE68A',
  headerBorder:  isDark ? '#3A3208' : '#F6E68B',
  headerBg:      '#F3D00F',
  footerBg:      isDark ? '#1E1E1E' : '#FFFFFF',
  footerBorder:  isDark ? '#2C2C2C' : '#E0E0E0',
  error:         '#DC3545',
  success:       '#28A745',
  logoutBorder:  '#E9CC16',
});

// ── MenuItem com cores dinâmicas ──────────────────────────────────────────────
const MenuItem = React.memo(function MenuItem({
  icon, label, onPress, active = false, isCommunity = false, colors,
}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.9}
      hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
      style={[
        styles.item,
        {
          backgroundColor: active ? colors.itemActive  : colors.cardAlt,
          borderColor:     active ? colors.borderActive : colors.border,
        },
      ]}
    >
      <View style={[
        styles.itemIconWrap,
        { backgroundColor: active ? colors.iconBgActive : colors.iconBg },
      ]}>
        {isCommunity ? (
          <IconCommunity name={icon} size={20} color={active ? colors.text : colors.textSecondary} />
        ) : (
          <Icon name={icon} size={20} color={active ? colors.text : colors.textSecondary} />
        )}
      </View>

      <Text style={[styles.itemLabel, { color: colors.text }]} numberOfLines={1}>
        {label}
      </Text>

      <Icon name="chevron-right" size={20} color={active ? colors.text : colors.textSecondary} />
    </TouchableOpacity>
  );
});

// ─────────────────────────────────────────────────────────────────────────────
const CustomDrawerContent = (props) => {
  const navigation = useNavigation();
  const insets     = useSafeAreaInsets();

  const { logout, user } = useContext(AuthContext);
  const { theme }        = useContext(ThemeContext);
  const isDarkMode       = useDarkMode();                    // ✅
  const colors           = useMemo(() => getColors(isDarkMode), [isDarkMode]);

  const [userName, setUserName] = useState('');

  const currentRoute = useMemo(() => {
    const idx = props?.state?.index ?? 0;
    return props?.state?.routeNames?.[idx];
  }, [props?.state]);

  useEffect(() => {
    if (user?.data?.nome) setUserName(user.data.nome);
  }, [user]);

  const fotoUrl = user?.data?.foto_url;

  const goHome        = useCallback(() => props.navigation.navigate('HomeTabs'),       [props.navigation]);
  const goBibliotech  = useCallback(() => props.navigation.navigate('Bibliotech'),     [props.navigation]);
  const goStats       = useCallback(() => props.navigation.navigate('Estatisticas'),   [props.navigation]);
  const goRanking     = useCallback(() => props.navigation.navigate('Ranking'),        [props.navigation]);
  const goChallenges  = useCallback(() => props.navigation.navigate('ChallengesHome'), [props.navigation]);
  const goCommunities = useCallback(() => props.navigation.navigate('CommunitiesHome'),[props.navigation]);
  const goSett        = useCallback(() => props.navigation.navigate('Settings'),       [props.navigation]);
  const goInvite      = useCallback(() => props.navigation.navigate('InviteFriends'),  [props.navigation]);
  const goImport      = useCallback(() => props.navigation.navigate('ImportGoodreads'),[props.navigation]);

  const handleLogout = useCallback(() => {
    Alert.alert(
      t('Sair da conta'),
      t('Deseja realmente sair?'),
      [
        { text: t('Cancelar'), style: 'cancel' },
        {
          text: t('Sair'),
          style: 'destructive',
          onPress: () => logout(() => navigation.navigate('Login')),
        },
      ],
      { cancelable: true },
    );
  }, [logout, navigation]);

  const bottomPad = Math.max(insets.bottom, 12);

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: colors.bg }]} edges={['top', 'bottom']}>

      {/* ── HEADER ── */}
      <View style={[styles.header, {
        backgroundColor: colors.headerBg,
        borderBottomColor: colors.headerBorder,
      }]}>
        <View style={[styles.avatarWrap, { borderColor: colors.border }]}>
          <Image
            source={fotoUrl ? { uri: fotoUrl } : require('../../assets/logo_Preto.png')}
            style={styles.avatar}
          />
          <View style={[styles.statusDot, {
            backgroundColor: colors.success,
            borderColor:     colors.headerBg,
          }]} />
        </View>

        <View style={{ alignItems: 'center', marginTop: 8, paddingHorizontal: SP }}>
          <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
            {userName || t('Olá!')}
          </Text>
          <Text style={[styles.caption, { color: colors.text }]} numberOfLines={1}>
            {user?.data?.email || t('Bem-vindo(a) 👋')}
          </Text>
        </View>
      </View>

      {/* ── SCROLL ── */}
      <DrawerContentScrollView
        {...props}
        style={{ flex: 1, backgroundColor: colors.bg }}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: 10 }]}
      >
        {/* Seção Geral */}
        <View style={styles.sectionTitleWrap}>
          <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>{t('Geral')}</Text>
        </View>

        <View style={styles.itemsWrap}>
          <MenuItem
            icon="home"
            label={t('Início')}
            active={currentRoute === 'HomeTabs'}
            onPress={goHome}
            colors={colors}
          />
          <MenuItem
            icon="library-books"
            label={t('Bibliotech')}
            active={currentRoute === 'Bibliotech'}
            onPress={goBibliotech}
            colors={colors}
          />
          <MenuItem
            icon="insert-chart-outlined"
            label={t('Estatísticas')}
            active={currentRoute === 'Estatisticas'}
            onPress={goStats}
            colors={colors}
          />
          <MenuItem
            icon="leaderboard"
            label={t('Ranking')}
            active={currentRoute === 'Ranking'}
            onPress={goRanking}
            colors={colors}
          />
          <MenuItem
            icon="emoji-events"
            label={t('Desafios')}
            active={
              currentRoute === 'ChallengesHome'   ||
              currentRoute === 'CreateChallenge'  ||
              currentRoute === 'ChallengeDetail'  ||
              currentRoute === 'ChallengeInvites' ||
              currentRoute === 'NewChallengePost'
            }
            onPress={goChallenges}
            colors={colors}
          />
        </View>

        {/* Seção Comunidade */}
        <View style={styles.sectionTitleWrap}>
          <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>{t('Comunidade')}</Text>
        </View>

        <View style={styles.itemsWrap}>
          <MenuItem
            icon="account-multiple"
            label={t('Comunidades')}
            active={
              currentRoute === 'Communities'              ||
              currentRoute === 'CommunitiesHome'          ||
              currentRoute === 'CommunityDetail'          ||
              currentRoute === 'CreateCommunity'          ||
              currentRoute === 'CommunityMembers'         ||
              currentRoute === 'CreateCommunityPost'      ||
              currentRoute === 'CommunityPendingRequests'
            }
            onPress={goCommunities}
            isCommunity
            colors={colors}
          />
          <MenuItem
            icon="card-giftcard"
            label={t('Convidar amigos (+50 XP)')}
            active={currentRoute === 'InviteFriends'}
            onPress={goInvite}
            colors={colors}
          />
        </View>

        {/* Seção Outros */}
        <View style={styles.sectionTitleWrap}>
          <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>{t('Outros')}</Text>
        </View>

        <View style={styles.itemsWrap}>
          <MenuItem
            icon="file-upload"
            label={t('Importar do Goodreads')}
            active={currentRoute === 'ImportGoodreads'}
            onPress={goImport}
            colors={colors}
          />
          <MenuItem
            icon="settings"
            label={t('Configurações')}
            active={currentRoute === 'Settings'}
            onPress={goSett}
            colors={colors}
          />
        </View>
      </DrawerContentScrollView>

      {/* ── FOOTER ── */}
      <View style={[styles.footer, {
        paddingBottom:   14 + bottomPad,
        backgroundColor: colors.footerBg,
        borderTopColor:  colors.footerBorder,
      }]}>
        <TouchableOpacity
          onPress={handleLogout}
          style={[styles.logoutBtn, { borderColor: colors.logoutBorder }]}
          activeOpacity={0.9}
          hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
        >
          <Icon name="logout" size={20} color={colors.text} />
          <Text style={[styles.logoutTxt, { color: colors.text }]}>{t('Sair')}</Text>
        </TouchableOpacity>

          <Text style={[styles.version, { color: colors.label }]}>{t('Versão {{version}}', { version: APP_VERSION })}</Text>


      </View>
    </SafeAreaView>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  root: { flex: 1 },

  header: {
    alignItems:      'center',
    paddingTop:      18,
    paddingBottom:   14,
    borderBottomWidth: 1,
  },

  avatarWrap: {
    width:        AVATAR,
    height:       AVATAR,
    borderRadius: AVATAR / 2,
    backgroundColor: '#FFFFFF',
    borderWidth:  2,
    elevation:    ELEV,
    shadowColor:  '#000',
    shadowOpacity: 0.05,
    shadowRadius:  8,
    shadowOffset:  { width: 0, height: 4 },
    position:     'relative',
  },
  avatar: {
    width:        '100%',
    height:       '100%',
    borderRadius: AVATAR / 2,
    resizeMode:   'cover',
  },
  statusDot: {
    position:     'absolute',
    bottom:       -2,
    right:        -2,
    width:        16,
    height:       16,
    borderRadius: 8,
    borderWidth:  2,
  },

  name:    { marginTop: 8, fontSize: 16, fontWeight: '800' },
  caption: { fontSize: 13 },

  scrollContent:    { paddingTop: 8 },
  sectionTitleWrap: { paddingHorizontal: SP, paddingVertical: 8 },
  sectionTitle:     { fontWeight: '800', fontSize: 12, letterSpacing: 0.4 },

  itemsWrap: { paddingHorizontal: 12, paddingBottom: 8, gap: 8 },

  item: {
    flexDirection:  'row',
    alignItems:     'center',
    gap:            12,
    borderWidth:    1,
    paddingVertical:   12,
    paddingHorizontal: 12,
    borderRadius:   RADIUS,
    elevation:      ELEV,
    shadowColor:    '#000',
    shadowOpacity:  0.05,
    shadowRadius:   6,
    shadowOffset:   { width: 0, height: 2 },
  },
  itemIconWrap: {
    width:        34,
    height:       34,
    borderRadius: 10,
    alignItems:   'center',
    justifyContent: 'center',
  },
  itemLabel: { flex: 1, fontWeight: '700' },

  footer: {
    paddingTop:       14,
    paddingHorizontal: SP,
    borderTopWidth:   1,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           10,
    backgroundColor: '#F3D00F',
    borderWidth:   1,
    paddingHorizontal: 14,
    paddingVertical:   10,
    borderRadius:  RADIUS,
  },
  logoutTxt: { fontWeight: '800' },
  version:   { marginTop: 8, fontSize: 11, textAlign: 'center' },
});

export default CustomDrawerContent;