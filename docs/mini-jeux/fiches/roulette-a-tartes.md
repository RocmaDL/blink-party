# Fiche de qualité : La roulette à tartes

Temps : la télé et les téléphones ne montrent le temps restant que dans les 10 dernières secondes des 60 laissées pour viser (demande de Rocma du 28/12/2026). Une fois la cible choisie, les derniers paris ont 10 secondes, toutes affichées.

Règles du 28/12/2026, raccourcies le soir même après un retour de joueurs (« un poil trop long ») : deux manches. La première fait un tour de table, avec 2 vies chacun ; le plus de vies l’emporte. À six joueurs et plus, l’heure peut l’écourter, et l’écran n’annonce alors pas de tour entier. La « Dernière fournée » compte double et se joue jusqu’au dernier en jeu, avec 1 vie chacun et sans nouveau gadget. L’entraînement : un seul canon de quatre projectiles, une consigne par tir.

Ce que seule une personne peut juger. Le reste est vérifié par `npm run verifier-mini-jeu`. Écrire ce qui a été constaté (qui, sur quel appareil, ce qui s’est passé) et la date, au format JJ/MM/AAAA. Un critère sans objet s’écrit « Non applicable : » suivi de la raison.

| Critère | Ce qu’il faut constater | Constat | Date |
| --- | --- | --- | --- |
| `oeil-captures` | Les captures relues une par une. Un sujet par écran, du bon ordre de lecture, rien d’aligné au hasard, conforme à DESIGN.md. Un écran d’attente dit ce qui vient et quand. | Écrans refaits le 30/12/2026 (direction « Clin d’œil »), relus par Claude sur des captures : la scène en 3D à 3 et 8 joueurs, sur des vues préparées pour l’essai, le téléphone en 390 × 664, la télé de secours, et une partie contre des bots filmée sur le téléphone. La table se lit d’un coup d’œil : le canon au centre, un bandeau à la couleur de celui qui joue, les cœurs sous les noms, ce qui reste dans le canon. La pastille « Double crème », jamais photographiée jusque-là, l’est à trois et à huit : elle tient à droite du compte, loin des visages et de la phrase du bas. Au téléphone, viser tient sur un écran, même avec sept cibles et trois gadgets ; parier, c’est deux grands choix, « Tarte » ou « Confettis ». Entarté, la crème coule sur l’écran. Non vus : une partie entière en 3D, un vrai téléphone. | 30/12/2026 |
| `oeil-textes` | Les textes relus. Chaque phrase dit quoi faire, dans les mots d’un joueur. Aucun remplissage. | Relu par Claude, avec la grille de /slop-check : les phrases du canon, la règle, le rappel, le départage et les refus du serveur. Aucune phrase n’accorde un mot avec un pseudo, aucune ne dépasse 60 caractères avec un pseudo de 12 lettres, et la phrase du tir ne nomme jamais la cible. Relus de nouveau le 30/12/2026, après la refonte : les textes des écrans de la télé et du téléphone. | 30/12/2026 |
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
| 3 | 69 / 108 / 162 s | 7,0 | 24 % | 27 % | 1,14 fois sa part |
| 4 | 95 / 144 / 213 s | 9,2 | 18 % | 24 % | 1,00 fois sa part |
| 5 | 123 / 189 / 228 s | 11,5 | 19 % | 46 % | 1,10 fois sa part |
| 6 | 159 / 213 / 260 s | 12,8 | 13 % | 37 % | 1,38 fois sa part |
| 7 | 202 / 246 / 308 s | 14,7 | 15 % | 51 % | 1,01 fois sa part |
| 8 | 222 / 274 / 339 s | 15,9 | 16 % | 40 % | 1,00 fois sa part |

Les bots répondent en 1,5 à 6 s. Avec un délai de 4 à 14 s par geste, plus proche d’une tablée, sur 100 parties par table :

| Joueurs | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | --- | --- | --- | --- | --- | --- |
| Avant le raccourcissement, en moyenne | 306 s | 296 s | 319 s | 348 s | 376 s | 404 s |
| Durée moyenne | 148 s | 206 s | 237 s | 244 s | 271 s | 310 s |
| La plus longue | 234 s | 295 s | 324 s | 307 s | 339 s | 387 s |
| N’ont jamais visé de la partie | 1 % | 3 % | 4 % | 8 % | 8 % | 13 % |

- Une table où personne ne touche son téléphone finit d’elle-même en 284 à 686 s selon la table (30 parties), avant les 720 s du garde-fou.
- Un joueur qui répond dès qu’il le peut n’attend jamais plus de 15 s, même quand tous les gadgets sortent (90 parties de l’essai serveur, de 3 à 8 joueurs).
- Quand plusieurs gadgets sortis juste avant la fin de la première manche ont déjà fait attendre la table, l’écran de fin de manche est sauté, et la Dernière fournée se charge tout de suite.
