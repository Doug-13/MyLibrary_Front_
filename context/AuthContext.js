// context/AuthContext.js
import React, { createContext, useEffect, useMemo, useState, useCallback, useRef } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
import { GoogleSignin } from '@react-native-google-signin/google-signin';
import auth from '@react-native-firebase/auth';
import { API_BASE_URL } from '../src/config/api';

// ========= Axios base =========
axios.defaults.baseURL = API_BASE_URL;
axios.defaults.headers.common['Accept'] = 'application/json';
axios.defaults.headers.post['Content-Type'] = 'application/json';

// ========= Contexto =========
export const AuthContext = createContext({});

// ========= Util =========
function normalizeUserFromDB(db = {}) {
  const notifications = db.notifications || {};
  return {
    _id: db._id || '',
    idFirebase: db.idFirebase || '',
    nome_completo: db.nome_completo || '',
    username: db.username || '',
    email: db.email || '',
    telefone: db.telefone || '',
    foto_perfil: db.foto_perfil || '',
    endereco: db.endereco || '',
    data_nascimento: db.data_nascimento || '',
    visibilidade_biblioteca: db.visibilidade_biblioteca || 'friends',
    generos_favoritos: Array.isArray(db.generos_favoritos) ? db.generos_favoritos : [],
    cod_usuario: db.cod_usuario || '',
    data_cadastro: db.data_cadastro || '',
    theme: db.theme || 'system',
    language: db.language || 'pt-BR',
    notifications: {
      push: notifications.push ?? true,
      email: notifications.email ?? false,
      loanRequests: notifications.loanRequests ?? true,
      returns: notifications.returns ?? true,
      friends: notifications.friends ?? true,
    },
    sobremim: db.sobremim || '',
  };
}

const extractFirstName = (fullName) => (fullName ? String(fullName).trim().split(' ')[0] : '');
const getProviderIds = (firebaseUser) =>
  (firebaseUser?.providerData || []).map((p) => p?.providerId).filter(Boolean);

