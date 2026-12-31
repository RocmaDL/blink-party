# 05c. Deux plateaux : ce que disent les mesures

Le Potager (`potager`, 29 cases et la place de départ) et Port-Brume (`port-brume`, 28 cases et la place de départ) se jouent à côté du plateau de 78 cases, rendu au choix sous le nom de Grand Saturne (`potager-saturne`, Rocma, 31/12/2026) : deux plateaux moyens et un grand. Plus bas, « l’ancien plateau » est celui-là. Ce document dit s’ils tiennent leurs promesses, chiffres à l’appui, et comment refaire le calcul. Mesures du 29 décembre 2026. La conception est dans `docs/superpowers/specs/2026-12-29-deux-plateaux-design.md`.

## Résultat

Parties de 90 minutes, soit 10 tours à 4 joueurs et 8 tours à 8. Chaque case donne « 4 joueurs / 8 joueurs ».

| Objectif | Potager | Port-Brume | Ancien plateau, 78 cases |
| --- | --- | --- | --- |
| Au moins 90 % des joueurs bouclent un tour (but fixé à 4) | 99,2 % / 93,1 % : **atteint** | 99,3 % / 93,9 % : **atteint** | 59,8 % / 38,7 % : non |
| Au moins un usage de la mécanique principale par joueur (but fixé à 4) | 1,06 / 0,64 Graine plantée : **atteint de justesse à 4** | 1,65 / 1,31 navette prise : **atteint** | 0,04 Graine et 0,36 navette à 4 : non |
| Aucune place de départ au-dessus de 1,25 fois sa part de victoires | 1,10 / 1,17 : **atteint** | 1,14 / 1,14 : **atteint** | 1,08 / 1,18 : atteint |

**Au Potager, le premier Blink est sur P21, la dernière case de la boucle** (décidé par Rocma le 31/12/2026). Sur P11, celui qui commence gagnait 17,5 % des parties à 8 joueurs au lieu de 12,5 % ; sur P21, 14,7 %, dans le but. Aucune valeur de `reglages.json` essayée ne le corrigeait. Les mesures détaillées du Potager, plus bas, datent d’avant ce changement, sauf la colonne « Sur P21 ».

Deux faits à connaître, même s’ils ne figurent pas dans les objectifs :

- À 4 joueurs, **un joueur sur quatre ne plante aucune Graine** de la partie (25,2 %) ; à 8, quatre sur dix (42,3 %).
- **Le Potager explique plus de choses que l’ancien plateau.** La télé y présente 8,4 notions par partie à 4 joueurs et 8,6 à 8, contre 6,6 et 7,5 avant, et 4,8 et 4,9 à Port-Brume (500 parties, 31/12/2026). L’ancien plateau en contenait davantage, mais on n’en croisait qu’une partie.

## Comment c’est mesuré

`apps/server/outils/equilibre.ts` fait jouer les **bots du serveur** sur le vrai moteur, horloge simulée et hasard à graine fixe. Ils jouent le plateau, les achats, les objets et les attractions ; ils jouent aussi les vrais mini-jeux, mais ne parient pas. Ils regardent le péage avant d’acheter une Graine.

Un second simulateur, `outils/simulateur/src/equilibre.ts`, joue avec de faux téléphones, paris compris. Ses joueurs choisissent presque au hasard et plantent leur Graine huit fois sur dix sans regarder le péage. Il sert ici de contrôle.

**Un tour complet**, c’est franchir la couture de la boucle (de P21 à P00, à pied ou en navette) après être parti de D0. Reculer derrière la couture défait le tour. Une téléportation ou un échange de places ne la franchit pas ; sans les joueurs qui en ont profité, les chiffres ne bougent que de 0,3 point au plus.

**Les marges** sont à 95 %. Pour les parts de victoires, elles valent ± 3,8 points à 4 joueurs et ± 2,9 à 8 sur 500 parties. C’est trop pour juger un écart de 1,25 : sur ses 500 premières parties, le Potager à 8 semblait passer (1,20 pour le premier à jouer) et l’ancien plateau échouer (1,39). Les deux conclusions se sont inversées sur 3 000 parties. Les places de départ se jugent donc sur 3 000 parties au moins.

## Mesures détaillées

3 000 parties par plateau et par taille, graines 501 à 3500, « 4 joueurs / 8 joueurs ».

