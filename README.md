# Miam-deux

**Miam à deux** est un prototype mobile pour choisir des plats en couple, planifier ses repas et préparer ses courses.

## Lancer le prototype

**En ligne :** https://bidoz-0.github.io/Miam-deux/ — mis à jour automatiquement à chaque fusion dans `main`. Sur téléphone, « Ajouter à l’écran d’accueil ».

**Voir une branche avant fusion :** `https://htmlpreview.github.io/?https://github.com/bidoz-0/Miam-deux/blob/<branche>/index.html`

**En local :**

Télécharger le dépôt, décompresser l’archive et ouvrir `index.html` dans un navigateur récent. Rien à installer pour utiliser l’appli. Le code est rangé dans `css/` et `js/` (voir le tableau dans `AGENTS.md`). Les photos, le catalogue et la synchro nécessitent une connexion Internet.

## Vérifier

```bash
npm install
npx playwright install chromium
npm test
```

Les tests Chromium vérifient les onglets, le parcours du match au placard et la relecture des sauvegardes. Ils simulent les réponses de Supabase pour vérifier la pagination du catalogue, les changements d’ordre des recettes et les erreurs réseau, sans toucher aux comptes.

GitHub lance aussi ces tests sur chaque pull request et n’envoie le site en ligne que s’ils passent. Voir `AGENTS.md` pour les règles de travail (Claude, ChatGPT, Antigravity).

## Tester le parcours

1. Balayer les cartes et ouvrir le cœur pour consulter les matchs de démonstration.
2. Choisir une case du planning hebdomadaire pour y placer un match ou une suggestion.
3. Toucher « Ajouter » au-dessus du planning pour sélectionner les ingrédients.
4. Cocher un achat puis ouvrir le placard pour le remettre dans la liste.

Le carnet permet aussi de créer et modifier les recettes. Le profil donne accès au thème clair, sombre ou automatique.

## État du projet

