// Écran « Jour » : saisie rapide, pas, bilan du soir, mauvais jour, reprise douce, souvenir.
import { RULES, SKILLS, SKILL, QUESTS, COMFORT, TIPS, CAP_MSGS, GENTLE_MSGS, BADDAY_MSGS } from '../data.js';
import { STEPS, COURSE } from '../config.js';
import { addDays, ACT, ALL_ACTS, activityStatus, uid, stepsXp } from '../engine.js';
import { applySteps } from '../integrations.js';
import { app, commit, go } from '../core.js';
import { avatarSvg } from '../avatar.js';
import { globalXp } from './heros.js';
import { quickRow, energyCard, fordCard, tick } from './veillee.js';
import { adjustBanner, councilCard } from './conseil.js';
import { ENERGY_LEVELS } from '../data.js';
import { $, esc, pick, euro, num, bar, xpLine, DAYS, dateOf, fmtDay, openSheet, closeSheet, toast } from '../ui.js';
import * as sfx from '../sfx.js';

const S = () => app.state;
const D = () => app.D;

// ---------------------------------------------------------------- vue
export function view() {
  const d = D();
  const top = adjustBanner() + councilCard() + memoryCard() + painCard();
  if (d.badDay && !app.ui.showFull) return top + badDayView() + quickRow();
  if (d.gentle && !app.ui.showFull) return top + gentleView() + quickRow();
  return top + (d.energy === null ? energyCard() : '') + fullView();
}
export function mounted() { if (S().veillee) tick(); }

function memoryCard() {
  const m = D().memory;
  if (!m) return '';
  const excerpt = m.text.length > 220 ? m.text.slice(0, 220).trim() + '…' : m.text;
  return `<section class="card memory">
    <h2>📕 Il y a un mois, dans ton Livre Rouge…</h2>
    <p class="small muted">${fmtDay(m.day)} (il y a ${m.ago} jours)</p>
    <blockquote>${esc(excerpt)}</blockquote>
    <div class="btn-row"><button class="btn alt small" data-action="memory-open" data-day="${m.day}">Lire la page</button><button class="btn alt small" data-action="memory-dismiss">Merci 🌿</button></div>
  </section>`;
}

function badDayView() {
  const d = D();
  return `<section class="card center rain">
    <div style="font-size:44px">🌧️</div>
    <h2 style="font-size:20px">Jour de pluie</h2>
    ${S().badDays[d.today] === 'energie' ? `<p class="small muted">Énergie ${ENERGY_LEVELS[d.energy - 1]?.icon || ''} ${d.energy}/5 ce matin : la version légère t’est proposée.</p>` : ''}
    <p>${esc(BADDAY_MSGS[dateOf(d.today).getDate() % BADDAY_MSGS.length])}</p>
    ${d.miniDone
      ? `<p class="big-ok">✓ C’est fait.</p><p>Ta série est protégée${d.streak.current ? ` (🔥 ${d.streak.current} j)` : ''}. Repose-toi, vraiment.</p>`
      : `<div class="stack">
          <button class="btn green" data-action="mini" data-act="mini_marche">🚶 5 minutes de marche</button>
          <button class="btn alt" data-action="mini" data-act="mini_case">☑️ Juste une case : je suis là</button>
        </div>
        <p class="small muted">Une seule des deux suffit à garder ta série.</p>`}
  </section>
  <div class="btn-row">
    <button class="btn alt small" data-action="bad-day">☀️ Ça va mieux</button>
    <button class="btn alt small" data-action="show-full">Voir toute la journée</button>
  </div>`;
}

function gentleView() {
  const d = D();
  return `<section class="card center">
    <div style="font-size:44px">🌄</div>
    <h2 style="font-size:20px">Bon retour, voyageur</h2>
    <p>${esc(GENTLE_MSGS[dateOf(d.today).getDate() % GENTLE_MSGS.length])}</p>
    <button class="tiny-box" data-action="mini" data-act="mini_case"><span class="box"></span><span>Je reprends la route</span></button>
    <p class="small muted">Une seule case. Rien d’autre n’est demandé aujourd’hui.</p>
  </section>
  <button class="btn alt small" data-action="show-full">Voir toute la journée</button>`;
}

