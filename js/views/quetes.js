// Écran « Quêtes » : chapitre du mois, défis de la semaine, reprise de la course, euros économisés.
import { SKILL, QUESTS } from '../data.js';
import { WEEKLY, CHAPTERS_CFG } from '../config.js';
import { CHAPTERS } from '../chapters.js';
import { addDays, ACT, activityStatus, weekStats, CHALLENGE } from '../engine.js';
import { app, commit } from '../core.js';
import { esc, euro, num, bar, fmtDay, fmtLong, dateOf, openSheet, showModal, sparkles } from '../ui.js';
import { challengeTitle } from './jour.js';
import { councilDue } from './conseil.js';
import { mapCard } from './carte.js';
import { STOPS } from '../map.js';
import * as sfx from '../sfx.js';

const goalTxt = (x) => (x.q?.goal || x.ch?.goal).type === 'manual' ? '' : `${x.progress}/${x.n}`;
const shortDay = (k) => dateOf(k).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });

export function view() {
  const D = app.D;
  return chapterCard(D.chapters[D.chapterIdx], true) + mapCard() + weeklyCard() + chaptersList() + courseCard() + eurosCard();
}

// ---------------------------------------------------------------- chapitres
function chapterCard(c, current) {
  const ch = c.ch;
  const done = c.quests.filter((x) => x.doneDay).length;
  const quests = c.quests.map((x) => `
    <li class="${x.doneDay ? 'done' : 'cur'}">
      <span class="mk">${x.doneDay ? '✓' : SKILL[x.q.skill].icon}</span>
      <div style="flex:1">
        ${x.q.enemy ? `<div class="enemy">${x.doneDay ? '⚔️ Vaincu :' : '👁️ Ennemi :'} <b>${esc(x.q.enemy)}</b></div>` : ''}
        <b>${esc(x.q.title)}</b> <span class="small muted">${goalTxt(x)}</span>
        <div class="tip">${esc(x.q.desc)}${x.doneDay ? ` · accomplie le ${shortDay(x.doneDay)} (+${CHAPTERS_CFG.questBonusXp} XP)` : ''}</div>
        ${x.doneDay ? '' : bar('cq-' + x.q.id, x.progress, x.n, SKILL[x.q.skill].color, 'thin')}
      </div>
    </li>`).join('');
  return `<section class="card chapter" style="--band:${ch.color}">
    ${c.done ? '<div class="seal">✓</div>' : ''}
    <div class="band">${ch.act} · ${current ? 'chapitre en cours' : fmtLong(c.unlock)}</div>
    <h2 class="region">${esc(ch.region)} <small>${done}/${c.quests.length}</small></h2>
    <details ${current ? 'open' : ''}><summary class="small">Le récit</summary><p class="intro">${esc(ch.intro)}</p></details>
    ${mapLink(c)}
    <ul class="quest-steps">${quests}</ul>
  </section>`;
}

// Lien chapitre ↔ carte : lieux de la région, et où se trouve le héros
function mapLink(c) {
  const m = app.D.map;
  const here = STOPS[m.idx];
  const places = STOPS.filter((s) => s.ch === c.i);
  if (!places.length) return '';
  const inRegion = here.ch === c.i;
  return `<p class="small map-link">🗺️ Sur la carte : ${places.map((s) => `<span class="${STOPS.indexOf(s) <= m.idx ? 'got' : ''}">${esc(s.name)}</span>`).join(' · ')}.
    ${inRegion ? '<b>Ton héros y est !</b>' : STOPS.indexOf(places[0]) > m.idx ? `Ton héros est encore à ${esc(here.name)}.` : 'Région déjà traversée.'}</p>`;
}

