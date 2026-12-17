# Sentier de la Comté

Application web progressive (PWA) de suivi d'habitudes gamifié, pensée pour l'iPhone. Elle est écrite en HTML, CSS et JS vanilla : aucune dépendance, aucune étape de build. Elle fonctionne hors ligne et les données restent sur le téléphone (`localStorage`).

**En ligne :** https://g6k72rv26p-cpu.github.io/sentier-de-la-comte/

## Les écrans

| Onglet | Contenu |
|---|---|
| 🏡 **Jour** | Saisie rapide en 2 taps, pas du jour, bilan du soir (30 s), défis de la semaine, chronique du jour |
| 📓 **Cahier** | Grille du mois (une ligne par habitude, une colonne par jour) et tracker de sommeil sur les mêmes colonnes |
| 📕 **Livre** | Livre Rouge : une page par jour, historique, enregistrement automatique |
| 🗺️ **Quêtes** | Chapitre du mois, défis de la semaine, reprise de la course, euros économisés |
| ⚔️ **Héros** | Avatar, compétences, graphique de progression, équipement |
| ⚙️ (en haut) | Réglages, export/import, règles du jeu |
| 🌧️ (en haut) | **Mauvais jour** : version minimale qui garde la série |

## Les règles du jeu (toutes réglables dans `js/config.js`)

Tous les chiffres d'équilibrage sont dans **un seul fichier, `js/config.js`**. Modifie une valeur, recharge l'app : tout est recalculé depuis ton journal, sans perte.

| Règle | Valeur |
|---|---|
| XP max par compétence et par jour | 30 |
| XP max par jour | 80 |
| Jour validé | ≥ 10 XP, ou une action « petit pas » un mauvais jour |
| Montée de niveau | barre pleine **et** 5 jours validés sur les 7 derniers |
| Nuits à l'auberge | +1 tous les 7 jours de série (max 3) : elles protègent la série |
| **Pas** | 1 000 → 2 XP · 3 000 → 6 · 5 000 → 10 · 7 500 → 14 · 10 000 → 19. **Rien au-delà de 10 000**, et c'est compté dans le plafond Endurance |
| **Cahier** | +5 XP par case cochée, avec les mêmes plafonds. Cochable jusqu'à 7 jours en arrière |
| **Livre Rouge** | +10 XP de Sagesse pour la page du jour (≥ 20 caractères), une fois par jour |
| **Défis de la semaine** | 3 tirés chaque lundi parmi 30, de catégories différentes ; +10 XP par défi relevé |
| **Chapitres** | Un acte par mois (le 1er du mois) ; +15 XP par quête de chapitre |
| **Reprise douce** | Après 3 jours ratés, l'accueil ne propose qu'une seule case |

Compétences : Endurance, Force, Festin, Repos, Volonté, Sagesse.

## Ajouter du contenu

- **Chapitres et défis** : dans `js/chapters.js`. Copie un bloc et ajoute-le en fin de liste ; les types d'objectifs disponibles sont documentés en haut du fichier.
- **Activités, rangs, équipement, messages** : dans `js/data.js`.

## Raccourci iPhone pour les pas (prévu, pas encore branché)

`js/integrations.js` contient déjà la lecture d'une URL `…/?pas=8421&date=AAAA-MM-JJ` et la fonction d'enregistrement, la même que pour la saisie manuelle. Pour l'activer plus tard :

1. Dans l'app Raccourcis, crée un raccourci qui lit le nombre de pas du jour dans Santé, puis ouvre l'URL de l'app avec `?pas=…`.
2. Dans `js/app.js`, au démarrage, appelle `stepsFromUrl(location.href)` puis `applySteps`. Les instructions sont dans le fichier.

## Mise à jour depuis la v1

Au premier lancement de la v2, l'ancienne sauvegarde est convertie automatiquement :

- **Nage supprimée** : chaque XP réellement gagnée en Nage est versée en Endurance, à l'identique. Elle est recalculée par une copie figée du moteur v1 (`js/legacy/`).
- **Niveau global** : il ne baisse jamais. Si la fusion coûtait un niveau à cause de la courbe d'XP, un « Héritage de la Nage » le compense, visible dans l'onglet Héros.
- **Conservé** : XP totale, jours validés, série, euros économisés, équipement.
- **Retiré** : la récompense et la cagnotte d'achat.
- **Copie de sécurité** : l'ancienne sauvegarde reste dans `localStorage` sous la clé `sentier-comte-backup-v1`.

Un fichier d'export v1 peut aussi être importé : il est converti de la même façon.

## Lancer en local

```bash
cd sentier
python3 -m http.server 8000
# puis ouvrir http://localhost:8000
```

## Tests

```bash
npm test                                   # moteur : plafonds, migration v1, pas, cahier, livre, défis, chapitres…
node tests/e2e.mjs  http://localhost:8000/ # parcours complet sur iPhone émulé (Playwright), étapes 1 à 7
node tests/pwa.mjs  http://localhost:8000/ # hors ligne, manifest, export/import (journal compris)
```

## Publier une nouvelle version

1. Modifie les fichiers.
2. **Incrémente `VERSION` dans `sw.js`** (`sentier-v3`, etc.). Si tu ajoutes un fichier JS, ajoute-le aussi à la liste `ASSETS`.
3. `git push` sur `main` : GitHub Pages republie en une à deux minutes.

Sur l'iPhone, la nouvelle version s'installe en arrière-plan au lancement suivant, puis s'affiche au lancement d'après. Une bannière « Nouvelle version prête » permet aussi de recharger tout de suite.

## Installer sur l'iPhone

1. Ouvre l'URL dans **Safari**.
2. Touche **Partager**, puis **Sur l'écran d'accueil**, puis **Ajouter**.
3. Utilise toujours l'icône : ses données ne sont pas partagées avec Safari.
4. Fais régulièrement **⚙️ → Exporter ma progression** vers iCloud Drive.

## Structure

```
index.html              écran unique + balises iOS
css/style.css           thème parchemin, safe areas, grille du cahier, carnet
js/config.js            ★ tous les chiffres d'équilibrage
js/data.js              compétences, activités, rangs, équipement, messages
js/chapters.js          chapitres mensuels + 30 défis de la semaine
js/engine.js            moteur pur : tout est recalculé depuis les données brutes
js/migrate.js           conversion v1 → v2 (+ js/legacy/, moteur v1 figé)
js/store.js             localStorage, copie de sécurité, export/import
js/integrations.js      raccourci iPhone pour les pas (prêt, non branché)
js/core.js, js/ui.js    état partagé, utilitaires d'interface
js/views/*.js           un fichier par écran
js/avatar.js            avatar pixel art SVG original
sw.js                   cache hors ligne (VERSION à incrémenter)
```

Tous les textes, chapitres, ennemis, l'avatar et l'icône sont originaux : aucun nom, personnage, extrait ni visuel issu d'une œuvre existante.
