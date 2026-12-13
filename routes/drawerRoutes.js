import React, { useContext } from 'react';
import { ThemeContext } from '../context/ThemeContext';
import { createDrawerNavigator } from '@react-navigation/drawer';
import BottomTabsRoutes from './bottomTabsRoutes';
import CustomDrawerContent from '../src/components/CustomDrawer';
import InviteFriends from '../src/pages/InviteFriends';
import ImportGoodreads from '../src/pages/ImportGoodreads';

import AddBooks from '../src/pages/AddBooks';
import EditBooks from '../src/pages/EditBooks';
import BooksView from '../src/pages/BooksView';
import SearchUsers from '../src/pages/SearchUsers';
import FriendsProfile from '../src/pages/FriendsProfile';
import FriendsView from '../src/pages/FriendsView';
import Loan from '../src/pages/Loan';
import SearchFriends from '../src/pages/SearchFriends';
import Bibliotech from '../src/pages/Bibliotech';
import Estatisticas from '../src/pages/Estatisticas';
import SearchBooks from '../src/pages/SearchBooks';
import BookDetailsFriends from '../src/pages/BookDetailsFriends';
import LoanBooksList from '../src/pages/LoanBooksList';
import Profile from '../src/pages/Profile';
import ViewProfile from '../src/pages/ViewProfile';
import Settings from '../src/pages/Settings';
import HelpCenterScreen from '../src/pages/Help/HelpCenterScreen';
import HelpArticle from '../src/pages/Help/HelpArticle';
import AboutScreen from '../src/pages/Help/AboutScreen';
import PrivacyScreen from '../src/pages/Help/PrivacyScreen';
import TermsScreen from '../src/pages/Help/TermsScreen';
import PublicDomainBooks from '../src/pages/PublicDomainBooks';
import RankingChallenge from '../src/pages/RankingChallenges';
import RankingUserDetail from '../src/pages/RankingUserDetail';
// import Readingjournal from '../src/pages/Readingjournal';

// Communities
import CommunitiesHome from '../src/pages/comunites/CommunitiesHome';
import CommunityDetail from '../src/pages/comunites/CommunityDetail';
import CreateCommunity from '../src/pages/comunites/CreateCommunity';
import CommunityMembers from '../src/pages/comunites/CommunityMembers';
import CreateCommunityPost from '../src/pages/comunites/CreateCommunityPost';
import CommunityPendingRequests from '../src/pages/comunites/CommunityPendingRequests';
import ExploreCommunities from '../src/pages/comunites/ExploreCommunities';
import MyCommunities from '../src/pages/comunites/MyCommunities';
import EditCommunity from '../src/pages/comunites/EditCommunity';
import CommunityManage from '../src/pages/comunites/CommunityManage';
import Readingjournal from '../src/pages/Readingjournal';

// PDF
import PdfReader from '../src/pages/PdfReader/index';

// Challenges
import ChallengesHome from '../src/pages/ChallengesHome';
import CreateChallenge from '../src/pages/CreateChallenge';
import ChallengeDetail from '../src/pages/ChallengeDetail';
import ChallengeInvites from '../src/pages/ChallengeInvites';
import NewChallengePost from '../src/pages/NewChallengePost';
import BadgesProgressScreen from '../src/pages/BadgesProgressScreen';
import { t } from '../src/i18n';

const Drawer = createDrawerNavigator();

