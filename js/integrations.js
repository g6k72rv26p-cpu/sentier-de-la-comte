// ============================================================
//  Points d'entrée pour de futures intégrations (NON BRANCHÉS).
//
//  Raccourci iPhone (app Raccourcis) prévu :
//    1. « Rechercher des échantillons de santé » → Nombre de pas, aujourd'hui, somme
//    2. « Ouvrir l'URL » → https://<ton-site>/?pas=[Pas]&date=AAAA-MM-JJ
//  Pour l'activer plus tard : dans app.js, au démarrage, appeler
//    const req = stepsFromUrl(location.href);
//    if (req) commit((s) => applySteps(s, req));
//  puis nettoyer l'URL avec history.replaceState.
// ============================================================
import { STEPS } from './config.js';
import { dayKey } from './engine.js';

export function stepsFromUrl(href) {
  let u; try { u = new URL(href); } catch { return null; }
  const raw = u.searchParams.get('pas');
  if (raw === null) return null;
  const steps = Math.round(Number(String(raw).replace(/\s/g, '')));
  if (!Number.isFinite(steps) || steps < 0 || steps > STEPS.maxInput) return null;
  const date = u.searchParams.get('date');
  return { steps, date: /^\d{4}-\d\d-\d\d$/.test(date || '') ? date : dayKey(), source: 'raccourci' };
}

// Mutation unique utilisée par la saisie manuelle ET (plus tard) par le raccourci.
export function applySteps(state, { steps, date, source = 'manuel' }) {
  const n = Math.max(0, Math.min(STEPS.maxInput, Math.round(Number(steps) || 0)));
  if (!n) { delete state.steps[date]; return; }
  state.steps[date] = { n, ts: state.steps[date]?.ts || Date.now(), src: source };
}