| | Potager | Port-Brume | Ancien plateau |
| --- | --- | --- | --- |
| Joueurs ayant bouclé un tour | 99,1 ± 0,2 % / 91,9 ± 0,4 % | 99,3 ± 0,2 % / 93,9 ± 0,3 % | 59,8 ± 0,9 % / 38,7 ± 0,8 % |
| Tours complets par joueur | 1,31 / 0,97 | 1,47 / 1,10 | 0,66 / 0,41 |
| Premier tour bouclé, au tour de table | 6,3 / 6,2 | 5,9 / 5,7 | 7,7 / 6,3 |
| Graines plantées, par joueur | 1,04 ± 0,01 / 0,65 ± 0,01 | – | 0,04 / 0,04 |
| Joueurs qui n’en plantent aucune | 25,2 ± 0,8 % / 42,3 ± 0,6 % | – | 96,5 % / 96,1 % |
| Navettes prises, par joueur | – | 1,65 ± 0,02 / 1,31 ± 0,01 | 0,36 / 0,31 |
| Joueurs qui n’en prennent aucune | – | 14,5 ± 0,6 % / 21,7 ± 0,6 % | 68,4 % / 72,3 % |
| Blinks par joueur, avant les bonus | 1,18 / 0,52 | 1,20 / 0,54 | 1,17 / 0,53 |
| Joueurs sans Blink, à la fin | 4,9 % / 34,6 % | 3,9 % / 30,8 % | 3,8 % / 30,2 % |

Les mêmes objectifs sur les 500 parties demandées par le plan (graines 1 à 500) :

| | Potager | Port-Brume | Ancien plateau |
| --- | --- | --- | --- |
| Joueurs ayant bouclé un tour | 99,3 ± 0,4 % / 91,5 ± 0,9 % | 99,6 ± 0,3 % / 93,7 ± 0,8 % | 61,3 ± 2,3 % / 39,0 ± 2,0 % |
| Mécanique principale, par joueur | 1,02 ± 0,03 / 0,64 ± 0,02 | 1,64 ± 0,05 / 1,32 ± 0,03 | 0,03 / 0,04 Graine ; 0,37 / 0,32 navette |
| Plus forte part de victoires, toutes places | 1,14 / 1,23 | 1,06 / 1,15 | 1,09 / 1,39 |

Part de victoires selon la place dans l’ordre de passage. À 8 joueurs, chacun devrait avoir 12,5 % ; à 4, 25 %.

| Place | Potager à 8 (6 000 parties, ± 0,9) | Port-Brume à 8 (3 000, ± 1,2) | Ancien à 8 (3 000, ± 1,2) | Potager à 4 (3 000, ± 1,5) | Port-Brume à 4 (3 000, ± 1,5) | Ancien à 4 (3 000, ± 1,5) |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | **17,5 %** | 14,2 % | 14,8 % | 27,6 % | 28,4 % | 26,9 % |
| 2 | 14,6 % | 12,9 % | 13,0 % | 24,9 % | 25,0 % | 25,3 % |
| 3 | 12,9 % | 12,6 % | 12,9 % | 24,7 % | 23,6 % | 24,2 % |
| 4 | 11,7 % | 12,8 % | 12,0 % | 22,8 % | 23,0 % | 23,6 % |
| 5 | 12,5 % | 12,5 % | 12,8 % | | | |
| 6 | 10,9 % | 11,8 % | 10,9 % | | | |
| 7 | 10,2 % | 11,8 % | 12,1 % | | | |
| 8 | 9,8 % | 11,4 % | 11,6 % | | | |

La colonne « Potager à 8 » réunit deux séries de 3 000 parties : 18,1 % (graines 501 à 3500) puis 16,9 % (3501 à 6500) pour la première place.

### Ce que Rocma voulait garder partout

Boutique, objets, cadeaux, Chaos, duels et Pie sont présents sur les deux plateaux. Fréquences sur 500 parties, « 4 joueurs / 8 joueurs » :

| Par partie | Potager | Port-Brume | Ancien plateau |
| --- | --- | --- | --- |
| Chaos | 1,0 / 1,8 | 1,2 / 1,9 | 2,2 / 4,0 |
| Objets trouvés dans un cadeau | 1,0 / 1,6 | 3,0 / 5,6 | 1,8 / 3,2 |
| Duels | 2,2 / 7,3 | 2,7 / 8,9 | 0,9 / 3,9 |
| Visites à la Pie | 1,2 / 1,9 | 1,2 / 2,7 | 0,8 / 2,5 |
| Tours avec une halte à la Station | 13,6 % / 14,7 % | 16,5 % / 17,1 % | 11,6 % / 12,3 % |

Le Chaos est deux fois plus rare qu’avant, et les duels deux à trois fois plus fréquents.

**Le Blink reposé trop près.** La règle veut au moins 5 cases entre le Blink et le joueur qui le suit. Sur une petite boucle à 8 joueurs, la place manque parfois : la règle cède dans 2,9 % des cas au Potager et 11,2 % à Port-Brume, jamais sur l’ancien plateau. À 4 joueurs, le cas n’existe presque pas (0,0 % et 0,1 %).

