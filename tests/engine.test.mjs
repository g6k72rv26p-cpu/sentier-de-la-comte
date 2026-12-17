import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compute, newState, addDays, dayKey, activityStatus, validateState, diffDerived, stepsXp, weekKey, pickWeekly, chapterUnlock, weekStats } from '../js/engine.js';
import { RULES, xpForLevel, STEPS, HABITS, JOURNAL, WEEKLY, GENTLE, COURSE, MAP, TROPHY } from '../js/config.js';
import { migrateV1 } from '../js/migrate.js';
import { upgrade, parseImport } from '../js/store.js';
import * as v1 from '../js/legacy/v1-engine.js';
import { CHALLENGES, CHAPTERS } from '../js/chapters.js';
import { stepsFromUrl, applySteps } from '../js/integrations.js';
import { STOPS } from '../js/map.js';
import { TROPHIES } from '../js/trophies.js';

const D0 = '2026-01-05'; // un lundi
let n = 0;
const log = (s, day, act, extra = {}) => s.entries.push({ id: 'e' + n++, ts: n, day, act, src: 'quick', ...extra });
const fresh = (d = D0) => { const s = newState(d); s.habits = []; return s; };

// ---------------------------------------------------------------- base (inchangée depuis la v1)
test('dayKey : une saisie à 1h du matin compte pour la veille', () => {
  assert.equal(dayKey(new Date(2026, 0, 6, 1, 30)), '2026-01-05');
  assert.equal(addDays('2026-02-28', 1), '2026-03-01');
  assert.equal(weekKey('2026-01-11'), '2026-01-05');
});

test('plafonds par compétence et global', () => {
  const s = fresh();
  log(s, D0, 'maison'); log(s, D0, 'maison'); log(s, D0, 'maison'); log(s, D0, 'zerosucre'); log(s, D0, 'fruit');
  let d = compute(s, D0);
  assert.equal(d.days[D0].bySkill.festin, RULES.skillDailyCap);
  for (const a of ['marche15', 'renfo', 'gainage', 'coucher', 'ecrans', 'uber', 'envie', 'sommeil7', 'lecture']) log(s, D0, a);
  d = compute(s, D0);
  assert.equal(d.todayXp, RULES.globalDailyCap);
});

test('5 jours validés sur 7 pour monter, sans report d’XP', () => {
  const s = fresh();
  for (let i = 0; i < 3; i++) { const d = addDays(D0, i); log(s, d, 'maison'); log(s, d, 'maison'); log(s, d, 'zerosucre'); }
  let d = compute(s, addDays(D0, 2));
  assert.equal(d.skills.festin.level, 1);
  assert.equal(d.skills.festin.xp, xpForLevel(1));
  log(s, addDays(D0, 3), 'gainage'); log(s, addDays(D0, 4), 'gainage');
  d = compute(s, addDays(D0, 4));
  assert.equal(d.skills.festin.level, 2);
});

test('série + nuits à l’auberge', () => {
  const s = fresh();
  for (let i = 0; i < 7; i++) log(s, addDays(D0, i), 'marche10');
  assert.equal(compute(s, addDays(D0, 9)).streak.current, 7);
  const d = compute(s, addDays(D0, 10));
  assert.equal(d.streak.current, 0);
  assert.equal(d.streak.best, 7);
});

test('quête course : verrou et repos des tendons', () => {
  const s = fresh();
  assert.equal(activityStatus(s, compute(s, D0), 'alt12').status, 'locked');
  for (let i = 0; i < 6; i++) log(s, addDays(D0, i), 'marche10');
  const t = addDays(D0, 6);
  assert.equal(compute(s, t).quests.course.stage, 1);
  log(s, t, 'alt12');
  assert.equal(activityStatus(s, compute(s, addDays(t, 1)), 'alt12').status, 'rest');
});

