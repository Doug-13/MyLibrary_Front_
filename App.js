// App.js
import React, { useContext, useEffect } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { StatusBar } from 'react-native';

import messaging from '@react-native-firebase/messaging';
import notifee, { EventType } from '@notifee/react-native';

import Routes from './routes';
import { AuthProvider, AuthContext } from './context/AuthContext';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider, ThemeContext } from './context/ThemeContext';
import { Provider as PaperProvider } from 'react-native-paper';

import { displayRemoteMessage } from './src/service/push/displayRemoteMessage';
import { popPendingPush, setPendingPush } from './src/service/push/pendingPush';
import { navigationRef, goToChatFromPush } from './src/navigation/navigationRef';

function PushHandler() {
  const { signed, loading } = useContext(AuthContext);

  // Foreground message -> Notifee
  useEffect(() => {
    const unsub = messaging().onMessage(async (remoteMessage) => {
      await displayRemoteMessage(remoteMessage);
    });
    return unsub;
  }, []);

  // Clique em foreground
  useEffect(() => {
    const unsub = notifee.onForegroundEvent(async ({ type, detail }) => {
      if (type === EventType.PRESS) {
        const data = detail?.notification?.data || {};
        if (!signed) {
          await setPendingPush(data);
          return;
        }
        goToChatFromPush();
      }
    });
    return unsub;
  }, [signed]);

  // App abriu por clique
  useEffect(() => {
    (async () => {
      const initial = await notifee.getInitialNotification();
      const data = initial?.notification?.data;
      if (data) await setPendingPush(data);
    })();
  }, []);

  // Quando autenticou e navegação pronta -> consome pending e navega
  useEffect(() => {
    (async () => {
      if (loading) return;
      if (!signed) return;
      if (!navigationRef.isReady()) return;

      const pending = await popPendingPush();
      if (pending) goToChatFromPush();
    })();
  }, [signed, loading]);

  return null;
}

function AppShell() {
  const { navTheme, theme, paperTheme } = useContext(ThemeContext);
  const barStyle = navTheme.dark ? 'light-content' : 'dark-content';

  return (
    <PaperProvider theme={paperTheme}>
      <SafeAreaProvider>
        <NavigationContainer ref={navigationRef} theme={navTheme}>
          <StatusBar backgroundColor={theme.bg} barStyle={barStyle} />
          <AuthProvider>
            <PushHandler />
            <Routes />
          </AuthProvider>
        </NavigationContainer>
      </SafeAreaProvider>
    </PaperProvider>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AppShell />
    </ThemeProvider>
  );
}