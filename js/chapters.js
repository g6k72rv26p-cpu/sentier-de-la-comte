// ============================================================
//  CHAPITRES MENSUELS & DÉFIS DE LA SEMAINE (textes originaux)
//
//  Ajouter un chapitre : copier un bloc de CHAPTERS et l'ajouter
//  en fin de liste. Le chapitre n se débloque le 1er du n-ième mois
//  après ton départ. Ajouter un défi : un objet dans CHALLENGES.
//
//  Types d'objectifs (goal) disponibles :
//   { type: 'acts', acts: [...ids], n }   n actions parmi ces activités
//   { type: 'stepsDays', min, n }         n jours avec au moins `min` pas
//   { type: 'habitChecks', n }            n cases cochées dans le Cahier
//   { type: 'journal', n }                n pages du Livre Rouge
//   { type: 'sleepBefore', n }            n couchers avant l'heure visée (réglages)
//   { type: 'sleepQuality', min, n }      n nuits de qualité ≥ min
//   { type: 'sleepLogged', n }            n nuits notées dans le Cahier
//   { type: 'activeDays', n }             n jours avec au moins une action
//   { type: 'weeksFull', n }              n semaines aux 3 défis relevés
//   { type: 'manual' }                    tu valides toi-même d'un tap
// ============================================================

