import { RULES, SKILLS, SKILL, QUESTS, RANKS, GEAR, COMFORT, TIPS, CAP_MSGS } from './data.js';
import { compute, dayKey, addDays, ACT, ALL_ACTS, activityStatus, diffDerived, uid } from './engine.js';
import { load, save, shareOrDownload, parseImport, requestPersistence } from './store.js';
import { avatarSvg } from './avatar.js';
import * as sfx from './sfx.js';

// ---------------------------------------------------------------- état
let state = load();
let D = compute(state);
let tab = ['jour', 'quetes', 'heros', 'sacoche'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'jour';
let chartSel = null;
const prevBars = new Map();

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const euro = (n) => `${Math.round(n * 100) / 100} €`.replace('.', ',');
const pct = (a, b) => (b ? Math.max(0, Math.min(100, (a / b) * 100)) : 0);
const DAYS = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];
const dateOf = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12); };
const fmtDay = (k) => dateOf(k).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });

sfx.setSound(state.settings.sound);

// Toute modification passe par ici : sauvegarde, recalcul, rendu, célébrations.
function commit(mutate, { from } = {}) {
  const before = D;
  mutate(state);
  save(state);
  D = compute(state);
  render();
  celebrate(before, D, from);
}

function refreshDay() {
  if (dayKey() !== D.today) { D = compute(state); render(); }
}

// ---------------------------------------------------------------- rendu
function render(enter = false) {
  document.querySelectorAll('.tabbar button').forEach((b) => b.setAttribute('aria-current', b.dataset.tab === tab ? 'page' : 'false'));
  $('#soundBtn').textContent = state.settings.sound ? '🔊' : '🔇';
  const v = $('#view');
  v.classList.toggle('enter', enter);
  v.innerHTML = { jour: viewJour, quetes: viewQuetes, heros: viewHeros, sacoche: viewSacoche }[tab]();
  animateBars(v);
}