// ---------------------------------------------------------------- 1. Nage retirée + migration
function v1Fixture() {
  const s = v1.newState(D0);
  let k = 0;
  const push = (day, act, extra = {}) => s.entries.push({ id: 'v' + k, ts: k++, day, act, src: 'quick', ...extra });
  for (let i = 0; i < 40; i++) {
    const day = addDays(D0, i);
    if (i % 11 === 5) continue;
    push(day, i % 2 ? 'marche10' : 'marche15');
    push(day, 'gainage'); push(day, 'maison'); push(day, 'zerosucre'); push(day, 'coucher');
    if (i % 3 === 0) push(day, 'uber', { euros: 20 });
    if (i < 5) push(day, ['q_pisc1', 'q_pisc2', 'q_pisc3', 'q_pisc4', 'q_pisc5'][i]);
    else if (i % 2 === 0) { push(day, 'piscine30'); push(day, 'piscine15'); } // le 2e est plafonné
    if (i % 4 === 0) push(day, 'ecrans');
  }
  s.spent.push({ id: 'x', day: D0, name: 'Montre', amount: 30 });
  s.settings.reward = { name: 'Montre', price: 30 };
  s.settings.avgOrder = 22;
  return s;
}

test('migration v1 → v2 : même XP totale, niveau global jamais plus bas', () => {
  const s1 = v1Fixture();
  const today = addDays(D0, 40);
  const d1 = v1.compute(s1, today);
  assert.ok(d1.skills.nage.level >= 3, 'la fixture a bien une Nage montée');
  const { state: s2, report, error } = migrateV1(JSON.parse(JSON.stringify(s1)), today);
  assert.equal(error, undefined);
  assert.equal(validateState(s2), null);
  const d2 = compute(s2, today);
  assert.equal(d2.totalXp, d1.totalXp, 'aucune XP perdue');
  assert.ok(d2.globalLevel >= d1.globalLevel, `niveau global ${d2.globalLevel} ≥ ${d1.globalLevel}`);
  assert.ok(d2.skills.endurance.level >= d1.skills.endurance.level, 'Endurance a reçu la Nage');
  assert.equal(report.nageXp, d1.skills.nage ? s2.legacy.nageXp : 0);
  assert.equal(d2.skills.sagesse.level, 1);
  assert.ok(!s2.entries.some((e) => /pisc/.test(e.act)), 'plus aucune activité de piscine');
  assert.deepEqual([...d2.validated].sort(), [...d1.validated].sort(), 'mêmes jours validés');
  assert.equal(d2.streak.current, d1.streak.current, 'série conservée');
  assert.equal(d2.treasure.earned, d1.treasure.earned, 'euros économisés conservés');
  assert.equal(s2.settings.avgOrder, 22);
  assert.equal(s2.settings.reward, undefined, 'récompense retirée');
  assert.ok(d2.gear.includes('bonnet') && d2.gear.includes('cape'), 'équipement Nage conservé');
});

test('import d’une sauvegarde v1 (fichier JSON) → migrée', () => {
  const r = parseImport(JSON.stringify(v1Fixture()));
  assert.equal(r.error, undefined);
  assert.equal(r.state.v, 3);
  assert.equal(upgrade({ foo: 1 }).error, 'Ce fichier ne vient pas de cette application.');
  assert.match(upgrade({ ...newState(D0), v: 9 }).error, /plus récente/);
});

// ---------------------------------------------------------------- 2. Pas
test('pas : XP continue, dégressive, paliers, rien au-delà de 10 000', () => {
  assert.equal(stepsXp(0), 0);
  assert.equal(stepsXp(1000), 2);
  assert.equal(stepsXp(3000), 6);
  assert.ok(stepsXp(5000) > stepsXp(4999), 'bonus 5 000');
  assert.equal(stepsXp(10000), stepsXp(25000), 'plus rien après 10 000');
  assert.ok(stepsXp(10000) <= STEPS.dailyCap);
  for (let k = 0; k < 12000; k += 250) assert.ok(stepsXp(k + 250) >= stepsXp(k), 'croissante');
  const gains = [stepsXp(2000) - stepsXp(1000), stepsXp(6000) - stepsXp(5000) - 0, stepsXp(9000) - stepsXp(8000)];
  assert.ok(gains[0] >= gains[2], 'dégressive');
});

test('pas : comptent dans le plafond Endurance', () => {
  const s = fresh();
  applySteps(s, { steps: 12000, date: D0 });
  log(s, D0, 'marche15');
  const d = compute(s, D0);
  assert.equal(d.days[D0].bySkill.endurance, Math.min(RULES.skillDailyCap, stepsXp(12000) + 15));
});

