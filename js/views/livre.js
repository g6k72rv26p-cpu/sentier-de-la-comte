// Écran « Livre Rouge » : une page par jour, style carnet. Enregistrement automatique.
import { JOURNAL } from '../config.js';
import { addDays, journalCounts } from '../engine.js';
import { app, commit, saveQuiet } from '../core.js';
import { $, esc, fmtLong, fmtDay, fmtMonth, toast } from '../ui.js';
import { councilHistory } from './conseil.js';

const PROMPTS = ['Ce qui m’est arrivé :', 'Ce que j’ai ressenti :', 'Ce qui compte :', 'Une petite victoire :'];
let timer = null;

const curDay = () => {
  const d = app.ui.livreDay;
  return d && d <= app.D.today ? d : app.D.today;
};

export function view() {
  const s = app.state, D = app.D;
  const day = curDay();
  const page = s.journal[day];
  const isToday = day === D.today;
  const counted = isToday && page?.createdOn === day && journalCounts(page) && D.granted['livre:' + day] !== undefined;
  const pages = Object.entries(s.journal).filter(([, p]) => String(p.text || '').trim()).sort((a, b) => (a[0] < b[0] ? 1 : -1));

  let lastMonth = '';
  const history = pages.map(([d, p]) => {
    const m = d.slice(0, 7);
    const head = m !== lastMonth ? `<h3 class="month">${fmtMonth(m)}</h3>` : '';
    lastMonth = m;
    const ex = p.text.trim().replace(/\s+/g, ' ');
    return `${head}<li class="${d === day ? 'cur' : ''}"><button class="hist" data-action="livre-open" data-day="${d}">
      <b>${fmtDay(d)}</b><span>${esc(ex.length > 90 ? ex.slice(0, 90) + '…' : ex)}</span></button></li>`;
  });

  return `
  <section class="card livre">
    <div class="row between">
      <button class="icon-btn dark" data-action="livre-nav" data-k="-1" aria-label="Jour précédent">‹</button>
      <input type="date" class="datepick" value="${day}" max="${D.today}" data-change="livre-date" aria-label="Choisir une date">
      <button class="icon-btn dark" data-action="livre-nav" data-k="1" aria-label="Jour suivant" ${isToday ? 'disabled' : ''}>›</button>
    </div>
    <div class="page">
      <div class="page-date">${fmtLong(day)}</div>
      <textarea data-input="livre-type" rows="12" placeholder="Ce qui m’est arrivé, ce que j’ai ressenti, ce qui compte aujourd’hui…">${esc(page?.text || '')}</textarea>
      <div class="prompts">${PROMPTS.map((p) => `<button class="chip" data-action="livre-prompt" data-p="${esc(p)}">${esc(p)}</button>`).join('')}</div>
    </div>
    <p class="small muted center" id="livreStatus">${status(page)}</p>
    ${isToday
      ? `<button class="btn ${counted ? 'alt' : ''}" data-action="seal">${counted ? `✓ Page du jour scellée (+${JOURNAL.xp} XP Sagesse)` : `🕯️ Sceller la page du jour (+${JOURNAL.xp} XP Sagesse)`}</button>`
      : `<p class="small muted center">Page d’un jour passé : tu peux la relire et la compléter. L’XP ne compte que pour la page écrite le jour même.</p>
         <button class="btn alt small" data-action="livre-open" data-day="${D.today}">Revenir à aujourd’hui</button>`}
  </section>
  <section class="card">
    <h2>📜 Pages du Livre <small>· ${pages.length} page${pages.length > 1 ? 's' : ''}</small></h2>
    ${pages.length ? `<ul class="history">${history.join('')}</ul>` : '<p class="small muted">Ton livre est encore vierge. La première page est toujours la plus belle.</p>'}
  </section>
  ${councilHistory()}`;
}

function status(page) {
  const n = String(page?.text || '').trim().length;
  if (!n) return 'Écris quelques lignes : tout s’enregistre tout seul.';
  if (n < JOURNAL.minChars) return `Encore ${JOURNAL.minChars - n} caractères pour que la page compte.`;
  return `✓ Enregistré · ${n} caractères`;
}

function store(text) {
  const s = app.state, day = curDay();
  const prev = s.journal[day];
  if (!text.trim()) { delete s.journal[day]; }
  else s.journal[day] = { text, ts: prev?.ts || Date.now(), createdOn: prev?.createdOn || app.D.today, upd: Date.now() };
  saveQuiet();
  const st = $('#livreStatus'); if (st) st.textContent = status(s.journal[day]);
}

export function mounted(v) {
  const ta = v.querySelector('textarea');
  if (ta && !ta.value && curDay() === app.D.today) ta.setAttribute('autofocus', '');
}

export const actions = {
  'input:livre-type': (el) => { clearTimeout(timer); timer = setTimeout(() => store(el.value), 400); },
  'livre-prompt': (el) => {
    const ta = $('.livre textarea');
    const add = (ta.value && !ta.value.endsWith('\n') ? '\n' : '') + el.dataset.p + ' ';
    ta.value += add; ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length);
    store(ta.value);
  },
  seal: (el) => {
    clearTimeout(timer);
    const text = $('.livre textarea').value;
    if (text.trim().length < JOURNAL.minChars) return toast(`Encore quelques mots : au moins ${JOURNAL.minChars} caractères.`);
    const before = app.D.skills.sagesse.todayXp;
    commit(() => store(text), { from: el.getBoundingClientRect() });
    toast(app.D.skills.sagesse.todayXp > before ? '🕯️ Page scellée dans le Livre Rouge.' : '✓ Page mise à jour.', 'warm');
  },
  'livre-open': (el) => { flush(); app.ui.livreDay = el.dataset.day; app.renderFn(); scrollTo({ top: 0 }); },
  'livre-nav': (el) => { flush(); const d = addDays(curDay(), Number(el.dataset.k)); if (d <= app.D.today) { app.ui.livreDay = d; app.renderFn(); } },
  'change:livre-date': (el) => { flush(); if (el.value && el.value <= app.D.today) { app.ui.livreDay = el.value; app.renderFn(); } },
};

function flush() {
  if (!timer) return;
  clearTimeout(timer); timer = null;
  const ta = $('.livre textarea'); if (ta) store(ta.value);
}
