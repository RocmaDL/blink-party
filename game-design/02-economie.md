# 02. Économie

Toutes les valeurs sont regroupées dans `apps/server/src/moteur/reglages.json` ; `simulation/reglages.json` en est la copie exacte, pour l’ancienne simulation (un essai du serveur vérifie que les deux disent la même chose). Règles revues le 28 décembre 2026 : `docs/superpowers/specs/2026-12-28-retours-soiree.md` fait foi. Ce sont des **valeurs de départ à valider à la partie de test**. La mesure repère les dérives grossières ; elle ne fixe pas un équilibre fin, car les bots ne jouent pas comme des gens. Ce document décrit l’ancien plateau, le Potager de Saturne de 78 cases (`05b-plateau-potager-saturne.md`), événements et attractions compris. **Les parties normales se jouent sur deux plateaux plus courts : leurs mesures sont dans `05c-deux-plateaux.md`.** Les valeurs ci-dessous sont communes aux trois.

**Trois sources de chiffres.** « Mesure du 28 décembre » vaut pour le jeu d’aujourd’hui. « Mesure dans le vrai moteur » date du 22 décembre : achat d’office, prix par joueur, plateau ouvert d’un coup. Les tableaux de la partie « Ancienne simulation » datent d’avant la Clairière et les attractions : ils servent à comparer des leviers, pas à prévoir une partie.

## Valeurs retenues

| Élément | Valeur | Remarque |
| --- | --- | --- |
| Pièces de départ (`pieces_depart`) | 0 | Décision du 19 décembre 2026 : tout se gagne en jouant ; le joueur à 0 pièce n’a rien à acheter à la Station (la fenêtre ne s’ouvre pas ; message « Rien à ta portée pour l’instant. »). |
| Prix du Blink (`prix_blink_paliers`, `prix_blink_portee`) | 20 pièces, puis 30, puis 40 à partir du troisième acheté | Le même prix pour toute la table, quelle que soit la longueur de la partie (voir « Prix du Blink »). |
| Premier Blink | Case P11 (`blink.initial` dans la simulation) | Décision du 21 décembre 2026 ; auparavant tiré au hasard. Chaque achat le déplace tout de suite sur une case Bleue, à 5 cases au moins devant chaque joueur (`03-cases.md`). |
| Case Bleue (`cases.bleue`) | +4 pièces | |
| Case Rouge (`cases.rouge`) | −2 pièces (jamais sous 0) | |
| Case Cadeau | 1 objet au hasard parmi les objets gratuits ; si l’inventaire est plein, +3 pièces (`cases.cadeau_pieces_si_plein`) | |
| Le Grand Tournesol (`attractions.tournesol.prix`) | 5 pièces pour le tourner | Coule dans la Citerne |
| La Citerne (`attractions.citerne`) | 10 au départ, 5 après l’avoir vidée, 40 au plus | Reçoit les pièces perdues sur le plateau |
| La Serre et les Pousses (`objets.graine.prix`, `attractions.pousses`) | Graine à 5 ; péage de 3, puis 5, puis 8 à chaque tour de table ; 2 Pousses par joueur, 1 dès 5 joueurs | Seulement au Potager de 29 cases. Sur l’ancien plateau, le péage reste à 5 |
| La Lunette (`attractions.lunette.prix`) | 10 | Coule dans la Citerne |
| La Pie (`attractions.pie`) | 5 pièces volées gratuitement ; un Blink coûte le prochain prix du voleur + 10 | |
| La Cueillette (`attractions.cueillette`) | 6 pommes dont une véreuse, 3 pièces la pomme | |
| Le duel de dés (`attractions.duel.mise`) | 5 | |
| Les paris sur le dé des autres (`paris`) | De 1 pièce à tout : +1 par tranche de 5, la mise, ou 5 fois la mise | Voir « Paris sur le dé ». |
| Le Crépuscule (`attractions.crepuscule`) | Les deux derniers tours (le dernier seul en 6 tours), montants doublés | Bleues, rouges, péages, duels |
| Événements Chaos | voir `03-cases.md` | |
| Événements du plateau (`evenements`) | Un tous les 2 tours, une fois le Chaos ouvert | Voir « Événements du plateau ». |
| Station | 3, 6 puis 9 objets au fil de la partie, 2 exemplaires chacun, 3 achats par passage, prix de 11 à 22 pièces (`04-objets-et-boutique.md`) | 6 Stations sur 78 cases. On y achète aussi en passant devant, une fois par tour. |
| Inventaire (`inventaire_max`) | 3 objets | PRD. |
| Dé (`des.faces`) | 1 à 6 | |
| Nombre de tours | De 6 à 12, selon la durée et le nombre de joueurs (`07-regles-generales.md`) | |

### Paris sur le dé

Pendant le tour d’un autre, chacun peut parier ses pièces sur le premier dé. Les paris s’ouvrent au quart de la partie.

| Pari | Gain | Série |
| --- | --- | --- |
| « 2 ou plus », dès 5 pièces | 1 pièce par tranche de 5 misées (`sur_tranche`) | la garde |
| « 1, 2, 3 » ou « 4, 5, 6 » | la mise (`moitie_fois`) | l’allonge |
| Le bon chiffre | 5 fois la mise (`chiffre_fois`) | l’allonge |

- Dès la troisième bonne réponse d’affilée (`serie_des`), chaque nouvelle rapporte 3 pièces de plus (`serie_bonus`). Une erreur remet la série à zéro ; ne pas parier la garde.
- Une mise perdue coule dans la Citerne. À 0 pièce, une mise de 1 est offerte.
- **D’avance** : l’onglet « Paris » liste les prochains dés de la manche et de la suivante. Un pari simple rapporte comme ci-dessus. Un **combiné** de 2 à 4 dés demande que tout soit juste : les gains se multiplient, mise de 10 au plus, 80 pièces gagnées au plus. La mise part tout de suite ; elle est rendue si l’on annule ou si le dé n’a pas lieu (`packages/shared/src/paris.ts`).
- Un bot ne parie pas. `paris.actif: false` coupe les paris et l’attente du dé.
- Conception, cas particuliers et simulations : `docs/superpowers/specs/2026-12-23-paris-sur-le-de.md`.

### Prix du Blink

**La règle, en une phrase : « Plus la table achète de Blinks, plus le suivant coûte cher. »** Le prix est le même pour tous et affiché partout (demande de Rocma, 28 décembre 2026).

