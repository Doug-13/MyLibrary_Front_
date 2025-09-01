import React, { useEffect, useState, useContext, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  FlatList,
  TouchableOpacity,
  Image,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  Keyboard,
  TouchableWithoutFeedback,
  SafeAreaView,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { AuthContext } from '../../../context/AuthContext.js';
import { API_BASE_URL } from '../../config/api.js';
import { ThemeContext } from '../../../context/ThemeContext.js';

// ✅ novo componente reutilizável
import FollowButton from '../../components/FolowButton.js';

// Constantes visuais neutras
const RADIUS = 12;
const ELEV = 2;
const AVATAR = 56;

const SearchFriends = ({ navigation }) => {
  const { userMongoId, setTimeStamp } = useContext(AuthContext);
  const { theme } = useContext(ThemeContext);
  const styles = useMemo(() => mkStyles(theme), [theme]);
  const onPrimary = '#111827'; // alto contraste sobre o amarelo

  const [usuarios, setUsuarios] = useState([]);
  const [textoBusca, setTextoBusca] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // ===== Carregamento principal (sem N+1) =====
  const fetchBaseList = useCallback(async () => {
    const res = await fetch(`${API_BASE_URL}/users/${userMongoId}/first30-with-follow-status`);
    const data = await res.json();
    return (Array.isArray(data) ? data : []).filter(u => u._id !== userMongoId);
  }, [userMongoId]);

  const maybePatchFollowStatus = useCallback(async (arr) => {
    if (arr.every(u => 'isFollowing' in u || 'isFollowedByMe' in u || 'isFollowedBack' in u)) {
      return arr;
    }
    const patched = await Promise.all(
      arr.map(async (u) => {
        try {
          const r = await fetch(`${API_BASE_URL}/connections/${userMongoId}/follow-status/${u._id}`);
          const s = await r.json();
          return { ...u, ...s };
        } catch {
          return u;
        }
      })
    );
    return patched;
  }, [userMongoId]);

  const atualizarUsuarios = useCallback(async () => {
    try {
      setLoading(true);
      const base = await fetchBaseList();
      const withStatus = await maybePatchFollowStatus(base);
      setUsuarios(withStatus);
    } catch (e) {
      console.error('Erro ao atualizar usuários:', e);
      setUsuarios([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
      setTimeStamp(new Date());
    }
  }, [fetchBaseList, maybePatchFollowStatus, setTimeStamp]);

  useEffect(() => {
    atualizarUsuarios();
  }, [userMongoId, atualizarUsuarios]);

  // ===== Debounce da busca =====
  const [debouncedText, setDebouncedText] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setDebouncedText(textoBusca.trim().toLowerCase()), 220);
    return () => clearTimeout(t);
  }, [textoBusca]);

  // ===== Lista filtrada (derivada) =====
  const usuariosFiltrados = useMemo(() => {
    if (!debouncedText) return usuarios;
    return usuarios.filter((u) =>
      (u.nome_completo || '').toLowerCase().includes(debouncedText)
    );
  }, [usuarios, debouncedText]);

  // ===== Item da lista (memo) =====
  const FriendRow = React.memo(({ item }) => {
    const isFollowing = !!item.isFollowing;

    return (
      <TouchableOpacity
        style={styles.userItem}
        activeOpacity={0.9}
        onPress={() => navigation.navigate('FriendsProfile', { friendId: item._id })}
      >
        <View style={styles.avatarWrap}>
          <Image
            source={{ uri: item.foto_perfil || 'https://via.placeholder.com/150' }}
            style={styles.avatar}
          />
        </View>

        <View style={styles.userInfo}>
          <Text style={styles.userName} numberOfLines={1}>{item.nome_completo}</Text>

          <View style={styles.actionsRow}>
            {/* ✅ Botão reutilizável de seguir/seguindo */}
            <FollowButton
              targetUserId={item._id}
              value={isFollowing}
              onChange={(isNowFollowing) => {
                // Atualiza somente o item afetado (UX otimista)
                setUsuarios((prev) =>
                  prev.map((u) =>
                    u._id === item._id ? { ...u, isFollowing: isNowFollowing } : u
                  )
                );
              }}
              onAfterChange={atualizarUsuarios} // opcional: revalidar a lista
              size="md"
            />
          </View>
        </View>

        <Icon name="chevron-right" size={22} color={theme.label} />
      </TouchableOpacity>
    );
  });

  // ===== Header com voltar + busca =====
  const Header = (
    <View style={styles.hero}>
      <View style={styles.heroRow}>
        <TouchableOpacity onPress={() => navigation.goBack()} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Icon name="arrow-back" size={26} color={onPrimary} />
        </TouchableOpacity>
        <Text style={styles.heroTitle}>Procurar Amigos</Text>
        <View style={{ width: 26 }} />
      </View>

      <View style={styles.searchWrap}>
        <Icon name="search" size={18} color={theme.textSecondary} />
        <TextInput
          style={styles.searchInput}
          placeholder="Pesquise pelo nome..."
          placeholderTextColor={theme.label}
          value={textoBusca}
          onChangeText={setTextoBusca}
          returnKeyType="search"
        />
        {!!textoBusca && (
          <TouchableOpacity onPress={() => setTextoBusca('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Icon name="close" size={18} color={theme.textSecondary} />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );

  // ===== Render =====
  if (loading && !refreshing) {
    return (
      <SafeAreaView style={styles.loadingWrap}>
        <ActivityIndicator size="large" color={theme.primary} />
        <Text style={{ color: theme.textSecondary, marginTop: 8 }}>Carregando amigos…</Text>
      </SafeAreaView>
    );
  }

  return (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
      <SafeAreaView style={styles.root}>
        {Header}

        <FlatList
          data={usuariosFiltrados}
          keyExtractor={(item) => String(item._id)}
          renderItem={({ item }) => <FriendRow item={item} />}
          contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 24 }}
          ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
          ListEmptyComponent={
            <View style={styles.emptyWrap}>
              <Text style={styles.emptyText}>Nenhum usuário encontrado.</Text>
            </View>
          }
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                atualizarUsuarios();
              }}
              tintColor={theme.primary}
              colors={[theme.primary]}
            />
          }
          initialNumToRender={10}
          windowSize={7}
          maxToRenderPerBatch={10}
          updateCellsBatchingPeriod={40}
          removeClippedSubviews
        />
      </SafeAreaView>
    </TouchableWithoutFeedback>
  );
};

