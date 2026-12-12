import React, { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  StatusBar,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import Pdf from 'react-native-pdf';
import ReactNativeBlobUtil from 'react-native-blob-util';
import { useNavigation, useRoute } from '@react-navigation/native';
import { ThemeContext } from '../../../context/ThemeContext.js';

// ✅ AdMob
import { BannerAdSize } from 'react-native-google-mobile-ads';
import AdBanner from '../../ads/AdBanner';
import { maybeShowInterstitial } from '../../ads/adsManager';
import { t } from '../../i18n';

function sanitizeFileName(name) {
  const base = String(name || 'arquivo.pdf');
  // remove caracteres ruins pro Android
  return base.replace(/[<>:"/\\|?*\x00-\x1F]/g, '_').slice(0, 120);
}

export default function ReaderPdf() {
  const navigation = useNavigation();
  const route = useRoute();
  const { theme, navTheme } = useContext(ThemeContext);
  const isDark = navTheme?.dark;


  const pdfRef = useRef(null);
  const downloadTaskRef = useRef(null);

  const params = route.params || {};
  const bookId = params.bookId;
  const title = params.title;
  const pdf_url = params.pdf_url;
  const pdf_name = params.pdf_name;
  const pdf_size = params.pdf_size;

  const [localUri, setLocalUri] = useState('');
  const [downloading, setDownloading] = useState(true);
  const [dlProgress, setDlProgress] = useState(0); // 0..1
  const [errorMsg, setErrorMsg] = useState('');

  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(0);

  const prettySize = useMemo(() => {
    if (!pdf_size || Number.isNaN(Number(pdf_size))) return '';
    const mb = Number(pdf_size) / (1024 * 1024);
    return `${mb.toFixed(2)} MB`;
  }, [pdf_size]);

  const downloadPdfToLocal = useCallback(async () => {
    try {
      setErrorMsg('');
      setDownloading(true);
      setDlProgress(0);
      setLocalUri('');

      const url = String(pdf_url || '').trim();
      if (!url) {
        setDownloading(false);
        setErrorMsg(t('PDF indisponível (url vazia).'));
        return;
      }

      // pasta de cache do app (não precisa permissão no Android 10+)
      const { fs } = ReactNativeBlobUtil;
      const dir = `${fs.dirs.DocumentDir}/pdf_cache`;

      const safeName = sanitizeFileName(pdf_name || `${bookId || Date.now()}.pdf`);
      const targetPath = `${dir}/${safeName}`;

      const exists = await fs.exists(targetPath);
      if (exists) {
        setLocalUri(`file://${targetPath}`);
        setDownloading(false);
        return;
      }

      await fs.mkdir(dir).catch(() => { });

      const task = ReactNativeBlobUtil.config({
        fileCache: true,
        path: targetPath,
        // opcional: addAndroidDownloads: { useDownloadManager: false },
      }).fetch('GET', url);

      downloadTaskRef.current = task;

      task.progress({ interval: 150 }, (received, total) => {
        if (total > 0) setDlProgress(received / total);
      });

      const res = await task;
      const path = res.path();

      if (!path) throw new Error(t('Download finalizado, mas não retornou path.'));

      setLocalUri(`file://${path}`);
      setDownloading(false);
    } catch (e) {
      console.log('[PdfReader] download error:', e);
      setDownloading(false);
      setErrorMsg(
        t('Não foi possível baixar o PDF. Verifique sua internet ou se o link do Storage está acessível.')
      );
    } finally {
      downloadTaskRef.current = null;
    }
  }, [pdf_url, pdf_name, bookId]);

  useEffect(() => {
    downloadPdfToLocal();

    return () => {
      try {
        downloadTaskRef.current?.cancel?.();
      } catch { }
    };
  }, [downloadPdfToLocal]);

  const onPrimary = '#111827';
  const topBg = theme.primary;

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: theme.bg }]} edges={['top', 'bottom']}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor={topBg} />

      {/* Top Bar */}
      <View style={[styles.topBar, { backgroundColor: topBg, borderBottomColor: '#F6E68B' }]}>
        <TouchableOpacity onPress={async () => { await maybeShowInterstitial('pdf_close'); navigation.goBack(); }} style={styles.iconBtn} hitSlop={HIT}>
          <Icon name="arrow-back" size={24} color={onPrimary} />
        </TouchableOpacity>

        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: onPrimary }]} numberOfLines={1}>
            {title || pdf_name || t('Leitura')}
          </Text>

          {downloading ? (
            <Text style={[styles.subtitle, { color: onPrimary }]} numberOfLines={1}>
              {t('Baixando…')} {(dlProgress * 100).toFixed(0)}% {prettySize ? `• ${prettySize}` : ''}
            </Text>
          ) : (
            <Text style={[styles.subtitle, { color: onPrimary }]} numberOfLines={1}>
              {pages > 0 ? t('Página {{page}} / {{pages}}', { page, pages }) : t('Pronto')}
            </Text>
          )}
        </View>

        <TouchableOpacity
          onPress={() => pdfRef.current?.setPage?.(Math.max(page - 1, 1))}
          style={styles.iconBtn}
          hitSlop={HIT}
          disabled={downloading || page <= 1}
        >
          <Icon name="chevron-left" size={30} color={onPrimary} />
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => pdfRef.current?.setPage?.(pages ? Math.min(page + 1, pages) : page + 1)}
          style={styles.iconBtn}
          hitSlop={HIT}
          disabled={downloading || (pages > 0 && page >= pages)}
        >
          <Icon name="chevron-right" size={30} color={onPrimary} />
        </TouchableOpacity>
      </View>



      {/* Conteúdo */}
      <View style={{ flex: 1 }}>
        {downloading && (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={theme.secondary} />
            <Text style={{ marginTop: 10, color: theme.textSecondary, fontWeight: '800' }}>
              {t('Preparando leitura…')}
            </Text>
          </View>
        )}

        {!!errorMsg && !downloading && (
          <View style={styles.center}>
            <Text
              style={{
                color: theme.error,
                fontWeight: '800',
                textAlign: 'center',
                paddingHorizontal: 20,
              }}
            >
              {errorMsg}
            </Text>

            <TouchableOpacity
              style={[
                styles.btn,
                { backgroundColor: theme.secondary, borderWidth: 1, borderColor: '#3B79E6' },
              ]}
              onPress={downloadPdfToLocal}
            >
              <Text style={styles.btnText}>{t('Tentar novamente')}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.btn, { backgroundColor: theme.card, borderWidth: 1, borderColor: theme.border }]}
              onPress={() => {
                Alert.alert(
                  t('Dica'),
                  t('Teste o link no navegador do emulador. Se não abrir, o problema é o acesso ao URL.')
                );
              }}
            >
              <Text style={[styles.btnText, { color: theme.text }]}>{t('Ver dica')}</Text>
            </TouchableOpacity>
          </View>
        )}

        {!downloading && !errorMsg && !!localUri && (
          <Pdf
            ref={pdfRef}
            source={{ uri: localUri }}
            style={styles.pdf}
            horizontal={true}
            enablePaging={true}
            spacing={10}
            fitPolicy={0}
            onLoadComplete={(numberOfPages) => {
              setPages(numberOfPages || 0);
            }}
            onPageChanged={(p) => setPage(p)}
            onError={(err) => {
              console.log('[PdfReader] open/render error:', err);
              setErrorMsg(t('Erro ao abrir o PDF. O arquivo pode estar corrompido ou bloqueado.'));
            }}
          />
        )}
      </View>
      {/* ✅ AdMob Banner (abaixo do header) */}
      <View style={[styles.adWrap, { backgroundColor: theme.bg }]}>
        <AdBanner
          size={BannerAdSize.BANNER}
          onAdLoaded={() => console.log('[AdMob] ReaderPdf banner loaded')}
          onAdFailedToLoad={(e) => console.log('[AdMob] ReaderPdf banner failed:', e)}
        />
      </View>
    </SafeAreaView>
  );
}

const HIT = { top: 10, bottom: 10, left: 10, right: 10 };

const styles = StyleSheet.create({
  root: { flex: 1 },
  topBar: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  iconBtn: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 14, fontWeight: '900' },
  subtitle: { fontSize: 12, fontWeight: '700' },

  // ✅ AdMob wrapper
  adWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
  },

  pdf: { flex: 1, width: '100%' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  btn: {
    marginTop: 12,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  btnText: { color: '#fff', fontWeight: '900' },
});
