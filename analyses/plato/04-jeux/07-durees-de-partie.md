# Durée d’une partie sur Plato

Relevé du 2026-12-18. Cette page rassemble la donnée demandée en priorité : combien de temps dure une partie, jeu par jeu, et combien de temps passe hors jeu.

## Résultat

| Indicateur (56 jeux à partie mesurable, mode Live par défaut) | Valeur |
|---|---|
| Médiane des durées centrales | **6,3 min** |
| Moyenne des durées centrales | **8,0 min** (7,1 min sans le Go, valeur extrême à 56 min) |
| Premier et troisième quartiles | 3,8 min et 9,1 min |
| Fourchette moyenne (borne basse, borne haute) | 3,8 à 15,2 min |
| Jeux dont la partie dure moins de 5 min (valeur centrale) | 20 sur 56 |
| Jeux entre 5 et 10 min | 24 sur 56 |
| Jeux au-delà de 10 min | 12 sur 56 (dont Go, Gin Rummy, Spades, Truco, Backgammon, Poker) |
| Moyenne pondérée par l’indicateur `activeUsers` (voir réserves) | 5,4 min ; médiane pondérée 4,7 min |

**Lecture.** Une partie type de Plato tient en 4 à 9 minutes, et les jeux les plus fréquentés sont du côté court de cette fourchette : Ocho (3,8 min), Pool (5 min), Bowling (2,1 min), Table Soccer (3,4 min), Bounce (1,9 min), Mini Golf (2,3 min). Les jeux d’adresse et d’arcade (médianes 3,4 et 3,5 min) sont deux fois plus courts que les jeux de plateau et de cartes (médianes 8,0 et 7,5 min).

**Statut de ces chiffres.** Une seule durée découle directement de règles chiffrées publiées (Wordbox : 2 ou 3 manches de 60 secondes). Les 55 autres sont des **estimations** construites à partir des règles officielles, avec la méthode décrite plus bas. Aucune source publique (éditeur, presse, communauté) ne publie de durée moyenne de partie pour Plato. Voice (salon vocal) et The Island (sans règles publiées) sont exclus du calcul.

## Méthode

1. Pour chaque jeu, relevé de ce que la page officielle chiffre : manches, frames, trous, mots, score cible, minuteur par tour ou par manche. Les données techniques des pages (réglages par défaut des files « Quick Play ») ont servi à fixer la configuration par défaut : par exemple Bowling en 5 frames, Mini Golf sur 3 trous, Table Soccer en 3 buts, Hearts en une donne, Cribbage en 61 points.
2. Quand une durée découle directement de ces chiffres, elle est marquée « documentée ».
3. Sinon, durée estimée = nombre d’actions × temps moyen par action, avec des hypothèses communes à tous les jeux quand rien n’est publié : 5 à 10 s pour une action tactile simple (lancer, tir, coup de dé), 10 à 30 s pour un coup de réflexion (échecs, dames, go), 5 à 15 s pour un tour de cartes. Chaque jeu a une borne basse, une borne haute et une valeur centrale ; la méthode figure dans la dernière colonne du tableau.
4. Statistiques calculées sur les valeurs centrales des 56 jeux. La moyenne pondérée utilise le champ `activeUsers` du code des pages comme poids. Ce champ n’est pas documenté (voir [00-index.md](00-index.md)) : cette pondération sert seulement à vérifier que les jeux les plus joués ne changent pas la conclusion. Ils la renforcent.

Limites : les hypothèses de temps par action n’ont pas été mesurées en jeu ; les écarts entre bornes basse et haute sont larges (facteur 2 à 4) ; la configuration choisie par les joueurs dans les salons et les parties privées peut différer des réglages Quick Play.

## Durée par catégorie et par rythme

