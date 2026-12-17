// Moteur de jeu v2 : fonctions pures, sans DOM. Tout l'état « dérivé »
// (niveaux, séries, quêtes, défis, chapitres) est recalculé depuis les données brutes.
import { RULES, STEPS, HABITS, JOURNAL, WEEKLY, CHAPTERS_CFG, GENTLE, DEFAULTS, GUE, COURSE, ELROND, MAP, TROPHY, xpForLevel } from './config.js';
import { TROPHIES } from './trophies.js';
import { ACTIVITIES, QUESTS, SKILLS, RANKS, GEAR, DEFAULT_HABITS } from './data.js';
import { CHAPTERS, CHALLENGES } from './chapters.js';

export const SCHEMA = 3;

// ---------- Dates (clé locale AAAA-MM-JJ, journée qui commence à 4h) ----------
const pad = (n) => String(n).padStart(2, '0');
const fmt = (dt) => `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
export function dayKey(date = new Date()) {
  return fmt(new Date(date.getTime() - RULES.dayStartHour * 3600e3));
}
export const keyToDate = (key) => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d, 12); };
export function addDays(key, n) {
  const dt = keyToDate(key); dt.setDate(dt.getDate() + n); return fmt(dt);
}
export function daysBetween(a, b) { // b - a en jours
  const [y1, m1, d1] = a.split('-').map(Number);
  const [y2, m2, d2] = b.split('-').map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 864e5);
}
export const weekKey = (key) => addDays(key, -((keyToDate(key).getDay() + 6) % 7)); // lundi
export const monthKey = (key) => key.slice(0, 7);
export function addMonths(key, n) { // → 1er du mois
  const [y, m] = key.split('-').map(Number);
  return fmt(new Date(y, m - 1 + n, 1, 12));
}
export const toMin = (hhmm) => { if (!hhmm) return null; const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };
// heure de coucher sur une échelle continue : 01:00 → 25:00
export const bedMin = (hhmm) => { const m = toMin(hhmm); return m === null ? null : m < 12 * 60 ? m + 1440 : m; };
export function sleepDuration(bed, wake) {
  const b = toMin(bed), w = toMin(wake);
  if (b === null || w === null) return null;
  let d = w - b; if (d <= 0) d += 1440;
  return d;
}

// ---------- Catalogue ----------
export const ACT = Object.fromEntries(ACTIVITIES.map((a) => [a.id, a]));
export const ALL_ACTS = ACTIVITIES;
export const CHALLENGE = Object.fromEntries(CHALLENGES.map((c) => [c.id, c]));

// XP des pas : continue, dégressive, plafonnée, nulle au-delà du dernier seuil.
export function stepsXp(n) {
  n = Math.max(0, Math.min(Number(n) || 0, STEPS.maxInput));
  let xp = 0, prev = 0;
  for (const seg of STEPS.segments) {
    if (n <= prev) break;
    xp += ((Math.min(n, seg.upTo) - prev) / 1000) * seg.xpPer1000;
    prev = seg.upTo;
  }
  for (const b of STEPS.bonuses) if (n >= b.at) xp += b.xp;
  return Math.min(STEPS.dailyCap, Math.floor(xp + 1e-9));
}

// ---------- Hasard reproductible (défis de la semaine) ----------
function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function pickWeekly(seed, wk) {
  const r = rng(hash(`${seed}|${wk}`));
  const pool = CHALLENGES.map((c) => ({ c, k: r() })).sort((a, b) => a.k - b.k).map((x) => x.c);
  const out = [], cats = new Set();
  for (const c of pool) { if (out.length >= WEEKLY.count) break; if (!cats.has(c.cat)) { out.push(c.id); cats.add(c.cat); } }
  for (const c of pool) { if (out.length >= WEEKLY.count) break; if (!out.includes(c.id)) out.push(c.id); }
  return out;
}

// ---------- État initial ----------
export function newState(today = dayKey()) {
  return {
    app: 'sentier-comte',
    v: SCHEMA,
    createdAt: today,
    v2Since: today,                // début des défis et chapitres
    v3Since: today,                // début des succès (XP) et de la question « douleur »
    seed: Math.floor(Math.random() * 1e9),
    entries: [],                   // {id, ts, day, act, src, euros?, xp?}
    bilans: {},                    // day -> réponses
    steps: {},                     // day -> {n, ts, src}
    habits: DEFAULT_HABITS.map((h) => ({ ...h })), // {id, name, skill, archived?}
    habitChecks: {},               // day -> {habitId: ts}
    sleep: {},                     // day (soir du coucher) -> {bed, wake, dur, q}
    journal: {},                   // day -> {text, ts, createdOn, upd}
    weeks: {},                     // lundi -> {ids:[…]}
    manualDone: {},                // clé défi -> {day, ts}
    recapSeen: {},                 // lundi -> true
    badDays: {},                   // day -> true
    energy: {},                    // day -> 1..5 (0 = passé)
    fords: {},                     // day -> {plannedOn, ts}  (Le Gué)
    weights: {},                   // lundi -> {kg, day, ts}  (une pesée par semaine)
    councils: {},                  // lundi de la semaine -> {day, ts, worked, stuck, adjust, stats}
    veillee: null,                 // compte à rebours en cours {start, action, day}
    course: { backs: [], restUntil: null }, // reprise de la course : retours en arrière, pause repos
    trophiesPre: [],               // succès déjà mérités au passage en v3 (affichés sans XP)
    memorySeen: '',                // AAAA-MM du dernier « il y a un mois »
    legacy: null,                  // infos de migration v1
    settings: { sound: false, avgOrder: DEFAULTS.avgOrder, bedtime: DEFAULTS.bedtime },
  };
}

const isObj = (o) => o && typeof o === 'object' && !Array.isArray(o);
export function validateState(s) {
  if (!isObj(s)) return 'Fichier illisible.';
  if (s.app !== 'sentier-comte') return 'Ce fichier ne vient pas de cette application.';
  if (!Array.isArray(s.entries)) return 'Journal manquant dans le fichier.';
  if (s.v > SCHEMA) return 'Cette sauvegarde vient d’une version plus récente de l’app : mets l’app à jour.';
  for (const e of s.entries) {
    if (!e || typeof e.day !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(e.day) || !ACT[e.act]) return 'Une entrée du journal est invalide.';
  }
  for (const k of ['steps', 'habitChecks', 'sleep', 'journal', 'bilans', 'energy', 'fords', 'councils', 'weights']) if (s[k] !== undefined && !isObj(s[k])) return `Section « ${k} » invalide.`;
  if (s.habits !== undefined && !Array.isArray(s.habits)) return 'Liste d’habitudes invalide.';
  return null;
}

export function normalizeState(s) {
  const base = newState(s.createdAt || dayKey());
  const out = { ...base, ...s, v: SCHEMA };
  for (const k of ['bilans', 'steps', 'habitChecks', 'sleep', 'journal', 'weeks', 'manualDone', 'recapSeen', 'badDays', 'energy', 'fords', 'councils', 'weights']) out[k] = isObj(s[k]) ? s[k] : {};
  out.habits = Array.isArray(s.habits) ? s.habits : base.habits;
  out.v2Since = s.v2Since || out.createdAt;
  out.v3Since = s.v3Since || (s.v >= 3 ? out.createdAt : dayKey()); // passage en v3 : aujourd'hui
  if (!isObj(out.veillee) || !Number.isFinite(out.veillee.start)) out.veillee = null;
  out.trophiesPre = Array.isArray(s.trophiesPre) ? s.trophiesPre : [];
  const c = isObj(s.course) ? s.course : {};
  out.course = { backs: Array.isArray(c.backs) ? c.backs : [], restUntil: typeof c.restUntil === 'string' ? c.restUntil : null };
  out.seed = Number.isFinite(s.seed) ? s.seed : base.seed;
  out.settings = { ...base.settings, ...(s.settings || {}) };
  delete out.settings.reward; delete out.spent;
  return out;
}

// ---------- Événements bruts → événements datés ----------
const BONUS_TS = Number.MAX_SAFE_INTEGER;
export function journalCounts(page) { return !!page && String(page.text || '').trim().length >= JOURNAL.minChars; }

function buildEvents(state, today) {
  const ev = [];
  for (const e of state.entries) {
    if (e.day > today) continue;
    const a = ACT[e.act];
    if (!a) continue;
    ev.push({ id: e.id, day: e.day, ts: e.ts || 0, act: a.id, skill: a.skill, xp: a.storedXp ? Number(e.xp) || 0 : a.xp,
      perDay: a.synthetic ? Infinity : a.perDay, capExempt: !!a.capExempt, storedXp: !!a.storedXp, validates: !!a.validates, euros: e.euros, src: e.src });
  }
  for (const [day, v] of Object.entries(state.steps)) {
    if (day > today || !v) continue;
    ev.push({ id: 'pas:' + day, day, ts: v.ts || 0, act: 'pas', skill: 'endurance', xp: stepsXp(v.n), perDay: 1, steps: v.n });
  }
  const H = Object.fromEntries(state.habits.map((h) => [h.id, h]));
  for (const [day, checks] of Object.entries(state.habitChecks)) {
    if (day > today || !checks) continue;
    for (const [hid, ts] of Object.entries(checks)) {
      const h = H[hid];
      if (!h || !ts) continue;
      ev.push({ id: `hab:${day}:${hid}`, day, ts: Number(ts) || 0, act: 'habit', skill: h.skill, xp: HABITS.xpPerCheck, perDay: Infinity, label: h.name, habit: hid });
    }
  }
  for (const [day, p] of Object.entries(state.journal)) {
    if (day > today || !journalCounts(p) || p.createdOn !== day) continue;
    ev.push({ id: 'livre:' + day, day, ts: p.ts || 0, act: 'livre', skill: 'sagesse', xp: JOURNAL.xp, perDay: 1 });
  }
  for (const [wk, c] of Object.entries(state.councils || {})) {
    if (!c || !c.day || c.day > today) continue;
    ev.push({ id: 'conseil:' + wk, day: c.day, ts: c.ts || 0, act: 'conseil', skill: 'sagesse', xp: ELROND.xp, perDay: 1 });
  }
  for (const day of validFords(state)) {
    if (day > today) continue;
    ev.push({ id: 'gue:' + day, day, ts: 0, act: 'gue', skill: 'repos', xp: GUE.xp, perDay: 1, validates: true });
  }
  return ev;
}

// Gué : jours planifiés valides (décidés au moins la veille, GUE.perWeek par semaine)
export function validFords(state) {
  const perWeek = {}, out = [];
  for (const day of Object.keys(state.fords || {}).sort()) {
    const f = state.fords[day];
    if (!f || !(f.plannedOn < day)) continue;
    const wk = weekKey(day);
    if ((perWeek[wk] || 0) >= GUE.perWeek) continue;
    perWeek[wk] = (perWeek[wk] || 0) + 1;
    out.push(day);
  }
  return out;
}
export function fordStatus(state, today) {
  const days = validFords(state);
  return { days, today: days.includes(today), upcoming: days.filter((d) => d > today), taken: days.filter((d) => d <= today).length };
}

// ---------- Objectifs (défis & chapitres) ----------
function buildCtx(state, events) {
  const acts = {}, habitN = {}, active = new Set();
  for (const e of events) {
    active.add(e.day);
    if (e.act === 'habit') habitN[e.day] = (habitN[e.day] || 0) + 1;
    else { acts[e.day] = acts[e.day] || {}; acts[e.day][e.act] = (acts[e.day][e.act] || 0) + 1; }
  }
  const jdays = new Set(Object.entries(state.journal).filter(([, p]) => journalCounts(p)).map(([d]) => d));
  return { acts, habitN, active, jdays, bed: bedMin(state.settings.bedtime || DEFAULTS.bedtime) };
}

function dayInc(goal, d, ctx, state, weeksFullByDay) {
  const s = state.sleep[d];
  switch (goal.type) {
    case 'acts': return goal.acts.reduce((n, a) => n + (ctx.acts[d]?.[a] || 0), 0);
    case 'stepsDays': return (Number(state.steps[d]?.n) || 0) >= goal.min ? 1 : 0;
    case 'habitChecks': return ctx.habitN[d] || 0;
    case 'journal': return ctx.jdays.has(d) ? 1 : 0;
    case 'sleepBefore': return (s?.bed && bedMin(s.bed) <= ctx.bed) || ctx.acts[d]?.coucher ? 1 : 0;
    case 'sleepQuality': return (Number(s?.q) || 0) >= goal.min ? 1 : 0;
    case 'sleepLogged': return s && (s.bed || s.dur || s.q) ? 1 : 0;
    case 'activeDays': return ctx.active.has(d) ? 1 : 0;
    case 'weeksFull': return weeksFullByDay[d] || 0;
    default: return 0;
  }
}

export function evalGoal(goal, from, to, ctx, state, key, weeksFullByDay = {}) {
  const n = goal.type === 'manual' ? 1 : goal.n;
  if (goal.type === 'manual') {
    const m = state.manualDone[key];
    const ok = m && m.day >= from && m.day <= to;
    return { progress: ok ? 1 : 0, n, doneDay: ok ? m.day : null };
  }
  let p = 0, doneDay = null;
  for (let d = from; d <= to; d = addDays(d, 1)) {
    p += dayInc(goal, d, ctx, state, weeksFullByDay);
    if (p >= n && !doneDay) doneDay = d;
  }
  return { progress: Math.min(p, n), n, doneDay };
}

export function chapterUnlock(state, i) {
  const epoch = state.v2Since || state.createdAt;
  return i === 0 ? epoch : addMonths(epoch, i);
}

// ---------- Simulation jour par jour (plafonds, jours validés, montées de niveau) ----------
function simulate(events, start, today) {
  events = events.slice().sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : a.ts - b.ts));
  const byDay = new Map();
  for (const e of events) { if (!byDay.has(e.day)) byDay.set(e.day, []); byDay.get(e.day).push(e); }

  const skills = Object.fromEntries(SKILLS.map((s) => [s.id, { level: 1, xp: 0 }]));
  const validated = new Set();
  const days = {};
  const granted = {};
  const levelUps = [];
  const cumulative = [];
  let totalXp = 0;

  const gateCount = (day) => { let n = 0; for (let i = 0; i < RULES.gateWindow; i++) if (validated.has(addDays(day, -i))) n++; return n; };
  const tryLevels = (day) => {
    const gateOk = gateCount(day) >= RULES.gateDays;
    for (const s of SKILLS) {
      const sk = skills[s.id];
      while (sk.level < RULES.maxSkillLevel && sk.xp >= xpForLevel(sk.level)) {
        if (!gateOk) { sk.xp = xpForLevel(sk.level); break; } // barre pleine, pas de report
        sk.xp -= xpForLevel(sk.level);
        sk.level++;
        levelUps.push({ day, skill: s.id, level: sk.level });
      }
      if (sk.level >= RULES.maxSkillLevel) sk.xp = 0;
    }
  };

  for (let d = start; d <= today; d = addDays(d, 1)) {
    const day = { xp: 0, bonus: 0, nv: 0, bySkill: {}, count: {}, events: [], validates: false };
    days[d] = day;
    for (const e of byDay.get(d) || []) {
      const c = day.count[e.act] || 0;
      const skillXp = day.bySkill[e.skill] || 0;
      let g = 0;
      if (e.capExempt) g = e.xp;
      else if (c < e.perDay) g = Math.max(0, Math.min(e.xp, RULES.skillDailyCap - skillXp, RULES.globalDailyCap - day.xp));
      day.count[e.act] = c + 1;
      if (e.bonus) { day.bonus += g; if (e.noValidate) day.nv += g; }
      else { day.xp += g; if (!e.capExempt) day.bySkill[e.skill] = skillXp + g; }
      if (e.validates) day.validates = true;
      granted[e.id] = g;
      day.events.push(e);
      skills[e.skill].xp += g;
      totalXp += g;
      if (day.xp + day.bonus - day.nv >= RULES.validDayXp || day.validates) validated.add(d);
      tryLevels(d);
    }
    cumulative.push({ day: d, xp: totalXp, dayXp: day.xp + day.bonus });
  }
  return { skills, validated, days, granted, levelUps, cumulative, totalXp, gateCount };
}

// ---------- Simulation ----------
export function compute(state, today = dayKey()) {
  let events = buildEvents(state, today);
  const ctx = buildCtx(state, events);

  // Défis de la semaine
  const weekly = [];
  const weeksFullByDay = {};
  const firstWk = weekKey(state.v2Since || state.createdAt);
  const curWk = weekKey(today);
  for (let wk = firstWk; wk <= curWk; wk = addDays(wk, 7)) {
    const ids = state.weeks[wk]?.ids || pickWeekly(state.seed, wk);
    const end = addDays(wk, 6) < today ? addDays(wk, 6) : today;
    const since = state.v2Since || state.createdAt;
    const from = wk < since ? since : wk; // jamais de bonus rétroactif avant la mise à jour
    const items = ids.filter((id) => CHALLENGE[id]).map((id) => ({ ch: CHALLENGE[id], key: `wk:${wk}:${id}`, ...evalGoal(CHALLENGE[id].goal, from, end, ctx, state, `wk:${wk}:${id}`) }));
    const full = items.length > 0 && items.every((x) => x.doneDay);
    const fullDay = full ? items.map((x) => x.doneDay).sort().at(-1) : null;
    if (full) weeksFullByDay[fullDay] = (weeksFullByDay[fullDay] || 0) + 1;
    weekly.push({ wk, items, full, fullDay, ended: addDays(wk, 6) < today });
  }
  const bonus = [];
  for (const w of weekly) for (const x of w.items) {
    if (x.doneDay) bonus.push({ id: 'defi:' + x.key, day: x.doneDay, ts: BONUS_TS, act: 'defi', skill: x.ch.skill, xp: WEEKLY.bonusXp, perDay: Infinity, capExempt: true, bonus: true, label: x.ch.title });
  }

  // Chapitres
  const chapters = CHAPTERS.map((ch, i) => {
    const unlock = chapterUnlock(state, i);
    const unlocked = unlock <= today;
    const quests = ch.quests.map((q) => ({ q, ...(unlocked ? evalGoal(q.goal, unlock, today, ctx, state, `ch:${q.id}`, weeksFullByDay) : { progress: 0, n: q.goal.n || 1, doneDay: null }) }));
    return { ch, i, unlock, unlocked, quests, done: unlocked && quests.every((x) => x.doneDay) };
  });
  for (const c of chapters) for (const x of c.quests) {
    if (x.doneDay) bonus.push({ id: 'chap:' + x.q.id, day: x.doneDay, ts: BONUS_TS, act: 'chapitre', skill: x.q.skill, xp: CHAPTERS_CFG.questBonusXp, perDay: Infinity, capExempt: true, bonus: true, label: x.q.title });
  }
    events = events.concat(bonus);
  let start = state.createdAt || today;
  for (const e of events) if (e.day < start) start = e.day;
  if (today < start) start = today;

  // 1re passe : la simulation sans les succès
  let sim = simulate(events, start, today);
  const { validated } = sim;

  // ---- Série & nuits à l'auberge ----
  let streak = 0, best = 0, inn = RULES.innStart;
  const innDays = new Set();
  const breaks = [];
  const streakReach = {}; // longueur de série → premier jour atteint
  for (let d = start; d < today; d = addDays(d, 1)) {
    if (validated.has(d)) {
      if (!streakReach[streak + 1]) streakReach[streak + 1] = d;
      streak++;
      if (streak % RULES.innEvery === 0) inn = Math.min(RULES.innMax, inn + 1);
    } else if (inn > 0) {
      inn--; innDays.add(d);
    } else {
      if (streak > 0) breaks.push({ day: d, lost: streak });
      streak = 0;
    }
    best = Math.max(best, streak);
  }
  const todayValid = validated.has(today);
  let current = streak;
  if (todayValid) { current++; if (!streakReach[current]) streakReach[current] = today; if (current % RULES.innEvery === 0) inn = Math.min(RULES.innMax, inn + 1); }
  best = Math.max(best, current);

  // ---- Plan de reprise de la course ----
  const entries = state.entries.filter((e) => e.day <= today);
  const quests = { course: courseProgress(state, entries, today) };

  // ---- Euros économisés ----
  const earned = entries.reduce((s, e) => s + (Number(e.euros) || 0), 0);

  // ---- Carte du voyage ----
  const map = mapProgress(state, today);

  // ---- Succès : jour où chacun est mérité ; XP symbolique seulement après le passage en v3 ----
  const v3 = state.v3Since || state.createdAt;
  const allDays = Object.keys(sim.days);
  const byDayPairs = (obj, f) => Object.keys(obj).filter((d) => d <= today).sort().map((d) => [d, f(obj[d])]);
  const tctx = {
    allDays, validated, bilans: state.bilans, course: quests.course,
    validatedDays: allDays.filter((d) => validated.has(d)),
    bedBeforeMidnight: (d) => { const b = state.sleep[d]?.bed; return !!b && bedMin(b) <= 1440; },
    journalMonth: (() => { const ds = Object.keys(state.journal).filter((d) => d <= today && journalCounts(state.journal[d])).sort();
      for (let i = TROPHY.journalPages - 1; i < ds.length; i++) if (daysBetween(ds[i - TROPHY.journalPages + 1], ds[i]) < TROPHY.journalWindow) return ds[i];
      return null; })(),
    cravingDays: entries.filter((e) => e.act === 'veillee' || e.act === 'envie').map((e) => e.day).sort(),
    fordDays: validFords(state).filter((d) => d <= today),
    councilDays: Object.values(state.councils || {}).map((c) => c?.day).filter((d) => d && d <= today).sort(),
    stepPairs: byDayPairs(state.steps, (v) => Number(v?.n) || 0),
    mapDays: map.days,
    streakDay: (n) => streakReach[n] || null,
    weekFullDays: weekly.filter((w) => w.full).map((w) => w.fullDay).sort(),
    chapterDays: chapters.filter((c) => c.done).map((c) => c.quests.map((x) => x.doneDay).sort().at(-1)).sort(),
    checkPairs: byDayPairs(state.habitChecks, (v) => Object.values(v || {}).filter(Boolean).length),
    energyDays: Object.keys(state.energy || {}).filter((d) => d <= today && state.energy[d] > 0).sort(),
    euroPairs: entries.filter((e) => e.euros).map((e) => [e.day, Number(e.euros) || 0]).sort((a, b) => (a[0] < b[0] ? -1 : 1)),
  };
  const pre = new Set(state.trophiesPre || []);
  const trophies = TROPHIES.map((t) => { const day = t.when(tctx); return { t, day: day && day <= today ? day : null, xp: day && day >= v3 && !pre.has(t.id) ? TROPHY.xp : 0 }; });
  const trophyEvents = trophies.filter((x) => x.day && x.xp).map((x) => ({ id: 'succes:' + x.t.id, day: x.day, ts: BONUS_TS, act: 'succes', skill: x.t.skill, xp: x.xp, perDay: Infinity, capExempt: true, bonus: true, noValidate: true, label: x.t.name }));
  // 2e passe : avec l'XP des succès (qui ne change jamais les jours validés, donc ni la série ni les succès)
  if (trophyEvents.length) sim = simulate(events.concat(trophyEvents), start, today);
  const { skills, days, granted, levelUps, cumulative, totalXp, gateCount } = sim;

  // ---- Niveau global, rang, équipement ----
  const legacyBonus = Number(state.legacy?.globalBonus) || 0;
  const globalLevel = 1 + legacyBonus + SKILLS.reduce((s, k) => s + skills[k.id].level - 1, 0);
  let rankIdx = 0;
  RANKS.forEach((r, i) => { if (globalLevel >= r.min) rankIdx = i; });
  const weeksFull = weekly.filter((w) => w.full).length;
  const legacyGear = state.legacy?.gear || [];
  const gear = GEAR.filter((g) => legacyGear.includes(g.id)
    || (g.courseStage !== undefined ? quests.course.stage >= g.courseStage : g.quest ? quests[g.quest]?.complete : g.weekly ? weeksFull >= g.weekly : skills[g.skill].level >= g.level)).map((g) => g.id);

  const gateNow = gateCount(today);
  const skillView = Object.fromEntries(SKILLS.map((s) => {
    const sk = skills[s.id];
    const need = xpForLevel(sk.level);
    return [s.id, { ...sk, need, ready: sk.xp >= need && gateNow < RULES.gateDays, todayXp: days[today]?.bySkill[s.id] || 0 }];
  }));

  // ---- Barre d'XP globale : le prochain niveau global viendra de la compétence la plus proche de monter
  const near = SKILLS.map((k) => ({ id: k.id, ...skillView[k.id] })).filter((k) => k.level < RULES.maxSkillLevel)
    .sort((a, b) => b.xp / b.need - a.xp / a.need || a.need - b.need)[0];
  const globalNext = near ? { skill: near.id, xp: near.xp, need: near.need, ready: near.ready } : null;

  // ---- Livre Rouge : souvenir d'il y a un mois ----
  let memory = null;
  if (state.memorySeen !== monthKey(today)) {
    let best = null;
    for (const [d, p] of Object.entries(state.journal)) {
      if (!journalCounts(p)) continue;
      const ago = daysBetween(d, today);
      const gap = Math.abs(ago - JOURNAL.memoryAfterDays);
      if (gap <= JOURNAL.memoryTolerance && (!best || gap < best.gap)) best = { day: d, gap, ago };
    }
    if (best) memory = { day: best.day, ago: best.ago, text: state.journal[best.day].text };
  }

  // ---- Reprise douce ----
  let missed = 0;
  for (let i = 1; i <= GENTLE.missedDays; i++) {
    const d = addDays(today, -i);
    if (d < start || validated.has(d)) break;
    missed++;
  }
  const todayEvents = (days[today]?.events || []).filter((e) => !e.bonus);
  const gentle = missed >= GENTLE.missedDays && todayEvents.length === 0;

  const chapterIdx = Math.max(0, chapters.filter((c) => c.unlocked).length - 1);

  return {
    today, start, days, granted, validated, levelUps, cumulative, totalXp,
    skills: skillView, globalLevel, globalNext, legacyBonus, rankIdx, rank: RANKS[rankIdx], gear,
    streak: { current, best, inn, innDays, breaks, todayValid },
    gate: { count: gateNow, need: RULES.gateDays, ok: gateNow >= RULES.gateDays },
    quests, weekly, weekCur: weekly.at(-1), weeksFull, chapters, chapterIdx,
    treasure: { earned },
    todayXp: days[today]?.xp || 0,
    todayBonus: days[today]?.bonus || 0,
    memory, gentle, missed,
    energy: state.energy[today] ?? null,
    adjust: currentAdjust(state, today),
    map, trophies,
    cravings: entries.filter((e) => e.act === 'veillee' || e.act === 'envie').length,
    ford: fordStatus(state, today),
    badDay: !!state.badDays[today],
    miniDone: todayEvents.some((e) => e.validates),
  };
}

// Reprise de la course : on rejoue les séances dans l'ordre.
//  - une séance compte pour l'étape en cours seulement, un jour = une séance ;
//  - une séance de trot ne compte qu'avec la réponse « pas de douleur »
//    (les séances d'avant la v3 comptent, comme avant) ;
//  - « revenir à l'étape précédente » redescend d'une étape (COURSE.backRedo séances pour la revalider).
export function courseProgress(state, entries, today) {
  const stages = QUESTS.course.stages;
  const needs = stages.map((_, i) => COURSE.needs[i] ?? COURSE.needs.at(-1));
  const v3 = state.v3Since || state.createdAt;
  const items = [];
  for (const e of entries) { const a = ACT[e.act]; if (a && a.stage !== undefined) items.push({ e, a, day: e.day, ts: e.ts || 0 }); }
  for (const b of state.course?.backs || []) if (b.day <= today) items.push({ back: true, day: b.day, ts: b.ts || 0 });
  items.sort((x, y) => (x.day < y.day ? -1 : x.day > y.day ? 1 : x.ts - y.ts));
  let stage = 0, lastPain = null;
  const progress = needs.map(() => 0), lastDay = {}, stageDays = [];
  for (const it of items) {
    if (it.back) { if (stage > 0) { stage--; progress[stage] = Math.max(0, needs[stage] - COURSE.backRedo); lastDay[stage] = null; } continue; }
    const { e, a } = it;
    if (e.pain === 'oui') lastPain = { day: e.day, id: e.id, stage };
    if (stage >= stages.length || a.stage !== stage || lastDay[stage] === e.day) continue;
    const ok = a.trot && e.day >= v3 ? e.pain === 'non' : e.pain !== 'oui';
    if (!ok) continue;
    lastDay[stage] = e.day;
    if (++progress[stage] >= needs[stage]) { stage++; stageDays[stage] = e.day; }
  }
  const pending = entries.filter((e) => ACT[e.act]?.trot && e.day >= v3 && !e.pain && daysBetween(e.day, today) < COURSE.askPainDays)
    .sort((x, y) => (x.day < y.day ? 1 : -1))[0] || null;
  const restUntil = state.course?.restUntil && state.course.restUntil >= today ? state.course.restUntil : null;
  return { stage, total: stages.length, complete: stage >= stages.length, progress, needs, stageDays, pending, lastPain, restUntil };
}

// Carte : position du héros selon les pas cumulés
export function mapProgress(state, today) {
  const at = MAP.stepsAt;
  const pairs = Object.keys(state.steps || {}).filter((d) => d <= today).sort().map((d) => [d, Number(state.steps[d]?.n) || 0]);
  const days = at.map((n) => (n === 0 ? (state.createdAt || today) : null));
  let total = 0;
  for (const [d, n] of pairs) { total += n; at.forEach((a, i) => { if (!days[i] && total >= a) days[i] = d; }); }
  let idx = 0;
  while (idx + 1 < at.length && total >= at[idx + 1]) idx++;
  const done = idx >= at.length - 1;
  const t = done ? 1 : (total - at[idx]) / (at[idx + 1] - at[idx]);
  return { total, idx, t, done, next: done ? null : idx + 1, toNext: done ? 0 : at[idx + 1] - total, days };
}

// Conseil d'Elrond : l'ajustement choisi reste affiché ELROND.showDays jours
export function currentAdjust(state, today) {
  let best = null;
  for (const [wk, c] of Object.entries(state.councils || {})) {
    if (!c?.adjust?.trim() || !c.day || c.day > today) continue;
    const ago = daysBetween(c.day, today);
    if (ago <= ELROND.showDays && (!best || c.day > best.day)) best = { wk, day: c.day, text: c.adjust.trim() };
  }
  return best;
}

// Statistiques d'une semaine (récap du dimanche, Conseil d'Elrond)
export function weekStats(state, D, wk) {
  const w = D.weekly.find((x) => x.wk === wk);
  let xp = 0, valid = 0, steps = 0, stepDays = 0, pages = 0, euros = 0, bestDay = null, bestXp = -1;
  let checks = 0, possible = 0, sleepMin = 0, sleepN = 0, energy = 0, energyN = 0;
  const habits = state.habits.filter((h) => !h.archived);
  for (let i = 0; i < 7; i++) {
    const d = addDays(wk, i);
    const day = D.days[d];
    if (day) { const t = day.xp + day.bonus; xp += t; if (t > bestXp && t > 0) { bestXp = t; bestDay = d; } }
    if (D.validated.has(d)) valid++;
    const n = Number(state.steps[d]?.n) || 0;
    steps += n; if (n) stepDays++;
    if (journalCounts(state.journal[d])) pages++;
    if (d <= D.today) { possible += habits.length; checks += habits.filter((h) => state.habitChecks[d]?.[h.id]).length; }
    const sl = state.sleep[d];
    const dur = sl?.dur || (sl?.bed && sl?.wake ? sleepDuration(sl.bed, sl.wake) : null);
    if (dur) { sleepMin += dur; sleepN++; }
    if (state.energy?.[d] > 0) { energy += state.energy[d]; energyN++; }
    euros += state.entries.filter((e) => e.day === d).reduce((s, e) => s + (Number(e.euros) || 0), 0);
  }
  return { wk, w, xp, valid, steps, pages, euros, bestDay, bestXp,
    avgSteps: stepDays ? Math.round(steps / stepDays) : null, stepDays,
    checks, possible, avgSleep: sleepN ? Math.round(sleepMin / sleepN) : null, sleepN,
    avgEnergy: energyN ? Math.round((energy / energyN) * 10) / 10 : null };
}

// ---------- Disponibilité d'une activité dans le journal rapide ----------
export function activityStatus(state, derived, actId) {
  const a = ACT[actId];
  const t = derived.today;
  const day = derived.days[t] || { count: {}, bySkill: {}, xp: 0 };
  if (!a || a.bilanOnly || a.synthetic || a.hidden) return { status: 'hidden' };
  if (a.stage !== undefined && a.stage > derived.quests.course.stage) {
    return { status: 'locked', reason: 'Se débloque avec la quête « Reprise de la course ».' };
  }
  if ((day.count[a.id] || 0) >= a.perDay) return { status: 'done', reason: 'Déjà fait aujourd’hui.' };
  if (a.trot && derived.quests.course.restUntil) {
    return { status: 'rest', reason: `Pause repos choisie après une douleur : le trot reprend après le ${derived.quests.course.restUntil.split('-').reverse().slice(0, 2).join('/')}. La marche reste ouverte.` };
  }
  if (a.trot) {
    const y = addDays(t, -1);
    const trotted = state.entries.some((e) => (e.day === y || e.day === t) && ACT[e.act]?.trot);
    if (trotted) return { status: 'rest', reason: 'Repos des tendons : jamais deux jours de trot de suite. La marche reste ouverte.' };
  }
  const capped = (day.bySkill[a.skill] || 0) >= RULES.skillDailyCap || day.xp >= RULES.globalDailyCap;
  if (capped && !a.euros) return { status: 'cap', reason: 'Plafond d’XP du jour atteint pour cette compétence.' };
  return { status: capped ? 'cap-ok' : 'ok' };
}

// Détecte ce qui a changé entre deux calculs (pour les animations)
export function diffDerived(before, after) {
  const doneKeys = (D) => new Set(D.weekly.flatMap((w) => w.items.filter((x) => x.doneDay).map((x) => x.key)));
  const chapKeys = (D) => new Set(D.chapters.flatMap((c) => c.quests.filter((x) => x.doneDay).map((x) => x.q.id)));
  const wb = doneKeys(before), cb = chapKeys(before);
  return {
    xp: after.totalXp - before.totalXp,
    levelUps: after.levelUps.slice(before.levelUps.length),
    rankUp: after.rankIdx > before.rankIdx ? after.rank : null,
    newGear: after.gear.filter((g) => !before.gear.includes(g)),
    questDone: Object.keys(after.quests).filter((k) => after.quests[k].complete && !before.quests[k].complete),
    courseUp: after.quests.course.stage > before.quests.course.stage ? after.quests.course.stage : null,
    challengesDone: after.weekly.flatMap((w) => w.items).filter((x) => x.doneDay && !wb.has(x.key)),
    chapterDone: after.chapters.flatMap((c) => c.quests).filter((x) => x.doneDay && !cb.has(x.q.id)),
    newStops: after.map.idx > before.map.idx ? Array.from({ length: after.map.idx - before.map.idx }, (_, i) => before.map.idx + 1 + i) : [],
    newTrophies: after.trophies.filter((x, i) => x.day && !before.trophies[i]?.day),
  };
}

let seq = 0;
export const uid = () => Date.now().toString(36) + (seq++).toString(36) + Math.random().toString(36).slice(2, 6);
