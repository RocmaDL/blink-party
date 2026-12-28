# Fiche de qualité : Ça va sauter

Ce que seule une personne peut juger. Le reste est vérifié par `npm run verifier-mini-jeu`. Écrire ce qui a été constaté (qui, sur quel appareil, ce qui s’est passé) et la date, au format JJ/MM/AAAA. Un critère sans objet s’écrit « Non applicable : » suivi de la raison.

Sans chrono : l’heure de l’explosion est secrète, un compte à rebours à la télé la donnerait. La mèche dit seulement quand la flamme entre dans la bombe ; l’explosion vient ensuite, sans prévenir.

Battements et éclairs, mesurés le 22/12/2026 sur les images de trois films (vues réelles à 8 joueurs, Chrome sans fenêtre) : flamme dedans, le bord rouge de la télé bat 1,13 à 1,14 fois par seconde, sans s’éteindre. Chaque explosion fait un seul éclair, et 8 s séparent les deux explosions du premier film. La limite est de trois par seconde. Au pire, 1,8 % de l’image dépasse cette limite : le contour des lettres de la bombe quand elle tremble. Avec « moins d’animations », ni battement, ni éclair, ni tremblement ; la mèche, les couleurs et les textes restent. Les mêmes mesures n’ont pas été refaites sur une vraie télé.

Touches du clavier : 36 à 39 px de large selon le téléphone, 60 à 71 px de haut. Dix touches par rangée ne tiennent pas à 48 px sur 360 px ; `cibles-48` accepte donc une largeur plus petite pour ce clavier.

| Critère | Ce qu’il faut constater | Constat | Date |
| --- | --- | --- | --- |
| `oeil-captures` | Les captures relues une par une. Un sujet par écran, du bon ordre de lecture, rien d’aligné au hasard, conforme à DESIGN.md. Un écran d’attente dit ce qui vient et quand. | Relu par Claude, les 28 captures de la commande (télé à 3 et 8 joueurs, iPhone SE, Android de 360 px), les photos de deux parties entières contre des bots, à 3 et à 8 joueurs, et des films regardés image par image. La bombe d’abord, puis qui l’a, puis son mot. Le téléphone dit combien de passages restent, et montre les lettres en grand à qui est juste après ; il ne dit pas quand la bombe saute, c’est la règle. Corrigé ce jour : la fumée passait devant un nom, le bord rouge teintait la fin d’un mot long et « Manche 1 », la flamme frôlait les pseudos de 12 lettres, l’écran sautait à chaque lettre tapée flamme dedans, « À toi ! » revenait quand on effaçait tout. | 22/12/2026 |
| `oeil-textes` | Les textes relus. Chaque phrase dit quoi faire, dans les mots d’un joueur. Aucun remplissage. | Relu par Claude, tous les textes de la télé et du téléphone, avec la grille de /slop-check. À l’explosion, plus aucun mot n’est donné : le joueur suivant ne peut pas s’en servir. « éliminé » est devenu « hors jeu », sans genre, lecteurs d’écran compris. Une ligne sans point dit « aucun mot » au lieu d’un 0 seul. | 22/12/2026 |
| `oeil-tele` | Sur une vraie télé, à 3 m. Tout se lit. Quelqu’un sans téléphone dit qui gagne et pourquoi. | À REMPLIR | À REMPLIR |
| `oeil-telephones` | Sur un vrai iPhone et un vrai Android. Barres de Safari, clavier, écran verrouillé puis rouvert : rien ne se cache et la partie reprend. | À REMPLIR | À REMPLIR |
| `oeil-premiere-fois` | Compris du premier coup. Quelqu’un qui ne connaît pas le jeu joue juste dès la première question, sans aide. | À REMPLIR | À REMPLIR |
| `oeil-plaisir` | On veut recommencer. Au moins un moment fait réagir la tablée ; noter lequel. | À REMPLIR | À REMPLIR |
| `oeil-bots` | Les bots ont l’air de joueurs. Hésitations, erreurs et réussites crédibles, sans moment où ils se trahissent. | À REMPLIR | À REMPLIR |
| `oeil-reseau` | Wi-Fi coupé en pleine manche. La manche continue avec le repli, et la suivante repart au retour du réseau. | Non applicable : aucun contenu externe, le dictionnaire est sur le serveur. | 22/12/2026 |
| `oeil-son` | Avec et sans le son. Les sons marquent les moments forts sans couvrir les voix ; muet, rien ne manque. | À REMPLIR | À REMPLIR |
| `oeil-contenu` | Contenu relu. Sources notées, droits vérifiés, rien de gênant en famille ; écrire combien de contenus existent. | À REMPLIR : 424 064 mots acceptés (dictionnaire Dicollecte, MPL 2.0, source dans `ca-va-sauter-dico/LISEZMOI.md`), 1 076 suites de lettres, 3 016 mots courants écrits pour ce jeu et montrés en exemple. Le dictionnaire accepte aussi les gros mots qu’un joueur taperait. | À REMPLIR |
