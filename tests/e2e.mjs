// Test de bout en bout (Playwright, iPhone émulé).
// Usage : node tests/e2e.mjs [url] [dossier-captures]
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const URL = process.argv[2] || 'http://localhost:8765/';
const OUT = process.argv[3] || '.';
const errors = [];
let ok = 0;
const check = (cond, msg) => { if (!cond) { errors.push(msg); console.log('✗', msg); } else { ok++; console.log('✓', msg); } };

const browser = await chromium.launch(process.env.HTTPS_PROXY && !URL.includes('localhost') ? { proxy: { server: process.env.HTTPS_PROXY } } : {});
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale: 'fr-FR' });
const page = await ctx.newPage();
page.on('pageerror', (e) => errors.push('JS: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' && !(process.env.NO_SW && /fetching the script/.test(m.text()))) errors.push('console: ' + m.text()); });

await page.goto(URL);
await page.evaluate(() => localStorage.clear());
await page.reload();
await page.waitForSelector('.tile');
const shot = async (n) => { await page.waitForTimeout(600); return page.screenshot({ path: `${OUT}/${n}.png`, fullPage: false }); };
const D = () => page.evaluate(() => { const d = window.__sentier.derived; return { todayXp: d.todayXp, skills: d.skills, streak: { current: d.streak.current, inn: d.streak.inn }, treasure: d.treasure, quests: d.quests, gear: d.gear, rank: d.rank.name }; });
const settle = () => page.waitForTimeout(350);

await shot('1-jour-vide');
check((await page.locator('.tile').count()) === 6, '6 tuiles de compétences');

// --- Saisie en 2 taps
await page.click('[data-skill="endurance"]');
await shot('2-feuille-endurance');
check(await page.locator('[data-act="alt12"][disabled]').count() === 1, 'trot verrouillé avant la quête');
await page.click('[data-act="marche10"]');
await settle();
let d = await D();
check(d.todayXp === 10 && d.skills.endurance.xp === 10, 'marche → +10 XP Endurance (2 taps)');
check(await page.locator('.chip.good', { hasText: 'Jour validé' }).count() === 1, 'jour validé à 10 XP');

// --- Plafond par compétence
await page.click('[data-skill="festin"]');
await page.click('[data-act="maison"]'); await settle();
await page.click('[data-skill="festin"]');
await page.click('[data-act="maison"]'); await settle();
await page.click('[data-skill="festin"]');
await page.click('[data-act="zerosucre"]'); await settle();
d = await D();
check(d.skills.festin.todayXp === 30, 'Festin plafonné à 30 XP/jour');
await page.click('[data-skill="festin"]');
check(await page.locator('[data-act="fruit"][disabled]').count() === 1, 'activités bloquées au plafond');
await page.click('.sheet-backdrop', { position: { x: 20, y: 20 } });

// --- Uber évité : XP + euros
await page.click('[data-skill="volonte"]');
await page.click('[data-act="uber"]'); await settle();
d = await D();
check(d.treasure.balance === 20, 'Uber évité → +20 € au trésor');

// --- Annulation
const before = (await D()).todayXp;
await page.locator('.log .undo').first().click(); await settle();
check((await D()).todayXp < before, 'annuler retire l’XP');

// --- Bilan du soir
await page.click('[data-action="bilan"]');
await shot('3-bilan');
for (let i = 0; i < 5; i++) {
  // réponse « négative » au sucre pour vérifier le message bienveillant
  const idx = i === 2 ? 2 : 0;
  await page.locator('[data-action="bilan-answer"]').nth(idx).click();
}
await settle();
const txt = await page.locator('#sheetBody').innerText();
check(/honnêteté/.test(txt), 'message bienveillant après un craquage');
await shot('4-bilan-fin');
await page.click('#sheetBody [data-action="close-sheet"]');
d = await D();
check(d.skills.repos.todayXp === 15, 'bilan : sommeil compté (Repos +15)');
check(d.skills.volonte.todayXp >= 5, 'bilan : honnêteté (+5 Volonté)');

// Refaire le bilan ne double pas l'XP
const x1 = d.todayXp;
await page.click('[data-action="bilan"]');
for (let i = 0; i < 5; i++) await page.locator('[data-action="bilan-answer"]').nth(i === 2 ? 2 : 0).click();
await page.click('#sheetBody [data-action="close-sheet"]');
check((await D()).todayXp === x1, 'refaire le bilan remplace, sans doubler');
await page.evaluate(() => scrollTo(0, 0));
await shot('5-jour-rempli');

// --- Persistance
await page.reload(); await page.waitForSelector('.tile');
check((await D()).todayXp === x1, 'données conservées après rechargement');

