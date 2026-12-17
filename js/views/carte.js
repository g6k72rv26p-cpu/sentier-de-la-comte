// Carte du voyage : dessin SVG original, style parchemin. Le héros avance avec les pas cumulés.
import { STOPS } from '../map.js';
import { MAP } from '../config.js';
import { CHAPTERS } from '../chapters.js';
import { app } from '../core.js';
import { esc, num, fmtDay, openSheet } from '../ui.js';

const W = 360, H = 560;
// Bandes de régions (une par chapitre), du sud (bas) au nord (haut)
const BANDS = [[455, 560], [352, 455], [284, 352], [200, 284], [112, 200], [0, 112]];

// ---------------------------------------------------------------- géométrie du chemin
function ctrl(i) {
  const a = STOPS[i], b = STOPS[i + 1];
  const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1;
  const k = (i % 2 ? 1 : -1) * Math.min(26, L * 0.25);
  return { x: (a.x + b.x) / 2 - (dy / L) * k, y: (a.y + b.y) / 2 + (dx / L) * k };
}
const bez = (a, c, b, t) => ({ x: (1 - t) ** 2 * a.x + 2 * (1 - t) * t * c.x + t * t * b.x, y: (1 - t) ** 2 * a.y + 2 * (1 - t) * t * c.y + t * t * b.y });
const r1 = (n) => Math.round(n * 10) / 10;
export function heroPos(m) {
  if (m.done) return STOPS.at(-1);
  return bez(STOPS[m.idx], ctrl(m.idx), STOPS[m.idx + 1], m.t);
}
function samples(upToSeg = STOPS.length - 1, lastT = 1) {
  const pts = [STOPS[0]];
  for (let i = 0; i < Math.min(upToSeg + 1, STOPS.length - 1); i++) {
    const tMax = i === upToSeg ? lastT : 1;
    for (let k = 1; k <= 16; k++) pts.push(bez(STOPS[i], ctrl(i), STOPS[i + 1], (k / 16) * tMax));
  }
  return pts;
}

// ---------------------------------------------------------------- décor (tiré une fois, reproductible)
function rng(seed) { return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }
let DECOR = null;
function decor() {
  if (DECOR) return DECOR;
  const R = rng(20261217), path = samples();
  const labels = STOPS.map((s) => { const w = s.name.length * 5.4 + 14; return s.side === 'l' ? [s.x - w, s.y - 12, s.x, s.y + 8] : [s.x, s.y - 12, s.x + w, s.y + 8]; });
  const free = (x, y, d = 15) => path.every((p) => Math.hypot(p.x - x, p.y - y) > d) && STOPS.every((s) => Math.hypot(s.x - x, s.y - y) > 26)
    && labels.every(([a, b, c, e]) => x < a - 8 || x > c + 8 || y < b - 6 || y > e + 10);
  const scatter = (band, n, fn, pad = 14, d = 15, rise = 0) => {
    const out = [];
    for (let tries = 0; out.length < n && tries < n * 40; tries++) {
      const x = 14 + R() * (W - 28), y = band[0] + pad + R() * (band[1] - band[0] - pad * 2);
      if (free(x, y, d) && (!rise || free(x, y - rise, d)) && out.every((o) => Math.hypot(o.x - x, o.y - y) > 17 + rise / 2)) out.push({ x, y });
    }
    return out.map(fn).join('');
  };
  const grass = ({ x, y }) => `<path d="M${r1(x)} ${r1(y)}q1.5-6 3 0m1 0q1.5-7 3 0m1 0q1.5-5 3 0" class="d-grass"/>${R() > .6 ? `<circle cx="${r1(x + 9)}" cy="${r1(y - 2)}" r="1.6" class="d-flower"/>` : ''}`;
  const tree = ({ x, y }) => R() > .5
    ? `<path d="M${r1(x)} ${r1(y)}v-5" class="d-trunk"/><circle cx="${r1(x)}" cy="${r1(y - 10)}" r="${r1(6 + R() * 3)}" class="d-tree"/>`
    : `<path d="M${r1(x)} ${r1(y)}v-4M${r1(x - 7)} ${r1(y - 4)}l7-15 7 15z" class="d-pine"/>`;
  const hill = ({ x, y }) => `<path d="M${r1(x - 16)} ${r1(y)}q16-${r1(12 + R() * 8)} 32 0" class="d-hill"/>`;
  const marsh = ({ x, y }) => R() > .45
    ? `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="${r1(9 + R() * 8)}" ry="3.5" class="d-water"/>`
    : `<path d="M${r1(x)} ${r1(y)}v-9m3 9v-12m3 12v-8" class="d-reed"/>`;
  const mount = ({ x, y }) => { const h = 18 + R() * 14, w = h * .9; return `<path d="M${r1(x - w)} ${r1(y)}L${r1(x)} ${r1(y - h)}L${r1(x + w)} ${r1(y)}z" class="d-mount"/><path d="M${r1(x - w * .3)} ${r1(y - h * .7)}L${r1(x)} ${r1(y - h)}L${r1(x + w * .3)} ${r1(y - h * .7)}l-${r1(w * .15)} 3-${r1(w * .15)}-3-${r1(w * .15)} 3z" class="d-snow"/>`; };
  const rock = ({ x, y }) => `<path d="M${r1(x - 6)} ${r1(y)}l3-6 5-1 4 7z" class="d-rock"/>`;
  DECOR = [
    scatter(BANDS[0], 16, grass),
    scatter(BANDS[1], 26, tree, 10, 15, 10),
    scatter(BANDS[2], 10, hill),
    scatter(BANDS[3], 16, marsh),
    scatter(BANDS[4], 9, mount, 22, 24, 18),
    scatter(BANDS[5], 6, rock),
  ].join('');
  return DECOR;
}

