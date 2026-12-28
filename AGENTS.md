# Miam à deux — consignes pour les agents

Fichier lu par Claude Code (via `CLAUDE.md`), ChatGPT/Codex et Antigravity (via `GEMINI.md`). Une seule source de vérité : modifie ce fichier, pas les copies.

## Projet

Appli mobile en français : swipe de plats en couple, planning hebdo, carnet de recettes, listes de courses, comptes et synchro à deux via Supabase. HTML, CSS et JavaScript simples, sans framework ni build : ouvrir `index.html` dans un navigateur suffit.

| Fichier | Contenu |
|---|---|
| `index.html` | Squelette de la page et liste des scripts, dans l'ordre de chargement |
| `css/styles.css` | Tous les styles |
| `js/etat.js` | Objet `s` (sauvegardé dans le navigateur), valeurs par défaut et migrations |
| `js/outils.js` | `esc`, `btn`, `go`, `pop`, `note`, `persist`… partagés partout |
| `js/icones.js` | Icônes Phosphor : `picto('nom')`, ou `picto('nom', 'libellé')` pour un bouton sans texte |
| `js/theme.js` | Clair/sombre, palettes |
| `js/decouvrir.js` | Swipe, filtres, votes, matchs |
| `js/courses.js` | Listes de courses, rayons, placard |
| `js/menus.js` | Planning de la semaine |
| `js/recettes.js` | Fiche recette, cuisine pas à pas, carnet, éditeur |
| `js/profil.js` | Paramètres, duo, allergènes, équipements |
| `js/sync.js` | Supabase : catalogue, envoi/réception des données, temps réel |
| `js/compte.js` | Connexion, inscription, duo en ligne |
| `js/app.js` | `render()`, écran de démarrage, clavier mobile, mise à jour auto, barre du bas |
| `js/demarrage.js` | Lance l'appli, chargé en dernier |
| `js/externe/` | Bibliothèque Supabase, copie officielle à ne pas modifier |

En ligne : https://bidoz-0.github.io/Miam-deux/ (GitHub Pages, publié par `.github/workflows/ci.yml` après chaque fusion dans `main`, seulement si les tests passent ; l'appli se recharge seule quand une nouvelle version sort).

## Vérifier un changement

```bash
npm install                        # une seule fois
npx playwright install chromium    # une seule fois
npm test
```

Ouvre la page dans Chromium, vérifie que chaque fichier CSS/JS se charge, clique chaque onglet, recharge, et échoue sur toute erreur JS. Lance-le avant de pousser. GitHub le relance sur chaque pull request (`.github/workflows/ci.yml`) : une PR en rouge ne se fusionne pas. Pour un changement visuel, joins une capture d'écran en 390×844.

## Pièges du code

