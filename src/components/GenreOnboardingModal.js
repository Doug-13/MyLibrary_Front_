// src/components/GenreOnboardingModal.js
//
// "Do que você gosta de ler?" — aparece na primeira abertura da Home para quem
// ainda não escolheu gêneros favoritos. Os gêneros escolhidos vão para o perfil
// (generos_favoritos) e o back refaz as indicações na hora.
import React, { memo, useCallback, useMemo, useState } from 'react';
import {
  Modal,
  View,
  Text,
  Pressable,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  TextInput,
  StyleSheet,
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { t as tr } from '../i18n';

// Mesmos nomes de gênero usados no cadastro de livros (EditBooks/AddBooks).
export const ONBOARDING_GENRES = [
  { label: 'Romance', emoji: '💘' },
  { label: 'Fantasia', emoji: '🐉' },
  { label: 'Suspense', emoji: '🔪' },
  { label: 'Mistério', emoji: '🕵️' },
  { label: 'Terror', emoji: '👻' },
  { label: 'Ficção científica', emoji: '🚀' },
  { label: 'Aventura', emoji: '🧭' },
  { label: 'Drama', emoji: '🎭' },
  { label: 'Ficção', emoji: '📖' },
  { label: 'Clássicos', emoji: '🏛️' },
  { label: 'Autoajuda', emoji: '🌱' },
  { label: 'Biografia', emoji: '👤' },
  { label: 'História', emoji: '📜' },
  { label: 'Negócios', emoji: '💼' },
  { label: 'Religião', emoji: '🙏' },
  { label: 'HQ / Mangá', emoji: '💥' },
  { label: 'Infantil', emoji: '🧸' },
  { label: 'Tecnologia', emoji: '💻' },
];

function GenreOnboardingModal({ visible, theme, initialSelected = [], onSave, onSkip, showInviteField = false }) {
  const [selected, setSelected] = useState(() => new Set(initialSelected));
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteCode, setInviteCode] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const styles = useMemo(() => mk(theme), [theme]);
  const onPrimary = '#111827';

  const toggle = useCallback((g) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(g)) next.delete(g);
      else next.add(g);
      return next;
    });
  }, []);

  const submit = useCallback(async () => {
    if (!selected.size || saving) return;
    setSaving(true);
    setError('');
    try {
      await onSave?.([...selected], inviteCode.trim());
    } catch (e) {
      setError(e?.message || tr('Não foi possível salvar agora. Tente de novo.'));
    } finally {
      setSaving(false);
    }
  }, [selected, saving, onSave, inviteCode]);

  return (
    <Modal transparent visible={visible} animationType="slide" onRequestClose={onSkip}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Text style={styles.title}>{tr('Do que você gosta de ler? 📚')}</Text>
          <Text style={styles.subtitle}>
            {tr('Escolha alguns gêneros e montamos indicações para você agora mesmo.')}
          </Text>

          <ScrollView style={{ maxHeight: 340 }} contentContainerStyle={styles.chips}>
            {ONBOARDING_GENRES.map(({ label, emoji }) => {
              const on = selected.has(label);
              return (
                <Pressable
                  key={label}
                  onPress={() => toggle(label)}
                  style={[styles.chip, on && styles.chipOn]}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                >
                  <Text style={[styles.chipTxt, on && styles.chipTxtOn]}>
                    {emoji} {tr(label)}
                  </Text>
                  {on && <Ionicons name="checkmark" size={14} color={onPrimary} style={{ marginLeft: 4 }} />}
                </Pressable>
              );
            })}
          </ScrollView>

          {showInviteField && (
            <View style={{ marginTop: 10 }}>
              {inviteOpen ? (
                <TextInput
                  value={inviteCode}
                  onChangeText={(v) => setInviteCode(v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8))}
                  placeholder={tr('Código de convite (opcional)')}
                  placeholderTextColor={theme.label}
                  autoCapitalize="characters"
                  style={styles.invite}
                />
              ) : (
                <TouchableOpacity onPress={() => setInviteOpen(true)}>
                  <Text style={styles.inviteLink}>{tr('🎁 Tenho um código de convite')}</Text>
                </TouchableOpacity>
              )}
            </View>
          )}

          {!!error && <Text style={styles.error}>{error}</Text>}

          <TouchableOpacity
            style={[styles.primary, !selected.size && { opacity: 0.5 }]}
            disabled={!selected.size || saving}
            onPress={submit}
          >
            {saving ? (
              <ActivityIndicator color={onPrimary} />
            ) : (
              <Text style={styles.primaryTxt}>
                {selected.size ? tr('Ver minhas indicações ({{count}})', { count: selected.size }) : tr('Escolha pelo menos 1')}
              </Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity onPress={onSkip} style={styles.skip} disabled={saving}>
            <Text style={styles.skipTxt}>{tr('Agora não')}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

function mk(t) {
  return StyleSheet.create({
    backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' },
    card: {
      backgroundColor: t.card || t.bg || '#fff',
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      padding: 20,
      paddingBottom: 28,
    },
    title: { fontSize: 22, fontWeight: '900', color: t.text },
    subtitle: { fontSize: 14, color: t.textSecondary, marginTop: 6, marginBottom: 14, lineHeight: 20 },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingBottom: 6 },
    chip: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: t.border || '#ddd',
    },
    chipOn: { backgroundColor: t.primary || '#f3d00f', borderColor: t.primary || '#f3d00f' },
    chipTxt: { fontSize: 14, color: t.text },
    chipTxtOn: { color: '#111827', fontWeight: '800' },
    error: { color: t.error || '#B91C1C', marginTop: 8 },
    inviteLink: { color: t.text, fontWeight: '700', fontSize: 14 },
    invite: {
      borderWidth: 1,
      borderColor: t.border || '#ddd',
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 10,
      fontSize: 16,
      letterSpacing: 2,
      color: t.text,
    },
    primary: {
      marginTop: 16,
      backgroundColor: t.primary || '#f3d00f',
      borderRadius: 14,
      paddingVertical: 14,
      alignItems: 'center',
    },
    primaryTxt: { color: '#111827', fontWeight: '900', fontSize: 16 },
    skip: { alignItems: 'center', paddingVertical: 12 },
    skipTxt: { color: t.textSecondary, fontSize: 14 },
  });
}

export default memo(GenreOnboardingModal);
