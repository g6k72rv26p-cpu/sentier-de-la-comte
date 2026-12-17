// Écran « Mon héros » : avatar, compétences, graphique, équipement, héritage.
import { RULES, SKILLS, SKILL, QUESTS, RANKS, GEAR } from '../data.js';
import { addDays, weekKey, sleepDuration } from '../engine.js';
import { CHARTS, WEIGHT } from '../config.js';
import { app, commit } from '../core.js';
import { avatarSvg } from '../avatar.js';
import { esc, euro, num, bar, xpLine, DAYS, dateOf, fmtDay, fmtDur, toast } from '../ui.js';

let chartSel = null;

export function view() {
  const D = app.D, s = app.state;
  const next = RANKS[D.rankIdx + 1];
  const rows = SKILLS.map((sk) => {
    const k = D.skills[sk.id];
    return `<div class="skill-row"><div class="top"><span>${sk.icon}</span><b>${sk.name}</b><span class="chip">Niv. ${k.level}</span></div>
      ${xpLine(k.xp, k.need, k.ready ? ` <span class="muted">· <b>prête</b> : encore ${RULES.gateDays - D.gate.count} jour(s) régulier(s)</span>` : '')}
      ${bar('h-' + sk.id, k.xp, k.need, sk.color)}</div>`;
  }).join('');
  const gear = GEAR.map((g) => {
    const have = D.gear.includes(g.id);
    const how = g.courseStage !== undefined ? `reprise de la course : « ${QUESTS.course.stages[g.courseStage]?.label || ''} »` : g.quest ? `quête ${QUESTS[g.quest].title.toLowerCase()}` : g.weekly ? 'une semaine aux 3 défis relevés' : `${SKILL[g.skill].name} niv. ${g.level}`;
    return `<div class="${have ? 'have' : ''}">${have ? '✓' : '🔒'} ${g.name}${have ? '' : `<div class="muted" style="font-size:13px">${how}</div>`}</div>`;
  }).join('');
  const ups = D.levelUps.slice(-6).reverse().map((u) => `<li><span>${SKILL[u.skill].icon}</span><span class="lbl">${SKILL[u.skill].name} → niv. ${u.level}</span><span class="muted small">${fmtDay(u.day)}</span></li>`).join('');
  const L = s.legacy;
  const got = D.trophies.filter((x) => x.day).length;
  return `
  <section class="card center">
    <div class="hero-stage">${avatarSvg(D, { big: true })}</div>
    <div class="rank" style="font-size:24px">${D.rank.name}</div>
    ${globalXp(D)}
    <div class="small muted" style="margin-top:6px">${D.totalXp} XP gagnés depuis le départ</div>
    ${next ? `<div style="margin:10px 4px 0">${bar('rank', D.globalLevel - D.rank.min, next.min - D.rank.min, '#7a5410', 'thin')}</div>
      <div class="small muted" style="margin-top:4px">Prochain rang : ${next.name} au niveau ${next.min}</div>` : '<p>Rang maximal atteint. La Comté chante ton nom.</p>'}
    <div class="chips" style="justify-content:center;margin-top:10px">
      <span class="chip">🔥 Série ${D.streak.current} j</span><span class="chip">🏆 Record ${D.streak.best} j</span><span class="chip">🛏️ ${D.streak.inn}/${RULES.innMax}</span>
      <span class="chip">💰 ${euro(D.treasure.earned)} économisés</span>
      <span class="chip">✨ ${D.cravings} envie${D.cravings > 1 ? 's' : ''} surmontée${D.cravings > 1 ? 's' : ''}</span>
    </div>
  </section>
  <section>
    <button class="card linkcard trophy-link" data-action="go" data-tab="succes">
      <div class="row between"><b class="cinzel">🏆 Succès</b><span class="chip ${got ? 'good' : ''}">${got}/${D.trophies.length}</span></div>
      <div class="trophy-strip">${D.trophies.map((x) => `<span class="${x.day ? 'on' : ''}">${x.day ? x.t.icon : '❔'}</span>`).join('')}</div>
    </button>
  </section>
  <section class="card">
    <h2>Compétences <small>· 5 jours réguliers sur 7 pour monter (${D.gate.count}/7)</small></h2>
    ${rows}
    ${L && (L.nageXp || L.globalBonus) ? `<p class="small muted legacy">🌊 <b>Héritage de la Nage</b> (niv. ${L.nageLevel}) : ${L.nageXp} XP versés en Endurance${L.globalBonus ? `, +${L.globalBonus} niveau${L.globalBonus > 1 ? 'x' : ''} global${L.globalBonus > 1 ? 'aux' : ''} conservé${L.globalBonus > 1 ? 's' : ''}` : ''}.</p>` : ''}
  </section>
  ${chartsCard()}
  <section class="card">
    <h2>Équipement</h2>
    <div class="gear">${gear}</div>
  </section>
  ${ups ? `<section class="card"><h2>Derniers exploits</h2><ul class="log">${ups}</ul></section>` : ''}`;
}

