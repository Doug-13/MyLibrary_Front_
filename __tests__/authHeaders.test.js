// Testa se o token do Firebase vai em todas as chamadas para a API (fetch e axios).
jest.mock('../src/config/api', () => ({ API_BASE_URL: 'https://api.test' }));

const mockUser = { uid: 'u1' };
const mockGetIdToken = jest.fn();
jest.mock('@react-native-firebase/app', () => ({ getApp: () => ({}) }));
jest.mock('@react-native-firebase/auth', () => ({
  getAuth: () => ({
    get currentUser() {
      return global.__signedIn ? mockUser : null;
    },
  }),
  getIdToken: (...args) => mockGetIdToken(...args),
}));

const originalFetch = jest.fn(async () => ({ ok: true, status: 200 }));
global.fetch = originalFetch;

const { installAuthHeaders, attachAuth } = require('../src/service/api/authHeaders');
installAuthHeaders();

beforeEach(() => {
  originalFetch.mockClear();
  mockGetIdToken.mockReset().mockResolvedValue('TOKEN1');
  global.__signedIn = true;
});

const sentAuth = () => {
  const init = originalFetch.mock.calls[0][1] || {};
  return init.headers ? new Headers(init.headers).get('Authorization') : null;
};

test('fetch para a API leva o token', async () => {
  await fetch('https://api.test/books/1', { method: 'GET', headers: { 'Content-Type': 'application/json' } });
  expect(sentAuth()).toBe('Bearer TOKEN1');
});

test('fetch para outro site (Google Books) não leva o token', async () => {
  await fetch('https://www.googleapis.com/books/v1/volumes?q=x');
  expect(sentAuth()).toBeNull();
});

test('sem login, fetch segue sem token', async () => {
  global.__signedIn = false;
  await fetch('https://api.test/users/register', { method: 'POST' });
  expect(sentAuth()).toBeNull();
});

test('axios: interceptor coloca o token e renova uma vez em 401', async () => {
  const axios = require('axios');
  const calls = [];
  const inst = attachAuth(
    axios.create({
      baseURL: 'https://api.test',
      adapter: async (config) => {
        calls.push(config.headers.Authorization);
        if (calls.length === 1) {
          const err = new Error('401');
          err.config = config;
          err.response = { status: 401 };
          throw err;
        }
        return { data: 'ok', status: 200, statusText: 'OK', headers: {}, config };
      },
    }),
  );
  mockGetIdToken.mockImplementation(async (_u, force) => (force ? 'TOKEN2' : 'TOKEN1'));
  const res = await inst.get('/users/id/1');
  expect(res.data).toBe('ok');
  expect(calls).toEqual(['Bearer TOKEN1', 'Bearer TOKEN2']);
});

test('cabeçalho "Bearer undefined" de telas antigas é trocado pelo token real', async () => {
  await fetch('https://api.test/communities/1', { headers: { Authorization: 'Bearer undefined' } });
  expect(sentAuth()).toBe('Bearer TOKEN1');
});

test('sem login, "Bearer undefined" é removido em vez de ir para a API', async () => {
  global.__signedIn = false;
  await fetch('https://api.test/communities/1', { headers: { Authorization: 'Bearer undefined' } });
  expect(sentAuth()).toBeNull();
});
