// Test de bout en bout v2 (Playwright, iPhone émulé 390×844).
// Usage : node tests/e2e.mjs [url] [dossier-captures] [étapes, ex. "12,3,4,567"]
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const URL = process.argv[2] || 'http://localhost:8765/';
const OUT = process.argv[3] || '.';
const ONLY = (process.argv[4] || '12,3,4,567,v3-1,v3-245,v3-3,v3-6,v3-789').split(',');
const errors = [];
let ok = 0;
const check = (cond, msg) => { if (!cond) { errors.push(msg); console.log('✗', msg); } else { ok++; console.log('✓', msg); } };

const browser = await chromium.launch(process.env.HTTPS_PROXY && !URL.includes('localhost') ? { proxy: { server: process.env.HTTPS_PROXY } } : {});
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'fr-FR' });
const page = await ctx.newPage();
page.on('pageerror', (e) => errors.push('JS: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
page.on('dialog', (d) => d.accept());
// Les succès (v3) peuvent surgir pendant n'importe quel parcours : on referme leur fenêtre avant de continuer.
await page.addLocatorHandler(page.locator('#modal:not([hidden]) .trophy-pop').first(), async () => { await page.click('#modal [data-action="close-modal"]'); });

const shot = async (n, full = false) => { await page.waitForTimeout(650); await page.screenshot({ path: `${OUT}/${n}.png`, fullPage: full }); };
const settle = () => page.waitForTimeout(300);
const D = () => page.evaluate(() => { const d = window.__sentier.derived; return { today: d.today, todayXp: d.todayXp, todayBonus: d.todayBonus, totalXp: d.totalXp, globalLevel: d.globalLevel, skills: d.skills, streak: { current: d.streak.current }, euros: d.treasure.earned, gentle: d.gentle, badDay: d.badDay, miniDone: d.miniDone, validToday: d.validated.has(d.today), weekCur: d.weekCur, chapterIdx: d.chapterIdx, memory: d.memory, cravings: d.cravings, energy: d.energy }; });
const S = () => page.evaluate(() => JSON.parse(JSON.stringify(window.__sentier.state)));
const fresh = async (tab = 'jour') => {
  await page.goto(URL + '#' + tab);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForSelector('#view > *');
};
const closeModal = async () => { if (await page.locator('#modal:not([hidden])').count()) await page.click('#modal:not([hidden]) [data-action="close-modal"]', { timeout: 3000 }).catch(() => {}); };

await page.goto(URL);

// ================================================================ ÉTAPE 1-2
if (ONLY.includes('12')) {
  console.log('\n— Étape 1-2 : Nage retirée, migration, pas');
  // Sauvegarde v1 réaliste : 20 jours, Nage montée, récompense définie
  await page.evaluate(() => {
    localStorage.clear();
    const pad = (n) => String(n).padStart(2, '0');
    const key = (dt) => `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
    const today = new Date(Date.now() - 4 * 3600e3);
    const day = (i) => { const d = new Date(today); d.setDate(d.getDate() - i); return key(d); };
    const e = []; let k = 0;
    const push = (d, act, x = {}) => e.push({ id: 'v1-' + k, ts: k++, day: d, act, src: 'quick', ...x });
    for (let i = 20; i >= 1; i--) {
      const d = day(i);
      push(d, 'marche10'); push(d, 'maison'); push(d, 'zerosucre'); push(d, 'coucher');
      if (i % 2) push(d, 'uber', { euros: 20 });
      if (i >= 16) push(d, ['q_pisc1', 'q_pisc2', 'q_pisc3', 'q_pisc4', 'q_pisc5'][20 - i]);
      else if (i % 2 === 0) push(d, 'piscine30');
    }
    localStorage.setItem('sentier-comte-v1', JSON.stringify({ app: 'sentier-comte', v: 1, createdAt: day(20), entries: e, bilans: {}, spent: [{ id: 's', day: day(3), name: 'Livre', amount: 40 }], settings: { sound: false, avgOrder: 20, reward: { name: 'Montre', price: 150 } } }));
  });
  await page.reload();
  await page.waitForSelector('.tile');
  await shot('12-a-migration');
  check(await page.locator('#modal:not([hidden])', { hasText: 'Nouvelle édition' }).count() === 1, 'message de migration affiché');
  await closeModal();
  const st = await S();
  const d = await D();
  check(st.v === 3 && !!st.legacy, 'sauvegarde v1 convertie (schéma 3)');
  check(await page.evaluate(() => !!localStorage.getItem('sentier-comte-backup-v1')), 'copie de sécurité v1 conservée');
  check(!st.entries.some((x) => /pisc/.test(x.act)), 'plus aucune activité Nage');
  check(st.legacy.nageXp > 0 && st.legacy.v1GlobalLevel <= d.globalLevel, `niveau global conservé (v1 ${st.legacy.v1GlobalLevel} → v2 ${d.globalLevel})`);
  check(d.totalXp === st.legacy.v1TotalXp, `XP totale identique (${d.totalXp})`);
  check(d.euros === 200, 'euros économisés conservés (200 €)');
  check(!st.settings.reward && st.spent === undefined, 'récompense / cagnotte retirées');
  check(await page.locator('[data-skill="nage"]').count() === 0 && await page.locator('[data-skill="sagesse"]').count() === 1, 'tuile Nage remplacée par Sagesse');
  await page.reload(); await page.waitForSelector('.tile');
  check(await page.locator('#modal:not([hidden])').count() === 0, 'migration faite une seule fois');

  // Pas : saisie manuelle
  await fresh();
  await page.click('.steps-row');
  await page.fill('#sheetBody input[name=pas]', '4200');
  await shot('12-b-pas');
  check(/\+\d+ XP/.test(await page.locator('#stepsPreview').innerText()), 'aperçu de l’XP en direct');
  await page.click('#sheetBody [type=submit]'); await settle();
  let dd = await D();
  check(dd.skills.endurance.todayXp === 7, `4 200 pas → +7 XP Endurance (${dd.skills.endurance.todayXp})`);
  await page.click('.steps-row');
  await page.fill('#sheetBody input[name=pas]', '15000');
  check(/plus d’XP/.test(await page.locator('#stepsPreview').innerText()), 'au-delà de 10 000 : message anti-ego');
  await page.click('#sheetBody [type=submit]'); await settle();
  dd = await D();
  check(dd.skills.endurance.todayXp === 19, `15 000 pas → plafonné à 19 XP (${dd.skills.endurance.todayXp})`);

  // Bilan avec la question des pas
  await page.click('[data-action="bilan"]');
  await page.locator('[data-action="bilan-answer"]').first().click();
  await page.fill('#sheetBody input[name=pas]', '7600');
  await shot('12-c-bilan-pas');
  await page.click('#sheetBody [type=submit]');
  for (let i = 0; i < 4; i++) await page.locator('[data-action="bilan-answer"]').first().click();
  await settle();
  check((await S()).steps[dd.today].n === 7600, 'bilan : pas enregistrés (7 600)');
  await page.click('#sheetBody [data-action="close-sheet"]');
  await page.evaluate(() => scrollTo(0, 0));
  await shot('12-d-jour');
}

// ================================================================ ÉTAPE 3 (Cahier)
if (ONLY.includes('3')) {
  console.log('\n— Étape 3 : Cahier d’habitudes & sommeil');
  await fresh('cahier');
  await page.waitForSelector('.grid');
  const today = (await D()).today;
  check(await page.locator('.grid tr.habit').count() === 4, '4 habitudes de départ');
  await page.locator(`.grid tr.habit >> nth=0 >> [data-day="${today}"]`).click(); await settle();
  let d = await D();
  check(d.skills.festin.todayXp === 5, 'case cochée → +5 XP dans la compétence liée');
  check(await page.locator(`.grid tr.habit >> nth=0 >> [data-day="${today}"].on`).count() === 1, 'case affichée cochée');
  await page.locator(`.grid tr.habit >> nth=0 >> [data-day="${today}"]`).click(); await settle();
  check((await D()).skills.festin.todayXp === 0, 'décocher retire l’XP');
  const futOk = await page.evaluate((t) => [...document.querySelectorAll('.grid tr.habit button.cell')].every((b) => (b.dataset.day > t) === b.disabled || b.dataset.day <= t), today);
  const pastLocked = await page.evaluate((t) => [...document.querySelectorAll('.grid tr.habit button.cell')].filter((b) => b.dataset.day > t).every((b) => b.disabled), today);
  check(futOk && pastLocked, 'jours futurs non cochables');
  // ajout / renommage / suppression
  await page.click('[data-action="habit-add"]');
  await page.fill('#sheetBody input[name=name]', 'Marcher après le dîner');
  await page.selectOption('#sheetBody select[name=skill]', 'endurance');
  await page.click('#sheetBody [type=submit]'); await settle();
  check(await page.locator('.grid tr.habit').count() === 5, 'habitude ajoutée');
  await page.locator('[data-action="habit-edit"]').last().click();
  await page.fill('#sheetBody input[name=name]', 'Marche digestive');
  await page.click('#sheetBody [type=submit]'); await settle();
  check(await page.locator('.grid', { hasText: 'Marche digestive' }).count() === 1, 'habitude renommée');
  await page.locator(`.grid tr.habit >> nth=4 >> [data-day="${today}"]`).click(); await settle();
  check((await D()).skills.endurance.todayXp === 5, 'nouvelle habitude → Endurance');
  await page.locator('[data-action="habit-edit"]').last().click();
  await page.click('#sheetBody [data-action="habit-delete"]'); await settle();
  check(await page.locator('.grid tr.habit').count() === 4, 'habitude supprimée de la grille');
  check((await D()).skills.endurance.todayXp === 5, 'l’XP déjà gagnée reste');
  // plafond
  await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('sentier-comte-v1')); const t = window.__sentier.derived.today; for (const a of ['maison', 'maison', 'zerosucre']) s.entries.push({ id: 'x' + a + Math.random(), ts: 1, day: t, act: a, src: 'quick' }); localStorage.setItem('sentier-comte-v1', JSON.stringify(s)); });
  await page.reload(); await page.waitForSelector('.grid');
  await page.locator(`.grid tr.habit >> nth=1 >> [data-day="${today}"]`).click(); await settle();
  check((await D()).skills.festin.todayXp === 30, 'même plafond journalier (30)');
  // sommeil
  await page.locator(`.grid tr.sleep >> nth=0 >> [data-day="${today}"]`).click();
  await page.fill('#sheetBody input[name=bed]', '23:15');
  await page.fill('#sheetBody input[name=wake]', '07:05');
  await page.click('#sheetBody [data-q="4"]');
  await shot('3-b-sommeil');
  await page.click('#sheetBody [type=submit]'); await settle();
  const sl = (await S()).sleep[today];
  check(sl.bed === '23:15' && sl.wake === '07:05' && sl.dur === 470 && sl.q === 4, 'sommeil : coucher, lever, durée calculée (7h50), qualité');
  check(await page.locator('.grid tr.sleep', { hasText: '7h50' }).count() === 1, 'durée affichée dans la grille');
  await page.evaluate(() => document.querySelector('.grid-wrap').scrollLeft = 0);
  await shot('3-a-cahier', true);
  await page.setViewportSize({ width: 844, height: 390 });
  await page.reload(); await page.waitForSelector('.grid');
  await shot('3-c-paysage');
  await page.setViewportSize({ width: 390, height: 844 });
}

// ================================================================ ÉTAPE 4 (Livre Rouge)
if (ONLY.includes('4')) {
  console.log('\n— Étape 4 : Livre Rouge');
  await fresh('livre');
  await page.waitForSelector('textarea');
  await page.fill('textarea', 'Première vraie journée. Marché 20 minutes sous la bruine, et pas commandé ce soir.');
  await page.waitForTimeout(900);
  const today = (await D()).today;
  check(((await S()).journal[today]?.text || '').startsWith('Première'), 'enregistrement automatique pendant la frappe');
  await page.click('[data-action="seal"]'); await settle();
  check((await D()).skills.sagesse.todayXp === 10, '+10 XP Sagesse');
  await page.fill('textarea', 'Première vraie journée. Ajout du soir : fier de moi.');
  await page.click('[data-action="seal"]'); await settle();
  check((await D()).skills.sagesse.todayXp === 10, 'une seule fois par jour');
  // historique + souvenir d'il y a un mois
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('sentier-comte-v1'));
    const t = window.__sentier.derived.today;
    const back = (n) => { const [y, m, d] = t.split('-').map(Number); const x = new Date(y, m - 1, d - n, 12); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
    s.journal[back(31)] = { text: 'Il pleuvait. J’ai eu peur de reprendre, mais j’ai marché quand même dix minutes.', createdOn: back(31), ts: 1 };
    s.journal[back(2)] = { text: 'Journée lourde, mais bilan fait. Demain, soupe maison.', createdOn: back(2), ts: 2 };
    localStorage.setItem('sentier-comte-v1', JSON.stringify(s));
  });
  await page.reload(); await page.waitForSelector('textarea');
  check(await page.locator('.history li').count() === 3, 'historique : 3 pages');
  await page.locator('.history li [data-action="livre-open"]').nth(1).click(); await settle();
  check((await page.locator('textarea').inputValue()).startsWith('Journée lourde'), 'ouvrir une page passée');
  await shot('4-a-livre', true);
  await page.click('[data-tab="jour"]'); await settle();
  check(await page.locator('.memory', { hasText: 'Il y a un mois' }).count() === 1, '« Il y a un mois, dans ton Livre Rouge… » sur l’accueil');
  await shot('4-b-souvenir');
  await page.click('[data-action="memory-dismiss"]'); await settle();
  await page.reload(); await page.waitForSelector('.tile');
  check(await page.locator('.memory').count() === 0, 'souvenir : une fois par mois');
  const exp = await page.evaluate(() => JSON.parse(JSON.stringify(window.__sentier.state)).journal);
  check(Object.keys(exp).length === 3, 'le journal fait partie de l’état exporté');
}

// ================================================================ ÉTAPES 5-6-7
if (ONLY.includes('567')) {
  console.log('\n— Étapes 5-6-7 : chapitres, défis, mauvais jour');
  await fresh('quetes');
  await page.waitForSelector('.chapter');
  check(await page.locator('.chapter .region', { hasText: 'Prés de l’Aube' }).count() === 1, 'chapitre 1 affiché avec son récit');
  check(await page.locator('.quest-steps li.todo', { hasText: 'se dévoile' }).count() >= 5, 'chapitres suivants verrouillés avec date');
  let d = await D();
  check(d.weekCur.items.length === 3, '3 défis cette semaine');
  await shot('567-a-quetes', true);
  // Défi manuel ou automatique
  const wk = d.weekCur.wk;
  await page.evaluate((wk) => { const s = JSON.parse(localStorage.getItem('sentier-comte-v1')); s.weeks[wk] = { ids: ['d05', 'd22', 'd14'] }; localStorage.setItem('sentier-comte-v1', JSON.stringify(s)); }, wk);
  await page.reload(); await page.waitForSelector('.chapter');
  await page.click('[data-action="manual-done"]'); await settle();
  d = await D();
  check(d.weekCur.items.find((x) => x.ch.id === 'd05').doneDay === d.today, 'défi manuel validé');
  check(await page.locator('.toast', { hasText: 'Défi relevé' }).count() >= 1, 'notification de défi relevé');
  await page.click('[data-skill="volonte"]'); await page.click('[data-act="uber"]'); await settle();
  await page.click('[data-tab="quetes"]');
  await page.click('[data-skill="volonte"]'); await page.click('[data-act="uber"]'); await settle();
  d = await D();
  check(!!d.weekCur.items.find((x) => x.ch.id === 'd22').doneDay, 'défi automatique « résister 2 fois » validé');
  const defiBonus = await page.evaluate(() => { const D = window.__sentier.derived; return D.days[D.today].events.filter((e) => e.act === 'defi').reduce((n, e) => n + D.granted[e.id], 0); });
  check(defiBonus === 20, `bonus de défis (+${defiBonus})`);
  // Récap
  await page.evaluate((wk) => {
    const s = JSON.parse(localStorage.getItem('sentier-comte-v1'));
    const [y, m, dd] = wk.split('-').map(Number); const prev = new Date(y, m - 1, dd - 7, 12);
    const pk = `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, '0')}-${String(prev.getDate()).padStart(2, '0')}`;
    s.v2Since = pk; s.createdAt = pk; s.weeks[pk] = { ids: ['d22', 'd11', 'd05'] };
    s.manualDone['wk:' + pk + ':d05'] = { day: pk, ts: 1 };
    for (let i = 0; i < 3; i++) { const t = new Date(y, m - 1, dd - 7 + i, 12); const k = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; s.entries.push({ id: 'r' + i, ts: i, day: k, act: 'uber', src: 'quick', euros: 20 }); s.steps[k] = { n: 6000 + i * 1000, ts: 1 }; }
    localStorage.setItem('sentier-comte-v1', JSON.stringify(s));
  }, wk);
  await page.reload(); await page.waitForSelector('#view > *');
  check(await page.locator('#modal:not([hidden]) .recap').count() === 1, 'récap de la semaine passée affiché automatiquement');
  await shot('567-b-recap');
  await closeModal();
  await page.reload(); await page.waitForSelector('#view > *');
  check(await page.locator('#modal:not([hidden]) .recap').count() === 0, 'récap montré une seule fois');

  // Mauvais jour
  await fresh('jour');
  await page.click('#badDayBtn'); await settle();
  check(await page.locator('.rain').count() === 1, 'bouton « Mauvais jour » → version minimale');
  await shot('567-c-mauvais-jour');
  await page.click('[data-act="mini_marche"]'); await settle();
  d = await D();
  check(d.validToday && d.todayXp === 5, 'une seule action (5 min de marche) valide le jour');
  check(await page.locator('.big-ok').count() === 1, 'message « c’est fait »');
  await page.click('#badDayBtn'); await settle();
  check(await page.locator('.tile').count() === 6, 'retour à la journée complète');

  // Reprise douce après 3 jours ratés
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('sentier-comte-v1'));
    const t = window.__sentier.derived.today;
    const back = (n) => { const [y, m, d] = t.split('-').map(Number); const x = new Date(y, m - 1, d - n, 12); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
    s.createdAt = back(10); s.entries = [{ id: 'old', ts: 1, day: back(4), act: 'marche10', src: 'quick' }]; s.badDays = {};
    localStorage.setItem('sentier-comte-v1', JSON.stringify(s));
  });
  await page.reload(); await page.waitForSelector('#view > *');
  check(await page.locator('.tiny-box').count() === 1, '3 jours ratés → reprise minuscule (une case)');
  check(await page.locator('#view', { hasText: /reproche|retour/ }).count() === 1, 'message bienveillant');
  await shot('567-d-reprise');
  await page.click('.tiny-box'); await settle();
  d = await D();
  check(d.validToday && !d.gentle, 'la case valide le jour et rouvre l’accueil complet');
}

// ================================================================ v3 · ÉTAPE 1 (XP affichée)
if (ONLY.includes('v3-1')) {
  console.log('\n— v3 étape 1 : XP actuelle / XP nécessaire');
  await fresh('jour');
  await page.click('[data-skill="festin"]'); await page.click('[data-act="maison"]'); await settle();
  const d = await D();
  check(await page.locator('.tile[data-skill="festin"] .xpline', { hasText: `${d.skills.festin.xp} / ${d.skills.festin.need} XP` }).count() === 1, `tuile : « ${d.skills.festin.xp} / ${d.skills.festin.need} XP »`);
  check(await page.locator('.herostrip .xpline').count() === 1, 'en-tête du Jour : XP vers le prochain niveau global');
  await page.click('[data-tab="heros"]'); await settle();
  const order = await page.evaluate(() => { const c = document.querySelector('.hero-stage').parentElement; const r = c.querySelector('.rank'), x = c.querySelector('.global-xp .xpline'), b = c.querySelector('.global-xp .bar'); return r.compareDocumentPosition(x) & 4 && x.compareDocumentPosition(b) & 4; });
  check(!!order, 'Mon héros : titre, puis « x / y XP », puis barre');
  check(await page.locator('.hero-stage ~ .global-xp .xpline', { hasText: /^\d+ \/ \d+ XP$/ }).count() === 1, 'format « 10 / 60 XP »');
  check(await page.locator('.skill-row .xpline').count() === 6, 'chaque compétence affiche son « x / y XP »');
  const rowOrder = await page.evaluate(() => [...document.querySelectorAll('.skill-row')].every((r) => r.querySelector('.xpline').compareDocumentPosition(r.querySelector('.bar')) & 4));
  check(rowOrder, 'compétences : XP entre le titre et la barre');
  await shot('v3-1-heros');
}

// ================================================================ v3 · ÉTAPES 2-4-5
if (ONLY.includes('v3-245')) {
  console.log('\n— v3 étapes 2-4-5 : Veillée, énergie, Gué, migration v2 → v3');
  // Migration d'une vraie sauvegarde v2
  await page.evaluate(() => {
    localStorage.clear();
    const pad = (n) => String(n).padStart(2, '0');
    const key = (dt) => `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
    const today = new Date(Date.now() - 4 * 3600e3);
    const day = (i) => { const d = new Date(today); d.setDate(d.getDate() - i); return key(d); };
    const e = []; let k = 0;
    for (let i = 12; i >= 1; i--) for (const act of ['marche15', 'maison', 'coucher', 'lecture']) e.push({ id: 'v2-' + k, ts: k++, day: day(i), act, src: 'quick' });
    e.push({ id: 'u', ts: k++, day: day(3), act: 'uber', src: 'quick', euros: 25 });
    const journal = { [day(2)]: { text: 'Page écrite avant la mise à jour, à garder absolument.', createdOn: day(2), ts: 1 } };
    localStorage.setItem('sentier-comte-v1', JSON.stringify({ app: 'sentier-comte', v: 2, createdAt: day(12), v2Since: day(12), seed: 7, entries: e, bilans: {}, steps: { [day(1)]: { n: 6400, ts: 1 } }, habits: [{ id: 'h_eau', name: 'Eau', skill: 'festin' }], habitChecks: { [day(1)]: { h_eau: 5 } }, sleep: {}, journal, weeks: {}, manualDone: {}, recapSeen: {}, badDays: {}, memorySeen: '', legacy: null, settings: { sound: false, avgOrder: 20, bedtime: '23:00' } }));
  });
  await page.reload(); await page.waitForSelector('#view > *');
  check(await page.locator('#modal:not([hidden])', { hasText: 'Nouvelle édition' }).count() === 1, 'v2 → v3 : message de mise à jour');
  await shot('v3-245-a-maj');
  await closeModal();
  let st = await S(), d = await D();
  check(st.v === 3 && Object.keys(st.journal).length === 1 && st.steps && st.habitChecks, 'v2 → v3 : journal, pas, cahier conservés');
  check(await page.evaluate(() => !!localStorage.getItem('sentier-comte-backup-v2')), 'copie de sécurité v2 conservée');
  check(d.euros === 25 && d.streak.current === 12, `euros (25 €) et série (12 j) conservés (${d.euros}, ${d.streak.current})`);

  // Énergie
  await fresh('jour');
  check(await page.locator('.energy').count() === 1, 'énergie du jour demandée');
  await shot('v3-245-b-energie');
  await page.click('[data-action="energy"][data-n="2"]'); await settle();
  d = await D();
  check(d.badDay && await page.locator('.rain').count() === 1, 'énergie 2 → version légère proposée automatiquement');
  check(await page.locator('.rain', { hasText: 'Énergie' }).count() === 1, 'la raison est expliquée');
  check(await page.locator('[data-action="veillee"]').count() >= 1, 'Veillée accessible même en version légère');
  await shot('v3-245-c-energie-legere');
  await page.click('[data-act="mini_case"]'); await settle();
  check((await D()).validToday, 'version légère : la série est gardée');
  await page.click('[data-action="bad-day"] >> nth=1'); await settle();
  check(await page.locator('.energy').count() === 0 && await page.locator('.tile').count() === 6, 'énergie notée une fois, journée complète');

  // Veillée
  await page.click('.veillee-btn');
  await shot('v3-245-d-veillee-choix');
  await page.click('[data-action="veillee-start"][data-a="eau"]'); await page.waitForTimeout(1200);
  check(/^0?9:5\d$|^10:00$/.test((await page.locator('.ring text').textContent()).trim()), 'compte à rebours de 10 minutes');
  await shot('v3-245-e-veillee');
  await page.click('[data-action="veillee-fail"]'); await settle();
  check(await page.locator('#sheetBody', { hasText: 'Ce n’est pas grave, la route continue' }).count() === 1, 'craquer : « Ce n’est pas grave, la route continue »');
  d = await D();
  check(d.cravings === 0 && d.skills.volonte.todayXp === 5, `craquer : aucune pénalité, aucun compteur (${d.cravings}, ${d.skills.volonte.todayXp})`);
  await page.click('#sheetBody [data-action="close-sheet"]');
  await page.click('.veillee-btn'); await page.click('[data-action="veillee-start"][data-a="marche"]'); await settle();
  await page.click('[data-action="close-sheet"] >> nth=0').catch(() => {});
  await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('sentier-comte-v1')); s.veillee.start -= 10 * 60e3; localStorage.setItem('sentier-comte-v1', JSON.stringify(s)); });
  await page.reload(); await page.waitForSelector('.veillee-run');
  check(await page.locator('.veillee-run', { hasText: 'Terminée' }).count() === 1, 'la veillée survit à la fermeture de l’app');
  await page.click('.veillee-run'); await settle();
  await page.click('[data-action="veillee-ok"]'); await settle();
  d = await D();
  check(d.cravings === 1 && d.skills.volonte.todayXp === 15, `tenir 10 min : +10 XP Volonté, 1 envie surmontée (${d.cravings}, ${d.skills.volonte.todayXp})`);
  await shot('v3-245-f-veillee-ok');
  await page.click('#sheetBody [data-action="uber-resist"]');
  await page.fill('#sheetBody input[name=euros]', '27,5'.replace(',', '.'));
  await page.click('#sheetBody [type=submit]'); await settle();
  d = await D();
  check(d.euros === 27.5, `« J’ai résisté à Uber Eats » : montant saisi (${d.euros} €)`);
  check(await page.locator('.counters', { hasText: '1 envie surmontée' }).count() === 1, 'compteur « envies surmontées » affiché');

  // Gué
  await page.click('[data-action="gue"]');
  await page.locator('#sheetBody [data-action="gue-plan"]').first().click(); await settle();
  st = await S();
  const planned = Object.keys(st.fords);
  check(planned.length === 1 && planned[0] > d.today, 'Gué planifié à l’avance');
  await shot('v3-245-g-gue');
  const sameWeekDisabled = await page.evaluate(() => { const on = document.querySelector('.ford-days button.on'); return [...on.parentElement.querySelectorAll('button:not(.on)')].every((b) => b.disabled); });
  check(sameWeekDisabled, 'un seul Gué par semaine');
  await page.click('#sheetBody .ford-days button.on'); await settle();
  check(Object.keys((await S()).fords).length === 0, 'Gué annulable');
  await page.locator('#sheetBody [data-action="gue-plan"]').first().click(); await settle();
  // Le jour venu
  await page.evaluate(() => { const s = window.__sentier.state; const f = Object.keys(s.fords)[0]; const t = window.__sentier.derived.today; s.fords = { [t]: { plannedOn: '2000-01-01', ts: 1 } }; s.entries = []; s.energy[t] = 3; localStorage.setItem('sentier-comte-v1', JSON.stringify(s)); });
  await page.reload(); await page.waitForSelector('#view > *');
  d = await D();
  check(d.validToday && d.skills.repos.todayXp === 8, 'jour du Gué : série gardée et +8 XP Repos');
  check(await page.locator('.ford.today', { hasText: 'victoire' }).count() === 1, 'présenté comme un gain');
  await shot('v3-245-h-gue-jour');
}

