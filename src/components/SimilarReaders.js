// src/components/SimilarReaders.js
//
// Leitores com gosto parecido (livros, autores e gêneros em comum).
// Dados: GET /engagement/:userId/similar-readers (com fallback para
// /users/id/:userId/suggestions se o back ainda não tiver a rota nova).
import React, { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet, ActivityIndicator, ScrollView } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';

import { API_BASE_URL } from '../config/api';
import FollowButton from './FolowButton';
import { track } from '../service/analytics';

const ON_PRIMARY = '#111827';

export async function fetchSimilarReaders(userMongoId, limit = 20) {
  if (!userMongoId) return { items: [], coldStart: false };
  try {
    const res = await fetch(
      `${API_BASE_URL}/engagement/${encodeURIComponent(userMongoId)}/similar-readers?limit=${limit}`
    );
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data?.items)) return data;
    }
  } catch { }

  // fallback: rota antiga
  try {
    const res = await fetch(`${API_BASE_URL}/users/id/${encodeURIComponent(userMongoId)}/suggestions?limit=${limit}`);
    const data = res.ok ? await res.json() : [];
    const items = (Array.isArray(data) ? data : [])
      .filter((u) => u?._id && u._id !== userMongoId && !u.isFollowing)
      .map((u) => {
        const shared = Number(u.sharedGenresCount || 0);
        const mutual = Number(u.mutualFollowingCount || 0);
        return {
          ...u,
          covers: [],
          reason:
            mutual > 0
              ? `${mutual} amigo${mutual > 1 ? 's' : ''} em comum`
              : shared > 0
                ? `${shared} gênero${shared > 1 ? 's' : ''} em comum`
                : 'Leitor do MyLibrary',
        };
      });
    return { items, coldStart: false };
  } catch {
    return { items: [], coldStart: false };
  }
}

/** Cartão de um leitor: avatar, nome, motivo, capas e botão Seguir. */
export const ReaderCard = memo(function ReaderCard({ reader, theme, onOpen, onFollowChange }) {
  const s = useMemo(() => mk(theme), [theme]);
  const [following, setFollowing] = useState(!!reader.isFollowing);
  const first = String(reader.nome_completo || 'Leitor').split(' ').slice(0, 2).join(' ');

  return (
    <TouchableOpacity style={s.card} activeOpacity={0.9} onPress={() => onOpen?.(reader)}>
      <Image
        source={reader.foto_perfil ? { uri: reader.foto_perfil } : require('../../assets/perfilLendo.png')}
        style={s.avatar}
      />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={s.name} numberOfLines={1}>
          {first}
        </Text>
        <Text style={s.reason} numberOfLines={2}>
          {reader.reason}
        </Text>
        {Array.isArray(reader.covers) && reader.covers.length > 0 && (
          <View style={s.covers}>
            {reader.covers.map((c, i) => (
              <Image key={`${reader._id}-c${i}`} source={{ uri: c }} style={s.cover} />
            ))}
          </View>
        )}
      </View>
      <FollowButton
        targetUserId={reader._id}
        value={following}
        size="sm"
        onChange={(v) => {
          setFollowing(v);
          if (v) track('reader_followed', { from: 'similar_readers' });
          onFollowChange?.(reader._id, v);
        }}
      />
    </TouchableOpacity>
  );
});

/**
 * Tela de descoberta para quem ainda não tem amigos: convite + leitores parecidos.
 * Usada no estado vazio da aba Amigos.
 */