function fullView() {
  const d = D(), s = S();
  const st = d.streak;
  const valid = d.validated.has(d.today);
  const bilanDone = !!s.bilans[d.today];
  const h = new Date().getHours();
  const evening = h >= 18 || h < RULES.dayStartHour;
  const steps = s.steps[d.today]?.n;

  const tiles = SKILLS.map((sk) => {
    const k = d.skills[sk.id];
    const capped = k.todayXp >= RULES.skillDailyCap;
    return `<button class="tile ${capped ? 'capped' : ''}" style="--c:${sk.color}" data-action="open-skill" data-skill="${sk.id}">
      ${k.ready ? '<span class="ready">Prête ✦</span>' : ''}
      <span class="lv">Niv. ${k.level}</span>
      <div class="ic">${sk.icon}</div>
      <div class="nm">${sk.name}</div>
      ${xpLine(k.xp, k.need)}
      ${bar('t-' + sk.id, k.xp, k.need, sk.color, 'thin')}
      <div class="sub">${capped ? 'Plafond du jour ✓' : `Aujourd’hui ${k.todayXp}/${RULES.skillDailyCap}`}</div>
    </button>`;
  }).join('');

  const wk = d.weekCur;
  const wkDone = wk ? wk.items.filter((x) => x.doneDay).length : 0;

  return `
  <section class="card">
    <div class="herostrip">
      <div class="av">${avatarSvg(d)}</div>
      <div class="info">
        <div class="rank">${d.rank.name}</div>
        ${globalXp(d, true)}
        <div class="chips">
          <span class="chip ${st.current ? 'good' : ''}">🔥 Série ${st.current} j</span>
          <span class="chip" title="Nuits à l’auberge">🛏️ ${st.inn} nuit${st.inn > 1 ? 's' : ''}</span>
        </div>
      </div>
    </div>
  </section>
  ${morale()}
  <section class="card">
    <div class="row between"><h2>XP du jour</h2><span class="chip ${valid ? 'good' : ''}">${valid ? 'Jour validé ✓' : `Encore ${Math.max(0, RULES.validDayXp - d.todayXp)} XP`}</span></div>
    ${bar('day', d.todayXp, RULES.globalDailyCap)}
    <div class="row between small muted" style="margin-top:4px"><span>${d.todayXp} / ${RULES.globalDailyCap} (plafond)${d.todayBonus ? ` · +${d.todayBonus} bonus` : ''}</span><span>Régularité : ${d.gate.count}/7</span></div>
    ${weekDots()}
    <button class="steps-row" data-action="steps">
      <span>👣</span><span class="t">${steps ? `<b>${num(steps)} pas</b> aujourd’hui` : 'Noter mes pas du jour'}</span>
      <span class="x">${steps ? `+${stepsXp(steps)} XP` : '＋'}</span>
    </button>
  </section>
  ${quickRow()}
  ${fordCard()}
  <section><div class="tiles">${tiles}</div></section>
  <section style="margin:14px 0">
    <button class="btn ${bilanDone ? 'alt' : evening ? 'night' : 'alt'}" data-action="bilan">${bilanDone ? '✓ Bilan du soir fait · refaire' : '🌙 Bilan du soir · 30 s'}</button>
  </section>
  ${wk ? `<button class="card linkcard" data-action="go" data-tab="quetes">
      <div class="row between"><b class="cinzel">🗺️ Défis de la semaine</b><span class="chip ${wkDone === wk.items.length ? 'good' : ''}">${wkDone}/${wk.items.length}</span></div>
      <div class="small muted">${wk.items.map((x) => `${x.doneDay ? '✓' : '○'} ${esc(challengeTitle(x.ch))}`).join(' · ')}</div>
    </button>` : ''}
  <section class="card">
    <h2>Chronique du jour</h2>
    ${chronicle()}
  </section>`;
}

export const challengeTitle = (ch) => ch.title.replace('{bedtime}', (S().settings.bedtime || '23:00').replace(':', 'h'));

