// Catalogue du jeu : compétences, activités, quêtes, rangs, équipement.
// Tout ce qui est "réglage d'équilibrage" vit ici.

// Les chiffres d'équilibrage vivent dans config.js (ré-exportés ici pour compatibilité).
export { RULES, xpForLevel } from './config.js';
import { GENTLE, VEILLEE, COURSE } from './config.js';

export const SKILLS = [
  { id: 'endurance', name: 'Endurance', icon: '🥾', color: '#7a5a2b', desc: 'Marche, trot, course' },
  { id: 'force',     name: 'Force',     icon: '🛡️', color: '#8a3324', desc: 'Renfo, gainage, étirements' },
  { id: 'festin',    name: 'Festin',    icon: '🍞', color: '#9a6b14', desc: 'Repas maison, pas de sucré' },
  { id: 'repos',     name: 'Repos',     icon: '🌙', color: '#4b4a7a', desc: 'Coucher, sommeil' },
  { id: 'volonte',   name: 'Volonté',   icon: '✨', color: '#3d6b3a', desc: 'Uber Eats évité, envies surmontées' },
  { id: 'sagesse',   name: 'Sagesse',   icon: '📜', color: '#5e3a6e', desc: 'Livre Rouge, lecture, calme' },
];
export const SKILL = Object.fromEntries(SKILLS.map((s) => [s.id, s]));

