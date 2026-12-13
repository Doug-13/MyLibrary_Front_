// src/components/CelebrationModal.js — comemoração rápida (livro concluído, streak, passo concluído)
import React, { memo, useEffect, useRef } from 'react';
import { Modal, View, Text, TouchableOpacity, StyleSheet, Animated, Easing } from 'react-native';
import { t as tr } from '../i18n';

function CelebrationModal({ visible, theme: t, emoji = '🎉', title = '', message = '', onClose }) {
  const scale = useRef(new Animated.Value(0.3)).current;

  useEffect(() => {
    if (!visible) return;
    scale.setValue(0.3);
    Animated.spring(scale, { toValue: 1, friction: 4, tension: 120, useNativeDriver: true }).start();
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(scale, { toValue: 1.12, duration: 500, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(scale, { toValue: 1, duration: 500, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
      { iterations: 2 }
    );
    const timer = setTimeout(() => loop.start(), 400);
    return () => {
      clearTimeout(timer);
      loop.stop();
    };
  }, [visible, scale]);

  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onClose}>
      <View style={s.backdrop}>
        <View style={[s.card, { backgroundColor: t.card }]}>
          <Animated.Text style={[s.emoji, { transform: [{ scale }] }]}>{emoji}</Animated.Text>
          <Text style={[s.title, { color: t.text }]}>{title}</Text>
          {!!message && <Text style={[s.msg, { color: t.textSecondary }]}>{message}</Text>}
          <TouchableOpacity style={[s.btn, { backgroundColor: t.primary }]} onPress={onClose}>
            <Text style={s.btnTxt}>{tr('Continuar')}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', padding: 32 },
  card: { borderRadius: 24, padding: 24, alignItems: 'center' },
  emoji: { fontSize: 72, marginBottom: 8 },
  title: { fontSize: 22, fontWeight: '900', textAlign: 'center' },
  msg: { fontSize: 14, textAlign: 'center', marginTop: 8, lineHeight: 20 },
  btn: { marginTop: 20, borderRadius: 14, paddingVertical: 12, paddingHorizontal: 32 },
  btnTxt: { color: '#111827', fontWeight: '900', fontSize: 16 },
});

export default memo(CelebrationModal);
