# 02. Économie

Toutes les valeurs sont regroupées dans `apps/server/src/moteur/reglages.json` (moteur) ; `simulation/reglages.json` en est la copie utilisée par la simulation. Ce sont des **valeurs de départ à valider à la partie de test** ; la simulation sert à repérer les dérives grossières, pas à fixer un équilibre fin (joueurs simulés = heuristiques simples, pas des humains). Ce document décrit le Potager de Saturne (64 cases, `05b-plateau-potager-saturne.md`) ; l’ancienne économie du plateau « Anneau et navettes » (+3 / −3, gains de 8 à 2, prix du Blink variable) est abandonnée.

## Valeurs retenues

| Élément | Valeur | Remarque |
| --- | --- | --- |
| Pièces de départ (`pieces_depart`) | 0 | Décision du 19 décembre 2026 : tout se gagne en jouant ; le joueur à 0 pièce n’a rien à acheter à la Station (la fenêtre ne s’ouvre pas ; message « Rien à ta portée pour l’instant. »). |
| Prix du Blink (`prix_blink`) | 20, fixe | `prix_blink_par_tours` est vide : le prix ne dépend plus du nombre de tours ni du nombre de joueurs. |
| Premier Blink | Case P11 (`blink.initial` dans la simulation) | Décision du 21 décembre 2026 ; auparavant tiré au hasard parmi les 8 emplacements. Les achats suivants le déplacent tout de suite (`03-cases.md`). |
| Case Bleue (`cases.bleue`) | +4 pièces | |
| Case Rouge (`cases.rouge`) | −2 pièces (jamais sous 0) | |
| Case Cadeau | 1 objet au hasard parmi les objets gratuits ; si l’inventaire est plein, +3 pièces (`cases.cadeau_pieces_si_plein`) | |
| Case Vol de Blink | voir `03-cases.md` (+3 pièces de consolation si le vol n’a pas lieu) | |
| Événements Chaos | voir `03-cases.md` | |
| Station | 9 objets, 2 exemplaires chacun, 3 achats par passage, prix de 11 à 22 pièces (`04-objets-et-boutique.md`) | |
| Inventaire (`inventaire_max`) | 3 objets | PRD. |
| Dé (`des.faces`) | 1 à 6 | |
| Nombre de tours | `tours_par_defaut` = 12 si aucune durée n’est choisie ; sinon selon la durée (`07-regles-generales.md`) | |

### Récompenses de mini-jeu par rang

Pièces données par le moteur selon le classement rendu par le mini-jeu (`gains_mini_jeu_par_rang`). Tout le monde gagne quelque chose (leçon R8 de `analyses/super-mario-party-jamboree/14-enseignements-pour-blink-party.md`). Le gagnant reçoit en plus un objet gratuit à choisir parmi 3 (`mini_jeu.objet_gratuit_gagnant`).

| Joueurs | 1er | 2e | 3e | 4e | 5e | 6e | 7e | 8e | Moyenne par joueur |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 3 | 15 | 9 | 4 | | | | | | 9,3 |
| 4 | 15 | 11 | 8 | 4 | | | | | 9,5 |
| 5 | 15 | 12 | 10 | 7 | 4 | | | | 9,6 |
| 6 | 15 | 13 | 10 | 8 | 6 | 4 | | | 9,3 |
| 7 | 15 | 13 | 11 | 9 | 7 | 6 | 4 | | 9,3 |
| 8 | 15 | 14 | 12 | 10 | 9 | 7 | 6 | 4 | 9,6 |

Ces valeurs sont une table explicite (pas une formule) : elles sont lues telles quelles par le moteur. Moyenne par joueur et par manche : 9,3 à 9,6 pièces, soit presque la moitié d’un Blink.

### Revenu moyen

Mesure de la simulation du 21 décembre 2026 (12 tours, 0 pièce au départ, 2 000 parties) : **environ 149 pièces gagnées par joueur** à 3, 4 et 6 joueurs et 151 à 8. Les gains de mini-jeu en font environ 112 à 115 (9,3 à 9,6 × 12) ; le reste vient des cases Bleues, des événements Chaos, des vols, des objets volés et du rattrapage. Répartition des dépenses : 27 à 33 % des pièces gagnées en Blinks, 15 à 20 % en objets (17,5 % à 4 joueurs, 19,7 % à 8). Reste **environ 70 pièces non dépensées par joueur en fin de partie** (voir « Lecture »).

