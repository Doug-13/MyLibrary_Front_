// src/config/googleBooks.js
// O Google Books sem chave usa uma cota anônima compartilhada que vive estourando (HTTP 429),
// e aí a busca só mostra resultados do OpenLibrary. Com a chave, a cota passa a ser a do nosso projeto.
// A chave fica em src/config/secrets.js (fora do git). Veja secrets.example.js.
import { GOOGLE_BOOKS_API_KEY } from './secrets';

const KEY = String(GOOGLE_BOOKS_API_KEY || '').trim();

if (__DEV__ && !KEY) {
  console.warn('[GoogleBooks] GOOGLE_BOOKS_API_KEY vazia: a busca pode falhar com 429.');
}

/** Acrescenta ?key=... nas URLs do Google Books (não mexe em outras URLs). */
export const withGoogleBooksKey = (url) => {
  if (!url || !KEY) return url;
  const s = String(url);
  if (!/googleapis\.com\/books\//i.test(s) || /[?&]key=/.test(s)) return s;
  return `${s}${s.includes('?') ? '&' : '?'}key=${encodeURIComponent(KEY)}`;
};
