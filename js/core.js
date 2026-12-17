// Cœur de l'app : état, recalcul, sauvegarde. Partagé par tous les écrans.
import { compute } from './engine.js';
import { load, save } from './store.js';

const loaded = load();
export const app = {
  state: loaded.state,
  D: null,
  loadInfo: loaded,
  tab: 'jour',
  ui: {},              // état d'interface éphémère (mois affiché, page ouverte…)
  renderFn: null,
  celebrateFn: null,
};
app.D = compute(app.state);

// Toute modification passe par ici : sauvegarde, recalcul, rendu, célébrations.
export function commit(mutate, opts = {}) {
  const before = app.D;
  mutate(app.state);
  save(app.state);
  app.D = compute(app.state);
  if (!opts.noRender) app.renderFn?.();
  app.celebrateFn?.(before, app.D, opts.from);
}
// Sauvegarde sans recalcul ni rendu (frappe dans le Livre Rouge)
export const saveQuiet = () => save(app.state);
export function replaceState(s) { app.state = s; save(s); app.D = compute(s); app.renderFn?.(); }
export const go = (tab) => { app.D = compute(app.state); app.tab = tab; history.replaceState(null, '', '#' + tab); app.renderFn?.(true); scrollTo({ top: 0 }); };
