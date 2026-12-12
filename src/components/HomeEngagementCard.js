// src/components/HomeEngagementCard.js
//
// Topo da Home: sequência de leitura (🔥), meta do ano, "lendo agora" com
// +páginas em 1 toque, checklist de primeiros passos e chamada para convidar.
// Dados: GET /engagement/:userId/home
import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image, ActivityIndicator } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { API_BASE_URL } from '../config/api';
import GoalModal from './GoalModal';
import CelebrationModal from './CelebrationModal';
import { track } from '../service/analytics';

const ON_PRIMARY = '#111827';
const collapsedKey = (id) => `mylibrary/gettingStartedCollapsed/${id}`;

async function api(path, options = {}) {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
  });
  if (!res.ok) {
    let msg = `Erro ${res.status}`;
    try {
      const j = await res.json();
      msg = (Array.isArray(j?.message) ? j.message[0] : j?.message) || msg;
    } catch { }
    throw new Error(msg);
  }
  return res.json();
}

function ProgressBar({ pct, color, track: trackColor }) {
  const w = `${Math.max(0, Math.min(1, pct || 0)) * 100}%`;
  return (
    <View style={{ height: 8, borderRadius: 999, backgroundColor: trackColor, overflow: 'hidden' }}>
      <View style={{ height: 8, width: w, backgroundColor: color, borderRadius: 999 }} />
    </View>
  );
}

