# Sécurité de la base Supabase

État relevé le 20 décembre 2026 dans le SQL Editor (lecture seule). La clé publique `sb_publishable_…` est dans le code : **ce sont ces règles (RLS) qui protègent les données**. Ne les affaiblis jamais, et ne contourne jamais une règle depuis l'appli.

## Qui peut faire quoi

| Tables | Lecture | Écriture |
|---|---|---|
| `recipes`, `recipe_ingredients`, `recipe_steps`, `recipe_equipment`, `recipe_images`, `equipment`, `ingredient_prices_fr` (catalogue) | Tout le monde, même sans compte | Personne depuis l'appli. Seulement la clé secrète, via `.github/workflows/catalogue.yml` |
| `ingredients` | Ingrédients du catalogue (`created_by_user_id` vide) et les siens | Chacun ses propres ingrédients |
| `profiles` | Soi-même et son partenaire de duo | Soi-même |
| `swipes` | Ses votes et ceux de son partenaire | Ses propres votes |
| `duos` | Les deux membres | Création seulement par la fonction `join_duo_by_code` ; chaque membre peut supprimer le duo |
| `shopping_lists`, `shopping_items`, `meal_plans`, `pantry_items`, `user_recipes` | L'espace perso (`space_id` = son id) ou l'espace du duo | Pareil |

- `can_access_space(space_id)` : vrai si `space_id` est l'utilisateur lui-même ou un duo dont il est membre.
- `is_my_partner(user_id)` : vrai si les deux sont dans le même duo.
- Fonctions privilégiées (`security definer`) : `handle_new_user` (crée le profil et le code ami à l'inscription) et `join_duo_by_code`. Toutes les fonctions ont `search_path` vide.
- La vue `v_recipe_student_cost` est en `security_invoker` : elle respecte les règles de l'utilisateur.
- Stockage : un seul dossier, `recipe-photos`, public en lecture, sans droit d'écriture depuis l'appli.

## Points connus

- **Code ami = accord** : quiconque connaît le code d'une personne seule peut former un duo avec elle et récupère alors ses listes, menus, placard et recettes perso (fusionnés dans l'espace du duo). Piste : une demande à accepter, ou un nouveau code après chaque duo.
- **Quitter un duo** : supprimer le duo rend ses données (listes, menus, placard, recettes) inaccessibles aux deux anciens membres, car elles restent rattachées à l'identifiant du duo supprimé. L'appli de chacun recopie donc dans son espace personnel ce que son téléphone a en mémoire ; les anciennes lignes du duo restent orphelines dans la base.
- `generate_friend_code` utilise `random()`, qui n'est pas un générateur cryptographique. Avec 32⁸ codes possibles et des profils non listables, le risque est faible.

- **Recettes reçues du partenaire** : leur contenu vient d'un autre compte. `cleanDish` les contrôle à la réception et tout affichage passe par `esc()`.

## Règles pour les changements

- Toute nouvelle table : RLS activé dès sa création, avec des règles au moins aussi strictes que celles ci-dessus.
- Toute nouvelle fonction `security definer` : `set search_path = ''` et vérifier `auth.uid()` au début.
- Un changement de règle passe par une pull request qui met à jour ce fichier.
- Jamais de clé secrète (`sb_secret_…`, `service_role`) dans le code : elle vit uniquement dans les secrets GitHub (`SUPABASE_SECRET_KEY`).
