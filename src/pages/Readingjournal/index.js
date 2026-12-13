// ReadingJournal.js
// Diário de Leitura — comentários, rabiscos, destaques e memórias
// com suporte a visibilidade pública / privada por entrada.
//
// USO NO BooksView:
//   import ReadingJournal from './ReadingJournal';
//   <ReadingJournal bookId={bookId} theme={theme} isDark={isDark} API_BASE_URL={API_BASE_URL} />
//
// ENDPOINTS esperados:
//   GET    /reading-journal/:bookId                     → lista de entradas
//   POST   /reading-journal/:bookId                     → criar  { type, visibility, page, content }
//   PATCH  /reading-journal/:bookId/:id/visibility      → { visibility: 'public'|'private' }
//   DELETE /reading-journal/:bookId/:id                 → deletar
//
// MOCK_MODE = true → dados locais (sem backend)

import React, {
  useState,
  useEffect,
  useCallback,
  useRef,
  useMemo,
} from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Easing,
  Alert,
  ScrollView,
  Modal,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import IconCommunity from 'react-native-vector-icons/MaterialCommunityIcons';
import { t as tr, getLocale } from '../../i18n';

import { LightTheme as PAL_LIGHT, DarkTheme as PAL_DARK } from '../Theme';
const pal = (d) => (d ? PAL_DARK : PAL_LIGHT);
// ─────────────────────────────────────────────────────────────────────────────

const ENTRY_TYPES = [
  { key: 'comment',   label: 'Comentário', icon: 'chat-bubble-outline', color: '#3F7CAC', bg: '#EBF4FB' },
  { key: 'highlight', label: 'Destaque',   icon: 'format-quote',        color: '#C98B2E', bg: '#FEF6E8' },
  { key: 'scribble',  label: 'Rabisco',    icon: 'edit',                color: '#7B5EA7', bg: '#F3EDFC' },
  { key: 'memory',    label: 'Memória',    icon: 'favorite-border',     color: '#8C1C3A', bg: '#FBF0F3' },
];

const ENTRY_TYPES_DARK = [
  { key: 'comment',   label: 'Comentário', icon: 'chat-bubble-outline', color: '#61A8D4', bg: '#1A2B36' },
  { key: 'highlight', label: 'Destaque',   icon: 'format-quote',        color: '#D4A55E', bg: '#2B2210' },
  { key: 'scribble',  label: 'Rabisco',    icon: 'edit',                color: '#A98BD4', bg: '#221830' },
  { key: 'memory',    label: 'Memória',    icon: 'favorite-border',     color: '#C4566E', bg: '#2B0C18' },
];

const getTypeConfig = (key, isDark) => {
  const list = isDark ? ENTRY_TYPES_DARK : ENTRY_TYPES;
  return list.find((t) => t.key === key) || list[0];
};

const formatRelative = (isoString) => {
  try {
    const diff  = Date.now() - new Date(isoString).getTime();
    const mins  = Math.floor(diff / 60000);
    if (mins < 1)   return tr('agora mesmo');
    if (mins < 60)  return tr('há {{count}} min', { count: mins });
    const hours = Math.floor(mins / 60);
    if (hours < 24) return tr('há {{count}}h', { count: hours });
    const days  = Math.floor(hours / 24);
    if (days === 1) return tr('ontem');
    if (days < 7)   return tr('há {{count}} dias', { count: days });
    return new Intl.DateTimeFormat(getLocale(), { day: '2-digit', month: 'short' }).format(new Date(isoString));
  } catch { return ''; }
};

// ─── Animação de entrada ──────────────────────────────────────────────────────
function AnimatedEntry({ children, index }) {
  const opacity    = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(16)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity,    { toValue: 1, duration: 320, delay: index * 55, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.timing(translateY, { toValue: 0, duration: 320, delay: index * 55, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    ]).start();
  }, []);

  return (
    <Animated.View style={{ opacity, transform: [{ translateY }] }}>
      {children}
    </Animated.View>
  );
}

