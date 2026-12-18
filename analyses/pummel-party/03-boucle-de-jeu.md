# 03 · Boucle de jeu

## Boucle principale (mode plateau)

```
Tour N
 ├─ Phase plateau : chaque joueur, dans l’ordre du classement du mini-jeu précédent
 │    ├─ (option) utiliser UN objet, avant de lancer le dé
 │    ├─ lancer le dé (2 à 9 par défaut) et avancer, choisir aux embranchements
 │    ├─ ramasser les clés tombées, passer par le coffre (40 clés = 1 trophée)
 │    └─ effet de la case d’arrivée (clés, soin, objet, piège, faucheuse, événement…)
 ├─ Phase PNJ : tueur de Pummeltown, lapin du bâton d’invocation, etc.
 ├─ Mini-jeu : tirage parmi les mini-jeux activés, tous les joueurs y participent
 └─ Récompenses : objets aux premiers, clés jusqu’au 6e, nouvel ordre de jeu
Fin : nombre de tours atteint ou nombre de trophées visé → Pummel Awards → podium
```

Sources : [Guide-Steam], [Namu], [PN 2023-08-28], [Fandom].

## Déroulé d’une partie

1. **Lobby.** L’hôte choisit le mode (plateau ou mini-jeux seuls), Solo ou Équipes, le plateau, le nombre de joueurs (2 à 8), les bots, le nombre de tours, le nombre de trophées pour gagner, la durée maximale d’un tour et le ruleset [Guide-Steam], [PN 2024-05-19].
2. **Ordre initial.** Chaque joueur lance un dé ; le plus haut commence [Fandom], [Namu].
3. **Départ.** Chaque joueur commence avec 35 clés et 30 PV selon NamuWiki ; depuis la 1.13.4, l’hôte règle les clés de départ et le prix du coffre (0 à 150 clés) [Namu], [PN 2023-12-17].
4. **Tours.** Boucle décrite plus haut, répétée jusqu’à la fin.
5. **Pummel Awards.** Trophées bonus attribués en milieu ou en fin de partie selon des défis configurables. Par défaut : plus de dégâts infligés, plus de clés gagnées, plus de mini-jeux gagnés [PN 2019-12-19].
6. **Podium.** Les trois premiers montent sur des marches de hauteurs différentes, le dernier est enfermé dans une cage ; tout le monde peut encore se frapper [Guide-Steam], [Namu].
7. **Statistiques d’après-partie** (depuis 1.7.1) [PN 2019-12-19].

## Déroulé d’un tour de joueur

| Étape | Règle | Source |
|---|---|---|
| Objet | Un seul objet par tour, uniquement avant le lancer. Interdit si le joueur est contaminé par le baril nucléaire. | [Guide-Steam], [Fandom] |
| Dé | Valeurs par défaut de 2 à 9, réglables de 0 à 32 | [SRC], [Fandom] |
| Déplacement | Une traînée de particules dorées indique le chemin le plus court vers le coffre. Aux embranchements, un compteur affiche les pas restants. | [Guide-Steam], [PN 2018-09-27], [PN 2024-05-28] |
| Coffre | Ouvrir le coffre coûte 40 clés par défaut. Le coffre réapparaît ailleurs, en général loin. | [PN 2023-08-28], [Namu] |
| Case d’arrivée | Effet selon le type de case (voir `05-modes-et-contenu.md`) | [Fandom] |
| Limite de temps | Aucune par défaut ; options de 10 à 300 s selon les versions | [Fandom], [PN 2023-08-28] |

## Conditions de victoire

- **Critère principal :** le nombre de trophées (« goblets »), à départager par le nombre de clés [Namu].
- **Fin de partie :** dernier tour joué (10 à 30 tours par pas de 5, ou illimité ; 25 par défaut selon le wiki et le guide Steam), ou premier joueur à atteindre le nombre de trophées choisi (1 à 7, puis 10 et 20 ajoutés en 1.13 ; « illimité » par défaut) [Fandom], [Guide-Steam], [PN 2023-08-28].
- **Variantes par plateau :** à Pummeltown, les objectifs sont des âmes prisonnières à libérer dans des cages, avec deux objectifs simultanés ; à Overgrowth, trois coffres sont mélangés comme au bonneteau, un seul contient le trophée ; à Pummel Prison, atteindre exactement une case d’évasion rapporte un trophée [PN 2018-10-30], [PN 2020-06-25], [Namu], [Guide-Steam].
- **Mode Équipes (1.14) :** trophées, clés et objets sont partagés ; formats 2v2, 3v3, 4v4, 2v2v2, 2v2v2v2 [PN 2024-05-19].

## Hasard et habileté