// Le village, la citadelle, la rivière, la rose des vents
const SPECIAL = `
  <path d="M360 300C255 330 170 304 142 330S236 410 236 470 318 512 360 532" class="d-river"/>
  <g class="d-house"><path d="M150 548h16v-10l-8-7-8 7z"/><path d="M206 552h14v-9l-7-6-7 6z"/><path d="M128 532h12v-8l-6-5-6 5z"/></g>
  <g class="d-castle" transform="translate(-84 6)"><path d="M168 54v-22h6v4h4v-4h6v4h4v-4h6v22z"/><path d="M160 54v-30h8v30M200 54v-30h8v30"/><path d="M158 24l6-9 6 9M198 24l6-9 6 9" class="d-roof"/></g>
  <circle cx="326" cy="38" r="15" class="d-sun"/>
  <g class="d-compass" transform="translate(34 40)"><circle r="17"/><path d="M0-15L4 0 0 15-4 0z"/><path d="M0-15L4 0H-4z" class="n"/><text y="-20" text-anchor="middle">N</text></g>`;

// ---------------------------------------------------------------- rendu
export function mapSvg(D, { small = false } = {}) {
  const m = D.map, cur = D.chapterIdx;
  const all = samples();
  const pathD = 'M' + all.map((p) => `${r1(p.x)} ${r1(p.y)}`).join('L');
  const walked = samples(m.done ? STOPS.length - 2 : m.idx, m.done ? 1 : m.t);
  const walkD = 'M' + walked.map((p) => `${r1(p.x)} ${r1(p.y)}`).join('L');
  const hero = heroPos(m);
  const bands = BANDS.map(([a, b], i) => {
    const ch = CHAPTERS[i];
    if (!ch) return '';
    const on = i === cur;
    return `<g class="band ${on ? 'on' : ''}">
      ${on ? `<rect x="4" y="${a + 2}" width="${W - 8}" height="${b - a - 4}" rx="12" class="band-on"/>` : ''}
      ${i ? `<path d="M8 ${b}q45-6 90 0t90 0 90 0 74 0" class="band-sep"/>` : ''}
      <text x="${W / 2}" y="${(a + b) / 2 + 6}" text-anchor="middle" class="region" fill="${ch.color}">${esc(ch.region.replace(/^(Les|La|Le) /, ''))}</text>
      ${on ? `<text x="${W - 12}" y="${b - 8}" text-anchor="end" class="band-tag">${esc(ch.act)} · en cours</text>` : ''}
    </g>`;
  }).join('');
  const stops = STOPS.map((s, i) => {
    const got = i <= m.idx;
    const lx = s.side === 'l' ? s.x - 11 : s.x + 11;
    return `<g class="stop ${got ? 'got' : ''} ${i === m.next ? 'next' : ''}" data-action="map-stop" data-i="${i}">
      <circle cx="${s.x}" cy="${s.y}" r="16" fill="transparent"/>
      <circle cx="${s.x}" cy="${s.y}" r="${got ? 6.5 : 5}" class="mk" ${got ? `style="fill:${CHAPTERS[s.ch]?.color || '#7a5410'}"` : ''}/>
      <text x="${lx}" y="${s.y + 3.5}" text-anchor="${s.side === 'l' ? 'end' : 'start'}" class="lbl">${esc(s.name)}</text>
    </g>`;
  }).join('');
  return `<svg class="map ${small ? 'small' : ''}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Carte du voyage : ${esc(STOPS[m.idx].name)}, ${num(m.total)} pas cumulés">
    <defs>
      <radialGradient id="parch" cx="50%" cy="45%" r="75%"><stop offset="0" stop-color="#f7ead0"/><stop offset=".75" stop-color="#ecd7aa"/><stop offset="1" stop-color="#d9bb83"/></radialGradient>
    </defs>
    <rect width="${W}" height="${H}" rx="16" fill="url(#parch)"/>
    <rect x="5" y="5" width="${W - 10}" height="${H - 10}" rx="12" class="frame"/>
    ${bands}
    ${decor()}
    ${SPECIAL}
    <path d="${pathD}" class="trail"/>
    <path d="${walkD}" class="trail walked"/>
    ${stops}
    <g class="hero-mk" transform="translate(${r1(hero.x)} ${r1(hero.y)})"><ellipse cy="12" rx="9" ry="3" class="shadow"/><g class="bob"><circle r="11.5"/><text y="5" text-anchor="middle">🚶</text></g></g>
  </svg>`;
}

