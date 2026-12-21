# 06. Blinks bonus de fin

Les bonus récompensent des **actions choisies**, pas la malchance (PRD). Chaque catégorie compte une statistique que le joueur peut orienter. Les valeurs sont des **choix de départ à valider en test**.

## Règles

| Élément | Règle |
| --- | --- |
| Nombre de Blinks par catégorie | 1 Blink pour le meilleur de la catégorie |
| Nombre de catégories tirées | 2, quel que soit le nombre de joueurs |
| Liste annoncée | Les 12 catégories sont montrées au lobby, au début de la partie (écran de 20 s) et sont consultables à tout moment sur le téléphone avec le score en cours |
| Tirage | À la fin du dernier tour, 2 catégories sont tirées au hasard parmi les 12. Une catégorie sans joueur au-dessus de son minimum d’activité est écartée et retirée. |
| Départage d’une égalité | Le joueur le moins bien classé (Blinks, puis pièces) l’emporte. Si l’égalité persiste, tirage. |
| Cumul | Un joueur peut gagner les 2 catégories (2 Blinks). |
| Moment | Après la dernière manche : le bonus peut renverser la partie, c’est le but du PRD |

Le départage par le moins bien classé est une règle de rattrapage qui joue à la fin. Elle ne nécessite aucun hasard.

**Pourquoi 2 catégories.** Dans la simulation (1 Blink par catégorie, valeurs de `02-economie.md`, 2000 parties), le bonus change le vainqueur dans 33 % des parties à 4 joueurs et 51 % à 8 (25 % à 3 joueurs, 44 % à 6 dans la passe à 3000 parties). Le vainqueur diffère déjà du leader de 3 tours avant la fin dans 32 % (4 joueurs) et 46 % (8 joueurs) des parties **sans aucun bonus**, parce que l’écart de tête est d’environ 1 Blink. Passer à 1 ou à 3 catégories ne change presque pas la fréquence des renversements (36 % et 37 % à 4 joueurs), mais fait varier l’écart final (2,2 ou 3,3 Blinks à 4 joueurs). Je garde 2 catégories et je signale le point à valider (README).

## Catalogue (12 catégories)

Statistiques suivies par le moteur, jamais par un mini-jeu.

| # | Catégorie (nom de travail) | Statistique | Minimum pour être tirable | Comment on l’oriente |
| --- | --- | --- | --- | --- |
| 1 | Roi des mini-jeux | Mini-jeux gagnés | 2 | Jouer pour la victoire |
| 2 | Régulier | Meilleur rang moyen en mini-jeux | 3 mini-jeux joués | Ne pas faire de contre-performance |
| 3 | Gros dépensier | Pièces dépensées (objets et Blinks) | 20 | Acheter sans compter |
| 4 | Tirelire | Pièces en poche à la fin | 10 | Épargner : s’oppose au Gros dépensier |
| 5 | Gâchette | Objets utilisés | 3 | Jouer ses objets plutôt que de les garder |
| 6 | Cible fidèle | Objets utilisés contre un autre joueur | 2 | Viser les adversaires |
| 7 | Collectionneur | Objets achetés à la boutique | 2 | Passer par la boutique |
| 8 | Voyageur | Navettes empruntées (plateau du 31) | 2 | Choisir les raccourcis |
| 9 | Casse-cou | Cases Chaos visitées | 2 | Chercher le Chaos |
| 10 | Pickpocket | Pièces prises à d’autres joueurs (objet, case, événement) | 6 | Voler |
| 11 | Chasseur de Blink | Blinks achetés (hors bonus et vol) | 2 | Foncer au Blink |
| 12 | Sans faute | Moins de cases Rouges visitées (au moins 6 tours joués) | 1 | Éviter les cases Rouges |

Chaque statistique se compte à partir d’événements déjà tenus par le moteur. Les catégories 8 et 9 dépendent du plateau : une catégorie non applicable à un plateau est retirée de la liste.

### Garde-fous
- « Chasseur de Blink » avantage le premier (il en a le plus) : le départage par le dernier classé compense en cas d’égalité, mais pas d’avance. À surveiller en test ; à retirer s’il fait gagner toujours le même joueur.
- « Sans faute » favorise un joueur qui a de la chance sur les cases. Tenir pour moins « action choisie » que les autres ; candidat au retrait si les testeurs le sentent injuste.
- « Tirelire » et « Gros dépensier » sont des opposés voulus : ils créent un dilemme, ils ne peuvent pas être gagnés par le même joueur.

## Annonce et mise en scène

| Moment | Durée | Contenu |
| --- | --- | --- |
| Début de partie | 20 s | La télé affiche les 12 cartes avec leur nom, leur statistique, leur minimum. Une phrase : « 2 seront tirées à la fin. » |
| Pendant la partie | | Le téléphone montre la liste, et le score courant du joueur et du leader pour chaque catégorie. |
| Fin de la dernière manche | 4 s | « Les bonus ! » |
| Tirage d’une catégorie | 15 s chacune | Roulette des 12 cartes sur la télé, arrêt sur la catégorie tirée, classement des 3 premiers de la statistique, +1 Blink au gagnant avec son pion qui saute, le nouveau total de Blinks. |
| Total | 34 s (4 s + 2 × 15 s), 42 s avec un tirage | Puis classement final |
| Égalité finale | 8 s | Voir `07-regles-generales.md` |

Les catégories sont des modules : une statistique, un libellé, un minimum, une fonction de score. Ajouter une catégorie = créer un fichier et le déclarer.
