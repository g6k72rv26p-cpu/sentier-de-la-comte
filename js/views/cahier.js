// Écran « Cahier » : grille du mois (une ligne par habitude, une colonne par jour)
// + tracker de sommeil sur les mêmes colonnes. Comme un cahier A5 en paysage.
import { SKILLS, SKILL } from '../data.js';
import { HABITS, RULES } from '../config.js';
import { addDays, daysBetween, sleepDuration, keyToDate, uid } from '../engine.js';
import { app, commit } from '../core.js';
import { $, esc, DAYS, fmtMonth, fmtLong, fmtDur, openSheet, closeSheet, toast } from '../ui.js';

const monthDays = (m) => {
  const [y, mo] = m.split('-').map(Number);
  const n = new Date(y, mo, 0).getDate();
  return Array.from({ length: n }, (_, i) => `${m}-${String(i + 1).padStart(2, '0')}`);
};
const shiftMonth = (m, k) => { const [y, mo] = m.split('-').map(Number); const d = new Date(y, mo - 1 + k, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
const editable = (day) => day <= app.D.today && daysBetween(day, app.D.today) <= HABITS.editableDays;
const active = () => app.state.habits.filter((h) => !h.archived);

export function view() {
  const s = app.state, D = app.D;
  const month = app.ui.cahierMonth || D.today.slice(0, 7);
  const days = monthDays(month);
  const habits = active();

  const head = days.map((d) => {
    const dow = keyToDate(d).getDay();
    return `<th class="dh ${d === D.today ? 'today' : ''} ${dow === 0 || dow === 6 ? 'we' : ''}">${DAYS[dow]}<br><b>${Number(d.slice(8))}</b></th>`;
  }).join('');

  const rows = habits.map((h) => {
    const sk = SKILL[h.skill];
    const cells = days.map((d) => {
      const on = !!s.habitChecks[d]?.[h.id];
      const can = editable(d);
      return `<td class="${d === D.today ? 'today' : ''}"><button class="cell ${on ? 'on' : ''}" style="--c:${sk.color}" data-action="habit-toggle" data-h="${h.id}" data-day="${d}" ${can ? '' : 'disabled'} aria-label="${esc(h.name)}, ${d}${on ? ', cochée' : ''}">${on ? '✓' : ''}</button></td>`;
    }).join('');
    return `<tr class="habit"><th class="name" style="--c:${sk.color}"><span>${sk.icon} ${esc(h.name)}</span></th>${cells}</tr>`;
  }).join('');

  const sleepRow = (label, fn, cls = '') => `<tr class="sleep ${cls}"><th class="name"><span>${label}</span></th>${days.map((d) => {
    const v = s.sleep[d];
    const can = editable(d);
    return `<td class="${d === D.today ? 'today' : ''}"><button class="scell" data-action="sleep-edit" data-day="${d}" ${can ? '' : 'disabled'}>${v ? fn(v) : ''}</button></td>`;
  }).join('')}</tr>`;
  const hm = (t) => (t ? `${t.slice(0, 2)}<small>${t.slice(3)}</small>` : '');
  const q = (v) => (v.q ? `<i class="q q${v.q}">${v.q}</i>` : '');

  const checksMonth = days.reduce((n, d) => n + Object.keys(s.habitChecks[d] || {}).filter((id) => habits.some((h) => h.id === id)).length, 0);
  const nights = days.filter((d) => s.sleep[d]?.dur);
  const avg = nights.length ? Math.round(nights.reduce((a, d) => a + s.sleep[d].dur, 0) / nights.length) : null;

  return `
  <section class="card cahier">
    <div class="row between">
      <button class="icon-btn dark" data-action="cahier-month" data-k="-1" aria-label="Mois précédent">‹</button>
      <h2 style="margin:0">📓 ${fmtMonth(month)}</h2>
      <button class="icon-btn dark" data-action="cahier-month" data-k="1" aria-label="Mois suivant" ${month >= D.today.slice(0, 7) ? 'disabled' : ''}>›</button>
    </div>
    <p class="small muted hint">Fais glisser la grille, ou tourne le téléphone. Cases modifiables jusqu’à ${HABITS.editableDays} jours en arrière · +${HABITS.xpPerCheck} XP par case.</p>
    <div class="grid-wrap">
      <table class="grid">
        <thead><tr><th class="name corner"></th>${head}</tr></thead>
        <tbody>
          ${rows || `<tr><th class="name"><span class="muted">Aucune habitude</span></th></tr>`}
          <tr class="sep"><th class="name"><span>🌙 Sommeil</span></th><td colspan="${days.length}"></td></tr>
          ${sleepRow('Coucher', (v) => hm(v.bed))}
          ${sleepRow('Lever', (v) => hm(v.wake))}
          ${sleepRow('Durée', (v) => (v.dur ? fmtDur(v.dur) : ''), 'dur')}
          ${sleepRow('Qualité', q)}
        </tbody>
      </table>
    </div>
    <div class="chips" style="margin-top:10px">
      <span class="chip">✓ ${checksMonth} case${checksMonth > 1 ? 's' : ''} ce mois</span>
      ${avg ? `<span class="chip">🌙 ${fmtDur(avg)} en moyenne</span>` : ''}
    </div>
  </section>
  <section class="card">
    <h2>Mes habitudes <small>· chacune nourrit une compétence</small></h2>
    <ul class="log">${habits.map((h) => `<li><span>${SKILL[h.skill].icon}</span><span class="lbl">${esc(h.name)} <span class="muted small">· ${SKILL[h.skill].name}</span></span>
      <button class="undo" data-action="habit-edit" data-id="${h.id}" aria-label="Modifier">✎</button></li>`).join('')}</ul>
    <button class="btn alt small" style="margin-top:8px" data-action="habit-add" ${habits.length >= HABITS.maxHabits ? 'disabled' : ''}>➕ Ajouter une habitude</button>
  </section>`;
}

export function mounted(v) {
  const wrap = v.querySelector('.grid-wrap');
  const td = wrap?.querySelector('th.dh.today');
  if (td) wrap.scrollLeft = Math.max(0, td.offsetLeft - wrap.clientWidth + td.offsetWidth * 3);
}

// ---------------------------------------------------------------- feuilles
function habitSheet(h) {
  openSheet(`<h2>${h ? '✎ Modifier l’habitude' : '➕ Nouvelle habitude'}</h2>
    <form data-form="habit">
      <input type="hidden" name="id" value="${h ? h.id : ''}">
      <label class="field"><span>Nom</span><input type="text" name="name" maxlength="40" required value="${esc(h?.name || '')}" placeholder="Ex. : 10 min de marche après le dîner"></label>
      <label class="field"><span>Compétence nourrie</span><select name="skill">${SKILLS.map((s) => `<option value="${s.id}" ${h?.skill === s.id ? 'selected' : ''}>${s.icon} ${s.name}</option>`).join('')}</select></label>
      <button class="btn" type="submit">Enregistrer</button>
    </form>
    ${h ? `<button class="btn alt small" style="margin-top:10px" data-action="habit-delete" data-id="${h.id}">🗑️ Supprimer cette habitude</button>
      <p class="small muted">Les cases déjà cochées gardent leur XP.</p>` : ''}`);
  setTimeout(() => $('#sheetBody input[name=name]')?.focus(), 250);
}

function sleepSheet(day) {
  const v = app.state.sleep[day] || {};
  openSheet(`<h2>🌙 Nuit du ${fmtLong(day)}</h2>
    <p class="small muted">Coucher ce soir-là, lever le lendemain matin.</p>
    <form data-form="sleep">
      <input type="hidden" name="day" value="${day}">
      <input type="hidden" name="q" value="${v.q || ''}">
      <div class="btn-row">
        <label class="field"><span>Coucher</span><input type="time" name="bed" value="${v.bed || ''}" data-input="sleep-calc"></label>
        <label class="field"><span>Lever</span><input type="time" name="wake" value="${v.wake || ''}" data-input="sleep-calc"></label>
      </div>
      <label class="field"><span>…ou durée seule (ex. 7h30)</span><input type="text" name="dur" inputmode="text" value="${v.dur ? fmtDur(v.dur) : ''}" placeholder="7h30"></label>
      <div class="field"><span class="small muted">Qualité ressentie</span>
        <div class="qual">${[1, 2, 3, 4, 5].map((n) => `<button type="button" class="qbtn ${v.q === n ? 'on' : ''}" data-action="sleep-q" data-q="${n}">${n}</button>`).join('')}</div>
        <div class="row between small muted"><span>très mauvaise</span><span>excellente</span></div>
      </div>
      <button class="btn" type="submit">Enregistrer</button>
    </form>
    ${app.state.sleep[day] ? `<button class="btn alt small" style="margin-top:10px" data-action="sleep-clear" data-day="${day}">Effacer cette nuit</button>` : ''}`);
}

const parseDur = (t) => {
  const m = String(t || '').trim().match(/^(\d{1,2})(?:\s*[h:,.]\s*(\d{1,2})?)?$/i);
  if (!m) return null;
  const h = Number(m[1]), mn = Number(m[2] || 0);
  return h > 16 || mn > 59 ? null : h * 60 + mn;
};

// ---------------------------------------------------------------- actions
export const actions = {
  'cahier-month': (el) => {
    const cur = app.ui.cahierMonth || app.D.today.slice(0, 7);
    const next = shiftMonth(cur, Number(el.dataset.k));
    if (next > app.D.today.slice(0, 7)) return;
    app.ui.cahierMonth = next;
    app.renderFn();
  },
  'habit-toggle': (el) => {
    const { h, day } = el.dataset;
    if (!editable(day)) return;
    const r = el.getBoundingClientRect();
    commit((s) => {
      const c = (s.habitChecks[day] = s.habitChecks[day] || {});
      if (c[h]) delete c[h]; else c[h] = Date.now();
      if (!Object.keys(c).length) delete s.habitChecks[day];
    }, { from: r });
  },
  'habit-add': () => {
    if (active().length >= HABITS.maxHabits) return toast(`Maximum ${HABITS.maxHabits} habitudes : mieux vaut peu, mais tenues.`);
    habitSheet(null);
  },
  'habit-edit': (el) => habitSheet(app.state.habits.find((h) => h.id === el.dataset.id)),
  'habit-delete': (el) => {
    const h = app.state.habits.find((x) => x.id === el.dataset.id);
    if (!h || !confirm(`Supprimer « ${h.name} » de ton cahier ?`)) return;
    closeSheet();
    commit((s) => { s.habits.find((x) => x.id === h.id).archived = true; });
    toast('🗑️ Habitude retirée. Son XP passée est conservée.');
  },
  'form:habit': (form) => {
    const fd = new FormData(form);
    const name = String(fd.get('name') || '').trim().slice(0, 40);
    const skill = SKILL[fd.get('skill')] ? fd.get('skill') : 'volonte';
    if (!name) return;
    const id = fd.get('id');
    closeSheet();
    commit((s) => {
      if (id) Object.assign(s.habits.find((h) => h.id === id), { name, skill });
      else s.habits.push({ id: 'h_' + uid(), name, skill });
    });
  },
  'sleep-edit': (el) => { if (editable(el.dataset.day)) sleepSheet(el.dataset.day); },
  'sleep-q': (el) => {
    const f = el.closest('form');
    f.q.value = f.q.value === el.dataset.q ? '' : el.dataset.q;
    f.querySelectorAll('.qbtn').forEach((b) => b.classList.toggle('on', b.dataset.q === f.q.value));
  },
  'input:sleep-calc': (el) => {
    const f = el.closest('form');
    const d = sleepDuration(f.bed.value, f.wake.value);
    if (d) f.dur.value = fmtDur(d);
  },
  'form:sleep': (form) => {
    const fd = new FormData(form);
    const day = fd.get('day');
    const bed = fd.get('bed') || '', wake = fd.get('wake') || '';
    const dur = sleepDuration(bed, wake) ?? parseDur(fd.get('dur'));
    const q = Number(fd.get('q')) || 0;
    if (fd.get('dur') && dur === null) return toast('Durée non comprise : écris par exemple 7h30.');
    closeSheet();
    commit((s) => {
      const v = {};
      if (bed) v.bed = bed;
      if (wake) v.wake = wake;
      if (dur) v.dur = dur;
      if (q) v.q = q;
      if (Object.keys(v).length) s.sleep[day] = v; else delete s.sleep[day];
    });
  },
  'sleep-clear': (el) => { const day = el.dataset.day; closeSheet(); commit((s) => { delete s.sleep[day]; }); },
};
