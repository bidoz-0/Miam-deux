# Miam à deux — consignes pour les agents

Fichier lu par Claude Code (via `CLAUDE.md`), ChatGPT/Codex et Antigravity (via `GEMINI.md`). Une seule source de vérité : modifie ce fichier, pas les copies.

## Projet

Prototype mobile en français : swipe de plats en couple, planning hebdo, carnet de recettes, liste de courses. Tout tient dans `index.html` (HTML + CSS + JS, sans build ni dépendance). Ouvrir le fichier dans un navigateur suffit.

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

- On travaille directement sur `main`, sans branche ni pull request. Chaque push sur `main` met le site GitHub Pages à jour.
- Juste avant de commencer, et encore juste avant de pousser : `git pull`, car l'autre personne ou un autre agent a pu pousser entre-temps. Si le push est refusé, refais `git pull`, résous les conflits éventuels sans écraser le travail de l'autre, relance le test, puis repousse. Jamais de `git push --force` sur `main`.
- Une tâche = un changement ciblé. Ne reformate pas, ne renomme pas et ne réordonne pas du code hors de ta tâche.
- Lance `node tests/smoke.mjs` avant de pousser : ce qui arrive sur `main` est en ligne.
- Commits petits, message en français à l'impératif (« Ajouter le filtre végétarien »).
- Note les décisions produit importantes dans la section « État du projet » du `README.md`, pour que les autres agents les voient.