- L’achat est au choix : qui passe sur le Blink avec assez de pièces le prend ou le laisse, un seul par tour. Un bot l’achète, un absent non.
- 20 pièces pour le premier Blink acheté dans la partie, 30 pour le deuxième, 40 ensuite (`apps/server/src/moteur/blink-moteur.ts`).
- Seuls les achats comptent. Un Blink volé, offert, perdu ou filant ne change pas le prix.
- Un joueur qui a 4 Blinks passe sur le Blink sans le prendre (`BLINKS_MAX`), et ne peut pas en voler un de plus.
- Aucune bourse ne descend sous 0 : l’achat est refusé dès qu’il manque une pièce (`apps/server/tests/jamais-negatif.test.ts`).

### Récompenses de mini-jeu par rang

Pièces données par le moteur selon le classement rendu par le mini-jeu (`gains_mini_jeu_par_rang`). Tout le monde gagne quelque chose (leçon R8 de `analyses/super-mario-party-jamboree/14-enseignements-pour-blink-party.md`). Une fois la boutique ouverte, le gagnant reçoit en plus un objet gratuit à choisir parmi 3 (`mini_jeu.objet_gratuit_gagnant`).

| Joueurs | 1er | 2e | 3e | 4e | 5e | 6e | 7e | 8e | Moyenne par joueur |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 3 | 15 | 9 | 4 | | | | | | 9,3 |
| 4 | 15 | 11 | 8 | 4 | | | | | 9,5 |
| 5 | 15 | 12 | 10 | 7 | 4 | | | | 9,6 |
| 6 | 15 | 13 | 10 | 8 | 6 | 4 | | | 9,3 |
| 7 | 15 | 13 | 11 | 9 | 7 | 6 | 4 | | 9,3 |
| 8 | 15 | 14 | 12 | 10 | 9 | 7 | 6 | 4 | 9,6 |

Ces valeurs sont une table explicite (pas une formule) : elles sont lues telles quelles par le moteur. Moyenne par joueur et par manche : 9,3 à 9,6 pièces, soit près de la moitié d’un premier Blink.

### Revenu moyen

Mesure de la simulation du 22 décembre 2026 (1 500 parties par ligne) : **99 à 101 pièces gagnées par joueur en 8 tours**, 149 à 152 en 12 tours. Les gains de mini-jeu en font la plus grande part (9,3 à 9,6 par tour) ; le reste vient des cases Bleues, des événements Chaos, des vols, du rattrapage et des événements du plateau (2 à 4 pièces par joueur en 8 tours). En 8 tours, 15 à 26 % des pièces gagnées partent en Blinks et 17 à 25 % en objets.

## Événements du plateau

**La règle, en une phrase : tous les deux tours, juste avant le premier joueur, une nouvelle tombe sur le Potager et change le tour qui commence.** Elle répond à la demande de Rocma du 22 décembre 2026. Le catalogue complet, le tirage et la mise en scène sont dans `docs/superpowers/specs/2026-12-22-evenements-aleatoires.md`.

| Événement | Ce qu’il change | Poids | Montant |
| --- | --- | --- | --- |
| Panier garni | Un objet pour chacun ; 3 pièces si l’inventaire est plein | 10 | 3 |
| Grand départ | Les trois navettes sont à quai | 10 | |
| Blink en promotion | Le Blink coûte moins cher pour tous | 8 | −8 |
| Jour de trêve | Les cases rouges deviennent bleues | 8 | +4 |
| Floraison | S’arrêter dans un quartier rapporte plus | 10 | +4 |
| Colis perdu | Pour le premier qui passe dessus | 10 | +8 |
| Grand arrosage | Annoncé un tour avant ; sur place on perd, ailleurs on gagne | 10 | −5 / +2 |
| Vent dans le dos | Un second dé pour le tiers des joueurs le moins bien classés | 10 | |
| La citrouille géante | Partager, ou tout prendre si l’on est seul à oser | 10 | 3 ou 8 |
| Le Blink déménage | Un vote choisit son nouveau quartier | 8 | |
| Un dé pour tous | Le même dé pour toute la table, jamais un 1 | 8 | 2 à 6 cases |

- Rien au premier ni au dernier tour, jamais deux fois le même dans une partie, un seul à la fois. Depuis le 28 décembre, ils attendent l’ouverture du Chaos : une partie en compte un ou deux.
- Aucun événement ne donne ni ne prend de Blink, et une perte s’arrête à 0 pièce. Dès qu’un joueur a 3 Blinks (`blinks_max_pour_aide`), la promotion et le déménagement ne sont plus tirés.
- Chacun se coupe seul (`evenements.liste.<id>.actif`), et tous ensemble avec `evenements.actif`.
- Un plateau dit lesquels lui vont (`evenements` dans son fichier). Le Potager les a tous sauf Grand départ, faute de navettes. Port-Brume en a huit : ni Floraison, ni citrouille, ni Grand arrosage.

**Effet mesuré avant le 28 décembre**, sur les mêmes parties jouées sans puis avec événements (1 500 par ligne) :

| Partie | Joueurs | Événements | Blinks par joueur | Pièces gagnées par joueur | Parties à plus de 4 Blinks | Le plus fort aux mini-jeux gagne | Vainqueur différent | Repère : un seul dé relancé au tour 2 | Repère : les Blinks filants |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 8 tours | 3 | 3 | 0,84 → 0,83 | 96 → 100 | 0 % → 0 % | 52 % → 51 % | 31 % | 29 % | 38 % |
| 8 tours | 4 | 3 | 0,75 → 0,74 | 97 → 100 | 0 % → 0 % | 45 % → 41 % | 43 % | 37 % | 51 % |
| 8 tours | 6 | 3 | 0,59 → 0,59 | 97 → 99 | 0 % → 0 % | 33 % → 35 % | 53 % | 45 % | 66 % |
| 8 tours | 8 | 3 | 0,50 → 0,49 | 99 → 101 | 0 % → 0 % | 29 % → 27 % | 56 % | 46 % | 72 % |
| 12 tours | 3 | 5 | 0,96 → 1,01 | 144 → 149 | 0 % → 0 % | 56 % → 55 % | 35 % | 33 % | 38 % |
| 12 tours | 4 | 5 | 0,93 → 0,94 | 146 → 150 | 0 % → 0 % | 48 % → 47 % | 48 % | 40 % | 48 % |
| 12 tours | 6 | 5 | 0,79 → 0,80 | 146 → 150 | 0 % → 0 % | 33 % → 34 % | 56 % | 48 % | 64 % |
| 12 tours | 8 | 5 | 0,69 → 0,70 | 148 → 152 | 0 % → 0 % | 31 % → 30 % | 63 % | 52 % | 68 % |

