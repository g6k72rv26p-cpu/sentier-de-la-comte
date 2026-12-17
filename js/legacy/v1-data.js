// Copie figée du moteur v1 : sert uniquement à migrer les anciennes sauvegardes. Ne pas modifier.
// Catalogue du jeu : compétences, activités, quêtes, rangs, équipement.
// Tout ce qui est "réglage d'équilibrage" vit ici.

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

export const SKILLS = [
  { id: 'endurance', name: 'Endurance', icon: '🥾', color: '#7a5a2b', desc: 'Marche, trot, course' },
  { id: 'force',     name: 'Force',     icon: '🛡️', color: '#8a3324', desc: 'Renfo, gainage, étirements' },
  { id: 'nage',      name: 'Nage',      icon: '🌊', color: '#2f5f7a', desc: 'Piscine' },
  { id: 'festin',    name: 'Festin',    icon: '🍞', color: '#9a6b14', desc: 'Repas maison, pas de sucré' },
  { id: 'repos',     name: 'Repos',     icon: '🌙', color: '#4b4a7a', desc: 'Coucher, sommeil' },
  { id: 'volonte',   name: 'Volonté',   icon: '✨', color: '#3d6b3a', desc: 'Uber Eats évité, envies surmontées' },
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
  // Force
  { id: 'mobilite',  skill: 'force', label: 'Mobilité 5 min',              xp: 5,  perDay: 1 },
  { id: 'gainage',   skill: 'force', label: 'Gainage 5 min',               xp: 10, perDay: 1 },
  { id: 'renfo',     skill: 'force', label: 'Renfo poids du corps 10 min', xp: 15, perDay: 1 },
  { id: 'etirements',skill: 'force', label: 'Étirements 10 min',           xp: 10, perDay: 1 },
  // Nage (les étapes de quête sont générées dynamiquement, voir QUESTS)
  { id: 'piscine15', skill: 'nage', label: 'Piscine 15 min', xp: 20, perDay: 1, needsQuest: 'piscine' },
  { id: 'piscine30', skill: 'nage', label: 'Piscine 30 min', xp: 25, perDay: 1, needsQuest: 'piscine' },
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
  // Réservées au bilan du soir (pas dans le journal rapide)
  { id: 'b_maison',  skill: 'festin',  label: 'Repas : tout maison',       xp: 15, perDay: 1, bilanOnly: true },
  { id: 'b_mixte',   skill: 'festin',  label: 'Repas : moitié maison',     xp: 5,  perDay: 1, bilanOnly: true },
  { id: 'b_ecart',   skill: 'festin',  label: 'Sucré : un petit écart',    xp: 3,  perDay: 1, bilanOnly: true },
  { id: 'b_tard',    skill: 'repos',   label: 'Couché un peu tard',        xp: 3,  perDay: 1, bilanOnly: true },
  { id: 'b_honnete', skill: 'volonte', label: 'Bilan du soir honnête',     xp: 5,  perDay: 1, bilanOnly: true },
  { id: 'b_rien',    skill: 'volonte', label: '(marqueur sans XP)',        xp: 0,  perDay: 9, bilanOnly: true },
];

export const QUESTS = {
  piscine: {
    id: 'piscine',
    title: 'Première visite à la piscine',
    skill: 'nage',
    intro: 'Aller seul à la piscine fait peur. On découpe la montagne en cailloux : une seule étape par jour, et chacune est une vraie victoire.',
    steps: [
      { id: 'q_pisc1', label: 'Repérer les horaires calmes de la piscine', xp: 10, tip: 'Cherche les créneaux du midi ou du soir en semaine : bassins plus calmes, moins de regards.' },
      { id: 'q_pisc2', label: 'Préparer le sac (maillot, bonnet, serviette, cadenas)', xp: 10, tip: 'Un sac prêt près de la porte, c’est la moitié du chemin.' },
      { id: 'q_pisc3', label: 'Y aller 5 minutes : entrer, regarder, repartir', xp: 15, tip: 'Tu n’as même pas à te mouiller. Repartir au bout de 5 min est une réussite totale.' },
      { id: 'q_pisc4', label: 'Se mettre à l’eau et nager (ou marcher) 10 min', xp: 20, tip: 'Ligne lente, à ton rythme. Marcher dans l’eau compte aussi.' },
      { id: 'q_pisc5', label: 'Y retourner une deuxième fois', xp: 20, tip: 'La deuxième fois scelle l’habitude. Après ça, la piscine est à toi.' },
    ],
    reward: 'Écharpe des eaux vives + séances piscine débloquées',
  },
  course: {
    id: 'course',
    title: 'Reprise de la course',
    skill: 'endurance',
    intro: 'Ton cœur se souvient de la course, tes tendons ont oublié. On remonte doucement : jamais de trot deux jours de suite.',
    stages: [
      { activity: 'marche10', alt: ['marche15'], need: 6, label: 'Marcher : 6 sorties de marche' },
      { activity: 'alt12', need: 6, label: 'Alterner : 6 × (trot 1′ / marche 2′)' },
      { activity: 'alt21', need: 6, label: 'Alterner : 6 × (trot 2′ / marche 1′)' },
      { activity: 'trot10', need: 4, label: 'Trotter : 4 × 10 min de trot continu' },
    ],
    reward: 'Bottes de coureur + « Course 15 min » débloquée',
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
  { id: 'bottes',    name: 'Bottes de coureur',    quest: 'course' },
  { id: 'brassards', name: 'Brassards de cuir',    skill: 'force', level: 2 },
  { id: 'bouclier',  name: 'Bouclier rond',        skill: 'force', level: 4 },
  { id: 'bonnet',    name: 'Écharpe des eaux vives', quest: 'piscine' },
  { id: 'cape',      name: 'Cape des rivières',    skill: 'nage', level: 3 },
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
