// Persistance localStorage + export/import JSON (avec migration des anciennes versions)
import { newState, normalizeState, validateState, dayKey, SCHEMA } from './engine.js';
import { migrateV1 } from './migrate.js';

export const KEY = 'sentier-comte-v1';          // clé historique, conservée
export const BACKUP_KEY = 'sentier-comte-backup-v1';

// Transforme n'importe quelle sauvegarde connue en état v2 valide.
export function upgrade(s) {
  if (!s || s.app !== 'sentier-comte') return { error: 'Ce fichier ne vient pas de cette application.' };
  if (!s.v || s.v === 1) return migrateV1(s);
  const err = validateState(s);
  if (err) return { error: err };
  return { state: normalizeState(s) };
}

export function load() {
  let raw = null;
  try { raw = localStorage.getItem(KEY); } catch {}
  if (!raw) return { state: newState() };
  let s;
  try { s = JSON.parse(raw); } catch { return { state: newState(), warning: 'Sauvegarde illisible : nouveau départ.' }; }
  if (s && s.v !== SCHEMA) {
    // copie de sécurité de l'ancienne version, jamais écrasée
    try { if (!localStorage.getItem(BACKUP_KEY)) localStorage.setItem(BACKUP_KEY, raw); } catch {}
  }
  const r = upgrade(s);
  if (r.error) {
    try { localStorage.setItem(BACKUP_KEY + '-erreur', raw); } catch {}
    return { state: newState(), warning: 'Sauvegarde non reconnue (copie gardée) : ' + r.error };
  }
  if (s.v !== SCHEMA) { save(r.state); return { state: r.state, migrated: r.report || true }; }
  return { state: r.state };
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
  if (s && typeof s === 'object') delete s.exportedAt;
  return upgrade(s);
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