| Source de hasard | Source d’habileté |
|---|---|
| Dé de 2 à 9 | 54 mini-jeux d’adresse, qui décident de l’ordre de jeu et des objets reçus |
| Objet reçu aléatoire (cases objet, récompenses de mini-jeu) | Visée des objets d’attaque (gant, fusil, aubergine pilotée, ruche) |
| Cadeau à trois issues | Choix de trajectoire, gestion du risque près des PNJ |
| Événements de plateau (inversion des flèches, ver des sables, mer de sang) | Choix du moment d’utilisation des objets (« dernier joueur » pour frapper après les autres) |
| Tirage du mini-jeu | Défi Arcade (duel d’adresse pour un trophée) |

Les joueurs ont souvent pointé la part de hasard dans la distribution des objets. En 2019, un joueur se plaignait que le premier d’un mini-jeu reçoive parfois de mauvais objets alors que le deuxième obtient une fusée ; il trouvait aussi les portails d’échange trop nombreux et trop forts. En 2023, un autre réclamait que les ex æquo reçoivent le même objet et que le 3e soit toujours récompensé [D10], [D13], [D16]. Le studio a répondu par étapes : objet garanti pour le 3e (1.12.1m), mêmes objets pour les ex æquo et fusée réservée au premier (1.13) [PN 2023-04-06], [PN 2023-08-28]. Le critique de Gideon’s Gaming note de son côté que les objets ne s’achètent pas, ce qui renforce la chance, et que les clés s’accumulent sans débouché en fin de partie [Gideon].

**Lecture de l’analyste :** l’habileté pèse sur l’ordre de jeu et la qualité des objets, mais un seul tir de Giga Laser ou un cadeau chanceux peut retourner une partie. Le jeu assume ce mélange, et les rulesets laissent chaque groupe régler le curseur (dés, objets désactivés, modificateurs).

## Mécaniques de rattrapage et d’équilibrage

| Mécanique | Effet | Source |
|---|---|---|
| Ordre de jeu inversé de fait | Le dernier du mini-jeu joue en dernier et peut attaquer en connaissant les positions | [Guide-Steam] |
| Clés perdues à chaque dégât | Un leader riche devient une cible rentable ; modificateur « Pinata » : toutes les clés tombent à chaque coup | [Namu], [PN 2020-06-25] |
| Pummel Awards | Trophées bonus ; les défis peuvent viser « le moins » (ex. le moins de clés perdues) et être tirés au hasard | [PN 2019-12-19], [PN 2023-12-17] |
| Objets de retournement | Giga Laser (tue d’un coup n’importe où), Défi Arcade (duel pour un trophée), Cadeau (téléportation au coffre possible) | [Fandom] |
| Bots | Ciblent le joueur aux PV les plus bas ; avec le Défi Arcade, ils visent celui qui a le moins de trophées | [Namu], [PN 2024-01-01] |
| Mort | Le joueur réapparaît sur une case cimetière, la plus éloignée des objectifs : c’est une pénalité, pas un rattrapage | [PN 2024-09-25] |

Il n’existe pas de bonus explicite pour le dernier au classement (pas d’étoile cadeau ni de dé amélioré pour les retardataires) dans les sources consultées.

## Interactions directes entre joueurs

- **Sur le plateau :** 15 objets, dont 11 offensifs ou de contrôle (gant, fusil, ruche, aimant, aubergine, portail, boulet de démolition, fusée, bâton d’invocation, Giga Laser, baril nucléaire) et un duel (Défi Arcade). Les cases faucheuse prélèvent PV ou clés au profit de leur propriétaire [Fandom], [Guide-Steam].
- **Dans les mini-jeux :** presque tous permettent de gêner ou d’éliminer les autres (coups de poing, tirs, bombes, vol de cadeaux) [Fandom].
- **Au podium :** combat libre après la remise des prix [Guide-Steam].
- **En équipes :** tir allié désactivé par défaut, activable dans le ruleset [PN 2024-05-19].

## Durée d’une partie et paramètres

Le détail des mesures et la méthode sont dans `04-mini-jeux/durees.md`. En synthèse :

| Configuration | Durée par tour | Partie de 25 tours | Source |
|---|---|---|---|
| Speedrun, 1 humain + 1 bot | 108 s (médiane) | ≈ 45 min (extrapolation) | [SRC] |
| Speedrun, 1 humain + 3 bots | 157 s (médiane) | 62 à 66 min mesurées | [SRC] |
| 8 joueurs en ligne qui commentent (stream) | ≈ 6,8 min | ≈ 2 h 50 (2 h 44 mesurées pour 24 tours) | [YT-VT] |
| 5 joueurs (avis Steam, 2020) | non précisé | « plus d’une heure » ; le joueur conseille de prévoir 1 à 2 h | [Steam-Avis] |

Leviers de durée laissés à l’hôte : nombre de tours (10 à 30 ou illimité), trophées pour gagner, limite de temps par tour, dés minimum et maximum, modificateur « Double Time! » qui double la vitesse du mode plateau [Fandom], [PN 2020-06-25], [PN 2023-08-28].