// Activités du journal rapide.
// perDay : nombre de fois où l'activité compte par jour.
// trot : sollicite les tendons → jamais deux jours de suite.
// stage : palier de la quête « Reprise de la course » nécessaire.
export const ACTIVITIES = [
  // Endurance
  { id: 'marche10',  skill: 'endurance', label: 'Marche 10 min',               xp: 10, perDay: 1, stage: 0 },
  { id: 'marche15',  skill: 'endurance', label: 'Marche active 15 min',        xp: 15, perDay: 1, stage: 0 },
  { id: 'alt12',     skill: 'endurance', label: 'Trot 1′ / marche 2′ (12 min)', xp: 15, perDay: 1, stage: 1, trot: true },
  { id: 'alt21',     skill: 'endurance', label: 'Trot 2′ / marche 1′ (12 min)', xp: 18, perDay: 1, stage: 2, trot: true },
  { id: 'trot10',    skill: 'endurance', label: 'Trot continu 10 min',         xp: 20, perDay: 1, stage: 3, trot: true },
  { id: 'course15',  skill: 'endurance', label: 'Course 15 min',               xp: 20, perDay: 1, stage: 4, trot: true },
  { id: 'course20',  skill: 'endurance', label: 'Course 20 min',               xp: 20, perDay: 1, stage: 5, trot: true },
  { id: 'course30',  skill: 'endurance', label: 'Course 30 min',               xp: 20, perDay: 1, stage: 6, trot: true },
  // Force
  { id: 'mobilite',  skill: 'force', label: 'Mobilité 5 min',              xp: 5,  perDay: 1 },
  { id: 'gainage',   skill: 'force', label: 'Gainage 5 min',               xp: 10, perDay: 1 },
  { id: 'renfo',     skill: 'force', label: 'Renfo poids du corps 10 min', xp: 15, perDay: 1 },
  { id: 'etirements',skill: 'force', label: 'Étirements 10 min',           xp: 10, perDay: 1 },
  // Festin
  { id: 'maison',    skill: 'festin', label: 'Repas fait maison',        xp: 10, perDay: 2 },
  { id: 'fruit',     skill: 'festin', label: 'Fruit au lieu du sucré',   xp: 5,  perDay: 2 },
  { id: 'eau',       skill: 'festin', label: 'Eau plutôt que soda',      xp: 5,  perDay: 1 },
  { id: 'zerosucre', skill: 'festin', label: 'Zéro grignotage sucré',    xp: 10, perDay: 1 },
  // Repos
  { id: 'coucher',   skill: 'repos', label: 'Couché à l’heure',          xp: 15, perDay: 1 },
  { id: 'ecrans',    skill: 'repos', label: 'Écrans coupés 30 min avant', xp: 10, perDay: 1 },
  { id: 'sommeil7',  skill: 'repos', label: '7 h de sommeil',            xp: 10, perDay: 1 },
  // Volonté
  { id: 'uber',      skill: 'volonte', label: 'Uber Eats évité',         xp: 15, perDay: 2, euros: true },
  { id: 'envie',     skill: 'volonte', label: 'Envie de sucre surmontée', xp: 10, perDay: 2 },
  // Sagesse
  { id: 'lecture',   skill: 'sagesse', label: 'Lecture 10 min',           xp: 10, perDay: 1 },
  { id: 'respir',    skill: 'sagesse', label: 'Respiration calme 5 min',  xp: 5,  perDay: 1 },
  // Mauvais jour / reprise douce : valident la journée à elles seules
  { id: 'mini_marche', skill: 'endurance', label: '5 minutes de marche (petit pas)', xp: GENTLE.miniXp, perDay: 1, validates: true, hidden: true },
  { id: 'mini_case',   skill: 'volonte',   label: 'Une case : je suis là',           xp: GENTLE.miniXp, perDay: 1, validates: true, hidden: true },
  // Veillée tenue (10 min) : saisie seulement depuis le bouton Veillée
  { id: 'veillee',   skill: 'volonte', label: 'Veillée tenue : envie surmontée', xp: VEILLEE.xp, perDay: VEILLEE.perDay, hidden: true },
  // Réservées au bilan du soir (pas dans le journal rapide)
  { id: 'b_maison',  skill: 'festin',  label: 'Repas : tout maison',       xp: 15, perDay: 1, bilanOnly: true },
  { id: 'b_mixte',   skill: 'festin',  label: 'Repas : moitié maison',     xp: 5,  perDay: 1, bilanOnly: true },
  { id: 'b_ecart',   skill: 'festin',  label: 'Sucré : un petit écart',    xp: 3,  perDay: 1, bilanOnly: true },
  { id: 'b_tard',    skill: 'repos',   label: 'Couché un peu tard',        xp: 3,  perDay: 1, bilanOnly: true },
  { id: 'b_honnete', skill: 'volonte', label: 'Bilan du soir honnête',     xp: 5,  perDay: 1, bilanOnly: true },
  { id: 'b_rien',    skill: 'volonte', label: '(marqueur sans XP)',        xp: 0,  perDay: 9, bilanOnly: true },
  // Événements calculés (jamais saisis directement) : l'XP est portée par l'événement
  { id: 'pas',         skill: 'endurance', label: 'Pas du jour',            synthetic: true },
  { id: 'habit',       skill: 'volonte',   label: 'Case du cahier',         synthetic: true },
  { id: 'livre',       skill: 'sagesse',   label: 'Page du Livre Rouge',    synthetic: true },
  { id: 'succes',      skill: 'volonte',   label: 'Succès',                 synthetic: true, capExempt: true },
  { id: 'conseil',     skill: 'sagesse',   label: 'Conseil d’Elrond',       synthetic: true },
  { id: 'gue',         skill: 'repos',     label: 'Jour du Gué (repos planifié)', synthetic: true, validates: true },
  { id: 'defi',        skill: 'volonte',   label: 'Défi de la semaine',     synthetic: true, capExempt: true },
  { id: 'chapitre',    skill: 'volonte',   label: 'Quête de chapitre',      synthetic: true, capExempt: true },
  // Héritage de la v1 : XP de Nage versée en Endurance, rejouée à l'identique
  { id: 'legacy_nage', skill: 'endurance', label: 'Héritage de la Nage',    synthetic: true, capExempt: true, storedXp: true },
];

