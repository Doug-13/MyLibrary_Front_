import React, { useContext, useMemo, useState, useCallback } from 'react';
import {
  Alert,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  StatusBar,
  Image,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { Picker } from '@react-native-picker/picker';
import { useNavigation } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import Ionicons from 'react-native-vector-icons/Ionicons';
import axios from 'axios';
import ImagePicker from 'react-native-image-crop-picker';
import storage from '@react-native-firebase/storage';
import { Appearance } from 'react-native';
 import auth from '@react-native-firebase/auth';

import { ThemeContext } from '../../../../context/ThemeContext.js';
import { AuthContext } from '../../../../context/AuthContext.js';
import { API_BASE_URL } from '../../../config/api.js';
import { t } from '../../../i18n';

// ─── Wrapper que garante cor do texto no Android ──────────────────────────────
const StyledInput = ({ isDarkMode, fieldBg, fieldBorder, style, ...props }) => (
  <TextInput
    {...props}
    style={[
      {
        borderRadius: 12,
        borderWidth: 1,
        paddingHorizontal: 14,
        paddingVertical: 12,
        fontSize: 14,
        backgroundColor: fieldBg,
        borderColor: fieldBorder,
      },
      style,
      { color: isDarkMode ? '#FFFFFF' : '#2D3436' }, // sempre último — prioridade no Android
    ]}
    keyboardAppearance={isDarkMode ? 'dark' : 'light'}
    selectionColor={isDarkMode ? '#FFD700' : '#2D3436'}
  />
);
// ─────────────────────────────────────────────────────────────────────────────

const CreateCommunity = () => {
  const navigation = useNavigation();

  // ✅ FIX: ThemeContext NÃO exporta isDarkMode — exporta apenas `mode` e `theme`
  // Derivamos isDarkMode a partir do `mode` e do esquema do sistema
  const { theme, mode } = useContext(ThemeContext);
  // const { userToken, userMongoId } = useContext(AuthContext);

  // Resolve modo efetivo igual ao ThemeContext faz internamente
  const systemScheme = Appearance.getColorScheme?.() ?? 'light';
  const effectiveMode = mode === 'system' ? systemScheme : mode;
  const isDarkMode = effectiveMode === 'dark';

  const [saving, setSaving] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [type, setType] = useState('open');
  const [visibility, setVisibility] = useState('public');
  const [rulesText, setRulesText] = useState('');
  const [questionsText, setQuestionsText] = useState('');

  const [coverLocal, setCoverLocal] = useState(null);
  const [coverUrl, setCoverUrl] = useState('');

  // ── Cores calculadas diretamente ──
  const onPrimary = '#2D3436';
  const headerBorder = isDarkMode ? '#3A3208' : '#F6E68B';
  const heroBg = isDarkMode ? '#1C1600' : '#FFF6B0';
  const heroText = isDarkMode ? '#FFFFFF' : '#2D3436';
  const heroTextSub = isDarkMode ? '#CCCCCC' : '#636E72';
  const heroIconBg = isDarkMode ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.75)';
  const fieldBg = isDarkMode ? '#1A1A1A' : '#FFFFFF';
  const fieldBorder = isDarkMode ? '#3A3A3A' : '#E0E0E0';
  const pickerText = isDarkMode ? '#FFFFFF' : '#2D3436';
  const coverPlaceholderBg = isDarkMode ? '#1A1A1A' : '#F8F9FA';


  const { userToken, userMongoId } = useContext(AuthContext);
  console.log('[CreateCommunity] userMongoId no render:', userMongoId);


  const styles = useMemo(() => createStyles(theme), [theme]);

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
          Alert.alert(t('Erro'), t('Não foi possível selecionar a imagem de capa.'));
        }
      });
  }, []);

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
      Alert.alert(t('Erro'), t('Não foi possível enviar a imagem de capa.'));
    } finally {
      setUploadingCover(false);
    }
  }, [userMongoId]);

 

  const handleCreate = async () => {
    if (!name.trim()) { Alert.alert(t('Atenção'), t('Informe o nome da comunidade.')); return; }
    if (!description.trim()) { Alert.alert(t('Atenção'), t('Informe a descrição da comunidade.')); return; }
    if (uploadingCover) { Alert.alert(t('Atenção'), t('Aguarde o upload da imagem de capa terminar.')); return; }

    const resolvedOwnerId = userMongoId || null;
    if (!resolvedOwnerId) {
      Alert.alert(t('Erro'), t('Não foi possível identificar o usuário.'));
      return;
    }

    try {
      setSaving(true);

      // ✅ Busca o token Firebase fresco antes de cada requisição
      const freshToken = await auth().currentUser?.getIdToken(true);
      console.log('[CreateCommunity] freshToken:', freshToken ? freshToken.slice(0, 20) + '...' : 'AUSENTE');

      const payload = {
        name: name.trim(),
        description: description.trim(),
        category: category.trim(),
        type,
        visibility,
        coverImage: coverUrl || '',
        ownerId: resolvedOwnerId,
        rules: rulesText.split('\n').map(i => i.trim()).filter(Boolean),
        joinQuestions: questionsText.split('\n').map(i => i.trim()).filter(Boolean),
      };

      const response = await axios.post(`${API_BASE_URL}/communities`, payload, {
        headers: { Authorization: `Bearer ${freshToken}` },
      });

      Alert.alert(t('Sucesso'), t('Comunidade criada com sucesso.'));
      navigation.navigate('CommunityDetail', { communityId: response?.data?._id });
    } catch (error) {
      console.log('Erro ao criar comunidade:', error?.response?.data || error?.message);
      Alert.alert(t('Erro'), error?.response?.data?.message || t('Não foi possível criar a comunidade.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.bg || theme.background }]}>
      <StatusBar barStyle="dark-content" backgroundColor={theme.primary} translucent={false} />

      {/* HEADER */}
      <View style={[styles.header, { backgroundColor: theme.primary, borderBottomColor: headerBorder }]}>
        <View style={styles.heroRow}>
          <TouchableOpacity
            onPress={() => navigation.navigate('CommunitiesHome')}
            style={styles.iconBtn}
            accessibilityLabel={t('Voltar')}
          >
            <Ionicons name="chevron-back" size={22} color={onPrimary} />
          </TouchableOpacity>

          <Text style={[styles.headerTitle, { color: onPrimary }]}>{t('Criar comunidade')}</Text>

          <TouchableOpacity
            onPress={handleCreate}
            style={styles.iconBtn}
            accessibilityLabel={t('Salvar')}
            disabled={saving}
          >
            {saving
              ? <ActivityIndicator size="small" color={onPrimary} />
              : <Ionicons name="checkmark" size={22} color={onPrimary} />}
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        style={[styles.container, { backgroundColor: theme.bg || theme.background }]}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
      >
        {/* HERO CARD */}
        <View style={[styles.heroCard, { backgroundColor: heroBg }]}>
          <View style={styles.heroHeader}>
            <View style={[styles.heroIconWrap, { backgroundColor: heroIconBg }]}>
              <Icon name="groups" size={24} color={heroText} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.heroTitle, { color: heroText }]}>{t('Novo espaço literário')}</Text>
              <Text style={[styles.heroSubtitle, { color: heroTextSub }]}>
                {t('Crie uma comunidade e adicione uma capa para destacar sua identidade visual.')}
              </Text>
            </View>
          </View>
        </View>

        {/* CAPA */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('Imagem de capa')}</Text>
          <Text style={[styles.sectionSubtitle, { color: theme.textSecondary }]}>{t('Escolha a imagem principal da comunidade')}</Text>
        </View>

        <View style={[styles.formCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <TouchableOpacity
            style={[styles.coverPicker, { borderColor: fieldBorder }]}
            activeOpacity={0.9}
            onPress={handlePickCover}
          >
            {coverLocal ? (
              <Image source={{ uri: coverLocal }} style={styles.coverPreview} />
            ) : (
              <View style={[styles.coverPlaceholder, { backgroundColor: coverPlaceholderBg }]}>
                <Icon name="image" size={30} color={theme.textSecondary} />
                <Text style={[styles.coverPlaceholderTitle, { color: theme.text }]}>{t('Adicionar capa')}</Text>
                <Text style={[styles.coverPlaceholderText, { color: theme.textSecondary }]}>
                  {t('Toque para escolher uma imagem da galeria')}
                </Text>
              </View>
            )}
          </TouchableOpacity>

          {uploadingCover && (
            <View style={styles.uploadRow}>
              <ActivityIndicator size="small" color={theme.primary} />
              <Text style={[styles.uploadText, { color: theme.textSecondary }]}>{t('Enviando imagem de capa...')}</Text>
            </View>
          )}
        </View>

        {/* INFORMAÇÕES PRINCIPAIS */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('Informações principais')}</Text>
          <Text style={[styles.sectionSubtitle, { color: theme.textSecondary }]}>{t('Defina os dados básicos da comunidade')}</Text>
        </View>

        <View style={[styles.formCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <Text style={[styles.label, { color: theme.text }]}>{t('Nome')}</Text>
          <StyledInput
            isDarkMode={isDarkMode}
            fieldBg={fieldBg}
            fieldBorder={fieldBorder}
            value={name}
            onChangeText={setName}
            placeholder={t('Ex.: Leitores de Fantasia')}
            placeholderTextColor={theme.textSecondary}
          />

          <Text style={[styles.label, { color: theme.text }]}>{t('Descrição')}</Text>
          <StyledInput
            isDarkMode={isDarkMode}
            fieldBg={fieldBg}
            fieldBorder={fieldBorder}
            style={styles.textArea}
            value={description}
            onChangeText={setDescription}
            placeholder={t('Descreva o objetivo da comunidade')}
            placeholderTextColor={theme.textSecondary}
            multiline
          />

          <Text style={[styles.label, { color: theme.text }]}>{t('Categoria')}</Text>
          <StyledInput
            isDarkMode={isDarkMode}
            fieldBg={fieldBg}
            fieldBorder={fieldBorder}
            value={category}
            onChangeText={setCategory}
            placeholder={t('Ex.: Romance, Estudos, HQs')}
            placeholderTextColor={theme.textSecondary}
          />
        </View>

        {/* CONFIGURAÇÕES */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('Configurações')}</Text>
          <Text style={[styles.sectionSubtitle, { color: theme.textSecondary }]}>{t('Defina o acesso e a visibilidade')}</Text>
        </View>

        <View style={[styles.formCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <Text style={[styles.label, { color: theme.text }]}>{t('Tipo da comunidade')}</Text>
          <View style={[styles.pickerWrap, { backgroundColor: fieldBg, borderColor: fieldBorder }]}>
            <Picker
              selectedValue={type}
              onValueChange={setType}
              style={{ color: pickerText }}
              dropdownIconColor={pickerText}
            >
              <Picker.Item label={t('Aberta')} value="open" color={pickerText} style={{ backgroundColor: fieldBg }} />
              <Picker.Item label={t('Fechada')} value="closed" color={pickerText} style={{ backgroundColor: fieldBg }} />
              <Picker.Item label={t('Privada')} value="private" color={pickerText} style={{ backgroundColor: fieldBg }} />
            </Picker>
          </View>

          <Text style={[styles.label, { color: theme.text }]}>{t('Visibilidade')}</Text>
          <View style={[styles.pickerWrap, { backgroundColor: fieldBg, borderColor: fieldBorder }]}>
            <Picker
              selectedValue={visibility}
              onValueChange={setVisibility}
              style={{ color: pickerText }}
              dropdownIconColor={pickerText}
            >
              <Picker.Item label={t('Pública')} value="public" color={pickerText} style={{ backgroundColor: fieldBg }} />
              <Picker.Item label={t('Oculta')} value="hidden" color={pickerText} style={{ backgroundColor: fieldBg }} />
            </Picker>
          </View>
        </View>

        {/* REGRAS E PERGUNTAS */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('Regras e perguntas')}</Text>
          <Text style={[styles.sectionSubtitle, { color: theme.textSecondary }]}>{t('Organize a entrada e participação dos membros')}</Text>
        </View>

        <View style={[styles.formCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <Text style={[styles.label, { color: theme.text }]}>{t('Regras da comunidade')}</Text>
          <StyledInput
            isDarkMode={isDarkMode}
            fieldBg={fieldBg}
            fieldBorder={fieldBorder}
            style={styles.textArea}
            value={rulesText}
            onChangeText={setRulesText}
            placeholder={t('Uma regra por linha')}
            placeholderTextColor={theme.textSecondary}
            multiline
          />

          <Text style={[styles.label, { color: theme.text }]}>{t('Perguntas para entrada')}</Text>
          <StyledInput
            isDarkMode={isDarkMode}
            fieldBg={fieldBg}
            fieldBorder={fieldBorder}
            style={styles.textArea}
            value={questionsText}
            onChangeText={setQuestionsText}
            placeholder={t('Uma pergunta por linha')}
            placeholderTextColor={theme.textSecondary}
            multiline
          />
        </View>

        {/* BOTÃO CRIAR */}
        <TouchableOpacity
          style={[
            styles.createButton,
            { backgroundColor: theme.primary || '#F3D00F' },
            saving && { opacity: 0.7 },
          ]}
          activeOpacity={0.9}
          onPress={handleCreate}
          disabled={saving}
        >
          <Text style={styles.createButtonText}>
            {saving ? t('Criando comunidade...') : t('Criar comunidade')}
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
};

const createStyles = theme =>
  StyleSheet.create({
    safeArea: { flex: 1 },
    header: { paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1 },
    heroRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    headerTitle: { flex: 1, textAlign: 'center', fontSize: 20, fontWeight: '800', marginHorizontal: 12 },
    iconBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
    container: { flex: 1 },
    contentContainer: { padding: 16, paddingBottom: 28 },
    heroCard: {
      borderRadius: 20, padding: 18, marginBottom: 18,
      shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.05, shadowRadius: 10, elevation: 2,
    },
    heroHeader: { flexDirection: 'row', alignItems: 'flex-start' },
    heroIconWrap: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
    heroTitle: { fontSize: 22, fontWeight: '800', marginBottom: 4 },
    heroSubtitle: { fontSize: 14, lineHeight: 20 },
    sectionHeader: { marginBottom: 12 },
    sectionTitle: { fontSize: 18, fontWeight: '800', marginBottom: 4 },
    sectionSubtitle: { fontSize: 13 },
    formCard: {
      borderRadius: 18, borderWidth: 1, padding: 16, marginBottom: 18,
      shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.04, shadowRadius: 6, elevation: 2,
    },
    label: { marginBottom: 8, marginTop: 8, fontSize: 14, fontWeight: '700' },
    textArea: { minHeight: 110, textAlignVertical: 'top' },
    pickerWrap: { borderRadius: 12, borderWidth: 1, overflow: 'hidden', marginBottom: 6 },
    coverPicker: { borderRadius: 16, overflow: 'hidden', borderWidth: 1 },
    coverPreview: { width: '100%', height: 180 },
    coverPlaceholder: { width: '100%', height: 180, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
    coverPlaceholderTitle: { marginTop: 10, fontSize: 16, fontWeight: '800' },
    coverPlaceholderText: { marginTop: 6, fontSize: 13, textAlign: 'center', lineHeight: 20 },
    uploadRow: { marginTop: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
    uploadText: { fontSize: 13, fontWeight: '600' },
    createButton: { marginTop: 4, borderRadius: 14, paddingVertical: 15, alignItems: 'center', justifyContent: 'center' },
    createButtonText: { color: '#2D3436', fontWeight: '800', fontSize: 15 },
  });

export default CreateCommunity;