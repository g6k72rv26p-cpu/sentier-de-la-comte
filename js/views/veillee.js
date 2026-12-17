// Écran Jour, suite : Veillée (envie), « J'ai résisté à Uber Eats », énergie du jour, le Gué.
import { SKILL, VEILLEE_ACTIONS, VEILLEE_MSGS, ENERGY_LEVELS } from '../data.js';
import { VEILLEE, ENERGY, GUE } from '../config.js';
import { addDays, weekKey, uid } from '../engine.js';
import { app, commit } from '../core.js';
import { $, esc, euro, fmtDay, dateOf, openSheet, closeSheet, sheetOpen, toast } from '../ui.js';
import * as sfx from '../sfx.js';

const S = () => app.state;
const D = () => app.D;
const DUR = () => VEILLEE.minutes * 60e3;
const left = () => { const v = S().veillee; return v ? Math.max(0, v.start + DUR() - Date.now()) : 0; };
const mmss = (ms) => { const s = Math.ceil(ms / 1000); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
const ACTION = Object.fromEntries(VEILLEE_ACTIONS.map((a) => [a.id, a]));

// ---------------------------------------------------------------- boutons toujours visibles
export function quickRow() {
  const d = D(), v = S().veillee;
  const running = v ? `<button class="card veillee-run" data-action="veillee">
      <span class="flame">🕯️</span><span class="t"><b>Veillée en cours</b><small>${esc(ACTION[v.action]?.label || '')}</small></span>
      <span class="timer" data-veillee-timer>${left() ? mmss(left()) : 'Terminée'}</span></button>` : '';
  return `${running}<div class="quick-row">
    ${v ? '' : `<button class="btn veillee-btn" data-action="veillee">🕯️ Veillée<small>Une envie ? 10 min</small></button>`}
    <button class="btn alt" data-action="uber-resist">🛡️ J’ai résisté<small>à Uber Eats</small></button>
  </div>
  <p class="small muted center counters">✨ ${d.cravings} envie${d.cravings > 1 ? 's' : ''} surmontée${d.cravings > 1 ? 's' : ''} · 💰 ${euro(d.treasure.earned)} économisés</p>`;
}

// ---------------------------------------------------------------- Veillée
function drawVeillee() {
  const v = S().veillee;
  if (!v) {
    openSheet(`<h2>🕯️ La Veillée</h2>
      <p>Une envie de commander ou de grignoter ? On allume une bougie et on attend <b>${VEILLEE.minutes} minutes</b> ensemble. Choisis une petite chose à faire pendant ce temps :</p>
      <div class="acts">${VEILLEE_ACTIONS.map((a) => `<button class="act" data-action="veillee-start" data-a="${a.id}"><span style="font-size:22px">${a.icon}</span><span class="t">${esc(a.label)}<small>${esc(a.tip)}</small></span><span class="x">→</span></button>`).join('')}</div>
      <p class="small muted center">Quoi qu’il arrive, aucune pénalité. Jamais.</p>`);
    return;
  }
  const a = ACTION[v.action] || VEILLEE_ACTIONS[0];
  const ms = left();
  if (ms > 0) {
    const i = Math.floor((DUR() - ms) / 60e3 / 2) % VEILLEE_MSGS.length;
    openSheet(`<div class="center veillee-sheet">
      <div class="cinzel muted">La Veillée</div>
      ${ring(ms)}
      <p><b>${a.icon} ${esc(a.label)}</b><br><span class="small muted">${esc(a.tip)}</span></p>
      <p class="veillee-msg" data-veillee-msg>${esc(VEILLEE_MSGS[i])}</p>
      <p class="small muted">Tu peux fermer l’app : la bougie continue de brûler.</p>
      <button class="btn alt small" data-action="veillee-fail">J’ai craqué</button>
    </div>`);
  } else {
    openSheet(`<div class="center veillee-sheet">
      <div style="font-size:46px">🌅</div>
      <div class="q">Les ${VEILLEE.minutes} minutes sont passées</div>
      <p>Alors, comment va l’envie ?</p>
      <div class="stack">
        <button class="btn green" data-action="veillee-ok">✓ J’ai tenu</button>
        <button class="btn alt small" data-action="veillee-fail">J’ai craqué quand même</button>
      </div>
    </div>`);
  }
}
function ring(ms) {
  const r = 52, c = 2 * Math.PI * r, f = ms / DUR();
  return `<svg class="ring" viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="${r}" class="bg"/>
    <circle cx="60" cy="60" r="${r}" class="fg" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - f)}" data-veillee-ring="${c}"/>
    <text x="60" y="68" text-anchor="middle" data-veillee-timer>${mmss(ms)}</text></svg>`;
}

// Met à jour le compte à rebours chaque seconde (et bascule sur « terminé » à la fin)
let timer = null, wasRunning = false;
export function tick() {
  if (timer) return;
  timer = setInterval(() => {
    const v = S().veillee;
    if (!v) { clearInterval(timer); timer = null; return; }
    const ms = left();
    document.querySelectorAll('[data-veillee-timer]').forEach((el) => { el.textContent = ms ? mmss(ms) : 'Terminée'; });
    document.querySelectorAll('[data-veillee-ring]').forEach((el) => { const c = Number(el.dataset.veilleeRing); el.setAttribute('stroke-dashoffset', c * (1 - ms / DUR())); });
    const msg = $('[data-veillee-msg]');
    if (msg) msg.textContent = VEILLEE_MSGS[Math.floor((DUR() - ms) / 60e3 / 2) % VEILLEE_MSGS.length];
    if (ms === 0 && wasRunning) {
      wasRunning = false;
      sfx.play('level');
      if ($('.veillee-sheet')) drawVeillee();
      else if (app.tab === 'jour' && !sheetOpen()) app.renderFn();
    }
    if (ms > 0) wasRunning = true;
  }, 1000);
}

// ---------------------------------------------------------------- J'ai résisté à Uber Eats
function drawUber() {
  openSheet(`<h2>🛡️ J’ai résisté à Uber Eats</h2>
    <form data-form="uber-resist" class="steps-form">
      <label class="field"><span>Combien aurait coûté la commande ?</span>
        <input type="number" name="euros" inputmode="decimal" min="0" max="500" step="0.5" value="${S().settings.avgOrder}"></label>
      <button class="btn" type="submit">Ajouter au compteur</button>
    </form>
    <p class="small muted center">Ce montant rejoint ton compteur d’euros économisés. Rien à dépenser, rien à gagner : juste le plaisir de voir le chiffre grandir.</p>`);
  setTimeout(() => $('#sheetBody input[name=euros]')?.select(), 250);
}

// ---------------------------------------------------------------- Énergie du jour
export function energyCard() {
  return `<section class="card energy">
    <h2>🌗 Ton énergie ce matin ?</h2>
    <div class="energy-row">${ENERGY_LEVELS.map((e) => `<button data-action="energy" data-n="${e.n}" aria-label="${e.n} sur 5 : ${e.label}"><span>${e.icon}</span><small>${e.label}</small></button>`).join('')}</div>
    <button class="linklike small" data-action="energy" data-n="0">Passer pour aujourd’hui</button>
  </section>`;
}

// ---------------------------------------------------------------- Le Gué
export function fordCard() {
  const d = D(), f = d.ford;
  if (f.today) {
    return `<section class="card ford today">
      <div class="row between"><h2>🌊 Jour du Gué</h2><span class="chip good">+${GUE.xp} XP Repos</span></div>
      <p>Tu as choisi ce jour pour traverser le gué tranquillement. Ta série est gardée, et ce repos te fait grandir : c’est une victoire, pas une pause.</p>
    </section>`;
  }
  const nextF = f.upcoming[0];
  return `<button class="card linkcard ford" data-action="gue">
    <div class="row between"><b class="cinzel">🌊 Le Gué</b><span class="chip ${nextF ? 'good' : ''}">${nextF ? fmtDay(nextF) : 'à planifier'}</span></div>
    <div class="small muted">${nextF ? 'Ton jour de repos est prévu : il gardera ta série et te rapportera un peu de Repos.' : 'Choisis à l’avance un jour de repos dans la semaine : série gardée, et un petit bonus de Repos.'}</div>
  </button>`;
}

function drawFord() {
  const d = D(), today = d.today, valid = new Set(d.ford.days);
  const weeks = {};
  for (let i = 1; i <= GUE.planAheadDays; i++) {
    const day = addDays(today, i);
    (weeks[weekKey(day)] ||= []).push(day);
  }
  const html = Object.entries(weeks).map(([wk, days]) => {
    const planned = [...valid].filter((x) => weekKey(x) === wk);
    const full = planned.length >= GUE.perWeek;
    const label = wk === weekKey(today) ? 'Cette semaine' : wk === weekKey(addDays(today, 7)) ? 'Semaine prochaine' : `Semaine du ${fmtDay(wk)}`;
    return `<h3 class="small cinzel">${label}</h3><div class="ford-days">${days.map((x) => {
      const on = valid.has(x);
      const dt = dateOf(x);
      return `<button class="${on ? 'on' : ''}" data-action="${on ? 'gue-cancel' : 'gue-plan'}" data-day="${x}" ${!on && full ? 'disabled' : ''}>
        <small>${dt.toLocaleDateString('fr-FR', { weekday: 'short' })}</small><b>${dt.getDate()}</b>${on ? '<i>🌊</i>' : ''}</button>`;
    }).join('')}</div>${planned.some((x) => x <= today) ? '<p class="small muted">Gué déjà pris cette semaine.</p>' : ''}`;
  }).join('');
  openSheet(`<h2>🌊 Le Gué</h2>
    <p>Un jour de repos <b>choisi à l’avance</b>, ${GUE.perWeek === 1 ? 'un par semaine' : `${GUE.perWeek} par semaine`}. Ce jour-là, ta série est gardée sans rien faire, et tu gagnes <b>+${GUE.xp} XP de Repos</b> : se reposer fait partie du voyage.</p>
    ${html}
    <p class="small muted">Rien à voir avec les nuits à l’auberge : elles te protègent après un raté. Le Gué, lui, se décide la tête froide. Touche un jour planifié pour l’annuler.</p>`);
}

// ---------------------------------------------------------------- actions
export const actions = {
  veillee: () => { drawVeillee(); tick(); },
  'veillee-start': (el) => {
    commit((s) => { s.veillee = { start: Date.now(), action: el.dataset.a, day: D().today }; }, { noRender: app.tab !== 'jour' });
    sfx.play('tap');
    wasRunning = true;
    drawVeillee(); tick();
  },
  'veillee-ok': (el) => {
    const v = S().veillee;
    if (!v || left() > 0) return;
    const e = { id: uid(), ts: Date.now(), day: D().today, act: 'veillee', src: 'veillee', action: v.action };
    commit((s) => { s.entries.push(e); s.veillee = null; }, { from: el.getBoundingClientRect() });
    const g = D().granted[e.id];
    openSheet(`<div class="center"><div style="font-size:46px">✨</div><div class="q">Envie surmontée</div>
      <p>${g ? `<b>+${g} XP</b> de ${SKILL.volonte.name}. ` : ''}Ça fait <b>${D().cravings}</b> envie${D().cravings > 1 ? 's' : ''} surmontée${D().cravings > 1 ? 's' : ''}.</p>
      <div class="stack"><button class="btn" data-action="close-sheet">Bonne soirée, voyageur</button>
      <button class="btn alt small" data-action="uber-resist">🛡️ C’était une commande : noter les euros économisés</button></div></div>`);
  },
  'veillee-fail': () => {
    commit((s) => { s.veillee = null; });
    sfx.play('soft');
    openSheet(`<div class="center"><div style="font-size:46px">🏕️</div><div class="q">Ce n’est pas grave, la route continue.</div>
      <p class="small muted">Tu as essayé, et c’est ça qui compte. La prochaine veillée sera peut-être la bonne.</p>
      <button class="btn" data-action="close-sheet">Merci</button></div>`);
  },
  'uber-resist': () => drawUber(),
  'form:uber-resist': (form) => {
    const euros = Math.max(0, Math.min(500, Math.round(Number(String(new FormData(form).get('euros')).replace(',', '.')) * 100) / 100 || 0));
    const r = form.getBoundingClientRect();
    closeSheet();
    commit((s) => s.entries.push({ id: uid(), ts: Date.now(), day: D().today, act: 'uber', src: 'resist', euros }), { from: r });
    sfx.play('coin');
    toast(`💰 +${euro(euros)} économisés · ${euro(D().treasure.earned)} au total`, 'warm');
  },
  energy: (el) => {
    const n = Number(el.dataset.n), day = D().today;
    const light = n > 0 && n <= ENERGY.lightAt;
    app.ui.showFull = false;
    commit((s) => { s.energy[day] = n; if (light && !s.badDays[day]) s.badDays[day] = 'energie'; });
    if (light) toast('🌧️ Énergie basse : la version légère est proposée. Une seule petite chose garde ta série.', 'warm');
    else if (n) toast(n >= 4 ? '🌕 Belle énergie ! Profite, sans forcer.' : '🌗 Noté. Une journée comme une autre, et c’est très bien.');
  },
  gue: () => drawFord(),
  'gue-plan': (el) => {
    const day = el.dataset.day;
    if (day <= D().today) return;
    commit((s) => { s.fords[day] = { plannedOn: D().today, ts: Date.now() }; });
    drawFord();
    toast(`🌊 Gué prévu le ${fmtDay(day)} : repos mérité d’avance !`, 'warm');
  },
  'gue-cancel': (el) => {
    const day = el.dataset.day;
    if (day <= D().today) return;
    commit((s) => { delete s.fords[day]; });
    drawFord();
  },
};