export function mapCard() {
  const D = app.D, m = D.map;
  const here = STOPS[m.idx], next = m.next !== null ? STOPS[m.next] : null;
  return `<section class="card carte">
    <h2>🗺️ La carte du voyage <small>· ${num(m.total)} pas cumulés</small></h2>
    ${mapSvg(D)}
    <div class="map-info">
      <p><b>${here.icon} ${esc(here.name)}</b>${m.days[m.idx] && m.idx ? ` <span class="small muted">· atteint le ${fmtDay(m.days[m.idx])}</span>` : ''}</p>
      <p class="small">${esc(here.desc)}</p>
      ${next ? `<p class="small muted">Prochaine étape : <b>${esc(next.name)}</b>, encore ${num(m.toNext)} pas.</p>` : '<p class="small"><b>Tu as traversé toute la carte.</b> D’autres terres t’attendent peut-être…</p>'}
      <p class="small muted">Chaque région de la carte est celle d’un chapitre du mois. Note tes pas (bilan du soir ou 👣 sur l’accueil) pour avancer.</p>
    </div>
  </section>`;
}

export const actions = {
  'map-stop': (el) => {
    const i = Number(el.dataset.i), s = STOPS[i], m = app.D.map, got = i <= m.idx;
    const ch = CHAPTERS[s.ch];
    openSheet(`<div class="center"><div style="font-size:44px">${got ? s.icon : '❔'}</div>
      <div class="q">${esc(s.name)}</div>
      <p class="small muted">${ch ? `${esc(ch.act)} · ${esc(ch.region)}` : ''}${got && m.days[i] && i ? ` · atteint le ${fmtDay(m.days[i])}` : ''}</p>
      ${got ? `<p>${esc(s.desc)}</p>` : `<p>Encore <b>${num(MAP.stepsAt[i] - m.total)} pas</b> pour découvrir ce lieu.</p>`}
      <button class="btn alt small" data-action="close-sheet">Fermer</button></div>`);
  },
};