« Vainqueur différent » se lit avec ses deux repères. Relancer un seul dé au tour 2 change déjà le vainqueur dans 29 à 46 % des parties de 8 tours, parce que tout le hasard qui suit se décale. Les trois événements d’une partie de 8 tours ajoutent 2 à 10 points à ce repère, et changent moins souvent le vainqueur que les Blinks filants. Le joueur le plus fort aux mini-jeux gagne aussi souvent, à quatre points près dans un sens ou dans l’autre.

Un tour à événement est plus long. Dans le vrai moteur joué par des bots (60 minutes, 20 parties par effectif), l’annonce du tour passe de 13 s à 21 à 23 s quand un événement tombe ; en moyenne sur la partie, un tour de plateau s’allonge de 4 à 7 s. Les bots répondent tout de suite : à la citrouille et au vote, de vrais joueurs prennent le temps qu’ils veulent.

## Rattrapage

Chaque mécanisme est **plafonné et annoncé à l’écran**. Il ne s’active que si l’écart entre le premier et le dernier est d’**au moins 1 Blink** (`condition_ecart_blinks`).

| Qui | Combien | Effet |
| --- | --- | --- |
| Les ⌈N/4⌉ derniers du classement (1 joueur à 3 ou 4, 2 à 5 ou 8) | | |
| Station | −30 % (arrondi au supérieur, minimum 1) | Insigne « rattrapage » visible à la télé. |
| Mini-jeu | +2 pièces de prime, quel que soit le rang | Affichée avec les récompenses. |
| Chaos | Poids des événements favorables ×1,4, défavorables ×0,6 | Annoncé dans la règle, pas à chaque tirage. |
| Plafond | 6 pièces de valeur par manche et par joueur (`plafond_pieces_par_tour`), Station et prime cumulées | |

Désactivable : préréglage « compétition » (rattrapage coupé). L’ordre de passage est tiré au dé et ne dépend plus du classement : l’ancien « ordre de priorité, le dernier servi en premier » n’existe plus pour les objets ni la Station (`01-boucle-de-tour.md`).

Effet mesuré du rattrapage : la mesure du 18 décembre (écart premier-dernier réduit de 3 à 5 %) portait sur l’ancien plateau et n’a pas été refaite sur le Potager. Le levier reste modeste par construction ; à regarder en test si les derniers décrochent.

## Mesure du 28 décembre

Le jeu d’aujourd’hui, joué par les faux téléphones du simulateur : 400 parties de 60 minutes (80 par effectif) et 200 de 90 minutes (40 par effectif), avec une télé qui répond, sans aucune anomalie relevée. À relancer après tout changement de réglage : `bash outils/lourd.sh npx tsx outils/simulateur/src/equilibre.ts --parties 200 --duree 60`.

**À lire avec prudence.** Les faux joueurs prennent quelques secondes par choix, achètent le Blink neuf fois sur dix quand ils peuvent et laissent le bot de chaque mini-jeu jouer pour eux. Avec 40 ou 80 parties par colonne, un écart de dix points ne veut rien dire.

Partie de 60 minutes :

| Mesure | 3 joueurs | 4 joueurs | 5 joueurs | 6 joueurs | 8 joueurs |
| --- | ---: | ---: | ---: | ---: | ---: |
| Tours de table | 7,0 | 7,0 | 6,0 | 6,0 | 6,0 |
| Durée de la partie (min) | 46,6 | 52,7 | 51,3 | 56,1 | 66,6 |
| Tour de table, plateau seul | 99 s | 122 s | 149 s | 172 s | 219 s |
| Blinks achetés, par partie | 2,1 | 2,1 | 1,7 | 1,7 | 1,8 |
| Joueurs sans Blink, avant bonus | 40,0 % | 55,0 % | 67,8 % | 73,3 % | 77,8 % |
| Joueurs sans Blink, à la fin | 9,2 % | 17,5 % | 30,5 % | 43,8 % | 51,9 % |
| Blinks par joueur, à la fin | 1,7 | 1,3 | 0,9 | 0,8 | 0,6 |
| Les Blinks filants changent le vainqueur | 17,5 % | 20,0 % | 46,3 % | 33,8 % | 48,8 % |
| Pièces par joueur, à la fin | 61,4 | 64,7 | 54,1 | 62,2 | 66,2 |

Partie de 90 minutes, celle qui est proposée par défaut :

| Mesure | 3 joueurs | 4 joueurs | 5 joueurs | 6 joueurs | 8 joueurs |
| --- | ---: | ---: | ---: | ---: | ---: |
| Tours de table | 11,0 | 10,0 | 10,0 | 9,0 | 8,0 |
| Durée de la partie (min) | 69,0 | 72,5 | 81,4 | 81,6 | 87,8 |
| Tour de table, plateau seul | 95 s | 119 s | 141 s | 168 s | 216 s |
| Blinks achetés, par partie | 3,9 | 3,2 | 3,3 | 3,2 | 2,8 |
| Joueurs sans Blink, avant bonus | 17,5 % | 31,2 % | 45,5 % | 53,8 % | 69,1 % |
| Joueurs sans Blink, à la fin | 5,0 % | 13,1 % | 23,5 % | 27,5 % | 45,9 % |
| Blinks par joueur, à la fin | 2,3 | 1,6 | 1,3 | 1,0 | 0,7 |
| Les Blinks filants changent le vainqueur | 17,5 % | 22,5 % | 32,5 % | 30,0 % | 55,0 % |
| Pièces par joueur, à la fin | 79,6 | 87,6 | 93,4 | 96,7 | 76,2 |

Partie de 120 minutes (100 parties, 20 par effectif) :