// ================================================================ v3 · ÉTAPE 3 (reprise de la course)
if (ONLY.includes('v3-3')) {
  console.log('\n— v3 étape 3 : plan de reprise de la course');
  await fresh('quetes');
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('sentier-comte-v1'));
    const t = window.__sentier.derived.today;
    const back = (n) => { const [y, m, d] = t.split('-').map(Number); const x = new Date(y, m - 1, d - n, 12); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
    for (let i = 0; i < 6; i++) s.entries.push({ id: 'm' + i, ts: i, day: back(12 - i * 2), act: 'marche15', src: 'quick' });
    s.createdAt = back(12); s.v3Since = back(12);
    localStorage.setItem('sentier-comte-v1', JSON.stringify(s));
  });
  await page.reload(); await page.waitForSelector('.course');
  check(await page.locator('.course .phase').count() === 4, '4 phases : marche active, alternance, trot continu, durée croissante');
  check(await page.locator('.course .warmup', { hasText: 'Avant' }).count() === 1, 'rappel échauffement et étirements');
  check(await page.locator('.course .medical', { hasText: 'ne remplace pas un avis médical' }).count() === 1, 'mention « ne remplace pas un avis médical »');
  let d = await D();
  await page.click('.course [data-act="alt12"]'); await settle();
  check(await page.locator('#sheetBody', { hasText: 'Une gêne ou une douleur ?' }).count() === 1, 'question de sécurité après la séance');
  await shot('v3-3-a-douleur');
  await page.click('#sheetBody [data-v="non"]'); await settle();
  let c = await page.evaluate(() => window.__sentier.derived.quests.course);
  check(c.stage === 1 && c.progress[1] === 1, 'sans douleur : la séance compte (1/6)');
  // Une douleur la séance suivante (2 jours plus tard)
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('sentier-comte-v1'));
    const e = s.entries.find((x) => x.act === 'alt12');
    const [y, m, dd] = e.day.split('-').map(Number); const x = new Date(y, m - 1, dd - 2, 12);
    e.day = `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
    localStorage.setItem('sentier-comte-v1', JSON.stringify(s));
  });
  await page.reload(); await page.waitForSelector('.course');
  await page.click('.course [data-act="alt12"]'); await settle();
  await page.click('#sheetBody [data-v="oui"]'); await settle();
  check(await page.locator('#sheetBody', { hasText: 'consulte un médecin ou un kiné' }).count() === 1, 'douleur : rappel de consulter un professionnel');
  check(await page.locator('#sheetBody [data-action="course-back"]').count() === 1 && await page.locator('#sheetBody [data-action="course-rest"]').count() === 1, 'douleur : revenir en arrière ou se reposer');
  await shot('v3-3-b-douleur-oui');
  c = await page.evaluate(() => window.__sentier.derived.quests.course);
  check(c.progress[1] === 1, 'la séance douloureuse ne compte pas');
  await page.click('#sheetBody [data-action="course-rest"]'); await settle();
  c = await page.evaluate(() => window.__sentier.derived.quests.course);
  check(!!c.restUntil, 'pause repos enregistrée');
  await page.click('[data-tab="quetes"]'); await settle();
  check(await page.locator('.course .warmup.rest').count() === 1, 'pause repos affichée');
  await page.click('.course [data-action="course-back"]'); await settle();
  c = await page.evaluate(() => window.__sentier.derived.quests.course);
  check(c.stage === 0 && c.progress[0] === 4, `retour à l’étape précédente (${c.stage}, ${c.progress[0]}/6)`);
  await page.click('[data-tab="quetes"]'); await settle();
  await page.locator('.course').screenshot({ path: `${OUT}/v3-3-c-plan.png` });
  // Séance non répondue → question sur l'accueil le lendemain
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('sentier-comte-v1'));
    const t = window.__sentier.derived.today;
    const [y, m, d] = t.split('-').map(Number); const x = new Date(y, m - 1, d - 1, 12);
    const yd = `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
    s.course = { backs: [], restUntil: null };
    s.entries.push({ id: 'pend', ts: 99, day: yd, act: 'alt12', src: 'quick' });
    localStorage.setItem('sentier-comte-v1', JSON.stringify(s));
  });
  await page.goto(URL + '#jour'); await page.reload(); await page.waitForSelector('#view > *');
  check(await page.locator('.pain-card').count() === 1, 'séance sans réponse : la question revient sur l’accueil');
  await page.click('.pain-card [data-v="non"]'); await settle();
  check(await page.locator('.pain-card').count() === 0, 'réponse enregistrée');
}