## Rattrapage

Chaque mécanisme est **plafonné et annoncé à l’écran**. Il ne s’active que si l’écart entre le premier et le dernier est d’**au moins 1 Blink** (`condition_ecart_blinks`).

| Qui | Combien | Effet |
| --- | --- | --- |
| Les ⌈N/4⌉ derniers du classement (1 joueur à 3 ou 4, 2 à 5 ou 8) | | |
| Station | −30 % (arrondi au supérieur, minimum 1) | Insigne « rattrapage » visible à la télé. |
| Mini-jeu | +2 pièces de prime, quel que soit le rang | Affichée avec les récompenses. |
| Chaos | Poids des événements favorables ×1,4, défavorables ×0,6 | Annoncé dans la règle, pas à chaque tirage. |
| Plafond | 6 pièces de valeur par manche et par joueur (`plafond_pieces_par_tour`), Station et prime cumulées | |

Désactivable : préréglage « compétition » (rattrapage coupé). L’ordre de passage est tiré au dé et ne dépend plus du classement : l’ancien « ordre de priorité, le dernier servi en premier » n’existe plus pour les objets ni la Station (`01-boucle-de-tour.md`).

Effet mesuré du rattrapage : la mesure du 18 décembre (écart premier-dernier réduit de 3 à 5 %) portait sur l’ancien plateau et n’a pas été refaite sur le Potager. Le levier reste modeste par construction ; à regarder en test si les derniers décrochent.

## Simulation

Fichiers : `simulation/simuler.py` (Python 3, aucune dépendance), `simulation/reglages.json`, résultats dans `simulation/resultats.json` et `simulation/resultats.txt` (daté, avec sa configuration).

Commande : `python3 -I simulation/simuler.py 2000` (environ 2 min 30 s pour 16 configurations).

**Ce qui est simulé.** Le Potager de Saturne (`packages/shared/src/plateaux/potager-saturne.json`), tour par tour : chaque joueur utilise un objet avec une probabilité de 65 % à son tour, lance le dé, choisit sa route (il vise le Blink s’il a 20 pièces, préfère les cases Bleues et Cadeau), achète le Blink en le traversant, puis le Blink est déplacé tout de suite. Le mini-jeu suit le passage de tous les joueurs : le rang vient d’un tirage biaisé par une compétence individuelle (écart-type 0,5). Sont simulés : les 9 objets, les 14 événements Chaos, la case Vol de Blink et sa consolation, les pièges, le rattrapage, l’objet gratuit du gagnant (tirage au hasard, le choix parmi 3 n’est pas simulé), le premier Blink sur P11, et **3 catégories de bonus** simplifiées (victoires au mini-jeu, objets utilisés, pièces dépensées) dont 2 tirées. Les 12 catégories réelles de `06-bonus-de-fin.md` ne sont pas toutes simulées.

### Résultats du 21 décembre 2026

Configuration : 0 pièce au départ, Blink à 20 sur P11 au départ, +4 / −2, gains de 15 à 4, objet gratuit actif, 9 objets à la Station, 2 catégories de bonus. 2 000 parties par ligne. Nombre de tours et durée selon `07-regles-generales.md`.

