# Audit design et accessibilité — décembre 2026

Note : **14/20 (bon)**. 0 bloquant, 2 majeurs, 4 mineurs, 1 cosmétique. Rien n’est corrigé ici.

Méthode : Chromium sans écran, 390×844, clair et sombre, 5 onglets et éditeur de recette ; axe-core (WCAG 2.2 AA), navigation au clavier, contraste des 9 palettes sur « Nos menus », 320 px de large et texte à 200 %. Supabase n’était pas joignable : le swipe a été testé avec 8 recettes de `catalogue/`. L’écran de connexion n’a pas été testé.

| Domaine | Note | Constat principal |
|---|---|---|
| Accessibilité | 3/4 | Jours passés du planning illisibles |
| Performance | 3/4 | Photos Unsplash plus lourdes que nécessaire |
| Couleurs et thèmes | 2/4 | 209 couleurs en dur, ancienne feuille de style encore présente |
| Mobile | 3/4 | Rien ne déborde ; quelques boutons un peu petits |
| Cohérence | 3/4 | Style cohérent ; seule la dette CSS pèse |

## Majeurs (P1)

- [ ] **Jours passés illisibles dans le planning** — `css/styles.css:240` (`.past{filter:grayscale(1);opacity:.55}`). Contraste de 2,1 à 3,9:1 selon la palette (minimum WCAG 1.4.3 : 4,5:1). Les 9 palettes échouent. Correctif : enlever l’opacité et utiliser un gris qui atteint 4,5:1.
- [ ] **Nom du plat absent pour les lecteurs d’écran** — `js/app.js:24`. La carte a `aria-label="Voir la recette"`, qui remplace le nom du plat : chaque carte est lue pareil. Correctif : `aria-label="Voir la recette : <nom>"` (passé dans `esc()`).

## Mineurs (P2)

- [ ] **Ancienne feuille de style** — le début de `css/styles.css` (lignes 48 à 67, règles `.dark …` avec des gris en dur) est écrasé par les variables plus bas. 209 couleurs écrites en dur au total ; les palettes ne les atteignent pas.
- [ ] **« Réduire les animations » coupe tout** — `*{animation:none!important;transition:none!important}` enlève aussi les retours visuels utiles (carte qui part, changement d’onglet, match). Garder des fondus courts, n’enlever que les déplacements.
- [ ] **Boutons de moins de 44 px** — Corbeille 34×34, onglets Favoris/Catalogue 34 px de haut, cœur des matchs 42 px, filtres et « Gérer » 40 px. Conformes au minimum WCAG (24 px) mais serrés au pouce.
- [ ] **Images** — `photoUrl` (`js/decouvrir.js:13`) ne demande pas de format optimisé à Unsplash (`&auto=format&q=70`), et les photos n’ont pas `loading=lazy`.

## Cosmétique (P3)

- [ ] Léger rebond du logo au démarrage (`css/styles.css:449`, `cubic-bezier(.2,.9,.3,1.3)`). Défendable.

## Ce qui marche bien

- Contour de focus visible partout au clavier.
- Carte de swipe utilisable au clavier (Entrée/Espace), boutons équivalents aux gestes.
- Swipe solide au toucher (`pointercancel`, `lostpointercapture`, `touch-action`).
- Barre du bas avec `aria-label` et `aria-current`, `aria-pressed` sur les bascules, fenêtres `<dialog>` qui se ferment avec Échap.
- Aucune erreur axe sur Courses, Découvrir, Carnet, Paramètres et l’éditeur, en clair comme en sombre.
- Rien ne déborde à 320 px ni avec le texte à 200 %.
