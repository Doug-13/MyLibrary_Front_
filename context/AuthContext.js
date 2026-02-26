// context/AuthContext.js
import React, {
  createContext,
  useEffect,
  useMemo,
  useState,
  useCallback,
  useRef,
} from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
import { GoogleSignin } from '@react-native-google-signin/google-signin';
import auth from '@react-native-firebase/auth';
import { API_BASE_URL } from '../src/config/api';

import { registerPushToken } from '../src/service/push/registerPush';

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

const extractFirstName = (fullName) =>
  fullName ? String(fullName).trim().split(' ')[0] : '';

const getProviderIds = (firebaseUser) =>
  (firebaseUser?.providerData || [])
    .map((p) => p?.providerId)
    .filter(Boolean);

function safeJsonParse(str, fallback) {
  try {
    if (str == null) return fallback;
    return JSON.parse(str);
  } catch {
    return fallback;
  }
}

export function AuthProvider({ children }) {
  const [signed, setSigned] = useState(false);

  // ✅ Separação correta:
  // booting = só o bootstrap inicial do app (1ª execução do onAuthStateChanged)
  // busy = ações do usuário (login/logout/google etc.)
  const [booting, setBooting] = useState(true);
  const [busy, setBusy] = useState(false);

  // evita "finalizar boot" múltiplas vezes
  const didBootRef = useRef(false);

  // ✅ lock para impedir navegação automática/efeitos em momentos críticos
  const authLockRef = useRef(false);

  // evita escrever userToken repetidamente
  const lastTokenUidRef = useRef('');

  // cache em memória do último persistLocalPrefs (evita multiSet redundante)
  const prefsLastSavedRef = useRef({
    theme: null,
    language: null,
    visibilidade_biblioteca: null,
    notifications: null, // string
  });

  // cooldown quando AppState volta "active" (evita refetch spam)
  const lastActiveSyncAtRef = useRef(0);
  const ACTIVE_SYNC_TTL_MS = 5 * 60 * 1000; // 5 min

  // ✅ Push: guardar unsubscribe do onTokenRefresh para não duplicar listeners
  const pushUnsubRef = useRef(null);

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

  // ======== RECOMMENDATIONS =========
  const [recommendationsLoading, setRecommendationsLoading] = useState(false);
  const [recommendationsError, setRecommendationsError] = useState('');
  const [recommendationsProfile, setRecommendationsProfile] = useState(null);
  const [recommendations, setRecommendations] = useState([]);
  const [recommendationsCachedAt, setRecommendationsCachedAt] = useState('');

  const recoInFlightRef = useRef(false);
  const recoCacheRef = useRef({
    items: [],
    cachedAt: '',
    profile: null,
  });

  // ======== USER SYNC =========
  const userInFlightRef = useRef(false);
  const userLastFetchedAtRef = useRef(0);
  const USER_FETCH_TTL_MS = 15 * 1000;

  // ========= Setup Google Sign-In =========
  useEffect(() => {
    GoogleSignin.configure({
      webClientId: 'REPLACE_ME.apps.googleusercontent.com',
      offlineAccess: false,
      forceCodeForRefreshToken: false,
    });
  }, []);

  // ✅ lock/unlock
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
      const cache = prefsLastSavedRef.current;

      if (prefs.theme !== undefined) {
        const v = String(prefs.theme);
        if (cache.theme !== v) {
          cache.theme = v;
          ops.push(['settings.theme', v]);
        }
      }

      if (prefs.language !== undefined) {
        const v = String(prefs.language);
        if (cache.language !== v) {
          cache.language = v;
          ops.push(['settings.language', v]);
        }
      }

      if (prefs.visibilidade_biblioteca !== undefined) {
        const v = String(prefs.visibilidade_biblioteca);
        if (cache.visibilidade_biblioteca !== v) {
          cache.visibilidade_biblioteca = v;
          ops.push(['settings.libraryVisibility', v]);
        }
      }

      if (prefs.notifications !== undefined) {
        const v = JSON.stringify(prefs.notifications);
        if (cache.notifications !== v) {
          cache.notifications = v;
          ops.push(['settings.notifications', v]);
        }
      }

      if (!ops.length) return;
      await AsyncStorage.multiSet(ops);
    } catch (e) {
      console.log('[AuthContext] persistLocalPrefs erro:', e?.message);
    }
  }, []);

  // bootstrap local prefs (rápido p/ UI)
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const entries = await AsyncStorage.multiGet([
          'settings.theme',
          'settings.language',
          'settings.libraryVisibility',
          'settings.notifications',
        ]);
        if (!mounted) return;

        const map = Object.fromEntries(entries || []);

        if (map['settings.theme']) {
          setTheme(map['settings.theme']);
          prefsLastSavedRef.current.theme = map['settings.theme'];
        }

        if (map['settings.language']) {
          setLanguage(map['settings.language']);
          prefsLastSavedRef.current.language = map['settings.language'];
        }

        if (map['settings.libraryVisibility']) {
          setVisibilidadeBiblioteca(map['settings.libraryVisibility']);
          prefsLastSavedRef.current.visibilidade_biblioteca = map['settings.libraryVisibility'];
        }

        if (map['settings.notifications']) {
          prefsLastSavedRef.current.notifications = map['settings.notifications'];
          const parsed = safeJsonParse(map['settings.notifications'], null);
          if (parsed && typeof parsed === 'object') {
            setNotifications((prev) => ({ ...prev, ...parsed }));
          }
        }
      } catch (e) {
        console.log('[AuthContext] bootstrapLocalPrefs erro:', e?.message);
      }
    })();

    return () => {
      mounted = false;
    };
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
      u.notifications || {
        push: true,
        email: false,
        loanRequests: true,
        returns: true,
        friends: true,
      }
    );
    setSobreMim(u.sobremim || '');
  }, []);

  const clearState = useCallback(async () => {
    try {
      await AsyncStorage.multiRemove(['userToken']);
    } catch {}

    // ✅ limpa listener do token refresh ao deslogar
    try {
      if (pushUnsubRef.current) {
        pushUnsubRef.current();
        pushUnsubRef.current = null;
      }
    } catch {}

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

    // recomendações
    setRecommendationsLoading(false);
    setRecommendationsError('');
    setRecommendationsProfile(null);
    setRecommendations([]);
    setRecommendationsCachedAt('');
    recoInFlightRef.current = false;
    recoCacheRef.current = { items: [], cachedAt: '', profile: null };

    // cache user sync
    userInFlightRef.current = false;
    userLastFetchedAtRef.current = 0;

    // caches de escrita
    lastTokenUidRef.current = '';
    prefsLastSavedRef.current = {
      theme: null,
      language: null,
      visibilidade_biblioteca: null,
      notifications: null,
    };

    // cooldown
    lastActiveSyncAtRef.current = 0;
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

  const createOrUpdateGoogleUser = useCallback(
    async (firebaseUser) => {
      const uid = firebaseUser?.uid;
      if (!uid) throw new Error('Firebase UID não disponível');

      const displayName =
        firebaseUser?.displayName ||
        firebaseUser?.providerData?.[0]?.displayName ||
        firebaseUser?.email?.split('@')?.[0] ||
        'Usuário';

      const emailNow = firebaseUser?.email || '';
      const fotoNow = firebaseUser?.photoURL || '';

      const existing = await fetchUserByFirebaseId(uid);
      if (existing && existing._id) {
        const changes = {};
        if (displayName && displayName !== existing.nome_completo) changes.nome_completo = displayName;
        if (emailNow && emailNow !== existing.email) changes.email = emailNow;
        if (fotoNow && fotoNow !== existing.foto_perfil) changes.foto_perfil = fotoNow;

        if (Object.keys(changes).length > 0) {
          try {
            return await patchUser(existing._id, changes);
          } catch (e) {
            console.log('[AuthContext] patchUser sync google erro:', e?.message);
            return existing;
          }
        }
        return existing;
      }

      const payload = {
        idFirebase: uid,
        nome_completo: displayName,
        email: emailNow,
        visibilidade_biblioteca: 'friends',
        generos_favoritos: [],
        foto_perfil: fotoNow,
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
      if (data && (data._id || data.idFirebase)) return normalizeUserFromDB(data);

      const fetched = await fetchUserByFirebaseId(uid);
      if (fetched) return fetched;

      throw new Error('Não foi possível obter o usuário após google-login.');
    },
    [fetchUserByFirebaseId, patchUser]
  );

  // ======== LISTENER de Autenticação =========
  useEffect(() => {
    const unsubscribe = auth().onAuthStateChanged(async (firebaseUser) => {
      console.log('[AuthContext] onAuthStateChanged →', !!firebaseUser, firebaseUser?.uid);

      // se auth está travado, ignora mudança (mas finaliza boot se for a 1ª vez)
      if (authLockRef.current) {
        console.log('[AuthContext] ⚠️ Auth travado - ignorando onAuthStateChanged');
        if (!didBootRef.current) {
          didBootRef.current = true;
          setBooting(false);
        }
        return;
      }

      try {
        if (!firebaseUser) {
          await clearState();
          return;
        }

        const uid = firebaseUser.uid;
        if (!uid) throw new Error('UID vazio após autenticação.');
        setUserId(uid);

        // grava token local apenas se mudou
        if (lastTokenUidRef.current !== uid) {
          lastTokenUidRef.current = uid;
          await AsyncStorage.setItem('userToken', uid);
        }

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
          if (!u) u = await createOrUpdateGoogleUser(firebaseUser);
        }

        if (!u?._id) throw new Error('Documento do usuário sem _id.');

        applyUserToState(u);

        await persistLocalPrefs({
          theme: u.theme,
          language: u.language,
          visibilidade_biblioteca: u.visibilidade_biblioteca,
          notifications: u.notifications,
        });

        userLastFetchedAtRef.current = Date.now();
        setSigned(true);
      } catch (e) {
        console.log('[AuthContext] onAuthStateChanged erro:', e?.message);
        setSigned(!!auth().currentUser);
      } finally {
        if (!didBootRef.current) {
          didBootRef.current = true;
          setBooting(false);
        }
      }
    });

    return unsubscribe;
  }, [
    applyUserToState,
    clearState,
    createOrUpdateGoogleUser,
    fetchUserByFirebaseId,
    persistLocalPrefs,
  ]);

  // ✅ PUSH: registrar token FCM após login (quando já temos Mongo _id)
  useEffect(() => {
    if (!signed) return;
    if (!userMongoId) return;
    if (notifications?.push === false) return;

    // limpa listener anterior (se trocar de usuário, por exemplo)
    try {
      if (pushUnsubRef.current) {
        pushUnsubRef.current();
        pushUnsubRef.current = null;
      }
    } catch {}

    registerPushToken(userMongoId)
      .then((unsub) => {
        pushUnsubRef.current = unsub || null;
        console.log('[Push] ✅ Token registrado para userMongoId:', userMongoId);
      })
      .catch((e) => {
        console.log('[Push] ❌ registerPushToken erro:', e?.message);
      });

    return () => {
      try {
        if (pushUnsubRef.current) {
          pushUnsubRef.current();
          pushUnsubRef.current = null;
        }
      } catch {}
    };
  }, [signed, userMongoId, notifications?.push]);

  // ======== RECOMMENDATIONS =========
  const fetchRecommendations = useCallback(async (mongoId, opts = {}) => {
    const { force = false } = opts;
    if (!mongoId) return null;

    if (recoInFlightRef.current) return null;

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

  useEffect(() => {
    if (!signed || !userMongoId) return;
    fetchRecommendations(userMongoId).catch(() => {});
  }, [signed, userMongoId, fetchRecommendations]);

  // ======== USER REFRESH =========
  const refreshUser = useCallback(
    async (opts = {}) => {
      const { force = false } = opts;

      if (!userId) return null;
      if (userInFlightRef.current) return null;

      const now = Date.now();
      const elapsed = now - (userLastFetchedAtRef.current || 0);

      if (!force && elapsed < USER_FETCH_TTL_MS) return null;

      userInFlightRef.current = true;
      try {
        const u = await fetchUserByFirebaseId(userId);
        if (u) {
          applyUserToState(u);
          setSigned(true);
          userLastFetchedAtRef.current = Date.now();

          await persistLocalPrefs({
            theme: u.theme,
            language: u.language,
            visibilidade_biblioteca: u.visibilidade_biblioteca,
            notifications: u.notifications,
          });

          return u;
        }
        return null;
      } catch (e) {
        console.log('[AuthContext] refreshUser erro:', e?.message);
        return null;
      } finally {
        userInFlightRef.current = false;
      }
    },
    [applyUserToState, fetchUserByFirebaseId, persistLocalPrefs, userId]
  );

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      if (!signed || !userId) return;

      const now = Date.now();
      if (now - lastActiveSyncAtRef.current < ACTIVE_SYNC_TTL_MS) return;
      lastActiveSyncAtRef.current = now;

      refreshUser({ force: false }).catch(() => {});
      if (userMongoId) fetchRecommendations(userMongoId, { force: false }).catch(() => {});
    });

    return () => {
      sub?.remove?.();
    };
  }, [fetchRecommendations, refreshUser, signed, userId, userMongoId]);

  const refreshAll = useCallback(async () => {
    const u = await refreshUser({ force: true });
    if (userMongoId) await fetchRecommendations(userMongoId, { force: true });
    return u;
  }, [fetchRecommendations, refreshUser, userMongoId]);

  // ======== Ações de Login =========
  const signIn = useCallback(async (emailInput, pass) => {
    setBusy(true);
    try {
      console.log('[AuthContext] signIn start', emailInput);
      const cred = await auth().signInWithEmailAndPassword(emailInput.trim(), pass);
      console.log('[AuthContext] signIn OK', cred.user.uid);
      return cred.user;
    } catch (e) {
      console.log('[AuthContext] signIn ERROR', e?.code, e?.message);
      throw e;
    } finally {
      setBusy(false);
    }
  }, []);

  const register = useCallback(async (emailInput, pass) => {
    setBusy(true);
    try {
      console.log('[AuthContext] register start', emailInput);
      const cred = await auth().createUserWithEmailAndPassword(emailInput.trim(), pass);
      console.log('[AuthContext] register OK', cred.user.uid);
      return cred.user;
    } finally {
      setBusy(false);
    }
  }, []);

  const signInWithGoogle = useCallback(async () => {
    setBusy(true);
    try {
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      const { idToken } = await GoogleSignin.signIn();
      if (!idToken) throw new Error('Google idToken ausente.');
      const googleCredential = auth.GoogleAuthProvider.credential(idToken);
      await auth().signInWithCredential(googleCredential);
    } finally {
      setBusy(false);
    }
  }, []);

  const logout = useCallback(async () => {
    setBusy(true);
    try {
      await GoogleSignin.signOut().catch(() => {});
      await auth().signOut();
    } finally {
      await clearState();
      setBusy(false);
    }
  }, [clearState]);

  // ======== UPDATEs =========
  const patchAndApply = useCallback(
    async (partial) => {
      const updated = await patchUser(userMongoId, partial);
      applyUserToState(updated);
      setTimeStamp(String(Date.now()));
      return updated;
    },
    [applyUserToState, patchUser, userMongoId]
  );

  const updateSettings = useCallback(
    async (partial) => {
      const payload = {};
      if (partial.theme !== undefined) payload.theme = partial.theme;
      if (partial.language !== undefined) payload.language = partial.language;
      if (partial.visibilidade_biblioteca !== undefined)
        payload.visibilidade_biblioteca = partial.visibilidade_biblioteca;
      if (partial.notifications !== undefined) payload.notifications = partial.notifications;

      const updated = await patchAndApply(payload);
      await persistLocalPrefs(payload);
      return updated;
    },
    [patchAndApply, persistLocalPrefs]
  );

  const updateProfile = useCallback(
    async (partial) => {
      const allowed = [
        'nome_completo',
        'username',
        'telefone',
        'foto_perfil',
        'endereco',
        'data_nascimento',
        'sobremim',
        'generos_favoritos',
      ];
      const payload = {};
      allowed.forEach((k) => {
        if (partial[k] !== undefined) payload[k] = partial[k];
      });

      const updated = await patchAndApply(payload);
      return updated;
    },
    [patchAndApply]
  );

  const toggleNotification = useCallback(
    async (key) => {
      const next = { ...notifications, [key]: !notifications[key] };
      return updateSettings({ notifications: next });
    },
    [notifications, updateSettings]
  );

  // compat (legacy)
  const refreshUserLegacy = useCallback(async () => {
    if (!userId) return null;
    const u = await fetchUserByFirebaseId(userId);
    if (u) {
      applyUserToState(u);
      setSigned(true);
      userLastFetchedAtRef.current = Date.now();
    }
    return u;
  }, [applyUserToState, fetchUserByFirebaseId, userId]);

  // ======== CONTEXTO =========
  const value = useMemo(
    () => ({
      signed,
      booting,
      // ✅ compat com seu Routes (que usa "loading")
      loading: booting,
      busy,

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

      refreshUser,
      refreshAll,
      refreshUserLegacy,

      signIn,
      register,
      signInWithGoogle,
      logout,
      updateSettings,
      updateProfile,
      toggleNotification,
      setTimeStamp,

      lockAuth,
      unlockAuth,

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

      updateUser: updateProfile,
    }),
    [
      signed,
      booting,
      busy,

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

      refreshUser,
      refreshAll,
      refreshUserLegacy,

      signIn,
      register,
      signInWithGoogle,
      logout,
      updateSettings,
      updateProfile,
      toggleNotification,

      lockAuth,
      unlockAuth,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
