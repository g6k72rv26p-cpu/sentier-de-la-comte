// Copie figée du moteur v1 : sert uniquement à migrer les anciennes sauvegardes. Ne pas modifier.
// Moteur de jeu : fonctions pures, sans DOM. Tout l'état « dérivé »
// (niveaux, séries, quêtes, trésor) est recalculé depuis le journal.
import { RULES, ACTIVITIES, QUESTS, SKILLS, RANKS, GEAR, xpForLevel } from './v1-data.js';

// ---------- Dates (clé locale AAAA-MM-JJ, journée qui commence à 4h) ----------
const pad = (n) => String(n).padStart(2, '0');
export function dayKey(date = new Date()) {
  const d = new Date(date.getTime() - RULES.dayStartHour * 3600e3);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
export function addDays(key, n) {
  const [y, m, d] = key.split('-').map(Number);
  const dt = new Date(y, m - 1, d + n, 12);
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
}
export function daysBetween(a, b) { // b - a en jours
  const [y1, m1, d1] = a.split('-').map(Number);
  const [y2, m2, d2] = b.split('-').map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 864e5);
}

// ---------- Catalogue ----------
const questStepActs = QUESTS.piscine.steps.map((s) => ({
  id: s.id, skill: 'nage', label: s.label, xp: s.xp, perDay: 1, questStep: true,
}));
export const ALL_ACTS = [...ACTIVITIES, ...questStepActs];
export const ACT = Object.fromEntries(ALL_ACTS.map((a) => [a.id, a]));

// ---------- État initial ----------
export function newState(today = dayKey()) {
  return {
    app: 'sentier-comte',
    v: 1,
    createdAt: today,
    entries: [],        // {id, ts, day, act, src, euros?}
    bilans: {},         // day -> réponses
    spent: [],          // {id, day, name, amount}
    settings: { sound: false, avgOrder: 20, reward: { name: '', price: 0 } },
  };
}

export function validateState(s) {
  if (!s || typeof s !== 'object') return 'Fichier illisible.';
  if (s.app !== 'sentier-comte') return 'Ce fichier ne vient pas de cette application.';
  if (!Array.isArray(s.entries)) return 'Journal manquant dans le fichier.';
  for (const e of s.entries) {
    if (!e || typeof e.day !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(e.day) || !ACT[e.act]) {
      return 'Une entrée du journal est invalide.';
    }
  }
  return null;
}

export function normalizeState(s) {
  const base = newState(s.createdAt || dayKey());
  return {
    ...base, ...s,
    bilans: s.bilans || {},
    spent: Array.isArray(s.spent) ? s.spent : [],
    settings: { ...base.settings, ...(s.settings || {}), reward: { ...base.settings.reward, ...((s.settings || {}).reward || {}) } },
  };
}

