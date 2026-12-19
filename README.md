# Miam-deux

**Miam à deux** est un prototype mobile pour choisir des plats en couple, planifier ses repas et préparer ses courses.

## Lancer le prototype

Télécharger le dépôt, décompresser l’archive et ouvrir `index.html` dans un navigateur récent. Aucun paquet à installer. Le HTML, le CSS et le JavaScript sont réunis dans ce fichier. Certaines photos nécessitent une connexion Internet.

## Vérifier

```bash
node tests/smoke.mjs
```

Voir `AGENTS.md` pour les prérequis et les règles de travail (Claude, ChatGPT, Antigravity).

## Tester le parcours

1. Balayer les cartes et ouvrir le cœur pour consulter les matchs de démonstration.
2. Choisir une case du planning hebdomadaire pour y placer un match ou une suggestion.
3. Utiliser « Courses de la semaine » pour sélectionner les ingrédients.
4. Cocher un achat puis ouvrir le placard pour le remettre dans la liste.

Le carnet permet aussi de créer et modifier les recettes. Le profil donne accès au thème clair, sombre ou automatique.

## État du projet

Les données restent dans le stockage local du navigateur. Les votes du partenaire et la liaison par code ami sont simulés. L’import et l’export sont présentés sous forme de boutons désactivés.

Les comptes, la synchronisation entre téléphones et le partage des recettes restent à connecter à Supabase. Ne jamais intégrer de clé de service dans le fichier HTML.
