# 06. Blinks bonus de fin

Les bonus récompensent des **actions choisies**, pas la malchance (PRD). Chaque catégorie compte une statistique que le joueur peut orienter. Les valeurs sont des **choix de départ à valider en test**.

## Règles

| Élément | Règle |
| --- | --- |
| Nombre de Blinks par catégorie | 1 Blink pour le meilleur de la catégorie |
| Nombre de catégories tirées | Selon le nombre de joueurs (`bonus_fin.categories_tirees`) : 2 à 3 joueurs, 3 à 4 et 5, 4 à 6 et 7, 5 à 8 |
| Liste annoncée | Les 12 catégories sont montrées au lobby, au début de la partie (écran de 20 s) et sont consultables à tout moment sur le téléphone avec le score en cours |
| Tirage | À la fin du dernier tour, les catégories sont tirées au hasard parmi les 12, une à une. Une catégorie sans joueur au-dessus de son minimum d’activité est écartée. |
| Départage d’une égalité | Le joueur le moins bien classé (Blinks, puis pièces) l’emporte. Si l’égalité persiste, tirage. |
| Cumul | Aucun : **un Blink filant au plus par joueur**, et jamais un cinquième Blink. Une catégorie que ce joueur gagnerait n’est pas tirée ; le premier du classement montré à la télé est donc toujours celui qui gagne. |
| Moment | Après la dernière manche : le bonus peut renverser la partie, c’est le but du PRD |

Le départage par le moins bien classé est une règle de rattrapage qui joue à la fin. Elle ne nécessite aucun hasard.

**Pourquoi ce nombre.** Rocma veut des Blinks difficiles à obtenir, mais bien moins de joueurs qui finissent sans aucun Blink. Avec deux catégories cumulables, 46,5 % des joueurs finissaient à 0 dans une partie à 8 ; avec cette règle et un premier Blink à 20 pièces, ils sont 19,5 % (`02-economie.md`). Les Blinks filants changent aussi moins souvent le vainqueur que dans l’ancienne simulation, car personne n’en gagne deux.

## Catalogue (12 catégories)

Statistiques suivies par le moteur, jamais par un mini-jeu.

| # | Catégorie (nom de travail) | Statistique | Minimum pour être tirable | Comment on l’oriente |
| --- | --- | --- | --- | --- |
| 1 | As des mini-jeux | Mini-jeux gagnés | 2 | Jouer pour la victoire |
| 2 | Métronome | Meilleur rang moyen en mini-jeux | 3 mini-jeux joués | Ne pas faire de contre-performance |
| 3 | Panier percé | Pièces dépensées (objets, Blinks, attractions, Tournesol) | 20 | Acheter sans compter |
| 4 | Tirelire | Pièces en poche à la fin | 10 | Épargner : s’oppose au Panier percé |
| 5 | Touche-à-tout | Objets utilisés | 3 | Jouer ses objets plutôt que de les garder |
| 6 | Dans le mille | Objets utilisés contre un autre joueur | 2 | Viser les adversaires |
| 7 | Belle collection | Objets achetés, Graines comprises | 2 | Passer par les Stations et la Serre |
| 8 | Grand voyage | Navettes empruntées (plateau du 31) | 2 | Choisir les raccourcis |
| 9 | Casse-cou | Cases Chaos visitées | 2 | Chercher le Chaos |
| 10 | Pickpocket | Pièces prises à d’autres joueurs (objet, Pie, péage, duel, événement) | 6 | Voler |
| 11 | Chasse au Blink | Blinks achetés (hors bonus et vol) | 2 | Foncer au Blink |
| 12 | Sans faute | Moins de cases Rouges visitées (au moins 4 tours joués) | 1 | Éviter les cases Rouges |

Chaque statistique se compte à partir d’événements déjà tenus par le moteur. Les catégories 8 et 9 dépendent du plateau : une catégorie non applicable à un plateau est retirée de la liste.

### Garde-fous
- « Chasse au Blink » avantage le premier (il en a le plus) : le départage par le dernier classé compense en cas d’égalité, mais pas d’avance. À surveiller en test ; à retirer s’il fait gagner toujours le même joueur.
- « Sans faute » favorise un joueur qui a de la chance sur les cases. Tenir pour moins « action choisie » que les autres ; candidat au retrait si les testeurs le sentent injuste.
- « Tirelire » et « Panier percé » sont des opposés voulus : ils créent un dilemme, ils ne peuvent pas être gagnés par le même joueur.

## Annonce et mise en scène

| Moment | Durée | Contenu |
| --- | --- | --- |
| Début de partie | 20 s | La télé affiche les 12 cartes avec leur nom, leur statistique, leur minimum. Une phrase rappelle qu’une partie d’entre elles sera tirée à la fin. |
| Pendant la partie | | Le téléphone montre la liste, et le score courant du joueur et du leader pour chaque catégorie. |
| Fin de la dernière manche | 4 s | « Les bonus ! » |
| Tirage d’une catégorie | 15 s chacune | Roulette des 12 cartes sur la télé, arrêt sur la catégorie tirée, classement des 3 premiers de la statistique, +1 Blink au gagnant avec son pion qui saute, le nouveau total de Blinks. |
| Total | De 34 s à 3 joueurs (4 s + 2 × 15 s) à 79 s à 8, 8 s de plus avec un tirage | Puis classement final |
| Égalité finale | 8 s | Voir `07-regles-generales.md` |

Les catégories sont des modules : une statistique, un libellé, un minimum, une fonction de score. Ajouter une catégorie = créer un fichier et le déclarer.
