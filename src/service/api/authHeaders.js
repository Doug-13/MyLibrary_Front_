// src/service/api/authHeaders.js
//
// Coloca "Authorization: Bearer <ID token do Firebase>" em TODA chamada para a API,
// tanto via axios quanto via fetch, sem precisar mexer em cada tela.
// O Firebase guarda o token em cache e renova sozinho quando expira (1h).
//
// Importado uma vez no index.js.

import axios from 'axios';
import { getApp } from '@react-native-firebase/app';
import { getAuth, getIdToken } from '@react-native-firebase/auth';
import { API_BASE_URL } from '../../config/api';

const auth = getAuth(getApp());

async function currentToken() {
  const user = auth.currentUser;
  if (!user) return null;
  try {
    return await getIdToken(user);
  } catch (e) {
    console.warn('[auth] não foi possível obter o ID token', e?.message);
    return null;
  }
}

// Algumas telas montam "Bearer ${userToken}" com userToken vazio/undefined.
// Um cabeçalho assim faria a API responder 401, então ele é descartado.
const isBogusAuth = (v) => typeof v === 'string' && /^Bearer\s*(undefined|null)?\s*$/i.test(v.trim());

function isApiUrl(url = '', baseURL = '') {
  const full = /^https?:\/\//i.test(url) ? url : `${baseURL || ''}${url}`;
  return full.startsWith(API_BASE_URL);
}

/** Aplica o interceptor em uma instância do axios (a padrão já é tratada abaixo). */
export function attachAuth(instance) {
  instance.interceptors.request.use(async (config) => {
    // Na repetição após 401 o token novo já foi colocado: não sobrescrever.
    if (!config.__retried && isApiUrl(config.url, config.baseURL ?? instance.defaults.baseURL)) {
      const token = await currentToken();
      config.headers = config.headers || {};
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      } else if (isBogusAuth(config.headers.Authorization)) {
        delete config.headers.Authorization;
      }
    }
    return config;
  });

  // Token rejeitado (ex.: expirou no meio): força renovação e tenta 1 vez de novo.
  instance.interceptors.response.use(undefined, async (error) => {
    const cfg = error?.config;
    if (error?.response?.status === 401 && cfg && !cfg.__retried && auth.currentUser) {
      cfg.__retried = true;
      const fresh = await getIdToken(auth.currentUser, true).catch(() => null);
      if (fresh) {
        cfg.headers.Authorization = `Bearer ${fresh}`;
        return instance(cfg);
      }
    }
    return Promise.reject(error);
  });
  return instance;
}

let installed = false;

export function installAuthHeaders() {
  if (installed) return;
  installed = true;

  attachAuth(axios);

  const originalFetch = global.fetch;
  global.fetch = async (input, init = {}) => {
    const url = typeof input === 'string' ? input : input?.url;
    if (!url || !isApiUrl(url)) return originalFetch(input, init);

    const token = await currentToken();
    const headers = new Headers(init.headers || (typeof input === 'object' ? input.headers : undefined));
    if (isBogusAuth(headers.get('Authorization'))) headers.delete('Authorization');
    if (token && !headers.has('Authorization')) headers.set('Authorization', `Bearer ${token}`);
    return originalFetch(input, { ...init, headers });
  };
}
