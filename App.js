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
import { LanguageProvider, LanguageContext } from './context/LanguageContext';
import { Provider as PaperProvider } from 'react-native-paper';

import { displayRemoteMessage } from './src/service/push/displayRemoteMessage';
import { popPendingPush, setPendingPush } from './src/service/push/pendingPush';
import { navigationRef, goFromPush } from './src/navigation/navigationRef';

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
        goFromPush(data);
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
      if (pending) goFromPush(pending);
    })();
  }, [signed, loading]);

  return null;
}

// Mantém o idioma salvo no perfil (o back usa para as notificações push).
function LanguageSync() {
  const { signed, user, updateSettings } = useContext(AuthContext);
  const { language } = useContext(LanguageContext);

  useEffect(() => {
    if (!signed || !user?.idFirebase || typeof updateSettings !== 'function') return;
    if (user.language === language) return;
    updateSettings({ language }).catch?.(() => { });
  }, [signed, user?.idFirebase, user?.language, language, updateSettings]);

  return null;
}

function AppShell() {
  const { navTheme, theme, paperTheme } = useContext(ThemeContext);
  // Ao trocar o idioma, as telas são remontadas para pegar os novos textos.
  const { language } = useContext(LanguageContext);
  const barStyle = navTheme.dark ? 'light-content' : 'dark-content';

  return (
    <PaperProvider theme={paperTheme}>
      <SafeAreaProvider>
        <NavigationContainer ref={navigationRef} theme={navTheme}>
          <StatusBar backgroundColor={theme.bg} barStyle={barStyle} />
          <AuthProvider>
            <PushHandler />
            <LanguageSync />
            <Routes key={language} />
          </AuthProvider>
        </NavigationContainer>
      </SafeAreaProvider>
    </PaperProvider>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <AppShell />
      </LanguageProvider>
    </ThemeProvider>
  );
}