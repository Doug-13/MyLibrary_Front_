// Menu lateral – Modelo A "Gaveta limpa" (padrão de design MyLibrary).
// Sem faixa amarela: cabeçalho com avatar e nome, itens em lista agrupados,
// item ativo em pílula amarela clara. Cores vêm do tema (claro/escuro).
import React, { useContext, useMemo, useCallback } from 'react';
import { View, Text, TouchableOpacity, Image, StyleSheet, Alert } from 'react-native';
import { DrawerContentScrollView } from '@react-navigation/drawer';
import { useNavigation } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import IconCommunity from 'react-native-vector-icons/MaterialCommunityIcons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AuthContext } from '../../context/AuthContext';
import { ThemeContext } from '../../context/ThemeContext';
import { typography } from '../pages/Theme';
import { APP_VERSION } from '../config/appConfig.js';
import { t } from '../i18n';

const AVATAR = 52;

const CHALLENGE_ROUTES = ['ChallengesHome', 'CreateChallenge', 'ChallengeDetail', 'ChallengeInvites', 'NewChallengePost'];
const COMMUNITY_ROUTES = [
  'Communities', 'CommunitiesHome', 'CommunityDetail', 'CreateCommunity', 'CommunityMembers',
  'CreateCommunityPost', 'CommunityPendingRequests', 'ExploreCommunities', 'MyCommunities',
  'EditCommunity', 'CommunityManage',
];
const RANKING_ROUTES = ['Ranking', 'RankingUserDetail'];
const HELP_ROUTES = ['HelpCenterScreen', 'HelpArticle', 'AboutScreen', 'PrivacyScreen', 'TermsScreen'];

const MenuItem = React.memo(function MenuItem({ icon, label, onPress, active = false, community = false, badge, theme }) {
  const color = active ? theme.primaryText : theme.textSecondary;
  const IconCmp = community ? IconCommunity : Icon;
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.8}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      style={[styles.item, active && { backgroundColor: theme.primarySoft }]}
    >
      <IconCmp name={icon} size={22} color={color} />
      <Text
        style={[styles.itemLabel, { color: theme.text, fontWeight: active ? '900' : '600' }]}
        numberOfLines={1}
      >
        {label}
      </Text>
      {!!badge && (
        <View style={[styles.badge, { backgroundColor: theme.primary }]}>
          <Text style={[styles.badgeText, { color: theme.onPrimary }]}>{badge}</Text>
        </View>
      )}
    </TouchableOpacity>
  );
});

const SectionLabel = ({ children, theme }) => (
  <Text style={[typography.overline, styles.sectionLabel, { color: theme.textSecondary }]}>{children}</Text>
);

