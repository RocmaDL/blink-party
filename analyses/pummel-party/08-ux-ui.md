# 08 · UX et interface

Pas d’accès direct au jeu pour ce dossier : les flux sont reconstitués à partir des notes de patch (très détaillées sur l’interface depuis 2023), du guide Steam, de NamuWiki et des avis. Ce qui n’a pas pu être vérifié est signalé.

## 1. Flux des écrans

```
Menu principal (fond au choix, rubrique Actualités depuis 1.13.4, invite de reconnexion depuis 1.14.1)
 ├─ Jouer en local ──────────────┐
 ├─ Jouer en ligne               │
 │   ├─ Héberger (salon public ou privé)
 │   ├─ Rejoindre : navigateur de salons publics (aperçu du plateau) ou invitation d’ami Steam
 │   └─ Lien vers un sous-forum Steam pour trouver des joueurs (1.14)
 │                               ▼
 │                Lobby : emplacements de joueurs, ajout de bots,
 │                apparence (couleur, yeux, chapeau, cape, loadout),
 │                mode, format Solo / Équipes, plateau, joueurs max,
 │                tours, trophées, durée de tour, ruleset, partie sauvegardée
 │                               ▼
 │                Écran de chargement avec étapes et progression (1.13.2)
 │                               ▼
 │       ┌──── Plateau : tour de chaque joueur → PNJ ────┐
 │       │                                                 │
 │       └── Chargement du mini-jeu (description, contrôles,
 │           vidéo d’aperçu, ordre de jeu) → compte à rebours
 │           → mini-jeu → « X Wins » → résultats (places, objets,
 │           clés, couronnes) → retour au plateau ──────────┘
 │                               ▼
 │                Pummel Awards (mi-partie et/ou fin) → podium jouable
 │                → statistiques de fin → retour au lobby
 ├─ Rulesets (créer, cloner, renommer, éditer ; défaut verrouillé)
 ├─ Unlock (capes, chapeaux, couleurs ; onglet récompenses de succès)
 ├─ Loadouts (12 tenues)
 ├─ Workshop (navigateur de mods) et éditeur de mods
 └─ Options (général, graphismes, contrôles, Workshop)
```

Sources : [PN 2019-05-17], [PN 2019-12-19], [PN 2023-08-28], [PN 2023-09-13], [PN 2023-12-17], [PN 2024-02-07], [PN 2024-05-19], [PN 2024-07-28], [Guide-Steam].

## 2. Création de partie : points d’attention

- **Rejoindre un ami** : le guide Steam conseille de passer par la liste d’amis Steam, car les salons n’apparaissent pas toujours dans la recherche ; une fois dans le salon, il faut encore cliquer pour occuper un emplacement. Depuis 1.13, les joueurs sont placés automatiquement dans les emplacements [Guide-Steam], [PN 2023-08-28].
- **Rulesets** : la 1.13 a corrigé un fonctionnement contre-intuitif (cliquer sur un ruleset l’ouvrait en édition au lieu de l’activer). La 1.13.4f a verrouillé le ruleset par défaut, ajouté le clonage, le tri alphabétique et l’affichage des descriptions de modificateurs au survol [PN 2023-08-28], [PN 2024-02-07].
- **Mods** : un hôte qui utilise un mod privé bloquait les autres joueurs sur une icône de chargement infinie ; un avertissement a été ajouté et les mini-jeux non téléchargeables sont désactivés automatiquement (1.12.1m) [PN 2023-04-06].
- **Sauvegardes** : plusieurs mises à jour ont rendu les sauvegardes antérieures inutilisables (1.14.0, puis 1.14.1, et une remise à zéro en 1.14.1a) [PN 2024-05-19], [PN 2024-07-28], [PN 2024-07-31].

## 3. Onboarding

