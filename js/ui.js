// Petits utilitaires d'interface partagés par les écrans
import { keyToDate } from './engine.js';

export const $ = (s, r = document) => r.querySelector(s);
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
export const euro = (n) => `${Math.round(n * 100) / 100} €`.replace('.', ',');
export const pct = (a, b) => (b ? Math.max(0, Math.min(100, (a / b) * 100)) : 0);
export const num = (n) => Number(n || 0).toLocaleString('fr-FR');
export const DAYS = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];
export const dateOf = keyToDate;
export const fmtDay = (k) => dateOf(k).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
export const fmtLong = (k) => dateOf(k).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
export const fmtMonth = (k) => { const s = dateOf(k.length === 7 ? k + '-01' : k).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }); return s[0].toUpperCase() + s.slice(1); };
export const fmtDur = (min) => (min == null ? '' : `${Math.floor(min / 60)}h${String(min % 60).padStart(2, '0')}`);

// « 340 / 500 XP », affiché entre le titre et sa barre
export const xpLine = (xp, need, extra = '') => `<div class="xpline"><b>${num(xp)}</b> / ${num(need)} XP${extra}</div>`;

const prevBars = new Map();
export function bar(key, value, max, color, cls = '') {
  const w = pct(value, max);
  return `<div class="bar ${cls} ${w >= 100 ? 'full' : ''}" style="--c:${color}"><i data-bar="${key}" data-w="${w}"></i></div>`;
}
export function animateBars(root) {
  root.querySelectorAll('[data-bar]').forEach((el) => {
    const k = el.dataset.bar, w = el.dataset.w;
    const from = prevBars.has(k) ? prevBars.get(k) : 0;
    el.style.transition = 'none';
    el.style.width = from + '%';
    el.getBoundingClientRect();
    el.style.transition = '';
    requestAnimationFrame(() => { el.style.width = w + '%'; });
    prevBars.set(k, w);
  });
}

let onSheetClose = null;
export function openSheet(html, { onClose } = {}) {
  $('#sheetBody').innerHTML = html;
  $('#sheet').hidden = false;
  onSheetClose = onClose || null;
}
export function closeSheet() {
  $('#sheet').hidden = true; $('#sheetBody').innerHTML = '';
  const f = onSheetClose; onSheetClose = null; if (f) f();
}
export const sheetOpen = () => !$('#sheet').hidden;

export function showModal(html, btn = 'En route !') {
  const m = $('#modal');
  m.innerHTML = `<div class="modal-card">${html}<button class="btn" style="margin-top:12px" data-action="close-modal">${btn}</button></div>`;
  m.hidden = false;
}
export function toast(text, cls = '') {
  const t = document.createElement('div');
  t.className = 'toast ' + cls;
  t.textContent = text;
  $('#toasts').appendChild(t);
  setTimeout(() => t.remove(), 4600);
}
export function floatXp(text, r) {
  if (!r) return;
  const el = document.createElement('div');
  el.className = 'float-xp';
  el.textContent = text;
  el.style.left = (r.left + r.width / 2) + 'px';
  el.style.top = (r.top + r.height / 2) + 'px';
  $('#fx').appendChild(el);
  setTimeout(() => el.remove(), 1400);
}
export function sparkles() {
  const fx = $('#fx');
  for (let i = 0; i < 28; i++) {
    const s = document.createElement('i');
    s.className = 'spark';
    const a = Math.random() * Math.PI * 2, d = 80 + Math.random() * 140;
    s.style.left = innerWidth / 2 + 'px'; s.style.top = innerHeight / 2.4 + 'px';
    s.style.setProperty('--dx', Math.cos(a) * d + 'px');
    s.style.setProperty('--dy', Math.sin(a) * d + 'px');
    s.style.animationDelay = Math.random() * 0.2 + 's';
    fx.appendChild(s);
    setTimeout(() => s.remove(), 1300);
  }
}