const CustomDrawerContent = (props) => {
  const navigation = useNavigation();
  const { logout, user, nome_completo, foto_perfil } = useContext(AuthContext);
  const { theme } = useContext(ThemeContext);

  const userName = nome_completo || user?.data?.nome || '';
  const fotoUrl = foto_perfil || user?.data?.foto_url;
  const initial = (userName.trim()[0] || 'M').toUpperCase();

  // Rota ativa (considera a rota aninhada nas abas de baixo)
  const currentRoute = useMemo(() => {
    const idx = props?.state?.index ?? 0;
    return props?.state?.routeNames?.[idx];
  }, [props?.state]);
  const is = (names) => names.includes(currentRoute);

  const go = useCallback((name, params) => props.navigation.navigate(name, params), [props.navigation]);

  const handleLogout = useCallback(() => {
    Alert.alert(
      t('Sair da conta'),
      t('Deseja realmente sair?'),
      [
        { text: t('Cancelar'), style: 'cancel' },
        { text: t('Sair'), style: 'destructive', onPress: () => logout(() => navigation.navigate('Login')) },
      ],
      { cancelable: true },
    );
  }, [logout, navigation]);

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: theme.surface }]} edges={['top', 'bottom']}>
      {/* Cabeçalho */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.profile}
          activeOpacity={0.8}
          onPress={() => go('HomeTabs', { screen: 'Perfil' })}
          accessibilityRole="button"
          accessibilityLabel={t('Ver meu perfil')}
        >
          <View style={[styles.avatar, { borderColor: theme.primary, backgroundColor: theme.primarySoft }]}>
            {fotoUrl ? (
              <Image source={{ uri: fotoUrl }} style={styles.avatarImg} />
            ) : (
              <Text style={[styles.avatarInitial, { color: theme.primaryText }]}>{initial}</Text>
            )}
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={[styles.name, { color: theme.text }]} numberOfLines={1}>
              {userName || t('Olá!')}
            </Text>
            <Text style={[typography.caption, { color: theme.textSecondary }]} numberOfLines={1}>
              {t('Ver meu perfil')}
            </Text>
          </View>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => props.navigation.closeDrawer()}
          style={styles.closeBtn}
          accessibilityRole="button"
          accessibilityLabel={t('Fechar menu')}
        >
          <Icon name="close" size={22} color={theme.textSecondary} />
        </TouchableOpacity>
      </View>

      {/* Itens */}
      <DrawerContentScrollView
        {...props}
        style={{ flex: 1 }}
        contentContainerStyle={styles.scroll}
      >
        <SectionLabel theme={theme}>{t('Biblioteca')}</SectionLabel>
        <MenuItem theme={theme} icon="home" label={t('Início')} active={is(['HomeTabs'])} onPress={() => go('HomeTabs')} />
        <MenuItem theme={theme} icon="library-books" label={t('Bibliotech')} active={is(['Bibliotech'])} onPress={() => go('Bibliotech')} />
        <MenuItem theme={theme} icon="insert-chart-outlined" label={t('Estatísticas')} active={is(['Estatisticas'])} onPress={() => go('Estatisticas')} />
        <MenuItem theme={theme} icon="file-upload" label={t('Importar do Goodreads')} active={is(['ImportGoodreads'])} onPress={() => go('ImportGoodreads')} />

        <SectionLabel theme={theme}>{t('Social')}</SectionLabel>
        <MenuItem theme={theme} community icon="account-multiple" label={t('Comunidades')} active={is(COMMUNITY_ROUTES)} onPress={() => go('CommunitiesHome')} />
        <MenuItem theme={theme} icon="emoji-events" label={t('Desafios')} active={is(CHALLENGE_ROUTES)} onPress={() => go('ChallengesHome')} />
        <MenuItem theme={theme} icon="leaderboard" label={t('Ranking')} active={is(RANKING_ROUTES)} onPress={() => go('Ranking')} />
        <MenuItem theme={theme} icon="card-giftcard" label={t('Convidar amigos')} badge="+50 XP" active={is(['InviteFriends'])} onPress={() => go('InviteFriends')} />
      </DrawerContentScrollView>

      {/* Rodapé */}
      <View style={[styles.footer, { borderTopColor: theme.border }]}>
        <MenuItem theme={theme} icon="settings" label={t('Configurações')} active={is(['Settings'])} onPress={() => go('Settings')} />
        <MenuItem theme={theme} icon="help-outline" label={t('Ajuda')} active={is(HELP_ROUTES)} onPress={() => go('HelpCenterScreen')} />
        <TouchableOpacity onPress={handleLogout} activeOpacity={0.8} style={styles.item} accessibilityRole="button">
          <Icon name="logout" size={22} color={theme.error} />
          <Text style={[styles.itemLabel, { color: theme.error, fontWeight: '700' }]}>{t('Sair')}</Text>
          <Text style={[typography.caption, { color: theme.textSecondary }]}>v{APP_VERSION}</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingLeft: 16, paddingRight: 8, paddingTop: 16, paddingBottom: 8 },
  profile: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56 },
  avatar: {
    width: AVATAR, height: AVATAR, borderRadius: AVATAR / 2, borderWidth: 2,
    alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
  },
  avatarImg: { width: '100%', height: '100%' },
  avatarInitial: { fontSize: 20, fontWeight: '900' },
  name: { fontSize: 17, fontWeight: '900' },
  closeBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  scroll: { paddingTop: 0, paddingHorizontal: 12, paddingBottom: 8 },
  sectionLabel: { paddingHorizontal: 14, paddingTop: 16, paddingBottom: 6 },
  item: {
    height: 48, flexDirection: 'row', alignItems: 'center', gap: 14,
    paddingHorizontal: 14, borderRadius: 24, marginVertical: 1,
  },
  itemLabel: { flex: 1, fontSize: 15 },
  badge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
  badgeText: { fontSize: 11, fontWeight: '800' },
  footer: { borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: 12, paddingTop: 8, paddingBottom: 8 },
});

export default CustomDrawerContent;