function chaptersList() {
  const D = app.D;
  const items = D.chapters.map((c) => {
    const done = c.quests.filter((x) => x.doneDay).length;
    if (!c.unlocked) return `<li class="todo"><span class="mk">🔒</span><div><b>${c.ch.act}</b> · se dévoile le ${shortDay(c.unlock)}</div></li>`;
    return `<li class="${c.done ? 'done' : 'cur'}"><span class="mk">${c.done ? '✓' : c.i + 1}</span>
      <div style="flex:1"><b>${c.ch.act} · ${esc(c.ch.region)}</b><div class="tip">${done}/${c.quests.length} quêtes</div></div>
      ${c.i !== D.chapterIdx ? `<button class="btn alt small" style="width:auto" data-action="chapter-open" data-i="${c.i}">Relire</button>` : ''}</li>`;
  }).join('');
  const more = D.chapters.every((c) => c.unlocked) ? '<p class="small muted">D’autres chapitres viendront s’écrire…</p>' : '';
  return `<section class="card"><h2>📖 La Chronique <small>· un acte par mois</small></h2><ul class="quest-steps">${items}</ul>${more}</section>`;
}

// ---------------------------------------------------------------- défis de la semaine
function weeklyCard() {
  const D = app.D;
  const w = D.weekCur;
  if (!w) return '';
  const end = addDays(w.wk, 6);
  const done = w.items.filter((x) => x.doneDay).length;
  const rows = w.items.map((x) => {
    const manual = x.ch.goal.type === 'manual';
    return `<li class="${x.doneDay ? 'done' : 'cur'}">
      <span class="mk">${x.doneDay ? '✓' : SKILL[x.ch.skill].icon}</span>
      <div style="flex:1"><b>${esc(challengeTitle(x.ch))}</b> <span class="small muted">${goalTxt(x)}</span>
        ${x.doneDay ? `<div class="tip">Relevé ! +${WEEKLY.bonusXp} XP ${SKILL[x.ch.skill].name}</div>`
          : manual ? `<button class="btn alt small" style="margin-top:6px" data-action="manual-done" data-key="${x.key}">✓ Je l’ai fait</button>`
            : bar('wk-' + x.key, x.progress, x.n, SKILL[x.ch.skill].color, 'thin')}
      </div></li>`;
  }).join('');
  const sunday = dateOf(D.today).getDay() === 0;
  return `<section class="card">
    ${w.full ? '<div class="seal">★</div>' : ''}
    <h2>🗺️ Défis de la semaine <small>${done}/${w.items.length}</small></h2>
    <p class="small muted">Du ${shortDay(w.wk)} au ${shortDay(end)} · nouveaux défis chaque lundi</p>
    <ul class="quest-steps">${rows}</ul>
    ${sunday ? '<button class="btn alt small" data-action="recap" data-wk="' + w.wk + '">📜 Récap de la semaine</button>'
      : D.weekly.length > 1 ? `<button class="btn alt small" data-action="recap" data-wk="${D.weekly.at(-2).wk}">📜 Récap de la semaine dernière</button>` : ''}
  </section>`;
}

export function recapHtml(wk) {
  const s = app.state, D = app.D;
  const st = weekStats(s, D, wk);
  if (!st.w) return '';
  const done = st.w.items.filter((x) => x.doneDay).length;
  const title = done === st.w.items.length ? 'Semaine accomplie !' : done ? 'Belle semaine de route' : 'Une semaine de plus sur le chemin';
  return `<div class="recap">
    <div class="muted cinzel">Récap de la semaine</div>
    <h2>${title}</h2>
    <p class="small muted">${shortDay(wk)} → ${shortDay(addDays(wk, 6))}</p>
    <ul class="recap-defis">${st.w.items.map((x) => `<li>${x.doneDay ? '✅' : '🌱'} ${esc(challengeTitle(x.ch))}${x.doneDay ? '' : ' <span class="muted">· pas cette fois</span>'}</li>`).join('')}</ul>
    <div class="recap-grid">
      <div><b>${st.xp}</b><span>XP gagnée</span></div>
      <div><b>${st.valid}/7</b><span>jours validés</span></div>
      <div><b>${num(st.steps)}</b><span>pas notés</span></div>
      <div><b>${st.pages}</b><span>pages du Livre</span></div>
      <div><b>${euro(st.euros)}</b><span>économisés</span></div>
      <div><b>${st.bestDay ? shortDay(st.bestDay) : '–'}</b><span>meilleur jour</span></div>
    </div>
    <p class="small">${done ? 'Chaque défi relevé est une pierre posée sur ton chemin.' : 'Aucun reproche : la semaine prochaine apporte trois nouvelles chances.'}</p>
    ${councilDue() === wk ? `<button class="btn green" data-action="council" data-wk="${wk}">🌿 Tenir le Conseil d’Elrond (2 min)</button>` : ''}
  </div>`;
}
export function showRecap(wk) {
  const html = recapHtml(wk);
  if (!html) return;
  commit((s) => { s.recapSeen[wk] = true; }, { noRender: true });
  sfx.play('level');
  showModal(html, 'Nouvelle semaine, nouveaux défis');
}

