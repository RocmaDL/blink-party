# Durées : mini-jeu, tour de plateau, partie complète

Retour à l’index : [README](README.md). Toutes les valeurs en secondes sauf mention contraire. Relevés du 2026-12-18.

## 1. Résultats en bref

| Indicateur | Valeur | Nature |
|---|---|---|
| Cycle moyen d’un mini-jeu (habillage compris) | **85,9 s** (≈ 1 min 26) | Mesure : 60 parties filmées, durée totale divisée par le nombre de mini-jeux |
| Cycle médian | **79,5 s** | Mesure sur 20 mini-jeux isolés par chapitre |
| Temps hors jeu par mini-jeu | **25 à 35 s** | Estimation (méthode au §4) |
| Durée de jeu active moyenne | **≈ 56 s** (fourchette 51 à 61 s) | Estimation : cycle moyen moins temps hors jeu |
| Durée de jeu active médiane | **≈ 50 s** (fourchette 45 à 55 s) | Estimation |
| Seule limite de temps chiffrée dans le jeu | Bullet Barrage, 2 min | Description officielle |
| Tour de plateau, 4 joueurs (speedrun) | 157 s | Mesure, médiane de 15 runs |
| Tour de plateau, 8 joueurs réels en ligne | ≈ 409 s (6,8 min) | Mesure sur une session filmée |
| Partie par défaut de 25 tours | 62 à 66 min (speedrun, 4 joueurs) ; ≈ 2 h 45 (8 joueurs réels) | Mesures |

Un mini-jeu de Pummel Party occupe donc environ une minute et demie d’horloge, dont une minute de jeu effectif. Le mini-jeu ne représente qu’une petite part du tour : de 38 % (speedrun à 4) à moins d’un quart (8 joueurs réels) ; le reste est la phase plateau.

## 2. Définitions

- **Durée active :** du premier affichage de l’interface de jeu (scores, minuteur) après le compte à rebours jusqu’à la fin de la partie. C’est la définition retenue par speedrun.com [SRC].
- **Temps hors jeu :** écran de chargement et d’explication (description, contrôles, vidéo d’aperçu, ordre de jeu affiché depuis 1.0.6), compte à rebours, animation « [Joueur] Wins », écran de résultats (classement, objets, clés, points du mode mini-jeux et couronnes depuis 1.14) [PN 2018-09-27], [PN 2019-05-17], [PN 2024-05-19], [SRC].
- **Cycle :** durée active + temps hors jeu, c’est-à-dire ce que le groupe vit réellement entre deux phases de plateau.

## 3. Sources de mesure et leurs limites

| Code | Source | Ce qu’elle mesure | Limites |
|---|---|---|---|
| A | Descriptions officielles, notes de patch, succès | Limites et seuils de durée | Une seule limite chiffrée (Bullet Barrage). Les succès donnent des minimums possibles (50 à 60 s). |
| B | speedrun.com, catégorie « Minigame Speedruns », 21 niveaux | Durée active minimale, 1 humain expert contre bots | Borne basse. Nombre de bots non imposé par le règlement (sauf Sharky Swim : 1 bot) ; avec peu d’adversaires, un mini-jeu à élimination s’arrête vite. |
| C | Vidéos YouTube « Pummel Party Minigames Part 1 » et « Part 2 » (juin 2022), 30 mini-jeux chacune | Cycles, total 2 575 s et 2 579 s | Chapitres de la Part 1 générés automatiquement par YouTube (repères à quelques secondes près) ; montage possible. La Part 2 n’a pas de chapitres. |
| D | speedrun.com, catégorie « Map Speedruns », 119 runs | Durée d’une partie selon tours et joueurs | Experts, bots rapides, règles par défaut. |
| E | Session de 8 joueurs en ligne filmée (avril 2024), horodatage des 24 mini-jeux | Durée réelle d’un tour à 8 | Un seul échantillon, joueurs qui commentent en direct. |
| F | speedrun.com, catégorie « All Minigames » (54 mini-jeux, 15 runs) | Borne haute solo | Inclut retours au lobby et recommencements après défaite. |

## 4. Méthode d’estimation du temps hors jeu

Le temps hors jeu n’a pu être mesuré directement (pas de source qui chronomètre les écrans). Il est estimé ainsi :

