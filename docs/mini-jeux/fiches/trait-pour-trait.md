# Fiche de qualité : Trait pour trait

Ce que seule une personne peut juger. Le reste est vérifié par `npm run verifier-mini-jeu`. Écrire ce qui a été constaté (qui, sur quel appareil, ce qui s’est passé) et la date, au format JJ/MM/AAAA. Un critère sans objet s’écrit « Non applicable : » suivi de la raison.

Qui sait la réponse : le dessinateur, et lui seul. Il choisit son mot et doit savoir quoi dessiner. La télé et les autres téléphones ne reçoivent que le dessin, les cases et les lettres tombées : aucun thème, aucune catégorie (`saitLaReponse` dans les essais du jeu).

| Critère | Ce qu’il faut constater | Constat | Date |
| --- | --- | --- | --- |
| `oeil-captures` | Les captures relues une par une. Un sujet par écran, du bon ordre de lecture, rien d’aligné au hasard, conforme à DESIGN.md. Un écran d’attente dit ce qui vient et quand. | Nouvelle version (sans thème, chacun dessine une fois) relue par Claude sur les aperçus du jeu, dans un navigateur : télé en 1920×1080 à 3 et 8 joueurs (choix, feuille blanche, dessin, révélation, personne n’a trouvé, résultats), téléphone de 390, 375 et 360 px (choix, dessin, clavier, mot faux, presque, trouvé, révélation). On lit qui dessine à la télé et « À toi ! » sur chaque téléphone qui doit agir. Corrigé ce jour : le bandeau du téléphone ne touchait pas les bords. Partie entière non regardée. | 28/12/2026 |
| `oeil-textes` | Les textes relus. Chaque phrase dit quoi faire, dans les mots d’un joueur. Aucun remplissage. | Nouvelle version relue par Claude avec la grille de /slop-check : textes de la télé, du téléphone et de l’entraînement. Plus aucune mention d’un thème. Aucune tournure à retirer. | 28/12/2026 |
| `oeil-tele` | Sur une vraie télé, à 3 m. Tout se lit. Quelqu’un sans téléphone dit qui gagne et pourquoi. | À REMPLIR | À REMPLIR |
| `oeil-telephones` | Sur un vrai iPhone et un vrai Android. Barres de Safari, clavier, écran verrouillé puis rouvert : rien ne se cache et la partie reprend. | À REMPLIR | À REMPLIR |
| `oeil-premiere-fois` | Compris du premier coup. Quelqu’un qui ne connaît pas le jeu joue juste dès la première question, sans aide. | À REMPLIR | À REMPLIR |
| `oeil-plaisir` | On veut recommencer. Au moins un moment fait réagir la tablée ; noter lequel. | À REMPLIR | À REMPLIR |
| `oeil-bots` | Les bots ont l’air de joueurs. Hésitations, erreurs et réussites crédibles, sans moment où ils se trahissent. | À REMPLIR : 43 dessins de bots existent. Leurs planches ont été regardées une fois (rendu en image, pas sur l’écran du jeu), chaque mot s’y reconnaît. Personne n’a encore joué contre eux. | À REMPLIR |
| `oeil-reseau` | Wi-Fi coupé en pleine manche. La manche continue avec le repli, et la suivante repart au retour du réseau. | Non applicable : aucun contenu externe, les mots et les dessins sont sur le serveur. | 22/12/2026 |
| `oeil-son` | Avec et sans le son. Les sons marquent les moments forts sans couvrir les voix ; muet, rien ne manque. | À REMPLIR | À REMPLIR |
| `oeil-contenu` | Contenu relu. Sources notées, droits vérifiés, rien de gênant en famille ; écrire combien de contenus existent. | À REMPLIR : 527 mots (147 faciles, 230 moyens, 150 difficiles), sans thème, et 43 dessins, tous écrits pour ce jeu, sans reprise d’un site ni d’un autre jeu. Aucune marque ni personnage. La liste reste à relire par une personne. | À REMPLIR |