// ================================================================ v3 · ÉTAPE 6 (Conseil d'Elrond)
if (ONLY.includes('v3-6')) {
  console.log('\n— v3 étape 6 : Conseil d’Elrond');
  // Un dimanche à 18 h
  const sunday = new Date(); sunday.setDate(sunday.getDate() + ((7 - sunday.getDay()) % 7)); sunday.setHours(18, 0, 0, 0);
  await page.clock.setFixedTime(sunday);
  await fresh('jour');
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('sentier-comte-v1'));
    const t = window.__sentier.derived.today;
    const back = (n) => { const [y, m, d] = t.split('-').map(Number); const x = new Date(y, m - 1, d - n, 12); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
    s.createdAt = back(10); s.recapSeen = {};
    for (let i = 0; i < 7; i++) { const d = back(i); s.entries.push({ id: 'c' + i, ts: i, day: d, act: 'marche15', src: 'quick' }); s.steps[d] = { n: 6000 + i * 200, ts: 1 }; s.habitChecks[d] = { h_eau: 1 }; s.sleep[d] = { bed: '23:30', wake: '07:00', dur: 450, q: 3 }; s.energy[d] = 3; }
    localStorage.setItem('sentier-comte-v1', JSON.stringify(s));
  });
  await page.reload(); await page.waitForSelector('#view > *'); await settle();
  check(await page.locator('#modal:not([hidden]) [data-action="council"]').count() === 1, 'le récap du dimanche invite au Conseil');
  await closeModal();
  check(await page.locator('.council-card').count() === 1, 'dimanche soir : le Conseil d’Elrond est proposé');
  await page.click('.council-card'); await settle();
  const recap = await page.locator('#sheetBody .recap-grid').innerText();
  check(/XP gagnée/.test(recap) && /pas en moyenne/.test(recap) && /cases du Cahier/.test(recap) && /sommeil en moyenne/.test(recap), 'récap chiffré : XP, pas moyens, habitudes, sommeil moyen');
  check(/6\s?600/.test(recap) && /7h30/.test(recap), 'moyennes justes (6 600 pas, 7h30)');
  await shot('v3-6-a-recap');
  await page.click('[data-action="council-next"]');
  await page.fill('#sheetBody textarea', 'Les marches du matin, même sous la pluie.');
  await page.click('#sheetBody [type=submit]:not([name])');
  await page.fill('#sheetBody textarea', 'Le vendredi soir, fatigue et envie de commander.');
  await page.click('#sheetBody [type=submit]:not([name])');
  check(await page.locator('#sheetBody .ideas .chip').count() >= 4, 'idées d’ajustement proposées');
  await page.locator('#sheetBody .ideas .chip').nth(1).click();
  await shot('v3-6-b-ajustement');
  await page.click('#sheetBody [type=submit]'); await settle();
  const st = await S();
  const c = Object.values(st.councils)[0];
  check(c && c.worked.startsWith('Les marches') && c.stuck.startsWith('Le vendredi') && /repas/.test(c.adjust), 'les trois réponses sont enregistrées');
  await page.click('#sheetBody [data-action="close-sheet"]'); await settle();
  check(await page.locator('.card.adjust', { hasText: c.adjust }).count() === 1, 'l’ajustement s’affiche en haut de l’écran Jour');
  check(await page.locator('.council-card').count() === 0, 'Conseil tenu une seule fois');
  await shot('v3-6-c-jour');
  // 6 jours plus tard : toujours affiché ; 8 jours plus tard : plus là
  await page.clock.setFixedTime(new Date(sunday.getTime() + 6 * 864e5));
  await page.reload(); await page.waitForSelector('#view > *'); await settle(); await closeModal();
  check(await page.locator('.card.adjust').count() === 1, 'toujours affiché 6 jours après');
  await page.click('[data-tab="livre"]'); await settle();
  check(await page.locator('.councils li', { hasText: c.adjust }).count() === 1, 'historique des Conseils conservé (Livre Rouge)');
  await page.locator('.councils summary').first().click();
  await page.locator('.councils').screenshot({ path: `${OUT}/v3-6-d-historique.png` });
  await page.clock.setFixedTime(new Date(sunday.getTime() + 8 * 864e5));
  await page.reload(); await page.waitForSelector('#view > *'); await settle(); await closeModal();
  await page.click('[data-tab="jour"]'); await settle();
  check(await page.locator('.card.adjust').count() === 0, 'plus affiché après 7 jours');
  await page.clock.setFixedTime(new Date());
}