- **Pas de tutoriel identifié** dans les sources consultées (non trouvé). L’apprentissage repose sur l’écran de chargement de chaque mini-jeu, qui rappelle règles et contrôles avec une vidéo d’aperçu [D6], [PN 2019-05-17].
- **Aides sur le plateau** : traînée de particules dorées vers le coffre, compteur de pas restants aux embranchements (1.0.6), prix du coffre affiché au-dessus de lui (1.13.4), flèches de sens sur les liaisons (1.13.4), descriptions d’objets réécrites (1.14.1, anglais seulement) [Guide-Steam], [PN 2018-09-27], [PN 2023-12-17], [PN 2024-07-28].
- **Frictions relevées** : joueurs qui ne comprennent pas certains mini-jeux et ne trouvent pas d’explication ailleurs, au point de les désactiver ; descriptions jugées confuses par un critique, avec des fautes qui gênent la lecture [D8], [Phenixx], [D20].
- **Recommandation implicite du guide** : jouer d’abord avec les réglages par défaut, puis désactiver les mini-jeux jugés pénibles [Guide-Steam].

## 4. Lisibilité du plateau

| Élément | Solution du jeu | Source |
|---|---|---|
| Objectif | Traînée dorée vers le coffre le plus proche, coffre visible avec son prix | [Guide-Steam], [PN 2023-12-17] |
| Vue d’ensemble | Carte consultable (R / Y) avec zoom | [Guide-Steam] |
| Scores | Bandeau trophées et clés (compteur numérique depuis 1.13 pour afficher de grands nombres ; ordre trophées puis clés depuis 1.13.4) | [PN 2023-08-28], [PN 2023-12-17] |
| Modificateurs actifs | Encadré en bas à droite, consultable (M / gâchette gauche) | [PN 2023-08-28] |
| Cases appropriées | Cases faucheuse à la couleur du propriétaire | [Guide-Steam] |
| Inventaire | Nouvel écran d’inventaire (1.13) | [PN 2023-08-28] |
| Chemins | Flèches de direction ; liaisons colorées dans l’éditeur (blanc marche, cyan téléportation, orange saut) | [PN 2023-08-28], [PN 2023-12-17] |

## 5. Gérer 8 joueurs à l’écran

- **Écran partagé ou unique** : la plupart des mini-jeux tiennent sur un seul écran ; en local, certains passent en écran scindé, dont la direction est réglable depuis 1.14.1h [PN 2024-08-27].
- **Repérer son personnage** : 18 couleurs, étiquettes de nom (1.13.4), icônes d’état sur les portraits (1.14). Le problème reste le premier grief d’ergonomie : un avis de 2020 juge certains mini-jeux pénibles à 7 joueurs faute de halo autour de son personnage ; deux avis de 2022 citent l’absence de mode daltonien ; le guide déconseille de jouer rouge et rose ensemble [Steam-Avis], [Guide-Steam], [PN 2023-12-17], [PN 2024-05-19].
- **Mini-jeux d’abord pensés pour 4** : 8 mini-jeux sont restés limités à 4 joueurs jusqu’en 2022, et un joueur signalait fin 2021 que Fractured Faces ne fonctionnait pas au-delà de 4 [PN 2022-12-08], [D3].
- **Tremblements de caméra à 8 en local** : Snowy Spin jugé illisible en 2025 [D15].

## 6. Points de friction relevés par les joueurs

| Friction | Exemple | Source |
|---|---|---|
| Salons publics vides ou mal tenus | Hôtes inactifs, expulsions, salons non mis en privé ; jeu déconseillé aux joueurs solitaires | [D8], [Steam-Avis] |
| Parties longues | Plus d’une heure à 5 ; prévoir 1 à 2 h | [Steam-Avis] |
| Déconnexions | Avant 1.14.1, un joueur déconnecté ne pouvait pas revenir ; il fallait sauvegarder et recréer la partie | [Guide-Steam], [PN 2024-07-28] |
| Latence | Retard d’une seconde dans les mini-jeux en ligne pour un joueur, alors que son ami n’en a pas | [D14] |
| Égalités | Ordre de jeu après une égalité jugé décisif et arbitraire (le joueur du premier emplacement manette passait toujours devant jusqu’en 1.4.1) | [D13], [PN 2019-05-17] |
| Mini-jeux qui ne sortent jamais | Limite de 4 joueurs non signalée dans l’interface | [D5], [PN 2022-12-08] |
| Saisie des noms | Touches qui déclenchaient des actions (chat, lancer de dé) pendant la frappe | [PN 2024-05-19], [PN 2024-08-02] |
| Contrôle des menus à la manette | Corrigé par étapes en 2023-2024 (navigation, vitesse de défilement, menus déroulants) | [PN 2023-12-17], [PN 2024-07-28] |