// ─── Badge de visibilidade clicável ──────────────────────────────────────────
function VisibilityBadge({ visibility, isDark, onToggle }) {
  const isPublic = visibility === 'public';
  const color  = isPublic ? '#2F9E74' : '#6B7280';
  const bg     = isPublic ? (isDark ? '#0D2B20' : '#EDFAF4') : (isDark ? '#1C1C1C' : '#F3F4F6');
  const border = isPublic ? (isDark ? '#1E5E40' : '#A7F3D0') : (isDark ? '#374151' : '#D1D5DB');

  return (
    <TouchableOpacity
      onPress={onToggle}
      activeOpacity={0.72}
      hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
      style={[visBadgeStyles.badge, { backgroundColor: bg, borderColor: border }]}
    >
      <Icon name={isPublic ? 'public' : 'lock-outline'} size={11} color={color} />
      <Text style={[visBadgeStyles.text, { color }]}>
        {isPublic ? tr('Público') : tr('Privado')}
      </Text>
      <Icon name="unfold-more" size={10} color={color} style={{ opacity: 0.65 }} />
    </TouchableOpacity>
  );
}

const visBadgeStyles = StyleSheet.create({
  badge: {
    flexDirection: 'row', alignItems: 'center', gap: 3,
    paddingHorizontal: 7, paddingVertical: 3,
    borderRadius: 999, borderWidth: 1,
  },
  text: { fontSize: 11, fontWeight: '800' },
});

// ─── Card de entrada ──────────────────────────────────────────────────────────
function EntryCard({ entry, isDark, theme, onDelete, onToggleVisibility }) {
  const cfg       = getTypeConfig(entry.type, isDark);
  const [expanded, setExpanded] = useState(false);
  const isLong    = entry.content.length > 160;
  const isPrivate = (entry.visibility || 'private') === 'private';
  const accentColor = isPrivate ? (isDark ? '#4B5563' : '#CBD5E1') : cfg.color;
  const textColor   = isPrivate ? (pal(isDark).textSecondary) : theme.text;

  return (
    <View style={[
      cardStyles.wrap,
      { backgroundColor: theme.card, borderColor: isPrivate ? (isDark ? '#374151' : '#E2E8F0') : theme.border },
    ]}>
      {/* Faixa lateral */}
      <View style={[cardStyles.accent, { backgroundColor: accentColor }]} />

      <View style={cardStyles.body}>
        {/* Cabeçalho */}
        <View style={cardStyles.headerRow}>
          <View style={cardStyles.headerLeft}>
            <View style={[cardStyles.typePill, { backgroundColor: cfg.bg, borderColor: cfg.color + '40' }]}>
              <Icon name={cfg.icon} size={12} color={cfg.color} />
              <Text style={[cardStyles.typeLabel, { color: cfg.color }]}>{tr(cfg.label)}</Text>
            </View>
            <VisibilityBadge
              visibility={entry.visibility || 'private'}
              isDark={isDark}
              onToggle={() => onToggleVisibility(entry._id, entry.visibility)}
            />
          </View>

          <View style={cardStyles.headerRight}>
            {entry.page != null && (
              <View style={[cardStyles.pagePill, {
                backgroundColor: isDark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.05)',
              }]}>
                <Icon name="bookmark" size={10} color={theme.textSecondary} />
                <Text style={[cardStyles.pageText, { color: theme.textSecondary }]}>{tr('p. {{page}}', { page: entry.page })}</Text>
              </View>
            )}
            <TouchableOpacity onPress={() => onDelete(entry._id)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Icon name="close" size={15} color={theme.textSecondary} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Aviso privado */}
        {isPrivate && (
          <View style={[cardStyles.privateNote, {
            backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.03)',
            borderColor: isDark ? '#374151' : '#E2E8F0',
          }]}>
            <Icon name="lock-outline" size={11} color={theme.textSecondary} />
            <Text style={[cardStyles.privateNoteText, { color: theme.textSecondary }]}>
              {tr('Somente você vê esta entrada — toque no badge para tornar pública')}
            </Text>
          </View>
        )}

        {/* Conteúdo */}
        <Text
          style={[
            cardStyles.content,
            { color: textColor },
            entry.type === 'highlight' && { fontStyle: 'italic', color: cfg.color },
          ]}
          numberOfLines={expanded ? undefined : 4}
        >
          {entry.type === 'highlight' ? `\u275d  ${entry.content}  \u275e` : entry.content}
        </Text>

        {isLong && (
          <TouchableOpacity onPress={() => setExpanded(!expanded)} hitSlop={{ top: 4, bottom: 4 }}>
            <Text style={[cardStyles.expandLink, { color: cfg.color }]}>
              {expanded ? tr('Ver menos ↑') : tr('Ver mais ↓')}
            </Text>
          </TouchableOpacity>
        )}

        {/* Rodapé */}
        <Text style={[cardStyles.ts, { color: theme.textSecondary }]}>
          {formatRelative(entry.createdAt)}
        </Text>
      </View>
    </View>
  );
}

