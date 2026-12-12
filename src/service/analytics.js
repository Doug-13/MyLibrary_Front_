// src/service/analytics.js
//
// Eventos de funil para medir retenção no Firebase Analytics
// (Console do Firebase > Analytics > Events). Nunca derruba o app: qualquer
// erro do SDK é ignorado.
import { getApp } from '@react-native-firebase/app';
import { getAnalytics, logEvent } from '@react-native-firebase/analytics';

let analytics = null;
function instance() {
  if (analytics) return analytics;
  try {
    analytics = getAnalytics(getApp());
  } catch {
    analytics = null;
  }
  return analytics;
}

/** track('reco_quero_ler', { origin: 'community' }) */
export function track(name, params = {}) {
  try {
    const a = instance();
    if (!a) return;
    // Analytics aceita só string/número; corta valores longos
    const clean = {};
    Object.entries(params || {}).forEach(([k, v]) => {
      if (v === undefined || v === null) return;
      clean[k] = typeof v === 'number' ? v : String(v).slice(0, 100);
    });
    logEvent(a, name, clean).catch(() => {});
  } catch {}
}
