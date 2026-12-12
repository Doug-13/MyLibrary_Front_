// src/components/FollowButton.js
import React, { useCallback, useContext, useMemo, useState } from 'react';
import { TouchableOpacity, View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { ThemeContext } from '../../context/ThemeContext.js';
import { AuthContext } from '../../context/AuthContext.js';
import { API_BASE_URL } from '../config/api.js';
import { t } from '../i18n';

// Cores (mantidas do seu padrão)
const BTN_BLUE = '#4E8CFF'; // Seguir
const BTN_RED = '#DC3545';  // Seguindo (estado visual)

// Util: ler texto do response com segurança
async function safeText(res) {
  try { return await res.text(); } catch { return ''; }
}

/**
 * Componente FollowButton
 *
 * Props:
 * - targetUserId (string)  -> ID do usuário alvo
 * - value (boolean)        -> estou seguindo? (estado controlado pela tela)
 * - onChange?(boolean)     -> callback quando o estado mudar (true=seguindo, false=não)
 * - onAfterChange?()       -> callback após completar a ação (ex.: refetch)
 * - size? ('sm'|'md')      -> tamanho (padrão 'md')
 * - style?                 -> estilo extra no botão (container)
 */
export default function FollowButton({
  targetUserId,
  value = false,
  onChange,
  onAfterChange,
  size = 'md',
  style,
}) {
  const { theme } = useContext(ThemeContext);
  const { userMongoId } = useContext(AuthContext);
  const [loading, setLoading] = useState(false);

  const dims = useMemo(() => {
    if (size === 'sm') return { padH: 10, padV: 6, minW: 96, icon: 16, font: 12, radius: 8 };
    return { padH: 12, padV: 8, minW: 120, icon: 18, font: 13, radius: 10 };
  }, [size]);

  const handleFollow = useCallback(async () => {
    setLoading(true);
    try {
      // 1) cria a conexão
      const res = await fetch(`${API_BASE_URL}/connections`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ follower: userMongoId, following: targetUserId }),
      });
      if (!res.ok) throw new Error(await safeText(res) || `HTTP ${res.status}`);

      // 2) notifica o seguido (best-effort)
      const notif = await fetch(`${API_BASE_URL}/notifications`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recipient_id: targetUserId,
          user_id: userMongoId,
          messageType: 'newFollower',
        }),
      });
      if (!notif.ok) {
        // apenas log; não bloqueia UX
        const msg = await safeText(notif);
        console.warn('[FollowButton] Notificação falhou:', msg || notif.status);
      }

      onChange?.(true);
      onAfterChange?.();
    } catch (e) {
      console.error('[FollowButton] Erro ao seguir:', e?.message || e);
    } finally {
      setLoading(false);
    }
  }, [API_BASE_URL, targetUserId, userMongoId, onChange, onAfterChange]);

  const handleUnfollow = useCallback(async () => {
    setLoading(true);
    try {
      // Tentativa 1: DELETE com body
      let res = await fetch(`${API_BASE_URL}/connections`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ follower: userMongoId, following: targetUserId }),
      });

      // Tentativa 2 (fallback): DELETE /connections/:follower/:following
      if (!res.ok) {
        res = await fetch(`${API_BASE_URL}/connections/${userMongoId}/${targetUserId}`, {
          method: 'DELETE',
        });
      }

      if (!res.ok) throw new Error(await safeText(res) || `HTTP ${res.status}`);

      onChange?.(false);
      onAfterChange?.();
    } catch (e) {
      console.error('[FollowButton] Erro ao deixar de seguir:', e?.message || e);
    } finally {
      setLoading(false);
    }
  }, [API_BASE_URL, targetUserId, userMongoId, onChange, onAfterChange]);

  const onPress = useCallback(() => {
    if (loading) return;
    if (value) return handleUnfollow();  // Não mostra "deixar de seguir", apenas executa a ação
    return handleFollow();
  }, [value, loading, handleFollow, handleUnfollow]);

  const bgColor = value ? BTN_RED : BTN_BLUE;

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={onPress}
      disabled={loading}
      style={[
        styles.btn,
        {
          backgroundColor: bgColor,
          paddingHorizontal: dims.padH,
          paddingVertical: dims.padV,
          minWidth: dims.minW,
          borderRadius: dims.radius,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color="#FFFFFF" />
      ) : (
        <View style={styles.content}>
          <Icon
            name={value ? 'check' : 'person-add-alt-1'}
            size={dims.icon}
            color="#FFFFFF"
            style={{ marginRight: 6 }}
          />
          <Text style={[styles.label, { fontSize: dims.font }]}>
            {value ? t('Seguindo') : t('Seguir')}
          </Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  btn: {
    alignSelf: 'flex-start',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 0,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
});