1. Les cycles les plus courts de la source C valent 52 à 58 s (Acidic Atoll, Cannon Circle, Magma & Mages, Temporal Trails). Ce sont tous des mini-jeux à élimination.
2. Ces mêmes mini-jeux se jouent en 5 à 21 s pour un expert contre des bots dont le nombre n’est pas précisé (source B). Avec 4 participants, l’élimination de trois joueurs prend plus longtemps ; une durée active de 20 à 30 s est plausible.
3. L’écart entre cycle et durée active donne donc **25 à 35 s** d’habillage, ce qui correspond à un écran d’explication d’environ 15 s, un compte à rebours de quelques secondes et 10 à 15 s de victoire et de résultats. Cette répartition fine reste une hypothèse.
4. Contrôle par la source D : à 2 joueurs, un tour de speedrun dure 108 s ; à 4 joueurs, 157 s. Deux tours de plateau supplémentaires coûtent donc 49 s, soit ≈ 24,5 s par joueur. Le cycle de mini-jeu en speedrun vaut alors ≈ 59 s (108 − 2 × 24,5), habillage compris. Si l’habillage dépassait 35 s, il resterait moins de 25 s de jeu en moyenne, ce qui est incompatible avec des mini-jeux à minuteur comme Bullet Barrage (jusqu’à 120 s). L’ordre de grandeur de 25 à 35 s tient.

À mesurer en jeu par Blink Party pour fiabiliser : chronométrer dix cycles complets en partie réelle.

## 5. Tableau par mini-jeu

Légende : « seg. » = valeur moyenne d’un segment vidéo qui regroupe plusieurs mini-jeux (les chapitres automatiques en ont fusionné certains). Active estimée = cycle − 30 s. « — » = non mesuré.

