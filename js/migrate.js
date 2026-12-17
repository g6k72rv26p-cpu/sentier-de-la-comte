// Migration des sauvegardes v1 → v2.
//  - La compétence Nage disparaît : chaque XP réellement gagnée en Nage
//    (calculée par le moteur v1 figé) est versée en Endurance, à l'identique,
//    hors plafond (elle avait déjà respecté les plafonds à l'époque).
//  - Si cette fusion faisait baisser le niveau global (courbe d'XP croissante),
//    un « Héritage » compense exactement la différence : le niveau ne baisse jamais.
//  - L'équipement gagné grâce à la Nage est conservé.
//  - Récompense et cagnotte d'achat sont retirées ; les euros économisés restent.
import * as v1 from './legacy/v1-engine.js';
import { newState, compute, dayKey } from './engine.js';
import { DEFAULTS } from './config.js';

const NAGE_ACTS = new Set(['piscine15', 'piscine30', 'q_pisc1', 'q_pisc2', 'q_pisc3', 'q_pisc4', 'q_pisc5']);

export function migrateV1(raw, today = dayKey()) {
  const err = v1.validateState(raw);
  if (err) return { error: err };
  const s1 = v1.normalizeState(raw);
  const d1 = v1.compute(s1, today);

  const entries = [];
  let nageXp = 0;
  for (const e of s1.entries) {
    if (!NAGE_ACTS.has(e.act)) { entries.push(e); continue; }
    const g = d1.granted[e.id] || 0;
    if (g > 0) { entries.push({ id: e.id, ts: e.ts, day: e.day, act: 'legacy_nage', src: 'migration', xp: g, from: e.act }); nageXp += g; }
  }

  const s2 = newState(s1.createdAt);
  Object.assign(s2, {
    entries,
    bilans: s1.bilans || {},
    v2Since: today,
    v3Since: today,
    settings: { sound: !!s1.settings.sound, avgOrder: Number(s1.settings.avgOrder) || DEFAULTS.avgOrder, bedtime: DEFAULTS.bedtime },
    legacy: {
      from: 1,
      migratedAt: today,
      nageXp,
      nageLevel: d1.skills.nage.level,
      piscineSteps: d1.quests.piscine.done,
      gear: d1.gear.filter((g) => g === 'bonnet' || g === 'cape'),
      spent: s1.spent || [],
      reward: s1.settings.reward || null,
      v1GlobalLevel: d1.globalLevel,
      v1TotalXp: d1.totalXp,
      globalBonus: 0,
    },
  });
  const d2 = compute(s2, today);
  s2.legacy.globalBonus = Math.max(0, d1.globalLevel - d2.globalLevel);
  return { state: s2, report: { v1Global: d1.globalLevel, v2Global: d2.globalLevel + s2.legacy.globalBonus, v1Xp: d1.totalXp, v2Xp: d2.totalXp, nageXp } };
}
