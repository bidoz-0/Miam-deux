# Catalogue de recettes

Ce dossier **est** le catalogue de l’appli : une recette = un fichier dans `recettes/`. À chaque fusion dans `main`, GitHub recopie les changements dans Supabase tout seul (environ une minute), et l’appli les affiche au prochain lancement.

**Ne modifie plus le catalogue directement dans Supabase** : la prochaine fusion écraserait ce changement. Si ça arrive quand même, lance « Catalogue » → « exporter » dans l’onglet Actions de GitHub : il recopie Supabase dans une branche à relire.

## Ajouter une recette depuis le site GitHub

1. Ouvre `catalogue/recettes/` et une recette proche de la tienne. Clique sur l’icône « Copier » (Copy raw file).
2. Reviens dans `catalogue/recettes/`, clique sur **Add file → Create new file**.
3. Nomme le fichier avec le prochain numéro libre, par exemple `REC-101.json`. La vérification de la pull request te donne ce numéro.
4. Colle, puis modifie au moins : `id` (le même que le nom du fichier), `slug` (le titre en minuscules avec tirets), `title`, `emoji`, les temps, les `ingredients`, les `etapes`, les `equipements` et `image` (ou `null` s’il n’y a pas de photo).
5. Clique sur **Commit changes…**, choisis **Create a new branch**, puis **Propose changes** et **Create pull request**.
6. Attends la vérification « Catalogue ». En vert : elle affiche ce qui changera dans Supabase, un propriétaire peut fusionner. En rouge : ouvre le détail, chaque problème est expliqué (fichier, champ, valeurs acceptées).

Avec une IA, il suffit de demander : « Ajoute la recette … au catalogue en suivant `catalogue/LISEZMOI.md` ».

## Les fichiers

- `recettes/REC-xxx.json` : une recette. L’ordre des ingrédients et des étapes dans le fichier est l’ordre affiché.
- `ingredients.json` : tous les ingrédients. Un ingrédient utilisé par une recette doit exister ici (sinon la vérification le signale). Pour en ajouter un : `id` en `ing_nom_en_minuscules`, `name_fr`, `aisle_category` (rayon) et `base_unit` (`kg`, `L` ou `piece`).
- `equipements.json` : tout le matériel (`eq_…`), même principe.

## Valeurs acceptées

| Champ | Valeurs |
|---|---|
| `culinary_style` | `bouffe_flemme`, `bouffe_de_gros`, `healthy`, `plus_recherche` |
| `equipment_tier` | `T0` (rien), `T1`, `T2`, `T3` (cuisine équipée) |
| `difficulty_level` | `1`, `2`, `3` |
| `dietary_flags` | `vegetarien`, `vegan`, `sans_porc`, `sans_gluten`, `riche_en_proteines`, `petit_budget`, `express` |
| `allergens` | `Gluten`, `Crustacés`, `Œufs`, `Poisson`, `Arachides`, `Soja`, `Lait`, `Fruits à coque`, `Céleri`, `Moutarde`, `Sésame`, `Sulfites`, `Lupin`, `Mollusques` |
| `aisle_category` (ingrédients) | `Épicerie`, `Fruits et légumes`, `Frais`, `Viandes et poissons`, `Boulangerie`, `Surgelés`, `Boissons`, `Hygiène et maison` |

## Bon à savoir

- **Photo d'une nouvelle recette** : mets l'adresse de la photo d'origine dans `image.image_url_full` (et la même dans `image_url_thumb`), avec son crédit dans `attribution_text`. Puis, dans l'onglet **Actions** de GitHub → **Photos** → **Run workflow**, choisis la branche de ta pull request : GitHub réduit la photo (800 px, WebP), la range dans `assets/photos/`, crée sa miniature dans `assets/photos/petites/` et met `image_url_thumb` à jour sur la branche. Les photos servies par le site sont bien plus rapides et fiables que les liens Wikimedia.
- **Supprimer une recette** : retirer son fichier ne la supprime pas automatiquement de Supabase (pour ne pas casser les votes et menus déjà enregistrés). La vérification le signale ; pour retirer ensuite les recettes absentes de Supabase, lance **Actions → Catalogue → Run workflow** avec `supprimer_absentes` depuis `main` (`node scripts/catalogue.mjs supprimer-absentes`).
- **Prix** : côté appli, les prix estimés viennent de `catalogue/prix.json` (et `catalogue/prix-sources.json`), actualisé chaque mois par `.github/workflows/prix.yml`. Côté Supabase, `v_recipe_student_cost` s’appuie sur la table `ingredient_prices_fr` : pour un nouvel ingrédient absent de ces sources, renseigne `budget_per_person_eur` dans la recette pour que l’appli affiche un budget juste.
- **Vérifier en local** (facultatif) : `node scripts/catalogue.mjs verifier`, puis `node scripts/catalogue.mjs plan` pour voir ce qui changera dans Supabase.

## Rédiger une recette pour deux

- Écris pour deux personnes, indique un budget estimé par personne et résume le plat en une phrase dans `subtitle`. Les éventuels crédits de la recette restent sur la ligne suivante.
- Prévois une ligne par ingrédient avec sa propre dose, y compris pour chaque épice. Mets les gestes de découpe dans les étapes. Utilise `group_name` pour séparer par exemple l’assaisonnement du reste.
- Indique quand utiliser chaque ingrédient et comment reconnaître la fin de la cuisson. Les quantités de la liste suivent le nombre de personnes. Dans les étapes, préfère « la moitié du beurre » à un poids fixe. Si tu en écris un quand même, l’appli recalcule les g, ml, cuillères et pincées, mais pas les nombres de pièces : écris « coupe les carottes », pas « coupe 2 carottes ».
- Décris les variantes dans `chef_tip_student`. Seul l’accompagnement prévu par défaut doit figurer dans les ingrédients et les étapes pour éviter les doublons dans les courses. Voir `REC-186.json`.
- Vérifie les ingrédients des produits composés et les allergènes possibles. Lance aussi `npm test` pour tester les fiches et les courses à partir des fichiers du dépôt.
