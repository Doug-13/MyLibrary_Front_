import { createNavigationContainerRef } from '@react-navigation/native';

export const navigationRef = createNavigationContainerRef();

export function goToChatFromPush() {
  if (!navigationRef.isReady()) return;

  // Drawer -> HomeTabs -> Tab -> Chat
  navigationRef.navigate('HomeTabs', { screen: 'Chat' });
}