const cardStyles = StyleSheet.create({
  wrap: {
    flexDirection: 'row', borderRadius: 14, borderWidth: 1,
    marginBottom: 12, overflow: 'hidden',
    elevation: 2, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
  },
  accent: { width: 4 },
  body:   { flex: 1, padding: 12 },
  headerRow: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', marginBottom: 8,
  },
  headerLeft:  { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1, flexWrap: 'wrap' },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  typePill: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 7, paddingVertical: 3,
    borderRadius: 999, borderWidth: 1,
  },
  typeLabel: { fontSize: 11, fontWeight: '800' },
  pagePill: {
    flexDirection: 'row', alignItems: 'center', gap: 3,
    paddingHorizontal: 6, paddingVertical: 2, borderRadius: 999,
  },
  pageText: { fontSize: 11, fontWeight: '700' },
  privateNote: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 5,
    paddingHorizontal: 8, paddingVertical: 6,
    borderRadius: 8, borderWidth: 1, marginBottom: 8,
  },
  privateNoteText: { fontSize: 11, fontWeight: '600', flex: 1, lineHeight: 15 },
  content: { fontSize: 14, lineHeight: 22, fontWeight: '500' },
  expandLink: { fontSize: 12, fontWeight: '800', marginTop: 4 },
  ts: { fontSize: 11, fontWeight: '600', marginTop: 8 },
});

// ─── Toggle de visibilidade no formulário ─────────────────────────────────────
function VisibilityToggle({ value, onChange, isDark, theme }) {
  const isPublic = value === 'public';

  return (
    <View style={vtStyles.wrap}>
      <Text style={[vtStyles.label, { color: theme.textSecondary }]}>{tr('Visibilidade')}</Text>
      <View style={vtStyles.row}>
        <TouchableOpacity
          onPress={() => onChange('public')}
          activeOpacity={0.8}
          style={[
            vtStyles.btn,
            isPublic
              ? { backgroundColor: '#2F9E74', borderColor: '#2F9E74' }
              : { backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : '#F3F4F6', borderColor: isDark ? '#374151' : '#D1D5DB' },
          ]}
        >
          <Icon name="public" size={14} color={isPublic ? '#fff' : theme.textSecondary} />
          <Text style={[vtStyles.btnText, { color: isPublic ? '#fff' : theme.textSecondary }]}>{tr('Público')}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => onChange('private')}
          activeOpacity={0.8}
          style={[
            vtStyles.btn,
            !isPublic
              ? { backgroundColor: isDark ? '#374151' : '#4B5563', borderColor: isDark ? '#4B5563' : '#6B7280' }
              : { backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : '#F3F4F6', borderColor: isDark ? '#374151' : '#D1D5DB' },
          ]}
        >
          <Icon name="lock-outline" size={14} color={!isPublic ? '#fff' : theme.textSecondary} />
          <Text style={[vtStyles.btnText, { color: !isPublic ? '#fff' : theme.textSecondary }]}>{tr('Privado')}</Text>
        </TouchableOpacity>

        <Text style={[vtStyles.hint, { color: theme.textSecondary }]}>
          {isPublic ? tr('· visível para amigos') : tr('· só você vê')}
        </Text>
      </View>
    </View>
  );
}

const vtStyles = StyleSheet.create({
  wrap: { marginBottom: 10 },
  label: { fontSize: 11, fontWeight: '800', marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.5 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  btn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 12, paddingVertical: 7,
    borderRadius: 999, borderWidth: 1,
  },
  btnText: { fontSize: 13, fontWeight: '800' },
  hint: { fontSize: 11, fontWeight: '600' },
});