export const CHAPTERS = [
  {
    id: 'ch1',
    act: 'Acte I',
    region: 'Les Prés de l’Aube',
    color: '#7a9a4a',
    intro: 'Le village dort encore quand tu refermes la porte derrière toi. Le sac est léger, les bottes un peu raides. Personne ne te demande d’aller loin aujourd’hui : seulement de sortir, et de revenir un peu plus fort que tu n’es parti. Au bord des prés, quelque chose remue dans les haies.',
    quests: [
      { id: 'c1q1', enemy: 'Le Grignoteur des Haies', title: 'Chasser le Grignoteur', desc: 'Il vit de tes petites envies de sucre. Prive-le de festin.', skill: 'festin', goal: { type: 'acts', acts: ['zerosucre', 'fruit', 'envie'], n: 8 } },
      { id: 'c1q2', enemy: 'La Brume-Paresse', title: 'Percer la brume', desc: 'Elle s’épaissit quand on reste assis. Marche, même un peu.', skill: 'endurance', goal: { type: 'acts', acts: ['marche10', 'marche15', 'mini_marche'], n: 8 } },
      { id: 'c1q3', title: 'Ouvrir le Livre Rouge', desc: 'Écris tes premières pages : le voyage commence par un récit.', skill: 'sagesse', goal: { type: 'journal', n: 5 } },
    ],
  },
  {
    id: 'ch2',
    act: 'Acte II',
    region: 'La Forêt des Murmures',
    color: '#3f5a36',
    intro: 'Sous les grands arbres, la lumière tombe en flaques. Le soir, des silhouettes à vélo filent entre les troncs avec des sacs fumants qui sentent trop bon. Et quand la nuit avance, une voix douce te souffle de rester éveillé « encore un peu ». Ici, l’ennemi ne frappe pas : il tente.',
    quests: [
      { id: 'c2q1', enemy: 'Les Coursiers de l’Ombre', title: 'Fermer la porte aux Coursiers', desc: 'Chaque commande évitée les fait reculer d’un pas.', skill: 'volonte', goal: { type: 'acts', acts: ['uber'], n: 6 } },
      { id: 'c2q2', enemy: 'Le Spectre de Minuit', title: 'Dissiper le Spectre', desc: 'Il se nourrit de tes heures de sommeil. Couche-toi à l’heure.', skill: 'repos', goal: { type: 'sleepBefore', n: 8 } },
      { id: 'c2q3', title: 'Tenir le cahier de route', desc: 'Coche des cases dans ton Cahier : un rôdeur note tout.', skill: 'volonte', goal: { type: 'habitChecks', n: 25 } },
    ],
  },
  {
    id: 'ch3',
    act: 'Acte III',
    region: 'Les Collines Ventées',
    color: '#8a7a4a',
    intro: 'Le sentier monte. Le vent pousse dans le dos, puis en plein visage. Sur la crête, un troll de pierre bâille, assis en travers du chemin depuis si longtemps que la mousse lui pousse sur les épaules. Il ne se bat pas. Il attend que tu t’assoies à côté de lui.',
    quests: [
      { id: 'c3q1', enemy: 'Le Troll des Escaliers', title: 'Faire lever le Troll', desc: 'Il ne supporte pas les marcheurs. Accumule les pas.', skill: 'endurance', goal: { type: 'stepsDays', min: 5000, n: 10 } },
      { id: 'c3q2', title: 'Forger le dos et le ventre', desc: 'Gainage, renfo, étirements : un corps solide pour les côtes.', skill: 'force', goal: { type: 'acts', acts: ['gainage', 'renfo', 'etirements', 'mobilite'], n: 10 } },
      { id: 'c3q3', title: 'Le feu du soir', desc: 'Fais ton bilan du soir, honnêtement, comme on raconte sa journée au coin du feu.', skill: 'volonte', goal: { type: 'acts', acts: ['b_honnete'], n: 12 } },
    ],
  },
  {
    id: 'ch4',
    act: 'Acte IV',
    region: 'Le Marais des Tentations',
    color: '#4a6a5a',
    intro: 'L’eau stagnante reflète des lumières sucrées qui dansent juste hors de portée. Chaque feu-follet promet « juste un, ce soir ». Les anciens du marais disent qu’on ne les éteint pas en luttant, mais en regardant ailleurs, vers un repas chaud préparé de ses mains.',
    quests: [
      { id: 'c4q1', enemy: 'Les Feux-Follets Sucrés', title: 'Éteindre les feux-follets', desc: 'Des jours entiers sans grignotage sucré.', skill: 'festin', goal: { type: 'acts', acts: ['zerosucre'], n: 10 } },
      { id: 'c4q2', title: 'La marmite du marais', desc: 'Des repas faits maison : la meilleure lanterne contre les tentations.', skill: 'festin', goal: { type: 'acts', acts: ['maison', 'b_maison'], n: 15 } },
      { id: 'c4q3', enemy: 'L’Écho des Livreurs', title: 'Faire taire l’Écho', desc: 'Encore des commandes évitées : l’écho faiblit à chaque refus.', skill: 'volonte', goal: { type: 'acts', acts: ['uber', 'envie'], n: 10 } },
    ],
  },
  {
    id: 'ch5',
    act: 'Acte V',
    region: 'Les Monts de Fer',
    color: '#6a6a72',
    intro: 'Ici, le froid mord et les nuits sont longues. Les forgerons de la montagne te reçoivent sans un mot, te tendent une couverture et désignent un lit. « D’abord, dors », dit enfin la plus vieille. « Le fer se travaille le jour, mais il se trempe la nuit. »',
    quests: [
      { id: 'c5q1', enemy: 'Le Géant de Lassitude', title: 'Terrasser le Géant', desc: 'Il pèse sur les paupières. Des nuits de qualité le font fondre.', skill: 'repos', goal: { type: 'sleepQuality', min: 4, n: 10 } },
      { id: 'c5q2', title: 'Le registre des nuits', desc: 'Note ton sommeil dans le Cahier, nuit après nuit.', skill: 'repos', goal: { type: 'sleepLogged', n: 20 } },
      { id: 'c5q3', title: 'La longue marche', desc: 'Des journées bien remplies en pas, sans jamais forcer.', skill: 'endurance', goal: { type: 'stepsDays', min: 7000, n: 8 } },
    ],
  },
  {
    id: 'ch6',
    act: 'Acte VI',
    region: 'La Citadelle du Couchant',
    color: '#9a5a3a',
    intro: 'Au bout de six lunes de route, la citadelle se dresse, rouge dans le soir. Dans la grande salle, sur un trône de coussins et de boîtes vides, règne le Roi Glouton, qui n’a jamais quitté son siège. Tu n’as pas besoin d’épée : il suffit de lui montrer, jour après jour, que tu n’as plus besoin de lui.',
    quests: [
      { id: 'c6q1', enemy: 'Le Roi Glouton', title: 'Détrôner le Roi Glouton', desc: 'Des journées actives, encore et encore : la régularité est ton armée.', skill: 'volonte', goal: { type: 'activeDays', n: 22 } },
      { id: 'c6q2', title: 'La chronique du voyage', desc: 'Remplis le Livre Rouge : un héros connaît son histoire.', skill: 'sagesse', goal: { type: 'journal', n: 15 } },
      { id: 'c6q3', title: 'Trois semaines parfaites', desc: 'Relève les 3 défis de la semaine, trois semaines.', skill: 'volonte', goal: { type: 'weeksFull', n: 3 } },
    ],
  },
];

