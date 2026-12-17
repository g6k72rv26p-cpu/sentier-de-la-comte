// Test PWA : service worker, hors ligne, manifest, export/import.
// Usage : node tests/pwa.mjs [url] [dossier]
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const URL = process.argv[2] || 'http://localhost:8765/';
const OUT = process.argv[3] || '.';
const errors = []; let ok = 0;
const check = (c, m) => { if (c) { ok++; console.log('✓', m); } else { errors.push(m); console.log('✗', m); } };

const browser = await chromium.launch(process.env.HTTPS_PROXY && !URL.includes('localhost') ? { proxy: { server: process.env.HTTPS_PROXY } } : {});
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, acceptDownloads: true });
const page = await ctx.newPage();
page.on('pageerror', (e) => errors.push('JS: ' + e.message));

await page.goto(URL);
await page.evaluate(() => localStorage.clear());
await page.reload();
await page.waitForSelector('.tile');

// Manifest
const man = await (await page.request.get(URL + 'manifest.webmanifest')).json();
check(man.display === 'standalone' && man.icons.some((i) => i.sizes === '512x512'), 'manifest valide (standalone, icône 512)');
for (const sel of ['meta[name="apple-mobile-web-app-capable"]', 'link[rel="apple-touch-icon"]', 'meta[name="viewport"][content*="viewport-fit=cover"]']) {
  check(await page.locator(sel).count() === 1, `iOS : ${sel}`);
}

// Service worker prêt et contrôlant la page
await page.evaluate(() => navigator.serviceWorker.ready);
await page.reload();
check(await page.evaluate(() => !!navigator.serviceWorker.controller), 'service worker actif');

// Une action, puis hors ligne
await page.click('[data-skill="force"]'); await page.click('[data-act="gainage"]');
await page.waitForTimeout(300);
await ctx.setOffline(true);
await page.reload();
await page.waitForSelector('.tile', { timeout: 5000 });
check((await page.evaluate(() => window.__sentier.derived.todayXp)) === 10, 'hors ligne : l’app se charge avec ses données');
const fontsOk = await page.evaluate(async () => { await document.fonts.ready; return document.fonts.check('16px Cinzel'); });
check(fontsOk, 'hors ligne : polices disponibles');
await page.click('[data-skill="endurance"]'); await page.click('[data-act="marche10"]');
await page.waitForTimeout(300);
check((await page.evaluate(() => window.__sentier.derived.todayXp)) === 20, 'hors ligne : saisie possible');
await ctx.setOffline(false);

// Une page du Livre Rouge, pour vérifier qu'elle voyage dans l'export
await page.click('[data-tab="livre"]');
await page.fill('textarea', 'Page de test hors ligne : le Livre Rouge doit être exporté.');
await page.click('[data-action="seal"]');
await page.waitForTimeout(300);
// Données v3 : énergie, Gué, pesée, Conseil, retour d'étape de course
await page.evaluate(() => {
  const s = window.__sentier.state, t = window.__sentier.derived.today;
  s.energy[t] = 4; s.fords['2099-01-07'] = { plannedOn: t, ts: 1 }; s.weights['2099-01-05'] = { kg: 75.5, day: t, ts: 1 };
  s.councils['2099-01-05'] = { day: t, ts: 1, worked: 'a', stuck: 'b', adjust: 'Marcher après le déjeuner' };
  s.course.backs.push({ day: t, ts: 1 });
  localStorage.setItem('sentier-comte-v1', JSON.stringify(s));
});
await page.reload(); await page.waitForSelector('#view > *');

// Export
await page.click('[data-action="settings"]');
const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-action="export"]')]);
const file = `${OUT}/export.json`;
await dl.saveAs(file);
const data = JSON.parse(fs.readFileSync(file, 'utf8'));
check(data.app === 'sentier-comte' && data.v === 3 && data.entries.length === 2, 'export JSON complet');
check(Object.values(data.journal || {}).some((p) => p.text.startsWith('Page de test')), 'le Livre Rouge est dans l’export');
check(Object.keys(data.energy).length === 1 && data.fords['2099-01-07'] && data.weights['2099-01-05'].kg === 75.5 && data.councils['2099-01-05'].adjust && data.course.backs.length === 1, 'export : énergie, Gué, pesées, Conseils, plan de course');

// Effacer puis importer
await page.evaluate(() => localStorage.clear());
await page.reload(); await page.waitForSelector('[data-action="export"]');
check((await page.evaluate(() => window.__sentier.state.entries.length)) === 0, 'données effacées');
page.on('dialog', (d) => d.accept());
await page.setInputFiles('#importFile', file);
await page.waitForTimeout(500);
check((await page.evaluate(() => window.__sentier.state.entries.length)) === 2, 'import : progression restaurée');
check((await page.evaluate(() => Object.keys(window.__sentier.state.journal).length)) === 1, 'import : Livre Rouge restauré');
check(await page.evaluate(() => { const s = window.__sentier.state; return s.weights['2099-01-05']?.kg === 75.5 && !!s.councils['2099-01-05'] && Object.keys(s.energy).length === 1 && !!s.fords['2099-01-07'] && s.course.backs.length === 1; }), 'import : données v3 restaurées');

// Import d'un mauvais fichier
fs.writeFileSync(`${OUT}/bad.json`, '{"foo":1}');
await page.setInputFiles('#importFile', `${OUT}/bad.json`);
await page.waitForTimeout(400);
check(/ne vient pas/.test(await page.locator('#toasts').innerText()), 'import invalide refusé avec un message');
check((await page.evaluate(() => window.__sentier.state.entries.length)) === 2, 'import invalide : données intactes');

await browser.close();
console.log(`\n${ok} vérifications OK, ${errors.length} problème(s)`);
if (errors.length) { console.log(errors.join('\n')); process.exit(1); }
