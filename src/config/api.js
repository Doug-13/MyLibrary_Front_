// src/config/api.js
// Em desenvolvimento (Metro / debug) usa o back local; no build de release usa o Render.
// Assim não tem como publicar na Play Store apontando para o IP da sua rede.

const LOCAL_API = 'http://192.168.1.109:3000'; // troque pelo IP do seu PC na rede
const PROD_API = 'https://mylibrary-back-1.onrender.com';

// Para testar o back de produção rodando em debug, mude para true temporariamente.
const FORCE_PROD_IN_DEV = false;

export const API_BASE_URL = __DEV__ && !FORCE_PROD_IN_DEV ? LOCAL_API : PROD_API;

if (__DEV__) console.log('[API] usando', API_BASE_URL);
