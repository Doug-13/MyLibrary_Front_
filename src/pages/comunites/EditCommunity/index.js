import React, { useCallback, useContext, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  StatusBar,
} from 'react-native';
import { Picker } from '@react-native-picker/picker';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import axios from 'axios';
import Icon from 'react-native-vector-icons/MaterialIcons';
import Ionicons from 'react-native-vector-icons/Ionicons';
import ImagePicker from 'react-native-image-crop-picker';
import storage from '@react-native-firebase/storage';

import { ThemeContext } from '../../../../context/ThemeContext.js';
import { AuthContext } from '../../../../context/AuthContext.js';
import { API_BASE_URL } from '../../../config/api.js';
import { useDarkMode } from '../../../hooks/useDarkMode.js';

// ── Wrapper garante cor do texto no Android em dark mode ──────────────────────
const StyledInput = ({ isDarkMode, fieldBg, fieldBorder, style, ...props }) => (
  <TextInput
    {...props}
    style={[
      { borderRadius: 12, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 12, fontSize: 14, backgroundColor: fieldBg, borderColor: fieldBorder },
      style,
      { color: isDarkMode ? '#FFFFFF' : '#2D3436' },
    ]}
    keyboardAppearance={isDarkMode ? 'dark' : 'light'}
    selectionColor={isDarkMode ? '#FFD700' : '#2D3436'}
  />
);

