# Fiche de qualité : Passager clandestin

Ce que seule une personne peut juger. Le reste est vérifié par `npm run verifier-mini-jeu`. Écrire ce qui a été constaté (qui, sur quel appareil, ce qui s’est passé) et la date, au format JJ/MM/AAAA. Un critère sans objet s’écrit « Non applicable : » suivi de la raison.

| Critère | Ce qu’il faut constater | Constat | Date |
| --- | --- | --- | --- |
| `oeil-captures` | Les captures relues une par une. Un sujet par écran, du bon ordre de lecture, rien d’aligné au hasard, conforme à DESIGN.md. Un écran d’attente dit ce qui vient et quand. | Écrans refaits le 30/12/2026 (direction « Clin d’œil »), relus par Claude sur les aperçus : la télé à 3, 4, 5 et 8 joueurs, et le téléphone en 390 × 664. Chacun a un billet, son pion debout dessus. Une paupière fermée cache l’indice tant que tous n’ont pas répondu. Au vote, la question est en haut, les indices en grand sur les billets, une coche pour qui a voté. Ceux qui sont descendus restent à leur place, pâles. Au verdict, celui qui descend s’enfonce derrière la colline, ses voix écrites dessous. À huit, la coche couvre un bout du pion. Non vus : une partie entière, un vrai téléphone. | 30/12/2026 |
| `oeil-textes` | Les textes relus. Chaque phrase dit quoi faire, dans les mots d’un joueur. Aucun remplissage. | Relu par Claude : la règle, le rappel, le départage, les refus du serveur et les phrases de bilan de traversée (toutes au masculin : « est démasqué », « Il faisait partie de l’équipage »). À REMPLIR : les écrans à voix haute. | À REMPLIR |
| `oeil-tele` | Sur une vraie télé, à 3 m. Tout se lit. Quelqu’un sans téléphone dit qui gagne et pourquoi. | À REMPLIR | À REMPLIR |
| `oeil-telephones` | Sur un vrai iPhone et un vrai Android. Barres de Safari, clavier, écran verrouillé puis rouvert : rien ne se cache et la partie reprend. | À REMPLIR | À REMPLIR |
| `oeil-premiere-fois` | Compris du premier coup. Quelqu’un qui ne connaît pas le jeu joue juste dès la première question, sans aide. | À REMPLIR | À REMPLIR |
| `oeil-plaisir` | On veut recommencer. Au moins un moment fait réagir la tablée ; noter lequel. | À REMPLIR | À REMPLIR |
| `oeil-bots` | Les bots ont l’air de joueurs. Hésitations, erreurs et réussites crédibles, sans moment où ils se trahissent. | À REMPLIR | À REMPLIR |
| `oeil-reseau` | Wi-Fi coupé en pleine manche. La manche continue avec le repli, et la suivante repart au retour du réseau. | Non applicable : aucun contenu externe. | 28/12/2026 |
| `oeil-son` | Avec et sans le son. Les sons marquent les moments forts sans couvrir les voix ; muet, rien ne manque. | À REMPLIR | À REMPLIR |
| `oeil-contenu` | Contenu relu. Sources notées, droits vérifiés, rien de gênant en famille ; écrire combien de contenus existent. | Relu par Claude, liste entière : 144 mots du quotidien (fruits, métiers, animaux, objets, transports, instruments), repris de `contenu/mot-de-travers.json` ; 70 indices de bots par thème et 40 mots vagues pour le passager, écrits pour ce jeu. Rien de gênant en famille. Ni source extérieure ni droits à vérifier. | 28/12/2026 |

## Mesures

Prises le 29/12/2026 par simulation, après le passage au contrat des manches (une seule traversée, trois manches au plus, 60 s par action ; spécification, section 1 quater). Horloge simulée, 100 parties de bots par taille de table. Elles ne remplacent pas une partie entre humains.

| Joueurs | Durée de jeu la plus courte / médiane / la plus longue (bots) | Traversées gagnées par le passager (bots) |
| --- | --- | --- |
| 3 | 25 / 38 / 94 s | 22 % |
| 4 | 32 / 41 / 104 s | 12 % |
| 8 | 34 / 42 / 95 s | 3 % |

Personne ne répond : 374 s (3 × (60 s d’indices + 60 s de vote + 3 s de révélation) + 5 s de bilan), bien sous le garde-fou de 754 s. Tout le monde répond aussitôt : 12 s à 3 joueurs, 16 s à 8. Question restée ouverte le moins longtemps quand personne ne répond : 60 s. Entraînement le plus long : 53 s. Bots contre un joueur parfait, à 4 : il gagne 92 % des parties ; un joueur muet finit dernier 100 % des fois ; un bot passe devant un joueur moyen 56 % des fois.

La page « jouer seul » (`/dev/mini-jeu/passager-clandestin`) n’a pas été ouverte le 29/12/2026, et les critères mesurés dans un navigateur n’ont pas tourné (pas de Chromium dans le conteneur). Les captures ont été relues le lendemain : voir `oeil-captures`.
