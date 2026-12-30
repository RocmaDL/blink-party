# Fiche de qualité : Tout pour ma pomme

Temps : la télé et les téléphones ne montrent le temps restant que dans les 10 dernières secondes des 60 laissées pour choisir (demande de Rocma du 28/12/2026). Avant, il presserait sans raison.

Règles du 28/12/2026 : cinq coffres, un choix secret par coffre, « Partager » ou « Rafler », modifiable jusqu’à ce que toute la table ait choisi. Personne ne rafle : le coffre se partage, et ce qui ne se divise pas passe au coffre suivant. Un seul rafle : il prend tout. Plusieurs raflent : chacun perd 2 pièces, jamais sous zéro, et le coffre va à ceux qui partagent. Tout le monde rafle : personne n’a rien et chacun perd 2 pièces. Plus aucune promesse. L’entraînement : un seul coffre, une consigne par étape.

Ce que seule une personne peut juger. Le reste est vérifié par `npm run verifier-mini-jeu`. Écrire ce qui a été constaté (qui, sur quel appareil, ce qui s’est passé) et la date, au format JJ/MM/AAAA. Un critère sans objet s’écrit « Non applicable : » suivi de la raison.

| Critère | Ce qu’il faut constater | Constat | Date |
| --- | --- | --- | --- |
| `oeil-captures` | Les captures relues une par une. Un sujet par écran, du bon ordre de lecture, rien d’aligné au hasard, conforme à DESIGN.md. Un écran d’attente dit ce qui vient et quand. | Écrans refaits le 30/12/2026 (direction « Clin d’œil »), relus par Claude sur des captures : la table en 3D à 3, 4 et 8 joueurs, le téléphone en 390 × 664, la télé de secours. À trois, sur des vues préparées pour l’essai. La table se lit seule : le coffre au centre, une cloche par joueur, son nom et ses pièces à côté de lui, une phrase en bas. À la révélation, un projecteur va d’une cloche à l’autre, puis le titre s’ouvre à la couleur de celui qui rafle. Au téléphone, deux grands choix avec ce qu’ils rapportent ; une fois choisi, « Maintiens pour revoir » cache la réponse aux voisins. Non vus : une partie entière, un vrai téléphone. | 30/12/2026 |
| `oeil-textes` | Les textes relus. Chaque phrase dit quoi faire, dans les mots d’un joueur. Aucun remplissage. | Relu par Claude : les phrases de la télé, la règle, le rappel, le départage et les refus du serveur. Aucune phrase n’accorde un mot avec un pseudo, aucune ne dépasse 60 caractères avec un pseudo de 12 lettres. Relus aussi, avec la grille de /slop-check : les textes des écrans de la télé et du téléphone. | 28/12/2026 |
| `oeil-tele` | Sur une vraie télé, à 3 m. Tout se lit. Quelqu’un sans téléphone dit qui gagne et pourquoi. | À REMPLIR | À REMPLIR |
| `oeil-telephones` | Sur un vrai iPhone et un vrai Android. Barres de Safari, clavier, écran verrouillé puis rouvert : rien ne se cache et la partie reprend. | À REMPLIR | À REMPLIR |
| `oeil-premiere-fois` | Compris du premier coup. Quelqu’un qui ne connaît pas le jeu joue juste dès la première question, sans aide. | À REMPLIR | À REMPLIR |
| `oeil-plaisir` | On veut recommencer. Au moins un moment fait réagir la tablée ; noter lequel. | À REMPLIR | À REMPLIR |
| `oeil-bots` | Les bots ont l’air de joueurs. Hésitations, erreurs et réussites crédibles, sans moment où ils se trahissent. | À REMPLIR | À REMPLIR |
| `oeil-reseau` | Wi-Fi coupé en pleine manche. La manche continue avec le repli, et la suivante repart au retour du réseau. | Non applicable : aucun contenu externe. | 22/12/2026 |
| `oeil-son` | Avec et sans le son. Les sons marquent les moments forts sans couvrir les voix ; muet, rien ne manque. | À REMPLIR | À REMPLIR |
| `oeil-contenu` | Contenu relu. Sources notées, droits vérifiés, rien de gênant en famille ; écrire combien de contenus existent. | Relu par Claude : 45 phrases écrites pour ce jeu, dont 3 pour l’entraînement, sans source extérieure. Le jeu est une création originale : le dilemme (partager ou tout prendre) est une idée connue de la théorie des jeux, le nom, le coffre de chocolat, les pions et les textes sont les nôtres. Ni prison ni police. | 28/12/2026 |

## Mesures

Prises le 28/12/2026 par simulation du vrai module, 400 parties par taille de table et par stratégie. Elles ne remplacent pas une partie entre humains.

Montants des cinq coffres, en pièces, avant les restes reportés :

| Joueurs | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | --- | --- | --- | --- | --- | --- |
| Coffres | 6, 6, 9, 9, 12 | 8, 8, 8, 12, 16 | 5, 10, 10, 10, 15 | 6, 6, 12, 12, 18 | 7, 7, 7, 7, 14 | 8, 8, 8, 8, 16 |

Parties gagnées par une personne contre des bots, selon sa façon de jouer :

| Joueurs | Part juste | Toujours partager | Toujours rafler | Au hasard | Qui lit la table |
| --- | --- | --- | --- | --- | --- |
| 3 | 33 % | 41 % | 18 % | 43 % | 58 % |
| 4 | 25 % | 31 % | 10 % | 29 % | 46 % |
| 5 | 20 % | 22 % | 10 % | 26 % | 43 % |
| 6 | 17 % | 18 % | 12 % | 20 % | 34 % |
| 7 | 14 % | 12 % | 17 % | 21 % | 33 % |
| 8 | 13 % | 8 % | 18 % | 19 % | 26 % |

Durée, et ce qui arrive aux coffres :

| Joueurs | Durée la plus courte, moyenne, la plus longue | Partagé / raflé par un seul / plusieurs voleurs / tout le monde rafle | Révélation et bilan |
| --- | --- | --- | --- |
| 3 | 93 / 105 / 113 s | 14 / 33 / 35 / 18 % | 10,6 s |
| 4 | 104 / 113 / 120 s | 14 / 32 / 50 / 4 % | 11,8 s |
| 5 | 104 / 114 / 120 s | 13 / 33 / 52 / 1 % | 11,8 s |
| 6 | 109 / 120 / 125 s | 14 / 32 / 54 / 0 % | 12,7 s |
| 7 | 111 / 119 / 124 s | 13 / 31 / 56 / 0 % | 12,4 s |
| 8 | 118 / 123 / 128 s | 14 / 31 / 56 / 0 % | 13,1 s |

- Aucune conduite fixe ne gagne plus d’une fois et demie sa part. Partager toujours paie mieux à trois ou quatre, rafler toujours à sept ou huit : il faut regarder la table.
- Les durées sont celles des bots, qui choisissent vite. Avec des personnes, chaque coffre peut durer jusqu’à 60 s de choix.
- Aucun joueur ne gagne 90 % des parties : dans un dilemme, il n’y a pas de bonne réponse. Le jeu suit la règle des jeux sans bonne réponse (`sansBonneReponse`), acceptée par Rocma le 22/12/2026.
- Le secret : deux parties où un seul choix diffère envoient les mêmes vues à tous les autres jusqu’à la révélation. La télé dit qui a choisi, jamais quoi.
