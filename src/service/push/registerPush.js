import messaging from '@react-native-firebase/messaging';
import { PermissionsAndroid, Platform } from 'react-native';
import axios from 'axios';
import { API_BASE_URL } from '../../config/api';

export async function registerPushToken(userId) {
  // ✅ 1) Permissão
  if (Platform.OS === 'android' && Platform.Version >= 33) {
    const granted = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS
    );
    if (granted !== PermissionsAndroid.RESULTS.GRANTED) return;
  } else {
    await messaging().requestPermission();
  }

  // ✅ 2) Token
  const token = await messaging().getToken();

  // ✅ 3) Enviar pro back
  console.log('[Push] API_BASE_URL:', API_BASE_URL);

  await axios.post(`${API_BASE_URL}/push/register`, {
    
    user_id: userId,
    token,
    platform: Platform.OS,
  });

  // ✅ 4) Atualizar quando token mudar
  messaging().onTokenRefresh(async (newToken) => {
    await axios.post(`${API_BASE_URL}/push/register`, {
      user_id: userId,
      token: newToken,
      platform: Platform.OS,
    });
  });
}
