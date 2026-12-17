// Persistance localStorage + export/import JSON
import { newState, normalizeState, validateState, dayKey } from './engine.js';

const KEY = 'sentier-comte-v1';

export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw);
      if (!validateState(s)) return normalizeState(s);
    }
  } catch (e) { console.warn('Lecture impossible', e); }
  return newState();
}

export function save(state) {
  try { localStorage.setItem(KEY, JSON.stringify(state)); return true; }
  catch (e) { console.warn('Sauvegarde impossible', e); return false; }
}

export function exportJson(state) {
  return JSON.stringify({ ...state, exportedAt: new Date().toISOString() }, null, 2);
}

export function parseImport(text) {
  let s;
  try { s = JSON.parse(text); } catch { return { error: 'Ce fichier n’est pas un JSON valide.' }; }
  const err = validateState(s);
  if (err) return { error: err };
  const { exportedAt, ...rest } = s;
  return { state: normalizeState(rest) };
}

// Partage le fichier (iOS : « Enregistrer dans Fichiers ») ou le télécharge.
export async function shareOrDownload(state) {
  const name = `sentier-sauvegarde-${dayKey()}.json`;
  const blob = new Blob([exportJson(state)], { type: 'application/json' });
  const file = new File([blob], name, { type: 'application/json' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'Sauvegarde Sentier' }); return 'shared'; }
    catch (e) { if (e.name === 'AbortError') return 'aborted'; }
  }
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  return 'downloaded';
}

export async function requestPersistence() {
  try { if (navigator.storage?.persist) return await navigator.storage.persist(); } catch {}
  return false;
}
