import React, { useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Linking,
  RefreshControl,
  Image,
} from "react-native";
import MaterialIcons from "react-native-vector-icons/MaterialIcons";
import { SafeAreaView } from "react-native-safe-area-context";
import axios from "axios";

import { ThemeContext } from "../../../context/ThemeContext.js";
import { API_BASE_URL } from "../../config/api.js";
import { t } from '../../i18n';

const ELEV = 2;

const Chip = ({ label, active, onPress }) => (
  <TouchableOpacity
    onPress={onPress}
    activeOpacity={0.85}
    style={[
      stylesChip.chip,
      active ? stylesChip.chipActive : stylesChip.chipInactive,
    ]}
  >
    <Text style={[stylesChip.chipText, active && stylesChip.chipTextActive]}>
      {label}
    </Text>
  </TouchableOpacity>
);

export default function PublicDomainBooks() {
  const { theme } = useContext(ThemeContext);
  const styles = useMemo(() => mkStyles(theme), [theme]);

  const [q, setQ] = useState("");
  const [format, setFormat] = useState("all"); // all | pdf | epub
  const [page, setPage] = useState(1);
  const [limit] = useState(20);

  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);

  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const canLoadMore = items.length < total;

  const fetchData = useCallback(
    async ({ reset = false } = {}) => {
      try {
        if (reset) setLoading(true);

        const targetPage = reset ? 1 : page;
        const params = {
          page: targetPage,
          limit,
        };

        if (q.trim()) params.q = q.trim();
        if (format !== "all") params.format = format;

        const res = await axios.get(`${API_BASE_URL}/public-domain-books`, { params });

        const nextItems = res?.data?.items || [];
        const nextTotal = res?.data?.total || 0;

        setTotal(nextTotal);

        if (reset) {
          setItems(nextItems);
          setPage(1);
        } else {
          setItems((prev) => [...prev, ...nextItems]);
        }
      } catch (e) {
        // silencioso pra não poluir; você pode trocar por Toast/Alert
        console.log("Erro ao carregar domínio público:", e?.message);
      } finally {
        setLoading(false);
        setRefreshing(false);
        setLoadingMore(false);
      }
    },
    [q, format, page, limit],
  );

  useEffect(() => {
    fetchData({ reset: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [format]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchData({ reset: true });
  }, [fetchData]);

  const onSearch = useCallback(() => {
    fetchData({ reset: true });
  }, [fetchData]);

  const loadMore = useCallback(() => {
    if (loading || refreshing || loadingMore) return;
    if (!canLoadMore) return;

    setLoadingMore(true);
    setPage((p) => p + 1);
  }, [loading, refreshing, loadingMore, canLoadMore]);

  useEffect(() => {
    if (page > 1) fetchData({ reset: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);

  const openBook = useCallback(async (book) => {
    const url = book.fileUrl || book.sourceUrl;
    if (!url) return;

    try {
      const supported = await Linking.canOpenURL(url);
      if (!supported) return;
      await Linking.openURL(url);
    } catch (e) {
      console.log("Erro ao abrir URL:", e?.message);
    }
  }, []);

  const renderItem = ({ item }) => {
    const authors = (item.authors || []).join(", ");
    const domainText = t('Domínio público no Brasil desde 01/01/{{year}}', { year: item.publicDomainFromYearBR });

    return (
      <View style={styles.card}>
        <View style={styles.cardRow}>
          <View style={styles.coverWrap}>
            {item.coverUrl ? (
              <Image source={{ uri: item.coverUrl }} style={styles.cover} />
            ) : (
              <View style={styles.coverPlaceholder}>
                <MaterialIcons name="menu-book" size={26} color={styles.textSoft.color} />
              </View>
            )}
          </View>

          <View style={{ flex: 1 }}>
            <Text style={styles.title} numberOfLines={2}>
              {item.title}
            </Text>

            {!!authors && (
              <Text style={styles.subtitle} numberOfLines={1}>
                {authors}
              </Text>
            )}

            <View style={styles.badgeRow}>
              <View style={styles.badge}>
                <MaterialIcons name="verified" size={14} color={styles.badgeText.color} />
                <Text style={styles.badgeText}>{t('Domínio Público')}</Text>
              </View>

              <View style={[styles.badgeOutline, item.format === "pdf" ? styles.badgePDF : styles.badgeEPUB]}>
                <Text style={styles.badgeOutlineText}>{String(item.format).toUpperCase()}</Text>
              </View>
            </View>

            <Text style={styles.meta} numberOfLines={2}>
              {domainText}
            </Text>

            <Text style={styles.source} numberOfLines={1}>
              {t('Fonte:')} {item.sourceName}
            </Text>

            <View style={styles.actionsRow}>
              <TouchableOpacity
                onPress={() => openBook(item)}
                activeOpacity={0.85}
                style={styles.btnPrimary}
              >
                <MaterialIcons name="download" size={18} color="#2D3436" />
                <Text style={styles.btnPrimaryText}>
                  {item.fileUrl ? t('Baixar') : t('Abrir')}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => openBook({ sourceUrl: item.sourceUrl })}
                activeOpacity={0.85}
                style={styles.btnGhost}
              >
                <MaterialIcons name="link" size={18} color={styles.secondary.color} />
                <Text style={styles.btnGhostText}>{t('Fonte')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.root} edges={["top", "bottom"]}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>{t('Domínio Público')}</Text>
        <Text style={styles.headerDesc}>
          {t('Baixe livros em PDF ou EPUB (domínio público no Brasil)')}
        </Text>

        {/* Search */}
        <View style={styles.searchWrap}>
          <MaterialIcons name="search" size={20} color={styles.textSoft.color} />
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder={t('Buscar por título ou autor...')}
            placeholderTextColor={styles.textSoft.color}
            style={styles.searchInput}
            returnKeyType="search"
            onSubmitEditing={onSearch}
          />
          <TouchableOpacity onPress={onSearch} style={styles.searchBtn} activeOpacity={0.85}>
            <Text style={styles.searchBtnText}>{t('Buscar')}</Text>
          </TouchableOpacity>
        </View>

        {/* Filters */}
        <View style={styles.chipsRow}>
          <Chip label={t('Todos')} active={format === "all"} onPress={() => setFormat("all")} />
          <Chip label="PDF" active={format === "pdf"} onPress={() => setFormat("pdf")} />
          <Chip label="EPUB" active={format === "epub"} onPress={() => setFormat("epub")} />
        </View>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator />
          <Text style={styles.loadingText}>{t('Carregando acervo...')}</Text>
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(it) => String(it._id || it.id)}
          renderItem={renderItem}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 18 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          onEndReachedThreshold={0.5}
          onEndReached={loadMore}
          ListFooterComponent={
            loadingMore ? (
              <View style={{ paddingVertical: 16 }}>
                <ActivityIndicator />
              </View>
            ) : null
          }
          ListEmptyComponent={
            <View style={styles.center}>
              <MaterialIcons name="auto-stories" size={34} color={styles.textSoft.color} />
              <Text style={styles.emptyTitle}>{t('Nada por aqui')}</Text>
              <Text style={styles.emptyDesc}>{t('Tente buscar por outro termo ou mude o filtro.')}</Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const mkStyles = (theme) => {
  // Cores do seu guia (fallback se theme não tiver)
  const BG = theme?.background || "#F8F9FA";
  const CARD = theme?.card || "#FFFFFF";
  const TEXT = theme?.text || "#2D3436";
  const SUB = theme?.subtext || "#636E72";
  const SOFT = theme?.softText || "#B2BEC3";
  const BORDER = theme?.border || "#E0E0E0";
  const PRIMARY = theme?.primary || "#F3D00F";
  const SECONDARY = theme?.secondary || "#4E8CFF";

  return StyleSheet.create({
    root: { flex: 1, backgroundColor: BG },

    header: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 12 },
    headerTitle: { fontSize: 24, fontWeight: "800", color: TEXT },
    headerDesc: { marginTop: 4, fontSize: 13, color: SUB },

    searchWrap: {
      marginTop: 12,
      backgroundColor: CARD,
      borderWidth: 1,
      borderColor: BORDER,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 10,
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    searchInput: { flex: 1, color: TEXT, paddingVertical: 0 },
    searchBtn: {
      backgroundColor: PRIMARY,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 10,
    },
    searchBtnText: { color: TEXT, fontWeight: "800", fontSize: 12 },

    chipsRow: { flexDirection: "row", gap: 8, marginTop: 10 },

    card: {
      backgroundColor: CARD,
      borderRadius: 12,
      padding: 12,
      marginTop: 12,
      borderWidth: 1,
      borderColor: BORDER,
      elevation: ELEV,
      shadowOpacity: 0.05,
    },
    cardRow: { flexDirection: "row", gap: 12 },

    coverWrap: { width: 64 },
    cover: { width: 64, height: 88, borderRadius: 10, backgroundColor: BG },
    coverPlaceholder: {
      width: 64,
      height: 88,
      borderRadius: 10,
      backgroundColor: BG,
      borderWidth: 1,
      borderColor: BORDER,
      alignItems: "center",
      justifyContent: "center",
    },

    title: { fontSize: 16, fontWeight: "800", color: TEXT },
    subtitle: { marginTop: 2, fontSize: 13, color: SUB },

    badgeRow: { marginTop: 8, flexDirection: "row", alignItems: "center", gap: 8 },
    badge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      backgroundColor: "#FFF7C2",
      borderRadius: 999,
      paddingHorizontal: 10,
      paddingVertical: 5,
    },
    badgeText: { color: TEXT, fontSize: 12, fontWeight: "800" },

    badgeOutline: {
      borderWidth: 1,
      borderRadius: 999,
      paddingHorizontal: 10,
      paddingVertical: 5,
    },
    badgeOutlineText: { fontSize: 12, fontWeight: "800", color: TEXT },
    badgePDF: { borderColor: BORDER },
    badgeEPUB: { borderColor: BORDER },

    meta: { marginTop: 6, fontSize: 12, color: SUB },
    source: { marginTop: 4, fontSize: 12, color: SOFT },

    actionsRow: { marginTop: 10, flexDirection: "row", gap: 10 },
    btnPrimary: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      backgroundColor: PRIMARY,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 10,
    },
    btnPrimaryText: { color: TEXT, fontWeight: "900", fontSize: 13 },

    btnGhost: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      borderWidth: 1,
      borderColor: BORDER,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 10,
      backgroundColor: CARD,
    },
    btnGhostText: { color: SECONDARY, fontWeight: "900", fontSize: 13 },

    secondary: { color: SECONDARY },
    textSoft: { color: SOFT },

    center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24, gap: 10 },
    loadingText: { color: SUB, fontSize: 13 },

    emptyTitle: { color: TEXT, fontSize: 16, fontWeight: "800", marginTop: 6 },
    emptyDesc: { color: SUB, fontSize: 13, textAlign: "center" },
  });
};

const stylesChip = StyleSheet.create({
  chip: {
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
  },
  chipInactive: { borderColor: "#E0E0E0", backgroundColor: "#FFFFFF" },
  chipActive: { borderColor: "#F3D00F", backgroundColor: "#FFF7C2" },
  chipText: { fontSize: 12, fontWeight: "800", color: "#2D3436" },
  chipTextActive: { color: "#2D3436" },
});
