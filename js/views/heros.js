// Écran « Mon héros » : avatar, compétences, graphique, équipement, héritage.
import { RULES, SKILLS, SKILL, QUESTS, RANKS, GEAR } from '../data.js';
import { addDays } from '../engine.js';
import { app } from '../core.js';
import { avatarSvg } from '../avatar.js';
import { esc, euro, bar, xpLine, DAYS, dateOf, fmtDay } from '../ui.js';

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
    const how = g.quest ? `quête ${QUESTS[g.quest].title.toLowerCase()}` : g.weekly ? 'une semaine aux 3 défis relevés' : `${SKILL[g.skill].name} niv. ${g.level}`;
    return `<div class="${have ? 'have' : ''}">${have ? '✓' : '🔒'} ${g.name}${have ? '' : `<div class="muted" style="font-size:13px">${how}</div>`}</div>`;
  }).join('');
  const ups = D.levelUps.slice(-6).reverse().map((u) => `<li><span>${SKILL[u.skill].icon}</span><span class="lbl">${SKILL[u.skill].name} → niv. ${u.level}</span><span class="muted small">${fmtDay(u.day)}</span></li>`).join('');
  const L = s.legacy;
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
    </div>
  </section>
  <section class="card">
    <h2>Compétences <small>· 5 jours réguliers sur 7 pour monter (${D.gate.count}/7)</small></h2>
    ${rows}
    ${L && (L.nageXp || L.globalBonus) ? `<p class="small muted legacy">🌊 <b>Héritage de la Nage</b> (niv. ${L.nageLevel}) : ${L.nageXp} XP versés en Endurance${L.globalBonus ? `, +${L.globalBonus} niveau${L.globalBonus > 1 ? 'x' : ''} global${L.globalBonus > 1 ? 'aux' : ''} conservé${L.globalBonus > 1 ? 's' : ''}` : ''}.</p>` : ''}
  </section>
  <section class="card">
    <h2>Progression <small>· XP par jour, 14 derniers jours</small></h2>
    ${chart()}
  </section>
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

function chart() {
  const D = app.D;
  const data = D.cumulative.slice(-14);
  while (data.length < 14) data.unshift({ day: addDays(data[0]?.day || D.today, -1), dayXp: 0, empty: true });
  const W = 340, H = 150, padL = 26, padB = 22, padT = 18;
  const max = Math.max(40, ...data.map((d) => d.dayXp));
  const top = Math.ceil(max / 20) * 20;
  const bw = (W - padL) / data.length;
  const y = (v) => H - padB - (v / top) * (H - padB - padT);
  const grid = [0, top / 2, top].map((v) => `<line x1="${padL}" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="rgba(107,85,58,.18)"/><text x="${padL - 5}" y="${y(v) + 4}" text-anchor="end" font-size="10" fill="#6b553a">${v}</text>`).join('');
  const thr = `<line x1="${padL}" x2="${W}" y1="${y(RULES.validDayXp)}" y2="${y(RULES.validDayXp)}" stroke="#3d6b3a" stroke-dasharray="3 3"/><text x="${W}" y="${y(RULES.validDayXp) - 3}" text-anchor="end" font-size="9" fill="#3d6b3a">jour validé</text>`;
  const bars = data.map((d, i) => {
    const x = padL + i * bw + 2, w = bw - 4, h = Math.max(0, y(0) - y(d.dayXp));
    const r = Math.min(4, w / 2, h);
    const yy = y(d.dayXp);
    const path = h > 0 ? `M${x},${y(0)} V${yy + r} Q${x},${yy} ${x + r},${yy} H${x + w - r} Q${x + w},${yy} ${x + w},${yy + r} V${y(0)} Z` : '';
    const sel = chartSel === d.day;
    return `<g data-action="chart-sel" data-day="${d.day}">
      <rect x="${padL + i * bw}" y="${padT}" width="${bw}" height="${H - padT}" fill="transparent"/>
      ${path ? `<path d="${path}" fill="${sel ? '#7a5410' : '#b8862b'}"/>` : ''}
      <text x="${x + w / 2}" y="${H - 6}" text-anchor="middle" font-size="10" fill="#6b553a">${DAYS[dateOf(d.day).getDay()]}</text>
      ${sel ? `<text x="${x + w / 2}" y="${yy - 5}" text-anchor="middle" font-size="11" font-weight="700" fill="#3a2a18">${d.dayXp}</text>` : ''}
    </g>`;
  }).join('');
  const selTxt = chartSel && data.find((d) => d.day === chartSel);
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="XP gagnée par jour sur 14 jours">${grid}${thr}${bars}</svg>
    <p class="small muted" style="margin:4px 0 0">${selTxt ? `${fmtDay(selTxt.day)} : <b>${selTxt.dayXp} XP</b>` : 'Touche une barre pour voir le détail.'}</p>
    <details class="small"><summary>Voir en tableau</summary><ul class="log">${data.filter((d) => !d.empty).map((d) => `<li><span class="lbl">${fmtDay(d.day)}</span><span class="xp">${d.dayXp}</span></li>`).join('')}</ul></details>`;
}

export const actions = {
  'chart-sel': (el) => { chartSel = chartSel === el.dataset.day ? null : el.dataset.day; app.renderFn(); },
};
