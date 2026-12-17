// Page « Succès » : trophées surprises (ouverte depuis Mon héros).
import { SKILL } from '../data.js';
import { TROPHY } from '../config.js';
import { app } from '../core.js';
import { esc, fmtDay } from '../ui.js';

export function view() {
  const D = app.D;
  const list = D.trophies;
  const got = list.filter((x) => x.day);
  const cards = list.map((x) => x.day
    ? `<div class="trophy on"><div class="ic">${x.t.icon}</div><b>${esc(x.t.name)}</b><p>${esc(x.t.desc)}</p>
        <p class="small muted">${fmtDay(x.day)} · ${x.xp ? `+${x.xp} XP ${SKILL[x.t.skill].name}` : 'mérité avant cette version'}</p></div>`
    : `<div class="trophy locked"><div class="ic">❔</div><b>Succès caché</b><p class="small muted"><i>${esc(x.t.hint)}</i></p></div>`).join('');
  return `
  <button class="btn alt small back" data-action="go" data-tab="heros">← Mon héros</button>
  <section class="card center">
    <div style="font-size:40px">🏆</div>
    <h2>Succès <small>${got.length}/${list.length}</small></h2>
    <p class="small muted">Des surprises semées le long du chemin. Chacune rapporte ${TROPHY.xp} XP symboliques, sans jamais compter dans les plafonds.</p>
  </section>
  <section class="trophies">${cards}</section>`;
}
export const actions = {};