| Mesure | 3 joueurs | 4 joueurs | 5 joueurs | 6 joueurs | 8 joueurs |
| --- | ---: | ---: | ---: | ---: | ---: |
| Tours de table | 12,0 | 12,0 | 12,0 | 12,0 | 11,0 |
| Durée de la partie (min) | 75,7 | 85,1 | 95,7 | 104,2 | 114,5 |
| Blinks achetés, par partie | 3,8 | 4,4 | 4,4 | 5,0 | 4,7 |
| Joueurs sans Blink, à la fin | 1,7 % | 8,8 % | 17,0 % | 19,2 % | 31,9 % |

Ce qu’il faut en retenir :

- **On achète peu de Blinks en 60 minutes** : 1,9 par partie en moyenne, contre 3,3 en 90 minutes. Dans les deux cas, il reste en moyenne à chacun de quoi en payer un. Les occasions sont rares : en 60 minutes, un pion passe sur le Blink 3,8 fois par partie à 4 joueurs et 2,9 fois à 6 (20 parties chacun), dont 1,4 fois sans avoir assez de pièces.
- **À 8 joueurs, les Blinks filants décident une partie sur deux**, en 60 comme en 90 minutes. L’ancienne cible était d’une partie sur trois au plus : elle tient à 3, 4 et 6 joueurs, à peu près, et à 5 joueurs en 90 minutes seulement.
- **Les paris déplacent beaucoup de pièces sans en créer** : 37 à 38 % des pièces gagnées, 66 à 68 % des pièces perdues ou payées, un bilan proche de zéro. Leur part monte avec le nombre de joueurs : en 60 minutes, 22 % des gains à 3 joueurs, 44 % à 8. Un combiné perd en moyenne 1,0 à 1,3 pièce. Les mini-jeux donnent 42 à 44 % des pièces gagnées.
- **Le Chaos** tombe 2,4 à 2,5 fois par partie dans les deux formats, avec 49 à 51 % de mauvais tirages. Il pèse 3 à 4 % des pièces gagnées et 5 à 6 % des pièces perdues.
- **Durée** : à 8 joueurs, une partie de 60 minutes en dure 67, une de 90 en dure 88. À 3 joueurs, 47 et 69. Le plafond de 12 tours écourte les longues parties à peu de joueurs : à 3, choisir 120 minutes au lieu de 90 n’ajoute que 7 minutes. Les faux joueurs choisissent en quelques secondes : la durée avec de vraies personnes reste à mesurer.
- **Ordre de passage** : sur les 600 parties, celui qui joue en premier en gagne 149, contre 129 attendues au hasard ; le dernier en gagne 110. Soit 25 % et 18 %, pour 21,5 % attendus. Un léger avantage au premier est probable, mais aucun effectif pris seul ne le montre.

## Mesure dans le vrai moteur (22 décembre 2026, anciennes règles)

`apps/server/outils/equilibre.ts` fait jouer de vraies parties du moteur par ses bots, avec une horloge simulée : 300 parties par effectif le 22 décembre 2026 (900 à 8 joueurs pour la partie de 90 minutes). À relancer après tout changement de réglage : `cd apps/server ; npx tsx outils/equilibre.ts --duree 90`.

**À lire avec prudence.** Les bots répondent plus vite que des gens, ne s’allient pas et ne se vengent pas. Les durées de partie sont donc des minimums. Avec 300 parties, un écart de deux ou trois points ne veut rien dire.

### Partie de 90 minutes, celle qui est proposée par défaut

| Mesure | 3 joueurs | 4 joueurs | 6 joueurs | 8 joueurs |
| --- | ---: | ---: | ---: | ---: |
| Tours de table | 11,0 | 10,0 | 9,0 | 8,0 |
| Durée de la partie, avec des bots (min) | 84,0 | 80,9 | 81,4 | 78,2 |
| Blinks par joueur, avant bonus | 1,03 | 0,84 | 0,54 | 0,48 |
| Joueurs sans Blink, avant bonus | 18,4 % | 26,2 % | 48,9 % | 55,7 % |
| Blinks par joueur, à la fin | 1,70 | 1,58 | 1,18 | 1,08 |
| Joueurs sans Blink, à la fin | 6,1 % | 5,3 % | 14,7 % | 19,5 % |
| Le plus de Blinks vu | 3 | 3 | 3 | 3 |
| Le premier achat de la partie, au tour | 5,0 | 4,4 | 4,4 | 3,3 |
| Blinks filants, par partie | 2,0 | 3,0 | 3,9 | 4,8 |
| Les Blinks filants changent le vainqueur | 24,0 % | 21,7 % | 31,7 % | 34,0 % |
| Blinks volés, par partie | 0,4 | 0,6 | 1,0 | 1,7 |
| Écart entre premier et dernier, en Blinks | 1,39 | 1,48 | 1,74 | 2,12 |
| Pièces par joueur, à la fin | 85,4 | 82,9 | 79,0 | 73,9 |
| Tours avec de quoi payer son Blink | 50,1 % | 48,2 % | 50,3 % | 62,8 % |
| Tours avec un choix de route | 65,4 % | 64,7 % | 64,9 % | 64,7 % |
| Tours avec une rencontre | 49,1 % | 51,3 % | 54,2 % | 57,8 % |
| Tours avec un objet joué | 28,9 % | 26,3 % | 23,1 % | 20,7 % |
| Tour d’un joueur, en moyenne | 23,4 s | 23,2 s | 22,9 s | 22,9 s |
| Tour de table, plateau seul | 88,9 s | 111,3 s | 156,6 s | 202,3 s |

### Ce que font les attractions, en 90 minutes

Mesuré sur l’ancien plateau, où une Pousse coûte toujours 5 pièces. Pour les Pousses qui grandissent : `05c-deux-plateaux.md`.

| Mesure | 3 joueurs | 4 joueurs | 6 joueurs | 8 joueurs |
| --- | ---: | ---: | ---: | ---: |
| Attraction atteinte, part des tours | 22,2 % | 22,7 % | 22,3 % | 22,4 % |
| Péage payé, part des tours | 3,0 % | 3,5 % | 4,9 % | 5,2 % |
| Duel, part des tours | 5,6 % | 8,8 % | 14,6 % | 20,5 % |
| Pousses plantées, par partie | 1,6 | 1,8 | 2,5 | 2,9 |
| Péages, par partie | 1,0 | 1,5 | 2,8 | 3,5 |
| Lunette, par partie | 1,6 | 2,1 | 2,9 | 3,4 |
| Pie, par partie | 1,3 | 1,6 | 2,2 | 2,8 |
| Cueillette, par partie | 1,0 | 1,3 | 1,4 | 1,3 |
| Paniers perdus à la Cueillette | 49,5 % | 52,4 % | 51,2 % | 51,1 % |
| Citerne vidée, par partie | 0,9 | 1,0 | 1,3 | 1,5 |
| Pièces prises dans la Citerne | 21,3 | 23,1 | 23,4 | 25,0 |