function mkStyles(t) {
  const onPrimary = '#111827';
  return StyleSheet.create({
    root: { flex: 1, backgroundColor: t.bg },

    // HERO
    hero: {
      backgroundColor: t.primary,
      paddingHorizontal: 16,
      paddingTop: 12,
      paddingBottom: 12,
      borderBottomWidth: 1,
      borderBottomColor: '#F6E68B',
    },
    heroRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    heroTitle: { fontSize: 18, fontWeight: '800', color: onPrimary },

    // Busca “pill”
    searchWrap: {
      marginTop: 10,
      paddingHorizontal: 12,
      paddingVertical: 10,
      backgroundColor: t.card,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: t.border,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      elevation: ELEV,
      shadowColor: '#000',
      shadowOpacity: 0.05,
      shadowRadius: 4,
      shadowOffset: { width: 0, height: 2 },
    },
    searchInput: { flex: 1, color: t.text, paddingVertical: 0, fontSize: 14 },

    // Item da lista
    userItem: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: t.card,
      borderRadius: RADIUS,
      padding: 12,
      borderWidth: 1,
      borderColor: t.border,
      elevation: ELEV,
      shadowColor: '#000',
      shadowOpacity: 0.05,
      shadowRadius: 6,
      shadowOffset: { width: 0, height: 2 },
    },
    avatarWrap: {
      width: AVATAR,
      height: AVATAR,
      borderRadius: AVATAR / 2,
      borderWidth: 2,
      borderColor: t.border,
      backgroundColor: t.bg,
      overflow: 'hidden',
      marginRight: 12,
    },
    avatar: { width: '100%', height: '100%' },
    userInfo: { flex: 1 },
    userName: { fontSize: 16, fontWeight: '800', color: t.text },

    actionsRow: { marginTop: 6, flexDirection: 'row', alignItems: 'center', gap: 8 },

    // (removidos) estilos antigos de botão seguir local:
    // followBtn, unfollowBtn, followBtnText

    // Empty / Loading
    emptyWrap: { alignItems: 'center', marginTop: 40 },
    emptyText: { color: t.textSecondary },
    loadingWrap: {
      flex: 1,
      backgroundColor: t.bg,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
}

export default SearchFriends;