// Niveau global : « 340 / 500 XP » vers le prochain niveau, via la compétence la plus proche de monter
export function globalXp(D, compact = false) {
  const g = D.globalNext;
  if (!g) return `<div class="muted">Niveau global ${D.globalLevel}</div>`;
  const sk = SKILL[g.skill];
  return `<div class="global-xp ${compact ? 'compact' : ''}">
    <div class="muted small">Niveau global ${D.globalLevel}</div>
    ${xpLine(g.xp, g.need)}
    ${bar(compact ? 'gx-c' : 'gx', g.xp, g.need, '#7a5410', compact ? 'thin' : '')}
    ${compact ? '' : `<div class="small muted" style="margin-top:3px">Niveau ${D.globalLevel + 1} : dès que ${sk.icon} ${sk.name} monte${g.ready ? ` · barre pleine, il manque ${RULES.gateDays - D.gate.count} jour(s) régulier(s)` : ''}</div>`}
  </div>`;
}

// ---------------------------------------------------------------- courbes (SVG maison, sans bibliothèque)
const KINDS = [
  { k: 'xp', label: 'XP' },
  { k: 'pas', label: 'Pas' },
  { k: 'sommeil', label: 'Sommeil' },
  { k: 'energie', label: 'Énergie' },
  { k: 'poids', label: 'Poids' },
];
function series(kind) {
  const D = app.D, s = app.state;
  const n = kind === 'xp' ? CHARTS.xpDays : CHARTS.days;
  const days = Array.from({ length: n }, (_, i) => addDays(D.today, i - n + 1));
  const xpBy = Object.fromEntries(D.cumulative.map((c) => [c.day, c.dayXp]));
  const sleepMin = (d) => { const v = s.sleep[d]; return v?.dur || (v?.bed && v?.wake ? sleepDuration(v.bed, v.wake) : null); };
  const wByDay = {};
  for (const w of Object.values(s.weights || {})) if (w?.day) wByDay[w.day] = w.kg;
  const get = {
    xp: (d) => (d in xpBy ? xpBy[d] : null),
    pas: (d) => Number(s.steps[d]?.n) || null,
    sommeil: (d) => { const m = sleepMin(d); return m ? Math.round((m / 60) * 10) / 10 : null; },
    energie: (d) => (s.energy?.[d] > 0 ? s.energy[d] : null),
    poids: (d) => wByDay[d] ?? null,
  }[kind];
  return days.map((d) => ({ day: d, v: get(d) }));
}
const fmtVal = (kind, v) => kind === 'pas' ? `${num(v)} pas` : kind === 'sommeil' ? fmtDur(Math.round(v * 60)) : kind === 'energie' ? `${v}/5` : kind === 'poids' ? `${String(v).replace('.', ',')} kg` : `${v} XP`;