test('raccourci iPhone (structure, non branchée)', () => {
  assert.deepEqual(stepsFromUrl('https://x.io/?pas=8 421&date=2026-01-05'), { steps: 8421, date: '2026-01-05', source: 'raccourci' });
  assert.equal(stepsFromUrl('https://x.io/'), null);
  assert.equal(stepsFromUrl('https://x.io/?pas=-3'), null);
});

// ---------------------------------------------------------------- 3. Cahier
test('cahier : cases cochées → XP dans la compétence liée, avec plafonds', () => {
  const s = fresh();
  s.habits = [{ id: 'h1', name: 'Eau', skill: 'festin' }, { id: 'h2', name: 'Lire', skill: 'sagesse' }];
  s.habitChecks[D0] = { h1: 1, h2: 2 };
  let d = compute(s, D0);
  assert.equal(d.skills.festin.xp, HABITS.xpPerCheck);
  assert.equal(d.skills.sagesse.xp, HABITS.xpPerCheck);
  log(s, D0, 'maison'); log(s, D0, 'maison'); log(s, D0, 'zerosucre');
  d = compute(s, D0);
  assert.equal(d.days[D0].bySkill.festin, RULES.skillDailyCap, 'même plafond');
  s.habits[0].archived = true; // supprimée → l'XP passée reste
  assert.equal(compute(s, D0).days[D0].bySkill.festin, RULES.skillDailyCap);
});

// ---------------------------------------------------------------- 4. Livre Rouge
test('Livre Rouge : XP de Sagesse une fois par jour, seulement le jour même', () => {
  const s = fresh();
  s.journal[D0] = { text: 'x'.repeat(JOURNAL.minChars), createdOn: D0, ts: 5 };
  s.journal[addDays(D0, 1)] = { text: 'trop court', createdOn: addDays(D0, 1), ts: 6 };
  s.journal[addDays(D0, 2)] = { text: 'y'.repeat(50), createdOn: addDays(D0, 9), ts: 7 }; // écrite après coup
  const d = compute(s, addDays(D0, 9));
  assert.equal(d.skills.sagesse.xp, JOURNAL.xp);
});

test('Livre Rouge : souvenir d’il y a un mois, une fois par mois', () => {
  const s = fresh();
  s.journal[D0] = { text: 'Première marche sous la pluie, fier de moi.', createdOn: D0, ts: 1 };
  const t = addDays(D0, 31);
  let d = compute(s, t);
  assert.equal(d.memory?.day, D0);
  s.memorySeen = t.slice(0, 7);
  assert.equal(compute(s, t).memory, null);
});

// ---------------------------------------------------------------- 5. Chapitres
test('chapitres : un par mois, au moins 6, progression et bonus', () => {
  assert.ok(CHAPTERS.length >= 6);
  const s = fresh('2026-01-17');
  assert.equal(chapterUnlock(s, 0), '2026-01-17');
  assert.equal(chapterUnlock(s, 1), '2026-02-01');
  let d = compute(s, '2026-01-20');
  assert.equal(d.chapters.filter((c) => c.unlocked).length, 1);
  for (let i = 0; i < 8; i++) log(s, addDays('2026-01-17', i), 'marche10');
  d = compute(s, '2026-02-02');
  assert.equal(d.chapters.filter((c) => c.unlocked).length, 2);
  const q = d.chapters[0].quests.find((x) => x.q.id === 'c1q2');
  assert.equal(q.doneDay, addDays('2026-01-17', 7));
  assert.ok(d.days[q.doneDay].bonus > 0, 'bonus de quête');
});

// ---------------------------------------------------------------- 6. Défis
test('défis : 3 par semaine, catégories différentes, liste ≥ 25', () => {
  assert.ok(CHALLENGES.length >= 25);
  const ids = pickWeekly(42, D0);
  assert.equal(ids.length, WEEKLY.count);
  assert.equal(new Set(ids.map((id) => CHALLENGES.find((c) => c.id === id).cat)).size, 3);
  assert.deepEqual(pickWeekly(42, D0), ids, 'reproductible');
  assert.notDeepEqual(pickWeekly(42, addDays(D0, 7)), ids);
});

