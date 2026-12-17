// ============================================================
//  SUCCÈS (trophées surprises, textes originaux)
//  Les seuils sont dans config.js (TROPHY). Chaque succès a une fonction
//  `when(c)` qui renvoie le jour où il a été mérité (ou null).
//  `c` est un contexte préparé par le moteur (engine.js).
// ============================================================
import { TROPHY } from './config.js';

// Premier jour où une série de `n` jours consécutifs satisfait `ok(day)`
export function firstRun(days, ok, n) {
  let run = 0;
  for (const d of days) {
    run = ok(d) ? run + 1 : 0;
    if (run >= n) return d;
  }
  return null;
}
// Premier jour où un cumul (liste triée de [jour, valeur]) atteint `n`
export function firstSum(pairs, n) {
  let sum = 0;
  for (const [d, v] of pairs) { sum += v; if (sum >= n) return d; }
  return null;
}

export const TROPHIES = [
  { id: 'pierre',   icon: '🪨', skill: 'volonte',   name: 'Première pierre',        desc: 'Ta première journée validée.',                                  hint: 'Tout chemin commence quelque part.',
    when: (c) => c.validatedDays[0] || null },
  { id: 'minuit',   icon: '🌙', skill: 'repos',     name: 'Gardien de minuit',      desc: `${TROPHY.nightsBeforeMidnight} nuits de suite couché avant minuit.`, hint: 'La lune aime les voyageurs qui dorment tôt.',
    when: (c) => firstRun(c.allDays, (d) => c.bedBeforeMidnight(d), TROPHY.nightsBeforeMidnight) },
  { id: 'sansuber', icon: '🛵', skill: 'volonte',   name: 'Dix jours sans livreur', desc: `${TROPHY.daysWithoutUber} bilans du soir de suite sans commande Uber Eats.`, hint: 'Les coursiers finissent par oublier ton adresse.',
    when: (c) => firstRun(c.allDays, (d) => !!c.bilans[d] && c.bilans[d].uber !== 'commande' && c.bilans[d].repas !== 'livraison', TROPHY.daysWithoutUber) },
  { id: 'reprise',  icon: '🥾', skill: 'endurance', name: 'Premier palier',         desc: 'Première étape du plan de reprise validée.',                      hint: 'Le sentier de la course commence par la marche.',
    when: (c) => c.course.stageDays[1] || null },
  { id: 'livre',    icon: '📕', skill: 'sagesse',   name: 'Un mois de Livre Rouge', desc: `${TROPHY.journalPages} pages écrites en ${TROPHY.journalWindow} jours.`, hint: 'Les mots s’accumulent comme les pas.',
    when: (c) => c.journalMonth },
  { id: 'envies',   icon: '🕯️', skill: 'volonte',   name: 'Trois bougies',          desc: `${TROPHY.cravings} envies surmontées.`,                            hint: 'Une bougie, dix minutes, et l’envie s’en va.',
    when: (c) => c.cravingDays[TROPHY.cravings - 1] || null },
  { id: 'gue',      icon: '🌊', skill: 'repos',     name: 'Passeur du Gué',         desc: 'Ton premier jour de repos planifié.',                               hint: 'Se reposer aussi, ça se prévoit.',
    when: (c) => c.fordDays[0] || null },
  { id: 'conseil',  icon: '🌿', skill: 'sagesse',   name: 'Voix du Conseil',        desc: 'Ton premier Conseil du dimanche.',                                  hint: 'Le dimanche soir, quelqu’un t’attend au coin du feu.',
    when: (c) => c.councilDays[0] || null },
  { id: 'centmille',icon: '👣', skill: 'endurance', name: 'Cent mille pas',         desc: `${(TROPHY.steps / 1000).toLocaleString('fr-FR')} 000 pas cumulés.`, hint: 'Compte tes pas, ils comptent pour toi.',
    when: (c) => firstSum(c.stepPairs, TROPHY.steps) },
  { id: 'foret',    icon: '🌲', skill: 'endurance', name: 'Sous les grands arbres', desc: 'Ton héros atteint la forêt sur la carte.',                          hint: 'Au-delà du pont, les arbres murmurent.',
    when: (c) => c.mapDays[TROPHY.mapStop] || null },
  { id: 'serie',    icon: '🔥', skill: 'volonte',   name: 'Deux semaines de feu',   desc: `Une série de ${TROPHY.streak} jours.`,                             hint: 'Un feu qu’on nourrit chaque jour ne s’éteint pas.',
    when: (c) => c.streakDay(TROPHY.streak) },
  { id: 'semaine',  icon: '🏅', skill: 'volonte',   name: 'Semaine accomplie',      desc: 'Les trois défis d’une semaine relevés.',                            hint: 'Trois défis, un lundi, une semaine.',
    when: (c) => c.weekFullDays[0] || null },
  { id: 'acte',     icon: '📖', skill: 'sagesse',   name: 'Fin d’un acte',          desc: 'Toutes les quêtes d’un chapitre accomplies.',                        hint: 'Chaque mois raconte une histoire.',
    when: (c) => c.chapterDays[0] || null },
  { id: 'cahier',   icon: '📓', skill: 'volonte',   name: 'Cinquante cases',        desc: `${TROPHY.habitChecks} cases cochées dans le Cahier.`,              hint: 'Une case, puis une autre…',
    when: (c) => firstSum(c.checkPairs, TROPHY.habitChecks) },
  { id: 'energie',  icon: '🌗', skill: 'sagesse',   name: 'À l’écoute de soi',      desc: `Ton énergie notée ${TROPHY.energyDays} jours.`,                    hint: 'Comment vas-tu, ce matin ?',
    when: (c) => c.energyDays[TROPHY.energyDays - 1] || null },
  { id: 'ecus',     icon: '💰', skill: 'volonte',   name: 'Cent écus épargnés',     desc: `${TROPHY.euros} € économisés sur Uber Eats.`,                      hint: 'Les petites pièces font les grosses bourses.',
    when: (c) => firstSum(c.euroPairs, TROPHY.euros) },
];