- Une recette est un tableau positionnel, pas un objet : `[nom, emoji, null, minutes, 'ingr1,ingr2', idPhotoUnsplash, étapes, [ingrédients]]`. Les indices 6 et 7 n'existent que pour les recettes créées ou modifiées. Ne change pas cet ordre : il est enregistré chez les utilisateurs.
- L'état vit dans `localStorage.miamEssai` (objet `s`). Toute nouvelle clé de `s` doit avoir une valeur par défaut (`s.x ??= …`) car les anciennes sauvegardes ne l'ont pas. Le bloc `s.unified` au début du script est une migration : ne le supprime pas.
- Les vues sont construites par concaténation de chaînes HTML. Passe tout texte saisi par l'utilisateur dans `esc()`.
- Deux feuilles de style se superposent dans `css/styles.css` : le début (style d'origine) est écrasé par les règles suivantes. Modifie les règles du bas.
- Les scripts sont des scripts classiques, pas des modules : tout est global et partagé entre fichiers (les `onclick="…"` du HTML en dépendent). Ne mets pas `type=module` et n'utilise pas `import`/`export`.
- Ordre de chargement : celui des balises `<script>` de `index.html`. Une fonction peut appeler une fonction d'un autre fichier, mais le code qui s'exécute dès le chargement (hors fonction) ne peut utiliser que ce qui est défini dans les fichiers précédents. Ce qui lance l'appli va dans `js/demarrage.js`.
- Nouveau fichier : ajoute sa balise dans `index.html`, avant `demarrage.js`, avec `?v=dev`. Ne remplace jamais `?v=dev` : la mise en ligne y met le numéro de version, pour que les téléphones chargent les nouveaux fichiers.
- `supabase-js` est servi avec le site : `js/externe/supabase-2.120.1.js` est la copie exacte de `dist/umd/supabase.js` du paquet npm `@supabase/supabase-js@2.120.1`, chargée par `js/sync.js`. Ne la modifie pas. Pour changer de version, fais-le dans une PR à part (nouveau nom de fichier) et teste la connexion.
- Icônes : toujours `picto(…)` de `js/icones.js` (Phosphor, duotone par défaut, `-fill` pour l’état actif). Ne dessine pas de SVG à la main et n’utilise pas d’emoji comme icône d’interface. Les emojis restent réservés aux aliments, plats, allergènes et drapeaux.
- Le nom d’une recette est unique : votes, menus et synchro s’en servent comme clé. Une recette perso qui porte le nom d’un plat du catalogue le remplace.
- En mode local hors-ligne, le partenaire et le code ami sont simulés (la synchro à deux passe par un compte Supabase et `join_duo_by_code`). L’import/export reste simulé (boutons désactivés). Ne les présente pas comme fonctionnels hors compte / pour l’import-export.

## Règles

- Textes de l'interface en français, avec la typographie française (’ « » espaces insécables).
- Pas de framework, pas de build, pas de dépendance externe sans accord.
- Supabase gère les comptes et la synchro. Seule la clé publique (`sb_publishable_…`) peut aller dans le code. Jamais la clé secrète ni un `.env`. Les règles d'accès de la base (RLS) sont décrites dans `supabase/SECURITE.md` : ne les affaiblis jamais, et lis ce fichier avant de toucher à une table.

## Travail à plusieurs agents

Deux personnes codent (les deux propriétaires du dépôt), chacune avec des agents (Claude, ChatGPT, Antigravity). Le code est rangé par écran : reste dans les fichiers de ta tâche pour limiter les conflits.

- Ne pousse jamais directement sur `main`. Chaque push sur `main` met le site GitHub Pages en ligne : on n'y arrive que par pull request.
- Avant de commencer : `git checkout main && git pull`, puis une branche par tâche, préfixée par l'agent (`claude/…`, `chatgpt/…`, `antigravity/…`).
- Une tâche = une branche = une pull request. Ne reformate pas, ne renomme pas et ne réordonne pas du code hors de ta tâche : ça crée des conflits avec l'autre personne.
- Lance `npm test` avant de pousser ta branche, et indique le résultat dans la description de la pull request. Attends que la vérification GitHub soit verte.
- Si `main` a bougé et que la pull request est en conflit : fusionne `main` dans ta branche (`git merge origin/main`), résous sans écraser le travail de l'autre, relance le test. Jamais de `git push --force`.
- Ne fusionne pas la pull request toi-même : un des deux propriétaires la relit et la fusionne.
- Pour voir une branche avant fusion : `https://htmlpreview.github.io/?https://github.com/bidoz-0/Miam-deux/blob/<branche>/index.html`.
- Commits petits, message en français à l'impératif (« Ajouter le filtre végétarien »).
- Note les décisions produit importantes dans la section « État du projet » du `README.md`, pour que les autres agents les voient.

## Catalogue de recettes

Le catalogue commun (recettes, ingrédients, matériel) vit dans `catalogue/` : un fichier JSON par recette. À la fusion dans `main`, `.github/workflows/catalogue.yml` le recopie dans Supabase. Mode d'emploi et valeurs acceptées : `catalogue/LISEZMOI.md`. Vérifier : `node scripts/catalogue.mjs verifier`, puis `node scripts/catalogue.mjs plan`. Ne modifie jamais le catalogue directement dans Supabase.