function chronicle() {
  const d = D();
  const evs = (d.days[d.today]?.events || []).slice().reverse().filter((e) => e.act !== 'b_rien');
  if (!evs.length) return `<p class="muted small">Rien encore aujourd’hui. Une seule action de 5 minutes suffit pour valider la journée.</p>`;
  return `<ul class="log">${evs.map((e) => {
    const g = d.granted[e.id] ?? 0;
    const sk = SKILL[e.skill];
    let label = ACT[e.act].label, undo = '';
    if (e.act === 'pas') { label = `${num(e.steps)} pas`; undo = `data-action="steps"`; }
    else if (e.act === 'habit') { label = `Cahier : ${e.label}`; }
    else if (e.act === 'gue') { label = 'Jour du Gué : repos choisi'; }
    else if (e.bonus) { label = `${e.act === 'defi' ? 'Défi relevé' : 'Quête de chapitre'} : ${e.label}`; }
    else if (!ACT[e.act].synthetic) undo = `data-action="undo" data-id="${e.id}"`;
    return `<li><span>${e.bonus ? '🏅' : sk.icon}</span><span class="lbl">${esc(label)}${e.euros ? ` <span class="muted">· +${euro(e.euros)}</span>` : ''}</span>
      <span class="xp ${g ? '' : 'zero'}">+${g}</span>
      ${undo ? `<button class="undo" ${undo} aria-label="${e.act === 'pas' ? 'Modifier' : 'Annuler'}">${e.act === 'pas' ? '✎' : '✕'}</button>` : '<span style="width:40px"></span>'}</li>`;
  }).join('')}</ul>`;
}

function weekDots() {
  const d = D();
  let html = '';
  for (let i = 6; i >= 0; i--) {
    const k = addDays(d.today, -i);
    const ok = d.validated.has(k), inn = d.streak.innDays.has(k), gue = d.ford.days.includes(k);
    const ic = gue && ok ? '🌊' : ok ? '✓' : inn ? '🛏️' : i === 0 ? '·' : '';
    html += `<div class="d">${DAYS[dateOf(k).getDay()]}<div class="dot ${ok ? 'ok' : inn ? 'inn' : ''} ${gue ? 'gue' : ''} ${i === 0 ? 'today' : ''}">${ic}</div></div>`;
  }
  return `<div class="week">${html}</div>`;
}

function morale() {
  const d = D();
  const y = addDays(d.today, -1);
  if (d.streak.innDays.has(y)) return `<div class="card small">🛏️ <b>Nuit à l’auberge</b> : hier s’est fait sans toi, mais ta série est protégée. Une petite action aujourd’hui et on repart.</div>`;
  const br = d.streak.breaks.at(-1);
  if (br && Math.round((dateOf(d.today) - dateOf(br.day)) / 864e5) <= 2 && !d.streak.todayValid) {
    return `<div class="card small">🌄 <b>Nouveau départ.</b> Ta série de ${br.lost} jour${br.lost > 1 ? 's' : ''} reste gravée dans ta chronique (record : ${d.streak.best}). Aujourd’hui, une seule petite action suffit pour rallumer le feu.</div>`;
  }
  return '';
}