test('défis : validation automatique et manuelle, bonus, récap', () => {
  const s = fresh();
  s.weeks[D0] = { ids: ['d22', 'd05', 'd14'] };
  log(s, addDays(D0, 1), 'uber', { euros: 20 }); log(s, addDays(D0, 2), 'uber', { euros: 20 });
  s.manualDone['wk:' + D0 + ':d05'] = { day: addDays(D0, 3), ts: 1 };
  log(s, addDays(D0, 3), 'etirements'); log(s, addDays(D0, 4), 'etirements');
  const before = compute(s, addDays(D0, 3));
  const d = compute(s, addDays(D0, 6));
  assert.ok(d.weekCur.full);
  assert.equal(d.weekCur.fullDay, addDays(D0, 4));
  assert.equal(diffDerived(before, d).challengesDone.length, 1);
  assert.ok(d.gear.includes('bonnet'), 'Écharpe du pèlerin');
  const st = weekStats(s, d, D0);
  assert.equal(st.euros, 40);
  assert.equal(st.w.items.length, 3);
  // la semaine suivante repart à zéro
  assert.equal(compute(s, addDays(D0, 7)).weekCur.items.filter((x) => x.doneDay).length, 0);
});

// ---------------------------------------------------------------- 7. Mauvais jour & reprise douce
test('mauvais jour : une seule petite action valide le jour et garde la série', () => {
  const s = fresh();
  for (let i = 0; i < 3; i++) log(s, addDays(D0, i), 'marche10');
  log(s, addDays(D0, 3), 'mini_case');
  const d = compute(s, addDays(D0, 4));
  assert.ok(d.validated.has(addDays(D0, 3)));
  assert.equal(d.streak.current, 4);
  assert.equal(d.days[addDays(D0, 3)].xp, GENTLE.miniXp);
});

test('reprise douce après 3 jours ratés', () => {
  const s = fresh();
  log(s, D0, 'marche10');
  assert.equal(compute(s, addDays(D0, 3)).gentle, false);
  assert.equal(compute(s, addDays(D0, 4)).gentle, true);
  log(s, addDays(D0, 4), 'mini_case');
  assert.equal(compute(s, addDays(D0, 4)).gentle, false);
});

// ================================================================ v3
test('v3 · barre globale : XP actuelle / XP nécessaire vers le prochain niveau', () => {
  const s = fresh();
  log(s, D0, 'maison'); log(s, D0, 'zerosucre'); log(s, D0, 'gainage');
  const d = compute(s, D0);
  assert.equal(d.globalNext.skill, 'festin');
  assert.equal(d.globalNext.xp, 20);
  assert.equal(d.globalNext.need, xpForLevel(1));
});

test('v3 · migration v2 → v3 : aucune perte, mêmes XP et série', () => {
  const s = fresh();
  for (let i = 0; i < 10; i++) { log(s, addDays(D0, i), 'marche15'); log(s, addDays(D0, i), 'maison'); }
  s.journal[D0] = { text: 'Une page du Livre Rouge écrite en v2.', createdOn: D0, ts: 1 };
  const v2 = JSON.parse(JSON.stringify({ ...s, v: 2 }));
  delete v2.v3Since; delete v2.energy; delete v2.fords; delete v2.veillee;
  const t = addDays(D0, 10);
  const before = compute({ ...s, v3Since: '9999-12-31' }, t); // = moteur v2 (aucun succès)
  const r = upgrade(v2);
  assert.equal(r.error, undefined);
  assert.equal(r.state.v, 3);
  assert.deepEqual(r.state.energy, {});
  assert.deepEqual(r.state.fords, {});
  assert.ok(r.state.v3Since, 'date de passage en v3');
  const after = compute(r.state, t);
  assert.equal(after.totalXp, before.totalXp);
  assert.equal(after.streak.current, before.streak.current);
  assert.equal(after.globalLevel, before.globalLevel);
  assert.equal(r.state.journal[D0].text, s.journal[D0].text);
  // même le jour de la mise à jour, un succès déjà mérité ne rapporte pas d'XP
  const today = dayKey();
  const s2 = fresh(today); log(s2, today, 'marche15');
  const r2 = upgrade(JSON.parse(JSON.stringify({ ...s2, v: 2, v3Since: undefined })));
  assert.ok(r2.state.trophiesPre.includes('pierre'));
  assert.equal(compute(r2.state, today).totalXp, 15);
});