Décisions produit récentes :
- **Frigo & placard** : `s.pantry` sert de stock unique (frigo + placard, synchronisé). Le placard (bouton de l’onglet Courses) permet d’ajouter/retirer des aliments avec autocomplétion et propose les recettes les plus complètes (`js/frigo.js`). Les basiques (sel, huile…) sont toujours considérés comme disponibles. Tri « Selon mon frigo » dans Recettes, « chez moi » dans les ingrédients de la fiche.
- **Icônes Phosphor** — Toutes les icônes de l’interface viennent de [Phosphor](https://phosphoricons.com) (licence MIT), en duotone teinté avec la couleur de la palette et en version pleine pour l’onglet actif. Elles sont copiées dans `js/icones.js`, sans dépendance. Les emojis restent pour les aliments, les plats, les allergènes, les drapeaux et le logo.
- **Esprit du catalogue** — Des recettes assez faciles pour des étudiants : 30 min au plus (45 avec le four), 5 étapes, 10 ingrédients et environ 3,50 € par personne pour les nouvelles. Une cuisson longue reste acceptée si les gestes sont simples (bœuf bourguignon). La blanquette de veau et la moussaka, trop compliquées, ont été retirées.
- **Planning et courses reliés** — Le planning montre la photo de chaque plat et dit s’il est déjà « Dans les courses » ; « Ajouter » ne propose que les repas à venir qui manquent. Toucher un plat permet de voir la recette, le déplacer, le remplacer, le marquer mangé ou le retirer. Dans Courses, les menus de la liste sont en haut : on filtre par menu, on classe par rayon ou par menu, et retirer un menu enlève ses ingrédients (la part des autres menus et ce qui a été ajouté à la main restent). Le lien est gardé dans `s.shopMenus` et synchronisé par une ligne réservée de `user_recipes` (`<espace>_#courses`, nom vide), que les anciennes versions ignorent.
- **Quitter un duo** — Chaque téléphone recopie dans son espace personnel les listes, menus, placard et recettes qu’il connaît. Le partenaire fait sa copie à sa prochaine ouverture de l’appli.
- **Essai puis connexion** — En se connectant à un compte déjà rempli, l’appli propose d’y ajouter les votes, menus, listes et articles du placard créés sans compte.
- **Allergènes par famille** — « Blé », « Seigle », « Orge » et « Avoine » réagissent aussi à « Gluten », « Lactose » à « Lait », et chaque fruit à coque à « Fruits à coque » : mieux vaut une alerte de trop.
- **Catalogue** — L’appli lit d’abord `recettes.json`, publié avec le site ; Supabase n’est lu qu’en secours.
- **Photos plus rapides** — Le planning et les courses chargent des miniatures de 320 px (`assets/photos/petites/`, créées par `scripts/photos.mjs`) ; si l’une manque, la grande photo la remplace. Les photos déjà vues restent sur le téléphone après une mise à jour de l’appli. Une photo remplacée apparaît à l’affichage suivant.
- **Connexion et hors ligne** — Après une première ouverture réussie du site, le service worker conserve l’application, les prix et les photos consultées sur le même domaine, selon l’espace disponible. GitHub Pages génère une copie publique des recettes avec `scripts/catalogue-local.mjs`. Sans catalogue enregistré ni accès à cette copie, Découvrir propose de réessayer. Les changements effectués après une première synchronisation sont conservés avec le compte et renvoyés dans le même espace à la reconnexion. Si chacun modifie la même ligne, la dernière écriture reçue prévaut, sauf pour les menus des courses : ceux ajoutés de chaque côté sont tous gardés.
- **Mot de passe oublié** — L’écran de connexion et Paramètres proposent un e-mail de récupération. Dans Supabase Auth, vérifier que les URL de redirection autorisées incluent `https://bidoz-0.github.io/Miam-deux/`. L’ouverture du lien validé donne accès au changement de mot de passe. Le serveur d’envoi par défaut de Supabase n’écrit qu’aux membres de l’équipe du projet (2 e-mails par heure) : pour tous les autres comptes, configurer un SMTP personnalisé dans Authentication.
- **Tests mobiles** — `npm test` simule deux téléphones et les réponses Supabase, y compris les pannes. Pour une vérification réelle, utiliser deux comptes de test reliés, aimer le même plat, le planifier, puis modifier la liste sur les deux appareils en coupant le réseau sur l’un des deux. Rouvrir l’application hors ligne, rétablir le réseau et comparer les listes et les matchs. Vérifier aussi le lien reçu par e-mail sur un compte de test.
- **Quantités dans les étapes** — Les g, ml, cuillères et pincées écrits dans les étapes suivent le nombre de personnes choisi, comme la liste d’ingrédients (`scaleStep`). Les durées, températures et tailles ne changent pas, ni une dose « par personne ». Les nombres de pièces ne sont pas recalculés : le catalogue écrit « coupe les carottes ».
- **Recettes étudiantes** — Enrichir le contenu des fiches dans le catalogue existant, sans ajouter d’écran ni de menu. Indiquer les doses de chaque épice et proposer les variantes dans l’astuce cuisine. Voir `catalogue/LISEZMOI.md`.
- **Sauvegardes et catalogue** — Les votes, menus et compteurs locaux suivent l’identifiant de la recette quand le catalogue change d’ordre. Les anciennes recettes sans identifiant sont reconnues par leur nom. Les références aux plats retirés sont supprimées. Le catalogue est chargé par pages de 1 000 lignes. Si une requête échoue, l’appli conserve le catalogue en mémoire.
- **Supprimer une recette** : dans Recettes > Mes favoris, les recettes créées ou modifiées par l'utilisateur ont une corbeille 🗑 (confirmation avant suppression). Les indices des votes, menus et « cuisiné » sont recalculés, la recette est retirée de `user_recipes` côté Supabase, et `s.deleted` empêche la synchro de la ramener. Pour une recette du catalogue, la corbeille la retire seulement des favoris (vote supprimé) : elle reste dans le catalogue et peut être reproposée dans Découvrir.
- **Nom et icône** : l'appli s'appelle « Miam à deux » (onglet, écran d'accueil). Son icône est l'assiette 🍽️ sur fond vert (dossier `assets/icons/`, déclarées dans `index.html` et `manifest.webmanifest`). L'écran de démarrage reprend la même icône.
- **Démarrage** : un écran de démarrage (logo qui apparaît, puis fondu) masque le chargement de l'appli. Il dure 0,75 s au minimum et 2,5 s au maximum, même si la connexion Supabase tarde.
- **Clavier mobile** : on laisse iOS placer le champ au-dessus du clavier (aucun défilement calculé à la main, qui se battait avec celui d'iOS), puis l'écran revient à sa position d'avant. La liste de suggestions des allergènes et équipements s'ouvre sous le champ et ne défile qu'une seule fois, vers le haut, si le clavier la cache. Le défilement se fait dans `main`, pas dans `window`.
- **Profil** : les allergènes et les équipements se saisissent en bulles, triées par ordre alphabétique, avec suggestions et emojis. Seuls les choix de la liste (codée en dur, en attendant la base de données) sont acceptés. Dans Paramètres, Thème, Palette et Compte & synchro sont rangés en catégories repliables, en bas de page.
- **Comptes & synchro Supabase** : authentification multi-utilisateurs (email + mot de passe), vrai code ami sécurisé (`join_duo_by_code`), synchronisation temps réel entre deux téléphones (profil partenaire, swipes, grosses envies, matchs, planning hebdo, multi-listes de courses, articles cochés, placard et recettes perso) avec RLS strict par utilisateur/duo. Le mode local hors-ligne reste utilisable sans compte. Seule la clé publique `sb_publishable_…` figure dans le code (`js/sync.js`).
- **Base recettes Supabase** : les 300 recettes salées du catalogue (`REC-001` à `REC-325` : Bouffe de gros, Flemme, Healthy, Plus recherché) avec leurs 437 ingrédients et 72 équipements, prix France 2026 (`v_recipe_student_cost` et `catalogue/prix.json`), paliers matériel (`T0`–`T3`), plans B studio, étapes numérotées et photos sont chargées dans l’appli depuis la copie publiée avec le site (Supabase en secours) (avec onglet « Catalogue » dans *Mes recettes*), prêtes à accueillir la suite sans modifier le front.
- **Courses** : gestion de plusieurs listes de courses distinctes (création, renommage, suppression et choix de la liste cible), tri par rayon conservant les `★ Priorités` en tête, validation « Terminer les courses » et basiques du placard pré-décochés à la génération des courses.
- **Catalogue dans le dépôt** : les recettes du catalogue sont des fichiers dans `catalogue/recettes/`. On en ajoute ou modifie par pull request (même depuis le site GitHub, voir `catalogue/LISEZMOI.md`) ; à la fusion, GitHub met Supabase à jour. Supabase n’est plus modifié à la main pour le catalogue.
- **Filtres de Découvrir** : la barre du haut propose quatre catégories (Envie, Région avec drapeaux, Viandes, Légumes). Chacune ouvre une fenêtre où l'on coche autant de choix que l'on veut : un plat doit correspondre à au moins un choix de chaque catégorie utilisée. Les compteurs de chaque choix se recalculent selon les autres filtres actifs (ex. France cochée : Volaille affiche le nombre de plats français au poulet) et les choix à zéro sont grisés. Les choix sont enregistrés dans `s.filters` (l'ancien `s.cat` est migré). Région, viandes et légumes se déduisent du pays d'origine et des ingrédients.
- **Découvrir** : catégories par type de plat façon « Explorer » (Bouffe de gros, Flemme, Healthy, Plus recherché, Végé), bouton et geste « Grosse envie » (`★`) qui met le plat en avant dans l’algorithme pour le partenaire, et animation de match légère sans pop-up bloquante.
- Corbeille (bouton rond à droite des onglets de Recettes) : une recette supprimée ou un favori retiré y atterrit, on peut le récupérer ou vider la corbeille (définitif). La corbeille reste locale à l’appareil. Chaque élément peut aussi être supprimé définitivement (avec confirmation).
- **Catalogue** : chaque ligne a un cœur pour ajouter la recette aux favoris ; les plats likés n'apparaissent plus dans le catalogue (ils sont dans « Mes favoris »), et le compteur de l'onglet ne les compte pas.
- **Allergènes et équipement du profil** : ils pèsent sur l'algorithme sans rien supprimer. Dans Découvrir, les plats avec un allergène du profil (`s.allergies`) passent tout en bas de la pile et ceux qui demandent un équipement absent de `s.gear` juste avant (`profilePenalty` dans `deckIndices`). Dans Recettes ils sont rangés après les autres avec « ⚠ allergène » ou « Manque : équipement ». Sans équipement renseigné, aucune pénalité d'équipement. Pas d'écran dédié : on règle tout dans Profil.
- **Fiche recette** : emojis partout (drapeau du pays, 🧰 matériel, emoji par ustensile, allergènes en pastilles avec emoji, emoji devant chaque ingrédient, réutilisant ceux des courses).
- **Tri des recettes** : un sélecteur « Trier par » (date de like récents/anciens, A → Z, Z → A, temps, prix) dans Recettes ; le choix est gardé dans `s.bookSort`. La date de like est l'ordre des votes dans `s.v`.
- **Découvrir** : le bloc titre de la carte a une hauteur fixe (titre coupé à 3 lignes avec « … »), donc la carte et les boutons ne bougent plus d'une recette à l'autre.
- **Ajout aux courses** : la saisie propose une liste déroulante (articles courants avec emoji, ingrédients de toutes les recettes, placard ; ingrédients des menus et des matchs quand le champ est vide). Un article inconnu peut être ajouté tel quel. La liste se ferme après chaque ajout. Les messages « Ajouté ! » et « Supprimé ! » apparaissent en fondu.
- **Prix estimés (Courses & Recettes)** : `catalogue/prix.json` (93 produits de base, couverture mesurée à chaque test) est actualisé chaque 1er du mois via `.github/workflows/prix.yml` (INSEE `DS_IPC_PM` + Open Prices France hors bio/promos + valeurs de référence) en ouvrant une PR à relire. Dans **Courses**, chaque article affiche le prix estimé du **format magasin** (paquet, boîte, litre…) avec un **total magasin estimé** en bas, indiqué comme partiel si des articles manquent. Dans la fiche **Recette**, chaque ingrédient affiche son coût au prorata de la quantité (recalculé avec `−`/`+`).
- **Réinitialiser les swipes (Paramètres)** : section repliable « Réinitialiser » avec deux actions protégées par confirmation : *Retirer matchs & plats passés* (conserve les favoris sans match) et *Tout remettre à zéro* (efface tous ses swipes pour repartir de zéro dans Découvrir). Profil, menus, listes et placard sont conservés, et la suppression côté Supabase est découpée par lots de 40.
- **Catalogue trié (300 plats salés, zéro dessert)** : le catalogue se concentre uniquement sur les **vrais plats principaux** (`REC-001` à `REC-100` + 60 classiques triés parmi `REC-101` à `REC-185` + 32 plats étudiants `REC-186` à `REC-217` + 108 plats étudiants `REC-218` à `REC-325`). Les 17 desserts et 21 entrées, accompagnements, apéros ou doublons ont été retirés du dépôt et de Supabase (commande explicite `supprimer-absentes` via workflow manuel dans `.github/workflows/catalogue.yml`). **300 / 300** recettes ont désormais une photo « Miam à deux » (`assets/photos/` et miniatures `assets/photos/petites/`, WebP, 0 photo Wikimedia restante). Le compteur « Catalogue (X) » n’inclut que les plats pas encore likés dans « Mes favoris ».

L’import et l’export de recettes restent présentés sous forme de boutons désactivés. Ne jamais intégrer de clé `service_role` dans le code.
