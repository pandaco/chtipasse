# Chtipasse pour les lunettes Even Realities G2

L'appli Even Hub de Chtipasse : prochains passages Ilévia et V'Lille sur les lunettes G2, avec une
page de réglages sur le téléphone. Elle embarque le cœur Kotlin compilé pour le navigateur
(`libs/web`, voir l'[ADR 0003](../../docs/adr/0003-coeur-kotlin-dans-le-navigateur-des-lunettes.md)) :
tout se calcule dans l'appli Even du téléphone, sans serveur.

| Dossier | Contenu |
|---|---|
| `src/glasses/` | Les pages des lunettes : accueil, réponses, À proximité et son Radar, recherche |
| `src/phone/` | La page du téléphone : favoris, langue, thème, aide |
| `src/core/` | Le Web Worker qui fait tourner le cœur Kotlin, et son protocole |
| `src/format.ts`, `src/columns.ts` | Les réponses du cœur mises en texte pour les lunettes, en colonnes |
| `scripts/glyph-widths.mjs` | Génère `src/glyph-widths.ts`, les largeurs de la police des lunettes |
| `catalogue/` | La fiche Even Hub : description, accroche, icône, captures |
| `app.json` | Le manifeste Even Hub : identifiant, version, permissions, langues |

## Prérequis

| Outil | Version | Pour |
|---|---|---|
| Node | 24 ou plus | Vite, Vitest, la CLI et le simulateur Even Hub |
| JDK | 17 ou plus (`JAVA_HOME`) | Compiler le cœur Kotlin pour le navigateur |
| Appli Even Realities | à jour, avec des G2 appairées | Essayer sur les vraies lunettes |

À la racine du dépôt, une fois :

```sh
npm install
```

La CLI (`evenhub`) et le simulateur (`evenhub-simulator`) sont des dépendances de l'appli : pas
d'installation globale, `npx` les trouve.

## Développer en local

Toutes les commandes passent par Nx, depuis la racine du dépôt. Nx compile d'abord le cœur Kotlin
(`:web:compileProductionLibraryKotlinJs`) quand il a changé.

```sh
npx nx run even:serve       # serveur Vite sur http://localhost:5173, joignable sur le réseau local
npx nx run even:simulate    # le serveur, puis le simulateur des lunettes qui l'ouvre
```

Le port 5173 est fixe (`strictPort`) : s'il est pris, Vite s'arrête au lieu d'en choisir un autre.
Pour un autre port, lance Vite toi-même depuis `apps/even` (`npx vite --port 5174`) puis le
simulateur sur cette adresse.

### Paramètres de développement

En développement seulement, l'adresse accepte trois paramètres, utiles avec le simulateur, qui n'a
ni GPS ni réglage de langue, et pour les captures de la fiche :

| Paramètre | Effet | Exemple |
|---|---|---|
| `lang` | Force la langue (`fr` ou `en`) | `?lang=en` |
| `at` | Force la position, en latitude,longitude | `?at=50.6366,3.0699` (Gare Lille Flandres) |
| `now` | Fige l'heure des réponses, en heure locale (le réseau dort la nuit) | `?now=2026-12-11T08:30` |

```sh
npx evenhub-simulator "http://localhost:5173/?lang=fr&at=50.6366,3.0699"
```

Avec `now`, le temps réel du réseau ne correspond plus à l'heure figée : tous les passages sont
alors théoriques (○). Les disponibilités V'Lille, elles, restent celles du moment.

Ils sont ignorés dans le paquet publié.

### Sur les vraies lunettes, sans publier

Le serveur Vite étant joignable sur le réseau local, l'appli Even du téléphone peut le charger :

```sh
npx nx run even:serve       # dans un terminal
npx nx run even:qr          # dans un autre : un QR code vers http://<ip du Mac>:5173, ouvert à l'écran
```

Scanne le QR code depuis l'appli Even Realities (le téléphone et le Mac sur le même Wi-Fi). Chaque
modification du code recharge l'appli sur le téléphone.

## Tester en local

```sh
npx nx run even:typecheck   # TypeScript
npx nx run even:lint        # oxlint, avertissements compris
npx nx run even:test        # Vitest
npx nx run even:build       # le bundle de production dans apps/even/dist
```

Ou tout d'un coup : `npx nx run-many -t typecheck lint test build -p even`.

Les tests couvrent ce qui ne dépend pas de l'affichage : mise en texte des réponses (`format`),
colonnes et largeurs de police (`columns`), Radar (`radar`), recherche, favoris, langues, thème.
Le rendu sur les lunettes se vérifie dans le simulateur, puis sur les vraies lunettes : le
simulateur affiche tous les gris à pleine intensité et n'a pas le délai du Bluetooth, donc ni la
luminosité ni la vitesse d'affichage des images ne s'y jugent.

### Piloter le simulateur

Avec `--automation-port`, le simulateur s'automatise en HTTP : gestes et captures d'écran.

```sh
npx evenhub-simulator --automation-port 9898 "http://localhost:5173/?lang=fr&at=50.6366,3.0699"

# un geste : up, down, click, double_click
curl -s -X POST -H 'Content-Type: application/json' -d '{"action":"down"}' http://localhost:9898/api/input
# l'écran des lunettes en PNG
curl -s -o lunettes.png http://localhost:9898/api/screenshot/glasses
```

Depuis l'accueil, avec les favoris de démonstration, « À proximité » est le cinquième élément :
quatre `down` puis `click`.

### Largeurs de la police

`src/glyph-widths.ts` est généré : il donne la largeur de chaque caractère dans la police des
lunettes, crénage compris, pour aligner les colonnes au pixel près. Pour le régénérer, après un
changement de police dans le firmware ou pour ajouter des caractères (liste `GLYPHS` du script) :

```sh
node apps/even/scripts/glyph-widths.mjs <chemin vers font_measure.js de @evenrealities/pretext>
```

Le paquet `@evenrealities/pretext` n'est pas une dépendance du projet : installe-le à part, dans un
dossier temporaire.

## Publier sur Even Hub

### 1. Monter la version

La version est dans `app.json` **et** `package.json` (puis `npm install` pour le `package-lock.json`).
Even Hub refuse un numéro déjà envoyé : chaque envoi demande une nouvelle version. Elle s'affiche sur
les lunettes et la page du téléphone (`src/version.ts` la lit dans `app.json`).

### 2. Construire et empaqueter

```sh
npx nx run even:pack        # typecheck, build, puis apps/even/chtipasse.ehpk
```

`pack` valide `app.json` (identifiant, version, permissions, langues) et fixe la version minimale
de l'appli Even d'après le SDK (`--sdk-ver 0.0.16`) : à mettre à jour avec la dépendance
`@evenrealities/even_hub_sdk`.

### 3. Envoyer

Une fois par poste, connecte-toi dans un terminal (le mot de passe se tape à la main) :

```sh
npx evenhub login
npx evenhub self-check      # le compte connecté
```

Puis, depuis `apps/even` :

```sh
npx evenhub upload chtipasse.ehpk -m "Ce qui change dans cette version"
npx evenhub ls net.pandaco.chtipasse     # les versions envoyées
```

La version envoyée est **privée** : seul le compte développeur la voit.

### 4. Bêta (facultatif)

```sh
npx evenhub testers add prenom@exemple.fr          # invite un testeur
npx evenhub promote 0.3.1 --to beta                # la version sur le canal bêta
npx evenhub testers --package-id net.pandaco.chtipasse
```

Le testeur accepte l'invitation reçue par e-mail, puis installe depuis l'appli Even Realities,
**Me → Beta tester**.

### 5. Publier

La publication passe par une revue, **uniquement dans le portail Even Hub** : onglet Builds, la
version marquée `Private`, puis *Submit for review*. La fiche (description, accroche, icône,
captures) se met à jour au même endroit ; les textes et images de référence sont dans `catalogue/` :

| Fichier | Contenu |
|---|---|
| `catalogue/screenshots/` | Les captures de la fiche : l'écran des lunettes tel que le simulateur le renvoie (`/api/screenshot/glasses`), 576×288, sans retouche. La revue refuse les captures recadrées ou retouchées |
| `catalogue/cover.png` | Une cover 576×288 rendue depuis `catalogue/cover.html` avec Chrome sans interface (`--window-size=576,288 --force-device-scale-factor=1 --default-background-color=00000000`), pour les annonces seulement : **elle ne va pas sur la fiche**. La revue n'y accepte que des captures brutes du simulateur, vertes sur fond transparent ; une image avec du texte blanc ou gris est refusée (« non-green pixels »). La première capture de la fiche fait office de cover : on y met le Radar |
| `catalogue/slides/` | Les mêmes écrans mis en scène en 1920×1080, pour les annonces |
| `catalogue/description.txt`, `catalogue/tagline.txt`, `catalogue/icon.png` | Le texte, l'accroche et l'icône 24×24 |

Pour refaire les captures de jour à toute heure, lance le simulateur avec `?lang=en&at=50.6366,3.0699&now=…`
(voir plus haut).

### 6. Taguer

Une fois la version envoyée, tague le commit et pousse le tag :

```sh
git tag -a even@0.3.1 -m "Chtipasse for Even G2 0.3.1"
git push origin even@0.3.1
```

## Pour aller plus loin

- [Politique de confidentialité](CONFIDENTIALITE.md) ([English](PRIVACY.md)), liée depuis la fiche
- [Documentation développeur du projet](../../docs/dev/01-premiers-pas.md), pour le cœur et le
  contrat de tests
- `npx evenhub --help`, pour toutes les commandes de la CLI