### Avant et après, à nombre de tours presque égal

Avant : carte de 55 cases, ni Clairière ni attractions, deux Blinks filants cumulables, partie de 60 minutes d’alors (11, 10, 9 et 8 tours).

| Mesure | 3 joueurs | 4 joueurs | 6 joueurs | 8 joueurs |
| --- | ---: | ---: | ---: | ---: |
| Tours de table | 11,0 | 10,0 | 9,0 | 8,0 |
| Blinks par joueur, avant bonus | 1,16 | 0,91 | 0,64 | 0,46 |
| Joueurs sans Blink, avant bonus | 11,6 % | 23,3 % | 40,4 % | 55,2 % |
| Blinks par joueur, à la fin | 1,83 | 1,41 | 0,97 | 0,71 |
| Joueurs sans Blink, à la fin | 4,9 % | 12,0 % | 26,7 % | 41,4 % |
| Le plus de Blinks vu | 4 | 4 | 4 | 3 |
| Blinks volés, par partie | 0,3 | 0,4 | 0,9 | 1,0 |
| Écart entre premier et dernier, en Blinks | 1,80 | 1,87 | 1,98 | 1,84 |
| Pièces par joueur, à la fin | 76,1 | 74,6 | 74,2 | 71,4 |
| Tours avec de quoi payer son Blink | 45,8 % | 46,2 % | 48,2 % | 49,4 % |
| Tours avec un choix de route | 43,0 % | 43,0 % | 42,9 % | 42,8 % |
| Tours avec une rencontre | 27,3 % | 26,6 % | 25,0 % | 23,4 % |
| Tours avec un objet joué | 24,9 % | 22,3 % | 19,3 % | 16,8 % |
| Tour d’un joueur, en moyenne | 19,6 s | 19,3 s | 18,9 s | 18,5 s |
| Tour de table, plateau seul | 76,4 s | 94,4 s | 131,1 s | 165,3 s |

Même carte et mêmes règles qu’aujourd’hui en 90 minutes, **attractions coupées** :

| Mesure | 3 joueurs | 4 joueurs | 6 joueurs | 8 joueurs |
| --- | ---: | ---: | ---: | ---: |
| Blinks par joueur, avant bonus | 1,17 | 0,98 | 0,67 | 0,59 |
| Joueurs sans Blink, avant bonus | 10,1 % | 15,4 % | 36,9 % | 46,6 % |
| Blinks par joueur, à la fin | 1,84 | 1,71 | 1,30 | 1,16 |
| Joueurs sans Blink, à la fin | 3,4 % | 3,2 % | 10,4 % | 17,7 % |
| Blinks volés, par partie | 0,1 | 0,1 | 0,3 | 0,4 |
| Écart entre premier et dernier, en Blinks | 1,42 | 1,48 | 1,72 | 2,22 |
| Pièces par joueur, à la fin | 76,4 | 74,7 | 74,5 | 73,1 |
| Tours avec de quoi payer son Blink | 45,4 % | 44,9 % | 46,6 % | 62,3 % |
| Tours avec un choix de route | 66,0 % | 65,4 % | 66,0 % | 65,1 % |
| Tours avec une rencontre | 24,3 % | 22,8 % | 21,3 % | 21,0 % |
| Tours avec un objet joué | 25,2 % | 22,6 % | 19,5 % | 17,5 % |
| Tour d’un joueur, en moyenne | 19,9 s | 19,4 s | 19,0 s | 18,7 s |
| Tour de table, plateau seul | 77,1 s | 95,0 s | 132,0 s | 167,8 s |

### Parties de 60 et de 120 minutes

60 minutes :

| Mesure | 3 joueurs | 4 joueurs | 6 joueurs | 8 joueurs |
| --- | ---: | ---: | ---: | ---: |
| Tours de table | 7,0 | 6,0 | 6,0 | 5,0 |
| Durée de la partie, avec des bots (min) | 54,3 | 49,5 | 55,0 | 49,9 |
| Blinks par joueur, avant bonus | 0,76 | 0,54 | 0,39 | 0,25 |
| Joueurs sans Blink, avant bonus | 33,8 % | 48,8 % | 62,8 % | 75,8 % |
| Blinks par joueur, à la fin | 1,43 | 1,26 | 1,02 | 0,81 |
| Joueurs sans Blink, à la fin | 10,3 % | 12,1 % | 21,7 % | 34,8 % |
| Le plus de Blinks vu | 3 | 3 | 3 | 3 |
| Le premier achat de la partie, au tour | 3,7 | 3,5 | 3,3 | 3,2 |
| Blinks filants, par partie | 2,0 | 2,9 | 3,8 | 4,5 |
| Les Blinks filants changent le vainqueur | 22,0 % | 20,0 % | 34,0 % | 31,0 % |

120 minutes :

| Mesure | 3 joueurs | 4 joueurs | 6 joueurs | 8 joueurs |
| --- | ---: | ---: | ---: | ---: |
| Tours de table | 15,0 | 14,0 | 12,0 | 11,0 |
| Durée de la partie, avec des bots (min) | 113,5 | 112,0 | 107,2 | 106,5 |
| Blinks par joueur, avant bonus | 1,28 | 1,06 | 0,69 | 0,60 |
| Joueurs sans Blink, avant bonus | 9,2 % | 16,7 % | 35,9 % | 44,8 % |
| Blinks par joueur, à la fin | 1,95 | 1,81 | 1,34 | 1,20 |
| Joueurs sans Blink, à la fin | 2,6 % | 2,8 % | 10,2 % | 13,8 % |
| Le plus de Blinks vu | 4 | 3 | 3 | 3 |
| Le premier achat de la partie, au tour | 6,3 | 5,9 | 5,6 | 4,2 |
| Blinks filants, par partie | 2,0 | 3,0 | 3,9 | 4,8 |
| Les Blinks filants changent le vainqueur | 29,0 % | 25,7 % | 31,7 % | 28,7 % |

### Lecture

