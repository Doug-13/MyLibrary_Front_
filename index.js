/**
 * @format
 */
import 'react-native-gesture-handler';
import 'react-native-reanimated';

import { AppRegistry } from 'react-native';
import { enableScreens } from 'react-native-screens';

import messaging from '@react-native-firebase/messaging';
import notifee, { EventType } from '@notifee/react-native';

import App from './App';
import { name as appName } from './app.json';

import { displayRemoteMessage } from './src/service/push/displayRemoteMessage';
import { setPendingPush } from './src/service/push/pendingPush';

enableScreens(true);

// Recebe push em background/quit -> você exibe via Notifee
messaging().setBackgroundMessageHandler(async (remoteMessage) => {
  await displayRemoteMessage(remoteMessage);
});

// Clique na notificação em background/quit
notifee.onBackgroundEvent(async ({ type, detail }) => {
  if (type === EventType.PRESS) {
    await setPendingPush(detail?.notification?.data || {});
  }
});

AppRegistry.registerComponent(appName, () => App);