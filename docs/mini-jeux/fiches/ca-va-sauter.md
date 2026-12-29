# Fiche de qualité : Ça va sauter

Ce que seule une personne peut juger. Le reste est vérifié par `npm run verifier-mini-jeu`. Écrire ce qui a été constaté (qui, sur quel appareil, ce qui s’est passé) et la date, au format JJ/MM/AAAA. Un critère sans objet s’écrit « Non applicable : » suivi de la raison.

Sans chrono : l’heure de l’explosion est secrète, un compte à rebours la donnerait. La télé montre une tension, de 0 à 1. La bombe chauffe à chaque seconde, plus vite quand les mots s’enchaînent, et de plus en plus vite chez un joueur qui sèche. La tension ne redescend jamais, sauf à la bombe suivante. À 0,8, c’est le point de non-retour : le courant saute, et l’explosion tombe de 5 à 13 s plus tard, sans que personne sache combien. Trouver un mot à ce moment-là refile la bombe, sans la calmer.

Règles depuis le 28/12/2026 : une seule vie, une seule partie. La bombe qui saute élimine ; le premier éliminé est dernier, le dernier debout gagne. Au premier tour de table la bombe est froide : pas de mot en 15 s, elle passe sans sauter, et personne n’est éliminé avant d’avoir joué. Ensuite la mèche raccourcit à chaque mot et à chaque éliminé, les lettres se corsent, et à deux la partie s’annonce comme un duel.

Durées simulées le 28/12/2026 avec ces réglages, en temps de jeu : 40 parties de bots par nombre de joueurs, puis 12 parties où personne ne tape rien.

| Joueurs | Bots, médiane | 95 % des parties sous | Personne ne tape, médiane |
| --- | --- | --- | --- |
| 3 | 1 min 33 s | 1 min 56 s | 1 min 41 s |
| 4 | 2 min 16 s | 2 min 40 s | 2 min 23 s |
| 6 | 3 min 43 s | 4 min 15 s | 3 min 45 s |
| 8 | 4 min 54 s | 5 min 27 s | 5 min 02 s |

La plus longue des parties simulées dure 5 min 36 s, à huit. La panique dure de 7 à 15 s (10 s en médiane) dans 80 % des cas. À trois et à quatre, la partie est courte : deux ou trois explosions suffisent à la finir.

La bête : à partir de 0,5, ses pas font sauter l’image et les joueurs ; ses yeux suivent celui qui tient la bombe, et elle grogne dès 0,7. C’est un grognement d’animal, pas une voix. Un essaim tourne autour du joueur visé dès 0,58.

La fausse fin : trois bombes sur quatre, à un moment tiré au hasard dans la panique, tout s’éteint et se tait 0,7 s, comme juste avant l’explosion. Deux yeux avancent dans le noir, des mâchoires claquent sur l’écran, et la partie reprend. Le serveur n’en sait rien : la mèche brûle pendant ce temps, et les lettres restent lisibles et jouables.

L’explosion est à la hauteur de la panique (demande de Rocma, 28/12/2026). L’image se fige, puis un blanc, une boule de feu qui avale l’écran, la fumée noire ; quand la fumée se déchire, la bête est là, plus grande que l’image, et elle rugit. Toute l’image tremble, les gravats volent vers la salle, les joueurs sont projetés. Tout suit une seule valeur, `puissance` (`logique.ts`) : moitié moins à l’essai, déjà forte à la première bombe, au maximum à la dernière.

La vitre : chaque explosion laisse un impact de plus, jusqu’à la fin de la partie.

Son : aucune voix pendant le jeu (demande de Rocma, 28/12/2026). Tout monte avec la tension : le tic-tac, le cœur, les alarmes, les coups de métal, les pas de la bête, et un fond calculé en direct qui grimpe sans fin. Le film de présentation garde sa voix, il explique la règle.

Les téléphones sonnent aussi : le compteur Geiger crépite chez celui qui tient la bombe ; passé 0,8, un hurlement partout, puis chaque téléphone bipe sa note, à un demi-ton du voisin ; l’explosion éclate sur tous. Ils se taisent si le Capitaine coupe le son.

Relevé le 28/12/2026 sur une partie filmée à quatre téléphones : un silence net de 0,4 s précède chaque explosion, le moment le plus fort de la partie. Sa première seconde dépasse les six dernières secondes de panique de 5,6 dB à la première bombe, 6,4 à la deuxième, 6,5 à la troisième ; de 7 à 8 dB entre 120 et 2 000 Hz, ce qu’une télé rend le mieux. La sortie est plafonnée à 0,93 : elle ne peut pas saturer. À la fausse fin, le claquement et les mâchoires tombent à moins de 0,05 s l’un de l’autre.

