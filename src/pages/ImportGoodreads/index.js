// src/pages/ImportGoodreads/index.js
//
// Importa a estante do Goodreads (CSV exportado em My Books > Import and export).
import React, { useCallback, useContext, useMemo, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, ScrollView, Pressable, Linking } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { pick, keepLocalCopy, isErrorWithCode, errorCodes } from '@react-native-documents/picker';
import RNFS from 'react-native-fs';

import { AuthContext } from '../../../context/AuthContext.js';
import { ThemeContext } from '../../../context/ThemeContext.js';
import { API_BASE_URL } from '../../config/api.js';
import CelebrationModal from '../../components/CelebrationModal';
import { track } from '../../service/analytics';
import { t as tr } from '../../i18n';

const ON_PRIMARY = '#111827';
const EXPORT_URL = 'https://www.goodreads.com/review/import';

export default function ImportGoodreads() {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { userMongoId, setTimeStamp } = useContext(AuthContext);
  const { theme } = useContext(ThemeContext);
  const styles = useMemo(() => mk(theme), [theme]);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  const choose = useCallback(async () => {
    if (busy) return;
    setError('');
    try {
      const [file] = await pick({
        type: ['text/csv', 'text/comma-separated-values', 'application/vnd.ms-excel', 'text/plain'],
        mode: 'import',
        allowMultiSelection: false,
      });
      if (!file?.uri) return;
      setBusy(true);

      const [copy] = await keepLocalCopy({
        destination: 'cachesDirectory',
        files: [{ uri: file.uri, fileName: 'goodreads_export.csv' }],
      });
      const local = copy?.status === 'success' && copy?.localUri ? copy.localUri : file.uri;
      const csv = await RNFS.readFile(decodeURI(local.replace('file://', '')), 'utf8');

      const res = await fetch(`${API_BASE_URL}/engagement/${encodeURIComponent(userMongoId)}/import/goodreads`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ csv }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error((Array.isArray(json?.message) ? json.message[0] : json?.message) || `Erro ${res.status}`);

      track('goodreads_imported', { imported: json.imported || 0 });
      setResult(json);
      setTimeStamp?.(String(Date.now()));
    } catch (e) {
      if (isErrorWithCode?.(e) && e.code === errorCodes.OPERATION_CANCELED) return;
      setError(e?.message || tr('Não foi possível importar.'));
    } finally {
      setBusy(false);
    }
  }, [busy, userMongoId, setTimeStamp]);

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={10}>
          <Ionicons name="arrow-back" size={24} color={ON_PRIMARY} />
        </Pressable>
        <Text style={styles.headerTitle}>{tr('Importar do Goodreads')}</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView contentContainerStyle={{ padding: 20 }}>
        <Text style={styles.title}>{tr('Traga sua estante em 1 minuto')}</Text>
        <Text style={styles.step}>{tr('1. No site do Goodreads, abra')} <Text style={styles.bold}>My Books › Import and export</Text>.</Text>
        <TouchableOpacity onPress={() => Linking.openURL(EXPORT_URL).catch(() => { })}>
          <Text style={styles.link}>{tr('Abrir página de exportação ↗')}</Text>
        </TouchableOpacity>
        <Text style={styles.step}>{tr('2. Toque em')} <Text style={styles.bold}>Export Library</Text> {tr('e baixe o arquivo .csv.')}</Text>
        <Text style={styles.step}>{tr('3. Volte aqui e escolha o arquivo. Lidos, lendo e quero ler vão para as prateleiras certas, e livros que você já tem não são duplicados.')}</Text>

        <TouchableOpacity style={styles.primary} onPress={choose} disabled={busy}>
          {busy ? (
            <ActivityIndicator color={ON_PRIMARY} />
          ) : (
            <>
              <Ionicons name="document-attach" size={18} color={ON_PRIMARY} />
              <Text style={styles.primaryTxt}>{tr('Escolher arquivo .csv')}</Text>
            </>
          )}
        </TouchableOpacity>
        {!!error && <Text style={styles.error}>{error}</Text>}
        <Text style={styles.note}>{tr('Os livros entram como privados. Você pode mudar a visibilidade depois.')}</Text>
      </ScrollView>

      <CelebrationModal
        visible={!!result}
        theme={theme}
        emoji="📚"
        title={tr('{{count}} livros importados!', { count: result?.imported || 0 })}
        message={result?.skipped ? tr('{{count}} já estavam na sua estante.', { count: result.skipped }) : tr('Sua estante está pronta.')}
        onClose={() => {
          setResult(null);
          navigation.navigate('HomeTabs', { screen: 'HomeMainScreen', params: { refresh: true } });
        }}
      />
    </SafeAreaView>
  );
}

function mk(t) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: t.bg },
    header: {
      backgroundColor: t.primary,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingBottom: 12,
    },
    headerTitle: { fontSize: 18, fontWeight: '900', color: ON_PRIMARY },
    title: { fontSize: 22, fontWeight: '900', color: t.text, marginBottom: 12 },
    step: { fontSize: 15, color: t.text, lineHeight: 22, marginTop: 10 },
    bold: { fontWeight: '900' },
    link: { color: t.secondary || '#4E8CFF', fontWeight: '800', marginTop: 6 },
    primary: {
      marginTop: 24,
      backgroundColor: t.primary,
      borderRadius: 14,
      paddingVertical: 14,
      flexDirection: 'row',
      justifyContent: 'center',
      alignItems: 'center',
      gap: 8,
    },
    primaryTxt: { color: ON_PRIMARY, fontWeight: '900', fontSize: 16 },
    error: { color: t.error || '#B91C1C', marginTop: 10, textAlign: 'center' },
    note: { color: t.textSecondary, fontSize: 12, marginTop: 14, textAlign: 'center' },
  });
}