## Le Potager à 8 joueurs : pourquoi le premier gagne trop

Sur 1 000 parties, le premier à jouer achète le premier Blink, celui à 20 pièces, dans 33 % des cas ; le dernier, dans 3 %. Ce Blink attendait sur P11, et il partait vers le troisième tour, dès que quelqu’un passe avec 20 pièces : jouer avant les autres suffit souvent. Les Pousses ajoutent un écart plus petit : elles rapportent 4 pièces net au premier et en coûtent 4 au dernier. Gains de mini-jeu, cases et duels ne dépendent pas de la place.

Essais, une valeur à la fois, à 8 joueurs. La référence est à 1,40 ± 0,07.

| Changement | Part du premier, essai (2 000 parties, ± 0,11) | Vérifié sur d’autres graines | Décision |
| --- | ---: | ---: | --- |
| Graine à 4 pièces | 1,38 | | pas d’effet prouvé |
| Graine à 3 pièces | 1,43 | | pas d’effet prouvé |
| Graine gratuite | 1,48 | | pas d’effet prouvé |
| Péages à 3, 4, 6 | 1,48 | | pas d’effet prouvé |
| Péages à 0 (pour comprendre, pas pour jouer) | 1,33 | | les Pousses ne sont pas la cause principale |
| Prime de rattrapage à 5 pièces au lieu de 2 | 1,36 | | pas d’effet prouvé |
| Gains de mini-jeu plus écartés (20 à 2 pièces) | 1,32 | | non prouvé, et toucherait les trois plateaux |
| Blink reposé au hasard parmi 3 places au lieu d’une | 1,37 | | pas d’effet prouvé |
| Pie : supplément de 0 au lieu de 10 | 1,24 | 1,32 ± 0,10 | l’effet a disparu à la vérification |
| Pie : supplément de 5 | | 1,31 ± 0,10 | pas d’effet prouvé |
| Serre de P02 échangée avec P03 | 1,34 | | pas d’effet prouvé (carte) |
| Serre de P02 échangée avec P04 | 1,38 | | pas d’effet prouvé (carte) |
| Premier Blink sur P16 | 1,36 | | pas d’effet prouvé (carte) |
| **Premier Blink sur P17** | 1,15 | **1,25 ± 0,06** (9 000 parties) | progrès réel, but pas assuré (carte) |
| **Premier Blink sur P21** | 1,16 | **1,17 ± 0,07** (6 000 parties) | but atteint, **appliqué** (carte) |

**Ce qui marche : éloigner le premier Blink.** Sur P21, la dernière case de la boucle, le but est atteint, tout juste marge comprise. Explication probable : on met plus de temps à y arriver, donc jouer le premier compte moins. Le prix à payer :

| Potager, 4 joueurs / 8 joueurs | Premier Blink sur P11 (avant) | Sur P17 | Sur P21 (actuel) |
| --- | ---: | ---: | ---: |
| Part du premier à jouer | 1,10 / **1,40** | 1,07 / 1,25 | 1,10 / 1,17 |
| Joueurs ayant bouclé un tour | 99,1 % / 91,9 % | 99,5 % / 93,8 % | 99,2 % / 93,1 % |
| Graines plantées, par joueur | 1,04 / 0,65 | 1,03 / 0,63 | 1,06 / 0,64 |
| Premier achat, au tour | 3,3 / 3,1 | 3,6 / 3,2 | 4,3 / 3,7 |
| Joueurs sans Blink, à la fin | 4,9 % / 34,6 % | 5,2 % / 35,7 % | 6,6 % / 38,0 % |

**C’est le choix de Rocma** : la partie est plus juste à 8, un peu plus de joueurs finissent sans Blink. Il se règle dans `simulation/tracer_plateaux.py` (le « P21 » donné à `composer` pour le Potager), qui réécrit les cartes de `packages/shared` ; recopier ensuite `packages/shared/src/plateaux/*.json` dans `apps/plateau-godot/donnees/`.

D’autres voies existent, non mesurées, car ce sont des règles nouvelles : inverser l’ordre de passage un tour sur deux, ou donner quelques pièces de départ aux derniers.

## Le Potager : pourquoi un joueur sur quatre ne plante rien

Suivi de la Graine à 4 joueurs, 300 parties, par joueur : 3,4 passages devant une Serre, dont 2,7 avec de quoi payer ; 2,3 entrées ; 1,5 achat ; 1,0 plantation. La première Serre est en P02, qu’on dépasse dès le premier lancer, quand personne n’a encore de pièces : au premier passage, un joueur sur trois seulement peut payer. La première plantation arrive au tour 6,4 sur 10.