function bar(key, value, max, color, cls = '') {
  const w = pct(value, max);
  return `<div class="bar ${cls} ${w >= 100 ? 'full' : ''}" style="--c:${color}"><i data-bar="${key}" data-w="${w}"></i></div>`;
}
function animateBars(root) {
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

function weekDots() {
  let html = '';
  for (let i = 6; i >= 0; i--) {
    const k = addDays(D.today, -i);
    const ok = D.validated.has(k), inn = D.streak.innDays.has(k);
    const cls = ok ? 'ok' : inn ? 'inn' : '';
    const ic = ok ? '✓' : inn ? '🛏️' : i === 0 ? '·' : '';
    html += `<div class="d">${DAYS[dateOf(k).getDay()]}<div class="dot ${cls} ${i === 0 ? 'today' : ''}">${ic}</div></div>`;
  }
  return `<div class="week">${html}</div>`;
}

function morale() {
  const y = addDays(D.today, -1);
  if (D.streak.innDays.has(y)) return `<div class="card small">🛏️ <b>Nuit à l’auberge</b> : hier s’est fait sans toi, mais ta série est protégée. Une petite action aujourd’hui et on repart.</div>`;
  const br = D.streak.breaks.at(-1);
  if (br && daysSince(br.day) <= 2 && !D.streak.todayValid) {
    return `<div class="card small">🌄 <b>Nouveau départ.</b> Ta série de ${br.lost} jour${br.lost > 1 ? 's' : ''} reste gravée dans ta chronique (record : ${D.streak.best}). Aujourd’hui, une seule petite action suffit pour rallumer le feu.</div>`;
  }
  return '';
}
const daysSince = (k) => Math.round((dateOf(D.today) - dateOf(k)) / 864e5);

function viewJour() {
  const s = D.streak;
  const valid = D.todayXp >= RULES.validDayXp;
  const bilanDone = !!state.bilans[D.today];
  const evening = new Date().getHours() >= 18 || new Date().getHours() < RULES.dayStartHour;
  const todays = (D.days[D.today]?.entries || []).slice().reverse();

  const tiles = SKILLS.map((sk) => {
    const k = D.skills[sk.id];
    const capped = k.todayXp >= RULES.skillDailyCap;
    return `<button class="tile ${capped ? 'capped' : ''}" style="--c:${sk.color}" data-action="open-skill" data-skill="${sk.id}">
      ${k.ready ? '<span class="ready">Prête ✦</span>' : ''}
      <span class="lv">Niv. ${k.level}</span>
      <div class="ic">${sk.icon}</div>
      <div class="nm">${sk.name}</div>
      ${bar('t-' + sk.id, k.xp, k.need, sk.color, 'thin')}
      <div class="sub">${capped ? 'Plafond du jour ✓' : `Aujourd’hui ${k.todayXp}/${RULES.skillDailyCap}`}</div>
    </button>`;
  }).join('');

  const logList = todays.length ? `<ul class="log">${todays.map((e) => {
    const a = ACT[e.act], g = D.granted[e.id] ?? 0;
    if (a.id === 'b_rien') return '';
    return `<li><span>${SKILL[a.skill].icon}</span><span class="lbl">${esc(a.label)}${e.euros ? ` <span class="muted">· +${euro(e.euros)}</span>` : ''}</span>
      <span class="xp ${g ? '' : 'zero'}">+${g}</span>
      <button class="undo" data-action="undo" data-id="${e.id}" aria-label="Annuler">✕</button></li>`;
  }).join('')}</ul>` : `<p class="muted small">Rien encore aujourd’hui. Une seule action de 5 minutes suffit pour valider la journée.</p>`;

  return `
  <section class="card">
    <div class="herostrip">
      <div class="av">${avatarSvg(D)}</div>
      <div class="info">
        <div class="rank">${D.rank.name}</div>
        <div class="muted small">Niveau global ${D.globalLevel}</div>
        <div class="chips">
          <span class="chip ${s.current ? 'good' : ''}">🔥 Série ${s.current} j</span>
          <span class="chip" title="Nuits à l’auberge">🛏️ ${s.inn} nuit${s.inn > 1 ? 's' : ''}</span>
        </div>
      </div>
    </div>
  </section>
  ${morale()}
  <section class="card">
    <div class="row between"><h2>XP du jour</h2><span class="chip ${valid ? 'good' : ''}">${valid ? 'Jour validé ✓' : `Encore ${RULES.validDayXp - D.todayXp} XP`}</span></div>
    ${bar('day', D.todayXp, RULES.globalDailyCap)}
    <div class="row between small muted" style="margin-top:4px"><span>${D.todayXp} / ${RULES.globalDailyCap} (plafond)</span><span>Régularité : ${D.gate.count}/7 jours</span></div>
    ${weekDots()}
  </section>
  <section>
    <div class="tiles">${tiles}</div>
  </section>
  <section style="margin:14px 0">
    <button class="btn ${bilanDone ? 'alt' : evening ? 'night' : 'alt'}" data-action="bilan">${bilanDone ? '✓ Bilan du soir fait · refaire' : '🌙 Bilan du soir · 30 s'}</button>
  </section>
  <section class="card">
    <h2>Chronique du jour</h2>
    ${logList}
  </section>`;
}

// ---------------------------------------------------------------- feuille compétence (2 taps)
function openSkill(id) {
  const sk = SKILL[id], k = D.skills[id];
  const acts = ALL_ACTS.filter((a) => a.skill === id)
    .map((a) => ({ a, st: activityStatus(state, D, a.id) }))
    .filter((x) => x.st.status !== 'hidden');
  const extra = id === 'nage' && !D.quests.piscine.complete
    ? `<p class="small muted">Quête en cours : « ${QUESTS.piscine.title} » (${D.quests.piscine.done}/${D.quests.piscine.total}). Les séances piscine se débloquent à la fin.</p>` : '';
  const items = acts.map(({ a, st }) => {
    const dis = ['locked', 'done', 'rest', 'cap'].includes(st.status);
    const xpTxt = st.status === 'cap-ok' ? '0 XP' : `+${a.xp} XP`;
    const eur = a.euros ? ` · +${euro(state.settings.avgOrder)}` : '';
    const icon = st.status === 'locked' ? '🔒' : st.status === 'done' ? '✓' : st.status === 'rest' ? '🛏️' : a.questStep ? '🗺️' : sk.icon;
    return `<button class="act ${a.questStep ? 'quest' : ''}" data-action="log" data-act="${a.id}" ${dis ? 'disabled' : ''}>
      <span style="font-size:22px">${icon}</span>
      <span class="t">${esc(a.label)}${st.reason ? `<small>${esc(st.reason)}</small>` : a.questStep ? `<small>${esc(QUESTS.piscine.steps.find((s) => s.id === a.id).tip)}</small>` : ''}</span>
      <span class="x">${dis ? '' : xpTxt + eur}</span></button>`;
  }).join('');
  openSheet(`
    <h2>${sk.icon} ${sk.name} <small class="muted" style="font-size:15px">Niv. ${k.level}</small></h2>
    <div class="small muted">${k.xp}/${k.need} XP · aujourd’hui ${k.todayXp}/${RULES.skillDailyCap}${k.ready ? ' · <b>prête à monter</b> dès 5 jours réguliers sur 7' : ''}</div>
    ${extra}
    <div class="acts">${items}</div>`);
}

function logActivity(actId, el) {
  const a = ACT[actId];
  const st = activityStatus(state, D, actId);
  if (['locked', 'done', 'rest', 'cap', 'hidden'].includes(st.status)) return;
  const e = { id: uid(), ts: Date.now(), day: D.today, act: actId, src: 'quick' };
  if (a.euros) e.euros = Number(state.settings.avgOrder) || 0;
  const r = el?.getBoundingClientRect();
  closeSheet();
  commit((s) => s.entries.push(e), { from: r });
  const g = D.granted[e.id];
  if (g < a.xp) toast(pick(CAP_MSGS));
  if (a.euros) { sfx.play('coin'); toast(`💰 +${euro(e.euros)} dans le Trésor de la Comté !`, 'warm'); }
}

// ---------------------------------------------------------------- bilan du soir
let bilan = null;
function bilanQuestions() {
  const today = D.days[D.today]?.entries || [];
  const moved = today.filter((e) => e.src !== 'bilan' && ['endurance', 'force', 'nage'].includes(ACT[e.act].skill));
  const uberToday = today.filter((e) => e.src !== 'bilan' && e.act === 'uber').length;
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
      opts: [{ e: '🛡️', t: `J’ai résisté à une commande (+${euro(state.settings.avgOrder)})`, v: 'evite', act: 'uber' },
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
function openBilan() {
  bilan = { step: 0, answers: {}, qs: bilanQuestions() };
  drawBilan();
}
function drawBilan() {
  const { step, qs } = bilan;
  const dots = qs.map((_, i) => `<i class="${i <= step ? 'on' : ''}"></i>`).join('');
  if (step >= qs.length) return finishBilan();
  const q = qs[step];
  openSheet(`
    <div class="steps">${dots}</div>
    <div class="q">${q.q}</div>
    ${q.note ? `<p class="center small muted">${esc(q.note)}</p>` : ''}
    <div class="answers">${q.opts.map((o, i) => `<button class="btn alt" data-action="bilan-answer" data-i="${i}"><span class="e">${o.e}</span>${esc(o.t)}</button>`).join('')}</div>`);
}
function answerBilan(i) {
  const q = bilan.qs[bilan.step];
  bilan.answers[q.key] = q.opts[i];
  sfx.play('tap');
  bilan.step++;
  drawBilan();
}
function finishBilan() {
  const day = D.today;
  const ans = bilan.answers;
  const opts = Object.values(ans);
  const before = D.totalXp;
  commit((s) => {
    s.entries = s.entries.filter((e) => !(e.day === day && e.src === 'bilan'));
    let ts = Date.now();
    for (const o of opts) {
      if (!o.act) continue;
      const e = { id: uid(), ts: ts++, day, act: o.act, src: 'bilan' };
      if (ACT[o.act].euros) e.euros = Number(s.settings.avgOrder) || 0;
      s.entries.push(e);
    }
    s.entries.push({ id: uid(), ts: ts++, day, act: 'b_honnete', src: 'bilan' });
    s.bilans[day] = Object.fromEntries(Object.entries(ans).map(([k, o]) => [k, o.v]));
  }, { from: { left: innerWidth / 2 - 20, top: innerHeight / 2, width: 40, height: 0 } });
  const gained = D.totalXp - before;
  const comfort = opts.some((o) => o.comfort);
  const soft = opts.filter((o) => o.soft).map((o) => o.soft);
  openSheet(`
    <div class="center" style="padding:6px 0">
      <div style="font-size:46px">${comfort ? '🏕️' : '🌟'}</div>
      <div class="q">${comfort ? 'Merci pour ton honnêteté' : 'Belle journée de voyage'}</div>
      <p><b>${gained >= 0 ? '+' : ''}${gained} XP</b> au bilan · total du jour ${D.todayXp}/${RULES.globalDailyCap}</p>
      ${comfort ? `<p>${pick(COMFORT)}</p><p class="small muted">${pick(TIPS)}</p>` : ''}
      ${soft.map((t) => `<p class="small muted">${esc(t)}</p>`).join('')}
      <button class="btn" data-action="close-sheet">Bonne nuit, voyageur</button>
    </div>`);
  if (comfort) sfx.play('soft');
}

// ---------------------------------------------------------------- quêtes & trésor
function viewQuetes() {
  const p = D.quests.piscine, c = D.quests.course;
  const qp = QUESTS.piscine, qc = QUESTS.course;
  const piscSteps = qp.steps.map((st, i) => {
    const cls = i < p.done ? 'done' : i === p.done ? 'cur' : 'todo';
    return `<li class="${cls}"><span class="mk">${i < p.done ? '✓' : i + 1}</span><div>${esc(st.label)}${cls === 'cur' ? `<div class="tip">${esc(st.tip)}</div>` : ''}</div></li>`;
  }).join('');
  const piscBtn = p.complete ? '' : p.stepDoneToday
    ? `<p class="small muted center">Étape du jour accomplie. La suivante t’attend demain 🛏️</p>`
    : `<button class="btn" data-action="log" data-act="${p.next.id}">🗺️ J’ai fait cette étape (+${p.next.xp} XP)</button>`;

  const courseSteps = qc.stages.map((st, i) => {
    const cls = i < c.stage ? 'done' : i === c.stage ? 'cur' : 'todo';
    return `<li class="${cls}"><span class="mk">${i < c.stage ? '✓' : i + 1}</span><div style="flex:1">${esc(st.label)}
      ${cls === 'cur' ? `<div class="tip">${c.progress[i]}/${st.need} séances (jours différents)</div>${bar('c' + i, c.progress[i], st.need, SKILL.endurance.color, 'thin')}` : ''}</div></li>`;
  }).join('');
  const nextAct = c.complete ? null : qc.stages[c.stage].activity;
  const st = nextAct ? activityStatus(state, D, nextAct) : null;
  const courseBtn = c.complete ? '' : st.status === 'ok' || st.status === 'cap-ok'
    ? `<button class="btn" data-action="log" data-act="${nextAct}">🥾 ${esc(ACT[nextAct].label)} : fait !</button>`
    : `<p class="small muted center">${st.status === 'done' ? 'Séance du jour faite ✓' : esc(st.reason || '')}</p>`;

  const T = D.treasure, rw = state.settings.reward;
  const goal = Number(rw.price) || 0;
  const reached = goal > 0 && T.balance >= goal;
  return `
  <section class="card">
    ${p.complete ? '<div class="seal">✓</div>' : ''}
    <h2>🌊 ${qp.title} <small>${p.done}/${p.total}</small></h2>
    <p class="small muted">${qp.intro}</p>
    <ul class="quest-steps">${piscSteps}</ul>
    ${piscBtn}
    <p class="small"><b>Récompense :</b> ${qp.reward}</p>
  </section>
  <section class="card">
    ${c.complete ? '<div class="seal">✓</div>' : ''}
    <h2>🥾 ${qc.title} <small>${c.stage}/${c.total}</small></h2>
    <p class="small muted">${qc.intro}</p>
    <ul class="quest-steps">${courseSteps}</ul>
    ${courseBtn}
    <p class="small"><b>Récompense :</b> ${qc.reward}</p>
  </section>
  <section class="card">
    <h2>💰 Trésor de la Comté</h2>
    <div class="row between"><span class="coins">${euro(T.balance)}</span><span class="small muted">économisés au total : ${euro(T.earned)}</span></div>
    ${goal > 0 ? `
      <p class="small" style="margin:8px 0 6px">Objectif : <b>${esc(rw.name || 'ma récompense')}</b> · ${euro(goal)}</p>
      ${bar('treasure', T.balance, goal, '#b8862b')}
      <p class="small muted">${reached ? 'Le coffre est plein : tu l’as mérité !' : `Encore ${euro(goal - T.balance)} · environ ${Math.ceil((goal - T.balance) / (Number(state.settings.avgOrder) || 1))} commandes évitées`}</p>
      ${reached ? `<button class="btn green" data-action="claim">🎁 Je m’offre ${esc(rw.name || 'ma récompense')}</button>` : ''}`
    : `<p class="small muted">Choisis une vraie récompense (chaussures de course, livre, sortie…) pour donner un but à ton trésor.</p>`}
    <div class="btn-row" style="margin-top:10px">
      <button class="btn alt small" data-action="edit-reward">✏️ Récompense</button>
      <button class="btn alt small" data-action="open-skill" data-skill="volonte">🛡️ Uber évité</button>
    </div>
    ${state.spent.length ? `<p class="small muted" style="margin-top:10px">Récompenses obtenues : ${state.spent.map((x) => `${esc(x.name)} (${euro(x.amount)})`).join(', ')}</p>` : ''}
  </section>`;
}

function editReward() {
  const rw = state.settings.reward;
  openSheet(`
    <h2>🎁 Ma récompense</h2>
    <p class="small muted">Quelque chose de réel, qui te fait envie et qui soutient ton voyage.</p>
    <form data-form="reward">
      <label class="field"><span>Récompense</span><input type="text" name="name" maxlength="60" value="${esc(rw.name)}" placeholder="Ex. : nouvelles chaussures de course"></label>
      <label class="field"><span>Prix (€)</span><input type="number" name="price" min="0" step="1" inputmode="decimal" value="${rw.price || ''}"></label>
      <label class="field"><span>Montant moyen d’une commande Uber Eats (€)</span><input type="number" name="avg" min="0" step="1" inputmode="decimal" value="${state.settings.avgOrder}"></label>
      <button class="btn" type="submit">Enregistrer</button>
    </form>`);
}

function claimReward() {
  const rw = state.settings.reward;
  if (!confirm(`Retirer ${euro(rw.price)} du trésor pour « ${rw.name || 'ma récompense'} » ?`)) return;
  commit((s) => s.spent.push({ id: uid(), day: D.today, name: rw.name || 'Récompense', amount: Number(rw.price) }));
  sfx.play('level');
  showModal(`<div class="big">🎁</div><h2>Récompense méritée !</h2><p>Profite de « ${esc(rw.name || 'ta récompense')} ». Chaque euro vient d’une envie surmontée.</p>`);
}

// ---------------------------------------------------------------- héros
function viewHeros() {
  const next = RANKS[D.rankIdx + 1];
  const rows = SKILLS.map((sk) => {
    const k = D.skills[sk.id];
    return `<div class="skill-row"><div class="top"><span>${sk.icon}</span><b>${sk.name}</b><span class="chip">Niv. ${k.level}</span></div>
      ${bar('h-' + sk.id, k.xp, k.need, sk.color)}
      <div class="small muted" style="margin-top:3px">${k.xp}/${k.need} XP${k.ready ? ` · <b>prête</b> : encore ${RULES.gateDays - D.gate.count} jour(s) régulier(s)` : ''}</div></div>`;
  }).join('');
  const gear = GEAR.map((g) => {
    const have = D.gear.includes(g.id);
    const how = g.quest ? `quête ${QUESTS[g.quest].title.toLowerCase()}` : `${SKILL[g.skill].name} niv. ${g.level}`;
    return `<div class="${have ? 'have' : ''}">${have ? '✓' : '🔒'} ${g.name}<div class="muted" style="font-size:13px">${have ? '' : how}</div></div>`;
  }).join('');
  const ups = D.levelUps.slice(-6).reverse().map((u) => `<li><span>${SKILL[u.skill].icon}</span><span class="lbl">${SKILL[u.skill].name} → niv. ${u.level}</span><span class="muted small">${fmtDay(u.day)}</span></li>`).join('');
  return `
  <section class="card center">
    <div class="hero-stage">${avatarSvg(D, { big: true })}</div>
    <div class="rank" style="font-size:24px">${D.rank.name}</div>
    <div class="muted">Niveau global ${D.globalLevel} · ${D.totalXp} XP au total</div>
    ${next ? `<div style="margin:10px 4px 0">${bar('rank', D.globalLevel - D.rank.min, next.min - D.rank.min, '#7a5410', 'thin')}</div>
      <div class="small muted" style="margin-top:4px">Prochain rang : ${next.name} au niveau ${next.min}</div>` : '<p>Rang maximal atteint. La Comté chante ton nom.</p>'}
    <div class="chips" style="justify-content:center;margin-top:10px">
      <span class="chip">🔥 Série ${D.streak.current} j</span><span class="chip">🏆 Record ${D.streak.best} j</span><span class="chip">🛏️ ${D.streak.inn}/${RULES.innMax}</span>
    </div>
  </section>
  <section class="card">
    <h2>Compétences <small>· 5 jours réguliers sur 7 pour monter (${D.gate.count}/7)</small></h2>
    ${rows}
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

function chart() {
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
    const lbl = DAYS[dateOf(d.day).getDay()];
    return `<g data-action="chart-sel" data-day="${d.day}">
      <rect x="${padL + i * bw}" y="${padT}" width="${bw}" height="${H - padT}" fill="transparent"/>
      ${path ? `<path d="${path}" fill="${sel ? '#7a5410' : '#b8862b'}"/>` : ''}
      <text x="${x + w / 2}" y="${H - 6}" text-anchor="middle" font-size="10" fill="#6b553a">${lbl}</text>
      ${sel ? `<text x="${x + w / 2}" y="${yy - 5}" text-anchor="middle" font-size="11" font-weight="700" fill="#3a2a18">${d.dayXp}</text>` : ''}
    </g>`;
  }).join('');
  const selTxt = chartSel && data.find((d) => d.day === chartSel);
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="XP gagnée par jour sur 14 jours">${grid}${thr}${bars}</svg>
    <p class="small muted" style="margin:4px 0 0">${selTxt ? `${fmtDay(selTxt.day)} : <b>${selTxt.dayXp} XP</b>` : 'Touche une barre pour voir le détail.'}</p>
    <details class="small"><summary>Voir en tableau</summary><ul class="log">${data.filter((d) => !d.empty).map((d) => `<li><span class="lbl">${fmtDay(d.day)}</span><span class="xp">${d.dayXp}</span></li>`).join('')}</ul></details>`;
}

// ---------------------------------------------------------------- sacoche (réglages)
function viewSacoche() {
  const n = state.entries.length;
  return `
  <section class="card">
    <h2>⚙️ Réglages</h2>
    <div class="switch"><span>Sons</span><button class="btn alt small" style="width:auto" data-action="toggle-sound">${state.settings.sound ? '🔊 Activés' : '🔇 Coupés'}</button></div>
    <div class="switch"><span>Commande Uber moyenne</span><button class="btn alt small" style="width:auto" data-action="edit-reward">${euro(state.settings.avgOrder)} ✏️</button></div>
  </section>
  <section class="card">
    <h2>📜 Sauvegarde</h2>
    <p class="small muted">Tes données restent sur ce téléphone. Exporte-les régulièrement (iCloud Drive, Fichiers…) pour ne jamais perdre ta progression.</p>
    <div class="stack">
      <button class="btn" data-action="export">📤 Exporter ma progression</button>
      <button class="btn alt" data-action="import">📥 Importer une sauvegarde</button>
      <input type="file" id="importFile" accept="application/json,.json" hidden>
    </div>
    <p class="small muted">${n} action${n > 1 ? 's' : ''} dans ta chronique, depuis le ${fmtDay(D.start)}.</p>
  </section>
  <section class="card">
    <h2>📖 Les règles du voyage</h2>
    <ul class="small" style="padding-left:18px;margin:0">
      <li>XP plafonnée à <b>${RULES.skillDailyCap} par compétence</b> et <b>${RULES.globalDailyCap} par jour</b>. En faire plus ne rapporte rien : c’est voulu.</li>
      <li>Un jour est validé dès <b>${RULES.validDayXp} XP</b>.</li>
      <li>Une compétence ne monte de niveau que si tu as <b>${RULES.gateDays} jours validés sur les 7 derniers</b>. Sinon sa barre attend, pleine.</li>
      <li>Tous les ${RULES.innEvery} jours de série, tu gagnes une <b>nuit à l’auberge</b> (max ${RULES.innMax}) : elle protège ta série si tu rates un jour.</li>
      <li>Jamais de trot deux jours de suite. Une étape de quête par jour.</li>
      <li>Après 4 h du matin, c’est un nouveau jour.</li>
    </ul>
  </section>
  <section class="card">
    <h2>Zone dangereuse</h2>
    <button class="btn alt small" data-action="reset">🗑️ Tout effacer et recommencer</button>
  </section>
  <p class="center small muted">Sentier de la Comté · fonctionne hors ligne</p>`;
}

async function doExport() {
  const r = await shareOrDownload(state);
  if (r === 'downloaded') toast('📤 Sauvegarde téléchargée.');
  if (r === 'shared') toast('📤 Sauvegarde partagée.');
}
function doImport(file) {
  const rd = new FileReader();
  rd.onload = () => {
    const { state: s, error } = parseImport(String(rd.result));
    if (error) { toast('⚠️ ' + error); return; }
    if (!confirm(`Remplacer ta progression actuelle par cette sauvegarde (${s.entries.length} actions) ?`)) return;
    state = s; save(state); D = compute(state); sfx.setSound(state.settings.sound); render();
    toast('📥 Sauvegarde restaurée. Bon retour, voyageur !', 'warm');
  };
  rd.readAsText(file);
}

// ---------------------------------------------------------------- célébrations
function celebrate(before, after, from) {
  const d = diffDerived(before, after);
  if (d.xp > 0) {
    sfx.play('xp');
    if (from) floatXp(`+${d.xp} XP`, from);
  }
  for (const sk of SKILLS) {
    if (!before.skills[sk.id].ready && after.skills[sk.id].ready) {
      toast(`✦ ${sk.name} est prête à monter ! Il faut ${RULES.gateDays} jours réguliers sur 7 (tu en as ${after.gate.count}). Pas de raccourci : c’est ce qui protège tes genoux.`);
    }
  }
  if (after.streak.inn > before.streak.inn && after.today === before.today) toast('🛏️ Une nuit à l’auberge gagnée ! Elle protégera ta série un jour de fatigue.', 'warm');
  const lines = [];
  for (const u of d.levelUps) lines.push(`${SKILL[u.skill].icon} <b>${SKILL[u.skill].name}</b> passe au niveau ${u.level}`);
  for (const q of d.questDone) lines.push(`🗺️ Quête accomplie : <b>${QUESTS[q].title}</b>`);
  for (const g of d.newGear) lines.push(`🎒 Nouvel équipement : <b>${GEAR.find((x) => x.id === g).name}</b>`);
  if (!lines.length && !d.rankUp) return;
  sfx.play('level');
  sparkles();
  showModal(`
    ${d.rankUp ? `<div class="muted cinzel">Nouveau rang</div><h2>Tu deviens ${d.rankUp.name} !</h2>` : '<h2>Niveau supérieur !</h2>'}
    <div>${avatarSvg(after, { big: true })}</div>
    ${lines.map((l) => `<p style="margin:6px 0">${l}</p>`).join('')}`);
}

function floatXp(text, r) {
  const el = document.createElement('div');
  el.className = 'float-xp';
  el.textContent = text;
  el.style.left = (r.left + r.width / 2) + 'px';
  el.style.top = (r.top + r.height / 2) + 'px';
  $('#fx').appendChild(el);
  setTimeout(() => el.remove(), 1400);
}
function sparkles() {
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

// ---------------------------------------------------------------- UI de base
function openSheet(html) {
  $('#sheetBody').innerHTML = html;
  $('#sheet').hidden = false;
}
function closeSheet() { $('#sheet').hidden = true; $('#sheetBody').innerHTML = ''; bilan = null; }
function showModal(html) {
  const m = $('#modal');
  m.innerHTML = `<div class="modal-card">${html}<button class="btn" style="margin-top:12px" data-action="close-modal">En route !</button></div>`;
  m.hidden = false;
}
function toast(text, cls = '') {
  const t = document.createElement('div');
  t.className = 'toast ' + cls;
  t.textContent = text;
  $('#toasts').appendChild(t);
  setTimeout(() => t.remove(), 4600);
}

// ---------------------------------------------------------------- événements
document.addEventListener('click', (ev) => {
  const tabBtn = ev.target.closest('[data-tab]');
  if (tabBtn) {
    tab = tabBtn.dataset.tab;
    history.replaceState(null, '', '#' + tab);
    render(true);
    scrollTo({ top: 0 });
    return;
  }
  const el = ev.target.closest('[data-action]');
  if (!el) return;
  switch (el.dataset.action) {
    case 'open-skill': openSkill(el.dataset.skill); break;
    case 'log': logActivity(el.dataset.act, el); break;
    case 'undo': {
      const e = state.entries.find((x) => x.id === el.dataset.id);
      if (!e) break;
      commit((s) => { s.entries = s.entries.filter((x) => x.id !== e.id); });
      toast(`↩️ « ${ACT[e.act].label} » retiré.`);
      break;
    }
    case 'bilan': openBilan(); break;
    case 'bilan-answer': answerBilan(Number(el.dataset.i)); break;
    case 'close-sheet': closeSheet(); break;
    case 'close-modal': $('#modal').hidden = true; break;
    case 'toggle-sound':
      commit((s) => { s.settings.sound = !s.settings.sound; });
      sfx.setSound(state.settings.sound); sfx.play('tap');
      break;
    case 'edit-reward': editReward(); break;
    case 'claim': claimReward(); break;
    case 'chart-sel': chartSel = chartSel === el.dataset.day ? null : el.dataset.day; render(); break;
    case 'export': doExport(); break;
    case 'import': $('#importFile').click(); break;
    case 'reset':
      if (confirm('Effacer toute ta progression ? Pense à exporter avant.') && confirm('Vraiment tout effacer ?')) {
        localStorage.clear(); location.reload();
      }
      break;
  }
});

document.addEventListener('submit', (ev) => {
  const f = ev.target.closest('[data-form="reward"]');
  if (!f) return;
  ev.preventDefault();
  const fd = new FormData(f);
  commit((s) => {
    s.settings.reward = { name: String(fd.get('name') || '').trim().slice(0, 60), price: Math.max(0, Number(fd.get('price')) || 0) };
    s.settings.avgOrder = Math.max(0, Number(fd.get('avg')) || 0);
  });
  closeSheet();
  toast('🎁 Récompense enregistrée.');
});

document.addEventListener('change', (ev) => {
  if (ev.target.id === 'importFile' && ev.target.files[0]) { doImport(ev.target.files[0]); ev.target.value = ''; }
});

document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshDay(); });
setInterval(refreshDay, 60e3);

render(true);
requestPersistence();

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch((e) => console.warn('SW', e)));
}

// Accès pour les tests
window.__sentier = { get state() { return state; }, get derived() { return D; } };