// ---------------------------------------------------------------- course & euros
function courseCard() {
  const D = app.D, s = app.state;
  const c = D.quests.course, qc = QUESTS.course;
  let phase = '';
  const steps = qc.stages.map((st, i) => {
    const cls = i < c.stage ? 'done' : i === c.stage ? 'cur' : 'todo';
    const head = st.phase !== phase ? `<li class="phase">${esc(st.phase)}</li>` : '';
    phase = st.phase;
    return `${head}<li class="${cls}"><span class="mk">${i < c.stage ? '✓' : i + 1}</span><div style="flex:1">${esc(st.label)} <span class="small muted">· ${c.needs[i]} séances</span>
      ${cls === 'cur' ? `<div class="tip">${c.progress[i]}/${c.needs[i]} séances sans douleur (jours différents)</div>${bar('c' + i, c.progress[i], c.needs[i], SKILL.endurance.color, 'thin')}` : ''}</div></li>`;
  }).join('');
  const nextAct = c.complete ? null : qc.stages[c.stage].acts[0];
  const st = nextAct ? activityStatus(s, D, nextAct) : null;
  const btn = c.complete ? '' : st.status === 'ok' || st.status === 'cap-ok'
    ? `<button class="btn" data-action="log" data-act="${nextAct}">🥾 ${esc(ACT[nextAct].label)} : fait !</button>`
    : `<p class="small muted center">${st.status === 'done' ? 'Séance du jour faite ✓' : esc(st.reason || '')}</p>`;
  return `<section class="card course">
    ${c.complete ? '<div class="seal">✓</div>' : ''}
    <h2>🥾 ${qc.title} <small>${c.stage}/${c.total}</small></h2>
    <p class="small muted">${qc.intro}</p>
    <div class="warmup small">🔥 ${esc(qc.warmup)}</div>
    ${c.restUntil ? `<div class="warmup rest small">🛏️ Pause repos jusqu’au ${shortDay(c.restUntil)} inclus : le trot attend, la marche reste ouverte.</div>` : ''}
    ${c.pending ? `<button class="btn alt small" data-action="pain-ask" data-id="${c.pending.id}">🩹 Répondre : une gêne après ta séance du ${shortDay(c.pending.day)} ?</button>` : ''}
    <ul class="quest-steps">${steps}</ul>
    ${btn}
    ${c.stage > 0 ? '<button class="linklike small" data-action="course-back">↩️ Revenir à l’étape précédente</button>' : ''}
    <p class="small"><b>Récompense :</b> ${qc.reward}</p>
    <p class="small muted medical">⚕️ ${esc(qc.medical)}</p>
  </section>`;
}

function eurosCard() {
  const D = app.D, s = app.state;
  const n = s.entries.filter((e) => e.act === 'uber').length;
  return `<section class="card">
    <h2>💰 Économisé sur Uber Eats</h2>
    <div class="row between"><span class="coins">${euro(D.treasure.earned)}</span><span class="small muted">${n} commande${n > 1 ? 's' : ''} évitée${n > 1 ? 's' : ''}</span></div>
    <button class="btn alt small" style="margin-top:10px" data-action="open-skill" data-skill="volonte">🛡️ J’ai évité une commande</button>
  </section>`;
}

export const actions = {
  'manual-done': (el) => {
    const r = el.getBoundingClientRect();
    commit((s) => { s.manualDone[el.dataset.key] = { day: app.D.today, ts: Date.now() }; }, { from: r });
  },
  recap: (el) => showRecap(el.dataset.wk),
  'chapter-open': (el) => {
    const c = app.D.chapters[Number(el.dataset.i)];
    openSheet(chapterCard(c, false).replace('<details ', '<details open '));
  },
};