| Catégorie | Jeux | Moyenne | Médiane | Plus court | Plus long |
|---|---|---|---|---|---|
| Sports | 10 | 3,8 min | 3,4 min | Archery (1,5) | Darts (7,1) |
| Arcade | 7 | 4,0 min | 3,5 min | Bounce (1,9) | Skeeball (6,8) |
| Mots | 3 | 6,5 min | 7,5 min | Wordbox (2,5) | Literati (9,4) |
| Social | 6 | 8,4 min | 8,1 min | Rock Card (6,4) | Dungeon Tales (10,7) |
| Cartes | 11 | 10,3 min | 7,5 min | Ocho et Old Zombie (3,8) | Gin Rummy (21,5) |
| Plateau (avec Bingo) | 19 | 10,4 min | 8,0 min | Match It (3,0) | Go (56,3) |

| Rythme | Jeux | Moyenne | Médiane |
|---|---|---|---|
| Temps réel simultané (tous jouent en même temps) | 13 | 4,9 min | 4,0 min |
| Live seulement (tour par tour à minuteur court) | 27 | 7,3 min | 6,8 min |
| Live ou Turn-Based au choix | 14 | 8,3 min | 7,2 min |
| Rythme non documenté (Go, Reversi) | 2 | 35,4 min | 35,4 min |

Les jeux en temps réel simultané sont les plus courts : personne n’attend son tour.

## Tour par tour et asynchrone

La FAQ commune à toutes les pages de jeux précise que les deux modes sont du tour par tour et que seule l’horloge change : minuteurs courts en Live ; en Turn-Based, délai plus long, souvent jusqu’à 24 heures par coup dans des jeux comme les échecs. En Turn-Based, la durée calendaire d’une partie n’a donc pas de valeur fixe : une partie de dames à 24 heures par coup peut s’étaler sur des jours, pour un temps de jeu actif proche du mode Live. L’éditeur rappelle qu’à son lancement, en décembre 2016, la plupart des parties étaient de ce type, jouées dans des conversations privées.

## Limites de temps documentées

| Jeu | Limite publiée | Source |
|---|---|---|
| Chess | 1, 5 ou 15 min par joueur pour la partie (5 min par défaut) ; 24 h par coup en Turn-Based | Page officielle et réglages Quick Play |
| Checkers | 2 min + 1 s par coup, 5 min + 3 s (défaut), 15 min sans incrément ; 24 h par coup | Page officielle |
| Backgammon | Cadence Speed « 1 min + 5 s » par défaut ; 1 min par tour ; 24 h | Réglages Quick Play de la page |
| Legions | 60 s par tour en Live (remplace d’anciennes réserves de 5 min) ; forfait après 2 tours manqués | Notes de patch de la page |
| Match Monsters | 25 s par coup ; 50 s pour choisir ses monstres | Notes de patch de la page (anciennes) |
| Spelldown | 35 s par tour, un essai par tour ; défaite après deux minuteurs écoulés sans saisie | Page officielle |
| Wordbox | 60 s par manche, 2 ou 3 manches | Page officielle et réglages Quick Play |
| Minesweepers | 30 s par tour partagé | Page officielle |
| Poker | Blindes relevées toutes les 90 s | Page officielle |
| Bingo | Environ 8 s par boule (non officiel) | Avis App Store britannique du 2026-02-06 |

Les autres jeux ne publient pas leur minuteur.

## Temps hors jeu : ce qui est documenté, ce qui ne l’est pas

Aucune mesure publique du temps passé dans le lobby, en attente de joueurs ou sur l’écran de résultats n’a été trouvée. Plusieurs sources montrent pourtant que ce temps pèse sur l’expérience :

