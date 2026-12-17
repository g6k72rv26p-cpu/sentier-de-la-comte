// Point d'entrée : navigation, délégation d'événements, célébrations.
import { SKILLS, SKILL, QUESTS, GEAR } from './data.js';
import { RULES, WEEKLY } from './config.js';
import { dayKey, addDays, keyToDate, diffDerived, compute, weekKey, pickWeekly } from './engine.js';
import { requestPersistence, save } from './store.js';
import { app, go } from './core.js';
import { avatarSvg } from './avatar.js';
import { $, esc, animateBars, showModal, toast, floatXp, sparkles, closeSheet } from './ui.js';
import * as sfx from './sfx.js';
import * as jour from './views/jour.js';
import * as cahier from './views/cahier.js';
import * as livre from './views/livre.js';
import * as quetes from './views/quetes.js';
import * as heros from './views/heros.js';
import * as sacoche from './views/sacoche.js';
import * as veillee from './views/veillee.js';
import * as conseil from './views/conseil.js';
import * as carte from './views/carte.js';
import * as succes from './views/succes.js';
import { STOPS } from './map.js';
import { challengeTitle } from './views/jour.js';

const VIEWS = { jour, cahier, livre, quetes, heros, sacoche, succes };
const ACTIONS = Object.assign({}, ...Object.values(VIEWS).map((v) => v.actions), veillee.actions, conseil.actions, carte.actions);

const initial = location.hash.slice(1);
app.tab = VIEWS[initial] ? initial : 'jour';
sfx.setSound(app.state.settings.sound);

// ---------------------------------------------------------------- rendu
function render(enter = false) {
  const D = app.D;
  document.querySelectorAll('.tabbar button').forEach((b) => b.setAttribute('aria-current', b.dataset.tab === app.tab ? 'page' : 'false'));
  const bd = $('#badDayBtn');
  if (bd) { bd.classList.toggle('on', D.badDay); bd.textContent = D.badDay ? '☀️ Jour normal' : '🌧️ Mauvais jour'; }
  const v = $('#view');
  v.classList.toggle('enter', enter);
  v.innerHTML = VIEWS[app.tab].view();
  animateBars(v);
  VIEWS[app.tab].mounted?.(v);
}
app.renderFn = render;

// ---------------------------------------------------------------- célébrations
function celebrate(before, after, from) {
  const d = diffDerived(before, after);
  if (d.xp > 0) { sfx.play('xp'); if (from) floatXp(`+${d.xp} XP`, from); }
  for (const sk of SKILLS) {
    if (!before.skills[sk.id].ready && after.skills[sk.id].ready) {
      toast(`✦ ${sk.name} est prête à monter ! Il faut ${RULES.gateDays} jours réguliers sur 7 (tu en as ${after.gate.count}). Pas de raccourci : c’est ce qui protège tes genoux.`);
    }
  }
  if (after.streak.inn > before.streak.inn && after.today === before.today) toast('🛏️ Une nuit à l’auberge gagnée ! Elle protégera ta série un jour de fatigue.', 'warm');
  for (const x of d.challengesDone) toast(`🗺️ Défi relevé : ${challengeTitle(x.ch)} (+${WEEKLY.bonusXp} XP)`, 'warm');
  const lines = [];
  for (const u of d.levelUps) lines.push(`${SKILL[u.skill].icon} <b>${SKILL[u.skill].name}</b> passe au niveau ${u.level}`);
  if (d.courseUp && !d.questDone.includes('course')) lines.push(`🥾 Étape franchie : <b>${esc(QUESTS.course.stages[d.courseUp - 1].label)}</b><br><span class="small muted">Prochaine : ${esc(QUESTS.course.stages[d.courseUp]?.label || '')}</span>`);
  for (const q of d.questDone) lines.push(`🗺️ Quête accomplie : <b>${QUESTS[q].title}</b>`);
  for (const x of d.chapterDone) lines.push(x.q.enemy ? `⚔️ <b>${esc(x.q.enemy)}</b> est vaincu !` : `📖 Quête de chapitre : <b>${esc(x.q.title)}</b>`);
  for (const i of d.newStops) lines.push(`🗺️ Nouvelle étape : <b>${esc(STOPS[i].name)}</b><br><span class="small">${esc(STOPS[i].desc)}</span>`);
  for (const x of d.newTrophies) lines.push(`<span class="trophy-pop">${x.t.icon}</span><br>🏆 Succès : <b>${esc(x.t.name)}</b><br><span class="small muted">${esc(x.t.desc)}${x.xp ? ` · +${x.xp} XP` : ''}</span>`);
  for (const g of d.newGear) lines.push(`🎒 Nouvel équipement : <b>${GEAR.find((x) => x.id === g).name}</b>`);
  if (!lines.length && !d.rankUp) return;
  sfx.play('level');
  sparkles();
  showModal(`
    ${d.rankUp ? `<div class="muted cinzel">Nouveau rang</div><h2>Tu deviens ${d.rankUp.name} !</h2>` : d.levelUps.length ? '<h2>Niveau supérieur !</h2>' : d.newTrophies.length && lines.length === d.newTrophies.length ? '<h2>Succès débloqué !</h2>' : d.newStops.length ? '<h2>Le voyage avance !</h2>' : '<h2>Victoire !</h2>'}
    ${d.newTrophies.length && !d.levelUps.length && !d.rankUp ? '' : `<div>${avatarSvg(after, { big: true })}</div>`}
    ${lines.map((l) => `<p style="margin:6px 0">${l}</p>`).join('')}`);
}
app.celebrateFn = celebrate;