function chart(kind) {
  const data = series(kind);
  const vals = data.map((d) => d.v).filter((v) => v !== null);
  const bars = kind === 'xp' || kind === 'pas';
  const W = 340, H = 160, padL = 34, padB = 22, padT = 16;
  let lo = 0, hi;
  if (kind === 'energie') hi = 5;
  else if (kind === 'sommeil') hi = Math.max(10, Math.ceil(Math.max(0, ...vals)));
  else if (kind === 'poids') { lo = vals.length ? Math.floor(Math.min(...vals) - 1) : 0; hi = vals.length ? Math.ceil(Math.max(...vals) + 1) : 1; }
  else { const m = Math.max(kind === 'xp' ? 40 : 4000, ...vals); const step = kind === 'xp' ? 20 : 2000; hi = Math.ceil(m / step) * step; }
  const x0 = padL, bw = (W - padL) / data.length;
  const y = (v) => H - padB - ((v - lo) / (hi - lo || 1)) * (H - padB - padT);
  const xc = (i) => x0 + i * bw + bw / 2;
  const tick = (v) => kind === 'pas' ? (v >= 1000 ? `${Math.round(v / 1000)}k` : v) : kind === 'sommeil' ? `${v}h` : String(v).replace('.', ',');
  const grid = [lo, (lo + hi) / 2, hi].map((v) => `<line x1="${padL}" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="rgba(107,85,58,.18)"/><text x="${padL - 5}" y="${y(v) + 4}" text-anchor="end" font-size="10" fill="#6b553a">${tick(Math.round(v * 10) / 10)}</text>`).join('');
  const thr = kind === 'xp' ? `<line x1="${padL}" x2="${W}" y1="${y(RULES.validDayXp)}" y2="${y(RULES.validDayXp)}" stroke="#3d6b3a" stroke-dasharray="3 3"/><text x="${W}" y="${y(RULES.validDayXp) - 3}" text-anchor="end" font-size="9" fill="#3d6b3a">jour validé</text>` : '';
  const labels = data.map((d, i) => {
    const show = data.length <= 14 || (data.length - 1 - i) % 7 === 0;
    return show ? `<text x="${xc(i)}" y="${H - 6}" text-anchor="middle" font-size="10" fill="#6b553a">${data.length <= 14 ? DAYS[dateOf(d.day).getDay()] : dateOf(d.day).getDate()}</text>` : '';
  }).join('');
  let marks = '';
  if (bars) {
    marks = data.map((d, i) => {
      const v = d.v || 0, x = x0 + i * bw + (bw > 8 ? 1.5 : .5), w = bw - (bw > 8 ? 3 : 1), h = Math.max(0, y(0) - y(v));
      const r = Math.min(3, w / 2, h), yy = y(v), sel = chartSel === d.day;
      const path = h > 0 ? `M${x},${y(0)} V${yy + r} Q${x},${yy} ${x + r},${yy} H${x + w - r} Q${x + w},${yy} ${x + w},${yy + r} V${y(0)} Z` : '';
      return `<g data-action="chart-sel" data-day="${d.day}"><rect x="${x0 + i * bw}" y="${padT}" width="${bw}" height="${H - padT}" fill="transparent"/>${path ? `<path d="${path}" fill="${sel ? '#7a5410' : '#b8862b'}"/>` : ''}</g>`;
    }).join('');
  } else {
    let dpath = '', open = false;
    data.forEach((d, i) => { if (d.v === null) { if (kind !== 'poids') open = false; return; } dpath += `${open ? 'L' : 'M'}${xc(i).toFixed(1)},${y(d.v).toFixed(1)} `; open = true; });
    marks = `<path d="${dpath}" fill="none" stroke="#6b553a" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>` +
      data.map((d, i) => `<g data-action="chart-sel" data-day="${d.day}"><rect x="${x0 + i * bw}" y="${padT}" width="${bw}" height="${H - padT}" fill="transparent"/>${d.v !== null ? `<circle cx="${xc(i)}" cy="${y(d.v)}" r="${chartSel === d.day ? 5 : 3.2}" fill="${chartSel === d.day ? '#7a5410' : '#b8862b'}" stroke="#3a2a18" stroke-width="1"/>` : ''}</g>`).join('');
  }
  const sel = chartSel && data.find((d) => d.day === chartSel);
  const tip = sel ? `${fmtDay(sel.day)} : <b>${sel.v !== null ? fmtVal(kind, sel.v) : 'rien de noté'}</b>`
    : vals.length ? summary(kind, vals) : '';
  const svg = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${KINDS.find((x) => x.k === kind).label} sur ${data.length} jours">${grid}${thr}${marks}${labels}</svg>`;
  return `${vals.length || kind === 'xp' ? svg : `<p class="small muted empty-chart">${EMPTY[kind]}</p>`}
    <p class="small muted" style="margin:4px 0 0">${tip || 'Touche un jour pour voir le détail.'}</p>
    ${vals.length ? `<details class="small"><summary>Voir en tableau</summary><ul class="log">${data.filter((d) => d.v !== null).reverse().map((d) => `<li><span class="lbl">${fmtDay(d.day)}</span><span class="xp">${fmtVal(kind, d.v)}</span></li>`).join('')}</ul></details>` : ''}`;
}
const EMPTY = {
  pas: 'Aucun pas noté ces 30 derniers jours. Ils s’ajoutent au bilan du soir ou avec 👣 sur l’accueil.',
  sommeil: 'Aucune nuit notée ces 30 derniers jours. Le sommeil se note dans le Cahier.',
  energie: 'Aucune énergie notée ces 30 derniers jours. Elle se note le matin sur l’accueil.',
  poids: 'Aucune pesée ces 30 derniers jours.',
};
function summary(kind, vals) {
  const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
  if (kind === 'xp') return `Moyenne : ${Math.round(avg)} XP par jour.`;
  if (kind === 'pas') return `Moyenne : ${num(Math.round(avg))} pas sur ${vals.length} jour${vals.length > 1 ? 's' : ''} noté${vals.length > 1 ? 's' : ''}.`;
  if (kind === 'sommeil') return `Moyenne : ${fmtDur(Math.round(avg * 60))} sur ${vals.length} nuit${vals.length > 1 ? 's' : ''}.`;
  if (kind === 'energie') return `Moyenne : ${String(Math.round(avg * 10) / 10).replace('.', ',')}/5 sur ${vals.length} jour${vals.length > 1 ? 's' : ''}.`;
  return `Dernière pesée : ${fmtVal('poids', vals.at(-1))}.`;
}