// Plan de reprise de la course. Le nombre de séances par étape est dans config.js (COURSE.needs).
export const QUESTS = {
  course: {
    id: 'course',
    title: 'Reprise de la course',
    skill: 'endurance',
    intro: 'Ton cœur se souvient de la course, tes tendons ont oublié. On remonte doucement, une étape après l’autre, et jamais de trot deux jours de suite. On ne passe à l’étape suivante que sans douleur.',
    warmup: 'Avant : 5 min de marche rapide et quelques cercles de chevilles et de hanches. Après : 5 min d’étirements doux (mollets, cuisses, fessiers), sans forcer.',
    medical: 'Ce plan est indicatif et ne remplace pas un avis médical. Une douleur qui dure plus de quelques jours, qui revient à chaque séance, ou qui est vive ou gonflée : consulte un médecin ou un kiné.',
    stages: [
      { phase: 'Marche active',     acts: ['marche15', 'marche10'], label: 'Marche active : 15 min d’un bon pas' },
      { phase: 'Alternance',        acts: ['alt12'],    label: 'Trot 1′ / marche 2′ (12 min)' },
      { phase: 'Alternance',        acts: ['alt21'],    label: 'Trot 2′ / marche 1′ (12 min)' },
      { phase: 'Trot continu',      acts: ['trot10'],   label: 'Trot continu 10 min' },
      { phase: 'Durée croissante',  acts: ['course15'], label: 'Courir 15 min' },
      { phase: 'Durée croissante',  acts: ['course20'], label: 'Courir 20 min' },
      { phase: 'Durée croissante',  acts: ['course30'], label: 'Courir 30 min' },
    ],
    reward: 'Bottes de coureur en arrivant à « Courir 15 min », et la route est à toi.',
  },
};

// Rangs selon le niveau global (1 + somme des niveaux gagnés)
export const RANKS = [
  { id: 'villageois', name: 'Villageois',  min: 1 },
  { id: 'voyageur',   name: 'Voyageur',    min: 3 },
  { id: 'eclaireur',  name: 'Éclaireur',   min: 8 },
  { id: 'rodeur',     name: 'Rôdeur',      min: 15 },
  { id: 'chevalier',  name: 'Chevalier',   min: 23 },
  { id: 'heros',      name: 'Héros',       min: 32 },
];

// Équipement qui apparaît sur l'avatar
export const GEAR = [
  { id: 'baton',     name: 'Bâton de marche',      skill: 'endurance', level: 2 },
  { id: 'bottes',    name: 'Bottes de coureur',    courseStage: COURSE.bootsAtStage },
  { id: 'brassards', name: 'Brassards de cuir',    skill: 'force', level: 2 },
  { id: 'bouclier',  name: 'Bouclier rond',        skill: 'force', level: 4 },
  { id: 'bonnet',    name: 'Écharpe du pèlerin',   weekly: 1 },   // 1re semaine de défis complète
  { id: 'cape',      name: 'Cape du sage',         skill: 'sagesse', level: 3 },
  { id: 'sac',       name: 'Sac de voyage',        skill: 'festin', level: 2 },
  { id: 'lanterne',  name: 'Lanterne',             skill: 'repos', level: 2 },
  { id: 'bourse',    name: 'Bourse',               skill: 'volonte', level: 2 },
  { id: 'broche',    name: 'Broche-étoile',        skill: 'volonte', level: 4 },
  { id: 'epee',      name: 'Épée courte',          skill: 'force', level: 6 },
];