Éclairs : mesurés sur les 3 697 images de cette partie, point par point (variation de luminance d’au moins 10 %, dans un sens puis dans l’autre). Sur une même seconde, jamais plus de trois éclairs, sauf sur 2 % de l’écran au plus (la pancarte claire quand la caméra bouge, la neige, les petites lumières). Le grand éclair de l’explosion est seul. Avec « moins d’animations » : ni tremblement, ni panne d’image, ni éclair, ni image figée, ni essaim, ni mâchoires ; les paliers, les couleurs, les textes et les sons restent.

Touches du clavier : 36 à 39 px de large selon le téléphone, 60 à 71 px de haut. Dix touches par rangée ne tiennent pas à 48 px sur 360 px ; `cibles-48` accepte donc une largeur plus petite pour ce clavier.

| Critère | Ce qu’il faut constater | Constat | Date |
| --- | --- | --- | --- |
| `oeil-captures` | Les captures relues une par une. Un sujet par écran, du bon ordre de lecture, rien d’aligné au hasard, conforme à DESIGN.md. Un écran d’attente dit ce qui vient et quand. | Relues une par une : 20 écrans de télé en 1920 × 1080 (accueil, prêts, chaque palier, trois, quatre et huit joueurs, refus, souffle, duel, essai, explosion, résultats), 11 écrans de téléphone en 390 × 844 et en 375 × 547, l’explosion à sept instants, les versions en mouvement réduit, et des parties jouées sur `/dev/mini-jeu/ca-va-sauter`. À chaque palier, les lettres, le joueur visé et le mot tapé se lisent, tremblements et fissures compris. Corrigé en relisant : l’éclair passait devant les noms, « Boum ! » touchait un long pseudo à huit joueurs, les lettres débordaient des téléphones simulés, et un refus serrait les touches sur iPhone SE. Les 28 captures du banc relues de nouveau après l’explosion qui grandit à chaque bombe : rien à corriger. À revoir sur une vraie télé : l’image figée en négatif, 0,4 s, où le mot n’a pas à se lire. | 28/12/2026 |
| `oeil-textes` | Les textes relus. Chaque phrase dit quoi faire, dans les mots d’un joueur. Aucun remplissage. | Tous les textes du jeu relus dans le code : consignes de la télé et du téléphone, refus, départage, résultats, ruban d’alerte. Un refus dit pourquoi (« pas dans le dictionnaire », « il manque OUR »). Le téléphone tutoie, la télé parle à la table. Règle de 102 caractères, rappel de 61 ; ni tiret cadratin ni phrase de remplissage. Les mots s’écrivent sans accents, comme sur le clavier du jeu : « ETABLISSEMENT ». | 28/12/2026 |
| `oeil-tele` | Sur une vraie télé, à 3 m. Tout se lit. Quelqu’un sans téléphone dit qui gagne et pourquoi. | À REMPLIR | À REMPLIR |
| `oeil-telephones` | Sur un vrai iPhone et un vrai Android. Barres de Safari, clavier, écran verrouillé puis rouvert : rien ne se cache et la partie reprend. | À REMPLIR | À REMPLIR |
| `oeil-premiere-fois` | Compris du premier coup. Quelqu’un qui ne connaît pas le jeu joue juste dès la première question, sans aide. | À REMPLIR | À REMPLIR |
| `oeil-plaisir` | On veut recommencer. Au moins un moment fait réagir la tablée ; noter lequel. | À REMPLIR | À REMPLIR |
| `oeil-bots` | Les bots ont l’air de joueurs. Hésitations, erreurs et réussites crédibles, sans moment où ils se trahissent. | À REMPLIR | À REMPLIR |
| `oeil-reseau` | Wi-Fi coupé en pleine manche. La manche continue avec le repli, et la suivante repart au retour du réseau. | Non applicable : aucun contenu externe, le dictionnaire est sur le serveur. | 22/12/2026 |
| `oeil-son` | Avec et sans le son. Les sons marquent les moments forts sans couvrir les voix ; muet, rien ne manque. | À REMPLIR | À REMPLIR |
| `oeil-contenu` | Contenu relu. Sources notées, droits vérifiés, rien de gênant en famille ; écrire combien de contenus existent. | À REMPLIR : 424 064 mots acceptés (dictionnaire Dicollecte, MPL 2.0, source dans `ca-va-sauter-dico/LISEZMOI.md`), 1 076 suites de lettres, 3 016 mots courants écrits pour ce jeu et montrés en exemple. Le dictionnaire accepte aussi les gros mots qu’un joueur taperait. | À REMPLIR |