// ---------- Simulation ----------
export function compute(state, today = dayKey()) {
  const entries = state.entries.filter((e) => e.day <= today).sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : a.ts - b.ts));
  let start = state.createdAt || today;
  if (entries.length && entries[0].day < start) start = entries[0].day;
  if (today < start) start = today;

  const byDay = new Map();
  for (const e of entries) {
    if (!byDay.has(e.day)) byDay.set(e.day, []);
    byDay.get(e.day).push(e);
  }

  const skills = Object.fromEntries(SKILLS.map((s) => [s.id, { level: 1, xp: 0 }]));
  const validated = new Set();
  const days = {};          // day -> {xp, bySkill, count{act}, entries[]}
  const granted = {};       // entry id -> xp accordée
  const levelUps = [];
  const cumulative = [];
  let totalXp = 0;

  const gateCount = (day) => {
    let n = 0;
    for (let i = 0; i < RULES.gateWindow; i++) if (validated.has(addDays(day, -i))) n++;
    return n;
  };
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

  const last = today;
  for (let d = start; d <= last; d = addDays(d, 1)) {
    const day = { xp: 0, bySkill: {}, count: {}, entries: [] };
    days[d] = day;
    for (const e of byDay.get(d) || []) {
      const a = ACT[e.act];
      if (!a) continue;
      const c = day.count[a.id] || 0;
      const skillXp = day.bySkill[a.skill] || 0;
      let g = 0;
      if (c < a.perDay) {
        g = Math.max(0, Math.min(a.xp, RULES.skillDailyCap - skillXp, RULES.globalDailyCap - day.xp));
      }
      day.count[a.id] = c + 1;
      day.bySkill[a.skill] = skillXp + g;
      day.xp += g;
      granted[e.id] = g;
      day.entries.push(e);
      skills[a.skill].xp += g;
      totalXp += g;
      if (day.xp >= RULES.validDayXp) validated.add(d);
      tryLevels(d);
    }
    cumulative.push({ day: d, xp: totalXp, dayXp: day.xp });
    if (d === last) break;
  }

  // ---- Série & nuits à l'auberge ----
  let streak = 0, best = 0, inn = RULES.innStart;
  const innDays = new Set();
  const breaks = [];
  for (let d = start; d < today; d = addDays(d, 1)) {
    if (validated.has(d)) {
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
  if (todayValid) {
    current++;
    if (current % RULES.innEvery === 0) inn = Math.min(RULES.innMax, inn + 1);
  }
  best = Math.max(best, current);

  // ---- Quêtes ----
  const has = (id) => entries.some((e) => e.act === id);
  const piscSteps = QUESTS.piscine.steps;
  let piscDone = 0;
  while (piscDone < piscSteps.length && has(piscSteps[piscDone].id)) piscDone++;
  const piscToday = (days[today]?.entries || []).some((e) => ACT[e.act]?.questStep);
  const piscine = {
    done: piscDone, total: piscSteps.length, complete: piscDone >= piscSteps.length,
    next: piscSteps[piscDone] || null, stepDoneToday: piscToday,
  };

  const daysWith = (ids) => new Set(entries.filter((e) => ids.includes(e.act)).map((e) => e.day)).size;
  const stages = QUESTS.course.stages;
  let stage = 0;
  const stageProgress = stages.map((st) => Math.min(st.need, daysWith([st.activity, ...(st.alt || [])])));
  while (stage < stages.length && stageProgress[stage] >= stages[stage].need) stage++;
  const course = { stage, total: stages.length, complete: stage >= stages.length, progress: stageProgress };

  // ---- Trésor ----
  const earned = entries.reduce((s, e) => s + (Number(e.euros) || 0), 0);
  const spentSum = (state.spent || []).reduce((s, x) => s + (Number(x.amount) || 0), 0);

  // ---- Niveau global, rang, équipement ----
  const globalLevel = 1 + SKILLS.reduce((s, k) => s + skills[k.id].level - 1, 0);
  let rankIdx = 0;
  RANKS.forEach((r, i) => { if (globalLevel >= r.min) rankIdx = i; });
  const quests = { piscine, course };
  const gear = GEAR.filter((g) => (g.quest ? quests[g.quest].complete : skills[g.skill].level >= g.level)).map((g) => g.id);

  const gateNow = gateCount(today);
  const skillView = Object.fromEntries(SKILLS.map((s) => {
    const sk = skills[s.id];
    const need = xpForLevel(sk.level);
    return [s.id, { ...sk, need, ready: sk.xp >= need && gateNow < RULES.gateDays, todayXp: days[today]?.bySkill[s.id] || 0 }];
  }));

  return {
    today, start, days, granted, validated, levelUps, cumulative, totalXp,
    skills: skillView, globalLevel, rankIdx, rank: RANKS[rankIdx], gear,
    streak: { current, best, inn, innDays, breaks, todayValid },
    gate: { count: gateNow, need: RULES.gateDays, ok: gateNow >= RULES.gateDays },
    quests,
    treasure: { earned, spent: spentSum, balance: earned - spentSum },
    todayXp: days[today]?.xp || 0,
  };
}

// ---------- Disponibilité d'une activité dans le journal rapide ----------
export function activityStatus(state, derived, actId) {
  const a = ACT[actId];
  const t = derived.today;
  const day = derived.days[t] || { count: {}, bySkill: {}, xp: 0 };
  if (a.needsQuest && !derived.quests[a.needsQuest].complete) return { status: 'hidden' };
  if (a.bilanOnly) return { status: 'hidden' };
  if (a.questStep) {
    const q = derived.quests.piscine;
    if (!q.next || q.next.id !== a.id) return { status: 'hidden' };
    if (q.stepDoneToday) return { status: 'rest', reason: 'Une étape de quête par jour, pas plus.' };
  }
  if (a.stage !== undefined && a.stage > derived.quests.course.stage) {
    return { status: 'locked', reason: 'Se débloque avec la quête « Reprise de la course ».' };
  }
  if ((day.count[a.id] || 0) >= a.perDay) return { status: 'done', reason: 'Déjà fait aujourd’hui.' };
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
  const ups = after.levelUps.slice(before.levelUps.length);
  return {
    xp: after.totalXp - before.totalXp,
    levelUps: ups,
    rankUp: after.rankIdx > before.rankIdx ? after.rank : null,
    newGear: after.gear.filter((g) => !before.gear.includes(g)),
    questDone: Object.keys(after.quests).filter((k) => after.quests[k].complete && !before.quests[k].complete),
  };
}

let seq = 0;
export const uid = () => Date.now().toString(36) + (seq++).toString(36) + Math.random().toString(36).slice(2, 6);
