# Fiche de qualité : La roulette à tartes

Temps : la télé et les téléphones ne montrent le temps restant que dans les 10 dernières secondes des 60 laissées pour viser (demande de Rocma du 28/12/2026). Une fois la cible choisie, les derniers paris ont 10 secondes, toutes affichées.

Règles du 28/12/2026 : deux manches. La première dure 3 tours de table à trois joueurs, 2 à quatre ou cinq, 1 au-delà ; chacun a 2 vies et le plus de vies l’emporte. La « Dernière fournée » compte double et se joue jusqu’au dernier en jeu, avec 1 vie chacun, 2 à trois joueurs. L’entraînement : un seul canon de quatre projectiles, une consigne par tir.

Ce que seule une personne peut juger. Le reste est vérifié par `npm run verifier-mini-jeu`. Écrire ce qui a été constaté (qui, sur quel appareil, ce qui s’est passé) et la date, au format JJ/MM/AAAA. Un critère sans objet s’écrit « Non applicable : » suivi de la raison.

| Critère | Ce qu’il faut constater | Constat | Date |
| --- | --- | --- | --- |
| `oeil-captures` | Les captures relues une par une. Un sujet par écran, du bon ordre de lecture, rien d’aligné au hasard, conforme à DESIGN.md. Un écran d’attente dit ce qui vient et quand. | Relu par Claude sur des captures : la scène 3D à 4 et 8 joueurs et à l’entraînement, le téléphone en 390 × 844 et 375 × 547, la télé de secours. Corrigés en regardant : le compteur du canon caché par la consigne, l’onomatopée posée sur la bande du tour, les tuiles trop petites sur un grand téléphone. À REMPLIR : la pastille « Double crème » de la scène 3D, jamais photographiée. | À REMPLIR |
| `oeil-textes` | Les textes relus. Chaque phrase dit quoi faire, dans les mots d’un joueur. Aucun remplissage. | Relu par Claude, avec la grille de /slop-check : les phrases du canon, la règle, le rappel, le départage et les refus du serveur. Aucune phrase n’accorde un mot avec un pseudo, aucune ne dépasse 60 caractères avec un pseudo de 12 lettres, et la phrase du tir ne nomme jamais la cible. Relus aussi : les textes des écrans de la télé et du téléphone. | 28/12/2026 |
| `oeil-tele` | Sur une vraie télé, à 3 m. Tout se lit. Quelqu’un sans téléphone dit qui gagne et pourquoi. | À REMPLIR | À REMPLIR |
| `oeil-telephones` | Sur un vrai iPhone et un vrai Android. Barres de Safari, clavier, écran verrouillé puis rouvert : rien ne se cache et la partie reprend. | À REMPLIR | À REMPLIR |
| `oeil-premiere-fois` | Compris du premier coup. Quelqu’un qui ne connaît pas le jeu joue juste dès la première question, sans aide. | À REMPLIR | À REMPLIR |
| `oeil-plaisir` | On veut recommencer. Au moins un moment fait réagir la tablée ; noter lequel. | À REMPLIR | À REMPLIR |
| `oeil-bots` | Les bots ont l’air de joueurs. Hésitations, erreurs et réussites crédibles, sans moment où ils se trahissent. | À REMPLIR | À REMPLIR |
| `oeil-reseau` | Wi-Fi coupé en pleine manche. La manche continue avec le repli, et la suivante repart au retour du réseau. | Non applicable : aucun contenu externe. | 22/12/2026 |
| `oeil-son` | Avec et sans le son. Les sons marquent les moments forts sans couvrir les voix ; muet, rien ne manque. | À REMPLIR | À REMPLIR |
| `oeil-contenu` | Contenu relu. Sources notées, droits vérifiés, rien de gênant en famille ; écrire combien de contenus existent. | Relu par Claude : 179 phrases écrites pour ce jeu, dont 5 pour l’entraînement, sans source extérieure, hormis un proverbe courant (« On n’est jamais mieux servi que par soi-même »). Le jeu est une création originale : charger un canon à la vue de tous et compter les tirs est un principe connu, le nom, l’univers, les textes et les gadgets sont les nôtres. Ni arme ni sang. | 28/12/2026 |

## Mesures

Prises le 28/12/2026 sur des parties de bots, 200 par taille de table. Elles ne remplacent pas une partie entre humains.

| Joueurs | Durée la plus courte, médiane, la plus longue | Tirs par partie | Tirs sur soi | Premier éliminé, fini dans la première moitié | Victoires de qui commence |
| --- | --- | --- | --- | --- | --- |
| 3 | 168 / 259 / 390 s | 15,5 | 20 % | 52 % | 1,01 fois sa part |
| 4 | 140 / 230 / 313 s | 13,0 | 25 % | 34 % | 1,28 fois sa part |
| 5 | 199 / 291 / 394 s | 16,1 | 26 % | 41 % | 1,25 fois sa part |
| 6 | 200 / 264 / 354 s | 14,2 | 19 % | 37 % | 0,78 fois sa part |
| 7 | 243 / 323 / 421 s | 16,8 | 21 % | 45 % | 1,54 fois sa part |
| 8 | 297 / 362 / 441 s | 18,6 | 20 % | 39 % | 0,92 fois sa part |

Les bots répondent en 1,5 à 6 s. Avec un délai de 4 à 14 s par geste, plus proche d’une tablée, sur 60 parties par table :

| Joueurs | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | --- | --- | --- | --- | --- | --- |
| Durée moyenne | 306 s | 295 s | 322 s | 348 s | 377 s | 410 s |
| La plus longue | 474 s | 395 s | 379 s | 415 s | 450 s | 479 s |

- Une table où personne ne touche son téléphone finit d’elle-même en 358 à 700 s selon la table (15 parties), avant les 780 s du garde-fou.
- Un joueur qui répond dès qu’il le peut n’attend jamais plus de 15 s, même quand tous les gadgets sortent (90 parties de l’essai serveur, de 3 à 8 joueurs).
- Dans 3 à 8 % des parties, des gadgets sortis juste avant la fin de la première manche ont déjà fait attendre la table : l’écran de fin de manche est alors sauté, et la Dernière fournée se charge tout de suite.