// ---------------------------------------------------------------- feuille compétence (2 taps)
function openSkill(id) {
  const d = D(), sk = SKILL[id], k = d.skills[id];
  const acts = ALL_ACTS.filter((a) => a.skill === id).map((a) => ({ a, st: activityStatus(S(), d, a.id) })).filter((x) => x.st.status !== 'hidden');
  const extra = id === 'endurance'
    ? `<button class="act" data-action="steps"><span style="font-size:22px">👣</span><span class="t">Noter mes pas<small>${S().steps[d.today] ? `${num(S().steps[d.today].n)} pas notés` : 'XP progressive, plafonnée, rien au-delà de 10 000'}</small></span><span class="x">＋</span></button>`
    : id === 'sagesse'
      ? `<button class="act" data-action="go" data-tab="livre"><span style="font-size:22px">📕</span><span class="t">Écrire dans le Livre Rouge<small>Une page par jour</small></span><span class="x">→</span></button>` : '';
  const items = acts.map(({ a, st }) => {
    const dis = ['locked', 'done', 'rest', 'cap'].includes(st.status);
    const xpTxt = st.status === 'cap-ok' ? '0 XP' : `+${a.xp} XP`;
    const eur = a.euros ? ` · +${euro(S().settings.avgOrder)}` : '';
    const icon = st.status === 'locked' ? '🔒' : st.status === 'done' ? '✓' : st.status === 'rest' ? '🛏️' : sk.icon;
    return `<button class="act" data-action="log" data-act="${a.id}" ${dis ? 'disabled' : ''}>
      <span style="font-size:22px">${icon}</span>
      <span class="t">${esc(a.label)}${st.reason ? `<small>${esc(st.reason)}</small>` : ''}</span>
      <span class="x">${dis ? '' : xpTxt + eur}</span></button>`;
  }).join('');
  openSheet(`
    <h2>${sk.icon} ${sk.name} <small class="muted" style="font-size:15px">Niv. ${k.level}</small></h2>
    ${xpLine(k.xp, k.need)}<div class="small muted">aujourd’hui ${k.todayXp}/${RULES.skillDailyCap}${k.ready ? ' · <b>prête à monter</b> dès 5 jours réguliers sur 7' : ''}</div>
    <div class="acts">${extra}${items}</div>`);
}

export function logActivity(actId, el, src = 'quick') {
  const a = ACT[actId];
  if (!a.validates) {
    const st = activityStatus(S(), D(), actId);
    if (['locked', 'done', 'rest', 'cap', 'hidden'].includes(st.status)) return;
  }
  const e = { id: uid(), ts: Date.now(), day: D().today, act: actId, src };
  if (a.euros) e.euros = Number(S().settings.avgOrder) || 0;
  const r = el?.getBoundingClientRect();
  closeSheet();
  commit((s) => s.entries.push(e), { from: r });
  const g = D().granted[e.id];
  if (g < a.xp) toast(pick(CAP_MSGS));
  if (a.trot) painSheet(e.id);
  if (a.euros) { sfx.play('coin'); toast(`💰 +${euro(e.euros)} économisés sur Uber Eats !`, 'warm'); }
}

// ---------------------------------------------------------------- reprise de la course : douleur ?
function painSheet(id) {
  const e = S().entries.find((x) => x.id === id);
  if (!e) return;
  openSheet(`<div class="center">
    <div style="font-size:42px">🩹</div>
    <div class="q">Une gêne ou une douleur ?</div>
    <p class="small muted">${esc(ACT[e.act].label)} · ${fmtDay(e.day)}<br>Genou, tibia, tendon d’Achille, hanche, pied… pendant ou après la séance.</p>
    <div class="stack">
      <button class="btn green" data-action="pain-answer" data-id="${id}" data-v="non">Non, tout va bien</button>
      <button class="btn alt" data-action="pain-answer" data-id="${id}" data-v="oui">Oui, une gêne ou une douleur</button>
    </div>
    <p class="small muted">🧘 Pense à 5 minutes d’étirements doux maintenant : mollets, cuisses, fessiers.</p>
  </div>`);
}
function painChoices() {
  const c = D().quests.course;
  openSheet(`<div class="center">
    <div style="font-size:42px">🌿</div>
    <div class="q">Merci de l’avoir dit</div>
    <p>Cette séance ne compte pas pour passer à l’étape suivante. On écoute le corps : que préfères-tu ?</p>
    <div class="stack">
      ${c.stage > 0 && !c.complete ? `<button class="btn" data-action="course-back">↩️ Revenir à l’étape précédente</button>` : ''}
      <button class="btn ${c.stage > 0 ? 'alt' : ''}" data-action="course-rest">🛏️ Me reposer ${COURSE.restDays} jours (la marche reste ouverte)</button>
      <button class="btn alt small" data-action="close-sheet">Rester à cette étape, en douceur</button>
    </div>
    <p class="small medical">⚕️ ${esc(QUESTS.course.medical)}</p>
  </div>`);
}
function painCard() {
  const p = D().quests.course.pending;
  if (!p) return '';
  return `<section class="card small pain-card">🩹 Ta séance « ${esc(ACT[p.act].label)} » du ${fmtDay(p.day)} : une gêne ou une douleur ?
    <div class="btn-row"><button class="btn alt small" data-action="pain-answer" data-id="${p.id}" data-v="non">Non, tout va bien</button><button class="btn alt small" data-action="pain-answer" data-id="${p.id}" data-v="oui">Oui</button></div></section>`;
}