test('v3 · le Gué : planifié à l’avance, un par semaine, garde la série, bonus Repos', () => {
  const s = fresh();
  for (let i = 0; i < 3; i++) log(s, addDays(D0, i), 'marche10');
  s.fords[addDays(D0, 3)] = { plannedOn: addDays(D0, 1), ts: 1 };
  s.fords[addDays(D0, 4)] = { plannedOn: addDays(D0, 1), ts: 2 }; // 2e de la semaine : ignoré
  s.fords[addDays(D0, 7)] = { plannedOn: addDays(D0, 7), ts: 3 };  // pas à l'avance : ignoré
  const d = compute(s, addDays(D0, 4));
  assert.ok(d.validated.has(addDays(D0, 3)), 'le jour du Gué est validé');
  assert.equal(d.days[addDays(D0, 3)].bySkill.repos, 8);
  assert.ok(!d.validated.has(addDays(D0, 4)));
  assert.equal(d.streak.current, 4, 'série gardée sans nuit à l’auberge');
  assert.equal(d.streak.inn, RULES.innStart, 'aucune nuit à l’auberge consommée');
  assert.deepEqual(d.ford.days, [addDays(D0, 3)]);
});

test('v3 · veillée : XP de Volonté plafonnée, compteur d’envies, Uber avec montant saisi', () => {
  const s = fresh();
  for (let i = 0; i < 4; i++) log(s, D0, 'veillee');
  log(s, D0, 'envie');
  log(s, D0, 'uber', { euros: 17.5 });
  const d = compute(s, D0);
  assert.equal(d.cravings, 5);
  assert.equal(d.days[D0].bySkill.volonte, RULES.skillDailyCap);
  assert.equal(d.treasure.earned, 17.5);
});

test('v3 · reprise de la course : étapes, question douleur, retour en arrière, pause', () => {
  const s = fresh();
  s.v3Since = D0;
  for (let i = 0; i < 6; i++) log(s, addDays(D0, i), 'marche15');
  let t = addDays(D0, 6);
  assert.equal(compute(s, t).quests.course.stage, 1, 'marche active validée');
  // séance de trot sans réponse : ne compte pas encore, et la question est posée
  log(s, t, 'alt12');
  let d = compute(s, t);
  assert.equal(d.quests.course.progress[1], 0);
  assert.equal(d.quests.course.pending.act, 'alt12');
  s.entries.at(-1).pain = 'non';
  d = compute(s, t);
  assert.equal(d.quests.course.progress[1], 1);
  assert.equal(d.quests.course.pending, null);
  // une douleur : la séance ne compte pas
  log(s, addDays(t, 2), 'alt12', { pain: 'oui' });
  d = compute(s, addDays(t, 2));
  assert.equal(d.quests.course.progress[1], 1);
  assert.equal(d.quests.course.lastPain.day, addDays(t, 2));
  // retour à l'étape précédente
  s.course.backs.push({ day: addDays(t, 2), ts: Date.now() });
  d = compute(s, addDays(t, 3));
  assert.equal(d.quests.course.stage, 0);
  assert.equal(d.quests.course.progress[0], COURSE.needs[0] - COURSE.backRedo);
  assert.equal(activityStatus(s, d, 'alt12').status, 'locked');
  // pause repos
  s.course.backs = [];
  s.course.restUntil = addDays(t, 4);
  d = compute(s, addDays(t, 4));
  assert.equal(activityStatus(s, d, 'alt12').status, 'rest');
  assert.equal(activityStatus(s, d, 'marche15').status, 'ok', 'la marche reste ouverte');
  assert.equal(activityStatus(s, compute(s, addDays(t, 5)), 'alt12').status, 'ok');
});

test('v3 · reprise de la course : les séances d’avant la mise à jour comptent toujours', () => {
  const s = fresh();
  for (let i = 0; i < 6; i++) log(s, addDays(D0, i * 2), 'marche10');
  for (let i = 0; i < 6; i++) log(s, addDays(D0, 12 + i * 2), 'alt12');
  s.v3Since = addDays(D0, 40);
  const d = compute(s, addDays(D0, 40));
  assert.equal(d.quests.course.stage, 2);
  assert.equal(d.quests.course.pending, null);
});

