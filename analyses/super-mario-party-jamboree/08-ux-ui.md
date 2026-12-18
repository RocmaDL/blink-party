# 08. UX et interface

[Retour au sommaire](README.md)

Aucune capture n’accompagne ce dossier ; les descriptions viennent de Super Mario Wiki, de l’assistance Nintendo et de la presse.

## Flux des écrans (version Switch)

```
Écran titre
 └─ nombre de joueurs locaux (L + R ensemble, 1 à 4) ; profils invités possibles
     └─ Place centrale (hub explorable, salon en ligne)
         ├─ boutiques (réactions, cartes, musique), maison des données (succès, records)
         └─ montgolfière → vue aux jumelles de l’île → choix du mode
             ├─ Mario Party → règles (classique / pro) → plateau → réglages → personnages → partie
             ├─ Marina des mini-jeux → activité → mini-jeux
             ├─ Île dynamique → Aventures aériennes / Usine Toad / Cuisine en cadence
             ├─ Défis de Bowser → Koopathlon / Brigade anti-Bowser
             └─ Quêtes et entraides
```

- Le jeu en ligne passe par la Place centrale : création ou recherche de salon (4 ou 8 joueurs, code facultatif), puis montgolfière ; l’hôte choisit le mode et les réglages (assistance Nintendo).
- La vue aux jumelles sert aussi de chasse au trésor : Pauline et Ninji se débloquent en les repérant dans le décor.

## Flux de l’édition Switch 2

- Menu de départ à trois tuyaux, sur le modèle de Super Mario 3D World + Bowser’s Fury : jeu d’origine, Jamboree TV, GameShare (Super Mario Wiki).
- Jamboree TV : choix local, amis ou en ligne ; test de caméra (visage à placer dans un cercle) ; lever de rideau sur le public de l’émission, joueurs compris ; choix des personnages ; menu en quatre plateaux de scène, un par mode, au lieu d’une place à explorer ; fleurs qui parlent activables ou non.

**Lecture** : l’édition Switch 2 raccourcit le chemin vers le jeu (menu plat contre hub à explorer) mais sépare son contenu du jeu d’origine ; IGN parle de limitations frustrantes et de choix de conception étranges, Nintendo Everything regrette l’absence du mode pro, des succès et des classements dans Jamboree TV.

## Prise en main et tutoriels

| Dispositif | Description | Source |
|---|---|---|
| Écran d’explication avant chaque mini-jeu | règles et commandes ; validation par les joueurs | Super Mario Wiki (note de mise à jour 2.1.0), Nintendo Life (textes d’explication) |
| Entraînement | présent dans Super Mario Party (2018) ; non confirmé pour Jamboree | Super Mario Wiki |
| Plateau d’entrée | difficulté affichée de une à cinq étoiles ; plateau une étoile au départ | Super Mario Wiki |
| Mode solo d’apprentissage | Quêtes et entraides | Super Mario Wiki |
| Explication des modes | Bowser Jr. explique les règles du Bowser Show sur demande ; le Koopathlon et la Brigade se terminent d’abord en solo | Super Mario Wiki, assistance Nintendo |
| Conseils | deux conseils de Toad pendant la phase finale | Super Mario Wiki |

## Lisibilité du plateau

- **Codes de cases** hérités de la série (bleu, rouge, objet, VS, chance, malchance, événement, Bowser, Chance Time), identiques sur tous les plateaux.
- **Mode pro** : panneaux qui signalent les emplacements possibles de l’étoile, effets de case fixes : moins de surprise, plus de planification.
- **Plateaux en transformation** (marée, ver, voie inversable) : la carte change, ce qui oblige à des vues d’ensemble fréquentes. Les tests consultés ne relèvent pas de problème de lisibilité particulier sur ce point.
- **Galeries arc-en-ciel** : trois étages, escalators et ascenseur ; les boutiques spéciales demandent de s’arrêter pile sur leurs cases.
- **Visages CameraPlay** affichés en permanence à côté des personnages dans le Mario Party de Jamboree TV (Super Mario Wiki).

## Rythme et temps morts

| Constat | Source |
|---|---|
| 10 tours annoncés à environ 90 minutes, durée jugée longue pour une partie « courte » | Shacknews, Nintendo Wire, Tom’s Guide |
| Face-à-face des camarades parfois au-delà de cinq minutes à eux seuls, jugés trop longs dans ce contexte ; symbole des problèmes de rythme du jeu | Nintendo Wire |
| Déplacement des personnages sur le plateau jugé lent | Nintendo Wire |
| Quiz et jeux de survie qui allongent le rythme | Nintendo Wire |
| Plusieurs nouveaux mini-jeux jugés laborieux | GameSpot (cité par Super Mario Wiki) |
| Sessions longues, au moins sauvegardables en cours de partie | Shacknews ; une note de mise à jour mentionne la reprise d’une sauvegarde suspendue |
| Temps de décision limité à 30 secondes par tour en ligne avec des inconnus | Super Mario Wiki |
| Mini-jeux de Jamboree TV parfois terminés en quelques secondes et répétitifs | Nintendo Everything |

**Lecture** : le temps mort principal n’est pas dans les menus mais dans la structure : trois joueurs regardent le quatrième jouer son tour, et les événements longs (face-à-face, boss) s’ajoutent au mini-jeu de fin de tour. Le jeu compense par l’animation (réactions des personnages, événements de plateau) plus que par la simultanéité.

## Feedback et microinteractions relevés

- Musique de début de tour propre à chaque personnage (22 jingles).
- Nouvelles animations de défaite, une première depuis Mario Party: Star Rush (Super Mario Wiki).
- Réactions (anciens autocollants de Super Mario Party) utilisables en ligne (Super Mario Wiki).
- Classement annoncé par Toad avant la phase finale ; résultats par ordre d’arrivée en fin de partie.
- Jamboree TV : retours de la souris, vibrations HD 2 dans Carnival Coaster (Nintendo UK).

## Problèmes corrigés par les mises à jour (impact UX)

| Version | Date | Correction notable |
|---|---|---|
| 1.1.0 | 16/10/2024 | compteur de cases malchance remis à zéro après reprise d’une sauvegarde suspendue ; objets inaccessibles dans Canonnade de haut vol ; plantage en retirant la console du socle dans l’Usine Toad |
| 1.1.1 | 19/11/2024 | fin de session en Match à deux équipes en ligne selon la longueur du pseudo de l’hôte |
| 2.0.0 | 17/06/2025 | blocage de progression dans Quêtes et entraides ; ordinateur contrôlé par des manettes inutilisées ; point non compté dans Lancer franc |
| 2.1.0 | 16/07/2025 | blocage sur l’écran de règles de Match de booxe ; blocages liés à la caméra (Switch 2) ; blocage au Château arc-en-ciel |
| 2.1.1 | 05/08/2025 | faux records envoyés dans les classements en ligne |
| 2.2.0 | 02/09/2025 | jeu d’origine en 1080p avec l’édition Switch 2 ; difficulté de Carnival Coaster ajustée |
| 2.4.0 | 09/11/2026 | GameShare via GameChat, plateaux et règles ajoutés au GameShare |

Source : historique des mises à jour, Super Mario Wiki.

Sources : [sources.md](sources.md).
