# Fiche de qualité : Tout pour ma pomme

Ce que seule une personne peut juger. Le reste est vérifié par `npm run verifier-mini-jeu`. Écrire ce qui a été constaté (qui, sur quel appareil, ce qui s’est passé) et la date, au format JJ/MM/AAAA. Un critère sans objet s’écrit « Non applicable : » suivi de la raison.

| Critère | Ce qu’il faut constater | Constat | Date |
| --- | --- | --- | --- |
| `oeil-captures` | Les captures relues une par une. Un sujet par écran, du bon ordre de lecture, rien d’aligné au hasard, conforme à DESIGN.md. Un écran d’attente dit ce qui vient et quand. | À REMPLIR | À REMPLIR |
| `oeil-textes` | Les textes relus. Chaque phrase dit quoi faire, dans les mots d’un joueur. Aucun remplissage. | Relu par Claude : les phrases de la télé, la règle, le rappel, le départage et les refus du serveur. Aucune phrase n’accorde un mot avec un pseudo, aucune ne dépasse 60 caractères avec un pseudo de 12 lettres. À REMPLIR : les textes propres aux écrans de la télé et du téléphone. | À REMPLIR |
| `oeil-tele` | Sur une vraie télé, à 3 m. Tout se lit. Quelqu’un sans téléphone dit qui gagne et pourquoi. | À REMPLIR | À REMPLIR |
| `oeil-telephones` | Sur un vrai iPhone et un vrai Android. Barres de Safari, clavier, écran verrouillé puis rouvert : rien ne se cache et la partie reprend. | À REMPLIR | À REMPLIR |
| `oeil-premiere-fois` | Compris du premier coup. Quelqu’un qui ne connaît pas le jeu joue juste dès la première question, sans aide. | À REMPLIR | À REMPLIR |
| `oeil-plaisir` | On veut recommencer. Au moins un moment fait réagir la tablée ; noter lequel. | À REMPLIR | À REMPLIR |
| `oeil-bots` | Les bots ont l’air de joueurs. Hésitations, erreurs et réussites crédibles, sans moment où ils se trahissent. | À REMPLIR | À REMPLIR |
| `oeil-reseau` | Wi-Fi coupé en pleine manche. La manche continue avec le repli, et la suivante repart au retour du réseau. | Non applicable : aucun contenu externe. | 22/12/2026 |
| `oeil-son` | Avec et sans le son. Les sons marquent les moments forts sans couvrir les voix ; muet, rien ne manque. | À REMPLIR | À REMPLIR |
| `oeil-contenu` | Contenu relu. Sources notées, droits vérifiés, rien de gênant en famille ; écrire combien de contenus existent. | Relu par Claude : 133 phrases écrites pour ce jeu, sans source extérieure. Le jeu est une création originale : le dilemme (partager ou tout prendre) est une idée connue de la théorie des jeux, le nom, le coffre de chocolat, les pions, les règles de promesse et les textes sont les nôtres. Ni prison ni police. | 22/12/2026 |

## Mesures

Prises le 22/12/2026 par simulation, 200 parties par taille de table et par stratégie. Elles ne remplacent pas une partie entre humains.

| Joueurs | Durée la plus courte, médiane, la plus longue | Manches | Coffres de table partagés / raflés / en bagarre |
| --- | --- | --- | --- |
| 3 | 304 / 322 / 346 s | 10,3 | 28 / 34 / 38 % |
| 4 | 305 / 324 / 351 s | 9,5 | 29 / 34 / 37 % |
| 5 | 308 / 326 / 351 s | 9,0 | 32 / 34 / 34 % |
| 6 | 306 / 329 / 355 s | 8,6 | 35 / 31 / 35 % |
| 7 | 308 / 326 / 356 s | 8,2 | 35 / 32 / 33 % |
| 8 | 309 / 334 / 358 s | 8,0 | 38 / 28 / 34 % |

Parties gagnées par une personne contre des bots des quatre caractères, selon sa façon de jouer :

| Joueurs | Part juste | Toujours partager | Toujours rafler, annoncé / en douce | Au hasard | Qui lit la table | Qui lit la table finit devant le hasard |
| --- | --- | --- | --- | --- | --- | --- |
| 3 | 33 % | 27 % | 31 / 25 % | 46 % | 65 % | 82 % |
| 4 | 25 % | 18 % | 18 / 18 % | 29 % | 56 % | 78 % |
| 5 | 20 % | 12 % | 10 / 8 % | 24 % | 55 % | 84 % |
| 6 | 17 % | 10 % | 14 / 14 % | 28 % | 49 % | 78 % |
| 7 | 14 % | 5 % | 16 / 16 % | 29 % | 52 % | 78 % |
| 8 | 13 % | 9 % | 16 / 15 % | 34 % | 47 % | 76 % |

- Montants réglés : le coffre grossit de 3 pièces par joueur à chaque manche, sinon une rafle réussie au premier coffre décidait de la partie. Tenir « Je partage » rapporte 40 % d’une part, sinon partager ne gagnait jamais à huit. Tenir « Je rafle » rapporte 2 pièces.
- Répondre au hasard gagne 34 % des parties à huit, pour une part juste de 13 %. C’est trop, et c’est assumé : des bots plus méfiants le ramenaient à 18 % au simulateur, mais la moitié des coffres de table finissaient alors en bagarre.
- Le plus gros coup fait la victoire dans 65 % des parties à trois et 94 % à huit. C’est voulu : qui rafle seul prend tout.
- Aucun joueur ne gagne 90 % des parties : dans un dilemme, il n’y a pas de bonne réponse. Le jeu suit la règle des jeux sans bonne réponse (`sansBonneReponse`), acceptée par Rocma le 22/12/2026.
- L’attente entre un choix et la promesse suivante : à trois, 15 s au plus pour qui répond aussitôt (5 parties du contrôle). À huit, 23,7 s de révélation, de bilan et d’annonce, plus le temps que les autres mettent à choisir.
- Le secret : deux parties où un seul choix diffère envoient les mêmes vues, aux mêmes heures, à tous les autres jusqu’à la révélation. Seul le coup « fuite » fait exception, par règle : la télé compte les mains toutes les 2 s, sans dire lesquelles.
