import React, { useState, useContext, useEffect, useRef, useCallback, memo, useMemo } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  Alert,
  TouchableOpacity,
  Text,
  InteractionManager,
  Platform,
  useWindowDimensions,
  KeyboardAvoidingView,
  StatusBar,
} from 'react-native';
import { TextInput, Button } from 'react-native-paper';
import DateTimePicker from '@react-native-community/datetimepicker';
import FastImage from 'react-native-fast-image';
import { useForm, Controller } from 'react-hook-form';
import { AuthContext } from '../../../context/AuthContext.js';
import axios from 'axios';
import { useNavigation } from '@react-navigation/native';
import LottieView from 'lottie-react-native';
import { API_BASE_URL } from '../../config/api.js';
import ImagePicker from 'react-native-image-crop-picker';
import { deleteFile, uploadImageIfLocal } from '../../service/storage/fileStorage';
import Ionicons from 'react-native-vector-icons/Ionicons';

// ✅ safe area de verdade
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

// ✅ tema
import { ThemeContext } from '../../../context/ThemeContext.js';
import { t as tr, getLocale } from '../../i18n';

import { ScreenHeader } from '../../components/ui';
import AvatarPickerModal from '../../components/AvatarPickerModal';
// ---------- Helpers (DATA pt-BR + parse seguro) ----------
const normalizeDateOnlyUTCNoon = (value) => {
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return new Date(Date.UTC(2000, 0, 1, 12, 0, 0));
  return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), 12, 0, 0));
};

const formatDatePTBR = (value) => {
  if (!value) return '';
  const safe = normalizeDateOnlyUTCNoon(value);
  return safe.toLocaleDateString(getLocale(), {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
};

// "YYYY-MM-DD" OU ISO -> Date seguro (UTC noon)
const parseBirthDate = (value) => {
  if (!value) return normalizeDateOnlyUTCNoon(new Date());

  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, day] = value.split('-').map((n) => parseInt(n, 10));
    return new Date(Date.UTC(y, m - 1, day, 12, 0, 0));
  }

  return normalizeDateOnlyUTCNoon(value);
};

// ISO seguro para salvar (mantém o dia correto em qualquer fuso)
const birthDateToISO = (d) => {
  if (!(d instanceof Date) || Number.isNaN(d.getTime())) return null;
  return normalizeDateOnlyUTCNoon(d).toISOString();
};

// ---------- Subcomponentes ----------
const Chip = memo(({ label, selected, onPress, icon, iconColor, selectedIconColor, styles }) => (
  <TouchableOpacity
    onPress={onPress}
    style={[styles.chip, selected && styles.chipActive]}
    activeOpacity={0.9}
  >
    {icon ? (
      <Ionicons
        name={icon}
        size={14}
        color={selected ? selectedIconColor : iconColor}
        style={{ marginRight: 6 }}
      />
    ) : null}
    <Text style={[styles.chipTxt, selected && styles.chipTxtActive]} numberOfLines={1}>
      {label}
    </Text>
  </TouchableOpacity>
));

const Section = ({ title, children, right, styles }) => (
  <View style={styles.section}>
    {(title || right) ? (
      <View style={styles.sectionHeader}>
        {!!title && <Text style={styles.sectionTitle}>{title}</Text>}
        {right}
      </View>
    ) : null}
    {children}
  </View>
);