export default function DrawerRoutes() {
  const { theme } = useContext(ThemeContext);
  return (
    <Drawer.Navigator
      initialRouteName="HomeTabs"
      drawerContent={(props) => <CustomDrawerContent {...props} />}
      screenOptions={{
        headerShown: false,
        drawerStyle: { backgroundColor: theme.surface, width: 304, borderTopRightRadius: 24, borderBottomRightRadius: 24, overflow: 'hidden' },
        overlayColor: theme.scrim,
        detachInactiveScreens: true,
        swipeEdgeWidth: 50,
        sceneStyle: { backgroundColor: theme.bg },
      }}
    >
      <Drawer.Screen name="HomeTabs" component={BottomTabsRoutes} options={{ title: t('Início') }} />

      <Drawer.Screen name="AddBooks" component={AddBooks} />
      <Drawer.Screen name="SearchBooks" component={SearchBooks} />
      <Drawer.Screen name="EditBooks" component={EditBooks} />
      <Drawer.Screen name="BooksView" component={BooksView} />
      <Drawer.Screen name="SearchUsers" component={SearchUsers} />
      <Drawer.Screen name="FriendsProfile" component={FriendsProfile} />
      <Drawer.Screen name="Loan" component={Loan} />
      <Drawer.Screen name="Profile" component={Profile} />
      <Drawer.Screen name="FriendsView" component={FriendsView} />
      <Drawer.Screen name="ViewProfile" component={ViewProfile} />
      <Drawer.Screen name="SearchFriends" component={SearchFriends} />
      <Drawer.Screen name="Bibliotech" component={Bibliotech} />
      <Drawer.Screen name="Estatisticas" component={Estatisticas} />
      <Drawer.Screen name="Ranking" component={RankingChallenge} />
      <Drawer.Screen name="RankingUserDetail" component={RankingUserDetail} />
      <Drawer.Screen name="CommunitiesHome" component={CommunitiesHome} />
      <Drawer.Screen name="CommunityDetail" component={CommunityDetail} />
      <Drawer.Screen name="CreateCommunity" component={CreateCommunity} />
      <Drawer.Screen name="CommunityMembers" component={CommunityMembers} />
      <Drawer.Screen name="CreateCommunityPost" component={CreateCommunityPost} />
      <Drawer.Screen name="CommunityPendingRequests" component={CommunityPendingRequests} />
      <Drawer.Screen name="BadgesProgressScreen" component={BadgesProgressScreen} />

      <Drawer.Screen name="ExploreCommunities" component={ExploreCommunities} />
      <Drawer.Screen name="MyCommunities" component={MyCommunities} />
      <Drawer.Screen name="EditCommunity" component={EditCommunity} />
      <Drawer.Screen name="CommunityManage" component={CommunityManage} />


   

      {/* Challenges */}
      <Drawer.Screen
        name="ChallengesHome"
        component={ChallengesHome}
        options={{ title: t('Desafios') }}
      />
      <Drawer.Screen
        name="CreateChallenge"
        component={CreateChallenge}
        options={{ title: t('Criar Desafio') }}
      />
      <Drawer.Screen
        name="ChallengeDetail"
        component={ChallengeDetail}
        options={{ title: t('Detalhe do Desafio') }}
      />
      <Drawer.Screen
        name="ChallengeInvites"
        component={ChallengeInvites}
        options={{ title: t('Convites') }}
      />
      <Drawer.Screen
        name="NewChallengePost"
        component={NewChallengePost}
        options={{ title: t('Nova Publicação') }}
      />

      <Drawer.Screen name="PdfReader" component={PdfReader} />
      <Drawer.Screen name="PublicDomainBooks" component={PublicDomainBooks} />
      <Drawer.Screen name="BookDetailsFriends" component={BookDetailsFriends} />
      <Drawer.Screen name="LoanBooksList" component={LoanBooksList} />
      <Drawer.Screen name="Settings" component={Settings} />
      <Drawer.Screen name="HelpCenterScreen" component={HelpCenterScreen} />
      <Drawer.Screen name="HelpArticle" component={HelpArticle} />
      <Drawer.Screen name="AboutScreen" component={AboutScreen} />
      <Drawer.Screen name="PrivacyScreen" component={PrivacyScreen} />
      <Drawer.Screen name="TermsScreen" component={TermsScreen} />
      <Drawer.Screen name="InviteFriends" component={InviteFriends} />
      <Drawer.Screen name="ImportGoodreads" component={ImportGoodreads} />
    </Drawer.Navigator>
  );
}