function HomeEngagementCard({ userMongoId, theme, refreshKey, onAction, hasBooks }) {
  const styles = useMemo(() => mk(theme), [theme]);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [goalVisible, setGoalVisible] = useState(false);
  const [busyBook, setBusyBook] = useState('');
  const [celebration, setCelebration] = useState(null);
  const [collapsed, setCollapsed] = useState(false);
  const prevStepsDone = useRef(null);

  const load = useCallback(async () => {
    if (!userMongoId) return;
    setLoading((v) => (data ? v : true));
    try {
      const json = await api(`/engagement/${encodeURIComponent(userMongoId)}/home`);
      setData(json);

      // comemora quando um passo novo dos "primeiros passos" é concluído
      const done = json?.gettingStarted?.done ?? 0;
      if (prevStepsDone.current != null && done > prevStepsDone.current) {
        const total = json?.gettingStarted?.total ?? 0;
        setCelebration({
          emoji: done === total ? '🏆' : '✨',
          title: done === total ? 'Primeiros passos completos!' : 'Passo concluído!',
          message: done === total ? 'Você já domina o MyLibrary. Continue a sequência!' : `${done} de ${total} primeiros passos.`,
        });
      }
      prevStepsDone.current = done;
    } catch (e) {
      console.warn('[Engagement] home:', e?.message);
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userMongoId]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  useEffect(() => {
    if (!userMongoId) return;
    AsyncStorage.getItem(collapsedKey(userMongoId))
      .then((v) => setCollapsed(v === '1'))
      .catch(() => { });
  }, [userMongoId]);

  const toggleCollapsed = useCallback(() => {
    setCollapsed((v) => {
      AsyncStorage.setItem(collapsedKey(userMongoId), v ? '0' : '1').catch(() => { });
      return !v;
    });
  }, [userMongoId]);

  const addPages = useCallback(
    async (book, n) => {
      if (!book?._id || busyBook) return;
      setBusyBook(book._id);
      try {
        const total = Number(book.page_count || 0);
        const next = total > 0 ? Math.min(total, book.currentPage + n) : book.currentPage + n;
        const finished = total > 0 && next >= total;
        const body = { currentPage: next, status: finished ? 'lido' : 'lendo' };
        if (finished) body.readingEndDate = new Date().toISOString();

        await api(`/reading-progress/book/${encodeURIComponent(book._id)}`, {
          method: 'PATCH',
          body: JSON.stringify(body),
        });
        track('progress_logged', { pages: next - book.currentPage, finished: finished ? 1 : 0 });

        const wasReadToday = !!data?.streak?.readToday;
        await load();

        if (finished) {
          setCelebration({ emoji: '🎉', title: 'Livro concluído!', message: `Você terminou "${book.title}". +30 XP` });
        } else if (!wasReadToday) {
          const cur = (data?.streak?.current || 0) + 1;
          setCelebration({
            emoji: '🔥',
            title: cur > 1 ? `${cur} dias seguidos!` : 'Sequência iniciada!',
            message: 'Volte amanhã e leia um pouco para manter a sequência.',
          });
        }
      } catch (e) {
        setCelebration({ emoji: '⚠️', title: 'Não deu para salvar', message: e?.message || 'Tente de novo.' });
      } finally {
        setBusyBook('');
      }
    },
    [busyBook, data, load]
  );

  const saveGoal = useCallback(
    async (target) => {
      await api(`/engagement/${encodeURIComponent(userMongoId)}/goal`, {
        method: 'POST',
        body: JSON.stringify({ target }),
      });
      track('goal_set', { target });
      setGoalVisible(false);
      await load();
    },
    [userMongoId, load]
  );

  const runAction = useCallback(
    (action) => {
      if (action === 'goal') return setGoalVisible(true);
      onAction?.(action);
    },
    [onAction]
  );

  if (!userMongoId) return null;
  if (loading && !data) {
    return (
      <View style={[styles.card, { alignItems: 'center' }]}>
        <ActivityIndicator color={theme.primary} />
      </View>
    );
  }
  if (!data) return null;

  const { streak, goal, reading = [], gettingStarted, pagesToday, year, completedThisYear } = data;
  const steps = gettingStarted?.steps || [];
  const pending = steps.filter((s) => !s.done);
  const allDone = pending.length === 0;

  return (
    <View style={styles.wrap}>
      {/* Streak + meta */}
      <View style={styles.row}>
        <TouchableOpacity style={[styles.card, styles.half]} activeOpacity={0.85} onPress={() => runAction('library')}>
          <Text style={styles.big}>
            🔥 {streak?.current || 0}
          </Text>
          <Text style={styles.label}>
            {streak?.current === 1 ? 'dia seguido' : 'dias seguidos'}
          </Text>
          <Text style={[styles.hint, streak?.atRisk && { color: theme.error || '#B91C1C', fontWeight: '800' }]} numberOfLines={2}>
            {streak?.readToday
              ? `Hoje: ${pagesToday} pág. ✓`
              : streak?.atRisk
                ? 'Leia hoje para não perder!'
                : 'Registre páginas para começar'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity style={[styles.card, styles.half]} activeOpacity={0.85} onPress={() => setGoalVisible(true)}>
          {goal ? (
            <>
              <Text style={styles.big}>
                {goal.completed}/{goal.target}
              </Text>
              <Text style={styles.label}>livros em {goal.year}</Text>
              <View style={{ marginTop: 8 }}>
                <ProgressBar pct={goal.completed / goal.target} color={theme.primary} track={theme.border} />
              </View>
            </>
          ) : (
            <>
              <Text style={styles.big}>🎯</Text>
              <Text style={styles.label}>Meta de {year}</Text>
              <Text style={styles.hint}>
                {completedThisYear ? `${completedThisYear} lidos este ano. ` : ''}Toque para definir
              </Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      {/* Lendo agora: +páginas em 1 toque */}
      {reading.length > 0 && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Lendo agora</Text>
          {reading.map((b) => {
            const pct = b.page_count > 0 ? b.currentPage / b.page_count : 0;
            return (
              <View key={b._id} style={styles.readingRow}>
                <Image
                  source={b.image_url ? { uri: b.image_url } : require('../../assets/noImageAvailable.jpg')}
                  style={styles.cover}
                />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.bookTitle} numberOfLines={1}>
                    {b.title}
                  </Text>
                  <Text style={styles.hint} numberOfLines={1}>
                    {b.page_count > 0 ? `pág. ${b.currentPage} de ${b.page_count}` : `pág. ${b.currentPage}`}
                  </Text>
                  {b.page_count > 0 && (
                    <View style={{ marginVertical: 6 }}>
                      <ProgressBar pct={pct} color={theme.primary} track={theme.border} />
                    </View>
                  )}
                  <View style={styles.pagesRow}>
                    {busyBook === b._id ? (
                      <ActivityIndicator size="small" color={theme.primary} />
                    ) : (
                      [5, 10, 20].map((n) => (
                        <TouchableOpacity
                          key={n}
                          style={styles.pageBtn}
                          onPress={() => addPages(b, n)}
                          accessibilityLabel={`Adicionar ${n} páginas`}
                        >
                          <Text style={styles.pageBtnTxt}>+{n}</Text>
                        </TouchableOpacity>
                      ))
                    )}
                  </View>
                </View>
              </View>
            );
          })}
        </View>
      )}

      {/* Primeiros passos */}
      {!allDone && (
        <View style={styles.card}>
          <TouchableOpacity style={styles.stepsHeader} onPress={toggleCollapsed}>
            <Text style={styles.cardTitle}>
              Primeiros passos · {gettingStarted.done}/{gettingStarted.total}
            </Text>
            <Ionicons name={collapsed ? 'chevron-down' : 'chevron-up'} size={18} color={theme.text} />
          </TouchableOpacity>
          <ProgressBar pct={gettingStarted.done / gettingStarted.total} color={theme.primary} track={theme.border} />
          {!collapsed &&
            steps.map((s) => (
              <TouchableOpacity
                key={s.key}
                style={styles.stepRow}
                disabled={s.done}
                onPress={() => {
                  track('getting_started_tap', { step: s.key });
                  runAction(s.action);
                }}
              >
                <Ionicons
                  name={s.done ? 'checkmark-circle' : 'ellipse-outline'}
                  size={20}
                  color={s.done ? theme.success || '#28A745' : theme.label}
                />
                <Text style={[styles.stepTxt, s.done && styles.stepDone]}>{s.title}</Text>
                {!s.done && <Ionicons name="chevron-forward" size={16} color={theme.label} />}
              </TouchableOpacity>
            ))}
        </View>
      )}

      {/* Convite (sempre visível depois que o usuário já usa o app) */}
      {hasBooks && (
        <TouchableOpacity style={styles.invite} activeOpacity={0.9} onPress={() => runAction('invite')}>
          <Text style={{ fontSize: 26 }}>🎁</Text>
          <View style={{ flex: 1 }}>
            <Text style={styles.inviteTitle}>Convide amigos, ganhe XP</Text>
            <Text style={styles.inviteTxt}>
              +50 XP por amigo que entrar. Vocês passam a se seguir e ver as leituras um do outro.
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={ON_PRIMARY} />
        </TouchableOpacity>
      )}

      {goalVisible && (
        <GoalModal
          visible={goalVisible}
          theme={theme}
          year={year}
          current={goal?.target}
          onClose={() => setGoalVisible(false)}
          onSave={saveGoal}
        />
      )}
      <CelebrationModal
        visible={!!celebration}
        theme={theme}
        {...(celebration || {})}
        onClose={() => setCelebration(null)}
      />
    </View>
  );
}

function mk(t) {
  return StyleSheet.create({
    wrap: { paddingHorizontal: 16, paddingTop: 4, gap: 10 },
    row: { flexDirection: 'row', gap: 10 },
    card: {
      backgroundColor: t.card,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: t.border,
      padding: 14,
    },
    half: { flex: 1 },
    big: { fontSize: 26, fontWeight: '900', color: t.text },
    label: { fontSize: 13, fontWeight: '700', color: t.text, marginTop: 2 },
    hint: { fontSize: 12, color: t.textSecondary, marginTop: 4 },
    cardTitle: { fontSize: 15, fontWeight: '900', color: t.text, marginBottom: 8 },
    readingRow: { flexDirection: 'row', gap: 12, paddingVertical: 8 },
    cover: { width: 48, height: 72, borderRadius: 6, backgroundColor: t.border },
    bookTitle: { fontSize: 14, fontWeight: '800', color: t.text },
    pagesRow: { flexDirection: 'row', gap: 8, marginTop: 2 },
    pageBtn: {
      backgroundColor: t.primary,
      borderRadius: 999,
      paddingHorizontal: 14,
      paddingVertical: 6,
    },
    pageBtnTxt: { color: ON_PRIMARY, fontWeight: '900', fontSize: 13 },
    stepsHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    stepRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9 },
    stepTxt: { flex: 1, fontSize: 14, color: t.text },
    stepDone: { color: t.textSecondary, textDecorationLine: 'line-through' },
    invite: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: t.primary,
      borderRadius: 16,
      padding: 14,
    },
    inviteTitle: { fontSize: 15, fontWeight: '900', color: ON_PRIMARY },
    inviteTxt: { fontSize: 12, color: ON_PRIMARY, marginTop: 2 },
  });
}

export default memo(HomeEngagementCard);