// ---------------------------------------------------------------- pas
function stepsForm(day, value, formName) {
  return `<form data-form="${formName}" class="steps-form">
    <input type="number" name="pas" inputmode="numeric" pattern="[0-9]*" min="0" max="${STEPS.maxInput}" step="1" placeholder="ex. 6 500" value="${value ?? ''}" data-input="steps-preview" autocomplete="off">
    <p class="small muted center" id="stepsPreview">${value ? previewTxt(value) : 'Regarde l’app Santé de ton iPhone et recopie le total.'}</p>
    <button class="btn" type="submit">Valider</button>
  </form>`;
}
const previewTxt = (n) => {
  n = Number(n) || 0;
  const xp = stepsXp(n);
  const max = STEPS.segments.at(-1).upTo;
  return n >= max ? `+${xp} XP · plafond atteint : au-delà de ${num(max)} pas, plus d’XP (protège tes tendons)` : `+${xp} XP Endurance`;
};
function openSteps() {
  const d = D();
  openSheet(`<h2>👣 Pas du jour</h2><p class="small muted">${fmtDay(d.today)}</p>${stepsForm(d.today, S().steps[d.today]?.n, 'steps')}
    ${S().steps[d.today] ? '<button class="btn alt small" style="margin-top:10px" data-action="steps-clear">Effacer les pas du jour</button>' : ''}`);
  setTimeout(() => $('#sheetBody input[name=pas]')?.focus(), 250);
}