// ---------------------------------------------------------------- moments particuliers au démarrage
const NEWS = 'Nouveautés : 🕯️ Veillée contre les envies · 🛡️ euros économisés saisis · 🌗 énergie du jour · 🌊 le Gué, ton jour de repos planifié · 🥾 plan de reprise de la course · 🌿 Conseil du dimanche · 🗺️ la carte de tes pas · 📈 courbes · 🏆 succès.';
function startupMoments() {
  const { migrated, warning } = app.loadInfo;
  if (warning) { toast('⚠️ ' + warning); return; }
  if (migrated) {
    const L = app.state.legacy, D = app.D;
    const fromV1 = migrated.from === 1;
    showModal(`<div class="big">📜</div><h2>Nouvelle édition du Sentier</h2>
      <p>Ta progression est intacte : niveau global ${D.globalLevel}, ${D.totalXp} XP, série de ${D.streak.current} j${fromV1 && L?.nageXp ? `, et les ${L.nageXp} XP de Nage ont rejoint l’Endurance` : ''}.</p>
      <p class="small">${NEWS}</p>`, 'Découvrir');
    return;
  }
  maybeRecap();
}
function maybeRecap() {
  const D = app.D, s = app.state;
  const now = new Date();
  const cur = D.weekCur?.wk;
  if (!cur) return;
  if (keyToDate(D.today).getDay() === 0 && now.getHours() >= WEEKLY.recapFromHour && !s.recapSeen[cur]) return quetes.showRecap(cur);
  const prev = D.weekly.at(-2);
  if (prev && prev.ended && !s.recapSeen[prev.wk]) return quetes.showRecap(prev.wk);
}

// Fige le tirage des défis de la semaine (et enregistre un état tout neuf)
function ensureWeek() {
  const s = app.state, wk = weekKey(app.D.today);
  if (!s.weeks[wk]) { s.weeks[wk] = { ids: pickWeekly(s.seed, wk) }; save(s); app.D = compute(s); }
}

function refreshDay() {
  if (dayKey() !== app.D.today) { app.D = compute(app.state); ensureWeek(); app.ui.showFull = false; render(); maybeRecap(); }
}

// ---------------------------------------------------------------- événements
document.addEventListener('click', (ev) => {
  const tabBtn = ev.target.closest(".tabbar [data-tab]");
  if (tabBtn) { closeSheet(); go(tabBtn.dataset.tab); return; }
  const el = ev.target.closest('[data-action]');
  if (!el || el.disabled) return;
  const a = el.dataset.action;
  if (a === 'close-sheet') return closeSheet();
  if (a === 'close-modal') { $('#modal').hidden = true; return; }
  if (a === 'settings') { closeSheet(); return go('sacoche'); }
  ACTIONS[a]?.(el, ev);
});
document.addEventListener('submit', (ev) => {
  const f = ev.target.closest('[data-form]');
  if (!f) return;
  ev.preventDefault();
  ACTIONS['form:' + f.dataset.form]?.(f, ev);
});
document.addEventListener('input', (ev) => {
  const el = ev.target.closest('[data-input]');
  if (el) ACTIONS['input:' + el.dataset.input]?.(el, ev);
});
document.addEventListener('change', (ev) => {
  const el = ev.target;
  if (el.id) ACTIONS['change:' + el.id]?.(el, ev);
  if (el.dataset?.change) ACTIONS['change:' + el.dataset.change]?.(el, ev);
});
document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshDay(); });
setInterval(refreshDay, 60e3);

ensureWeek();
render(true);
startupMoments();
requestPersistence();

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  const hadController = !!navigator.serviceWorker.controller;
  addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch((e) => console.warn('SW', e)));
  // Une nouvelle version vient de s'installer : on propose de recharger (jamais de force)
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) return;
    const t = document.createElement('button');
    t.className = 'toast update';
    t.textContent = '✨ Nouvelle version du Sentier prête · toucher pour l’ouvrir';
    t.onclick = () => location.reload();
    $('#toasts').appendChild(t);
  });
}

// Accès pour les tests
window.__sentier = { get state() { return app.state; }, get derived() { return app.D; }, app };
