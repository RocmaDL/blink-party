# Fiche de qualité : La roulette à tartes

Ce que seule une personne peut juger. Le reste est vérifié par `npm run verifier-mini-jeu`. Écrire ce qui a été constaté (qui, sur quel appareil, ce qui s’est passé) et la date, au format JJ/MM/AAAA. Un critère sans objet s’écrit « Non applicable : » suivi de la raison.

| Critère | Ce qu’il faut constater | Constat | Date |
| --- | --- | --- | --- |
| `oeil-captures` | Les captures relues une par une. Un sujet par écran, du bon ordre de lecture, rien d’aligné au hasard, conforme à DESIGN.md. Un écran d’attente dit ce qui vient et quand. | À REMPLIR | À REMPLIR |
| `oeil-textes` | Les textes relus. Chaque phrase dit quoi faire, dans les mots d’un joueur. Aucun remplissage. | Relu par Claude, avec la grille de /slop-check : les phrases du canon, la règle, le rappel, le départage et les refus du serveur. Aucune phrase n’accorde un mot avec un pseudo, aucune ne dépasse 60 caractères avec un pseudo de 12 lettres, et la phrase du tir ne nomme jamais la cible. À REMPLIR : les textes propres aux écrans de la télé et du téléphone. | À REMPLIR |
| `oeil-tele` | Sur une vraie télé, à 3 m. Tout se lit. Quelqu’un sans téléphone dit qui gagne et pourquoi. | À REMPLIR | À REMPLIR |
| `oeil-telephones` | Sur un vrai iPhone et un vrai Android. Barres de Safari, clavier, écran verrouillé puis rouvert : rien ne se cache et la partie reprend. | À REMPLIR | À REMPLIR |
| `oeil-premiere-fois` | Compris du premier coup. Quelqu’un qui ne connaît pas le jeu joue juste dès la première question, sans aide. | À REMPLIR | À REMPLIR |
| `oeil-plaisir` | On veut recommencer. Au moins un moment fait réagir la tablée ; noter lequel. | À REMPLIR | À REMPLIR |
| `oeil-bots` | Les bots ont l’air de joueurs. Hésitations, erreurs et réussites crédibles, sans moment où ils se trahissent. | À REMPLIR | À REMPLIR |
| `oeil-reseau` | Wi-Fi coupé en pleine manche. La manche continue avec le repli, et la suivante repart au retour du réseau. | Non applicable : aucun contenu externe. | 22/12/2026 |
| `oeil-son` | Avec et sans le son. Les sons marquent les moments forts sans couvrir les voix ; muet, rien ne manque. | À REMPLIR | À REMPLIR |
| `oeil-contenu` | Contenu relu. Sources notées, droits vérifiés, rien de gênant en famille ; écrire combien de contenus existent. | Relu par Claude : 180 phrases écrites pour ce jeu, sans source extérieure, hormis un proverbe courant (« On n’est jamais mieux servi que par soi-même »). Le jeu est une création originale : charger un canon à la vue de tous et compter les tirs est un principe connu, le nom, l’univers, les textes et les gadgets sont les nôtres. Ni arme ni sang. | 22/12/2026 |

## Mesures

Prises le 22/12/2026 sur des parties de bots, 200 par taille de table. Elles ne remplacent pas une partie entre humains.

| Joueurs | Durée la plus courte, médiane, la plus longue | Tirs par partie | Tirs sur soi | Premier éliminé, fini dans la première moitié | Victoires de qui commence |
| --- | --- | --- | --- | --- | --- |
| 3 | 302 / 327 / 379 s | 20,9 | 24 % | 55 % | 1,26 fois sa part |
| 4 | 301 / 343 / 379 s | 21,3 | 23 % | 28 % | 1,08 fois sa part |
| 5 | 300 / 325 / 380 s | 19,8 | 27 % | 42 % | 1,00 fois sa part |
| 6 | 301 / 319 / 372 s | 19,4 | 20 % | 42 % | 0,75 fois sa part |
| 7 | 301 / 325 / 372 s | 19,4 | 19 % | 44 % | 0,95 fois sa part |
| 8 | 302 / 330 / 376 s | 19,3 | 19 % | 44 % | 0,88 fois sa part |

- Aucune partie coupée par le moteur : la Dernière fournée finit toujours avant.
- Un joueur qui répond dès qu’il le peut n’attend jamais plus de 14,8 s, même quand tous les gadgets sortent (360 parties, de 3 à 8 joueurs).
- À 4 joueurs, contre trois bots, quelqu’un qui connaîtrait l’ordre du canon gagne 100 % des parties, et quelqu’un qui ne joue jamais finit dernier dans 100 % des cas.