// ---------------------------------------------------------------- bilan du soir
let bilan = null;
function bilanQuestions() {
  const d = D();
  const today = d.days[d.today]?.events || [];
  const moved = today.filter((e) => e.src !== 'bilan' && ['endurance', 'force'].includes(ACT[e.act].skill) && !ACT[e.act].synthetic);
  const uberToday = today.filter((e) => e.src !== 'bilan' && e.act === 'uber').length;
  const avg = euro(S().settings.avgOrder);
  return [
    {
      key: 'sport', q: 'Ton corps a-t-il bougé aujourd’hui ?',
      note: moved.length ? `Déjà noté : ${moved.map((e) => ACT[e.act].label).join(', ')}` : '',
      opts: moved.length
        ? [{ e: '✓', t: 'Oui, c’est noté', v: 'deja' }]
        : [{ e: '🥾', t: 'Oui, une marche de 10 min', v: 'marche', act: 'marche10' },
          { e: '🧘', t: 'Oui, des étirements', v: 'etir', act: 'etirements' },
          { e: '🛏️', t: 'Jour de repos', v: 'repos', soft: 'Le repos fait partie de l’entraînement. Les muscles se construisent en dormant.' }],
    },
    { key: 'pas', q: 'Combien de pas aujourd’hui ?', input: true },
    {
      key: 'repas', q: 'Et les repas ?',
      opts: [{ e: '🍲', t: 'Tout fait maison', v: 'maison', act: 'b_maison' },
        { e: '🥪', t: 'Moitié maison', v: 'mixte', act: 'b_mixte' },
        { e: '🛵', t: 'Livraison ou fast-food', v: 'livraison', comfort: true }],
    },
    {
      key: 'sucre', q: 'Le grignotage sucré ?',
      opts: [{ e: '🍎', t: 'Aucun grignotage', v: 'zero', act: 'zerosucre' },
        { e: '🍪', t: 'Un petit écart', v: 'ecart', act: 'b_ecart' },
        { e: '🍫', t: 'J’ai craqué', v: 'craque', comfort: true }],
    },
    {
      key: 'uber', q: 'Uber Eats ?',
      note: uberToday ? `Déjà ${uberToday} envie${uberToday > 1 ? 's' : ''} résistée${uberToday > 1 ? 's' : ''} aujourd’hui 💪` : '',
      opts: [{ e: '🛡️', t: `J’ai résisté à une commande (+${avg})`, v: 'evite', act: 'uber' },
        { e: '😌', t: 'Pas eu envie', v: 'rien' },
        { e: '🛵', t: 'J’ai commandé', v: 'commande', comfort: true }],
    },
    {
      key: 'sommeil', q: 'Hier soir, couché à l’heure ?',
      opts: [{ e: '🌙', t: 'Oui, à l’heure', v: 'heure', act: 'coucher' },
        { e: '🕯️', t: 'Un peu tard', v: 'tard', act: 'b_tard' },
        { e: '🦉', t: 'Très tard', v: 'tres', soft: 'Ce soir, essaie de poser le téléphone 30 min avant. Juste ce soir.' }],
    },
  ];
}
function openBilan() { bilan = { step: 0, answers: {}, qs: bilanQuestions() }; drawBilan(); }
function drawBilan() {
  const { step, qs } = bilan;
  if (step >= qs.length) return finishBilan();
  const dots = qs.map((_, i) => `<i class="${i <= step ? 'on' : ''}"></i>`).join('');
  const q = qs[step];
  const d = D();
  const body = q.input
    ? `${stepsForm(d.today, S().steps[d.today]?.n, 'bilan-steps')}<button class="btn alt small" style="margin-top:10px" data-action="bilan-skip">Je ne sais pas · passer</button>`
    : `${q.note ? `<p class="center small muted">${esc(q.note)}</p>` : ''}
       <div class="answers">${q.opts.map((o, i) => `<button class="btn alt" data-action="bilan-answer" data-i="${i}"><span class="e">${o.e}</span>${esc(o.t)}</button>`).join('')}</div>`;
  openSheet(`<div class="steps">${dots}</div><div class="q">${q.q}</div>${body}`, { onClose: () => { bilan = null; } });
}
function next(answer) {
  bilan.answers[bilan.qs[bilan.step].key] = answer;
  sfx.play('tap');
  bilan.step++;
  drawBilan();
}
function finishBilan() {
  const d = D();
  const day = d.today;
  const ans = bilan.answers;
  const opts = Object.entries(ans).filter(([k]) => k !== 'pas').map(([, o]) => o);
  const before = d.totalXp;
  commit((s) => {
    s.entries = s.entries.filter((e) => !(e.day === day && e.src === 'bilan'));
    let ts = Date.now();
    for (const o of opts) {
      if (!o.act) continue;
      const e = { id: uid(), ts: ts++, day, act: o.act, src: 'bilan' };
      if (ACT[o.act].euros) e.euros = Number(s.settings.avgOrder) || 0;
      s.entries.push(e);
    }
    if (ans.pas?.n !== undefined) applySteps(s, { steps: ans.pas.n, date: day, source: 'bilan' });
    s.entries.push({ id: uid(), ts: ts++, day, act: 'b_honnete', src: 'bilan' });
    s.bilans[day] = Object.fromEntries(Object.entries(ans).map(([k, o]) => [k, o.v ?? o.n ?? null]));
  }, { from: { left: innerWidth / 2 - 20, top: innerHeight / 2, width: 40, height: 0 } });
  const gained = D().totalXp - before;
  const comfort = opts.some((o) => o.comfort);
  const soft = opts.filter((o) => o.soft).map((o) => o.soft);
  bilan = null;
  openSheet(`
    <div class="center" style="padding:6px 0">
      <div style="font-size:46px">${comfort ? '🏕️' : '🌟'}</div>
      <div class="q">${comfort ? 'Merci pour ton honnêteté' : 'Belle journée de voyage'}</div>
      <p><b>${gained >= 0 ? '+' : ''}${gained} XP</b> au bilan · total du jour ${D().todayXp}/${RULES.globalDailyCap}</p>
      ${comfort ? `<p>${pick(COMFORT)}</p><p class="small muted">${pick(TIPS)}</p>` : ''}
      ${soft.map((t) => `<p class="small muted">${esc(t)}</p>`).join('')}
      <div class="stack">
        <button class="btn" data-action="close-sheet">Bonne nuit, voyageur</button>
        <button class="btn alt small" data-action="go" data-tab="livre">📕 Écrire dans le Livre Rouge</button>
      </div>
    </div>`);
  if (comfort) sfx.play('soft');
}

