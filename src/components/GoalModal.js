// src/components/GoalModal.js — "Quantos livros você quer ler em 2027?"
import React, { memo, useState } from 'react';
import { Modal, View, Text, TouchableOpacity, TextInput, StyleSheet, ActivityIndicator, Pressable } from 'react-native';
import { t as tr } from '../i18n';

const OPTIONS = [
  { n: 6, label: '1 a cada 2 meses' },
  { n: 12, label: '1 por mês' },
  { n: 24, label: '2 por mês' },
  { n: 52, label: '1 por semana' },
];

function GoalModal({ visible, theme: t, year, current, onSave, onClose }) {
  const [value, setValue] = useState(current ? String(current) : '12');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const n = parseInt(value, 10);

  const save = async () => {
    if (!n || n < 1 || n > 500) return setError(tr('Escolha entre 1 e 500 livros.'));
    setSaving(true);
    setError('');
    try {
      await onSave(n);
    } catch (e) {
      setError(e?.message || tr('Não foi possível salvar.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal transparent visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={s.backdrop}>
        <Pressable style={{ flex: 1 }} onPress={onClose} />
        <View style={[s.card, { backgroundColor: t.card }]}>
          <Text style={[s.title, { color: t.text }]}>{tr('🎯 Sua meta de {{year}}', { year })}</Text>
          <Text style={{ color: t.textSecondary, marginBottom: 14 }}>{tr('Quantos livros você quer ler este ano?')}</Text>
          <View style={s.grid}>
            {OPTIONS.map((o) => {
              const on = n === o.n;
              return (
                <TouchableOpacity
                  key={o.n}
                  onPress={() => setValue(String(o.n))}
                  style={[s.opt, { borderColor: on ? t.primary : t.border, backgroundColor: on ? t.primary : 'transparent' }]}
                >
                  <Text style={[s.optN, { color: on ? '#111827' : t.text }]}>{o.n}</Text>
                  <Text style={{ fontSize: 11, color: on ? '#111827' : t.textSecondary }}>{tr(o.label)}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <Text style={{ color: t.textSecondary, marginTop: 12 }}>{tr('Ou digite:')}</Text>
          <TextInput
            value={value}
            onChangeText={(v) => setValue(v.replace(/[^0-9]/g, '').slice(0, 3))}
            keyboardType="number-pad"
            style={[s.input, { color: t.text, borderColor: t.border }]}
          />
          {!!error && <Text style={{ color: t.error || '#B91C1C', marginTop: 6 }}>{error}</Text>}
          <TouchableOpacity style={[s.primary, { backgroundColor: t.primary }]} onPress={save} disabled={saving}>
            {saving ? <ActivityIndicator color="#111827" /> : <Text style={s.primaryTxt}>{tr('Salvar meta')}</Text>}
          </TouchableOpacity>
          <TouchableOpacity onPress={onClose} style={{ alignItems: 'center', padding: 12 }}>
            <Text style={{ color: t.textSecondary }}>{tr('Cancelar')}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)' },
  card: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 28 },
  title: { fontSize: 22, fontWeight: '900', marginBottom: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  opt: { width: '47%', borderWidth: 1, borderRadius: 14, padding: 12 },
  optN: { fontSize: 22, fontWeight: '900' },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 18, marginTop: 6 },
  primary: { marginTop: 16, borderRadius: 14, paddingVertical: 14, alignItems: 'center' },
  primaryTxt: { color: '#111827', fontWeight: '900', fontSize: 16 },
});

export default memo(GoalModal);