export function FriendsDiscovery({ userMongoId, theme, navigation, onFollowChange, bottomPad = 120, limit = 8 }) {
  const s = useMemo(() => mk(theme), [theme]);
  const [data, setData] = useState({ items: [], coldStart: false });
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const out = await fetchSimilarReaders(userMongoId, limit);
    setData(out);
    setLoading(false);
  }, [userMongoId, limit]);

  useEffect(() => {
    load();
  }, [load]);

  const open = useCallback(
    (r) => {
      track('reader_suggestion_open', { from: 'friends_empty' });
      navigation.navigate('FriendsProfile', { friendId: r._id });
    },
    [navigation]
  );

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: bottomPad }} keyboardShouldPersistTaps="handled">
      <Text style={s.title}>Ler é melhor junto 📚</Text>
      <Text style={s.sub}>
        Siga leitores com o seu gosto para ver o que estão lendo, trocar indicações e pedir livros emprestados.
      </Text>

      <TouchableOpacity
        style={s.invite}
        activeOpacity={0.9}
        onPress={() => {
          track('invite_open', { from: 'friends_empty' });
          navigation.navigate('InviteFriends');
        }}
      >
        <Text style={{ fontSize: 28 }}>🎁</Text>
        <View style={{ flex: 1 }}>
          <Text style={s.inviteTitle}>Chame seus amigos</Text>
          <Text style={s.inviteTxt}>+50 XP por amigo que entrar. Vocês já começam se seguindo.</Text>
        </View>
        <Icon name="chevron-right" size={22} color={ON_PRIMARY} />
      </TouchableOpacity>

      <View style={s.sectionRow}>
        <Text style={s.section}>
          {data.coldStart ? 'Leitores ativos no MyLibrary' : 'Leitores com o seu gosto'}
        </Text>
        <TouchableOpacity onPress={load} hitSlop={10}>
          <Icon name="refresh" size={20} color={theme.textSecondary} />
        </TouchableOpacity>
      </View>

      {data.coldStart && (
        <TouchableOpacity onPress={() => navigation.navigate('HomeTabs', { screen: 'HomeMainScreen' })}>
          <Text style={s.hint}>Dica: escolha seus gêneros favoritos na Início para receber sugestões mais certeiras.</Text>
        </TouchableOpacity>
      )}

      {loading ? (
        <ActivityIndicator color={theme.primary} style={{ marginTop: 16 }} />
      ) : data.items.length === 0 ? (
        <Text style={s.hint}>Ainda não encontramos leitores parecidos. Convide alguém ou busque pelo nome.</Text>
      ) : (
        data.items.map((r) => (
          <ReaderCard key={r._id} reader={r} theme={theme} onOpen={open} onFollowChange={onFollowChange} />
        ))
      )}

      <TouchableOpacity style={s.more} onPress={() => navigation.navigate('SearchFriends')}>
        <Icon name="search" size={18} color={theme.text} />
        <Text style={s.moreTxt}>Buscar leitores pelo nome</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

function mk(t) {
  return StyleSheet.create({
    title: { fontSize: 22, fontWeight: '900', color: t.text },
    sub: { fontSize: 14, color: t.textSecondary, marginTop: 6, lineHeight: 20 },
    invite: {
      marginTop: 16,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: t.primary,
      borderRadius: 16,
      padding: 14,
    },
    inviteTitle: { fontSize: 15, fontWeight: '900', color: ON_PRIMARY },
    inviteTxt: { fontSize: 12, color: ON_PRIMARY, marginTop: 2 },
    sectionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 22, marginBottom: 6 },
    section: { fontSize: 17, fontWeight: '900', color: t.text },
    hint: { fontSize: 13, color: t.textSecondary, marginBottom: 8, lineHeight: 18 },
    card: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: t.card,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: 16,
      padding: 12,
      marginTop: 10,
    },
    avatar: { width: 52, height: 52, borderRadius: 26, backgroundColor: t.border },
    name: { fontSize: 15, fontWeight: '900', color: t.text },
    reason: { fontSize: 12, color: t.textSecondary, marginTop: 2 },
    covers: { flexDirection: 'row', gap: 4, marginTop: 6 },
    cover: { width: 24, height: 36, borderRadius: 3, backgroundColor: t.border },
    more: {
      marginTop: 18,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: 14,
      paddingVertical: 12,
    },
    moreTxt: { color: t.text, fontWeight: '800' },
  });
}