| Mini-jeu | Famille | Condition de fin | Limite documentée | Speedrun min. (B) | Cycle observé (C) | Active estimée |
|---|---|---|---|---|---|---|
| Acidic Atoll | Survie | Dernier survivant | Non trouvée | 6,4 | 52 | ≈ 22 |
| Breaking Blocks | Survie | Survie / minuteur | Existe, non chiffrée ; ≥ 60 s possible (succès) | — | 110 | ≈ 80 |
| Bullet Barrage | Survie | Dernier survivant / minuteur | **120 s** | — | ≈ 72 (seg. avec Sharky Swim) | ≈ 42 (seg.) |
| Cannon Circle | Survie | Dernier survivant | Non trouvée | — | 57 | ≈ 27 |
| Explosive Exchange | Survie | Dernier debout | Non trouvée | — | ≈ 100 (seg. avec Fractured Faces) | ≈ 70 (seg.) |
| Laser Leap | Survie | Dernier debout | Non trouvée | — | 76 | ≈ 46 |
| Magma & Mages | Survie | Dernier debout | Non trouvée | 4,7 | 58 | ≈ 28 |
| Mortar Mayhem | Survie | Dernier en vie | Minuteur retiré en 1.4.1 | — | — | — |
| Searing Spotlights | Survie | Dernier debout / PV | Non trouvée | — | — | — |
| Snowy Spin | Survie | Points sur 3 manches | Maximum par manche, non chiffré | 20,9 | 79 | ≈ 49 |
| Spooky Spikes | Survie | Dernier restant | Non trouvée | — | 67 | ≈ 37 |
| Strategic Shockwave | Survie | Dernier survivant, mort subite | Non trouvée | 17,6 | 157 | ≈ 127 |
| Temporal Trails | Survie | Dernier debout | Non trouvée | 20,2 | 58 | ≈ 28 |
| Tunneling Tanks | Survie | Dernier à toucher l’eau | Non trouvée | 20,9 | 97 (fin de vidéo incluse) | ≈ 67 |
| Aftershock Arena | Combat | Minuteur, éliminations | Non chiffrée | — | — | — |
| Altitude Attack | Combat | Minuteur, éliminations | Non chiffrée | — | 64 | ≈ 34 |
| Barn Brawl | Combat | Minuteur, éliminations | Non chiffrée | — | ≈ 94 (seg. de 3) | ≈ 64 (seg.) |
| Crown Capture | Combat | Minuteur, temps de possession | Non chiffrée | — | ≈ 94 (seg. de 3) | ≈ 64 (seg.) |
| Daring Dogfight | Combat | Minuteur, score | Non chiffrée | — | — | — |
| House Hunting | Combat | Manches à une vie | Non chiffrée | — | — | — |
| Motor Murder | Combat | Minuteur, éliminations | Non chiffrée | — | 141 | ≈ 111 |
| Pummel Punch | Combat | Minuteur, moins de morts | Non chiffrée | — | — | — |
| Speedy Sabers | Combat | Minuteur, éliminations | Non chiffrée | — | — | — |
| Foggy Fall | Course | Arrivée | Non trouvée | 45,4 | — | — |
| Miniature Motors | Course | Arrivée | Non trouvée | 70,9 | — | — |
| Mystery Maze | Course | Tous arrivés sauf le dernier | Non trouvée | 13,2 | 67 | ≈ 37 |
| Rolly Ragdolls | Course | Distance | Non trouvée | 51,8 | — | — |
| Rotor Race | Course | Distance ou arrivée selon version | Minuteur, non chiffré | 78,7 | — | — |
| Rusty Racers | Course | Arrivée après les tours | Non trouvée | 39,7 | — | — |
| Sidestep Slope | Course | Hauteur atteinte | Non trouvée | 20,7 | 81 | ≈ 51 |
| Slippery Sprint | Course | Arrivée | Non trouvée | 47,2 | — | — |
| Sorcerers Sprint | Course | Points (anneaux) | ≥ 50 s possible (succès) | — | — | — |
| Billiard Battle | Collecte | Points | Non chiffrée | — | — | — |
| Bouncing Balls | Collecte | Points | Non chiffrée | — | 80 | ≈ 50 |
| Bounding Blocks | Collecte | Territoire | Non chiffrée | — | 74 | ≈ 44 |
| Elemental Escalation | Collecte | Points | Non chiffrée | — | 80 | ≈ 50 |
| Forklift Fling | Collecte | Points | Non chiffrée | — | — | — |
| Gift Grab | Collecte | Points | Non chiffrée | — | 85 | ≈ 55 |
| Grifting Gifts | Collecte | Points | Non chiffrée | — | ≈ 80 (seg. avec Sandy Search) | ≈ 50 (seg.) |
| Morphing Maze | Collecte | Clés | Non chiffrée | — | 90 | ≈ 60 |
| Sandy Search | Collecte | Trésor trouvé | Non trouvée | 10,5 | ≈ 80 (seg. avec Grifting Gifts) | ≈ 50 (seg.) |
| Traffic Theft | Collecte | Points | Non chiffrée | — | — | — |
| Batty Batters | Réflexes | Points | Non chiffrée | — | — | — |
| Pack And Pile | Réflexes | Premier au sommet | Non trouvée | 23,6 | — | — |
| Risky Rubberbands | Réflexes | Première pastèque explosée | Non trouvée | 27,0 | — | — |
| Rockin Rhythm | Réflexes | Fin du morceau | Non chiffrée | — | — | — |
| Swift Shooters | Réflexes | Points | Non chiffrée | — | 100 | ≈ 70 |
| Animal Arithmetic | Mémoire | Compte | Non chiffrée | — | — | — |
| Fractured Faces | Mémoire | Puzzle terminé | Non trouvée | 10,2 | ≈ 100 (seg. avec Explosive Exchange) | ≈ 70 (seg.) |
| Memory Menu | Mémoire | Points | Non chiffrée | — | 115 | ≈ 85 |
| Selfish Stride | Mémoire | Clés | Non chiffrée | — | ≈ 94 (seg. de 3) | ≈ 64 (seg.) |
| Word Wars | Mémoire | Points | Non chiffrée | — | — | — |
| Sharky Swim | 1 contre N | Évasion ou élimination | Non trouvée | 11,9 (requin) ; 59 (proie) | ≈ 72 (seg. avec Bullet Barrage) | ≈ 42 (seg.) |
| Thunderous Trench | 1 contre N | Élimination de tous ou survie | Non trouvée | 6,1 | — | — |

Couverture : cycle observé pour 29 mini-jeux sur 54 (20 isolés, 9 en segments), temps de speedrun pour 20 mini-jeux, limite chiffrée pour 1 seul.

## 6. Statistiques

**Cycles (source C)**

| Échantillon | n | Moyenne | Médiane | Quartiles | Min / max |
|---|---|---|---|---|---|
| Toutes les parties filmées (durée totale / nombre) | 60 | 85,9 | — | — | — |
| Mini-jeux isolés par chapitre | 20 | 84,5 | 79,5 | 65 / 98 | 52 (Acidic Atoll) / 157 (Strategic Shockwave) |

Par famille (mini-jeux isolés, petits échantillons, à lire comme une tendance) : survie, n = 9, moyenne 79 s, médiane 67 s ; collecte, n = 5, moyenne 82 s ; combat, n = 2, moyenne 103 s ; courses, n = 2, moyenne 74 s.

**Durées actives minimales (source B)**

| Échantillon | n | Médiane |
|---|---|---|
| Tous les niveaux « SR » (meilleur temps) | 21 | 20,9 s |
| Courses pures (Foggy Fall, Miniature Motors, Mystery Maze, Rolly Ragdolls, Rotor Race, Rusty Racers, Sidestep Slope, Slippery Sprint) | 8 | 46,3 s |
| Éliminations contre bot(s) | 7 | 17,6 s |

