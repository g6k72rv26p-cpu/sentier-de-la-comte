// Conseil d'Elrond : bilan de 2 minutes le dimanche soir.
// Récap chiffré de la semaine, puis trois questions : ce qui a marché, ce qui a coincé, un seul ajustement.
import { ADJUST_IDEAS } from '../data.js';
import { ELROND } from '../config.js';
import { addDays, weekKey, weekStats, keyToDate } from '../engine.js';
import { app, commit } from '../core.js';
import { $, esc, num, euro, fmtDay, fmtDur, openSheet, closeSheet } from '../ui.js';
import * as sfx from '../sfx.js';

const S = () => app.state;
const D = () => app.D;
const short = (k) => keyToDate(k).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
const idea = (t) => t.replace('{bedtime}', (S().settings.bedtime || '23:00').replace(/:00$/, 'h').replace(':', 'h'));

// Semaine dont le Conseil peut être tenu maintenant (dimanche soir, ou lundi en rattrapage)
export function councilDue(now = new Date()) {
  const today = D().today, dow = keyToDate(today).getDay();
  let wk = null;
  if (dow === 0 && (now.getHours() >= ELROND.fromHour || now.getHours() < 4)) wk = weekKey(today);
  else if (dow === 1) wk = addDays(weekKey(today), -7);
  if (!wk || S().councils[wk] || wk < weekKey(S().createdAt)) return null;
  return wk;
}

// Bandeau en haut de l'écran Jour
export function adjustBanner() {
  const a = D().adjust;
  if (!a) return '';
  return `<section class="card adjust"><span class="leaf">🌿</span><div><div class="small muted">Mon ajustement de la semaine</div><b>${esc(a.text)}</b></div></section>`;
}
export function councilCard() {
  const wk = councilDue();
  if (!wk) return '';
  return `<button class="card linkcard council-card" data-action="council" data-wk="${wk}">
    <div class="row between"><b class="cinzel">🌿 Le Conseil d’Elrond</b><span class="chip">2 min</span></div>
    <div class="small muted">La semaine du ${short(wk)} se referme. Assieds-toi un moment : trois questions, un seul ajustement.</div>
  </button>`;
}

export function statsHtml(st) {
  const hp = st.possible ? Math.round((st.checks / st.possible) * 100) : null;
  return `<div class="recap-grid">
    <div><b>${st.xp}</b><span>XP gagnée</span></div>
    <div><b>${st.avgSteps != null ? num(st.avgSteps) : '–'}</b><span>pas en moyenne${st.stepDays ? ` (${st.stepDays} j notés)` : ''}</span></div>
    <div><b>${st.possible ? `${st.checks}/${st.possible}` : '–'}</b><span>cases du Cahier${hp != null ? ` · ${hp} %` : ''}</span></div>
    <div><b>${st.avgSleep != null ? fmtDur(st.avgSleep) : '–'}</b><span>de sommeil en moyenne${st.sleepN ? ` (${st.sleepN} nuits)` : ''}</span></div>
    <div><b>${st.valid}/7</b><span>jours validés</span></div>
    <div><b>${euro(st.euros)}</b><span>économisés</span></div>
  </div>`;
}

let council = null;
const QUESTIONS = [
  { key: 'worked', q: 'Qu’est-ce qui a marché cette semaine ?', ph: 'Même une petite chose : une marche, une soirée sans commande, un coucher à l’heure…' },
  { key: 'stuck', q: 'Qu’est-ce qui a coincé ?', ph: 'Sans te juger : un moment, une situation, une fatigue… On observe, c’est tout.' },
  { key: 'adjust', q: 'Un seul ajustement pour la semaine qui vient', ph: 'Une seule chose, petite et concrète.' },
];