- **Le plateau fait bien plus choisir.** Environ un tour sur deux apporte une rencontre, contre un sur quatre avant, et deux tours sur trois un choix de route, contre quatre sur dix.
- **Moins de joueurs finissent sans Blink à partir de 4** : 12,0 → 5,3 % à 4 joueurs, 26,7 → 14,7 % à 6, 41,4 → 19,5 % à 8 (4,9 → 6,1 % à 3). Le progrès vient de la règle des Blinks filants (un par joueur, plus nombreux quand on est nombreux), pas des attractions. Personne ne dépasse 4 Blinks.
- **Les attractions ont un coût : on achète moins.** Avant bonus, elles font passer les joueurs sans Blink de 15,4 à 26,2 % à 4 joueurs, de 36,9 à 48,9 % à 6 et de 46,6 à 55,7 % à 8. La Lunette, qui éloigne le Blink de celui qui allait le prendre, en est la principale cause ; à 15 ou 20 pièces au lieu de 10, le résultat ne bouge pas.
- **À 8 joueurs, 20 pièces au lieu de 30.** À 30, en 8 tours, on mesurait 0,38 Blink par joueur avant bonus, 23 % de joueurs sans Blink à la fin, et un vainqueur changé par les Blinks filants dans 47 % des parties.
- **Le péage est à 5 pièces.** Une Pousse rapporte en moyenne 4,5, 6,0, 8,4 et 8,6 pièces à 3, 4, 6 et 8 joueurs ; avec un péage de 3, elle en rapportait 2,6, 4,2, 4,9 et 5,5, donc souvent moins que les 5 pièces de la Graine.
- **60 minutes à 8 joueurs est trop court** : 5 tours, et plus d’un tiers des joueurs sans Blink malgré les bonus.

## Ancienne simulation

> **Remplacée le 22 décembre 2026 par `apps/server/outils/equilibre.ts`.** `simuler.py` réécrivait les règles à part ; il ne connaît ni la Clairière, ni les attractions, ni les duels, ni le Crépuscule. Ses résultats portent sur la carte de 55 cases, sauf mention contraire. Le relancer aujourd’hui mêle la nouvelle carte et les nouveaux prix (20, 30, 40 pour toute la table) aux anciennes règles : il tourne, mais ses chiffres ne valent pas pour le jeu, et il remplace `resultats.json` et `resultats.txt`, qui gardent les mesures du 22 décembre.

Fichiers : `simulation/simuler.py` (Python 3, aucune dépendance), `simulation/reglages.json`, résultats dans `simulation/resultats.json` et `simulation/resultats.txt` (daté, avec sa configuration).

Commande : `python3 -I simulation/simuler.py 1500` (environ quatre minutes pour 20 configurations et la comparaison sans et avec événements).

**Ce qui est simulé.** Le Potager de Saturne à 55 cases, tour par tour : chaque joueur utilise un objet avec une probabilité de 65 % à son tour, lance le dé, choisit sa route (il vise le Blink s’il a de quoi payer son prix, préfère les cases Bleues et Cadeau), achète d’office le Blink en le traversant, puis le Blink est déplacé tout de suite. Il fait halte à la première Station du tour s’il peut y acheter quelque chose. Le mini-jeu suit le passage de tous les joueurs : le rang vient d’un tirage biaisé par une compétence individuelle (écart-type 0,5). Sont simulés : les 9 objets, les 14 événements Chaos, les 11 événements du plateau, la case Vol de Blink et sa consolation, les pièges, le rattrapage, l’objet gratuit du gagnant (tirage au hasard, le choix parmi 3 n’est pas simulé), le premier Blink sur P11, et les **12 catégories de Blinks filants** de `06-bonus-de-fin.md`, dont 2 tirées.

### Résultats du 22 décembre 2026 : Blinks en fin de partie, bonus compris

1 500 parties par ligne. « Meilleur » désigne le joueur qui a le plus de Blinks à la fin de chaque partie.

| Partie | Joueurs | Tours | Meilleur : médiane | Meilleur : 99e centile | Meilleur à 4 ou plus | Meilleur à 5 ou plus | Joueurs à 0 Blink | 1er achat (tour moyen) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 8 tours | 3 | 8 | 2 | 4 | 3,9 % | 0,00 % | 11 % | 5,3 (au plus tôt 2) |
| 8 tours | 4 | 8 | 2 | 4 | 2,3 % | 0,00 % | 16 % | 5,3 (au plus tôt 3) |
| 8 tours | 6 | 8 | 2 | 3 | 0,7 % | 0,00 % | 28 % | 5,4 (au plus tôt 3) |
| 8 tours | 8 | 8 | 2 | 3 | 0,5 % | 0,00 % | 38 % | 5,4 (au plus tôt 3) |
| 30 min | 3 | 5 | 2 | 4 | 2,2 % | 0,00 % | 20 % | 3,9 (au plus tôt 2) |
| 30 min | 4 | 4 | 2 | 3 | 0,1 % | 0,00 % | 40 % | 3,4 (au plus tôt 2) |
| 30 min | 6 | 4 | 2 | 3 | 0,0 % | 0,00 % | 54 % | 3,4 (au plus tôt 2) |
| 30 min | 8 | 4 | 2 | 3 | 0,1 % | 0,00 % | 61 % | 3,4 (au plus tôt 2) |
| 60 min | 3 | 11 | 3 | 4 | 12,5 % | 0,00 % | 3 % | 5,9 (au plus tôt 2) |
| 60 min | 4 | 10 | 2 | 4 | 6,1 % | 0,00 % | 9 % | 5,9 (au plus tôt 2) |
| 60 min | 6 | 9 | 2 | 4 | 1,2 % | 0,00 % | 22 % | 5,8 (au plus tôt 2) |
| 60 min | 8 | 8 | 2 | 3 | 0,7 % | 0,00 % | 37 % | 5,4 (au plus tôt 3) |
| 90 min | 3 | 18 | 3 | 4 | 22,7 % | 0,33 % | 0 % | 8,0 (au plus tôt 3) |
| 90 min | 4 | 16 | 3 | 4 | 11,6 % | 0,00 % | 2 % | 8,1 (au plus tôt 3) |
| 90 min | 6 | 14 | 2 | 4 | 3,1 % | 0,00 % | 9 % | 8,3 (au plus tôt 3) |
| 90 min | 8 | 12 | 2 | 3 | 0,7 % | 0,00 % | 24 % | 7,7 (au plus tôt 3) |

