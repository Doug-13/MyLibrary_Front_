// src/config/api.js
// Por padrão o app (debug e release) usa o back do Render, que acessa o banco de produção.
// O build de release SEMPRE usa o Render, então não tem como publicar na Play Store
// apontando para o IP da sua rede.

const LOCAL_API = 'http://192.168.1.109:3000'; // troque pelo IP do seu PC na rede
const PROD_API = 'https://mylibrary-back-1.onrender.com';

// Para testar o back rodando no seu PC (npm run start:dev), mude para true temporariamente.
const USE_LOCAL_API_IN_DEV = false;

export const API_BASE_URL = __DEV__ && USE_LOCAL_API_IN_DEV ? LOCAL_API : PROD_API;

if (__DEV__) console.log('[API] usando', API_BASE_URL);