function weightForm() {
  const s = app.state, wk = weekKey(app.D.today), cur = s.weights?.[wk];
  return `<form data-form="weight" class="weight-form">
    <label class="field"><span>Pesée de la semaine${cur ? ` (notée le ${fmtDay(cur.day)})` : ''}</span>
      <input type="number" name="kg" inputmode="decimal" step="0.1" min="${WEIGHT.min}" max="${WEIGHT.max}" value="${cur?.kg ?? ''}" placeholder="kg"></label>
    <button class="btn alt small" type="submit">${cur ? 'Corriger' : 'Enregistrer'}</button>
  </form>
  <p class="small muted">Une seule pesée par semaine, jamais tous les jours : le poids bouge naturellement d’un jour à l’autre. C’est une information parmi d’autres, pas une note.</p>`;
}

export function chartsCard() {
  const kind = app.ui.chartKind || 'xp';
  return `<section class="card">
    <h2>Courbes <small>· ${kind === 'xp' ? `${CHARTS.xpDays} derniers jours` : `${CHARTS.days} derniers jours`}</small></h2>
    <div class="seg" role="tablist">${KINDS.map((x) => `<button role="tab" aria-selected="${x.k === kind}" data-action="chart-kind" data-k="${x.k}">${x.label}</button>`).join('')}</div>
    ${chart(kind)}
    ${kind === 'poids' ? weightForm() : ''}
  </section>`;
}

export const actions = {
  'chart-sel': (el) => { chartSel = chartSel === el.dataset.day ? null : el.dataset.day; app.renderFn(); },
  'chart-kind': (el) => { app.ui.chartKind = el.dataset.k; chartSel = null; app.renderFn(); },
  'form:weight': (form) => {
    const kg = Math.round(Number(String(new FormData(form).get('kg')).replace(',', '.')) * 10) / 10;
    if (!(kg >= WEIGHT.min && kg <= WEIGHT.max)) { toast(`Entre ${WEIGHT.min} et ${WEIGHT.max} kg, s’il te plaît.`); return; }
    const day = app.D.today;
    commit((s) => { s.weights[weekKey(day)] = { kg, day, ts: Date.now() }; });
    toast('✓ Pesée notée pour la semaine.');
  },
};
