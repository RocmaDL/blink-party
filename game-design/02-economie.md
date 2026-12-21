# 02. Économie

Toutes les valeurs sont regroupées dans `simulation/reglages.json`. Ce sont des **valeurs de départ à valider à la partie de test** ; la simulation sert à repérer les dérives grossières, pas à fixer un équilibre fin (joueurs simulés = heuristiques simples, pas des humains).

## Valeurs retenues

| Élément | Valeur | Remarque |
| --- | --- | --- |
| Pièces de départ | 0 | Décision du 19 décembre 2026 : tout se gagne en jouant ; le joueur à 0 pièce n’a rien à acheter à la Station (la fenêtre ne s’ouvre pas ; message « Rien à ta portée pour l’instant. »). |
| Prix du Blink | 10, 15, 20, 25 ou 30 selon le nombre de tours (tableau plus bas) | **20 pour la partie de 60 min à 3 ou 4 joueurs (12 tours)**, comme le PRD. |
| Case Bleue | +3 pièces | |
| Case Rouge | −3 pièces (jamais sous 0) | |
| Case Cadeau | 1 objet au hasard parmi les objets gratuits ; si l’inventaire est plein, +3 pièces | |
| Case Vol de Blink | voir `03-cases.md` | |
| Événements Chaos | voir `03-cases.md` | |
| Boutique | prix du catalogue (`04-objets-et-boutique.md`), 6 à 12 pièces | |
| Inventaire | 3 objets | PRD. |
| Dé | 1 à 6 | |

### Prix du Blink selon la durée de partie

Le PRD fixe 20 pièces. La simulation montre que cette valeur ne tient que pour environ 12 tours : à 5 tours, un joueur achète 0,55 Blink en moyenne, à 17 tours, 3,4. J’ajuste donc le prix au nombre de tours pour viser environ 2 Blinks par joueur avant les bonus.

| Nombre de tours | Prix du Blink |
| --- | --- |
| 4 à 6 | 10 |
| 7 à 10 | 15 |
| 11 à 13 | 20 |
| 14 à 16 | 25 |
| 17 et plus | 30 |

Le prix est fixé au lancement et ne change pas pendant la partie. Il est affiché dans le lobby avec l’heure de fin estimée.

### Récompenses de mini-jeu par rang

Pièces données par le moteur selon le classement rendu par le mini-jeu. Principe : de 8 pour le premier à 2 pour le dernier, réparti à peu près régulièrement. Tout le monde gagne quelque chose (leçon R8 de `analyses/super-mario-party-jamboree/14-enseignements-pour-blink-party.md` : moins de frustration pour les derniers). Le gagnant reçoit en plus un objet gratuit.

| Joueurs | 1er | 2e | 3e | 4e | 5e | 6e | 7e | 8e |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 3 | 8 | 5 | 2 | | | | | |
| 4 | 8 | 6 | 4 | 2 | | | | |
| 5 | 8 | 6 | 5 | 4 | 2 | | | |
| 6 | 8 | 7 | 6 | 4 | 3 | 2 | | |
| 7 | 8 | 7 | 6 | 5 | 4 | 3 | 2 | |
| 8 | 8 | 7 | 6 | 5 | 5 | 4 | 3 | 2 |

Ces valeurs sont une table explicite (pas une formule) : elles sont lues telles quelles par le moteur. Moyenne par joueur : environ 5 pièces par tour.

### Revenu moyen

Mesure de la simulation (faite avec 25 pièces au départ, non refaite à 0, donc à revoir ; valeur non vérifiée) : environ 93 pièces gagnées par joueur sur 12 tours, pièces de départ comprises, quel que soit le nombre de joueurs. Les gains de mini-jeu en font en moyenne 5 par tour (table ci-dessus), soit environ 60 ; le reste vient des cases, des événements Chaos, des vols et du rattrapage. Pour environ 2,2 Blinks à 20 pièces (44), 12 % en objets et environ 28 pièces non dépensées en fin de partie (voir « Limites »).

## Rattrapage

Chaque mécanisme est **plafonné et annoncé à l’écran**. Il ne s’active que si l’écart entre le premier et le dernier est d’**au moins 1 Blink**.

| Qui | Combien | Effet |
| --- | --- | --- |
| Les ⌈N/4⌉ derniers du classement (1 joueur à 3 ou 4, 2 à 6 ou 8) | | |
| Boutique | −30 % (arrondi au supérieur, minimum 1) | Insigne « rattrapage » visible à la télé. |
| Mini-jeu | +2 pièces de prime, quel que soit le rang | Affichée avec les récompenses. |
| Chaos | Poids des événements favorables ×1,4, défavorables ×0,6 | Annoncé dans la règle, pas à chaque tirage. |
| Plafond | 6 pièces de valeur par tour et par joueur, tous mécanismes cumulés | |
| Ordre de priorité | Le dernier est servi en premier (objets, boutique) | Voir `01-boucle-de-tour.md`. |