export function AuthProvider({ children }) {
  const [signed, setSigned] = useState(false);
  const [loading, setLoading] = useState(true);

  // ✅ NOVO: Sistema de lock para impedir navegação automática
  const authLockRef = useRef(false);

  // ======== ESTADO =========
  const [userId, setUserId] = useState(''); // Firebase UID
  const [userMongoId, setUserMongoId] = useState(''); // _id Mongo

  const [nome_completo, setNomeCompleto] = useState('');
  const [primeiro_nome, setPrimeiroNome] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [telefone, setTelefone] = useState('');
  const [foto_perfil, setFotoPerfil] = useState('');
  const [endereco, setEndereco] = useState('');
  const [data_nascimento, setDataNascimento] = useState('');
  const [sobremim, setSobreMim] = useState('');
  const [generos_favoritos, setGenerosFavoritos] = useState([]);
  const [cod_usuario, setCodUsuario] = useState('');
  const [data_cadastro, setDataCadastro] = useState('');

  const [visibilidade_biblioteca, setVisibilidadeBiblioteca] = useState('friends');
  const [theme, setTheme] = useState('system');
  const [language, setLanguage] = useState('pt-BR');
  const [notifications, setNotifications] = useState({
    push: true,
    email: false,
    loanRequests: true,
    returns: true,
    friends: true,
  });

  const [timeStamp, setTimeStamp] = useState('');

  // ======== RECOMMENDATIONS (NOVO) ========
  const [recommendationsLoading, setRecommendationsLoading] = useState(false);
  const [recommendationsError, setRecommendationsError] = useState('');
  const [recommendationsProfile, setRecommendationsProfile] = useState(null);
  const [recommendations, setRecommendations] = useState([]);
  const [recommendationsCachedAt, setRecommendationsCachedAt] = useState('');

  // evita chamadas duplicadas simultâneas
  const recoInFlightRef = useRef(false);

  // cache local em ref para evitar stale closures + evitar refetch desnecessário
  const recoCacheRef = useRef({
    items: [],
    cachedAt: '',
    profile: null,
  });

  // ========= Setup Google Sign-In =========
  useEffect(() => {
    GoogleSignin.configure({
      webClientId: 'REPLACE_ME.apps.googleusercontent.com',
      offlineAccess: false,
      forceCodeForRefreshToken: false,
    });
  }, []);

  // ✅ NOVO: Funções de lock/unlock
  const lockAuth = useCallback(() => {
    console.log('[AuthContext] 🔒 Lock ativado');
    authLockRef.current = true;
  }, []);

  const unlockAuth = useCallback(() => {
    console.log('[AuthContext] 🔓 Lock desativado');
    authLockRef.current = false;
  }, []);

  // ======== HELPERS =========
  const persistLocalPrefs = useCallback(async (prefs) => {
    try {
      const ops = [];
      if (prefs.theme !== undefined) ops.push(['settings.theme', String(prefs.theme)]);
      if (prefs.language !== undefined) ops.push(['settings.language', String(prefs.language)]);
      if (prefs.visibilidade_biblioteca !== undefined)
        ops.push(['settings.libraryVisibility', String(prefs.visibilidade_biblioteca)]);
      if (prefs.notifications !== undefined)
        ops.push(['settings.notifications', JSON.stringify(prefs.notifications)]);
      if (!ops.length) return;
      await AsyncStorage.multiSet(ops);
    } catch (e) {
      console.log('[AuthContext] persistLocalPrefs erro:', e?.message);
    }
  }, []);

  const applyUserToState = useCallback((u) => {
    setUserMongoId(u._id || '');
    setNomeCompleto(u.nome_completo || '');
    setPrimeiroNome(extractFirstName(u.nome_completo));
    setUsername(u.username || '');
    setEmail(u.email || '');
    setTelefone(u.telefone || '');
    setFotoPerfil(u.foto_perfil || '');
    setEndereco(u.endereco || '');
    setDataNascimento(u.data_nascimento || '');
    setVisibilidadeBiblioteca(u.visibilidade_biblioteca || 'friends');
    setGenerosFavoritos(Array.isArray(u.generos_favoritos) ? u.generos_favoritos : []);
    setCodUsuario(u.cod_usuario || '');
    setDataCadastro(u.data_cadastro || '');
    setTheme(u.theme || 'system');
    setLanguage(u.language || 'pt-BR');
    setNotifications(
      u.notifications || { push: true, email: false, loanRequests: true, returns: true, friends: true }
    );
    setSobreMim(u.sobremim || '');
  }, []);

  const clearState = useCallback(async () => {
    try {
      await AsyncStorage.multiRemove(['userToken']);
    } catch { }

    setSigned(false);
    setUserId('');
    setUserMongoId('');
    setNomeCompleto('');
    setPrimeiroNome('');
    setUsername('');
    setEmail('');
    setTelefone('');
    setFotoPerfil('');
    setEndereco('');
    setDataNascimento('');
    setSobreMim('');
    setGenerosFavoritos([]);
    setCodUsuario('');
    setDataCadastro('');
    setVisibilidadeBiblioteca('friends');
    setTheme('system');
    setLanguage('pt-BR');
    setNotifications({ push: true, email: false, loanRequests: true, returns: true, friends: true });

    // ✅ limpa recomendações
    setRecommendationsLoading(false);
    setRecommendationsError('');
    setRecommendationsProfile(null);
    setRecommendations([]);
    setRecommendationsCachedAt('');
    recoInFlightRef.current = false;
    recoCacheRef.current = { items: [], cachedAt: '', profile: null };
  }, []);

  // ======== API =========
  const fetchUserByFirebaseId = useCallback(async (uid) => {
    try {
      const { data } = await axios.get(`/users/firebase/${uid}`);
      return normalizeUserFromDB(data);
    } catch (e) {
      const status = e?.response?.status;
      console.log('[AuthContext] fetchUserByFirebaseId erro:', status, e?.message);
      if (status === 404) return null;
      throw e;
    }
  }, []);

  const patchUser = useCallback(async (mongoId, payload) => {
    if (!mongoId) throw new Error('ID do usuário (Mongo) ausente.');
    const { data } = await axios.patch(`/users/${mongoId}`, payload);
    return normalizeUserFromDB(data);
  }, []);

  const createOrUpdateGoogleUser = useCallback(async (firebaseUser) => {
    const uid = firebaseUser?.uid;
    if (!uid) throw new Error('Firebase UID não disponível');

    const displayName =
      firebaseUser?.displayName ||
      firebaseUser?.providerData?.[0]?.displayName ||
      firebaseUser?.email?.split('@')?.[0] ||
      'Usuário';

    const email = firebaseUser?.email || '';
    const foto = firebaseUser?.photoURL || '';

    const payload = {
      idFirebase: uid,
      nome_completo: displayName,
      email,
      visibilidade_biblioteca: 'friends',
      generos_favoritos: [],
      foto_perfil: foto,
      sobremim: '',
      telefone: '',
      theme: 'system',
      language: 'pt-BR',
      notifications: { push: true, email: false, loanRequests: true, returns: true, friends: true },
    };

    let resp = null;
    try {
      resp = await axios.post('/users/google-login', payload);
    } catch (e) {
      console.log('[AuthContext] google-login erro:', e?.response?.status, e?.message);
    }

    const data = resp?.data;
    if (data && (data._id || data.idFirebase)) {
      return normalizeUserFromDB(data);
    }

    const fetched = await fetchUserByFirebaseId(uid);
    if (fetched) return fetched;

    throw new Error('Não foi possível obter o usuário após google-login.');
  }, [fetchUserByFirebaseId]);

  useEffect(() => {
    console.log('[AuthProvider] Contexto de autenticação carregado');
  }, []);

  // ======== LISTENER de Autenticação =========
  useEffect(() => {
    const unsubscribe = auth().onAuthStateChanged(async (firebaseUser) => {
      console.log('[AuthContext] onAuthStateChanged →', !!firebaseUser, firebaseUser?.uid);

      // ✅ NOVO: Se auth está travado, ignora a mudança de estado
      if (authLockRef.current) {
        console.log('[AuthContext] ⚠️ Auth travado - ignorando onAuthStateChanged');
        setLoading(false);
        return;
      }

      setLoading(true);
      try {
        if (!firebaseUser) {
          await clearState();
          setLoading(false);
          return;
        }

        const uid = firebaseUser.uid;
        if (!uid) throw new Error('UID vazio após autenticação.');
        setUserId(uid);
        await AsyncStorage.setItem('userToken', uid);

        const providers = getProviderIds(firebaseUser);
        const isGoogle = providers.includes('google.com');
        const isPassword = providers.includes('password');

        let u = null;

        if (isGoogle) {
          u = await createOrUpdateGoogleUser(firebaseUser);
        } else if (isPassword) {
          u = await fetchUserByFirebaseId(uid);
          if (!u) throw new Error('Usuário não encontrado para email/senha.');
        } else {
          u = await fetchUserByFirebaseId(uid);
          if (!u) {
            u = await createOrUpdateGoogleUser(firebaseUser);
          }
        }

        if (!u?._id) {
          console.log('[AuthContext] Usuário sem _id após fluxo. u=', u);
          throw new Error('Documento do usuário sem _id.');
        }

        applyUserToState(u);

        await persistLocalPrefs({
          theme: u.theme,
          language: u.language,
          visibilidade_biblioteca: u.visibilidade_biblioteca,
          notifications: u.notifications,
        });

        setSigned(true);
      } catch (e) {
        console.log('[AuthContext] onAuthStateChanged erro:', e?.message);
        setSigned(!!auth().currentUser);
      } finally {
        setLoading(false);
      }
    });
    return unsubscribe;
  }, [applyUserToState, clearState, createOrUpdateGoogleUser, fetchUserByFirebaseId, persistLocalPrefs]);

  // ======== RECOMMENDATIONS: Buscar no backend (NOVO) =========
  const fetchRecommendations = useCallback(async (mongoId, opts = {}) => {
    const { force = false } = opts;
    if (!mongoId) return null;

    // evita spam
    if (recoInFlightRef.current) return null;

    // cache rápido
    const cachedItems = recoCacheRef.current?.items || [];
    if (!force && Array.isArray(cachedItems) && cachedItems.length > 0) {
      return {
        profile: recoCacheRef.current.profile,
        recommendations: cachedItems,
        cachedAt: recoCacheRef.current.cachedAt,
      };
    }

    recoInFlightRef.current = true;
    setRecommendationsLoading(true);
    setRecommendationsError('');

    try {
      const { data } = await axios.get(`/recommendations/user/${mongoId}`);

      const items = Array.isArray(data?.recommendations) ? data.recommendations : [];
      const profile = data?.profile ?? null;
      const cachedAt = data?.cachedAt ?? '';

      setRecommendations(items);
      setRecommendationsProfile(profile);
      setRecommendationsCachedAt(cachedAt);

      recoCacheRef.current = { items, profile, cachedAt };

      return data;
    } catch (e) {
      const status = e?.response?.status;
      console.log('[AuthContext] fetchRecommendations erro:', status, e?.message);

      setRecommendationsError(status ? `Erro ${status} ao buscar recomendações` : 'Erro ao buscar recomendações');
      setRecommendations([]);
      setRecommendationsProfile(null);
      setRecommendationsCachedAt('');
      recoCacheRef.current = { items: [], profile: null, cachedAt: '' };

      return null;
    } finally {
      setRecommendationsLoading(false);
      recoInFlightRef.current = false;
    }
  }, []);

  const refreshRecommendations = useCallback(async () => {
    if (!userMongoId) return null;
    return fetchRecommendations(userMongoId, { force: true });
  }, [fetchRecommendations, userMongoId]);

  // dispara automaticamente após login/carregar userMongoId
  useEffect(() => {
    if (!signed || !userMongoId) return;
    fetchRecommendations(userMongoId).catch(() => {});
  }, [signed, userMongoId, fetchRecommendations]);

  // ======== Ações de Login =========
  const signIn = async (email, pass) => {
    setLoading(true);
    try {
      console.log('[AuthContext] signIn start', email);
      const cred = await auth().signInWithEmailAndPassword(email.trim(), pass);
      console.log('[AuthContext] signIn OK', cred.user.uid);
      return cred.user;
    } catch (e) {
      console.log('[AuthContext] signIn ERROR', e?.code, e?.message);
      throw e;
    } finally {
      setLoading(false);
    }
  };

  // ✅ NOVO: Função register para uso na tela de cadastro
  const register = async (email, pass) => {
    console.log('[AuthContext] register start', email);
    const cred = await auth().createUserWithEmailAndPassword(email.trim(), pass);
    console.log('[AuthContext] register OK', cred.user.uid);
    return cred.user;
  };

  const signInWithGoogle = useCallback(async () => {
    setLoading(true);
    try {
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      const { idToken } = await GoogleSignin.signIn();
      if (!idToken) throw new Error('Google idToken ausente.');
      const googleCredential = auth.GoogleAuthProvider.credential(idToken);
      await auth().signInWithCredential(googleCredential);
    } finally {
      setLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await GoogleSignin.signOut().catch(() => { });
      await auth().signOut();
    } finally {
      await clearState();
    }
  }, [clearState]);

  // ======== UPDATEs =========
  const patchAndApply = useCallback(async (partial) => {
    const updated = await patchUser(userMongoId, partial);
    applyUserToState(updated);
    setTimeStamp(String(Date.now()));

    // se o perfil mudou, pode atualizar recomendações (opcional)
    // refreshRecommendations().catch(() => {});

    return updated;
  }, [applyUserToState, patchUser, userMongoId]);

  const updateSettings = useCallback(async (partial) => {
    const payload = {};
    if (partial.theme !== undefined) payload.theme = partial.theme;
    if (partial.language !== undefined) payload.language = partial.language;
    if (partial.visibilidade_biblioteca !== undefined)
      payload.visibilidade_biblioteca = partial.visibilidade_biblioteca;
    if (partial.notifications !== undefined) payload.notifications = partial.notifications;

    const updated = await patchAndApply(payload);
    await persistLocalPrefs(payload);
    return updated;
  }, [patchAndApply, persistLocalPrefs]);

  const updateProfile = useCallback(async (partial) => {
    const allowed = [
      'nome_completo', 'username', 'telefone', 'foto_perfil',
      'endereco', 'data_nascimento', 'sobremim', 'generos_favoritos'
    ];
    const payload = {};
    allowed.forEach((k) => {
      if (partial[k] !== undefined) payload[k] = partial[k];
    });

    const updated = await patchAndApply(payload);
    return updated;
  }, [patchAndApply]);

  const toggleNotification = useCallback(async (key) => {
    const next = { ...notifications, [key]: !notifications[key] };
    return updateSettings({ notifications: next });
  }, [notifications, updateSettings]);

  const refreshUser = useCallback(async () => {
    if (!userId) return null;
    const u = await fetchUserByFirebaseId(userId);
    if (u) {
      applyUserToState(u);
      setSigned(true);
    }
    return u;
  }, [applyUserToState, fetchUserByFirebaseId, userId]);

  // ======== CONTEXTO =========
  const value = useMemo(() => ({
    signed,
    loading,
    userId,
    userMongoId,
    nome_completo,
    primeiro_nome,
    username,
    email,
    telefone,
    foto_perfil,
    endereco,
    data_nascimento,
    sobremim,
    generos_favoritos,
    cod_usuario,
    data_cadastro,
    visibilidade_biblioteca,
    theme,
    language,
    notifications,
    timeStamp,

    // 🔥 recommendations (NOVO)
    recommendations,
    recommendationsProfile,
    recommendationsCachedAt,
    recommendationsLoading,
    recommendationsError,
    refreshRecommendations,

    signIn,
    register, // ✅ NOVO
    signInWithGoogle,
    logout,
    updateSettings,
    updateProfile,
    toggleNotification,
    refreshUser,
    setTimeStamp,
    lockAuth, // ✅ NOVO
    unlockAuth, // ✅ NOVO

    // agregado
    user: {
      _id: userMongoId,
      idFirebase: userId,
      nome_completo,
      username,
      email,
      telefone,
      foto_perfil,
      endereco,
      data_nascimento,
      sobremim,
      generos_favoritos,
      cod_usuario,
      data_cadastro,
      visibilidade_biblioteca,
      theme,
      language,
      notifications,
    },

    // alias
    updateUser: updateProfile,
  }), [
    signed,
    loading,
    userId,
    userMongoId,
    nome_completo,
    primeiro_nome,
    username,
    email,
    telefone,
    foto_perfil,
    endereco,
    data_nascimento,
    sobremim,
    generos_favoritos,
    cod_usuario,
    data_cadastro,
    visibilidade_biblioteca,
    theme,
    language,
    notifications,
    timeStamp,

    recommendations,
    recommendationsProfile,
    recommendationsCachedAt,
    recommendationsLoading,
    recommendationsError,
    refreshRecommendations,

    signIn,
    register,
    signInWithGoogle,
    logout,
    updateSettings,
    updateProfile,
    toggleNotification,
    refreshUser,
    lockAuth,
    unlockAuth,
  ]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