test('v3 · Conseil d’Elrond : récap chiffré, ajustement affiché 7 jours, historique', () => {
  const s = fresh();
  s.habits = [{ id: 'h1', name: 'Eau', skill: 'festin' }];
  for (let i = 0; i < 7; i++) {
    const d = addDays(D0, i);
    log(s, d, 'marche10');
    if (i < 4) s.steps[d] = { n: 5000 + i * 1000, ts: 1 };
    if (i % 2 === 0) s.habitChecks[d] = { h1: 1 };
    if (i < 2) s.sleep[d] = { bed: '23:00', wake: '07:00', dur: 480, q: 4 };
  }
  const sun = addDays(D0, 6);
  const st = weekStats(s, compute(s, sun), D0);
  assert.equal(st.avgSteps, 6500);
  assert.equal(st.checks, 4); assert.equal(st.possible, 7);
  assert.equal(st.avgSleep, 480);
  s.councils[D0] = { day: sun, ts: 1, worked: 'Les marches', stuck: 'Le soir', adjust: 'Me coucher avant 23h' };
  let d = compute(s, sun);
  assert.equal(d.days[sun].bySkill.sagesse, 5, '+5 XP Sagesse');
  assert.equal(compute(s, addDays(sun, 7)).adjust.text, 'Me coucher avant 23h');
  assert.equal(compute(s, addDays(sun, 8)).adjust, null, 'plus affiché après 7 jours');
});

test('v3 · carte : le héros avance avec les pas cumulés', () => {
  const s = fresh();
  s.steps[D0] = { n: 10000, ts: 1 };
  s.steps[addDays(D0, 1)] = { n: 10000, ts: 1 };
  let d = compute(s, addDays(D0, 1));
  assert.equal(d.map.total, 20000);
  assert.equal(d.map.idx, 1);
  assert.equal(d.map.days[1], addDays(D0, 1));
  assert.ok(d.map.t > 0 && d.map.t < 1);
  assert.equal(STOPS.length, MAP.stepsAt.length, 'une étape par seuil');
  for (const st of STOPS) assert.ok(st.ch < CHAPTERS.length, 'chaque étape appartient à un chapitre');
  s.steps[addDays(D0, 2)] = { n: 2e6, ts: 1 };
  d = compute(s, addDays(D0, 2));
  assert.ok(d.map.done && d.map.idx === STOPS.length - 1);
});

test('v3 · succès : ~15, débloqués avec XP symbolique (sans valider de jour), pas d’XP rétroactive', () => {
  assert.ok(TROPHIES.length >= 15);
  const s = fresh();
  s.v3Since = D0;
  for (let i = 0; i < 3; i++) log(s, D0, 'veillee');
  let d = compute(s, D0);
  const t3 = d.trophies.find((x) => x.t.id === 'envies');
  assert.equal(t3.day, D0);
  assert.equal(d.granted['succes:envies'], TROPHY.xp);
  // une journée sans action, mais avec un succès, n'est pas validée par l'XP du succès
  const s2 = fresh(); s2.v3Since = D0;
  s2.energy = Object.fromEntries(Array.from({ length: 7 }, (_, i) => [addDays(D0, i), 3]));
  d = compute(s2, addDays(D0, 6));
  assert.equal(d.trophies.find((x) => x.t.id === 'energie').day, addDays(D0, 6));
  assert.ok(!d.validated.has(addDays(D0, 6)), 'XP de succès ≠ jour validé');
  // succès mérité avant la v3 : affiché, sans XP
  s.v3Since = addDays(D0, 10);
  d = compute(s, addDays(D0, 10));
  assert.equal(d.trophies.find((x) => x.t.id === 'envies').xp, 0);
  assert.equal(d.granted['succes:envies'], undefined);
  // série de 7 nuits avant minuit
  const s3 = fresh(); s3.v3Since = D0;
  for (let i = 0; i < 7; i++) s3.sleep[addDays(D0, i)] = { bed: i === 3 ? '00:00' : '23:40' };
  assert.equal(compute(s3, addDays(D0, 6)).trophies.find((x) => x.t.id === 'minuit').day, addDays(D0, 6));
  s3.sleep[addDays(D0, 3)].bed = '00:30';
  assert.equal(compute(s3, addDays(D0, 6)).trophies.find((x) => x.t.id === 'minuit').day, null);
});
