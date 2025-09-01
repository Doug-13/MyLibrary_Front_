import React, { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { View, TouchableOpacity, Text, StyleSheet } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import AsyncStorage from '@react-native-async-storage/async-storage';

import MainScreen from '../src/pages/MainScreen';
import ViewProfile from '../src/pages/ViewProfile';
import ChatScreen from '../src/pages/ChatScreen';
import FriendsView from '../src/pages/FriendsView';
import SearchBooks from '../src/pages/SearchBooks';

import { AuthContext } from '../context/AuthContext.js';
import { API_BASE_URL } from '../src/config/api.js';

const Tab = createBottomTabNavigator();

// ---------- Helpers ----------
const coerceStatus = (n) => {
  if (!n) return 'read';
  if (n.status === 'read' || n.status === 'unread') return n.status;
  return n.read_at ? 'read' : 'unread';
};
const readKeyForUser = (userId) => `mylibrary/readNotifications/${userId}`;
async function loadReadSet(userId) {
  try {
    const raw = await AsyncStorage.getItem(readKeyForUser(userId));
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return new Set(Array.isArray(arr) ? arr : []);
  } catch {
    return new Set();
  }
}

function CustomAddButton({ onPress }) {
  return (
    <TouchableOpacity style={styles.customButton} onPress={onPress}>
      <Text style={styles.customButtonText}>+</Text>
    </TouchableOpacity>
  );
}

function BottomTabsRoutes({ navigation }) {
  const { userMongoId } = useContext(AuthContext);
  const [unreadCount, setUnreadCount] = useState(0);
  const isFetchingRef = useRef(false);

  const fetchUnreadCount = useCallback(async () => {
    if (!userMongoId || isFetchingRef.current) return;
    isFetchingRef.current = true;
    try {
      // 1) Busca do backend
      const res = await fetch(`${API_BASE_URL}/notifications/${userMongoId}/all-friends-notifications`);
      const data = await res.json();
      const list = Array.isArray(data) ? data : [];

      // 2) Lê o cache local de "lidos"
      const readSet = await loadReadSet(userMongoId);

      // 3) Conta apenas as realmente não lidas (descontando as já lidas localmente)
      const count = list.reduce((acc, it) => {
        const isUnread = coerceStatus(it) === 'unread';
        const readLocally = readSet.has(it._id);
        return acc + (isUnread && !readLocally ? 1 : 0);
      }, 0);

      setUnreadCount(count);
    } catch (e) {
      // silencioso para não poluir logs
    } finally {
      isFetchingRef.current = false;
    }
  }, [userMongoId]);

  // Atualiza ao montar
  useEffect(() => {
    fetchUnreadCount();
  }, [fetchUnreadCount]);

  // Atualiza quando a navegação muda (troca de abas/telas)
  useEffect(() => {
    const unsubState = navigation.addListener('state', fetchUnreadCount);
    return unsubState;
  }, [navigation, fetchUnreadCount]);

  // Atualiza quando o próprio container ganha foco
  useFocusEffect(
    useCallback(() => {
      fetchUnreadCount();
    }, [fetchUnreadCount])
  );

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        tabBarIcon: ({ color }) => {
          let iconName = 'home';
          if (route.name === 'HomeMainScreen') iconName = 'home';
          else if (route.name === 'Perfil') iconName = 'person';
          else if (route.name === 'Chat') iconName = 'chat';
          else if (route.name === 'Amigos') iconName = 'group';

          const Icon = <MaterialIcons name={iconName} size={28} color={color} />;

          if (route.name !== 'Chat') return Icon;

          const showDot = unreadCount > 0; // 🔴 some automaticamente quando for 0
          return (
            <View style={{ width: 28, height: 28 }}>
              {Icon}
              {showDot && <View style={styles.redDot} />}
            </View>
          );
        },
        tabBarStyle: {
          backgroundColor: '#fff',
          borderTopWidth: 1,
          borderTopColor: '#ddd',
          height: 60,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.1,
          shadowRadius: 4,
          elevation: 5,
          position: 'absolute',
        },
        tabBarLabelStyle: {
          fontSize: 12,
          marginBottom: 5,
        },
        tabBarIconStyle: {
          marginTop: 5,
        },
        headerShown: false,
        tabBarActiveTintColor: '#f3d00f',
        tabBarInactiveTintColor: 'gray',
      })}
    >
      <Tab.Screen
        name="HomeMainScreen"
        component={MainScreen}
        options={{ title: 'Início', tabBarLabel: 'Início' }}
      />

      <Tab.Screen
        name="Chat"
        component={ChatScreen}
        options={{ title: 'Novidades', tabBarLabel: 'Novidades' }}
        listeners={{
          // Quando tocar na aba, reconta (útil após ler mensagens no Chat)
          tabPress: () => fetchUnreadCount(),
        }}
      />

      {/* BOTÃO CENTRAL (navega para SearchBooks) */}
      <Tab.Screen
        name="AddBookButton"
        component={ViewProfile}
        options={{
          tabBarButton: () => (
            <CustomAddButton onPress={() => navigation.navigate('SearchBooks')} />
          ),
        }}
      />

      <Tab.Screen
        name="Amigos"
        component={FriendsView}
        options={{ title: 'Amigos', tabBarLabel: 'Amigos' }}
      />

      <Tab.Screen
        name="Perfil"
        component={ViewProfile}
        options={{ title: 'Perfil', tabBarLabel: 'Perfil' }}
      />
    </Tab.Navigator>
  );
}

const styles = StyleSheet.create({
  customButton: {
    position: 'absolute',
    bottom: 10,
    alignSelf: 'center',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f3d00f',
    width: 56,
    height: 56,
    borderRadius: 28,
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    zIndex: 10,
  },
  customButtonText: {
    color: '#fff',
    fontSize: 26,
    fontWeight: 'bold',
  },
  // 🔴 bolinha vermelha (badge)
  redDot: {
    position: 'absolute',
    right: -2,
    top: -2,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#DC2626', // vermelho
    borderWidth: 1.5,
    borderColor: '#fff',
  },
});

export default BottomTabsRoutes;
