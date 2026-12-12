import React, { useState, useContext, useMemo, useCallback, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  ActivityIndicator,
  Alert,
  ScrollView,
  Pressable,
  Platform,
  StatusBar,
  Image,
  Keyboard,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import axios from 'axios';

import { ThemeContext } from '../../../context/ThemeContext.js';
import { AuthContext } from '../../../context/AuthContext.js';
import { API_BASE_URL } from '../../config/api.js';
import { t as tr } from '../../i18n';
import { useDarkMode } from '../../hooks/useDarkMode.js'; // ✅

// ─── Constantes ───────────────────────────────────────────────────────────────
const MAX_CHARS = 1200;

const POST_TYPES = [
  {
    value: 'review',
    label: 'Resenha',
    icon: 'rate-review',
    color: '#8B5CF6',
    placeholder: 'O que você achou do livro até agora? Compartilhe sua opinião...',
    hint: 'Conte sua experiência de leitura',
  },
  {
    value: 'commentary',
    label: 'Comentário',
    icon: 'chat-bubble-outline',
    color: '#3B82F6',
    placeholder: 'Compartilhe um pensamento, trecho favorito ou reflexão...',
    hint: 'Inicie uma conversa com o grupo',
  },
  {
    value: 'progress',
    label: 'Progresso',
    icon: 'trending-up',
    color: '#22C55E',
    placeholder: 'Descreva como foi sua leitura de hoje...',
    hint: 'Conta para o ranking do desafio',
  },
];

const getInitials = (name) => {
  if (!name) return '?';
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const sanitizeNumeric = (value) => String(value || '').replace(/[^\d]/g, '');

// ─── Componente ───────────────────────────────────────────────────────────────
const NewChallengePost = () => {
  const navigation = useNavigation();
  const route      = useRoute();
  const insets     = useSafeAreaInsets();

  const { challengeId }                                       = route.params || {};
  const { userMongoId, nome_completo, foto_perfil, username } = useContext(AuthContext);
  const { theme }                                             = useContext(ThemeContext); // ✅ sem mode
  const isDark                                                = useDarkMode();           // ✅ hook

  const styles = useMemo(() => createStyles(theme, isDark), [theme, isDark]);

  const [content, setContent]             = useState('');
  const [postType, setPostType]           = useState('review');
  const [progressValue, setProgressValue] = useState('');
  const [isLoading, setIsLoading]         = useState(false);
  const [isFocused, setIsFocused]         = useState(false);

  const inputRef = useRef(null);

  const selectedType = POST_TYPES.find(t => t.value === postType) || POST_TYPES[0];
  const isProgress   = postType === 'progress';
  const charCount    = content.length;
  const charLeft     = MAX_CHARS - charCount;
  const isNearLimit  = charLeft <= 100;

  const userName  = nome_completo || username || tr('Você');
  const userPhoto = foto_perfil   || null;

  const resetForm = useCallback(() => {
    setContent('');
    setPostType('review');
    setProgressValue('');
  }, []);

  const handleBack = useCallback(() => { navigation.navigate('ChallengesHome'); }, [navigation]);

  const handleSubmit = async () => {
    Keyboard.dismiss();

    if (!content.trim()) { Alert.alert(tr('Atenção'), tr('Digite algum conteúdo para publicar.')); return; }
    if (!challengeId)    { Alert.alert(tr('Erro'), tr('Desafio não identificado.')); return; }

    let parsedProgress = null;
    if (isProgress) {
      if (!progressValue.trim()) { Alert.alert(tr('Atenção'), tr('Informe o valor do progresso.')); return; }
      parsedProgress = Number(progressValue);
      if (!Number.isFinite(parsedProgress) || parsedProgress <= 0) {
        Alert.alert(tr('Atenção'), tr('Informe um valor de progresso válido maior que zero.'));
        return;
      }
    }

    try {
      setIsLoading(true);
      const payload = {
        userId:  userMongoId,
        content: content.trim(),
        type:    postType,
        ...(isProgress && parsedProgress ? { progressValue: parsedProgress } : {}),
      };

      await axios.post(`${API_BASE_URL}/challenges/${challengeId}/posts`, payload);

      resetForm();
      Alert.alert(tr('Publicado!'), tr('Sua publicação foi criada com sucesso.'), [
        { text: 'OK', onPress: () => navigation.navigate('ChallengesHome') },
      ]);
    } catch (error) {
      console.error('[NewChallengePost] ERRO:', error?.response?.data || error?.message);
      Alert.alert(tr('Erro'), tr('Não foi possível criar a publicação.'));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor={theme.primary}
        translucent={false}
      />

      {/* Top bar */}
      <View style={styles.topBar}>
        <Pressable onPress={handleBack} hitSlop={10} style={styles.topBarBtn}>
          <Icon name="arrow-back" size={22} color={theme.newText} />
        </Pressable>
        <Text style={styles.topBarTitle}>{tr('Nova publicação')}</Text>
        <View style={{ width: 38 }} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: Math.max(24, insets.bottom + 24) }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Seletor de tipo */}
        <View style={styles.typeRow}>
          {POST_TYPES.map((type) => {
            const isActive = postType === type.value;
            return (
              <Pressable
                key={type.value}
                style={[
                  styles.typeChip,
                  isActive && { backgroundColor: type.color + '22', borderColor: type.color + '60' },
                ]}
                onPress={() => {
                  setPostType(type.value);
                  if (type.value !== 'progress') setProgressValue('');
                }}
              >
                <Icon name={type.icon} size={15} color={isActive ? type.color : theme.textSecondary} />
                <Text style={[styles.typeChipText, isActive && { color: type.color, fontWeight: '800' }]}>
                  {tr(type.label)}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Hint */}
        <View style={[styles.typeHintRow, { backgroundColor: selectedType.color + '12' }]}>
          <Icon name={selectedType.icon} size={14} color={selectedType.color} />
          <Text style={[styles.typeHintText, { color: selectedType.color }]}>{tr(selectedType.hint)}</Text>
        </View>

        {/* Campo de progresso */}
        {isProgress && (
          <View style={styles.progressCard}>
            <View style={styles.progressCardHeader}>
              <Icon name="emoji-events" size={18} color="#22C55E" />
              <Text style={styles.progressCardTitle}>{tr('Páginas lidas')}</Text>
            </View>
            <View style={styles.progressInputWrap}>
              <TextInput
                style={styles.progressInput}
                placeholder="0"
                placeholderTextColor={theme.label}
                value={progressValue}
                onChangeText={(v) => setProgressValue(sanitizeNumeric(v))}
                keyboardType={Platform.OS === 'ios' ? 'number-pad' : 'numeric'}
                inputMode="numeric"
                maxLength={6}
              />
              <Text style={styles.progressUnit}>{tr('páginas')}</Text>
            </View>
            <Text style={styles.progressHelper}>
              {tr('Este valor será somado ao seu progresso total no desafio e refletirá no ranking.')}
            </Text>
          </View>
        )}

        {/* Área de composição */}
        <View style={styles.composeArea}>
          <View style={styles.avatarCol}>
            {userPhoto ? (
              <Image source={{ uri: userPhoto }} style={styles.avatar} />
            ) : (
              <View style={[styles.avatar, styles.avatarFallback, { backgroundColor: selectedType.color + '33' }]}>
                <Text style={[styles.avatarInitials, { color: selectedType.color }]}>{getInitials(userName)}</Text>
              </View>
            )}
            <View style={[styles.avatarLine, { backgroundColor: selectedType.color + '30' }]} />
          </View>

          <View style={styles.bubbleCol}>
            <View style={styles.bubbleAuthorRow}>
              <Text style={styles.bubbleAuthorName}>{userName}</Text>
              <View style={[styles.bubbleTypePill, { backgroundColor: selectedType.color + '20', borderColor: selectedType.color + '40' }]}>
                <Icon name={selectedType.icon} size={11} color={selectedType.color} />
                <Text style={[styles.bubbleTypePillText, { color: selectedType.color }]}>{tr(selectedType.label)}</Text>
              </View>
            </View>

            <Text style={styles.bubblePrompt}>{tr('Compartilhe o que você está achando 💬')}</Text>

            <Pressable
              style={[
                styles.bubble,
                { borderColor: isFocused ? selectedType.color + '80' : (isDark ? '#333' : '#E5E7EB') },
              ]}
              onPress={() => inputRef.current?.focus()}
              activeOpacity={1}
            >
              <View style={[styles.bubbleTip, { borderRightColor: isDark ? '#1E1E1E' : '#FFFFFF' }]} />
              <TextInput
                ref={inputRef}
                style={styles.bubbleInput}
                placeholder={tr(selectedType.placeholder)}
                placeholderTextColor={theme.label}
                value={content}
                onChangeText={setContent}
                multiline
                maxLength={MAX_CHARS}
                textAlignVertical="top"
                onFocus={() => setIsFocused(true)}
                onBlur={() => setIsFocused(false)}
              />
              <Text style={[styles.charCounter, isNearLimit && { color: charLeft <= 20 ? '#EF4444' : '#F59E0B' }]}>
                {charCount}/{MAX_CHARS}
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Botões */}
        <View style={styles.submitRow}>
          <Pressable style={styles.cancelBtn} onPress={handleBack} disabled={isLoading}>
            <Text style={styles.cancelBtnText}>{tr('Cancelar')}</Text>
          </Pressable>
          <Pressable
            style={[
              styles.submitBtn,
              { backgroundColor: selectedType.color },
              (!content.trim() || isLoading) && styles.submitBtnDisabled,
            ]}
            onPress={handleSubmit}
            disabled={!content.trim() || isLoading}
          >
            {isLoading ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <>
                <Icon name="send" size={16} color="#FFFFFF" />
                <Text style={styles.submitBtnText}>{tr('Publicar')}</Text>
              </>
            )}
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

export default NewChallengePost;

// ─── Estilos ───────────────────────────────────────────────────────────────────
function createStyles(theme, isDark) {
  const card   = theme.card   || (isDark ? '#1E1E1E' : '#FFFFFF');
  const bg     = theme.bg     || (isDark ? '#121212' : '#F5F5F5');
  const border = theme.border || (isDark ? '#2A2A2A' : '#E5E7EB');

  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: bg },

    topBar:      { height: 56, backgroundColor: theme.primary, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: isDark ? '#3A3208' : '#F6E68B' },
    topBarBtn:   { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
    topBarTitle: { flex: 1, textAlign: 'center', fontSize: 17, fontWeight: '800', color: theme.newText },

    scroll:        { flex: 1 },
    scrollContent: { paddingHorizontal: 16, paddingTop: 20 },

    typeRow:  { flexDirection: 'row', gap: 8, marginBottom: 10 },
    typeChip: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingVertical: 9, borderRadius: 12, borderWidth: 1.5, borderColor: border, backgroundColor: card },
    typeChipText: { fontSize: 12, fontWeight: '600', color: theme.textSecondary },

    typeHintRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, marginBottom: 16 },
    typeHintText:{ fontSize: 12, fontWeight: '600' },

    progressCard:       { backgroundColor: card, borderRadius: 14, padding: 16, borderWidth: StyleSheet.hairlineWidth, borderColor: '#22C55E40', marginBottom: 16 },
    progressCardHeader: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 12 },
    progressCardTitle:  { fontSize: 14, fontWeight: '800', color: theme.text },
    progressInputWrap:  { flexDirection: 'row', alignItems: 'center', backgroundColor: isDark ? bg : '#F9FAFB', borderRadius: 12, borderWidth: 1.5, borderColor: '#22C55E50', paddingHorizontal: 14, paddingVertical: 2, marginBottom: 8 },
    progressInput:      { flex: 1, fontSize: 32, fontWeight: '800', color: '#22C55E', paddingVertical: 10, minHeight: 56 },
    progressUnit:       { fontSize: 14, fontWeight: '600', color: theme.textSecondary },
    progressHelper:     { fontSize: 12, color: theme.textSecondary, lineHeight: 18 },

    composeArea:          { flexDirection: 'row', gap: 12, marginBottom: 24 },
    avatarCol:            { alignItems: 'center' },
    avatar:               { width: 44, height: 44, borderRadius: 22, marginBottom: 8 },
    avatarFallback:       { alignItems: 'center', justifyContent: 'center' },
    avatarInitials:       { fontSize: 15, fontWeight: '800' },
    avatarLine:           { flex: 1, width: 2, borderRadius: 1, minHeight: 40 },

    bubbleCol:        { flex: 1 },
    bubbleAuthorRow:  { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
    bubbleAuthorName: { fontSize: 14, fontWeight: '800', color: theme.text },
    bubbleTypePill:   { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, borderWidth: 1 },
    bubbleTypePillText:{ fontSize: 10, fontWeight: '700' },
    bubblePrompt:     { fontSize: 13, color: theme.textSecondary, marginBottom: 10, lineHeight: 19 },
    bubble:           { backgroundColor: card, borderRadius: 16, borderTopLeftRadius: 4, borderWidth: 1.5, padding: 14, position: 'relative' },
    bubbleTip:        { position: 'absolute', top: 12, left: -8, width: 0, height: 0, borderTopWidth: 6, borderBottomWidth: 6, borderRightWidth: 8, borderTopColor: 'transparent', borderBottomColor: 'transparent' },
    bubbleInput:      { fontSize: 15, color: theme.text, lineHeight: 23, minHeight: 120, textAlignVertical: 'top' },
    charCounter:      { fontSize: 11, color: theme.label, textAlign: 'right', marginTop: 8 },

    submitRow:        { flexDirection: 'row', gap: 10 },
    cancelBtn:        { height: 50, borderRadius: 14, paddingHorizontal: 20, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: border, backgroundColor: card },
    cancelBtnText:    { fontSize: 14, fontWeight: '700', color: theme.textSecondary },
    submitBtn:        { flex: 1, height: 50, borderRadius: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
    submitBtnDisabled:{ opacity: 0.45 },
    submitBtnText:    { fontSize: 15, fontWeight: '800', color: '#FFFFFF' },
  });
}