function draw() {
  const { wk, step, a } = council;
  if (step === 0) {
    const st = weekStats(S(), D(), wk);
    openSheet(`<div class="council">
      <div class="center"><div class="muted cinzel">Le Conseil d’Elrond</div><h2>Semaine du ${short(wk)} au ${short(addDays(wk, 6))}</h2></div>
      ${statsHtml(st)}
      <p class="small muted center">Des chiffres pour s’orienter, pas pour se juger.</p>
      <button class="btn" data-action="council-next">Ouvrir le Conseil</button>
    </div>`, { onClose: () => { council = null; } });
    return;
  }
  const q = QUESTIONS[step - 1];
  const dots = QUESTIONS.map((_, i) => `<i class="${i < step ? 'on' : ''}"></i>`).join('');
  const ideas = q.key === 'adjust' ? `<div class="ideas">${ADJUST_IDEAS.map((t) => `<button type="button" class="chip" data-action="council-idea">${esc(idea(t))}</button>`).join('')}</div>` : '';
  const field = q.key === 'adjust'
    ? `<input name="v" maxlength="90" placeholder="${esc(q.ph)}" value="${esc(a[q.key] || '')}" autocomplete="off">`
    : `<textarea name="v" rows="4" placeholder="${esc(q.ph)}">${esc(a[q.key] || '')}</textarea>`;
  openSheet(`<form class="council" data-form="council">
    <div class="steps">${dots}</div>
    <div class="q">${q.q}</div>
    ${field}${ideas}
    <button class="btn" type="submit">${step === QUESTIONS.length ? 'Clore le Conseil' : 'Suivant'}</button>
    ${step < QUESTIONS.length ? '<button type="submit" class="linklike small" name="skip" value="1">Passer</button>' : ''}
  </form>`, { onClose: () => { council = null; } });
  setTimeout(() => $('#sheetBody [name=v]')?.focus(), 250);
}

function finish() {
  const { wk, a } = council;
  const st = weekStats(S(), D(), wk);
  const day = D().today;
  const r = { left: innerWidth / 2 - 20, top: innerHeight / 2, width: 40, height: 0 };
  council = null;
  commit((s) => {
    s.councils[wk] = { day, ts: Date.now(), worked: (a.worked || '').trim(), stuck: (a.stuck || '').trim(), adjust: (a.adjust || '').trim(),
      stats: { xp: st.xp, avgSteps: st.avgSteps, checks: st.checks, possible: st.possible, avgSleep: st.avgSleep, valid: st.valid } };
  }, { from: r });
  sfx.play('level');
  const adj = (a.adjust || '').trim();
  openSheet(`<div class="center">
    <div style="font-size:46px">🌿</div>
    <div class="q">Le Conseil est clos</div>
    ${adj ? `<p>Ton ajustement pour la semaine :</p><p class="quote">« ${esc(adj)} »</p><p class="small muted">Il restera en haut de l’écran Jour pendant ${ELROND.showDays} jours.</p>` : '<p>Pas d’ajustement cette fois : la route continue telle qu’elle est.</p>'}
    <button class="btn" data-action="close-sheet">Bonne semaine, voyageur</button>
  </div>`);
}

// Historique des Conseils (affiché dans le Livre Rouge)
export function councilHistory() {
  const list = Object.entries(S().councils).filter(([, c]) => c).sort((x, y) => (x[0] < y[0] ? 1 : -1));
  if (!list.length) return '';
  return `<section class="card">
    <h2>🌿 Conseils d’Elrond <small>· ${list.length}</small></h2>
    <ul class="councils">${list.map(([wk, c]) => `<li><details><summary><b>Semaine du ${short(wk)}</b>${c.adjust ? `<span>« ${esc(c.adjust)} »</span>` : ''}</summary>
      ${c.worked ? `<p><b>A marché :</b> ${esc(c.worked)}</p>` : ''}
      ${c.stuck ? `<p><b>A coincé :</b> ${esc(c.stuck)}</p>` : ''}
      ${c.stats ? `<p class="small muted">${c.stats.xp} XP · ${c.stats.avgSteps != null ? num(c.stats.avgSteps) + ' pas/j' : 'pas non notés'} · Cahier ${c.stats.checks}/${c.stats.possible} · sommeil ${c.stats.avgSleep != null ? fmtDur(c.stats.avgSleep) : '–'}</p>` : ''}
      <p class="small muted">Tenu le ${fmtDay(c.day)}</p></details></li>`).join('')}</ul>
  </section>`;
}

export const actions = {
  council: (el) => { $('#modal').hidden = true; council = { wk: el.dataset.wk || councilDue(), step: 0, a: {} }; if (council.wk) draw(); },
  'council-next': () => { council.step = 1; draw(); },
  'council-idea': (el) => { const i = $('#sheetBody [name=v]'); if (i) { i.value = el.textContent; i.focus(); } },
  'form:council': (form, ev) => {
    if (!council) return closeSheet();
    const q = QUESTIONS[council.step - 1];
    const skip = ev.submitter?.name === 'skip';
    council.a[q.key] = skip ? '' : String(new FormData(form).get('v') || '');
    if (council.step >= QUESTIONS.length) return finish();
    council.step++;
    draw();
  },
};
