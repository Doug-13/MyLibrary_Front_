import React, { useCallback, useContext, useEffect, useRef, useState, memo } from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { View, TouchableOpacity, Text, StyleSheet, Platform } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import MainScreen from '../src/pages/MainScreen';
import ViewProfile from '../src/pages/ViewProfile';
import ChatScreen from '../src/pages/ChatScreen';
import FriendsView from '../src/pages/FriendsView';

import { AuthContext } from '../context/AuthContext.js';
import { API_BASE_URL } from '../src/config/api.js';
import { t } from '../src/i18n';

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

// tela “placeholder” (não renderiza nada)
const EmptyScreen = memo(() => null);

// ✅ Botão central agora fica RELATIVO ao TabBar (sem position absolute na tela)
function CustomAddButton({ onPress }) {
  return (
    <View style={styles.customButtonSlot} pointerEvents="box-none">
      <TouchableOpacity activeOpacity={0.9} style={styles.customButton} onPress={onPress}>
        <MaterialIcons name="add" size={28} color="#111827" />
      </TouchableOpacity>
    </View>
  );
}

function BottomTabsRoutes({ navigation }) {
  const { userMongoId } = useContext(AuthContext);
  const insets = useSafeAreaInsets();

  const bottomInset = Math.max(insets.bottom, 8);

  const [unreadCount, setUnreadCount] = useState(0);
  const isFetchingRef = useRef(false);

  const fetchUnreadCount = useCallback(async () => {
    if (!userMongoId || isFetchingRef.current) return;
    isFetchingRef.current = true;

    try {
      const res = await fetch(`${API_BASE_URL}/notifications/${userMongoId}/all-friends-notifications`);
      const data = await res.json();
      const list = Array.isArray(data) ? data : [];

      const readSet = await loadReadSet(userMongoId);

      const count = list.reduce((acc, it) => {
        const isUnread = coerceStatus(it) === 'unread';
        const readLocally = readSet.has(it._id);
        return acc + (isUnread && !readLocally ? 1 : 0);
      }, 0);

      setUnreadCount(count);
    } catch {
      // silencioso
    } finally {
      isFetchingRef.current = false;
    }
  }, [userMongoId]);

  useEffect(() => {
    fetchUnreadCount();
  }, [fetchUnreadCount]);

  useEffect(() => {
    const unsubState = navigation.addListener('state', fetchUnreadCount);
    return unsubState;
  }, [navigation, fetchUnreadCount]);

  useFocusEffect(
    useCallback(() => {
      fetchUnreadCount();
    }, [fetchUnreadCount])
  );

  const TAB_BASE_HEIGHT = 60;
  const TAB_HEIGHT = TAB_BASE_HEIGHT + bottomInset;
  const onPrimary = '#111827';

  return (
    <Tab.Navigator
      safeAreaInsets={{ bottom: bottomInset }}
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarHideOnKeyboard: true,
        tabBarActiveTintColor: '#f3d00f',
        tabBarInactiveTintColor: 'gray',

        tabBarIcon: ({ color }) => {
          // ✅ não renderiza ícone no “botão central”
          if (route.name === 'AddBookButton') return null;

          let iconName = 'home';
          if (route.name === 'HomeMainScreen') iconName = 'home';
          else if (route.name === 'Perfil') iconName = 'person';
          else if (route.name === 'Chat') iconName = 'chat';
          else if (route.name === 'Amigos') iconName = 'group';

          const IconEl = <MaterialIcons name={iconName} size={28} color={color} />;

          if (route.name !== 'Chat') return IconEl;

          const showDot = unreadCount > 0;
          return (
            <View style={{ width: 28, height: 28 }}>
              {IconEl}
              {showDot && <View style={styles.redDot} />}
            </View>
          );
        },

        tabBarStyle: {
          backgroundColor: '#fff',
          borderTopWidth: 1,
          borderTopColor: '#E0E0E0',

          height: TAB_HEIGHT,
          paddingBottom: bottomInset,
          paddingTop: 8,

          // pode manter “flutuante”
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,

          shadowColor: '#000',
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.08,
          shadowRadius: 6,
          elevation: 8,
        },

        tabBarLabelStyle: {
          fontSize: 12,
          marginBottom: Platform.OS === 'android' ? 2 : 0,
        },

        tabBarIconStyle: {
          marginTop: 2,
        },
      })}
    >
      <Tab.Screen
        name="HomeMainScreen"
        component={MainScreen}
        options={{ title: t('Início'), tabBarLabel: t('Início') }}
      />

      <Tab.Screen
        name="Chat"
        component={ChatScreen}
        options={{ title: t('Mensagens'), tabBarLabel: t('Mensagens') }}
        listeners={{
          tabPress: () => fetchUnreadCount(),
        }}
      />

      {/* ✅ BOTÃO CENTRAL */}
      <Tab.Screen
        name="AddBookButton"
        component={EmptyScreen}
        options={{
          tabBarLabel: '',
          tabBarButton: (props) => (
            <CustomAddButton
              {...props}
              onPress={() => navigation.navigate('SearchBooks')}
            />
          ),
        }}
        listeners={{
          tabPress: (e) => {
            e.preventDefault();
            navigation.navigate('SearchBooks');
          },
        }}
      />


      <Tab.Screen
        name="Amigos"
        component={FriendsView}
        options={{ title: t('Amigos'), tabBarLabel: t('Amigos') }}
      />

      <Tab.Screen
        name="Perfil"
        component={ViewProfile}
        options={{ title: t('Perfil'), tabBarLabel: t('Perfil') }}
      />
    </Tab.Navigator>
  );
}

const FAB_SIZE = 56;
const FAB_LIFT = 22; // ✅ quanto ele “sobe” sobre a tabbar (ajuste fino se quiser)

const styles = StyleSheet.create({
  // slot do item central (renderizado dentro da TabBar)
  customButtonSlot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // ✅ botão agora NÃO é absoluto na tela
  customButton: {
    width: FAB_SIZE,
    height: FAB_SIZE,
    borderRadius: FAB_SIZE / 2,
    backgroundColor: '#f3d00f',
    alignItems: 'center',
    justifyContent: 'center',

    // ✅ sobe de forma consistente em QUALQUER aparelho
    marginTop: -FAB_LIFT,

    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.18,
    shadowRadius: 6,
  },

  redDot: {
    position: 'absolute',
    right: -2,
    top: -2,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#DC2626',
    borderWidth: 1.5,
    borderColor: '#fff',
  },
});

export default BottomTabsRoutes;
