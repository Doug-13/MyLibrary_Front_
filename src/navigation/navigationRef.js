import { createNavigationContainerRef } from '@react-navigation/native';

export const navigationRef = createNavigationContainerRef();

export function goToChatFromPush() {
  if (!navigationRef.isReady()) return;

  // Drawer -> HomeTabs -> Tab -> Chat
  navigationRef.navigate('HomeTabs', { screen: 'Chat' });
}

/**
 * Abre a tela certa ao tocar no push. Os pushes de reengajamento mandam
 * screen = Home | BooksView | InviteFriends; o resto continua indo para o Chat.
 */
export function goFromPush(data = {}) {
  if (!navigationRef.isReady()) return;
  const screen = String(data?.screen || '');
  const screenId = String(data?.screenId || '');

  if (screen === 'Home') {
    navigationRef.navigate('HomeTabs', { screen: 'HomeMainScreen', params: { refresh: true } });
    return;
  }
  if (screen === 'BooksView' && screenId) {
    navigationRef.navigate('BooksView', { bookId: screenId });
    return;
  }
  if (screen === 'InviteFriends') {
    navigationRef.navigate('InviteFriends');
    return;
  }
  goToChatFromPush();
}