**Borne haute (source F) :** les 54 mini-jeux gagnés d’affilée prennent de 5 520 à 7 868 s selon les runs, soit 102 à 146 s par mini-jeu, retours au lobby et recommencements compris.

## 7. Durée d’un tour de plateau

Un tour comprend la phase plateau de tous les joueurs, la phase des PNJ et un mini-jeu.

| Configuration | Durée par tour | Source |
|---|---|---|
| Speedrun, 1 humain + 1 bot (77 runs) | 108 s (médiane) ; pente de régression 113 s par tour | D |
| Speedrun, 1 humain + 3 bots (15 runs) | 157 s (médiane) ; pente 162 s | D |
| Speedrun, Équipes 2v2, 2 humains + 2 bots (27 runs) | 156 s (médiane) | D |
| 8 joueurs en ligne, session réelle | ≈ 409 s : 24 mini-jeux entre 0:04:49 et 2:48:30 de vidéo | E |

**Modèle (estimation) :** durée d’un tour ≈ N × t + C, avec N le nombre de joueurs, t la durée moyenne d’un tour de plateau individuel et C le cycle du mini-jeu.

- Experts et bots : t ≈ 24,5 s, C ≈ 59 s (calcul au §4).
- Humains réels : avec C entre 85 et 105 s (cycle observé, plus d’attente quand 8 humains doivent valider), la session à 8 donne t ≈ (409 − 95) / 8 ≈ 39 s. On retient t = 30 à 40 s pour un groupe humain.

## 8. Durée d’une partie complète

**Mesures**

| Configuration | Durée | Source |
|---|---|---|
| 25 tours, 1 humain + 3 bots, speedrun (6 runs, 5 plateaux) | 3 736 à 3 937 s (62 à 66 min) | D |
| 30 tours, 1 humain + 3 bots, speedrun (Pummel Prison) | 5 397 s (90 min) | D |
| 30 tours, Équipes 2v2, speedrun (4 runs) | 4 692 à 5 526 s (78 à 92 min) | D |
| 24 tours observés, 8 joueurs en ligne | ≈ 2 h 44 jusqu’à la remise des prix | E |
| Partie solo, 1 humain + 3 bots faciles, tours non précisés | 61 min (Pummeltown), 73 min (The Rift) | [YT-KR] |
| 5 joueurs, tours non précisés (avis Steam, 2020) | Plus d’une heure ; le joueur conseille de prévoir 1 à 2 h | [Steam-Avis] |

**Projection pour un groupe humain (estimation, t = 38 s, C = 95 s, hors remise des prix)**

| Joueurs | Par tour | 10 tours | 15 tours | 20 tours | 25 tours (défaut) |
|---|---|---|---|---|---|
| 4 | ≈ 4,1 min | ≈ 41 min | ≈ 62 min | ≈ 1 h 22 | ≈ 1 h 43 |
| 6 | ≈ 5,4 min | ≈ 54 min | ≈ 1 h 21 | ≈ 1 h 48 | ≈ 2 h 15 |
| 8 | ≈ 6,7 min | ≈ 1 h 07 | ≈ 1 h 40 | ≈ 2 h 13 | ≈ 2 h 46 |

La projection à 8 joueurs retombe sur la mesure de la source E, ce qui valide grossièrement le modèle (la source E a servi à caler t : ce n’est donc pas une validation indépendante). Le réglage par défaut de 25 tours produit des parties de près de deux heures dès 4 joueurs humains, long pour un party game.

## 9. Paramètres qui modifient la durée

| Paramètre | Valeurs | Source |
|---|---|---|
| Nombre de tours | 10 à 30 par pas de 5, ou illimité ; 25 par défaut | [Fandom], [Guide-Steam] |
| Trophées pour gagner | 1 à 7, 10, 20 (6 supprimé en 1.13) ; illimité par défaut | [Fandom], [PN 2023-08-28] |
| Limite de temps par tour | Illimitée par défaut ; options de 10 à 30 s, puis 60, 120 et 300 s ajoutées et 25 s retirée en 1.13 | [Fandom], [PN 2023-08-28] |
| Dé | 2 à 9 par défaut, réglable de 0 à 32 | [SRC], [Fandom] |
| Modificateur « Double Time! » | Mode plateau deux fois plus rapide ; selon NamuWiki, accélère aussi les mini-jeux et réduit de moitié les délais | [PN 2020-06-25], [Namu] |
| Nombre de coffres simultanés | 1 à 8 (1.13.4) : plus de coffres, plus de trophées par tour, fin plus rapide quand un objectif de trophées est fixé | [PN 2023-12-17] |
