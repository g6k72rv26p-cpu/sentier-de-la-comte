// Persistance localStorage + export/import JSON (avec migration des anciennes versions)
import { newState, normalizeState, validateState, dayKey, compute, SCHEMA } from './engine.js';
import { migrateV1 } from './migrate.js';

export const KEY = 'sentier-comte-v1';          // clé historique, conservée
export const BACKUP_KEY = 'sentier-comte-backup-v1';  // copie de la sauvegarde v1
export const backupKey = (v) => `sentier-comte-backup-v${v || 1}`; // une copie par ancienne version

// Transforme n'importe quelle sauvegarde connue en état v2 valide.
export function upgrade(s) {
  if (!s || s.app !== 'sentier-comte') return { error: 'Ce fichier ne vient pas de cette application.' };
  let r;
  if (!s.v || s.v === 1) r = migrateV1(s);
  else {
    const err = validateState(s);
    if (err) return { error: err };
    r = { state: normalizeState(s) };
  }
  // Passage en v3 : les succès déjà mérités par l'historique s'affichent, sans XP (équilibre inchangé)
  if (r.state && (s.v || 1) < 3) r.state.trophiesPre = compute(r.state).trophies.filter((x) => x.day).map((x) => x.t.id);
  return r;
}

export function load() {
  let raw = null;
  try { raw = localStorage.getItem(KEY); } catch {}
  if (!raw) return { state: newState() };
  let s;
  try { s = JSON.parse(raw); } catch { return { state: newState(), warning: 'Sauvegarde illisible : nouveau départ.' }; }
  if (s && s.v !== SCHEMA) {
    // copie de sécurité de l'ancienne version, jamais écrasée
    try { const k = backupKey(s.v); if (!localStorage.getItem(k)) localStorage.setItem(k, raw); } catch {}
  }
  const r = upgrade(s);
  if (r.error) {
    try { localStorage.setItem(BACKUP_KEY + '-erreur', raw); } catch {}
    return { state: newState(), warning: 'Sauvegarde non reconnue (copie gardée) : ' + r.error };
  }
  if (s.v !== SCHEMA) { save(r.state); return { state: r.state, migrated: { from: s.v || 1, report: r.report || null } }; }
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
