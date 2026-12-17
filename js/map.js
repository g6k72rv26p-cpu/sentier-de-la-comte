// ============================================================
//  CARTE DU VOYAGE (lieux et textes originaux)
//  Ton héros avance avec tes pas cumulés. Les seuils sont dans config.js (MAP.stepsAt).
//  Chaque étape appartient à une région = un chapitre mensuel (index dans CHAPTERS).
//  Ajouter une étape : ajouter un objet ici ET un seuil dans MAP.stepsAt.
//  x, y : position sur la carte (360 × 560) ; side : côté de l'étiquette.
// ============================================================
export const STOPS = [
  { id: 's0',  ch: 0, x: 180, y: 532, side: 'r', icon: '🏡', name: 'Le Seuil-des-Haies', desc: 'Ton village. Une porte bleue, un banc devant, et l’odeur du pain le matin. Tout voyage commence par fermer cette porte derrière soi.' },
  { id: 's1',  ch: 0, x: 92,  y: 494, side: 'r', icon: '🌾', name: 'Le Moulin des Prés', desc: 'Les ailes tournent lentement au-dessus des champs. La meunière te salue sans s’arrêter de travailler : ici, on avance à son rythme, mais on avance.' },
  { id: 's2',  ch: 0, x: 236, y: 470, side: 'r', icon: '🌉', name: 'Le Pont des Lavandières', desc: 'Un pont de pierre moussue où l’on vient laver le linge et les soucis. Tu y laisses tomber un caillou : quelque chose de lourd reste derrière toi.' },
  { id: 's3',  ch: 1, x: 298, y: 428, side: 'l', icon: '🌲', name: 'L’Orée-aux-Murmures', desc: 'La forêt commence d’un coup, comme un rideau. Les arbres chuchotent des noms de plats livrés à domicile. Tu fais semblant de ne pas entendre.' },
  { id: 's4',  ch: 1, x: 172, y: 404, side: 'r', icon: '✨', name: 'La Clairière des Lucioles', desc: 'Au crépuscule, des milliers de petites lumières se lèvent de l’herbe. Elles ne promettent rien : elles brillent, c’est tout. C’est assez.' },
  { id: 's5',  ch: 1, x: 66,  y: 370, side: 'r', icon: '🌳', name: 'Le Chêne-Creux', desc: 'Un chêne si vieux qu’on peut dormir dans son tronc. Quelqu’un y a gravé : « Repose-toi ici, puis repars. » Tu suis le conseil.' },
  { id: 's6',  ch: 2, x: 142, y: 330, side: 'r', icon: '🪨', name: 'Le Gué des Trois Pierres', desc: 'Trois pierres plates traversent la rivière. On ne saute pas : on pose un pied, on respire, puis le suivant. Le gué apprend la patience.' },
  { id: 's7',  ch: 2, x: 276, y: 302, side: 'l', icon: '⛰️', name: 'La Crête du Troll Assis', desc: 'Le troll de pierre est toujours là, couvert de mousse. Il bâille quand tu passes. Tu ne t’assois pas à côté de lui : tu continues à marcher.' },
  { id: 's8',  ch: 3, x: 300, y: 250, side: 'l', icon: '🪵', name: 'Les Pontons Brumeux', desc: 'Des planches posées sur l’eau dormante. Chaque pas fait un petit bruit mouillé. Les feux-follets dansent à gauche : tu regardes à droite, vers le chemin.' },
  { id: 's9',  ch: 3, x: 160, y: 226, side: 'r', icon: '🔥', name: 'L’Îlot des Feux-Follets', desc: 'Une île minuscule où brûle un vrai feu, chaud et honnête. Une marmite y mijote. Le meilleur repas du marais, c’est celui qu’on prépare soi-même.' },
  { id: 's10', ch: 4, x: 62,  y: 178, side: 'r', icon: '⚒️', name: 'La Forge Froide', desc: 'Une forge éteinte au pied de la montagne. Les outils sont rangés, les lits sont faits. On ne forge rien ici avant d’avoir bien dormi.' },
  { id: 's11', ch: 4, x: 170, y: 136, side: 'r', icon: '🏔️', name: 'Le Col des Forgerons', desc: 'Le vent siffle entre deux pics enneigés. Ton souffle fait de la fumée, tes jambes sont solides. Tu te souviens du Seuil-des-Haies : c’est loin, maintenant.' },
  { id: 's12', ch: 5, x: 278, y: 92,  side: 'l', icon: '🚪', name: 'La Porte Rouge', desc: 'Une porte immense, peinte du rouge du couchant. Elle n’est pas fermée à clé. Elle ne l’a jamais été.' },
  { id: 's13', ch: 5, x: 150, y: 46,  side: 'r', icon: '🏰', name: 'La Citadelle du Couchant', desc: 'Tu es arrivé. Du haut des remparts, on voit tout le chemin parcouru, pas après pas. Le Roi Glouton n’est plus qu’un vieux coussin vide.' },
];
