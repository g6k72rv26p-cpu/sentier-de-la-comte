// ============================================================
//  RÉGLAGES DU JEU : tous les chiffres sont ici, et seulement ici.
//  Modifie une valeur, recharge l'app : tout est recalculé
//  depuis ton journal (aucune donnée n'est perdue).
// ============================================================

// ---------- Règles générales ----------
export const RULES = {
  dayStartHour: 4,          // une saisie à 1h du matin compte pour la veille
  skillDailyCap: 30,        // XP max par compétence et par jour
  globalDailyCap: 80,       // XP max toutes compétences confondues par jour
  validDayXp: 10,           // XP minimum pour qu'un jour soit « validé »
  gateDays: 5,              // jours validés requis…
  gateWindow: 7,            // …sur les 7 derniers jours pour monter de niveau
  innEvery: 7,              // 1 nuit à l'auberge gagnée tous les 7 jours de série
  innMax: 3,                // stock maximum
  innStart: 1,              // nuit offerte au départ
  maxSkillLevel: 30,
};

// XP nécessaire pour passer du niveau n à n+1
export const xpForLevel = (n) => 60 + 40 * (n - 1);

// ---------- Pas (compétence Endurance) ----------
// XP continue et dégressive : chaque tranche de 1 000 pas rapporte
// `xpPer1000` jusqu'au seuil `upTo`. Au-delà du dernier seuil : 0 XP.
//   1 000 pas → 2 XP · 3 000 → 6 · 5 000 → 10 · 7 500 → 14 · 10 000 → 19 (bonus de palier inclus)
//   Au-delà de 10 000 : plus rien (anti-ego, anti-blessure).
export const STEPS = {
  segments: [
    { upTo: 3000,  xpPer1000: 2 },
    { upTo: 7000,  xpPer1000: 1.5 },
    { upTo: 10000, xpPer1000: 1 },
  ],
  bonuses: [               // petits bonus symboliques aux paliers
    { at: 5000,  xp: 1 },
    { at: 7500,  xp: 1 },
    { at: 10000, xp: 2 },
  ],
  dailyCap: 20,            // plafond d'XP « pas » par jour (dans le plafond Endurance de 30)
  maxInput: 100000,        // saisie maximale acceptée
};

// ---------- Cahier d'habitudes ----------
export const HABITS = {
  xpPerCheck: 5,           // XP par case cochée (soumise aux plafonds du jour)
  editableDays: 7,         // on peut cocher jusqu'à 7 jours en arrière
  maxHabits: 12,
};

// ---------- Livre Rouge ----------
export const JOURNAL = {
  xp: 10,                  // XP de Sagesse pour la page du jour (1 fois par jour)
  minChars: 20,            // longueur minimale d'une page pour compter
  memoryAfterDays: 30,     // « Il y a un mois… »
  memoryTolerance: 10,     // cherche une page entre 20 et 40 jours en arrière
};

// ---------- Quêtes de la semaine ----------
export const WEEKLY = {
  count: 3,                // défis tirés chaque lundi
  bonusXp: 10,             // bonus par défi relevé (hors plafond, très léger)
  recapFromHour: 12,       // le récap s'affiche le dimanche à partir de midi
};

// ---------- Chapitres mensuels ----------
export const CHAPTERS_CFG = {
  questBonusXp: 15,        // bonus par quête de chapitre accomplie (hors plafond)
};

// ---------- Mauvais jour & reprise douce ----------
export const GENTLE = {
  miniXp: 5,               // une seule action minimale : 5 XP, et le jour est validé
  missedDays: 3,           // après 3 jours ratés d'affilée → reprise minuscule
};

// ---------- Veillée (envie d'Uber Eats ou de grignotage) ----------
export const VEILLEE = {
  minutes: 10,             // durée du compte à rebours
  xp: 10,                  // XP de Volonté si tu tiens jusqu'au bout
  perDay: 3,               // veillées qui rapportent de l'XP par jour (dans le plafond Volonté)
};

// ---------- Sentiment du jour ----------
export const ENERGY = {
  lightAt: 2,              // énergie ≤ 2 → la version légère est proposée automatiquement
};

// ---------- Le Gué (jour de repos planifié) ----------
export const GUE = {
  xp: 8,                   // petit bonus de Repos (dans les plafonds)
  perWeek: 1,              // un Gué par semaine (lundi → dimanche)
  planAheadDays: 13,       // on peut le planifier jusqu'à 13 jours à l'avance (au moins la veille)
};

// ---------- Plan de reprise de la course ----------
// Étapes (textes dans data.js) : marche active → alternance marche/trot → trot continu → durée croissante.
export const COURSE = {
  needs: [6, 6, 6, 4, 4, 4, 3], // séances SANS douleur nécessaires à chaque étape (jours différents)
  backRedo: 2,                  // après un retour à l'étape précédente : 2 séances pour la revalider
  restDays: 2,                  // « me reposer » : le trot est mis en pause 2 jours
  askPainDays: 3,               // la question « douleur ? » reste posée 3 jours pour une séance
  bootsAtStage: 4,              // Bottes de coureur : à l'entrée dans l'étape « Courir 15 min »
};

// ---------- Conseil d'Elrond (bilan du dimanche) ----------
export const ELROND = {
  fromHour: 17,            // le dimanche à partir de 17 h (et encore le lundi si oublié)
  xp: 5,                   // petite XP de Sagesse (dans les plafonds)
  showDays: 7,             // l'ajustement s'affiche en haut de l'écran Jour pendant 7 jours
};

// ---------- Carte du voyage ----------
// Pas cumulés nécessaires pour atteindre chaque étape (même ordre que js/map.js).
// ~6 000 pas par jour → la Citadelle en environ six mois, au rythme des chapitres.
export const MAP = {
  stepsAt: [0, 15000, 40000, 80000, 130000, 190000, 260000, 340000, 430000, 530000, 640000, 760000, 900000, 1050000],
};

// ---------- Courbes (Mon héros) ----------
export const CHARTS = {
  days: 30,                // fenêtre des courbes
  xpDays: 14,              // fenêtre du graphique d'XP
};
export const WEIGHT = {
  min: 30, max: 250,       // saisie acceptée (kg) — une pesée par semaine seulement
};

// ---------- Succès ----------
export const TROPHY = {
  xp: 5,                   // XP symbolique par succès (hors plafond, ne valide pas un jour)
  nightsBeforeMidnight: 7,
  daysWithoutUber: 10,
  journalPages: 20, journalWindow: 30,
  cravings: 3,
  steps: 100000,
  mapStop: 3,              // index de l'étape « forêt » sur la carte
  streak: 14,
  habitChecks: 50,
  energyDays: 7,
  euros: 100,
};

// ---------- Réglages par défaut ----------
export const DEFAULTS = {
  avgOrder: 20,            // € d'une commande Uber Eats moyenne
  bedtime: '23:00',        // heure de coucher visée
};