// ---------------------------------------------------------------- actions
export const actions = {
  'pain-ask': (el) => painSheet(el.dataset.id),
  'pain-answer': (el) => {
    const { id, v } = el.dataset;
    const r = el.getBoundingClientRect();
    closeSheet();
    commit((s) => { const e = s.entries.find((x) => x.id === id); if (e) e.pain = v; }, { from: r });
    if (v === 'oui') painChoices();
    else { const c = D().quests.course; if (!c.complete) toast(`🥾 Séance comptée : ${c.progress[c.stage]}/${c.needs[c.stage]} pour l’étape en cours.`); }
  },
  'course-back': () => {
    if (!confirm('Revenir à l’étape précédente ? Il suffira de ' + COURSE.backRedo + ' séances sans douleur pour la revalider.')) return;
    closeSheet();
    commit((s) => { s.course.backs.push({ day: D().today, ts: Date.now() }); });
    toast('↩️ Retour à l’étape précédente. Sage décision : le corps a sa propre horloge.', 'warm');
  },
  'course-rest': () => {
    closeSheet();
    commit((s) => { s.course.restUntil = addDays(D().today, COURSE.restDays); });
    toast(`🛏️ Pause trot de ${COURSE.restDays} jours. La marche reste ouverte. Si la douleur persiste, consulte un professionnel.`, 'warm');
  },
  'open-skill': (el) => openSkill(el.dataset.skill),
  log: (el) => logActivity(el.dataset.act, el),
  mini: (el) => {
    logActivity(el.dataset.act, el, 'mini');
    toast('🌿 C’est fait. Ta série est protégée. Prends soin de toi.', 'warm');
  },
  undo: (el) => {
    const e = S().entries.find((x) => x.id === el.dataset.id);
    if (!e) return;
    commit((s) => { s.entries = s.entries.filter((x) => x.id !== e.id); });
    toast(`↩️ « ${ACT[e.act].label} » retiré.`);
  },
  steps: () => openSteps(),
  'steps-clear': () => { const day = D().today; closeSheet(); commit((s) => { delete s.steps[day]; }); },
  'input:steps-preview': (el) => { const p = $('#stepsPreview'); if (p) p.textContent = el.value ? previewTxt(el.value) : ''; },
  'form:steps': (form) => {
    const n = Number(new FormData(form).get('pas'));
    const day = D().today;
    const r = form.getBoundingClientRect();
    closeSheet();
    commit((s) => applySteps(s, { steps: n, date: day, source: 'manuel' }), { from: r });
    if (n >= STEPS.segments.at(-1).upTo) toast('👣 Belle journée ! Au-delà de 10 000 pas, plus d’XP : pas besoin d’en faire plus.');
  },
  'form:bilan-steps': (form) => {
    const raw = new FormData(form).get('pas');
    next(raw === '' ? { v: null } : { n: Number(raw), v: Number(raw) });
  },
  'bilan-skip': () => next({ v: null }),
  bilan: () => openBilan(),
  'bilan-answer': (el) => next(bilan.qs[bilan.step].opts[Number(el.dataset.i)]),
  'bad-day': () => {
    const day = D().today;
    app.ui.showFull = false;
    commit((s) => { if (s.badDays[day]) delete s.badDays[day]; else s.badDays[day] = true; });
    scrollTo({ top: 0 });
  },
  'show-full': () => { app.ui.showFull = true; app.renderFn(); },
  'memory-dismiss': () => commit((s) => { s.memorySeen = D().today.slice(0, 7); }),
  'memory-open': (el) => { app.ui.livreDay = el.dataset.day; commit((s) => { s.memorySeen = D().today.slice(0, 7); }, { noRender: true }); go('livre'); },
  go: (el) => { closeSheet(); go(el.dataset.tab); },
};