| Essai, à 4 / 8 joueurs (2 000 parties) | Graines par joueur | Joueurs qui n’en plantent aucune |
| --- | ---: | ---: |
| Graine à 5 pièces (actuel, 3 000 parties) | 1,04 ± 0,01 / 0,65 ± 0,01 | 25,2 % / 42,3 % |
| Graine à 4 pièces | 1,07 ± 0,02 / 0,68 ± 0,01 | 23,7 % / 40,2 % |
| Graine à 3 pièces | 1,09 ± 0,02 / 0,69 ± 0,01 | 22,4 % / 39,1 % |
| Graine gratuite | 1,59 ± 0,02 / 1,01 ± 0,01 | 8,0 % / 18,2 % |
| Serre de P02 échangée avec P03 | 1,05 ± 0,02 / 0,67 ± 0,01 | 24,6 % / 41,4 % |
| Serre de P02 échangée avec P04 | 1,08 ± 0,02 / 0,70 ± 0,01 | 24,9 % / 39,2 % |

Baisser le prix de la Graine aide à peine. La Graine gratuite aide vraiment, mais ce n’est plus la même règle. Le but à 4 joueurs étant atteint, le prix reste à 5.

## Port-Brume sans les événements du jardin

Après ces mesures, Floraison, la citrouille géante et le Grand arrosage ont été réservés au Potager : ils parlent de jardin. Port-Brume garde huit événements. Refait sur les mêmes 3 000 parties, rien ne bouge au-delà des marges : 99,2 % et 93,9 % des joueurs bouclent un tour, 1,66 et 1,31 navette par joueur, 1,13 et 1,07 fois sa part de victoires pour le premier à jouer.

## Contrôle par l’autre simulateur

1 500 parties à 8 joueurs par plateau, paris compris, graines 1001 à 2500 : aucune anomalie relevée. Part de victoires du premier à jouer, à ± 1,9 point environ : 16,0 % au Potager (1,28), 15,0 % à Port-Brume (1,20), 16,4 % sur l’ancien plateau (1,31).

L’avantage du premier s’y retrouve, avec une différence : il existe aussi sur l’ancien plateau. La marge est trop large pour classer les trois. Ce simulateur ne dit donc pas que le Potager est pire que l’ancien ; il confirme seulement que commencer aide, partout, quand on est huit.

## Valeurs retenues

Aucune valeur n’a changé : Graine à 5 pièces, péages de 3, 5 et 8, doublés au Crépuscule, deux Pousses par joueur et une seule à partir de 5 joueurs. Le prix du Blink (20, 30, 40) et les cases bleues, rouges et fermées n’ont pas été essayés : ils sont décidés.

Les mesures de `02-economie.md` portent sur l’ancien plateau. Son péage fixe de 5 pièces y reste valable, mais pas ici : au Potager, une Pousse rapporte en moyenne 13,9 pièces à 4 joueurs et 22,9 à 8, pour 5 pièces de Graine.

## Refaire les mesures

Depuis `apps/server`. Compter environ 25 secondes de calcul pour 500 parties d’une taille, avec quatre processus.

```bash
# Le tableau de résultats : potager, port-brume ou potager-saturne
npx tsx outils/equilibre.ts --plateau potager --joueurs 4,8 --parties 3000 --graine 501 --fils 4 --pieces

# Essayer une valeur sans toucher aux fichiers
npx tsx outils/equilibre.ts --plateau potager --joueurs 8 --parties 3000 --graine 501 --fils 4 --regler objets.graine.prix=4
npx tsx outils/equilibre.ts --plateau potager --joueurs 8 --parties 3000 --graine 501 --fils 4 --regler attractions.pousses.stades.2=6

# Essayer une carte : copier potager.json ailleurs, changer « premierBlink » ou un type, donner le chemin
npx tsx outils/equilibre.ts --plateau /tmp/essai.json --joueurs 8 --parties 3000 --graine 501 --fils 4
```

L’autre simulateur, depuis la racine : `npx tsx outils/simulateur/src/equilibre.ts --plateau potager --parties 1500 --joueurs 8 --duree 90 --graine 1001`.

Deux règles pour ne pas se tromper. Juger une place de départ sur 3 000 parties au moins. Et quand un essai paraît bon parmi plusieurs, le refaire sur des graines nouvelles : sur les trois meilleurs de la première série, P21 a tenu, P17 a perdu une partie de son avance et le supplément de la Pie n’a plus rien donné.

`apps/server/tests/equilibre.test.ts` rejoue une partie à graine fixe par plateau, recompte les tours, les Graines et les navettes par un autre chemin, et compare.