// Messages bienveillants (textes originaux)
export const COMFORT = [
  'Un faux pas ne défait pas le voyage. Demain, la route t’attend toujours.',
  'Même les meilleurs voyageurs font halte dans une mauvaise auberge. On repart demain.',
  'Tu as été honnête : c’est déjà un acte de volonté.',
  'Le chemin n’est pas une ligne droite. Une seule bonne action demain suffit.',
  'Pas de reproche ici. Repère ce qui t’a fait craquer, et prépare une parade pour la prochaine fois.',
  'Une journée ne fait pas un voyage. Ce sont les semaines qui comptent, et tu es encore en chemin.',
];
export const TIPS = [
  'Astuce : garde un fruit ou une poignée d’amandes à portée de main pour la prochaine envie.',
  'Astuce : prépare un plat simple en double, le « toi de demain » te remerciera.',
  'Astuce : désactive les notifications de l’appli de livraison.',
  'Astuce : un grand verre d’eau et 10 minutes d’attente font passer bien des envies.',
];
export const CAP_MSGS = [
  'Limite du jour atteinte. Un rôdeur sage sait s’arrêter : tes articulations te remercieront demain.',
  'Assez pour aujourd’hui ! La régularité forge les héros, pas l’excès.',
  'Ton sac d’XP est plein pour aujourd’hui. Repose-toi, la route sera encore là demain.',
];

export const GENTLE_MSGS = [
  'Bon retour, voyageur. Pas de compte à rendre ici : la route t’a attendu.',
  'Quelques jours de brume, ça arrive à tout le monde. On reprend par un tout petit pas.',
  'Tu es revenu, et c’est ça qui compte. Une seule case aujourd’hui suffit.',
];
export const BADDAY_MSGS = [
  'Jour de pluie. On fait le minimum, et le minimum, c’est déjà beaucoup.',
  'Les jours gris font partie du voyage. Une seule petite chose, puis repos.',
];

// Habitudes proposées au départ (modifiables dans le Cahier)
export const DEFAULT_HABITS = [
  { id: 'h_eau',     name: 'Eau 1,5 L',            skill: 'festin' },
  { id: 'h_legumes', name: 'Légumes à un repas',   skill: 'festin' },
  { id: 'h_ecran',   name: 'Pas d’écran au lit',   skill: 'repos' },
  { id: 'h_lecture', name: 'Lire 10 pages',        skill: 'sagesse' },
];

// ---------- Veillée ----------
export const VEILLEE_ACTIONS = [
  { id: 'eau',     icon: '💧', label: 'Boire un grand verre d’eau', tip: 'Lentement, assis. Souvent, la « faim » du soir est de la soif ou de la fatigue.' },
  { id: 'marche',  icon: '🚶', label: '5 minutes de marche',         tip: 'Dehors ou dans l’appartement. Le corps qui bouge calme l’envie.' },
  { id: 'respir',  icon: '🌬️', label: 'Respirer',                    tip: 'Inspire 4 s, garde 4 s, souffle 6 s. Recommence, sans te presser.' },
  { id: 'appel',   icon: '📞', label: 'Appeler quelqu’un',           tip: 'Un ami, la famille, juste pour dire bonsoir. L’envie déteste la compagnie.' },
];
export const VEILLEE_MSGS = [
  'L’envie est une vague : elle monte, elle culmine, puis elle redescend. Tu n’as qu’à la regarder passer.',
  'Rien à prouver ici. Tu laisses juste passer dix minutes.',
  'Tu as le droit d’avoir envie. Tu as aussi le droit d’attendre un peu.',
  'Chaque minute qui passe, l’envie perd un peu de sa voix.',
  'Le feu de camp crépite. Respire, tu es en sécurité.',
  'Quoi qu’il arrive après, tu as déjà pris le temps de choisir. C’est ça, la volonté.',
];
export const ENERGY_LEVELS = [
  { n: 1, icon: '🌑', label: 'Vide' },
  { n: 2, icon: '🌘', label: 'Bas' },
  { n: 3, icon: '🌗', label: 'Moyen' },
  { n: 4, icon: '🌖', label: 'Bien' },
  { n: 5, icon: '🌕', label: 'Plein d’élan' },
];

// Conseil d'Elrond : suggestions d'ajustement (un seul à choisir)
export const ADJUST_IDEAS = [
  'Me coucher avant {bedtime}',
  'Préparer un repas d’avance le dimanche',
  'Marcher 10 min après le déjeuner',
  'Garder un fruit à portée de main le soir',
  'Couper les notifications de livraison',
  'Écrire trois lignes dans le Livre Rouge avant de dormir',
];