- La FAQ officielle sur le **Chat Pass** (badge payant exigé dans la plupart des salons publics) reconnaît ses effets secondaires : moins de joueurs, parties plus longues à démarrer, parties plus souvent annulées.
- La lettre du producteur du 2025-09-30 annonce un enchaînement « rejouer » simplifié et un matchmaking amélioré « pour réduire les parties annulées ».
- Avis App Store : un joueur de septembre 2026 explique que les grands jeux de groupe sont souvent impossibles à finir parce que des joueurs rejoignent puis quittent la table au début ou au milieu ; un avis de 2018 décrit une partie d’Euchre abandonnée restée bloquée dans un salon limité à quelques parties ouvertes.
- Les grands jeux sociaux demandent beaucoup de monde : Werewolf se lance à 7 en Quick Play (7 ou 9 joueurs), Conspiracy à 6. Leur temps de remplissage est structurellement plus long que celui d’un 1 contre 1.
- Les jeux de cartes et de plateau proposent une partie privée avec lien d’invitation, et Ocho se joue dans un navigateur sans compte depuis juillet 2025 : ces dispositifs réduisent l’attente quand le groupe d’amis est déjà constitué.

**Ordre de grandeur, à titre d’hypothèse de travail (non mesuré).** Si l’on retient 10 à 60 s de matchmaking pour un 1 contre 1, 30 s à 3 min pour remplir une table de salon public (davantage pour un jeu social à 6 ou 9), et 10 à 30 s d’écran de résultats et de « rejouer », un cycle complet autour d’une partie médiane de 6,3 min se situe entre 7 et 10 min, dont 10 à 35 % hors jeu. Ces valeurs sont des hypothèses de modélisation, pas des observations : Blink Party devrait mesurer ce ratio dès ses premiers tests.

## Tableau complet par jeu

Durées en minutes, mode Live, configuration par défaut. « Basse » et « Haute » bornent l’estimation, « Centrale » sert aux statistiques.