// Défis de la semaine : 3 tirés chaque lundi, de catégories différentes.
// `{bedtime}` est remplacé par ton heure de coucher visée.
export const CHALLENGES = [
  // — Manger mieux
  { id: 'd01', cat: 'manger', skill: 'festin', title: '3 repas faits maison', goal: { type: 'acts', acts: ['maison', 'b_maison'], n: 3 } },
  { id: 'd02', cat: 'manger', skill: 'festin', title: '4 jours sans grignotage sucré', goal: { type: 'acts', acts: ['zerosucre'], n: 4 } },
  { id: 'd03', cat: 'manger', skill: 'festin', title: 'Remplacer 3 fois le sucré par un fruit', goal: { type: 'acts', acts: ['fruit'], n: 3 } },
  { id: 'd04', cat: 'manger', skill: 'festin', title: '5 jours « eau plutôt que soda »', goal: { type: 'acts', acts: ['eau'], n: 5 } },
  { id: 'd05', cat: 'manger', skill: 'festin', title: 'Un repas maison sans dessert sucré', goal: { type: 'manual' } },
  { id: 'd06', cat: 'manger', skill: 'festin', title: 'Cuisiner un plat en double pour le lendemain', goal: { type: 'manual' } },
  { id: 'd07', cat: 'manger', skill: 'festin', title: 'Essayer une nouvelle recette simple', goal: { type: 'manual' } },
  // — Marcher
  { id: 'd08', cat: 'marcher', skill: 'endurance', title: '10 minutes de marche en plus, 3 fois', goal: { type: 'acts', acts: ['marche10', 'marche15'], n: 3 } },
  { id: 'd09', cat: 'marcher', skill: 'endurance', title: '3 jours à 5 000 pas', goal: { type: 'stepsDays', min: 5000, n: 3 } },
  { id: 'd10', cat: 'marcher', skill: 'endurance', title: '2 jours à 7 500 pas', goal: { type: 'stepsDays', min: 7500, n: 2 } },
  { id: 'd11', cat: 'marcher', skill: 'endurance', title: 'Noter ses pas 5 jours', goal: { type: 'stepsDays', min: 1, n: 5 } },
  { id: 'd12', cat: 'marcher', skill: 'endurance', title: '2 marches actives de 15 min', goal: { type: 'acts', acts: ['marche15'], n: 2 } },
  { id: 'd13', cat: 'marcher', skill: 'endurance', title: 'Prendre les escaliers toute une journée', goal: { type: 'manual' } },
  { id: 'd14', cat: 'marcher', skill: 'force', title: '2 séances d’étirements', goal: { type: 'acts', acts: ['etirements'], n: 2 } },
  { id: 'd15', cat: 'marcher', skill: 'force', title: '3 séances de gainage ou renfo', goal: { type: 'acts', acts: ['gainage', 'renfo'], n: 3 } },
  // — Mieux dormir
  { id: 'd16', cat: 'dormir', skill: 'repos', title: 'Couché avant {bedtime}, 3 soirs', goal: { type: 'sleepBefore', n: 3 } },
  { id: 'd17', cat: 'dormir', skill: 'repos', title: 'Couché avant {bedtime}, 5 soirs', goal: { type: 'sleepBefore', n: 5 } },
  { id: 'd18', cat: 'dormir', skill: 'repos', title: 'Écrans coupés 30 min avant, 3 soirs', goal: { type: 'acts', acts: ['ecrans'], n: 3 } },
  { id: 'd19', cat: 'dormir', skill: 'repos', title: '3 nuits de qualité 4/5 ou plus', goal: { type: 'sleepQuality', min: 4, n: 3 } },
  { id: 'd20', cat: 'dormir', skill: 'repos', title: 'Noter son sommeil 5 nuits', goal: { type: 'sleepLogged', n: 5 } },
  { id: 'd21', cat: 'dormir', skill: 'repos', title: '7 h de sommeil, 3 nuits', goal: { type: 'acts', acts: ['sommeil7'], n: 3 } },
  // — Résister à Uber Eats
  { id: 'd22', cat: 'uber', skill: 'volonte', title: 'Résister 2 fois à Uber Eats', goal: { type: 'acts', acts: ['uber'], n: 2 } },
  { id: 'd23', cat: 'uber', skill: 'volonte', title: 'Résister 4 fois à Uber Eats', goal: { type: 'acts', acts: ['uber'], n: 4 } },
  { id: 'd24', cat: 'uber', skill: 'volonte', title: 'Désinstaller l’appli de livraison cette semaine', goal: { type: 'manual' } },
  { id: 'd25', cat: 'uber', skill: 'volonte', title: 'Préparer un repas de secours au congélateur', goal: { type: 'manual' } },
  { id: 'd26', cat: 'uber', skill: 'volonte', title: 'Surmonter 3 envies', goal: { type: 'acts', acts: ['envie'], n: 3 } },
  { id: 'd27', cat: 'uber', skill: 'volonte', title: 'Une semaine entière sans commande', goal: { type: 'manual' } },
  // — Sagesse & régularité
  { id: 'd28', cat: 'sagesse', skill: 'sagesse', title: 'Écrire 3 pages du Livre Rouge', goal: { type: 'journal', n: 3 } },
  { id: 'd29', cat: 'sagesse', skill: 'volonte', title: 'Cocher 15 cases du Cahier', goal: { type: 'habitChecks', n: 15 } },
  { id: 'd30', cat: 'sagesse', skill: 'volonte', title: 'Faire le bilan du soir 5 fois', goal: { type: 'acts', acts: ['b_honnete'], n: 5 } },
];
