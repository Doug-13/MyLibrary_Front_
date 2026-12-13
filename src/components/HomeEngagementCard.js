// src/components/HomeEngagementCard.js
//
// Topo da Home: sequência de leitura (🔥), meta do ano, "lendo agora" com
// +páginas em 1 toque, checklist de primeiros passos e chamada para convidar.
// Dados: GET /engagement/:userId/home
import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image, ActivityIndicator, ScrollView, useWindowDimensions } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { API_BASE_URL } from '../config/api';
import GoalModal from './GoalModal';
import CelebrationModal from './CelebrationModal';
import { track } from '../service/analytics';
import { t as tr } from '../i18n';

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

// Títulos dos "primeiros passos" pela chave (o back manda em português).
const STEP_TITLES = {
  genres: () => tr('Escolher seus gêneros favoritos'),
  first_book: () => tr('Colocar o primeiro livro na estante'),
  reading: () => tr('Começar a ler um livro'),
  progress: () => tr('Registrar páginas lidas'),
  goal: (year) => tr('Definir sua meta de {{year}}', { year }),
  follow: () => tr('Seguir um leitor'),
  invite: () => tr('Convidar um amigo (+{{xp}} XP)', { xp: 50 }),
};
const stepTitle = (s, year) => (STEP_TITLES[s?.key] ? STEP_TITLES[s.key](year) : tr(s?.title));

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
  const { width: screenW } = useWindowDimensions();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [goalVisible, setGoalVisible] = useState(false);
  const [busyBook, setBusyBook] = useState('');
  const [celebration, setCelebration] = useState(null);
  const [collapsed, setCollapsed] = useState(true);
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
          title: done === total ? tr('Primeiros passos completos!') : tr('Passo concluído!'),
          message: done === total ? tr('Você já domina o MyLibrary. Continue a sequência!') : tr('{{done}} de {{total}} primeiros passos.', { done, total }),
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
      .then((v) => setCollapsed(v !== '0'))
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
          setCelebration({ emoji: '🎉', title: tr('Livro concluído!'), message: tr('Você terminou "{{title}}". +30 XP', { title: book.title }) });
        } else if (!wasReadToday) {
          const cur = (data?.streak?.current || 0) + 1;
          setCelebration({
            emoji: '🔥',
            title: cur > 1 ? tr('{{count}} dias seguidos!', { count: cur }) : tr('Sequência iniciada!'),
            message: tr('Volte amanhã e leia um pouco para manter a sequência.'),
          });
        }
      } catch (e) {
        setCelebration({ emoji: '⚠️', title: tr('Não deu para salvar'), message: e?.message || tr('Tente de novo.') });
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
      <View style={[styles.card, styles.hPad, { alignItems: 'center', marginTop: 4 }]}>
        <ActivityIndicator color={theme.primary} />
      </View>
    );
  }
  if (!data) return null;

  const { streak, goal, reading = [], gettingStarted, pagesToday, year, completedThisYear } = data;
  const steps = gettingStarted?.steps || [];
  const pending = steps.filter((s) => !s.done);
  const allDone = pending.length === 0;
  const nextStep = pending[0];
  const multiReading = reading.length > 1;
  const readingCardW = multiReading ? Math.min(340, screenW - 56) : screenW - 32;

  return (
    <View style={styles.wrap}>
      {/* Resumo do dia: sequência · meta · páginas hoje (uma faixa só) */}
      <View style={[styles.card, styles.stats, styles.hPad]}>
        <TouchableOpacity style={styles.stat} activeOpacity={0.7} onPress={() => runAction('library')}>
          <Text style={styles.statValue}>🔥 {streak?.current || 0}</Text>
          <Text
            style={[styles.statLabel, streak?.atRisk && !streak?.readToday && { color: theme.error || '#B91C1C', fontWeight: '800' }]}
            numberOfLines={1}
          >
            {streak?.atRisk && !streak?.readToday
              ? tr('Leia hoje para não perder!')
              : streak?.current === 1
                ? tr('dia seguido')
                : tr('dias seguidos')}
          </Text>
        </TouchableOpacity>

        <View style={styles.statDivider} />

        <TouchableOpacity style={styles.stat} activeOpacity={0.7} onPress={() => setGoalVisible(true)}>
          {goal ? (
            <>
              <Text style={styles.statValue}>
                {goal.completed}
                <Text style={styles.statValueSoft}>/{goal.target}</Text>
              </Text>
              <Text style={styles.statLabel} numberOfLines={1}>
                {tr('livros em {{year}}', { year: goal.year })}
              </Text>
            </>
          ) : (
            <>
              <Text style={styles.statValue}>🎯 {completedThisYear || 0}</Text>
              <Text style={[styles.statLabel, styles.statLink]} numberOfLines={1}>
                {tr('Definir meta {{year}}', { year })}
              </Text>
            </>
          )}
        </TouchableOpacity>

        <View style={styles.statDivider} />

        <View style={styles.stat}>
          <Text style={styles.statValue}>
            {pagesToday || 0}
            {streak?.readToday ? <Text style={{ color: theme.success || '#28A745' }}> ✓</Text> : null}
          </Text>
          <Text style={styles.statLabel} numberOfLines={1}>
            {tr('páginas hoje')}
          </Text>
        </View>
      </View>

      {/* Continuar lendo: carrossel, +páginas discretos */}
      {reading.length > 0 && (
        <View>
          <View style={[styles.sectionHead, styles.hPad]}>
            <Text style={styles.sectionTitle}>{tr('Continuar lendo')}</Text>
            {multiReading && <Text style={styles.sectionMeta}>{tr('{{count}} livros', { count: reading.length })}</Text>}
          </View>
          <ScrollView
            horizontal
            nestedScrollEnabled
            scrollEnabled={multiReading}
            showsHorizontalScrollIndicator={false}
            snapToInterval={multiReading ? readingCardW + 12 : undefined}
            decelerationRate="fast"
            contentContainerStyle={styles.readingList}
          >
            {reading.map((b) => {
              const pct = b.page_count > 0 ? Math.min(1, b.currentPage / b.page_count) : 0;
              return (
                <View key={b._id} style={[styles.card, styles.readingCard, { width: readingCardW }]}>
                  <Cover book={b} style={styles.cover} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.bookTitle} numberOfLines={2}>
                      {b.title}
                    </Text>
                    <Text style={styles.hint} numberOfLines={1}>
                      {b.page_count > 0
                        ? `${tr('pág. {{current}} de {{total}}', { current: b.currentPage, total: b.page_count })} · ${Math.round(pct * 100)}%`
                        : tr('pág. {{current}}', { current: b.currentPage })}
                    </Text>
                    {b.page_count > 0 && (
                      <View style={{ marginVertical: 8 }}>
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
                            accessibilityLabel={tr('Adicionar {{count}} páginas', { count: n })}
                            hitSlop={{ top: 6, bottom: 6 }}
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
          </ScrollView>
        </View>
      )}

      {/* Primeiros passos: recolhido mostra só o próximo passo */}
      {!allDone && (
        <View style={[styles.card, styles.hPad]}>
          <TouchableOpacity style={styles.stepsHeader} onPress={toggleCollapsed} accessibilityState={{ expanded: !collapsed }}>
            <Text style={styles.stepsTitle}>
              {tr('Primeiros passos')} · {gettingStarted.done}/{gettingStarted.total}
            </Text>
            <Text style={styles.stepsToggle}>{collapsed ? tr('Ver todos') : tr('Ocultar')}</Text>
          </TouchableOpacity>
          <ProgressBar pct={gettingStarted.done / gettingStarted.total} color={theme.primary} track={theme.border} />

          {collapsed && nextStep ? (
            <TouchableOpacity
              style={styles.stepRow}
              onPress={() => {
                track('getting_started_tap', { step: nextStep.key });
                runAction(nextStep.action);
              }}
            >
              <Ionicons name="ellipse-outline" size={20} color={theme.label} />
              <Text style={styles.stepTxt} numberOfLines={2}>
                {stepTitle(nextStep, year)}
              </Text>
              <View style={styles.doBtn}>
                <Text style={styles.doBtnTxt}>{tr('Fazer')}</Text>
              </View>
            </TouchableOpacity>
          ) : (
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
                <Text style={[styles.stepTxt, s.done && styles.stepDone]}>{stepTitle(s, year)}</Text>
                {!s.done && <Ionicons name="chevron-forward" size={16} color={theme.label} />}
              </TouchableOpacity>
            ))
          )}
        </View>
      )}

      {/* Convite: só depois dos primeiros passos (antes disso ele já é um dos passos) */}
      {hasBooks && allDone && (
        <TouchableOpacity style={[styles.card, styles.invite, styles.hPad]} activeOpacity={0.85} onPress={() => runAction('invite')}>
          <View style={styles.inviteIcon}>
            <Ionicons name="gift-outline" size={20} color={ON_PRIMARY} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.inviteTitle}>{tr('Convide amigos, ganhe XP')}</Text>
            <Text style={styles.hint} numberOfLines={2}>
              {tr('+50 XP por amigo que entrar. Vocês passam a se seguir e ver as leituras um do outro.')}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={theme.label} />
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

// Capa do livro; sem imagem (ou se falhar), mostra as iniciais sobre uma cor
// estável derivada do título, em vez de um retângulo cinza vazio.
const COVER_COLORS = ['#7A2E2E', '#3D4A5C', '#2F6B4F', '#5B4636', '#2B5C8A', '#6B3F8A', '#A0662B', '#1E3A4C'];
function Cover({ book, style }) {
  const [failed, setFailed] = useState(false);
  const uri = book?.image_url ? String(book.image_url).replace('http://', 'https://') : '';
  if (uri && !failed) {
    return <Image source={{ uri }} style={style} onError={() => setFailed(true)} />;
  }
  const title = String(book?.title || '?').trim();
  let h = 0;
  for (let i = 0; i < title.length; i++) h = (h * 31 + title.charCodeAt(i)) >>> 0;
  const words = title.split(/\s+/).filter(Boolean);
  const initials = /^\d+$/.test(words[0] || '')
    ? words[0].slice(0, 4)
    : words.slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  return (
    <View style={[style, { backgroundColor: COVER_COLORS[h % COVER_COLORS.length], alignItems: 'center', justifyContent: 'center' }]}>
      <Text style={{ color: '#fff', fontWeight: '900', fontSize: 15 }} numberOfLines={1}>
        {initials}
      </Text>
    </View>
  );
}

function mk(t) {
  return StyleSheet.create({
    wrap: { paddingTop: 4, gap: 14 },
    hPad: { marginHorizontal: 16 },
    card: {
      backgroundColor: t.card,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: t.border,
      padding: 14,
    },
    stats: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 6 },
    stat: { flex: 1, alignItems: 'center', paddingHorizontal: 4 },
    statDivider: { width: 1, alignSelf: 'stretch', backgroundColor: t.border },
    statValue: { fontSize: 20, fontWeight: '900', color: t.text },
    statValueSoft: { fontSize: 14, fontWeight: '700', color: t.textSecondary },
    statLabel: { fontSize: 12, color: t.textSecondary, marginTop: 2, textAlign: 'center' },
    statLink: { color: t.secondary, fontWeight: '800' },
    sectionHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 10 },
    sectionTitle: { fontSize: 18, fontWeight: '800', color: t.text },
    sectionMeta: { fontSize: 13, color: t.textSecondary },
    readingList: { paddingHorizontal: 16, gap: 12 },
    readingCard: { flexDirection: 'row', gap: 12, padding: 12 },
    hint: { fontSize: 12, color: t.textSecondary, marginTop: 4 },
    cover: { width: 60, height: 90, borderRadius: 6, backgroundColor: t.border },
    bookTitle: { fontSize: 14, fontWeight: '800', color: t.text },
    pagesRow: { flexDirection: 'row', gap: 8 },
    pageBtn: {
      borderWidth: 1,
      borderColor: t.border,
      backgroundColor: t.bg,
      borderRadius: 999,
      paddingHorizontal: 12,
      paddingVertical: 5,
    },
    pageBtnTxt: { color: t.text, fontWeight: '800', fontSize: 12 },
    stepsHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
    stepsTitle: { fontSize: 14, fontWeight: '800', color: t.text },
    stepsToggle: { fontSize: 13, fontWeight: '700', color: t.secondary },
    stepRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 12 },
    stepTxt: { flex: 1, fontSize: 14, color: t.text },
    stepDone: { color: t.textSecondary, textDecorationLine: 'line-through' },
    doBtn: { backgroundColor: t.primary, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 6 },
    doBtnTxt: { color: ON_PRIMARY, fontWeight: '800', fontSize: 13 },
    invite: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    inviteIcon: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: t.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    inviteTitle: { fontSize: 14, fontWeight: '800', color: t.text },
  });
}

export default memo(HomeEngagementCard);
