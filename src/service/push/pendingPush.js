import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'bibliotech/push/pending';

export async function setPendingPush(data) {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(data || {}));
  } catch {}
}

export async function popPendingPush() {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return null;
    await AsyncStorage.removeItem(KEY);
    return JSON.parse(raw);
  } catch {
    return null;
  }
}