| Jeu | Catégorie | Rythme | Limite de temps documentée | Basse | Haute | Centrale | Statut | Méthode |
|---|---|---|---|---|---|---|---|---|
| Blitz League | Arcade | Temps réel simultané | non documentée | 2 | 5,3 | 3,5 | estimation | 100 PV par défaut, 1 à 7 PV perdus par unité qui passe ; hypothèse 20 à 40 percées, une toutes les 6 à 8 s : 20×6 s = 2 min, 40×8 s ≈ 5,3 min, centrale 30×7 s = 3,5 min |
| Bounce | Arcade | Temps réel simultané | non documentée | 1 | 3 | 1,9 | estimation | longueur du parcours non documentée ; hypothèse 60 à 120 taps espacés de 1 à 1,5 s, retours au checkpoint compris : 60 s à 180 s, centrale 90×1,25 s ≈ 1,9 min |
| Brawlbots | Arcade | Temps réel simultané | non documentée (tours simultanés) | 2 | 6,2 | 4 | estimation | 8 à 15 tours simultanés de 15 à 25 s (visée puis résolution animée) : 8×15 s = 2 min, 15×25 s = 6,25 min, centrale 12×20 s = 4 min |
| Bubble Bay | Arcade | Temps réel simultané | non documentée | 1,7 | 5,3 | 3,2 | estimation | survie ; hypothèse 50 à 80 tirs par joueur, un toutes les 2 à 4 s : 50×2 s ≈ 1,7 min, 80×4 s ≈ 5,3 min, centrale 65×3 s = 3,25 min |
| Match Monsters | Arcade | Live | 25 s par coup, 2 coups par tour (note de patch 2.0.1) | 3 | 8,3 | 5,3 | estimation | 80 PV de départ ; hypothèse 12 à 20 tours au total de 15 à 25 s (2 coups et animations) : 12×15 s = 3 min, 20×25 s ≈ 8,3 min, centrale 16×20 s ≈ 5,3 min |
| Plox | Arcade | Temps réel simultané | non documentée | 2 | 5 | 3,3 | estimation | survie ; hypothèse 60 à 100 pièces par joueur de 2 à 3 s : 60×2 s = 2 min, 100×3 s = 5 min, centrale 80×2,5 s ≈ 3,3 min |
| Skeeball | Arcade | Live | non documentée (Live supposé, non précisé par la page) | 4,5 | 9 | 6,8 | estimation | 3 manches × 9 balles × 2 joueurs = 54 lancers de 5 à 10 s : 4,5 à 9 min, centrale 54×7,5 s = 6,75 min |
| 4 in a Row | Plateau | Live ou Turn-Based | non documentée | 1,7 | 8,8 | 4,7 | estimation | Grille 7 × 6 (42 cases) : 20 à 35 jetons posés au total × 5 à 15 s par coup ; centrale 28 × 10 s |
| Backgammon | Plateau | Live ou Turn-Based | Speed (1 min + 5s) par défaut ; 1 min par tour ; 24 h | 6,7 | 28 | 15 | estimation | Match rapide en 3 points : 2 à 4 manches × 50 à 60 lancers (167 points de course par joueur, 8,2 par lancer, plus les prises) × 4 à 7 s sous la cadence Speed ; centrale 3 × 55 × 5,5 s |
| Bankroll | Plateau | Live | non documentée (forfait après inactivité prolongée) | 3,3 | 15 | 8,3 | estimation | Partie rapide 2 joueurs, 3 000 $, plafond 30 manches : 40 à 60 tours (2 × 30 au plus, hors relances sur un 6) × 5 à 15 s ; centrale 50 × 10 s |
| Bloko | Plateau | Live | non documentée (abandon auto après 3 tours sans manipulation) | 5 | 21 | 9 | estimation | Partie rapide 2 joueurs, plateau 15 × 15 : 30 à 42 pièces posées (21 par joueur au plus) × 10 à 30 s ; centrale 36 × 15 s |
| Checkers | Plateau | Live ou Turn-Based | 5M + 3S par défaut ; 2M + 1S ; 15M + 0S ; 24 h par coup | 4,2 | 13,3 | 8 | estimation | Partie rapide anglaise en 5 min : 50 à 80 demi-coups × 5 à 10 s ; plafond d’horloge 2 × (5 min + 3 s × coups joués), environ 14 min pour 40 coups chacun ; centrale 60 × 8 s |
| Chess | Plateau | Live ou Turn-Based | 5 min par joueur par défaut ; 1 min ; 15 min ; 24 h | 4 | 10 | 8 | estimation | Partie rapide 5 min sans incrément affiché : plafond documenté 2 × 5 min = 10 min ; 60 à 90 demi-coups × 4 à 7 s ; centrale 80 × 6 s |
| Conquest | Plateau | Live | non documentée | 6,7 | 20 | 13,3 | estimation | 10 manches × 2 joueurs = 20 tours ; chaque tour 3 à 6 attaques puis renforts, 20 à 60 s ; centrale 20 × 40 s |
| Dice Party | Plateau | Live ou Turn-Based | non documentée | 6,5 | 13 | 8,7 | estimation | 13 tours par joueur = 26 tours ; chaque tour 1 à 3 lancers puis choix d’une case, 15 à 30 s ; centrale 26 × 20 s |
| Dominoes | Plateau | Live ou Turn-Based | non documentée | 3,3 | 10,7 | 4,9 | estimation | Partie rapide Draw à 50 points : 2 à 4 manches × 10 à 16 actions (poses et pioches) × 5 à 10 s ; centrale 3 × 13 × 7,5 s |
| Dots & Boxes | Plateau | Live ou Turn-Based | non documentée | 3,3 | 10 | 6,3 | estimation | Grille « 5×5 » : 40 traits (5 × 5 points) à 60 traits (5 × 5 cases) × 5 à 10 s ; centrale 50 × 7,5 s |
| Go | Plateau | Non documenté | non documentée | 33,3 | 125 | 56,3 | estimation | Plateau 19 × 19 (usuel selon la page, taille par défaut non documentée) : 200 à 250 coups × 10 à 30 s ; centrale 225 × 15 s ; en 9 × 9, 50 à 80 coups, soit 8 à 40 min |
| Legions | Plateau | Live ou Turn-Based | 60 s par tour en Live, forfait après 2 tours manqués | 2,2 | 9 | 5,1 | estimation | Sélection des Légions 30 à 60 s (minuteur non chiffré) + 10 à 16 poses (hypothèse, nombre de cartes non documenté) × 10 à 30 s ; centrale 45 s + 13 × 20 s |
| Ludo | Plateau | Live | non documentée | 5 | 15 | 8,8 | estimation | Partie rapide 2 joueurs, plateau réduit : 60 à 90 lancers au total × 5 à 10 s (lancer puis choix du pion) ; centrale 75 × 7 s |
| Mancala | Plateau | Live | non documentée | 1,7 | 10 | 5 | estimation | 48 graines (4 par trou, 12 trous) : 20 à 40 coups au total × 5 à 15 s ; centrale 30 × 10 s |
| Match It | Plateau | Temps réel simultané | pas de tour ; temps de partie généreux non chiffré | 2 | 4 | 3 | estimation | Race en 48 tuiles = 24 paires par joueur, en simultané × 5 à 10 s par paire ; centrale 24 × 7,5 s ; Pair Rush 72 tuiles partagées ≈ 18 paires par joueur |
| Minesweepers | Plateau | Temps réel simultané | 30 s par tour partagé | 1,3 | 13,3 | 4,2 | estimation | Tours simultanés de 30 s au plus ; grille et nombre de mines non documentés : hypothèse de 15 à 40 tours × 5 à 20 s ; centrale 25 × 10 s |
| Reversi | Plateau | Non documenté | non documentée | 9,2 | 30 | 14,5 | estimation | 60 cases libres au départ (64 − 4) : 55 à 60 poses × 10 à 30 s ; centrale 58 × 15 s |
| Sea Battle | Plateau | Live ou Turn-Based | non documentée | 5,3 | 17,7 | 10 | estimation | Placement 20 à 60 s, puis 60 à 100 tirs au total × 5 à 10 s ; centrale 40 s + 80 × 7 s |
| Bingo | Plateau et Social | Temps réel simultané | non documentée (8 s par boule selon un avis GB du 2026-02-06) | 3,2 | 6,3 | 4,8 | estimation | Partie rapide 2 joueurs, ligne : 24 à 47 boules (P10 à P90 d’une simulation de 20 000 tirages, médiane 36) × 8 s ; Blackout à 8 joueurs ≈ 69 boules × 8 s ≈ 9,2 min |
| Big Two (Pusoy Dos) | Cartes | Live | non documentée | 2,5 | 11,3 | 6,3 | estimation | 1 donne de 13 cartes ; 30 à 45 actions (poses et passes) × 5 à 15 s ; centre 37,5 × 10 s |
| Bullsh!t | Cartes | Live | non documentée | 2,5 | 15 | 7,5 | estimation | 30 à 60 annonces pour écouler 52 cartes, ramassages compris, × 5 à 15 s ; centre 45 × 10 s |
| Cribbage | Cartes | Live | non documentée | 4 | 20 | 10,4 | estimation | file Quick Play en 61 points : 4 à 6 donnes × (10 à 12 actions × 5 à 15 s + 10 à 20 s de décompte) ; centre 5 × (11 × 10 s + 15 s) |
| Gin Rummy | Cartes | Live ou Turn-Based | non documentée | 6,3 | 50 | 21,5 | estimation | 100 points : 4 à 8 donnes × (16 à 24 tours pioche-défausse × 5 à 15 s + 15 s de décompte) ; centre 6 × (20 × 10 s + 15 s) |
| Go Fish | Cartes | Live | non documentée | 2,1 | 7,5 | 4,4 | estimation | file Quick Play à 2 : 25 à 45 demandes × 5 à 10 s pour 13 carrés ; centre 35 × 7,5 s |
| Hearts | Cartes | Live | non documentée | 4,5 | 8,9 | 6,7 | estimation | file Quick Play en 1 donne : échange 10 à 15 s + 52 cartes × 5 à 10 s ; centre 12,5 s + 52 × 7,5 s ; la file en 100 points demande 6 à 10 donnes |
| Ocho | Cartes | Live ou Turn-Based | non documentée | 1,7 | 6,7 | 3,8 | estimation | file Quick Play à 2, 8 cartes chacun : 20 à 40 tours × 5 à 10 s ; centre 30 × 7,5 s |
| Old Zombie | Cartes | Live | non documentée | 1,7 | 6,7 | 3,8 | estimation | 20 à 40 tirages × 5 à 10 s pour former 16 paires ; centre 30 × 7,5 s |
| Poker | Cartes | Live | non documentée | 5 | 30 | 15 | estimation | Sit & Go à 3 : 10 à 30 mains × 30 à 60 s (blinds relevées toutes les 90 s, tapis de départ non documenté) ; centre 20 × 45 s ; tables Hold’em sans fin fixe |
| Spades | Cartes | Live | non documentée | 4,7 | 38,7 | 17,9 | estimation | 100 points : 1 à 4 donnes × (4 annonces × 5 à 15 s + 52 cartes × 5 à 10 s) ; centre 2,5 × (4 × 10 s + 52 × 7,5 s) |
| Truco | Cartes | Live | non documentée | 4 | 42 | 16,5 | estimation | file Quick Play argentine à 4 en 15 points : 6 à 12 mains × 8 à 14 actions (cartes et paris) × 5 à 15 s ; centre 9 × 11 × 10 s |
| Conspiracy | Social | Temps réel simultané | non documentée | 3,5 | 19,2 | 9,2 | estimation | 3 à 5 missions × (1 à 2 propositions × (discussion supposée 45 à 90 s + vote 10 à 15 s) + mission et résultat 15 à 20 s) ; centre 4 × (1,5 × 80 s + 17,5 s) |
| Deep Thots | Social | Temps réel simultané | non documentée | 3,3 | 12 | 7 | estimation | nombre de questions non documenté, hypothèse 4 à 8 × (réponse 30 à 60 s + vote 15 à 20 s + résultats 5 à 10 s) ; centre 6 × 70 s |
| Draw Together | Social | Live | non documentée | 3,3 | 11,3 | 6,8 | estimation | 4 manches (Quick Play), soit 4 à 8 dessins × (choix du mot 5 s + dessin et devinette 45 à 80 s) ; centre 6 × 67,5 s |
| Dungeon Tales | Social | Live | non documentée | 5 | 19,5 | 10,7 | estimation | 3 joueurs : mise en place 1 à 2 min + 3 à 5 choix × 20 à 30 s + 2 à 3 combats × 3 à 5 rounds × 3 actions × 10 à 20 s ; centre 1,5 min + 4 × 25 s + 2,5 × 4 × 3 × 15 s |
| Rock Card | Social | Temps réel simultané | non documentée | 3 | 11 | 6,4 | estimation | 3 joueurs en 5 points : 6 à 12 manches (bornes réglementaires 5 et 13) × 30 à 55 s ; centre 9 × 42,5 s |
| The Island | Social | Sans objet | NA | NA | NA | NA | NA | aucune règle ni structure de partie publiée sur la page officielle (texte d’ambiance seulement) : durée non estimable |
| Voice | Social | Sans objet | NA | NA | NA | NA | NA | salon vocal sans partie (file Quick Chat à 5 places) : pas de durée de partie |
| Werewolf | Social | Temps réel simultané | non documentée | 4,4 | 18,2 | 10,2 | estimation | 7 joueurs : distribution des rôles 15 s + 2 à 5 cycles × (nuit 20 à 30 s + discussion 60 à 120 s + vote, défense et jugement 45 à 65 s) ; centre 15 s + 3,5 × 170 s |
| Archery | Sports | Live | non documentée | 0,5 | 3 | 1,5 | estimation | 3 manches (Quick Play) × hypothèse de 1 à 3 tirs par joueur et par manche × 2 joueurs × 5 à 10 s ; centre 3 × 2 × 2 × 7,5 s |
| Basketball | Sports | Live | non documentée | 1,5 | 6 | 3,4 | estimation | 3 manches chronométrées de durée supposée 30 à 60 s : 3 × 30 s si jeu simultané, 2 × 3 × 60 s si alterné ; centre moyenne des deux cas à 45 s par manche |
| Bowling | Sports | Live | non documentée | 1 | 3,7 | 2,1 | estimation | file Quick Play en 5 frames à 2 : 6 à 11 lancers par joueur × 2 × 5 à 10 s ; centre 17 × 7,5 s |
| Carrom | Sports | Live ou Turn-Based | non documentée | 2,5 | 10 | 5,6 | estimation | file Quick Play Freestyle en 160 points, nombre de pions non documenté : 30 à 60 coups au total × 5 à 10 s ; centre 45 × 7,5 s |
| Cup Pong | Sports | Live | non documentée | 2,1 | 10 | 5,3 | estimation | nombre de gobelets non documenté : 25 à 60 lancers au total × 5 à 10 s ; centre 42,5 × 7,5 s |
| Darts | Sports | Live | non documentée | 3,5 | 12 | 7,1 | estimation | file Quick Play 301 Easy : 7 à 12 volées par joueur × 2 × 3 fléchettes × 5 à 10 s ; centre 2 × 9,5 × 22,5 s |
| Disc-O | Sports | Live | non documentée | 1,3 | 2,7 | 2 | estimation | 16 lancers documentés (8 par joueur) × 5 à 10 s ; centre 16 × 7,5 s |
| Mini Golf | Sports | Live | non documentée | 1 | 4 | 2,3 | estimation | file Quick Play à 2 sur 3 trous : 2 à 4 coups par joueur et par trou × 2 × 5 à 10 s ; centre 3 × 3 × 2 × 7,5 s |
| Pool | Sports | Live ou Turn-Based | non documentée | 1,7 | 10 | 5 | estimation | 8-ball 1 contre 1 : 20 à 40 coups au total × 5 à 15 s ; centre 30 × 10 s |
| Table Soccer | Sports | Live | non documentée | 1,3 | 6,7 | 3,4 | estimation | partie en 3 buts (Quick Play) : 15 à 40 actions au total × 5 à 10 s ; centre 27,5 × 7,5 s |
| Literati | Mots | Live ou Turn-Based | non documentée | 5 | 15 | 9,4 | estimation | nombre de tuiles non documenté ; hypothèse 20 à 30 coups au total de 15 à 30 s : 20×15 s = 5 min, 30×30 s = 15 min, centrale 25×22,5 s ≈ 9,4 min |
| Spelldown | Mots | Live | 35 s par tour, un essai par tour | 3 | 14 | 7,5 | estimation | hypothèse 12 à 24 essais de 15 à 35 s : 12×15 s = 3 min, plafond documenté 24 essais×35 s = 14 min hors tours passés, centrale 18×25 s = 7,5 min |
| Wordbox | Mots | Temps réel simultané | 60 s par manche | 2 | 3 | 2,5 | documentée | 2 ou 3 manches de 60 s quel que soit le nombre de joueurs (à 2 : deux gagnantes sur trois ; à 3 : deux manches éliminatoires ; à 4 : trois) |

Sources : pages officielles des jeux (`https://platoapp.com/en/games/<jeu>`, et `/en/games/wordbattle` pour Spelldown), FAQ commune des pages de jeux, FAQ officielle (`https://platoapp.com/en/faq`), actualités officielles (`https://platoapp.com/en/news`), avis App Store (flux RSS public). Détail dans [../sources.md](../sources.md).