// --- Simulation : 5 jours réguliers → montée de niveau, avatar, quêtes
await page.evaluate(() => {
  const s = JSON.parse(localStorage.getItem('sentier-comte-v1'));
  const today = window.__sentier.derived.today;
  const add = (k, n) => { const [y, m, d] = k.split('-').map(Number); const t = new Date(y, m - 1, d + n, 12); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; };
  let ts = 1;
  const push = (day, act, extra = {}) => s.entries.push({ id: 'sim' + ts, ts: ts++, day, act, src: 'quick', ...extra });
  for (let i = 30; i >= 1; i--) {
    const day = add(today, -i);
    if (i % 9 === 0) continue; // quelques ratés
    push(day, i % 2 ? 'marche10' : 'marche15');
    push(day, 'gainage'); push(day, 'renfo');
    push(day, 'maison'); push(day, 'zerosucre');
    push(day, 'coucher'); push(day, 'ecrans');
    push(day, 'uber', { euros: 20 });
    if (i <= 5) push(day, ['q_pisc1', 'q_pisc2', 'q_pisc3', 'q_pisc4', 'q_pisc5'][5 - i]);
  }
  s.createdAt = add(today, -30);
  s.settings.reward = { name: 'Chaussures de trail', price: 120 };
  localStorage.setItem('sentier-comte-v1', JSON.stringify(s));
});
await page.reload(); await page.waitForSelector('.tile');
d = await D();
check(d.skills.endurance.level >= 3, `Endurance a monté (niv. ${d.skills.endurance.level})`);
check(d.quests.piscine.complete && d.gear.includes('bonnet'), 'quête piscine terminée → bonnet');
check(d.quests.course.stage === 1, 'course : palier 1 atteint après 6 marches');
check(d.streak.current > 0, `série en cours (${d.streak.current} j, ${d.streak.inn} nuits)`);
await shot('6-jour-avance');

await page.click('[data-tab="heros"]'); await settle();
await page.locator('[data-action="chart-sel"]').last().click(); await settle();
await page.screenshot({ path: `${OUT}/7-heros.png`, fullPage: true });
check(await page.locator('.hero-stage svg').count() === 1, 'écran héros avec avatar');

await page.click('[data-tab="quetes"]'); await settle();
await page.screenshot({ path: `${OUT}/8-quetes.png`, fullPage: true });
check(await page.locator('[data-action="claim"]').count() === 1, 'trésor plein → bouton récompense');
page.once('dialog', (dlg) => dlg.accept());
const bal = (await D()).treasure.balance;
await page.click('[data-action="claim"]'); await settle();
check((await D()).treasure.balance === bal - 120, 'récompense retirée du trésor');
await page.click('[data-action="close-modal"]');
await page.click('[data-action="edit-reward"]');
await page.fill('input[name=name]', 'Séance de massage'); await page.fill('input[name=price]', '60'); await page.fill('input[name=avg]', '25');
await page.click('form [type=submit]'); await settle();
check((await page.evaluate(() => window.__sentier.state.settings.avgOrder)) === 25, 'réglage récompense + montant moyen enregistrés');

await page.click('[data-tab="sacoche"]'); await settle();
await page.screenshot({ path: `${OUT}/9-sacoche.png`, fullPage: true });

// --- Montée de niveau animée en direct
await page.evaluate(() => {
  const s = JSON.parse(localStorage.getItem('sentier-comte-v1'));
  s.entries = s.entries.filter((e) => e.day !== window.__sentier.derived.today);
  localStorage.setItem('sentier-comte-v1', JSON.stringify(s));
});
await page.goto(URL + '#jour'); await page.reload(); await page.waitForSelector('.tile');
const lvl0 = (await D()).skills;
for (const [sk, act] of [['force', 'renfo'], ['force', 'gainage'], ['festin', 'maison'], ['repos', 'coucher'], ['endurance', 'marche10']]) {
  await page.click(`[data-skill="${sk}"]`); await page.click(`[data-act="${act}"]`); await page.waitForTimeout(150);
  if (await page.locator('#modal:not([hidden])').count()) break;
}
const modalShown = await page.locator('#modal:not([hidden])').count();
if (modalShown) { await page.waitForTimeout(500); await shot('10-niveau'); }
const lvl1 = (await D()).skills;
const lv = (k) => Object.values(k).map((x) => x.level).join();
check(modalShown === 1 || lv(lvl0) === lv(lvl1), 'modale de montée de niveau affichée si niveau gagné');

await browser.close();
console.log(`\n${ok} vérifications OK, ${errors.length} problème(s)`);
if (errors.length) { console.log(errors.join('\n')); process.exit(1); }