// ================================================================ v3 · ÉTAPES 7-8-9 (carte, courbes, succès)
if (ONLY.includes('v3-789')) {
  console.log('\n— v3 étapes 7-8-9 : carte, courbes, succès');
  await fresh('quetes');
  check(await page.locator('.carte svg.map').count() === 1, 'carte SVG affichée dans Quêtes');
  check(await page.locator('.map .stop').count() >= 12, 'étapes nommées sur la carte');
  check(await page.locator('.chapter .map-link').count() === 1, 'lien chapitre ↔ carte');
  check(await page.locator('.map .band.on').count() === 1, 'région du chapitre en cours mise en valeur');
  const p0 = await page.locator('.hero-mk').getAttribute('transform');
  await page.click('[data-tab="jour"]');
  await page.click('.steps-row');
  await page.fill('#sheetBody input[name=pas]', '9000');
  await page.click('#sheetBody [type=submit]'); await settle();
  await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('sentier-comte-v1')); const t = window.__sentier.derived.today;
    const back = (n) => { const [y, m, d] = t.split('-').map(Number); const x = new Date(y, m - 1, d - n, 12); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
    s.createdAt = back(29); s.v3Since = back(29);
    for (let i = 1; i < 30; i++) { const d = back(i); s.steps[d] = { n: 7000, ts: 1 }; if (i % 2) s.energy[d] = 1 + (i % 5); if (i < 9) s.sleep[d] = { bed: '23:20', wake: '07:00', dur: 460, q: 4 }; }
    s.weights[back(14)] = { kg: 78.4, day: back(14), ts: 1 };
    localStorage.setItem('sentier-comte-v1', JSON.stringify(s)); });
  await page.reload(); await page.waitForSelector('#view > *'); await settle(); await closeModal();
  await page.click('[data-tab="quetes"]'); await settle();
  const p1 = await page.locator('.hero-mk').getAttribute('transform');
  const d = await page.evaluate(() => window.__sentier.derived.map);
  check(p0 !== p1 && d.total === 9000 + 29 * 7000 && d.idx >= 4, `le héros avance avec les pas cumulés (${d.total} pas, étape ${d.idx})`);
  check(await page.locator('.map-info', { hasText: 'Prochaine étape' }).count() === 1, 'prochaine étape et pas restants');
  await page.locator('.carte').screenshot({ path: `${OUT}/v3-789-a-carte.png` });
  await page.locator('.map .stop.got').nth(2).click({ force: true }); await settle();
  check((await page.locator('#sheetBody').innerText()).length > 100 && await page.locator('#sheetBody', { hasText: 'atteint le' }).count() === 1, 'description de l’étape atteinte');
  await page.click('#sheetBody [data-action="close-sheet"]');
  // Courbes
  await page.click('[data-tab="heros"]'); await settle();
  check(await page.locator('.seg button').count() === 5, 'bascule entre courbes : XP, pas, sommeil, énergie, poids');
  for (const k of ['pas', 'sommeil', 'energie', 'poids']) {
    await page.click(`[data-action="chart-kind"][data-k="${k}"]`); await settle();
    check(await page.locator('svg.chart').count() === 1, `courbe « ${k} » sur 30 jours`);
  }
  check(await page.locator('.weight-form').count() === 1, 'saisie du poids (hebdomadaire)');
  await page.fill('.weight-form input[name=kg]', '78,1'.replace(',', '.'));
  await page.click('.weight-form [type=submit]'); await settle();
  let st = await S();
  check(Object.keys(st.weights).length === 2, 'une pesée par semaine');
  await page.fill('.weight-form input[name=kg]', '77.9');
  await page.click('.weight-form [type=submit]'); await settle();
  st = await S();
  check(Object.keys(st.weights).length === 2 && Object.values(st.weights).some((w) => w.kg === 77.9), 'corriger la pesée de la semaine (jamais de saisie quotidienne)');
  check(await page.locator('.card', { hasText: 'pas une note' }).count() === 1, 'ton neutre, sans jugement');
  await page.locator('.seg').locator('xpath=..').screenshot({ path: `${OUT}/v3-789-b-courbes.png` });
  // Succès
  await page.click('.trophy-link'); await settle();
  const n = await page.locator('.trophy').count();
  check(n >= 15, `page Succès : ${n} trophées`);
  check(await page.locator('.trophy.locked').count() >= 1, 'succès cachés (surprises)');
  await page.click('[data-action="go"][data-tab="heros"]'); await settle();
  await page.click('[data-tab="jour"]'); await settle();
  // 3 envies surmontées → succès avec animation et XP symbolique
  await page.evaluate(() => { const s = window.__sentier.state; const t = window.__sentier.derived.today; for (let i = 0; i < 2; i++) s.entries.push({ id: 'vv' + i, ts: i, day: t, act: 'veillee', src: 'veillee' }); localStorage.setItem('sentier-comte-v1', JSON.stringify(s)); });
  await page.reload(); await page.waitForSelector('#view > *'); await settle(); await closeModal();
  await page.click('.veillee-btn'); await page.click('[data-action="veillee-start"][data-a="respir"]'); await settle();
  await page.evaluate(() => { window.__sentier.state.veillee.start -= 10 * 60e3; });
  await page.waitForTimeout(1300);
  await page.click('[data-action="veillee-ok"]'); await settle();
  check(await page.locator('#modal:not([hidden]) .trophy-pop').count() === 1, 'déblocage animé du succès « Trois bougies »');
  await shot('v3-789-c-succes');
  const dd = await page.evaluate(() => ({ g: window.__sentier.derived.granted['succes:envies'], t: window.__sentier.derived.trophies.find((x) => x.t.id === 'envies').day }));
  check(dd.g === 5 && !!dd.t, 'XP symbolique (+5)');
  await closeModal();
  await page.click('#sheetBody [data-action="close-sheet"]');
  await page.click('[data-tab="heros"]'); await page.click('.trophy-link'); await settle();
  await shot('v3-789-d-page-succes', true);
}

await browser.close();
console.log(`\n${ok} vérifications OK, ${errors.length} problème(s)`);
if (errors.length) { console.log(errors.join('\n')); process.exit(1); }
