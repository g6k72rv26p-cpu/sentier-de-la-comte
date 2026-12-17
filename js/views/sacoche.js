// Écran « Sacoche » (réglages) : sons, montant Uber, heure de coucher, sauvegarde, règles.
import { RULES, STEPS, HABITS, JOURNAL, WEEKLY, GENTLE, VEILLEE, ENERGY, GUE, COURSE, ELROND, TROPHY } from '../config.js';
import { app, commit, replaceState } from '../core.js';
import { shareOrDownload, parseImport } from '../store.js';
import { $, esc, euro, num, fmtDay, toast, openSheet, closeSheet } from '../ui.js';
import * as sfx from '../sfx.js';

export function view() {
  const s = app.state, D = app.D;
  const n = s.entries.length + Object.keys(s.steps).length + Object.keys(s.journal).length + Object.keys(s.councils || {}).length + Object.keys(s.weights || {}).length;
  return `
  <section class="card">
    <h2>⚙️ Réglages</h2>
    <div class="switch"><span>Sons</span><button class="btn alt small" style="width:auto" data-action="toggle-sound">${s.settings.sound ? '🔊 Activés' : '🔇 Coupés'}</button></div>
    <form data-form="settings">
      <label class="field"><span>Montant moyen d’une commande Uber Eats (€)</span><input type="number" name="avg" min="0" step="1" inputmode="decimal" value="${s.settings.avgOrder}"></label>
      <label class="field"><span>Heure de coucher visée</span><input type="time" name="bedtime" value="${esc(s.settings.bedtime)}"></label>
      <button class="btn alt small" type="submit">Enregistrer</button>
    </form>
    <p class="small muted">💰 Économisé sur Uber Eats depuis le début : <b>${euro(D.treasure.earned)}</b></p>
  </section>
  <section class="card">
    <h2>📜 Sauvegarde</h2>
    <p class="small muted">Tes données restent sur ce téléphone. Exporte-les régulièrement (iCloud Drive, Fichiers…) : l’export contient tout : Livre Rouge, Cahier, énergie, pesées, Conseils, Gués…</p>
    <div class="stack">
      <button class="btn" data-action="export">📤 Exporter ma progression</button>
      <button class="btn alt" data-action="import">📥 Importer une sauvegarde</button>
      <input type="file" id="importFile" accept="application/json,.json" hidden>
    </div>
    <p class="small muted">${n} élément${n > 1 ? 's' : ''} dans ta chronique, depuis le ${fmtDay(D.start)}.</p>
  </section>
  <section class="card">
    <h2>📖 Les règles du voyage</h2>
    <ul class="small rules">
      <li>XP plafonnée à <b>${RULES.skillDailyCap} par compétence</b> et <b>${RULES.globalDailyCap} par jour</b>. En faire plus ne rapporte rien : c’est voulu.</li>
      <li>Un jour est validé dès <b>${RULES.validDayXp} XP</b>, ou par une seule action « petit pas » un jour de pluie.</li>
      <li>Une compétence ne monte que si tu as <b>${RULES.gateDays} jours validés sur les 7 derniers</b>.</li>
      <li>Tous les ${RULES.innEvery} jours de série : une <b>nuit à l’auberge</b> (max ${RULES.innMax}), qui protège la série un jour raté.</li>
      <li>Pas : XP progressive, plafonnée à ${STEPS.dailyCap} par jour, <b>rien au-delà de ${num(STEPS.segments.at(-1).upTo)} pas</b>.</li>
      <li>Cahier : +${HABITS.xpPerCheck} XP par case (mêmes plafonds), jusqu’à ${HABITS.editableDays} jours en arrière.</li>
      <li>Livre Rouge : +${JOURNAL.xp} XP de Sagesse pour la page du jour (au moins ${JOURNAL.minChars} caractères).</li>
      <li>Défis de la semaine : ${WEEKLY.count} chaque lundi, +${WEEKLY.bonusXp} XP par défi relevé.</li>
      <li>Veillée : ${VEILLEE.minutes} minutes tenues face à une envie = +${VEILLEE.xp} XP de Volonté. Craquer ne coûte jamais rien.</li>
      <li>Énergie du matin à ${ENERGY.lightAt} ou moins : la version légère est proposée (une seule action garde la série).</li>
      <li>Le Gué : ${GUE.perWeek} jour de repos par semaine, choisi à l’avance, garde la série et donne +${GUE.xp} XP de Repos.</li>
      <li>Reprise de la course : on passe à l’étape suivante après assez de séances <b>sans douleur</b>. Une douleur : retour en arrière ou ${COURSE.restDays} jours de repos.</li>
      <li>Conseil d’Elrond : le dimanche dès ${ELROND.fromHour} h, +${ELROND.xp} XP de Sagesse ; ton ajustement reste affiché ${ELROND.showDays} jours.</li>
      <li>Succès : +${TROPHY.xp} XP symboliques chacun, hors plafond (ils ne valident jamais une journée).</li>
      <li>Jamais de trot deux jours de suite. Après 4 h du matin, c’est un nouveau jour.</li>
    </ul>
    <p class="small muted">Tous ces chiffres se règlent dans <code>js/config.js</code>.</p>
  </section>
  <section class="card">
    <h2>Zone dangereuse</h2>
    <button class="btn alt small" data-action="reset">🗑️ Tout effacer et recommencer</button>
  </section>
  <p class="center small muted">Sentier de la Comté · v3 · fonctionne hors ligne</p>`;
}

function doImport(file) {
  const rd = new FileReader();
  rd.onload = () => {
    const { state: s, error, report } = parseImport(String(rd.result));
    if (error) { toast('⚠️ ' + error); return; }
    if (!confirm(`Remplacer ta progression actuelle par cette sauvegarde (${s.entries.length} actions) ?`)) return;
    replaceState(s);
    sfx.setSound(s.settings.sound);
    toast(report ? '📥 Ancienne sauvegarde convertie et restaurée. Bon retour !' : '📥 Sauvegarde restaurée. Bon retour, voyageur !', 'warm');
  };
  rd.readAsText(file);
}

export const actions = {
  'toggle-sound': () => { commit((s) => { s.settings.sound = !s.settings.sound; }); sfx.setSound(app.state.settings.sound); sfx.play('tap'); },
  'form:settings': (form) => {
    const fd = new FormData(form);
    commit((s) => {
      s.settings.avgOrder = Math.max(0, Number(fd.get('avg')) || 0);
      if (/^\d\d:\d\d$/.test(fd.get('bedtime'))) s.settings.bedtime = fd.get('bedtime');
    });
    toast('✓ Réglages enregistrés.');
  },
  export: async () => {
    const r = await shareOrDownload(app.state);
    if (r === 'downloaded') toast('📤 Sauvegarde téléchargée.');
    if (r === 'shared') toast('📤 Sauvegarde partagée.');
  },
  import: () => $('#importFile').click(),
  'change:importFile': (el) => { if (el.files[0]) { doImport(el.files[0]); el.value = ''; } },
  reset: () => {
    if (confirm('Effacer toute ta progression ? Pense à exporter avant.') && confirm('Vraiment tout effacer ?')) { localStorage.clear(); location.reload(); }
  },
};
