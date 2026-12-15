// src/components/AvatarPickerModal.js
//
// Grade com os avatares prontos (vêm da API: GET /storage/avatars, guardados no R2).
// onSelect(url) recebe a URL pública do avatar escolhido, que vai direto em foto_perfil.
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import axios from 'axios';
import FastImage from 'react-native-fast-image';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { API_BASE_URL } from '../config/api';
import { t as tr } from '../i18n';

let cachedAvatars = null;

export async function fetchAvatars() {
  if (cachedAvatars) return cachedAvatars;
  const { data } = await axios.get(`${API_BASE_URL}/storage/avatars`);
  cachedAvatars = Array.isArray(data) ? data : [];
  return cachedAvatars;
}

export default function AvatarPickerModal({ visible, selectedUrl, onSelect, onClose, theme }) {
  const [avatars, setAvatars] = useState(cachedAvatars || []);
  const [loading, setLoading] = useState(!cachedAvatars);
  const [error, setError] = useState(false);

  const colors = {
    card: theme?.card || '#FFFFFF',
    text: theme?.text || '#2D3436',
    textSecondary: theme?.textSecondary || '#636E72',
    primary: theme?.primary || '#F3D00F',
  };

  useEffect(() => {
    if (!visible || cachedAvatars) return;
    let alive = true;
    setLoading(true);
    setError(false);
    fetchAvatars()
      .then((list) => alive && setAvatars(list))
      .catch(() => alive && setError(true))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [visible]);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <View style={[styles.sheet, { backgroundColor: colors.card }]}>
        <View style={styles.header}>
          <Text style={[styles.title, { color: colors.text }]}>{tr('Escolha um avatar')}</Text>
          <TouchableOpacity onPress={onClose} hitSlop={12} accessibilityLabel={tr('Fechar')}>
            <Ionicons name="close" size={24} color={colors.textSecondary} />
          </TouchableOpacity>
        </View>

        {loading ? (
          <ActivityIndicator style={styles.state} color={colors.primary} />
        ) : error || avatars.length === 0 ? (
          <Text style={[styles.state, { color: colors.textSecondary }]}>
            {tr('Não foi possível carregar os avatares.')}
          </Text>
        ) : (
          <FlatList
            data={avatars}
            keyExtractor={(a) => a.id}
            numColumns={4}
            contentContainerStyle={styles.grid}
            renderItem={({ item }) => {
              const active = item.url === selectedUrl;
              return (
                <TouchableOpacity
                  style={[styles.item, active && { borderColor: colors.primary }]}
                  onPress={() => onSelect(item.url)}
                  accessibilityLabel={item.id}
                >
                  <FastImage source={{ uri: item.url }} style={styles.img} />
                </TouchableOpacity>
              );
            }}
          />
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 32,
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  title: { fontSize: 18, fontWeight: '700' },
  state: { paddingVertical: 32, textAlign: 'center' },
  grid: { paddingBottom: 8 },
  item: {
    flex: 1 / 4,
    aspectRatio: 1,
    padding: 4,
    borderRadius: 999,
    borderWidth: 3,
    borderColor: 'transparent',
    margin: 4,
  },
  img: { width: '100%', height: '100%', borderRadius: 999 },
});