export default function ProfileEditScreen() {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();

  const { userMongoId, user, updateUser, setTimeStamp } = useContext(AuthContext);
  const { theme } = useContext(ThemeContext);

  // ✅ responsividade
  const { width, height } = useWindowDimensions();
  const isSmall = width < 360;
  const isTablet = width >= 768;

  const onPrimary = '#111827';

  const styles = useMemo(
    () => mkStyles(theme, onPrimary, { width, height, isSmall, isTablet }, insets),
    [theme, width, height, isSmall, isTablet, insets]
  );

  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm({
    defaultValues: { name: '', phone: '' },
    mode: 'onChange',
  });

  // UI/estado
  const [foto_perfil, setfoto_perfil] = useState(null);
  const [avatarPickerOpen, setAvatarPickerOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const [dateOfBirth, setDateOfBirth] = useState(() => normalizeDateOnlyUTCNoon(new Date()));
  const [showDatePicker, setShowDatePicker] = useState(false);

  const [aboutMe, setAboutMe] = useState('');
  const [preferredGenres, setPreferredGenres] = useState([]);
  const [isWriter, setIsWriter] = useState(false);
  const [isReader, setIsReader] = useState(true);
  const [visibility, setVisibility] = useState('public');

  const mounted = useRef(true);
  const genres = ['Ficção', 'Não-ficção', 'Aventura', 'Romance', 'Mistério', 'Fantasia'];

  // ----------- Carregar dados -----------
  useEffect(() => {
    mounted.current = true;

    const task = InteractionManager.runAfterInteractions(async () => {
      try {
        const response = await axios.get(`${API_BASE_URL}/users/id/${userMongoId}`);
        const userData = response.data;

        setValue('name', userData.nome_completo || '');
        setValue('phone', userData.telefone || '');
        setAboutMe(userData.sobremim || '');
        setPreferredGenres(userData.generos_favoritos || []);

        setDateOfBirth(parseBirthDate(userData.data_nascimento || Date.now()));

        setfoto_perfil(userData.foto_perfil || null);
        setVisibility(userData.visibilidade_biblioteca || 'public');

        const role = userData.role || {};
        // ✅ defaults consistentes
        setIsReader(role?.isReader ?? true);
        setIsWriter(role?.isWriter ?? false);
      } catch (error) {
        Alert.alert(tr('Erro'), tr('Não foi possível carregar seu perfil.'));
      } finally {
        if (mounted.current) setLoading(false);
      }
    });

    return () => {
      mounted.current = false;
      task.cancel?.();
    };
  }, [userMongoId, setValue]);

  // ----------- Handlers -----------
  const handleGalleryPick = useCallback(() => {
    ImagePicker.openPicker({
      width: 600,
      height: 600,
      cropping: true,
      cropperCircleOverlay: true,
      compressImageQuality: 0.8,
      mediaType: 'photo',
      includeBase64: false,
    })
      .then((image) => setfoto_perfil(image.path))
      .catch((error) => {
        if (error?.code !== 'E_PICKER_CANCELLED') {
          Alert.alert(tr('Erro'), tr('Não foi possível selecionar a imagem'));
        }
      });
  }, []);

  // Toque na foto: escolher um avatar pronto ou uma foto da galeria.
  const handleImagePick = useCallback(() => {
    Alert.alert(tr('Alterar foto'), '', [
      { text: tr('Escolher avatar'), onPress: () => setAvatarPickerOpen(true) },
      { text: tr('Foto da galeria'), onPress: handleGalleryPick },
      { text: tr('Cancelar'), style: 'cancel' },
    ]);
  }, [handleGalleryPick]);

  const handleAvatarSelect = useCallback((url) => {
    setfoto_perfil(url);
    setAvatarPickerOpen(false);
  }, []);

  const toggleGenre = useCallback((genre) => {
    setPreferredGenres((prev) =>
      prev.includes(genre) ? prev.filter((g) => g !== genre) : [...prev, genre]
    );
  }, []);

  // ----------- Upload Helpers -----------
  const deleteOldPhotoIfNeeded = useCallback(async (oldUrl, newLocalPath) => {
    if (!oldUrl) return;

    // só tenta deletar se for URL e mudou
    if (newLocalPath && newLocalPath !== oldUrl && /^https?:\/\//i.test(oldUrl)) {
      try {
        await deleteFile(oldUrl);
      } catch {}
    }
  }, []);

  const uploadNewPhotoIfNeeded = useCallback(async (localPath, uid) => {
    if (!localPath) return null;
    return uploadImageIfLocal('profile', localPath);
  }, []);

  // ----------- Submit -----------
  const onSubmit = useCallback(
    async (data) => {
      setIsSaving(true);
      try {
        await deleteOldPhotoIfNeeded(user?.foto_perfil, foto_perfil);
        const image_url = await uploadNewPhotoIfNeeded(foto_perfil, userMongoId);

        const userData = {
          nome_completo: (data.name || '').trim(),
          telefone: (data.phone || '').trim(),
          foto_perfil: image_url ?? user?.foto_perfil ?? null,
          data_nascimento: birthDateToISO(dateOfBirth),
          sobremim: (aboutMe || '').trim(),
          generos_favoritos: preferredGenres,
          role: { isReader, isWriter },
          visibilidade_biblioteca: visibility,
        };

        await axios.patch(`${API_BASE_URL}/users/id/${userMongoId}`, userData);

        updateUser(userData);
        setTimeStamp?.(new Date());
        Alert.alert(tr('Sucesso'), tr('Dados atualizados com sucesso!'));
        navigation.goBack();
      } catch (e) {
        console.log('[ProfileEdit] Erro ao salvar:', e?.message);
        Alert.alert(tr('Erro'), tr('Houve um problema ao atualizar seus dados.'));
      } finally {
        setIsSaving(false);
      }
    },
    [
      aboutMe,
      dateOfBirth,
      foto_perfil,
      preferredGenres,
      isReader,
      isWriter,
      visibility,
      user?.foto_perfil,
      userMongoId,
      updateUser,
      navigation,
      setTimeStamp,
      deleteOldPhotoIfNeeded,
      uploadNewPhotoIfNeeded,
    ]
  );

  // ----------- Loading -----------
  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <LottieView
          source={require('../../../assets/animation2.json')}
          autoPlay
          loop
          style={{ width: 200, height: 200 }}
        />
        <Text style={styles.loadingText}>{tr('Carregando seu perfil, aguarde...')}</Text>
      </View>
    );
  }

  // ---------- UI ----------
  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      {/* ✅ StatusBar na mesma cor do topo */}
      <StatusBar barStyle={theme.dark ? 'light-content' : 'dark-content'} backgroundColor={theme.bg} translucent={false} />

      {/* Top bar */}
      <ScreenHeader
        title={tr('Editar Perfil')}
        right={
          <TouchableOpacity
            onPress={handleSubmit(onSubmit)}
            style={[styles.iconBtn, styles.saveBtn]}
            disabled={isSaving}
          >
            <Ionicons name="checkmark" size={22} color={theme.primaryText} />
          </TouchableOpacity>
        }
      />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={0}
      >
        <ScrollView
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentInsetAdjustmentBehavior="never"
        >
          {/* ✅ “coluna” centralizada para tablet */}
          <View style={styles.containerInner}>
            {/* Avatar + editar */}
            <View style={styles.avatarWrap}>
              <TouchableOpacity activeOpacity={0.9} onPress={handleImagePick} style={styles.avatarBtn}>
                <FastImage
                  source={
                    foto_perfil
                      ? { uri: foto_perfil, priority: FastImage.priority.normal }
                      : require('../../../assets/perfilLendo.png')
                  }
                  style={styles.avatar}
                  resizeMode={FastImage.resizeMode.cover}
                />
                <View style={styles.editBadge}>
                  <Ionicons name="camera" size={14} color={onPrimary} />
                </View>
              </TouchableOpacity>
              <Text style={styles.changePhotoText}>{tr('Alterar foto')}</Text>
              <TouchableOpacity
                onPress={() => setAvatarPickerOpen(true)}
                style={styles.avatarChoiceBtn}
                accessibilityRole="button"
              >
                <Ionicons name="happy-outline" size={16} color={theme.text} />
                <Text style={styles.avatarChoiceText}>{tr('Escolher avatar')}</Text>
              </TouchableOpacity>
            </View>

            <AvatarPickerModal
              visible={avatarPickerOpen}
              selectedUrl={foto_perfil}
              onSelect={handleAvatarSelect}
              onClose={() => setAvatarPickerOpen(false)}
              theme={theme}
            />

            {/* Dados básicos */}
            <Section title={tr('Informações básicas')} styles={styles}>
              <Controller
                control={control}
                name="name"
                rules={{ required: tr('Informe seu nome completo') }}
                render={({ field: { onChange, value } }) => (
                  <TextInput
                    label={tr('Nome completo')}
                    mode="outlined"
                    value={value}
                    onChangeText={onChange}
                    style={styles.input}
                    error={!!errors.name}
                  />
                )}
              />
            </Section>
            {errors.name && <Text style={styles.errorTxt}>{errors.name.message}</Text>}

            <Section title="" styles={styles}>
              <Controller
                control={control}
                name="phone"
                rules={{ minLength: { value: 8, message: tr('Telefone inválido') } }}
                render={({ field: { onChange, value } }) => (
                  <TextInput
                    label={tr('Telefone')}
                    mode="outlined"
                    keyboardType="phone-pad"
                    value={value}
                    onChangeText={onChange}
                    style={styles.input}
                    error={!!errors.phone}
                  />
                )}
              />
              {errors.phone && <Text style={styles.errorTxt}>{errors.phone.message}</Text>}

              {/* Data de nascimento (padronizado como TextInput) */}
              <TextInput
                label={tr('Data de nascimento')}
                mode="outlined"
                value={formatDatePTBR(dateOfBirth) || ''}
                editable={false}
                showSoftInputOnFocus={false}
                style={styles.input}
                onPressIn={() => setShowDatePicker(true)}
                right={
                  <TextInput.Icon
                    icon={() => <Ionicons name="calendar" size={18} color={theme.textSecondary} />}
                    onPress={() => setShowDatePicker(true)}
                  />
                }
              />

              {showDatePicker && (
                <DateTimePicker
                  value={dateOfBirth}
                  mode="date"
                  display="default"
                  locale={getLocale()}
                  onChange={(event, selectedDate) => {
                    if (Platform.OS === 'android') setShowDatePicker(false);
                    if (event?.type === 'dismissed') return;
                    if (selectedDate) setDateOfBirth(normalizeDateOnlyUTCNoon(selectedDate));
                  }}
                />
              )}
            </Section>

            {/* Sobre mim */}
            <Section title={tr('Sobre mim')} styles={styles}>
              <TextInput
                label={tr('Escreva um pouco sobre você')}
                value={aboutMe}
                onChangeText={setAboutMe}
                style={styles.input}
                mode="outlined"
                multiline
                numberOfLines={4}
              />
            </Section>

            {/* Gêneros favoritos */}
            <Section
              title={tr('Gêneros favoritos')}
              right={<Text style={styles.helpTxt}>{tr('Toque para selecionar')}</Text>}
              styles={styles}
            >
              <View style={styles.chipsWrap}>
                {genres.map((g) => (
                  <Chip
                    key={g}
                    styles={styles}
                    label={tr(g)}
                    selected={preferredGenres.includes(g)}
                    onPress={() => toggleGenre(g)}
                    icon="pricetag"
                    iconColor={theme.textSecondary}
                    selectedIconColor={onPrimary}
                  />
                ))}
              </View>
            </Section>

            {/* Tipo de perfil */}
            <Section title={tr('Tipo de perfil')} styles={styles}>
              <View style={styles.chipsWrap}>
                <Chip
                  styles={styles}
                  label={tr('Leitor')}
                  selected={isReader}
                  onPress={() => setIsReader((v) => !v)}
                  icon="book"
                  iconColor={theme.textSecondary}
                  selectedIconColor={onPrimary}
                />
                <Chip
                  styles={styles}
                  label={tr('Escritor')}
                  selected={isWriter}
                  onPress={() => setIsWriter((v) => !v)}
                  icon="pencil"
                  iconColor={theme.textSecondary}
                  selectedIconColor={onPrimary}
                />
              </View>
              <Text style={styles.helpTxt}>{tr('Você pode ser os dois 😉')}</Text>
            </Section>

            {/* Visibilidade da biblioteca */}
            <Section title={tr('Visibilidade da biblioteca')} styles={styles}>
              <View style={styles.chipsWrap}>
                <Chip
                  styles={styles}
                  label={tr('Pública')}
                  selected={visibility === 'public'}
                  onPress={() => setVisibility('public')}
                  icon="earth"
                  iconColor={theme.textSecondary}
                  selectedIconColor={onPrimary}
                />
                <Chip
                  styles={styles}
                  label={tr('Somente amigos')}
                  selected={visibility === 'friends'}
                  onPress={() => setVisibility('friends')}
                  icon="people"
                  iconColor={theme.textSecondary}
                  selectedIconColor={onPrimary}
                />
                <Chip
                  styles={styles}
                  label={tr('Privada')}
                  selected={visibility === 'private'}
                  onPress={() => setVisibility('private')}
                  icon="lock-closed"
                  iconColor={theme.textSecondary}
                  selectedIconColor={onPrimary}
                />
              </View>
            </Section>

            <Button
              mode="contained"
              style={styles.saveButton}
              buttonColor={theme.primary}
              textColor={onPrimary}
              onPress={handleSubmit(onSubmit)}
              loading={isSaving}
              disabled={isSaving}
            >
              {isSaving ? tr('Salvando...') : tr('Salvar alterações')}
            </Button>

            {/* ✅ respiro extra garantido no final */}
            <View style={{ height: 8 }} />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// ---------- Estilos dinâmicos ----------
