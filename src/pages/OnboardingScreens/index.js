// src/pages/OnboardingScreens/index.js
import React, { useState, useContext, useMemo, useCallback } from 'react';
import { View, Text, StyleSheet, Image, TouchableOpacity, StatusBar } from 'react-native';
import GestureRecognizer from 'react-native-swipe-gestures';
import { useNavigation, CommonActions } from '@react-navigation/native';
import { LightTheme } from '../Theme';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { t as tr } from '../../i18n';

const OnboardingScreens = () => {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();

  const [currentIndex, setCurrentIndex] = useState(0);
  // As ilustrações da abertura têm fundo branco: estas telas usam sempre o tema claro,
  // senão no modo escuro o texto fica claro sobre branco (quase invisível).
  const theme = LightTheme;
  const styles = useMemo(() => mkStyles(theme, insets), [theme, insets]);

  const screens = [
    {
      id: 1,
      title: tr('Bem-vindo ao Bibliotech!'),
      description:
        tr('Descubra um novo jeito de explorar livros e compartilhar sua paixão por leitura com amigos.'),
      image: require('../../../assets/2.png'),
    },
    {
      id: 2,
      title: tr('Explore bibliotecas únicas'),
      description: tr('Acesse as estantes virtuais dos seus amigos e descubra livros incríveis para ler.'),
      image: require('../../../assets/4.png'),
    },
    {
      id: 3,
      title: tr('Compartilhe livros'),
      description: tr('Adicione sua biblioteca e compartilhe suas leituras favoritas com seus amigos.'),
      image: require('../../../assets/6.png'),
    },
    {
      id: 4,
      title: tr('Organize suas leituras'),
      description: tr('Mantenha controle sobre os livros que leu, deseja ler e está lendo atualmente.'),
      image: require('../../../assets/8.png'),
    },
  ];

  const handleSwipeLeft = useCallback(() => {
    setCurrentIndex((i) => (i < screens.length - 1 ? i + 1 : i));
  }, [screens.length]);

  const handleSwipeRight = useCallback(() => {
    setCurrentIndex((i) => (i > 0 ? i - 1 : i));
  }, []);

  const handleStart = useCallback(() => {
    try {
      navigation.dispatch(
        CommonActions.reset({
          index: 0,
          routes: [{ name: 'Login' }],
        })
      );
    } catch (e) {
      console.log('Erro na navegação', e);
    }
  }, [navigation]);

  const isLast = currentIndex === screens.length - 1;

  return (
    <GestureRecognizer
      style={styles.container}
      onSwipeLeft={handleSwipeLeft}
      onSwipeRight={handleSwipeRight}
    >
      <StatusBar barStyle="dark-content" backgroundColor={theme.bg} translucent={false} />
      <View style={styles.content}>
        <Image source={screens[currentIndex].image} style={styles.image} />

        <View style={styles.textOverlay}>
          <Text style={styles.title}>{screens[currentIndex].title}</Text>
          <Text style={styles.description}>{screens[currentIndex].description}</Text>
        </View>

        {/* ✅ SETA LATERAL (substitui o botão tr('Próximo')) */}
        {!isLast && (
          <TouchableOpacity
            style={styles.nextArrow}
            onPress={handleSwipeLeft}
            activeOpacity={0.9}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          >
            <Icon name="chevron-right" size={34} color="#111827" />
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.footer}>
        <View style={styles.pagination}>
          {screens.map((_, index) => (
            <View
              key={index}
              style={[styles.dot, currentIndex === index ? styles.activeDot : styles.inactiveDot]}
            />
          ))}
        </View>

        {/* mantém o tr('Começar') no último */}
        {isLast && (
          <TouchableOpacity style={styles.button} onPress={handleStart} activeOpacity={0.9}>
            <Text style={styles.buttonText}>{tr('Começar')}</Text>
          </TouchableOpacity>
        )}
      </View>
    </GestureRecognizer>
  );
};

function mkStyles(t, insets) {
  const onPrimary = '#111827';

  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: t.bg,
      justifyContent: 'center',
    },
    content: {
      flex: 1,
    },
    image: {
      width: '100%',
      height: '100%',
      resizeMode: 'cover',
    },
    textOverlay: {
      position: 'absolute',
      top: '68%',
      left: 20,
      right: 20,
      alignItems: 'center',
    },
    title: {
      color: t.text,
      fontSize: 28,
      fontWeight: 'bold',
      textAlign: 'center',
      marginBottom: 10,
    },
    description: {
      color: t.textSecondary,
      fontSize: 20,
      textAlign: 'center',
    },

    // ✅ seta lateral
    nextArrow: {
      position: 'absolute',
      right: 12,
      top: '50%',
      marginTop: -28, // centraliza verticalmente pelo tamanho do botão (56)
      width: 56,
      height: 56,
      borderRadius: 28,
      alignItems: 'center',
      justifyContent: 'center',

      backgroundColor: t.primary,
      borderWidth: 1,
      borderColor: '#E9CC16',

      // evita ficar por baixo de notch/gestos em telas com insets “estranhos”
      // (na prática, pra seta lateral geralmente só o top safe area importa pouco,
      // mas mantém robusto)
      transform: [{ translateY: Math.min(0, insets.top - 6) }],

      elevation: 8,
      shadowColor: '#000',
      shadowOpacity: 0.15,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 4 },
    },

    footer: {
      position: 'absolute',
      bottom: 20 + Math.max(insets.bottom, 0),
      left: 0,
      right: 0,
      alignItems: 'center',
    },
    pagination: {
      flexDirection: 'row',
      marginBottom: 18,
    },
    dot: {
      width: 10,
      height: 10,
      borderRadius: 5,
      marginHorizontal: 5,
    },
    activeDot: {
      backgroundColor: t.primary,
    },
    inactiveDot: {
      backgroundColor: t.label,
    },
    button: {
      backgroundColor: t.primary,
      paddingVertical: 12,
      paddingHorizontal: 30,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: '#E9CC16',
    },
    buttonText: {
      color: onPrimary,
      fontSize: 16,
      fontWeight: 'bold',
    },
  });
}

export default OnboardingScreens;