| Durée | Joueurs | Tours | Blinks par joueur avant bonus | 1er achat (tour moyen) | Joueurs à 0 Blink | Changements de leader | Objets dépensés | Écart 1er-dernier avant / après bonus | Retournement par le bonus | Pièces non dépensées |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 30 min | 3 | 5 | 0,76 | 3,8 | 36 % | 1,23 | 7,5 % | 1,11 / 2,19 | 38 % | 39 |
| 30 min | 4 | 4 | 0,54 | 3,4 | 48 % | 1,25 | 4,0 % | 0,98 / 2,07 | 50 % | 35 |
| 30 min | 6 | 4 | 0,47 | 3,4 | 55 % | 1,55 | 3,8 % | 1,06 / 2,11 | 62 % | 36 |
| 30 min | 8 | 4 | 0,43 | 3,4 | 59 % | 1,69 | 3,6 % | 1,09 / 2,04 | 68 % | 38 |
| 60 min | 3 | 11 | 2,15 | 5,0 | 6 % | 2,55 | 15,3 % | 1,77 / 2,71 | 31 % | 66 |
| 60 min | 4 | 10 | 1,85 | 4,8 | 8 % | 3,07 | 16,8 % | 1,89 / 2,74 | 42 % | 60 |
| 60 min | 6 | 9 | 1,47 | 4,8 | 16 % | 3,48 | 17,9 % | 2,25 / 2,98 | 50 % | 57 |
| 60 min | 8 | 8 | 1,21 | 4,6 | 23 % | 3,51 | 19,1 % | 2,29 / 2,96 | 54 % | 53 |
| 90 min | 3 | 18 | 3,81 | 5,6 | 1 % | 3,76 | 17,1 % | 2,26 / 3,10 | 27 % | 98 |
| 90 min | 4 | 16 | 3,17 | 5,4 | 1 % | 4,46 | 18,9 % | 2,37 / 3,12 | 39 % | 88 |
| 90 min | 6 | 14 | 2,54 | 5,6 | 4 % | 4,96 | 19,2 % | 2,98 / 3,63 | 42 % | 81 |
| 90 min | 8 | 12 | 2,01 | 5,6 | 10 % | 4,84 | 19,5 % | 3,11 / 3,74 | 44 % | 74 |

Avec le nombre de tours par défaut du moteur (12), mêmes réglages :

| Joueurs | Blinks par joueur avant bonus | 1er achat (tour moyen) | Joueurs à 0 Blink | Changements de leader | Objets dépensés | Écart avant / après bonus | Retournement par le bonus | Vainqueur ≠ leader 3 tours avant la fin | Pièces non dépensées |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 3 | 2,43 | 5,1 | 4 % | 2,67 | 15,3 % | 1,86 / 2,77 | 30 % | 39 % | 70 |
| 4 | 2,29 | 5,1 | 4 % | 3,58 | 17,5 % | 2,08 / 2,87 | 40 % | 49 % | 70 |
| 6 | 2,14 | 5,4 | 7 % | 4,37 | 18,3 % | 2,76 / 3,39 | 44 % | 59 % | 72 |
| 8 | 2,04 | 5,5 | 9 % | 4,96 | 19,7 % | 3,16 / 3,76 | 44 % | 62 % | 73 |

### Lecture

- **Blinks par joueur** : environ 2 à 2,4 en 12 tours, mais seulement 0,4 à 0,8 en 30 minutes (4 ou 5 tours) et 1,2 à 2,1 en 60 minutes selon le nombre de joueurs. Avec 0 pièce au départ et un prix de 20, le premier achat arrive en moyenne au tour 3,4 à 3,8 en 30 minutes et 4,6 à 5,6 sinon : la partie de 30 minutes est trop courte pour que la moitié des joueurs achète un Blink (36 à 59 % finissent à 0 Blink). Le prix du Blink n’étant plus indexé sur les tours, c’est un point à trancher avant de proposer le format 30 minutes.
- **Écart premier / dernier** : 1,0 à 3,2 Blinks avant bonus, 2,0 à 3,8 après. Il croît avec le nombre de joueurs, en partie parce que le maximum et le minimum d’un échantillon plus grand sont plus éloignés.
- **Retournements** : 2,7 à 5 changements de leader par partie de 12 tours : la course reste ouverte. Le vainqueur final diffère du leader de 3 tours avant la fin dans 49 % des parties à 4 joueurs et 62 % à 8 (bonus compris).
- **Bonus de fin** : il renverse le premier dans 30 à 44 % des parties de 12 tours et jusqu’à 54 % à 8 joueurs en 60 minutes. Le tirage d’une seule catégorie au lieu de deux ramène cette fréquence à 34 % (4 joueurs) et 30 % (8 joueurs) en 12 tours (`09-reglages-de-test.md`). La cible de `09` est une partie sur trois au plus.
- **Objets** : 15 à 20 % des pièces gagnées en 60 et 90 minutes et à 12 tours, dans la cible de 12 à 20 %. En 30 minutes : 3,6 à 7,5 %, faute d’occasions.
- **Pièces non dépensées** : environ 70 par joueur en fin de partie de 12 tours (soit 3,5 Blinks), contre une cible de moins de 20. Les pièces ne sont donc pas le facteur limitant : c’est l’accès au Blink (un seul emplacement actif, un achat par joueur et par tour) qui borne le nombre de Blinks. Piste à évaluer plus tard, non décidée : un rattrapage portant sur l’accès au Blink plutôt que sur les pièces (`09-reglages-de-test.md`). Si les joueurs crouleront sous les pièces à la partie de test, les leviers sont les gains de rang, le prix des objets ou le prix du Blink.
- **Premier Blink sur P11** : en 12 tours, 4 joueurs, le premier achat se fait au tour 5,1 et le joueur moyen obtient 2,25 Blinks, contre 1,48 Blink et un premier achat au tour 8,0 quand le premier Blink est sur P01, l’emplacement le plus proche du départ (1 500 parties, même simulation). Dans cette simulation, un premier Blink plus loin du départ n’est donc pas un handicap : le joueur gagne d’abord ses 20 pièces en chemin, puis le Blink est replacé près des joueurs qui n’ont pas acheté.

