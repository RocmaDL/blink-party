# Fiche de qualité : Passager clandestin

Ce que seule une personne peut juger. Le reste est vérifié par `npm run verifier-mini-jeu`. Écrire ce qui a été constaté (qui, sur quel appareil, ce qui s’est passé) et la date, au format JJ/MM/AAAA. Un critère sans objet s’écrit « Non applicable : » suivi de la raison.

| Critère | Ce qu’il faut constater | Constat | Date |
| --- | --- | --- | --- |
| `oeil-captures` | Les captures relues une par une. Un sujet par écran, du bon ordre de lecture, rien d’aligné au hasard, conforme à DESIGN.md. Un écran d’attente dit ce qui vient et quand. | À REMPLIR | À REMPLIR |
| `oeil-textes` | Les textes relus. Chaque phrase dit quoi faire, dans les mots d’un joueur. Aucun remplissage. | Relu par Claude : la règle, le rappel, le départage, les refus du serveur et les phrases de bilan de traversée (toutes au masculin : « est démasqué », « Il faisait partie de l’équipage »). À REMPLIR : les écrans à voix haute. | À REMPLIR |
| `oeil-tele` | Sur une vraie télé, à 3 m. Tout se lit. Quelqu’un sans téléphone dit qui gagne et pourquoi. | À REMPLIR | À REMPLIR |
| `oeil-telephones` | Sur un vrai iPhone et un vrai Android. Barres de Safari, clavier, écran verrouillé puis rouvert : rien ne se cache et la partie reprend. | À REMPLIR | À REMPLIR |
| `oeil-premiere-fois` | Compris du premier coup. Quelqu’un qui ne connaît pas le jeu joue juste dès la première question, sans aide. | À REMPLIR | À REMPLIR |
| `oeil-plaisir` | On veut recommencer. Au moins un moment fait réagir la tablée ; noter lequel. | À REMPLIR | À REMPLIR |
| `oeil-bots` | Les bots ont l’air de joueurs. Hésitations, erreurs et réussites crédibles, sans moment où ils se trahissent. | À REMPLIR | À REMPLIR |
| `oeil-reseau` | Wi-Fi coupé en pleine manche. La manche continue avec le repli, et la suivante repart au retour du réseau. | Non applicable : aucun contenu externe. | 28/12/2026 |
| `oeil-son` | Avec et sans le son. Les sons marquent les moments forts sans couvrir les voix ; muet, rien ne manque. | À REMPLIR | À REMPLIR |
| `oeil-contenu` | Contenu relu. Sources notées, droits vérifiés, rien de gênant en famille ; écrire combien de contenus existent. | Relu par Claude, liste entière : 144 mots du quotidien (fruits, métiers, animaux, objets, transports, instruments), repris de `contenu/mot-de-travers.json` ; 70 indices de bots par thème et 40 mots vagues pour le passager, écrits pour ce jeu. Rien de gênant en famille. Ni source extérieure ni droits à vérifier. | 28/12/2026 |

## Mesures

Prises le 28/12/2026 par simulation (horloge simulée, 100 parties de bots par taille de table ; 1 200 parties de joueurs au hasard pour la durée). Elles ne remplacent pas une partie entre humains.

| Joueurs | Durée de jeu la plus courte / médiane / la plus longue (bots) | Traversées par partie | Traversées gagnées par le passager (bots) |
| --- | --- | --- | --- |
| 3 | 315 / 347 / 384 s | 8,9 | 34 % |
| 4 | 318 / 349 / 377 s | 7,6 | 18 % |
| 5 | 322 / 348 / 377 s | 7,9 | 15 % |
| 6 | 322 / 351 / 377 s | 8,1 | 13 % |
| 7 | 324 / 351 / 384 s | 8,2 | 14 % |
| 8 | 325 / 345 / 378 s | 8,2 | 13 % |

Joueurs au hasard (réponse entre 0 et 70 s, une fois sur sept jamais, votes au hasard, donc beaucoup de seconds votes), 400 parties à 3, 5 et 8 joueurs : de 337 à 389 s, aucune partie coupée par le moteur. Bots contre un joueur parfait, à 4 : il gagne 95,5 % des parties ; un joueur muet finit dernier 100 % des fois.

La page « jouer seul » (`/dev/mini-jeu/passager-clandestin`) n’a pas pu être ouverte le 28/12/2026 : sur le dépôt monté depuis macOS, `src/dev/Catalogue.tsx` et `src/dev/catalogue.ts` se confondent (même erreur pour tous les jeux). Aucune capture relue.