function mkStyles(t, onPrimary, ctx, insets) {
  const { width, isSmall, isTablet } = ctx;

  // ✅ “largura máxima” para tablet
  const maxWidth = isTablet ? 560 : 9999;

  // ✅ avatar responsivo
  const avatarSize = isSmall ? 104 : isTablet ? 140 : 120;

  // ✅ paddings responsivos
  const pagePadding = isSmall ? 12 : 16;

  // ✅ evita conteúdo/CTA atrás dos botões de navegação
  const bottomPad = Math.max(insets?.bottom || 0, 12) + 24;

  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.bg },

    topBar: {
      backgroundColor: t.primary,
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: pagePadding,
      paddingVertical: isSmall ? 8 : 10,
      gap: 12,
      borderBottomWidth: 1,
      borderBottomColor: '#F6E68B',
    },
    iconBtn: {
      width: isSmall ? 40 : 44,
      height: isSmall ? 40 : 44,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: 'rgba(0,0,0,0.05)',
    },
    saveBtn: { backgroundColor: t.primarySoft },
    topTitle: {
      flex: 1,
      textAlign: 'center',
      fontSize: isSmall ? 16 : 18,
      color: onPrimary,
      fontWeight: '800',
    },

    container: {
      padding: pagePadding,
      paddingBottom: bottomPad, // ✅ aqui resolve “sumir” em alguns Android
    },

    // ✅ centraliza no tablet e mantém confortável no mobile
    containerInner: {
      width: '100%',
      maxWidth,
      alignSelf: 'center',
    },

    avatarWrap: { alignItems: 'center', marginBottom: 12 },
    avatarBtn: { position: 'relative' },
    avatar: {
      width: avatarSize,
      height: avatarSize,
      borderRadius: avatarSize / 2,
      backgroundColor: '#EEE',
      borderWidth: 2,
      borderColor: '#fff',
    },
    editBadge: {
      position: 'absolute',
      right: 4,
      bottom: 4,
      backgroundColor: t.primary,
      width: isSmall ? 28 : 30,
      height: isSmall ? 28 : 30,
      borderRadius: 999,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: '#FACC15',
    },
    changePhotoText: { marginTop: 8, color: t.textSecondary, fontWeight: '600' },
    avatarChoiceBtn: {
      marginTop: 10,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: t.border,
      backgroundColor: t.card,
    },
    avatarChoiceText: { color: t.text, fontWeight: '700' },

    section: {
      backgroundColor: t.card,
      borderRadius: 16,
      padding: isSmall ? 10 : 12,
      borderWidth: 1,
      borderColor: t.border,
      marginBottom: 12,
    },
    sectionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 6,
      gap: 10,
    },
    sectionTitle: { fontSize: 14, fontWeight: '800', color: t.text, flexShrink: 1 },
    helpTxt: { color: t.textSecondary, fontSize: 12 },

    input: { marginTop: 8, backgroundColor: t.card },

    // ✅ chips mais “elásticos” e bons em telas pequenas
    chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
    chip: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: t.border,
      backgroundColor: t.card,
      maxWidth: width < 360 ? '100%' : 'auto',
    },
    chipActive: { backgroundColor: t.primary, borderColor: t.primary },
    chipTxt: { color: t.text, fontWeight: '700', flexShrink: 1 },
    chipTxtActive: { color: onPrimary },

    saveButton: {
      marginTop: 8,
      paddingVertical: 6,
      borderRadius: 12,
    },

    errorTxt: { color: '#DC2626', marginTop: 6, fontSize: 12 },

    loadingContainer: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: t.bg,
    },
    loadingText: {
      marginTop: 10,
      fontSize: 16,
      color: t.text,
      textAlign: 'center',
      fontWeight: '600',
      paddingHorizontal: 20,
    },
  });
}