Avec l’ancienne règle (20 pièces, prix fixe), à 8 tours, sur l’ancien plateau de 64 cases et sans événements, le meilleur dépassait 4 Blinks dans 18,1 % des parties à 3 joueurs, 14,4 % à 4, 10,0 % à 6 et 5,3 % à 8 (1 000 parties par ligne).

**Contrôle dans le vrai moteur**, joué par ses propres bots (8 tours, 200 parties par effectif et par réglage, sans événements → avec) :

| Joueurs | Meilleur : médiane | Meilleur : 99e centile | Meilleur : maximum vu | Parties à plus de 4 Blinks | Joueurs à 0 Blink | 1er achat (tour moyen) |
| --- | --- | --- | --- | --- | --- | --- |
| 3 | 2 → 2 | 4 → 4 | 4 → 4 | 0 → 0 | 11 % → 10 % | 5,3 → 5,2 |
| 4 | 2 → 2 | 3 → 4 | 4 → 4 | 0 → 0 | 16 % → 18 % | 5,3 → 5,3 |
| 6 | 2 → 2 | 3 → 3 | 3 → 3 | 0 → 0 | 32 % → 30 % | 5,5 → 5,4 |
| 8 | 2 → 2 | 3 → 3 | 3 → 4 | 0 → 0 | 42 % → 42 % | 5,4 → 5,4 |

Aucune bourse n’est passée sous 0 dans ces 1 600 parties.

### Autres mesures (mêmes parties simulées)

| Partie | Joueurs | Tours | Blinks par joueur avant bonus | Joueurs à 0 avant bonus | Changements de leader | Objets dépensés | Écart 1er-dernier avant / après bonus | Retournement par le bonus | Pièces non dépensées | Joueurs qui pourraient payer un Blink de plus |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 8 tours | 3 | 8 | 0,82 | 24 % | 1,77 | 17,4 % | 0,72 / 1,67 | 40 % | 50 | 41 % |
| 8 tours | 4 | 8 | 0,74 | 30 % | 2,11 | 19,4 % | 0,98 / 1,76 | 52 % | 52 | 46 % |
| 8 tours | 6 | 8 | 0,58 | 43 % | 2,63 | 22,6 % | 1,07 / 1,91 | 67 % | 53 | 54 % |
| 8 tours | 8 | 8 | 0,50 | 51 % | 3,03 | 25,0 % | 1,08 / 1,85 | 72 % | 54 | 61 % |
| 30 min | 3 | 5 | 0,59 | 43 % | 1,29 | 12,2 % | 0,94 / 1,78 | 42 % | 39 | 60 % |
| 30 min | 4 | 4 | 0,35 | 65 % | 1,33 | 7,5 % | 0,95 / 1,90 | 53 % | 37 | 68 % |
| 30 min | 6 | 4 | 0,26 | 74 % | 1,59 | 8,5 % | 0,95 / 1,76 | 66 % | 38 | 76 % |
| 30 min | 8 | 4 | 0,22 | 78 % | 1,79 | 9,3 % | 0,97 / 1,62 | 75 % | 39 | 80 % |
| 60 min | 3 | 11 | 1,18 | 8 % | 2,26 | 19,4 % | 0,85 / 1,76 | 39 % | 59 | 43 % |
| 60 min | 4 | 10 | 0,96 | 17 % | 2,50 | 21,2 % | 1,04 / 1,82 | 49 % | 58 | 48 % |
| 60 min | 6 | 9 | 0,68 | 36 % | 2,91 | 24,0 % | 1,19 / 1,95 | 64 % | 57 | 55 % |
| 60 min | 8 | 8 | 0,50 | 51 % | 2,93 | 25,1 % | 1,08 / 1,86 | 70 % | 54 | 60 % |
| 90 min | 3 | 18 | 1,58 | 1 % | 3,20 | 20,9 % | 0,84 / 1,67 | 42 % | 78 | 31 % |
| 90 min | 4 | 16 | 1,32 | 5 % | 3,75 | 22,9 % | 1,05 / 1,84 | 51 % | 76 | 39 % |
| 90 min | 6 | 14 | 0,97 | 15 % | 4,05 | 25,9 % | 1,24 / 1,88 | 59 % | 75 | 45 % |
| 90 min | 8 | 12 | 0,70 | 33 % | 4,15 | 27,9 % | 1,23 / 2,04 | 69 % | 71 | 49 % |

### Lecture

- **Plafond** : en 8 tours, 4 Blinks sort dans 0,5 à 4 % des parties et 5 n’est apparu dans aucune. Le seul cas à 5 Blinks est la partie de 90 minutes à 3 joueurs, dans 0,33 % des parties.
- **Joueurs à 0 Blink** : c’est le prix de la règle des 5 cases. En 8 tours, bonus compris, 11 % des joueurs finissent sans Blink à 3 joueurs, 16 % à 4, 28 % à 6 et 38 % à 8. Sur la même carte sans cette distance, ils seraient 7, 8, 12 et 18 % ; avec 3 cases au lieu de 5, 9, 11, 20 et 28 % (800 parties). Dans la partie la plus courte (4 tours, 8 joueurs), ils sont 61 %.
- **Le frein est la distance, pas l’argent.** À la fin d’une partie de 8 tours, il reste 50 à 54 pièces par joueur, et 41 à 61 % des joueurs auraient de quoi payer un Blink de plus. Avec un prix de base de 20 au lieu de 30, les joueurs qui n’achètent aucun Blink passent de 53 à 50 % à 8 joueurs, et de 34 à 28 % à 4 (8 tours, 800 parties).
- **La Station sert davantage** : 17 à 25 % des pièces partent en objets en 8 tours, contre 11 à 13 % quand il fallait s’arrêter sur la case, malgré 11 Stations au lieu de 6. Un joueur ouvre la fenêtre d’achat environ une fois tous les cinq tours.
- **Le revers : les Blinks filants décident souvent.** Avec des Blinks rares, les scores sont serrés. En 8 tours, le bonus change le vainqueur dans 40 % des parties à 3 joueurs, 52 % à 4, 67 % à 6 et 72 % à 8. La cible d’une partie sur trois au plus (`09-reglages-de-test.md`) n’est pas tenue.
- **Joueurs forts** (mesure faite sur l’ancien plateau de 64 cases, sans événements) : avec un écart de compétence triplé et des joueurs qui foncent toujours vers le Blink, 4 Blinks sort dans 3 à 9 % des parties de 8 tours et 5 n’apparaît pas (500 parties).

