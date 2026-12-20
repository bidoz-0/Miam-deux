# Miam à deux — consignes pour les agents

Fichier lu par Claude Code (via `CLAUDE.md`), ChatGPT/Codex et Antigravity (via `GEMINI.md`). Une seule source de vérité : modifie ce fichier, pas les copies.

## Projet

Prototype mobile en français : swipe de plats en couple, planning hebdo, carnet de recettes, liste de courses. Tout tient dans `index.html` (HTML + CSS + JS, sans build ni dépendance). Ouvrir le fichier dans un navigateur suffit.

En ligne : https://bidoz-0.github.io/Miam-deux/ (GitHub Pages, publié depuis `main` environ une minute après chaque fusion ; l'appli se recharge seule quand une nouvelle version sort).

## Vérifier un changement

```bash
node tests/smoke.mjs
```

Ouvre la page dans Chromium, clique chaque onglet, recharge, et échoue sur toute erreur JS. Nécessite Playwright (`npm i -g playwright && npx playwright install chromium`, puis `NODE_PATH=$(npm root -g)` si le module n'est pas trouvé). Lance-le avant chaque commit. Pour un changement visuel, joins une capture d'écran en 390×844.

## Pièges du code

- Une recette est un tableau positionnel, pas un objet : `[nom, emoji, null, minutes, 'ingr1,ingr2', idPhotoUnsplash, étapes, [ingrédients]]`. Les indices 6 et 7 n'existent que pour les recettes créées ou modifiées. Ne change pas cet ordre : il est enregistré chez les utilisateurs.
- L'état vit dans `localStorage.miamEssai` (objet `s`). Toute nouvelle clé de `s` doit avoir une valeur par défaut (`s.x ??= …`) car les anciennes sauvegardes ne l'ont pas. Le bloc `s.unified` au début du script est une migration : ne le supprime pas.
- Les vues sont construites par concaténation de chaînes HTML. Passe tout texte saisi par l'utilisateur dans `esc()`.
- Deux feuilles de style se superposent : le premier bloc CSS (style d'origine) est écrasé par les règles suivantes. Modifie les règles du bas.
- Le partenaire, le code ami et l'import/export sont simulés. Ne les présente pas comme fonctionnels.

## Règles

- Textes de l'interface en français, avec la typographie française (’ « » espaces insécables).
- Pas de framework, pas de build, pas de dépendance externe sans accord.
- Supabase est prévu pour les comptes et la synchro. Seule la clé `anon` publique peut aller dans le code. Jamais la clé `service_role` ni un `.env`.

## Travail à plusieurs agents

Deux personnes codent (les deux propriétaires du dépôt), chacune avec des agents (Claude, ChatGPT, Antigravity), et presque tout est dans un seul fichier : les conflits arrivent vite.

- Ne pousse jamais directement sur `main`. Chaque push sur `main` met le site GitHub Pages en ligne : on n'y arrive que par pull request.
- Avant de commencer : `git checkout main && git pull`, puis une branche par tâche, préfixée par l'agent (`claude/…`, `chatgpt/…`, `antigravity/…`).
- Une tâche = une branche = une pull request. Ne reformate pas, ne renomme pas et ne réordonne pas du code hors de ta tâche : ça crée des conflits avec l'autre personne.
- Lance `node tests/smoke.mjs` avant de pousser ta branche, et indique le résultat dans la description de la pull request.
- Si `main` a bougé et que la pull request est en conflit : fusionne `main` dans ta branche (`git merge origin/main`), résous sans écraser le travail de l'autre, relance le test. Jamais de `git push --force`.
- Ne fusionne pas la pull request toi-même : un des deux propriétaires la relit et la fusionne.
- Pour voir une branche avant fusion : `https://htmlpreview.github.io/?https://github.com/bidoz-0/Miam-deux/blob/<branche>/index.html`.
- Commits petits, message en français à l'impératif (« Ajouter le filtre végétarien »).
- Note les décisions produit importantes dans la section « État du projet » du `README.md`, pour que les autres agents les voient.

## Catalogue de recettes

Le catalogue commun (recettes, ingrédients, matériel) vit dans `catalogue/` : un fichier JSON par recette. À la fusion dans `main`, `.github/workflows/catalogue.yml` le recopie dans Supabase. Mode d'emploi et valeurs acceptées : `catalogue/LISEZMOI.md`. Vérifier : `node scripts/catalogue.mjs verifier`, puis `node scripts/catalogue.mjs plan`. Ne modifie jamais le catalogue directement dans Supabase.