// ─── Formulário de nova entrada ───────────────────────────────────────────────
function NewEntryForm({ isDark, theme, onAdd, onClose }) {
  const [type,       setType]       = useState('comment');
  const [visibility, setVisibility] = useState('public');
  const [content,    setContent]    = useState('');
  const [page,       setPage]       = useState('');
  const [saving,     setSaving]     = useState(false);
  const inputRef = useRef(null);

  const types = isDark ? ENTRY_TYPES_DARK : ENTRY_TYPES;
  const cfg   = getTypeConfig(type, isDark);

  const placeholders = {
    comment:   tr('O que você achou dessa parte? Escreva livremente...'),
    highlight: tr('Cole ou escreva o trecho que quer guardar...'),
    scribble:  tr('Uma teoria, curiosidade ou observação rápida...'),
    memory:    tr('O que essa leitura te fez lembrar ou sentir?'),
  };

  const handleSave = async () => {
    if (!content.trim()) { Alert.alert(tr('Atenção'), tr('Escreva algo antes de salvar.')); return; }
    setSaving(true);
    await onAdd({ type, visibility, content: content.trim(), page: page ? parseInt(page, 10) : null });
    setSaving(false);
    setContent('');
    setPage('');
    onClose();
  };

  return (
    <View style={[formStyles.wrap, { backgroundColor: theme.card, borderColor: theme.border }]}>
      <View style={formStyles.topRow}>
        <Text style={[formStyles.title, { color: theme.text }]}>{tr('Nova entrada')}</Text>
        <TouchableOpacity onPress={onClose} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Icon name="close" size={20} color={theme.textSecondary} />
        </TouchableOpacity>
      </View>

      {/* Tipo */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
        <View style={{ flexDirection: 'row', gap: 8, paddingVertical: 2 }}>
          {types.map((t) => (
            <TouchableOpacity
              key={t.key}
              onPress={() => setType(t.key)}
              style={[formStyles.typeBtn, {
                backgroundColor: type === t.key ? t.color : t.bg,
                borderColor: t.color + '60',
              }]}
              activeOpacity={0.8}
            >
              <Icon name={t.icon} size={14} color={type === t.key ? '#fff' : t.color} />
              <Text style={[formStyles.typeBtnText, { color: type === t.key ? '#fff' : t.color }]}>
                {tr(t.label)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>

      {/* Textarea */}
      <View style={[formStyles.textareaWrap, {
        borderColor: cfg.color + '60',
        backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : cfg.bg,
      }]}>
        <TextInput
          ref={inputRef}
          style={[formStyles.textarea, { color: theme.text }]}
          placeholder={placeholders[type]}
          placeholderTextColor={theme.label || theme.textSecondary}
          multiline
          textAlignVertical="top"
          value={content}
          onChangeText={setContent}
          autoFocus
        />
      </View>

      {/* Visibilidade */}
      <VisibilityToggle value={visibility} onChange={setVisibility} isDark={isDark} theme={theme} />

      {/* Rodapé: página + salvar */}
      <View style={formStyles.footerRow}>
        <View style={[formStyles.pageInput, {
          borderColor: theme.border,
          backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : '#F8F9FB',
        }]}>
          <Icon name="bookmark-border" size={15} color={theme.textSecondary} />
          <TextInput
            style={[formStyles.pageField, { color: theme.text }]}
            placeholder={tr('Pág.')}
            placeholderTextColor={theme.textSecondary}
            keyboardType="number-pad"
            value={page}
            onChangeText={(t) => setPage(t.replace(/\D/g, ''))}
            maxLength={5}
          />
        </View>

        <TouchableOpacity
          style={[formStyles.saveBtn, { backgroundColor: cfg.color, opacity: saving ? 0.7 : 1 }]}
          onPress={handleSave}
          disabled={saving}
          activeOpacity={0.85}
        >
          <Icon name={saving ? 'hourglass-empty' : 'check'} size={16} color="#fff" />
          <Text style={formStyles.saveBtnText}>{saving ? tr('Salvando…') : tr('Salvar')}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const formStyles = StyleSheet.create({
  wrap: {
    borderRadius: 16, borderWidth: 1, padding: 14, marginBottom: 16,
    elevation: 3, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  title: { fontSize: 15, fontWeight: '900' },
  typeBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingHorizontal: 10, paddingVertical: 6,
    borderRadius: 999, borderWidth: 1,
  },
  typeBtnText: { fontSize: 12, fontWeight: '800' },
  textareaWrap: {
    borderWidth: 1.5, borderRadius: 12, padding: 10, marginBottom: 12, minHeight: 100,
  },
  textarea: { fontSize: 14, lineHeight: 22, minHeight: 80 },
  footerRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  pageInput: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    borderWidth: 1, borderRadius: 10,
    paddingHorizontal: 10, paddingVertical: 8, width: 90,
  },
  pageField: { fontSize: 13, fontWeight: '700', flex: 1 },
  saveBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 6, paddingVertical: 10, borderRadius: 12,
  },
  saveBtnText: { color: '#fff', fontWeight: '800', fontSize: 14 },
});

// ─── Filtros: tipo + visibilidade ─────────────────────────────────────────────
function Filters({ activeType, activeVis, onTypeChange, onVisChange, isDark, theme }) {
  const types = isDark ? ENTRY_TYPES_DARK : ENTRY_TYPES;

  const visOptions = [
    { key: null,      label: tr('Todos'),   icon: 'list' },
    { key: 'public',  label: tr('Público'), icon: 'public' },
    { key: 'private', label: tr('Privado'), icon: 'lock-outline' },
  ];

  const visColor = { null: pal(isDark).text, public: '#2F9E74', private: '#6B7280' };
  const visBg    = {
    null:    isDark ? 'rgba(255,255,255,0.15)' : '#1A1A1A',
    public:  isDark ? '#0D2B20' : '#EDFAF4',
    private: isDark ? '#1C1C1C' : '#F3F4F6',
  };
  const visBorder = {
    null:    isDark ? 'rgba(255,255,255,0.2)' : '#1A1A1A',
    public:  '#2F9E74',
    private: '#9CA3AF',
  };

  return (
    <View style={{ marginBottom: 12 }}>
      {/* Filtro por tipo */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
        <View style={{ flexDirection: 'row', gap: 6, paddingVertical: 2 }}>
          <TouchableOpacity
            onPress={() => onTypeChange(null)}
            style={[filterStyles.pill, {
              backgroundColor: activeType == null
                ? '#1A1A1A'
                : (isDark ? 'rgba(255,255,255,0.05)' : '#F1F5F9'),
              borderColor: activeType == null
                ? '#1A1A1A'
                : (isDark ? 'rgba(255,255,255,0.12)' : '#D1D5DB'),
            }]}
            activeOpacity={0.8}
          >
            <Text style={[filterStyles.pillText, { color: activeType == null ? '#FFFFFF' : theme.textSecondary }]}>
              {tr('Todos')}
            </Text>
          </TouchableOpacity>
          {types.map((t) => (
            <TouchableOpacity
              key={t.key}
              onPress={() => onTypeChange(t.key)}
              style={[filterStyles.pill, {
                backgroundColor: activeType === t.key ? t.color : t.bg,
                borderColor: t.color + '50',
              }]}
              activeOpacity={0.8}
            >
              <Icon name={t.icon} size={12} color={activeType === t.key ? '#fff' : t.color} />
              <Text style={[filterStyles.pillText, { color: activeType === t.key ? '#fff' : t.color }]}>
                {tr(t.label)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>

      {/* Filtro por visibilidade */}
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {visOptions.map((v) => {
          const keyStr   = String(v.key);
          const isActive = activeVis === v.key;
          const isTodos  = v.key === null;

          // Cor do texto/ícone: "Todos" ativo → sempre branco; demais → cor temática
          const activeTextColor = isTodos ? '#FFFFFF' : (visColor[keyStr] || visColor['null']);
          const textColor       = isActive ? activeTextColor : theme.textSecondary;

          // Fundo: "Todos" ativo → sempre #1A1A1A; demais → cor temática
          const activeBg = isTodos ? '#1A1A1A' : (visBg[keyStr] || visBg['null']);
          const bg       = isActive ? activeBg : (isDark ? 'rgba(255,255,255,0.04)' : '#F9FAFB');

          // Borda: "Todos" ativo → mesma cor do fundo
          const activeBorder = isTodos ? '#1A1A1A' : (visBorder[keyStr] || visBorder['null']);
          const border       = isActive ? activeBorder : (isDark ? '#374151' : '#E5E7EB');

          return (
            <TouchableOpacity
              key={keyStr}
              onPress={() => onVisChange(v.key)}
              style={[filterStyles.pill, { backgroundColor: bg, borderColor: border }]}
              activeOpacity={0.8}
            >
              <Icon name={v.icon} size={12} color={textColor} />
              <Text style={[filterStyles.pillText, { color: textColor }]}>
                {tr(v.label)}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const filterStyles = StyleSheet.create({
  pill: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingHorizontal: 10, paddingVertical: 6,
    borderRadius: 999, borderWidth: 1,
  },
  pillText: { fontSize: 12, fontWeight: '800' },
});

// ─── Componente principal ─────────────────────────────────────────────────────
export default function ReadingJournal({ bookId, userId, theme, isDark, API_BASE_URL, onCountChange }) {
  const [entries,     setEntries]     = useState([]);
  const [loading,     setLoading]     = useState(true);
  const [showForm,    setShowForm]    = useState(false);
  const [filterType,  setFilterType]  = useState(null);
  const [filterVis,   setFilterVis]   = useState(null);
  const [deleteModal, setDeleteModal] = useState(null);

  const fetchEntries = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE_URL}/reading-journal/${bookId}`, {
        headers: { 'x-user-id': userId || '' },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setEntries(Array.isArray(data) ? data : data?.entries || []);
    } catch (e) {
      console.error('[ReadingJournal] fetch error:', e);
      Alert.alert(tr('Erro'), tr('Não foi possível carregar o diário.'));
    } finally {
      setLoading(false);
    }
  }, [bookId, userId]);

  useEffect(() => { fetchEntries(); }, [fetchEntries]);

  // Notifica o pai (BooksView) sobre a contagem total de entradas
  useEffect(() => {
    if (typeof onCountChange === 'function') onCountChange(entries.length);
  }, [entries.length, onCountChange]);

  // ── Adicionar ─────────────────────────────────────────────────────────────
  const handleAdd = useCallback(async (payload) => {
    try {
      console.log('[ReadingJournal] POST payload:', JSON.stringify(payload));
      console.log('[ReadingJournal] URL:', `${API_BASE_URL}/reading-journal/${bookId}`);

      const res = await fetch(`${API_BASE_URL}/reading-journal/${bookId}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': userId || '',
        },
        body: JSON.stringify(payload),
      });

      const raw = await res.text();
      console.log('[ReadingJournal] POST response status:', res.status);
      console.log('[ReadingJournal] POST response body:', raw);

      if (!res.ok) {
        let parsed = null;
        try { parsed = JSON.parse(raw); } catch {}
        const msg = parsed?.message || parsed?.error || raw || `HTTP ${res.status}`;
        throw new Error(Array.isArray(msg) ? msg.join(', ') : String(msg));
      }

      const data = raw ? JSON.parse(raw) : null;
      if (data) setEntries((prev) => [data, ...prev]);
    } catch (e) {
      console.error('[ReadingJournal] POST error:', e?.message || e);
      Alert.alert(tr('Erro ao salvar'), String(e?.message || tr('Não foi possível salvar a entrada.')));
    }
  }, [bookId, API_BASE_URL]);

  // ── Alternar visibilidade (otimista) ──────────────────────────────────────
  const handleToggleVisibility = useCallback(async (id, current) => {
    const next = (current || 'private') === 'public' ? 'private' : 'public';
    setEntries((prev) => prev.map((e) => e._id === id ? { ...e, visibility: next } : e));
    try {
      const res = await fetch(`${API_BASE_URL}/reading-journal/${bookId}/${id}/visibility`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': userId || '',
        },
        body: JSON.stringify({ visibility: next }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
    } catch {
      // Reverte se falhar
      setEntries((prev) => prev.map((e) => e._id === id ? { ...e, visibility: current } : e));
      Alert.alert(tr('Erro'), tr('Não foi possível alterar a visibilidade.'));
    }
  }, [bookId]);

  // ── Deletar ────────────────────────────────────────────────────────────────
  const handleDelete = useCallback(async (id) => {
    setDeleteModal(null);
    setEntries((prev) => prev.filter((e) => e._id !== id));
    try {
      const res = await fetch(`${API_BASE_URL}/reading-journal/${bookId}/${id}`, {
        method: 'DELETE',
        headers: { 'x-user-id': userId || '' },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
    } catch {
      Alert.alert(tr('Erro'), tr('Não foi possível remover.'));
      fetchEntries(); // restaura lista em caso de falha
    }
  }, [bookId, fetchEntries]);

  // ── Filtro combinado ───────────────────────────────────────────────────────
  const filtered = useMemo(() =>
    entries.filter((e) => {
      const typeOk = !filterType || e.type === filterType;
      const visOk  = !filterVis  || (e.visibility || 'private') === filterVis;
      return typeOk && visOk;
    }),
  [entries, filterType, filterVis]);

  // ── Contagens ──────────────────────────────────────────────────────────────
  const counts = useMemo(() => {
    const c = {};
    entries.forEach((e) => { c[e.type] = (c[e.type] || 0) + 1; });
    return c;
  }, [entries]);

  const publicCount  = entries.filter((e) => (e.visibility || 'private') === 'public').length;
  const privateCount = entries.length - publicCount;

  const types       = isDark ? ENTRY_TYPES_DARK : ENTRY_TYPES;
  const showFilters = entries.length > 1;

  return (
    <View style={[jStyles.section, { backgroundColor: theme.card, borderColor: theme.border }]}>

      {/* ── Cabeçalho ── */}
      <View style={jStyles.sectionHeader}>
        <View style={jStyles.sectionLeft}>
          <View style={[jStyles.sectionIcon, { backgroundColor: isDark ? '#1E1A0E' : '#FEF6E8' }]}>
            <IconCommunity name="notebook-edit-outline" size={18} color="#C98B2E" />
          </View>
          <View>
            <Text style={[jStyles.sectionTitle, { color: theme.text }]}>{tr('Diário da Leitura')}</Text>
            <Text style={[jStyles.sectionSub, { color: theme.textSecondary }]}>
              {entries.length === 0
                ? tr('Nenhuma entrada ainda')
                : (entries.length === 1 ? tr('1 entrada') : tr('{{count}} entradas', { count: entries.length }))}
            </Text>
          </View>
        </View>

        <TouchableOpacity
          style={[jStyles.addBtn, { backgroundColor: '#C98B2E' }]}
          onPress={() => setShowForm((v) => !v)}
          activeOpacity={0.85}
        >
          <Icon name={showForm ? 'close' : 'add'} size={18} color="#fff" />
          <Text style={jStyles.addBtnText}>{showForm ? tr('Fechar') : tr('Anotar')}</Text>
        </TouchableOpacity>
      </View>

      {/* ── Resumo: tipo + público/privado ── */}
      {entries.length > 0 && (
        <View style={jStyles.statsRow}>
          {types.map((t) => {
            const n = counts[t.key] || 0;
            if (!n) return null;
            return (
              <View key={t.key} style={[jStyles.statChip, { backgroundColor: t.bg, borderColor: t.color + '40' }]}>
                <Icon name={t.icon} size={12} color={t.color} />
                <Text style={[jStyles.statChipText, { color: t.color }]}>{n}</Text>
              </View>
            );
          })}

          <View style={[jStyles.statDivider, { backgroundColor: isDark ? '#374151' : '#E5E7EB' }]} />

          {publicCount > 0 && (
            <View style={[jStyles.statChip, {
              backgroundColor: isDark ? '#0D2B20' : '#EDFAF4',
              borderColor: '#2F9E7440',
            }]}>
              <Icon name="public" size={12} color="#2F9E74" />
              <Text style={[jStyles.statChipText, { color: '#2F9E74' }]}>{publicCount}</Text>
            </View>
          )}
          {privateCount > 0 && (
            <View style={[jStyles.statChip, {
              backgroundColor: isDark ? '#1C1C1C' : '#F3F4F6',
              borderColor: '#9CA3AF40',
            }]}>
              <Icon name="lock-outline" size={12} color="#6B7280" />
              <Text style={[jStyles.statChipText, { color: '#6B7280' }]}>{privateCount}</Text>
            </View>
          )}
        </View>
      )}

      {/* ── Formulário ── */}
      {showForm && (
        <NewEntryForm
          isDark={isDark}
          theme={theme}
          onAdd={handleAdd}
          onClose={() => setShowForm(false)}
        />
      )}

      {/* ── Filtros ── */}
      {showFilters && (
        <Filters
          activeType={filterType}
          activeVis={filterVis}
          onTypeChange={setFilterType}
          onVisChange={setFilterVis}
          isDark={isDark}
          theme={theme}
        />
      )}

      {/* ── Lista ── */}
      {loading ? (
        <View style={jStyles.emptyWrap}>
          <Text style={[jStyles.emptyText, { color: theme.textSecondary }]}>{tr('Carregando entradas…')}</Text>
        </View>
      ) : filtered.length === 0 ? (
        <View style={jStyles.emptyWrap}>
          <IconCommunity
            name="notebook-edit-outline" size={40}
            color={theme.textSecondary}
            style={{ opacity: 0.25, marginBottom: 8 }}
          />
          <Text style={[jStyles.emptyText, { color: theme.textSecondary }]}>
            {entries.length === 0
              ? tr('Seu diário está em branco.\nToque em "Anotar" para começar!')
              : tr('Nenhuma entrada corresponde ao filtro.')}
          </Text>
        </View>
      ) : (
        filtered.map((entry, idx) => (
          <AnimatedEntry key={entry._id} index={idx}>
            <EntryCard
              entry={entry}
              isDark={isDark}
              theme={theme}
              onDelete={(id) => setDeleteModal(id)}
              onToggleVisibility={handleToggleVisibility}
            />
          </AnimatedEntry>
        ))
      )}

      {/* ── Modal: confirmar exclusão ── */}
      <Modal
        transparent
        animationType="fade"
        visible={!!deleteModal}
        onRequestClose={() => setDeleteModal(null)}
      >
        <View style={jStyles.modalOverlay}>
          <View style={[jStyles.modalCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <IconCommunity name="delete-outline" size={32} color="#E53E3E" style={{ alignSelf: 'center', marginBottom: 8 }} />
            <Text style={[jStyles.modalTitle, { color: theme.text }]}>{tr('Remover entrada?')}</Text>
            <Text style={[jStyles.modalSub, { color: theme.textSecondary }]}>
              {tr('Essa anotação será apagada permanentemente do seu diário.')}
            </Text>
            <View style={jStyles.modalRow}>
              <TouchableOpacity
                style={[jStyles.modalBtn, { backgroundColor: '#E53E3E' }]}
                onPress={() => handleDelete(deleteModal)}
              >
                <Text style={jStyles.modalBtnText}>{tr('Remover')}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[jStyles.modalBtn, {
                  backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : '#F1F5F9',
                  borderWidth: 1, borderColor: theme.border,
                }]}
                onPress={() => setDeleteModal(null)}
              >
                <Text style={[jStyles.modalBtnText, { color: theme.text }]}>{tr('Cancelar')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const jStyles = StyleSheet.create({
  section: {
    borderRadius: 16, borderWidth: 1, padding: 14, marginBottom: 12,
    elevation: 2, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  sectionHeader: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', marginBottom: 10,
  },
  sectionLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  sectionIcon: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  sectionTitle: { fontSize: 15, fontWeight: '900', letterSpacing: 0.2 },
  sectionSub:   { fontSize: 12, fontWeight: '600', marginTop: 1 },
  addBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999,
  },
  addBtnText: { color: '#fff', fontWeight: '800', fontSize: 13 },
  statsRow: {
    flexDirection: 'row', gap: 6, flexWrap: 'wrap',
    alignItems: 'center', marginBottom: 12,
  },
  statChip: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 8, paddingVertical: 3,
    borderRadius: 999, borderWidth: 1,
  },
  statChipText: { fontSize: 11, fontWeight: '900' },
  statDivider:  { width: 1, height: 16, borderRadius: 1, marginHorizontal: 2 },
  emptyWrap: { alignItems: 'center', paddingVertical: 24, paddingHorizontal: 16 },
  emptyText: { textAlign: 'center', lineHeight: 20, fontSize: 13, fontWeight: '600' },
  modalOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.48)',
    alignItems: 'center', justifyContent: 'center', padding: 24,
  },
  modalCard: { width: '100%', borderRadius: 18, borderWidth: 1, padding: 20 },
  modalTitle: { fontSize: 16, fontWeight: '900', textAlign: 'center', marginBottom: 6 },
  modalSub:   { fontSize: 13, textAlign: 'center', lineHeight: 19, marginBottom: 18 },
  modalRow:   { flexDirection: 'row', gap: 10 },
  modalBtn:   { flex: 1, paddingVertical: 11, borderRadius: 12, alignItems: 'center' },
  modalBtnText: { fontWeight: '800', color: '#fff', fontSize: 14 },
});