### Moins de joueurs sans Blink : pistes mesurées, non appliquées

Rien de ce tableau n’est dans le jeu. Il compare des pistes qui respectent les règles de Rocma : jamais plus de 4 Blinks en 8 tours, jamais de Blink juste devant un joueur. Partie de 8 tours, 800 parties par case, à 3 / 4 / 6 / 8 joueurs, en %.

| Piste | Joueurs qui n’achètent aucun Blink | Joueurs à 0 Blink, bonus compris | Meilleur à 4 | Les Blinks filants changent le vainqueur |
| --- | --- | --- | --- | --- |
| **Aujourd’hui** | 25 / 34 / 45 / 53 | 10 / 16 / 28 / 38 | 3,4 / 2,1 / 1,2 / 0,2 | 39 / 52 / 68 / 68 |
| A. Le Blink se pose près d’un joueur qui en a le moins | 22 / 28 / 42 / 52 | 10 / 13 / 25 / 37 | 4,2 / 1,5 / 0,6 / 0,1 | 37 / 52 / 68 / 72 |
| B. Trois Blinks filants au lieu de deux, un par joueur au plus | 25 / 34 / 45 / 53 | 3 / 8 / 20 / 31 | 0,0 / 0,0 / 0,0 / 0,0 | 11 / 28 / 50 / 61 |
| A et B ensemble | 22 / 28 / 42 / 52 | 3 / 7 / 18 / 29 | 0,0 / 0,0 / 0,0 / 0,0 | 10 / 25 / 51 / 65 |
| C. Un second Blink à partir de 6 joueurs | – / – / 34 / 41 | – / – / 19 / 27 | – / – / 1,6 / 1,4 | – / – / 62 / 70 |

- **A et B ensemble** sont la piste conseillée. A déplace le Blink vers les joueurs en retard au lieu du milieu du groupe. B donne un Blink filant de plus, à trois joueurs différents. À 8 joueurs, la part de joueurs sans Blink passe de 38 à 29 %, et à 4 joueurs de 16 à 7 %. Le vainqueur change aussi moins souvent au dernier moment. En échange, plus personne n’atteint 4 Blinks.
- **C** agit sur la cause : à 8, un seul Blink pour toute la table. C’est aussi le chantier le plus lourd (moteur, télé, téléphone), à garder pour après le 31.

### Leviers comparés (8 tours, 500 parties, à 3 / 4 / 6 / 8 joueurs)

Mesure faite sur l’ancien plateau de 64 cases, sans événements : elle sert à comparer les leviers entre eux, pas à prévoir une partie d’aujourd’hui.

| Levier | Meilleur à 4 ou plus (%) | Meilleur à 5 ou plus (%) | Joueurs à 0 Blink (%) | Retournement par le bonus (%) |
| --- | --- | --- | --- | --- |
| Ancienne règle : 20, prix fixe | 55 / 46 / 42 / 37 | 16,8 / 13,8 / 7,4 / 6,6 | 3 / 5 / 8 / 13 | 36 / 45 / 44 / 49 |
| **Règle retenue : 30, puis +30 par Blink** | 5 / 7 / 2 / 1 | 0 | 10 / 12 / 13 / 16 | 31 / 43 / 60 / 66 |
| 30, puis +15 par Blink | 12 / 8 / 5 / 3 | 0 | 8 / 10 / 12 / 16 | 29 / 47 / 58 / 65 |
| 25, puis +25 par Blink | 15 / 9 / 7 / 3 | 0 | 6 / 5 / 9 / 13 | 32 / 48 / 55 / 63 |
| 35, puis +35 par Blink | 2 / 1 / 0 / 0 | 0 | 16 / 16 / 19 / 20 | 37 / 43 / 61 / 69 |
| 40, prix fixe | 7 / 6 / 3 / 3 | 0 / 0,2 / 0 / 0 | 22 / 24 / 28 / 30 | 32 / 50 / 58 / 61 |
| 20 fixe, gains de mini-jeu −30 % | 32 / 29 / 20 / 16 | 6,6 / 5,4 / 3,6 / 2,6 | 7 / 6 / 10 / 15 | 41 / 42 / 52 / 55 |
| 20 fixe, sans Vol de Blink | 55 / 53 / 46 / 49 | 18,2 / 12,4 / 12,4 / 12,2 | 4 / 5 / 10 / 15 | 30 / 38 / 42 / 33 |
| Règle retenue, 1 seule catégorie de bonus | 0 | 0 | 12 / 14 / 17 / 20 | 50 / 56 / 61 / 62 |
| Règle retenue, 1 Blink filant au plus par joueur | 0 | 0 | 8 / 10 / 12 / 15 | 22 / 36 / 54 / 62 |

Deux leçons pour la suite :

- Passer à une seule catégorie de bonus ne réduit plus les renversements, contrairement à ce que montrait l’ancienne règle.
- « 1 Blink filant au plus par joueur » les réduit un peu, mais rend 4 Blinks presque impossible. Cette option n’existe que dans la simulation (`bonus_fin.un_par_joueur`), pas dans le moteur.

## Limites

- Pas de joueurs humains : pas d’alliances, pas de rancune, pas de vengeance par objet. Les objets ciblés sont sous-estimés dans l’équilibre.
- Les mini-jeux sont tirés au hasard avec une compétence fixe : un joueur très fort remporterait plus. Un classement qui se répète renforce le premier ; le bonus de rattrapage devra être regardé.
- Le Blink est replacé près des joueurs qui en ont le moins (`blink.parmi` = 1), à 5 cases au moins devant chacun : une règle qui rend le jeu plus serré, mais prévisible. Elle peut se remplacer par un tirage au hasard parmi les 2 meilleurs (`blink.parmi` = 2).
- La durée d’une manche n’est pas simulée (formule `18 + 25 × N + 200`) ; le temps réel par joueur et la durée du mini-jeu sont à mesurer en test.
- Quatre éléments du moteur ne sont pas simulés : le choix de l’objet gratuit parmi 3, la durée de la fenêtre d’achat, les arrivées en cours de partie, la déconnexion.
