export function navigateFromPush(navigation, data) {
  const screen = String(data?.screen || '');

  // ✅ seu app NÃO tem rota "Notifications" -> vamos abrir Chat
  const wantsChat =
    screen === 'Chat' ||
    screen === 'Notifications' ||
    screen === '' ||
    screen == null;

  if (wantsChat) {
    // Drawer -> HomeTabs -> Tab -> Chat
    navigation.navigate('HomeTabs', { screen: 'Chat' });
    return;
  }

  // Se você futuramente criar uma rota real chamada Notifications, troque aqui:
  // navigation.navigate('Notifications')

  // fallback seguro
  navigation.navigate('HomeTabs', { screen: 'HomeMainScreen' });
}