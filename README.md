# Sentier de la Comté

Application web progressive (PWA) de suivi d'habitudes gamifié, pensée pour l'iPhone. Elle est écrite en HTML, CSS et JS vanilla : aucune dépendance, aucune étape de build. Elle fonctionne hors ligne et les données restent sur le téléphone (`localStorage`).

## Lancer en local

Il faut servir les fichiers en HTTP : le service worker ne fonctionne pas en `file://`.

```bash
cd sentier
python3 -m http.server 8000
# puis ouvrir http://localhost:8000
```

Pour l'essayer sur l'iPhone sur le même Wi-Fi, ouvre `http://<IP-de-ton-ordi>:8000`. Hors de `localhost`, le mode hors ligne exige du HTTPS : pour l'installer pour de vrai, publie l'app (voir plus bas).

## Tests

```bash
npm test                                  # moteur : plafonds, 5 jours sur 7, série, quêtes, trésor
node tests/e2e.mjs http://localhost:8000/ # parcours complet sur iPhone émulé (Playwright)
node tests/pwa.mjs http://localhost:8000/ # hors ligne, manifest, export/import
```

`tests/galerie.html` affiche tous les rangs et équipements de l'avatar.

## Publier gratuitement

### GitHub Pages
1. Crée un dépôt sur GitHub (public, ou privé avec un compte payant).
2. Envoie le contenu du dossier `sentier/` à la racine du dépôt :
   ```bash
   cd sentier
   git init && git add . && git commit -m "Sentier de la Comté"
   git branch -M main
   git remote add origin https://github.com/<toi>/<depot>.git
   git push -u origin main
   ```
3. Dans le dépôt, va dans **Settings → Pages → Source : Deploy from a branch**, puis choisis `main` et `/ (root)`.
4. Au bout d'une minute environ, l'app est en ligne sur `https://<toi>.github.io/<depot>/`. Tous les chemins sont relatifs, donc le sous-dossier ne pose aucun problème.

### Netlify
Va sur app.netlify.com, ouvre **Add new site → Deploy manually** et glisse-dépose le dossier `sentier/`. Tu obtiens une URL HTTPS en `*.netlify.app`.

## Installer sur l'iPhone
1. Ouvre l'URL dans **Safari** (pas Chrome).
2. Touche **Partager** (le carré avec une flèche), puis **Sur l'écran d'accueil**, puis **Ajouter**.
3. Lance l'app depuis l'icône : elle s'ouvre en plein écran et fonctionne hors ligne.

**Important pour tes données** : Safari peut effacer les données des *sites* non visités depuis un moment. Une app ajoutée à l'écran d'accueil est protégée, mais l'app de l'écran d'accueil et Safari ne partagent pas leurs données. Utilise toujours l'icône, et fais régulièrement **Sacoche → Exporter ma progression** pour envoyer le fichier dans iCloud Drive via « Enregistrer dans Fichiers ».

## Mettre à jour l'app publiée
Modifie les fichiers, puis **incrémente `VERSION` dans `sw.js`** (`sentier-v2`, etc.) avant de publier. La nouvelle version s'applique au lancement suivant.

## Règles du jeu (réglables dans `js/data.js`)

| Règle | Valeur |
|---|---|
| XP max par compétence et par jour | 30 |
| XP max par jour | 80 |
| Jour validé | ≥ 10 XP |
| Montée de niveau | barre pleine **et** 5 jours validés sur les 7 derniers. Sinon la barre attend, pleine, sans surplus |
| Nuits à l'auberge | 1 offerte au départ, +1 tous les 7 jours de série, 3 max. Elles protègent la série si un jour est raté |
| Trot / course | jamais deux jours de suite |
| Quêtes | une étape de piscine par jour ; les paliers de course se comptent en jours distincts |
| Nouveau jour | à 4 h du matin |

Rangs selon le niveau global (1 + niveaux gagnés) : Villageois 1, Voyageur 3, Éclaireur 8, Rôdeur 15, Chevalier 23, Héros 32.

## Structure

```
index.html            écran unique + balises iOS
css/style.css         thème parchemin, safe areas
js/data.js            catalogue : compétences, activités, quêtes, rangs, messages
js/engine.js          moteur pur : tout est recalculé depuis le journal
js/store.js           localStorage, export/import JSON
js/avatar.js          avatar pixel art SVG original
js/sfx.js             sons WebAudio (désactivés par défaut)
js/app.js             écrans et interactions
sw.js                 cache hors ligne
manifest.webmanifest  installation
fonts/                Cinzel et Alegreya (licence SIL OFL, fichiers inclus)
```

Tous les textes, l'avatar et l'icône sont originaux : aucun nom, personnage ni visuel issu d'une œuvre existante.