Désactivable : le chef de partie choisit le préréglage « compétition » (rattrapage coupé, ordre de priorité par tirage).

Effet mesuré (12 tours, 2000 parties) : l’écart moyen entre premier et dernier avant les bonus passe de 1,72 sans rattrapage à 1,64 avec, à 4 joueurs, et de 2,34 à 2,28 à 8 joueurs. C’est modeste (3 à 5 %), voulu : le but est de garder un espoir, pas d’effacer la différence. Les joueurs en rattrapage restent derrière en moyenne ; le levier est à renforcer en test si les derniers décrochent.

## Simulation

Fichiers : `simulation/simuler.py` (Python 3, aucune dépendance), `simulation/reglages.json`, `simulation/generer_plateau.py` (régénère le plateau), résultats dans `simulation/resultats.json` et `simulation/resultats.txt`.

Commande : `python3 -I simulation/simuler.py 3000`.

**Ce qui est simulé.** Le plateau du 31 (`plateaux/anneau-navettes.json`), 12 tours, 3, 4, 6 et 8 joueurs, 3000 parties par configuration. Joueurs simulés : chacun cherche le Blink s’il a assez de pièces, préfère les cases Bleues, achète des objets avec un appétit propre, joue ses objets au hasard avec une règle simple par objet, joue un mini-jeu où le rang vient d’un tirage biaisé par une compétence individuelle (écart-type 0,5). Les 9 objets du 31 sont simulés, ainsi que les 14 événements Chaos, la case Vol de Blink, les pièges, le rattrapage et deux catégories de bonus de fin. Le tirage de l’objet gratuit est un tirage aléatoire (le choix parmi 3 n’est pas simulé).

### Résultats, 12 tours, prix du Blink à 20

| Joueurs | Blinks par joueur avant bonus | Écart 1er-dernier avant / après bonus | Changements de leader par partie | Retournement dû aux bonus | Vainqueur ≠ leader 3 tours avant la fin | Pièces dépensées en objets | Pièces dépensées en Blinks | Pièces non dépensées par joueur |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 3 | 2,25 | 1,34 / 2,58 | 2,8 | 25 % | 35 % | 11 % | 48 % | 28 |
| 4 | 2,19 | 1,63 / 2,76 | 3,3 | 33 % | 44 % | 12 % | 47 % | 28 |
| 6 | 2,11 | 2,04 / 2,99 | 4,0 | 44 % | 57 % | 12 % | 45 % | 30 |
| 8 | 2,03 | 2,28 / 3,13 | 4,5 | 52 % | 62 % | 13 % | 44 % | 30 |

### Résultats avec les vraies durées (tours et prix du Blink déduits des règles)

| Durée | Joueurs | Tours | Prix du Blink | Blinks par joueur avant bonus | Écart avant / après bonus | Retournement dû aux bonus |
| --- | --- | --- | --- | --- | --- | --- |
| 30 min | 3 | 5 | 10 | 1,19 | 1,09 / 2,11 | 38 % |
| 30 min | 4 | 5 | 10 | 1,16 | 1,33 / 2,27 | 48 % |
| 30 min | 6 | 5 | 10 | 1,10 | 1,65 / 2,47 | 58 % |
| 30 min | 8 | 5 | 10 | 1,11 | 1,92 / 2,68 | 57 % |
| 60 min | 3 | 12 | 20 | 2,27 | 1,34 / 2,56 | 25 % |
| 60 min | 4 | 12 | 20 | 2,18 | 1,60 / 2,72 | 35 % |
| 60 min | 6 | 11 | 20 | 1,89 | 1,92 / 2,91 | 44 % |
| 60 min | 8 | 10 | 15 | 2,11 | 2,51 / 3,26 | 50 % |
| 90 min | 3 | 19 | 30 | 2,61 | 1,26 / 2,59 | 23 % |
| 90 min | 4 | 18 | 30 | 2,36 | 1,44 / 2,73 | 31 % |
| 90 min | 6 | 17 | 30 | 2,14 | 1,70 / 2,80 | 42 % |
| 90 min | 8 | 16 | 25 | 2,35 | 2,16 / 3,08 | 53 % |

(Les valeurs de la ligne 12 tours à 4 joueurs diffèrent légèrement entre les deux tableaux : les tirages ne sont pas les mêmes.)

### Lecture