### Leviers testés (1 500 parties, 12 tours, 4 / 8 joueurs, autres valeurs inchangées)

| Changement | Blinks par joueur avant bonus | 1er achat (tour) | Écart avant / après bonus | Retournement par le bonus | Pièces non dépensées |
| --- | --- | --- | --- | --- | --- |
| Valeurs retenues (premier Blink sur P11) | 2,25 / 2,01 | 5,1 / 5,6 | 2,10 / 2,93 ; 3,14 / 3,71 | 40 % / 44 % | 71 / 73 |
| `pieces_depart` = 10 | 2,51 / 2,21 | 4,4 / 4,9 | 2,15 / 2,96 ; 3,26 / 3,84 | 38 % / 42 % | 74 / 78 |
| `categories_tirees` = 1 | 2,25 / 2,01 | 5,1 / 5,6 | 2,10 / 2,48 ; 3,14 / 3,41 | 34 % / 30 % | 71 / 73 |
| Premier Blink sur P01 (le plus proche du départ) | 1,48 / 1,39 | 8,0 / 7,7 | 1,74 / 2,60 ; 2,53 / 3,18 | 41 % / 48 % | 79 / 79 |

Lectures :

- 10 pièces de départ avancent le premier achat de 0,7 tour environ et ajoutent 0,2 à 0,26 Blink par joueur : l’effet est modeste.
- Passer à 1 catégorie de bonus réduit le renversement de 6 points à 4 joueurs et de 14 points à 8 joueurs.
- Les leviers du 18 décembre (prix du Blink à 15 ou 25, gains +1, sans Vol de Blink, Blink au hasard) portaient sur l’ancien plateau et n’ont pas été refaits.

## Limites

- Pas de joueurs humains : pas d’alliances, pas de rancune, pas de vengeance par objet. Les objets ciblés sont sous-estimés dans l’équilibre.
- Les mini-jeux sont tirés au hasard avec une compétence fixe : un joueur très fort remporterait plus. Un classement qui se répète renforce le premier ; le bonus de rattrapage devra être regardé.
- Le Blink est replacé près des non-acheteurs (`blink.parmi` = 1) : une règle qui rend le jeu plus serré, mais prévisible. Elle peut se remplacer par un tirage au hasard parmi les 2 meilleurs (`blink.parmi` = 2).
- La durée d’une manche n’est pas simulée (formule `8 + 25 × N + 200`) ; le temps réel par joueur et la durée du mini-jeu sont à mesurer en test.
- Cinq éléments du moteur ne sont pas simulés : le choix de l’objet gratuit parmi 3, la fenêtre d’achat de 8 s, les arrivées en cours de partie, les 9 catégories de bonus absentes, la déconnexion.
