// src/service/storage/fileStorage.js
//
// Envio de arquivos (capas, fotos de perfil, capas de comunidade e PDFs) para o
// Cloudflare R2. A API devolve uma URL assinada e o arquivo vai direto do
// celular para o R2, sem passar pelo servidor.
//
// kind: 'book-cover' | 'profile' | 'community-cover' | 'book-pdf'

import axios from 'axios';
import ReactNativeBlobUtil from 'react-native-blob-util';
import { API_BASE_URL } from '../../config/api';

const IMAGE_TYPES = { png: 'image/png', webp: 'image/webp', jpg: 'image/jpeg', jpeg: 'image/jpeg' };

export const isRemoteUrl = (v) => typeof v === 'string' && /^https?:\/\//i.test(v);

/** Tipo da imagem pela extensão do arquivo (o recorte do picker gera JPEG). */
export function guessImageType(path = '') {
  const ext = String(path).split('?')[0].split('.').pop().toLowerCase();
  return IMAGE_TYPES[ext] || 'image/jpeg';
}

/** Caminho que o react-native-blob-util entende: sem "file://" e sem %20 etc. content:// fica como está. */
function toNativePath(uri) {
  if (!uri.startsWith('file://')) return uri;
  const raw = uri.slice('file://'.length);
  try {
    return decodeURI(raw);
  } catch {
    return raw;
  }
}

/**
 * Envia um arquivo local e devolve { url, key }.
 * onProgress(enviado, total) é opcional.
 */
export async function uploadFile({ kind, localUri, contentType, onProgress, timeoutMs = 120000 }) {
  if (!localUri) throw new Error('Arquivo não informado');
  const type = contentType || (kind === 'book-pdf' ? 'application/pdf' : guessImageType(localUri));

  const { data } = await axios.post(`${API_BASE_URL}/storage/upload-url`, { kind, contentType: type });

  const task = ReactNativeBlobUtil.config({ timeout: timeoutMs }).fetch(
    'PUT',
    data.uploadUrl,
    { 'Content-Type': type },
    ReactNativeBlobUtil.wrap(toNativePath(localUri)),
  );
  if (onProgress) task.uploadProgress({ interval: 250 }, (sent, total) => onProgress(Number(sent), Number(total)));

  const res = await task;
  const status = res.info().status;
  if (status < 200 || status >= 300) {
    throw new Error(`Falha ao enviar o arquivo (HTTP ${status})`);
  }
  return { url: data.publicUrl, key: data.key };
}

/** Envia a imagem se ela for local; se já for uma URL, devolve a própria URL. */
export async function uploadImageIfLocal(kind, pathOrUrl) {
  if (!pathOrUrl) return null;
  if (isRemoteUrl(pathOrUrl)) return pathOrUrl;
  const uri = pathOrUrl.startsWith('/') ? `file://${pathOrUrl}` : pathOrUrl;
  const { url } = await uploadFile({ kind, localUri: uri });
  return url;
}

/**
 * Apaga um arquivo do usuário (URL pública ou chave do R2). Nunca lança erro:
 * se falhar, o arquivo só fica órfão. URLs antigas do Firebase são ignoradas pela API.
 */
export async function deleteFile(urlOrKey) {
  if (!urlOrKey) return;
  try {
    await axios.post(`${API_BASE_URL}/storage/delete`, { url: urlOrKey });
  } catch (e) {
    if (__DEV__) console.warn('[storage] não foi possível apagar', e?.message);
  }
}
