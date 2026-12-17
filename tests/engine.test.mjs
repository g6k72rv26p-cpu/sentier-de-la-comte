import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compute, newState, addDays, dayKey, activityStatus, validateState, diffDerived } from '../js/engine.js';
import { RULES, xpForLevel } from '../js/data.js';

const D0 = '2026-01-05';
let n = 0;
const log = (s, day, act, extra = {}) => s.entries.push({ id: 'e' + n++, ts: n, day, act, src: 'quick', ...extra });

test('dayKey : une saisie à 1h du matin compte pour la veille', () => {
  assert.equal(dayKey(new Date(2026, 0, 6, 1, 30)), '2026-01-05');
  assert.equal(dayKey(new Date(2026, 0, 6, 9, 0)), '2026-01-06');
  assert.equal(addDays('2026-02-28', 1), '2026-03-01');
});

test('plafond par compétence et par activité', () => {
  const s = newState(D0);
  log(s, D0, 'maison'); log(s, D0, 'maison'); log(s, D0, 'maison'); // perDay 2
  log(s, D0, 'zerosucre'); log(s, D0, 'fruit');
  const d = compute(s, D0);
  assert.equal(d.days[D0].bySkill.festin, RULES.skillDailyCap); // 10+10+0+10(→ cap 30)+0
  assert.equal(d.todayXp, 30);
});

test('plafond global du jour', () => {
  const s = newState(D0);
  for (const a of ['marche15', 'renfo', 'gainage', 'maison', 'zerosucre', 'coucher', 'ecrans', 'uber', 'envie', 'maison', 'sommeil7', 'eau'])
    log(s, D0, a);
  const d = compute(s, D0);
  assert.equal(d.todayXp, RULES.globalDailyCap);
});

test('pas de montée de niveau sans 5 jours validés sur 7 ; pas de report d’XP', () => {
  const s = newState(D0);
  // Jour 1 : on remplit Festin d'un coup… sur plusieurs jours
  for (let i = 0; i < 3; i++) { const d = addDays(D0, i); log(s, d, 'maison'); log(s, d, 'maison'); log(s, d, 'zerosucre'); }
  let d = compute(s, addDays(D0, 2));
  assert.equal(d.skills.festin.level, 1, 'seulement 3 jours validés');
  assert.equal(d.skills.festin.xp, xpForLevel(1), 'barre plafonnée, pas de surplus');
  assert.equal(d.skills.festin.ready, true);
  // Jours 4 et 5 : une petite action suffit pour valider → le niveau passe
  log(s, addDays(D0, 3), 'gainage');
  d = compute(s, addDays(D0, 3));
  assert.equal(d.skills.festin.level, 1);
  log(s, addDays(D0, 4), 'gainage');
  d = compute(s, addDays(D0, 4));
  assert.equal(d.skills.festin.level, 2);
  assert.equal(d.levelUps.at(-1).day, addDays(D0, 4));
});

test('série + nuits à l’auberge protègent un raté', () => {
  const s = newState(D0);
  for (let i = 0; i < 7; i++) log(s, addDays(D0, i), 'marche10');
  // jour 7 : raté ; jour 8 : raté ; jour 9 : raté (nuit départ 1 + 1 gagnée à 7 jours = 2)
  let d = compute(s, addDays(D0, 7));
  assert.equal(d.streak.current, 7);
  assert.equal(d.streak.inn, 2);
  d = compute(s, addDays(D0, 9));
  assert.equal(d.streak.current, 7, 'deux ratés couverts');
  assert.equal(d.streak.inn, 0);
  d = compute(s, addDays(D0, 10));
  assert.equal(d.streak.current, 0, 'troisième raté : série remise à zéro');
  assert.equal(d.streak.best, 7);
});

test('quête course : paliers, verrou et repos des tendons', () => {
  const s = newState(D0);
  let d = compute(s, D0);
  assert.equal(activityStatus(s, d, 'alt12').status, 'locked');
  for (let i = 0; i < 6; i++) log(s, addDays(D0, i), i % 2 ? 'marche15' : 'marche10');
  const t = addDays(D0, 6);
  d = compute(s, t);
  assert.equal(d.quests.course.stage, 1);
  assert.equal(activityStatus(s, d, 'alt12').status, 'ok');
  log(s, t, 'alt12');
  d = compute(s, addDays(t, 1));
  assert.equal(activityStatus(s, d, 'alt12').status, 'rest', 'pas deux jours de trot de suite');
  assert.equal(activityStatus(s, d, 'marche10').status, 'ok');
});

test('quête piscine : une étape par jour, séquentielle', () => {
  const s = newState(D0);
  let d = compute(s, D0);
  assert.equal(activityStatus(s, d, 'q_pisc1').status, 'ok');
  assert.equal(activityStatus(s, d, 'q_pisc2').status, 'hidden');
  assert.equal(activityStatus(s, d, 'piscine15').status, 'hidden');
  log(s, D0, 'q_pisc1');
  d = compute(s, D0);
  assert.equal(activityStatus(s, d, 'q_pisc2').status, 'rest');
  ['q_pisc2', 'q_pisc3', 'q_pisc4', 'q_pisc5'].forEach((a, i) => log(s, addDays(D0, i + 1), a));
  const before = compute(s, addDays(D0, 3));
  d = compute(s, addDays(D0, 5));
  assert.equal(d.quests.piscine.complete, true);
  assert.ok(d.gear.includes('bonnet'));
  assert.equal(activityStatus(s, d, 'piscine15').status, 'ok');
  assert.ok(diffDerived(before, d).newGear.includes('bonnet'));
});

test('trésor : euros économisés moins récompenses', () => {
  const s = newState(D0);
  log(s, D0, 'uber', { euros: 22 }); log(s, D0, 'uber', { euros: 18 });
  s.spent.push({ id: 'x', day: D0, name: 'Montre', amount: 30 });
  const d = compute(s, D0);
  assert.equal(d.treasure.earned, 40);
  assert.equal(d.treasure.balance, 10);
});

test('validation d’un import', () => {
  assert.match(validateState({}), /application/);
  assert.equal(validateState(newState(D0)), null);
  assert.match(validateState({ ...newState(D0), entries: [{ day: 'x', act: 'marche10' }] }), /invalide/);
});