const EditCommunity = () => {
  const navigation = useNavigation();
  const route      = useRoute();
  const { communityId, communityName } = route.params || {};

  const { theme } = useContext(ThemeContext);
  const isDarkMode = useDarkMode();
  const { userToken, userMongoId } = useContext(AuthContext);

  const [loading, setLoading]   = useState(true);
  const [saving, setSaving]     = useState(false);

  const [name, setName]                         = useState('');
  const [description, setDescription]           = useState('');
  const [category, setCategory]                 = useState('');
  const [type, setType]                         = useState('open');
  const [visibility, setVisibility]             = useState('public');
  const [rulesText, setRulesText]               = useState('');
  const [questionsText, setQuestionsText]       = useState('');

  // ── Imagem de capa ──
  const [coverLocal, setCoverLocal]     = useState(null);   // uri local para preview
  const [coverUrl, setCoverUrl]         = useState('');     // url remota atual/nova
  const [uploadingCover, setUploadingCover] = useState(false);

  const ui = useMemo(() => ({
    headerBorder:   isDarkMode ? '#3A3208'                : '#F6E68B',
    heroCard:       isDarkMode ? '#2A2410'                : '#FFF6B0',
    heroStatCard:   isDarkMode ? '#332C12'                : 'rgba(255,255,255,0.78)',
    heroIconBg:     isDarkMode ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.75)',
    featuredCard:   isDarkMode ? '#2A2410'                : '#FFFBE5',
    featuredBorder: isDarkMode ? '#5A4D16'                : '#F7E38F',
    whiteSoft:      isDarkMode ? 'rgba(255,255,255,0.06)' : '#FFFFFF',
    fieldBg:        isDarkMode ? '#1A1A1A'                : '#FFFFFF',
    fieldBorder:    isDarkMode ? '#3A3A3A'                : '#E0E0E0',
    pickerText:     isDarkMode ? '#FFFFFF'                : '#2D3436',
    coverPlaceholderBg: isDarkMode ? '#1A1A1A'            : '#F8F9FA',
  }), [isDarkMode]);

  const onPrimary = theme.newText || '#2D3436';
  const styles    = useMemo(() => createEditStyles(theme, ui), [theme, ui]);

  // ── Busca dados da comunidade ──────────────────────────────────────────────
  const fetchCommunity = async () => {
    const response = await axios.get(`${API_BASE_URL}/communities/${communityId}`, {
      headers: { Authorization: `Bearer ${userToken}` },
    });
    const c = response?.data;
    setName(c?.name || '');
    setDescription(c?.description || '');
    setCategory(c?.category || '');
    setType(c?.type || 'open');
    setVisibility(c?.visibility || 'public');
    setRulesText((c?.rules || []).join('\n'));
    setQuestionsText((c?.joinQuestions || []).join('\n'));
    setCoverUrl(c?.coverImage || '');   // ← carrega URL existente
    setCoverLocal(null);                // sem preview local ainda
  };

  const load = async () => {
    try {
      setLoading(true);
      await fetchCommunity();
    } catch {
      Alert.alert('Erro', 'Não foi possível carregar os dados da comunidade.');
      navigation.navigate('CommunityManage', { communityId, communityName });
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(useCallback(() => { if (communityId) load(); }, [communityId]));

  // ── Picker de imagem ───────────────────────────────────────────────────────
  const handlePickCover = useCallback(() => {
    ImagePicker.openPicker({
      width: 1400,
      height: 700,
      cropping: true,
      compressImageQuality: 0.85,
      mediaType: 'photo',
      includeBase64: false,
    })
      .then(async image => {
        if (!image?.path) return;
        setCoverLocal(image.path);
        await uploadCoverImage(image.path);
      })
      .catch(error => {
        if (error?.code !== 'E_PICKER_CANCELLED') {
          Alert.alert('Erro', 'Não foi possível selecionar a imagem de capa.');
        }
      });
  }, [userMongoId]);

  const uploadCoverImage = useCallback(async localPath => {
    try {
      setUploadingCover(true);
      let uploadUri = localPath;
      if (Platform.OS === 'ios' && uploadUri.startsWith('file://')) {
        uploadUri = uploadUri.replace('file://', '');
      }
      const fileName = `community-cover-${userMongoId}-${Date.now()}.jpg`;
      const ref = storage().ref(`images/communities/${fileName}`);
      await ref.putFile(uploadUri);
      const downloadURL = await ref.getDownloadURL();
      setCoverUrl(downloadURL);
    } catch (error) {
      console.log('Erro ao enviar capa:', error?.message);
      Alert.alert('Erro', 'Não foi possível enviar a imagem de capa.');
    } finally {
      setUploadingCover(false);
    }
  }, [userMongoId]);

  const handleRemoveCover = () => {
    Alert.alert('Remover capa', 'Deseja remover a imagem de capa da comunidade?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Remover', style: 'destructive',
        onPress: () => { setCoverLocal(null); setCoverUrl(''); },
      },
    ]);
  };

  // ── Salvar ─────────────────────────────────────────────────────────────────
  const handleBack = () => navigation.navigate('CommunityManage', { communityId, communityName: name || communityName });

  const handleSave = async () => {
    if (!name.trim())        { Alert.alert('Atenção', 'Informe o nome da comunidade.'); return; }
    if (!description.trim()) { Alert.alert('Atenção', 'Informe a descrição da comunidade.'); return; }
    if (uploadingCover)      { Alert.alert('Atenção', 'Aguarde o upload da imagem de capa terminar.'); return; }
    try {
      setSaving(true);
      await axios.patch(`${API_BASE_URL}/communities/${communityId}`, {
        name:          name.trim(),
        description:   description.trim(),
        category:      category.trim(),
        type,
        visibility,
        coverImage:    coverUrl,
        rules:         rulesText.split('\n').map(i => i.trim()).filter(Boolean),
        joinQuestions: questionsText.split('\n').map(i => i.trim()).filter(Boolean),
      }, { headers: { Authorization: `Bearer ${userToken}` } });
      Alert.alert('Sucesso', 'Comunidade atualizada com sucesso.');
      navigation.navigate('CommunityManage', { communityId, communityName: name || communityName });
    } catch (error) {
      Alert.alert('Erro', error?.response?.data?.message || 'Não foi possível atualizar a comunidade.');
    } finally {
      setSaving(false);
    }
  };

  // ── Header ─────────────────────────────────────────────────────────────────
  const HeaderBar = () => (
    <View style={[styles.header, { backgroundColor: theme.primary, borderBottomColor: ui.headerBorder }]}>
      <View style={styles.heroRow}>
        <TouchableOpacity onPress={handleBack} style={[styles.iconBtn, { backgroundColor: 'transparent' }]} accessibilityLabel="Voltar">
          <Ionicons name="chevron-back" size={22} color={onPrimary} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: onPrimary }]}>Editar comunidade</Text>
        <TouchableOpacity onPress={handleSave} style={[styles.iconBtn, { backgroundColor: 'transparent' }]} disabled={saving}>
          {saving ? <ActivityIndicator size="small" color={onPrimary} /> : <Ionicons name="checkmark" size={22} color={onPrimary} />}
        </TouchableOpacity>
      </View>
    </View>
  );

  if (loading) {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.bg || theme.background }]}>
        <StatusBar barStyle="dark-content" backgroundColor={theme.primary} translucent={false} />
        <HeaderBar />
        <View style={styles.centerState}><ActivityIndicator size="large" color={theme.primary || '#F3D00F'} /></View>
      </SafeAreaView>
    );
  }

  // imagem a exibir no preview: local tem prioridade; se não, usa URL remota
  const previewUri = coverLocal || coverUrl || null;

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.bg || theme.background }]}>
      <StatusBar barStyle="dark-content" backgroundColor={theme.primary} translucent={false} />
      <HeaderBar />

      <ScrollView
        style={[styles.container, { backgroundColor: theme.bg || theme.background }]}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
      >
        {/* HERO CARD */}
        <View style={[styles.heroCard, { backgroundColor: ui.heroCard }]}>
          <View style={styles.heroHeader}>
            <View style={[styles.heroIconWrap, { backgroundColor: ui.heroIconBg }]}>
              <Icon name="edit" size={24} color={theme.text} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.heroTitle, { color: theme.text }]}>Atualize sua comunidade</Text>
              <Text style={[styles.heroSubtitle, { color: theme.textSecondary }]}>
                Edite capa, nome, descrição, categoria, tipo de acesso, visibilidade, regras e perguntas de entrada.
              </Text>
            </View>
          </View>
          <View style={styles.heroStatsRow}>
            {[
              { value: 'Capa',   label: 'Identidade visual' },
              { value: 'Regras', label: 'Organização' },
              { value: 'Entrada', label: 'Controle de acesso' },
            ].map(s => (
              <View key={s.value} style={[styles.heroStatCard, { backgroundColor: ui.heroStatCard }]}>
                <Text style={[styles.heroStatValue, { color: theme.text }]}>{s.value}</Text>
                <Text style={[styles.heroStatLabel, { color: theme.textSecondary }]}>{s.label}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* ── SEÇÃO: IMAGEM DE CAPA ── */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle,    { color: theme.text }]}>Imagem de capa</Text>
          <Text style={[styles.sectionSubtitle, { color: theme.textSecondary }]}>Altere a imagem principal da comunidade</Text>
        </View>

        <View style={[styles.formCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <TouchableOpacity
            style={[styles.coverPicker, { borderColor: ui.fieldBorder }]}
            activeOpacity={0.9}
            onPress={handlePickCover}
          >
            {previewUri ? (
              <Image source={{ uri: previewUri }} style={styles.coverPreview} />
            ) : (
              <View style={[styles.coverPlaceholder, { backgroundColor: ui.coverPlaceholderBg }]}>
                <Icon name="image" size={30} color={theme.textSecondary} />
                <Text style={[styles.coverPlaceholderTitle, { color: theme.text }]}>Adicionar capa</Text>
                <Text style={[styles.coverPlaceholderText,  { color: theme.textSecondary }]}>Toque para escolher uma imagem da galeria</Text>
              </View>
            )}
          </TouchableOpacity>

          {/* Botões de ação da capa */}
          <View style={styles.coverActions}>
            <TouchableOpacity
              style={[styles.coverActionBtn, { backgroundColor: ui.fieldBg, borderColor: ui.fieldBorder }]}
              onPress={handlePickCover}
              activeOpacity={0.8}
            >
              <Icon name="photo-camera" size={16} color={theme.secondary || '#4E8CFF'} />
              <Text style={[styles.coverActionText, { color: theme.secondary || '#4E8CFF' }]}>
                {previewUri ? 'Trocar imagem' : 'Escolher imagem'}
              </Text>
            </TouchableOpacity>

            {!!previewUri && (
              <TouchableOpacity
                style={[styles.coverActionBtn, { backgroundColor: '#FFF6F7', borderColor: '#F1C0C6' }]}
                onPress={handleRemoveCover}
                activeOpacity={0.8}
              >
                <Icon name="delete-outline" size={16} color="#DC3545" />
                <Text style={[styles.coverActionText, { color: '#DC3545' }]}>Remover</Text>
              </TouchableOpacity>
            )}
          </View>

          {uploadingCover && (
            <View style={styles.uploadRow}>
              <ActivityIndicator size="small" color={theme.primary} />
              <Text style={[styles.uploadText, { color: theme.textSecondary }]}>Enviando imagem de capa...</Text>
            </View>
          )}
        </View>

        {/* ── SEÇÃO: INFORMAÇÕES ── */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle,    { color: theme.text }]}>Informações principais</Text>
          <Text style={[styles.sectionSubtitle, { color: theme.textSecondary }]}>Ajuste os dados que definem como a comunidade é exibida</Text>
        </View>

        <View style={[styles.formCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <Text style={[styles.label, { color: theme.text }]}>Nome</Text>
          <StyledInput isDarkMode={isDarkMode} fieldBg={ui.fieldBg} fieldBorder={ui.fieldBorder} value={name} onChangeText={setName} placeholder="Nome da comunidade" placeholderTextColor={theme.textSecondary} style={styles.inputMargin} />

          <Text style={[styles.label, { color: theme.text }]}>Descrição</Text>
          <StyledInput isDarkMode={isDarkMode} fieldBg={ui.fieldBg} fieldBorder={ui.fieldBorder} value={description} onChangeText={setDescription} placeholder="Descrição da comunidade" placeholderTextColor={theme.textSecondary} multiline style={styles.textArea} />

          <Text style={[styles.label, { color: theme.text }]}>Categoria</Text>
          <StyledInput isDarkMode={isDarkMode} fieldBg={ui.fieldBg} fieldBorder={ui.fieldBorder} value={category} onChangeText={setCategory} placeholder="Ex.: Fantasia, Romance, Estudos..." placeholderTextColor={theme.textSecondary} style={styles.inputMargin} />

          <Text style={[styles.label, { color: theme.text }]}>Tipo</Text>
          <View style={[styles.pickerWrap, { backgroundColor: ui.fieldBg, borderColor: ui.fieldBorder }]}>
            <Picker selectedValue={type} onValueChange={setType} style={{ color: ui.pickerText }} dropdownIconColor={ui.pickerText}>
              <Picker.Item label="Aberta"  value="open"    color={ui.pickerText} style={{ backgroundColor: ui.fieldBg }} />
              <Picker.Item label="Fechada" value="closed"  color={ui.pickerText} style={{ backgroundColor: ui.fieldBg }} />
              <Picker.Item label="Privada" value="private" color={ui.pickerText} style={{ backgroundColor: ui.fieldBg }} />
            </Picker>
          </View>

          <Text style={[styles.label, { color: theme.text }]}>Visibilidade</Text>
          <View style={[styles.pickerWrap, { backgroundColor: ui.fieldBg, borderColor: ui.fieldBorder }]}>
            <Picker selectedValue={visibility} onValueChange={setVisibility} style={{ color: ui.pickerText }} dropdownIconColor={ui.pickerText}>
              <Picker.Item label="Pública" value="public" color={ui.pickerText} style={{ backgroundColor: ui.fieldBg }} />
              <Picker.Item label="Oculta"  value="hidden" color={ui.pickerText} style={{ backgroundColor: ui.fieldBg }} />
            </Picker>
          </View>
        </View>

        {/* ── SEÇÃO: REGRAS ── */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle,    { color: theme.text }]}>Regras e entrada</Text>
          <Text style={[styles.sectionSubtitle, { color: theme.textSecondary }]}>Defina comportamento esperado e perguntas para novos participantes</Text>
        </View>

        <View style={[styles.formCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <Text style={[styles.label, { color: theme.text }]}>Regras (uma por linha)</Text>
          <StyledInput isDarkMode={isDarkMode} fieldBg={ui.fieldBg} fieldBorder={ui.fieldBorder} value={rulesText} onChangeText={setRulesText} placeholder="Digite cada regra em uma linha" placeholderTextColor={theme.textSecondary} multiline style={styles.textArea} />

          <Text style={[styles.label, { color: theme.text }]}>Perguntas de entrada (uma por linha)</Text>
          <StyledInput isDarkMode={isDarkMode} fieldBg={ui.fieldBg} fieldBorder={ui.fieldBorder} value={questionsText} onChangeText={setQuestionsText} placeholder="Digite cada pergunta em uma linha" placeholderTextColor={theme.textSecondary} multiline style={styles.textArea} />
        </View>

        {/* DICA */}
        <View style={[styles.featuredCard, { backgroundColor: ui.featuredCard, borderColor: ui.featuredBorder }]}>
          <View style={styles.featuredTopRow}>
            <View style={[styles.featuredIconWrap, { backgroundColor: ui.heroIconBg }]}>
              <Icon name="auto-awesome" size={22} color={theme.text} />
            </View>
            <View style={[styles.featuredBadge, { backgroundColor: ui.whiteSoft }]}>
              <Text style={[styles.featuredBadgeText, { color: theme.textSecondary }]}>Dica</Text>
            </View>
          </View>
          <Text style={[styles.featuredTitle, { color: theme.text }]}>Comunidades bem descritas atraem mais participação</Text>
          <Text style={[styles.featuredDescription, { color: theme.textSecondary }]}>
            Mantenha a descrição objetiva, use regras claras e crie perguntas de entrada que ajudem a filtrar participantes alinhados ao propósito do grupo.
          </Text>
        </View>

        <TouchableOpacity
          style={[styles.saveButton, { backgroundColor: theme.primary || '#F3D00F' }, saving && { opacity: 0.7 }]}
          activeOpacity={0.9}
          onPress={handleSave}
          disabled={saving}
        >
          <Text style={styles.saveButtonText}>{saving ? 'Salvando...' : 'Salvar alterações'}</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
};

const createEditStyles = (theme, ui) => StyleSheet.create({
  safeArea:            { flex: 1 },
  container:           { flex: 1 },
  header:              { paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1 },
  heroRow:             { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerTitle:         { flex: 1, textAlign: 'center', fontSize: 20, fontWeight: '800', marginHorizontal: 12 },
  iconBtn:             { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  contentContainer:    { padding: 16, paddingBottom: 28 },
  centerState:         { flex: 1, alignItems: 'center', justifyContent: 'center' },
  heroCard:            { borderRadius: 20, padding: 18, marginBottom: 18, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 10, elevation: 2 },
  heroHeader:          { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 18 },
  heroIconWrap:        { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  heroTitle:           { fontSize: 22, fontWeight: '800', marginBottom: 4 },
  heroSubtitle:        { fontSize: 14, lineHeight: 20 },
  heroStatsRow:        { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  heroStatCard:        { flex: 1, borderRadius: 14, paddingVertical: 14, paddingHorizontal: 10, alignItems: 'center' },
  heroStatValue:       { fontSize: 18, fontWeight: '800', marginBottom: 4 },
  heroStatLabel:       { fontSize: 12, textAlign: 'center' },
  sectionHeader:       { marginBottom: 12 },
  sectionTitle:        { fontSize: 18, fontWeight: '800', marginBottom: 4 },
  sectionSubtitle:     { fontSize: 13 },
  formCard:            { borderRadius: 18, borderWidth: 1, padding: 16, marginBottom: 18, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.04, shadowRadius: 6, elevation: 2 },
  label:               { marginTop: 8, marginBottom: 8, fontSize: 14, fontWeight: '700' },
  inputMargin:         { marginBottom: 6 },
  textArea:            { minHeight: 120, textAlignVertical: 'top', marginBottom: 6 },
  pickerWrap:          { borderRadius: 12, borderWidth: 1, overflow: 'hidden', marginBottom: 8, minHeight: 56, justifyContent: 'center' },

  // ── Capa ──
  coverPicker:           { borderRadius: 16, overflow: 'hidden', borderWidth: 1, marginBottom: 12 },
  coverPreview:          { width: '100%', height: 180 },
  coverPlaceholder:      { width: '100%', height: 180, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  coverPlaceholderTitle: { marginTop: 10, fontSize: 16, fontWeight: '800' },
  coverPlaceholderText:  { marginTop: 6, fontSize: 13, textAlign: 'center', lineHeight: 20 },
  coverActions:          { flexDirection: 'row', gap: 10 },
  coverActionBtn:        { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderWidth: 1, borderRadius: 12, paddingVertical: 11 },
  coverActionText:       { fontSize: 13, fontWeight: '700' },
  uploadRow:             { marginTop: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  uploadText:            { fontSize: 13, fontWeight: '600' },
  
  featuredCard:          { borderRadius: 20, padding: 16, borderWidth: 1, marginBottom: 18 },
  featuredTopRow:        { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  featuredIconWrap:      { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  featuredBadge:         { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999 },
  featuredBadgeText:     { fontSize: 11, fontWeight: '700' },
  featuredTitle:         { fontSize: 18, fontWeight: '800', marginBottom: 6 },
  featuredDescription:   { fontSize: 13, lineHeight: 20 },
  saveButton:            { marginTop: 4, borderRadius: 14, paddingVertical: 15, alignItems: 'center', justifyContent: 'center' },
  saveButtonText:        { color: '#2D3436', fontWeight: '800', fontSize: 15 },
});

export default EditCommunity;