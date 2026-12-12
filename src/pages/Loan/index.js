import React, { useContext, useEffect, useState, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Image,
  SafeAreaView,
  StatusBar,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { AuthContext } from '../../../context/AuthContext.js';
import { ThemeContext } from '../../../context/ThemeContext.js';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { API_BASE_URL } from '../../config/api.js';

// ✅ AdMob
import { BannerAdSize } from 'react-native-google-mobile-ads';
import AdBanner from '../../ads/AdBanner';
import { t, getLocale } from '../../i18n';

/* ========================= HELPERS ========================= */

const formatDate = (date) => {
  const d = new Date(date);
  return d.toLocaleDateString(getLocale(), { day: '2-digit', month: '2-digit', year: 'numeric' });
};

const calculateReturnDate = (loanDate) => {
  const d = new Date(loanDate);
  d.setDate(d.getDate() + 30);
  return d;
};

/* ========================= COMPONENT ========================= */

const LoanForm = ({ navigation, route }) => {
  const { theme, navTheme } = useContext(ThemeContext);
  const { userMongoId, setTimeStamp } = useContext(AuthContext);

  const styles = useMemo(() => createStyles(theme), [theme]);

  const { bookId, title, imageUrl } = route.params || {};

  const [borrowerName, setBorrowerName] = useState('');
  const [loanDate, setLoanDate] = useState(new Date());
  const [returnDate, setReturnDate] = useState(calculateReturnDate(new Date()));

  const [bookDetails, setBookDetails] = useState({
    name: title || '',
    imageUrl: imageUrl || '',
  });


  useEffect(() => {
    if (bookId) {
      setBookDetails({
        name: title || '',
        imageUrl: imageUrl || '',
      });
    }
  }, [bookId, title, imageUrl]);

  /* ========================= SUBMIT ========================= */

  const handleSubmit = async () => {
    if (!borrowerName.trim()) {
      Alert.alert(t('Campo não preenchido'), t('Digite o nome do solicitante'));
      return;
    }

    const payload = {
      idBook: bookId,
      borrowerName,
      loanDate: loanDate.toISOString().split('T')[0],
      returnDate: returnDate.toISOString().split('T')[0],
      status: 'Pendente',
      userMongoId,
    };

    try {
      const res = await fetch(`${API_BASE_URL}/loans`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) throw new Error(t('Erro ao registrar empréstimo'));

      await res.json();
      setTimeStamp(new Date());
      Alert.alert(t('Sucesso'), t('Empréstimo registrado com sucesso!'));
      navigation.goBack();
    } catch (err) {
      console.error(err);
      Alert.alert(t('Erro'), t('Erro ao registrar o empréstimo'));
    }
  };

  /* ========================= DATE PICKER ========================= */

  const DateField = ({ label, date, onChange }) => {
    const [open, setOpen] = useState(false);

    return (
      <View style={styles.fieldContainer}>
        <Text style={styles.label}>{label}:</Text>

        <TouchableOpacity style={styles.input} onPress={() => setOpen(true)}>
          <Text style={styles.inputText}>{formatDate(date)}</Text>
        </TouchableOpacity>

        {open && (
          <DateTimePicker
            value={date}
            mode="date"
            display="default"
            onChange={(_, selected) => {
              setOpen(false);
              if (selected) onChange(selected);
            }}
          />
        )}
      </View>
    );
  };

  /* ========================= RENDER ========================= */

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <SafeAreaView style={styles.container}>
        <StatusBar
          barStyle={navTheme.dark ? 'light-content' : 'dark-content'}
          backgroundColor={theme.bg}
        />

        {/* APP BAR */}
        <View style={styles.appbar}>
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <Icon name="arrow-back" size={24} color={theme.text} />
          </TouchableOpacity>

          <Text style={styles.appbarTitle}>{t('Registrar Empréstimo')}</Text>

          <TouchableOpacity onPress={handleSubmit}>
            <Icon name="check" size={22} color={theme.text} />
          </TouchableOpacity>
        </View>

        {/* ✅ AdMob Banner */}
        <View style={styles.adWrap}>
          <AdBanner
            size={BannerAdSize.BANNER}
            onAdLoaded={() => console.log('[AdMob] LoanForm banner loaded')}
            onAdFailedToLoad={(e) => console.log('[AdMob] LoanForm banner failed:', e)}
          />
        </View>

        {/* CONTENT */}
        <View style={styles.content}>
          {!!bookDetails.imageUrl && (
            <Image source={{ uri: bookDetails.imageUrl }} style={styles.bookImage} />
          )}

          {/* Livro */}
          <View style={styles.fieldContainer}>
            <Text style={styles.label}>{t('Livro:')}</Text>
            <View style={[styles.input, { backgroundColor: theme.card }]}>
              <Text style={styles.inputText}>{bookDetails.name}</Text>
            </View>
          </View>

          {/* 🔥 INPUT SIMPLES (ESTÁVEL) */}
          <View style={styles.fieldContainer}>
            <Text style={styles.label}>{t('Nome do Solicitante:')}</Text>
            <TextInput
              style={styles.input}
              value={borrowerName}
              onChangeText={setBorrowerName}
              placeholder={t('Digite o nome do solicitante')}
              placeholderTextColor={theme.label}
              autoCapitalize="words"
              autoCorrect={false}
              cursorColor={theme.primary}
            />
          </View>

          {/* Datas */}
          <DateField
            label={t('Data do Empréstimo')}
            date={loanDate}
            onChange={(d) => {
              setLoanDate(d);
              setReturnDate(calculateReturnDate(d));
            }}
          />

          <DateField
            label={t('Data de Entrega')}
            date={returnDate}
            onChange={setReturnDate}
          />

          <TouchableOpacity style={styles.button} onPress={handleSubmit}>
            <Text style={styles.buttonText}>{t('Registrar Empréstimo')}</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
};

/* ========================= STYLES ========================= */

const createStyles = (theme) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.bg },

    appbar: {
      backgroundColor: theme.primary,
      paddingHorizontal: 16,
      paddingVertical: 12,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      borderBottomWidth: 1,
      borderBottomColor: '#F6E68B',
    },
    appbarTitle: { fontSize: 18, fontWeight: '800', color: theme.text },

    // ✅ AdMob wrapper
    adWrap: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingTop: 10,
      backgroundColor: theme.bg,
    },

    content: { padding: 20 },

    fieldContainer: { marginBottom: 16 },
    label: { fontSize: 14, fontWeight: '800', color: theme.text, marginBottom: 6 },

    input: {
      height: 44,
      borderColor: theme.border,
      borderWidth: 1,
      borderRadius: 10,
      paddingHorizontal: 12,
      backgroundColor: theme.card,

      // ✅ COR DO TEXTO DIGITADO
      color: theme.text,

      // Android
      textAlignVertical: 'center',
    },
    inputText: { fontSize: 16, color: theme.text },

    button: {
      backgroundColor: theme.primary,
      paddingVertical: 14,
      borderRadius: 12,
      alignItems: 'center',
      marginTop: 20,
    },
    buttonText: { fontSize: 16, fontWeight: '800', color: theme.text },

    bookImage: {
      width: 150,
      height: 230,
      borderRadius: 12,
      alignSelf: 'center',
      marginBottom: 16,
    },
  });

export default LoanForm;