- **Blinks par joueur** : environ 2 avant les bonus, ce qui laisse de la place à 2 Blinks de bonus. Écart-type de 0,86 : les joueurs ne finissent pas au même niveau.
- **Écart premier / dernier** : 1,3 à 2,3 Blinks avant bonus, 2,6 à 3,1 après. Le dernier n’est jamais écrasé en moyenne, mais l’écart croît avec le nombre de joueurs, en partie parce que le maximum et le minimum d’un échantillon plus grand sont plus éloignés.
- **Retournements** : 3 à 4,5 changements de leader par partie : la course reste ouverte. Le vainqueur final diffère du leader de 3 tours avant la fin dans 43 % des parties à 4 joueurs et 62 % à 8, **bonus compris** ; sans bonus, c’est 32 % et 46 % (réglage « aucun bonus »). Le bonus renverse le vainqueur dans un tiers des parties à 4 joueurs et la moitié à 8, et passer à 1 ou 3 catégories ne change presque pas cette fréquence (36 % et 37 % à 4 joueurs) : c’est l’écart serré, d’environ 1 Blink, entre les 2 ou 3 premiers qui fait basculer. C’est le point à surveiller (voir README).
- **Objets** : 11 à 13 % des pièces. L’objectif de 15 à 25 % n’est pas atteint : les cases Boutique (6 sur 30) ne sont jouées qu’à l’arrêt, et mon joueur simulé garde une réserve pour le Blink. Leviers : plus de cases Boutique, boutique en passant, prix des objets plus bas, appétit plus fort (un humain dépense probablement plus).
- **Pièces non dépensées** : environ 28 par joueur à la fin, soit 25 à 30 % du revenu. Les pièces sont donc surtout limitées par l’accès au Blink (un emplacement à la fois), pas par leur quantité. À la partie de test, si les joueurs ont l’impression de crouler sous les pièces, baisser les gains de rang ou monter le prix des objets.
- **Rattrapage sur 30 min** : 1,1 Blink par joueur seulement. La partie de 30 min est à jouer pour la vitesse, les bonus y pèsent plus que la course.

### Leviers testés (2000 parties, 12 tours, toutes autres valeurs inchangées)

| Changement | Blinks par joueur avant bonus, 4 / 8 joueurs | Écart avant bonus, 4 / 8 joueurs | Pièces non dépensées, 4 / 8 joueurs |
| --- | --- | --- | --- |
| Valeurs retenues | 2,19 / 2,03 | 1,64 / 2,28 | 28 / 30 |
| Prix du Blink 15 | 2,87 / 2,61 | 1,99 / 2,80 | 28 / 31 |
| Prix du Blink 25 | 1,70 / 1,60 | 1,34 / 1,86 | 28 / 31 |
| Gains de mini-jeu +1 sauf dernier (9, 7, 5, 2 à 4 joueurs) | 2,45 / 2,25 | 1,76 / 2,47 | 31 / 34 |
| Sans case Vol de Blink | 2,18 / 2,02 | 1,67 / 2,28 | 28 / 30 |
| Sans rattrapage | 2,11 / 1,96 | 1,72 / 2,34 | 26 / 27 |
| Blink qui réapparaît au hasard (au lieu de « proche des non-acheteurs ») | 1,58 / 1,45 | 1,84 / 2,29 | 37 / 38 |
| 3 catégories de bonus au lieu de 2 | inchangé | après bonus : 3,27 / 3,52 (contre 2,76 / 3,13) | |
| 1 catégorie de bonus | inchangé | après bonus : 2,21 / 2,70 | |
| Aucun bonus | inchangé | 1,64 / 2,28 | |

Lectures :

- Le prix du Blink est le levier le plus puissant : 5 pièces de plus font perdre environ 0,5 Blink par joueur.
- La règle de réapparition « proche des non-acheteurs » pèse beaucoup : sans elle, 28 % de Blinks en moins et 9 pièces de plus non dépensées. Elle est donc une règle d’équilibre, pas un détail de mise en scène.
- La case Vol de Blink et le rattrapage ont un effet faible sur l’écart moyen (3 à 5 %), qui ne se lit qu’en test.
- Le nombre de catégories de bonus agit sur l’écart final, très peu sur la fréquence des renversements (voir ci-dessous).

## Limites

- Pas de joueurs humains : pas d’alliances, pas de rancune, pas de vengeance par objet. Les objets ciblés sont sous-estimés dans l’équilibre.
- Les mini-jeux sont tirés au hasard avec une compétence fixe : un joueur très fort remporterait plus. Un classement qui se répète renforce le premier ; le bonus de rattrapage devra être regardé.
- Le Blink est lié à l’emplacement le plus proche des non-acheteurs : une règle qui rend le jeu plus serré, mais prévisible. Elle peut se remplacer par un tirage au hasard parmi les 2 meilleurs (`blink.parmi` = 2).
