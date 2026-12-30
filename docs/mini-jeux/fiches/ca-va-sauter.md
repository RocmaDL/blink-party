# Fiche de qualité : Ça va sauter

Ce que seule une personne peut juger. Le reste est vérifié par `npm run verifier-mini-jeu`. Écrire ce qui a été constaté (qui, sur quel appareil, ce qui s’est passé) et la date, au format JJ/MM/AAAA. Un critère sans objet s’écrit « Non applicable : » suivi de la raison.

Sans chrono : l’heure de l’explosion est secrète, un compte à rebours la donnerait. La télé montre une tension, de 0 à 1. La bombe chauffe à chaque seconde, plus vite quand les mots s’enchaînent, et de plus en plus vite chez un joueur qui sèche. La tension ne redescend jamais, sauf à la bombe suivante. À 0,8, c’est le point de non-retour : l’image ferme les paupières un instant, et l’explosion tombe de 5 à 13 s plus tard, sans que personne sache combien. Trouver un mot à ce moment-là refile la bombe, sans la calmer.

Règles depuis le 28/12/2026 : une seule vie, une seule partie. La bombe qui saute élimine ; le premier éliminé est dernier, le dernier debout gagne. Au premier tour de table la bombe est froide : pas de mot en 15 s, elle passe sans sauter, et personne n’est éliminé avant d’avoir joué. Ensuite la mèche raccourcit à chaque mot et à chaque éliminé, les lettres se corsent, et à deux la partie s’annonce comme un duel.

Durées simulées le 28/12/2026 avec ces réglages, en temps de jeu : 40 parties de bots par nombre de joueurs, puis 12 parties où personne ne tape rien.

| Joueurs | Bots, médiane | 95 % des parties sous | Personne ne tape, médiane |
| --- | --- | --- | --- |
| 3 | 1 min 33 s | 1 min 56 s | 1 min 41 s |
| 4 | 2 min 16 s | 2 min 40 s | 2 min 23 s |
| 6 | 3 min 43 s | 4 min 15 s | 3 min 45 s |
| 8 | 4 min 54 s | 5 min 27 s | 5 min 02 s |

La plus longue des parties simulées dure 5 min 36 s, à huit. La panique dure de 7 à 15 s (10 s en médiane) dans 80 % des cas. À trois et à quatre, la partie est courte : deux ou trois explosions suffisent à la finir.

La bête : à partir de 0,5, ses pas font sauter l’image et les joueurs. Son ombre se lève derrière la bombe, elle grogne dès 0,7, et ses yeux s’ouvrent à 0,8. C’est un grognement d’animal, pas une voix. Un essaim tourne autour du joueur visé dès 0,58.

La fausse fin : trois bombes sur quatre, à un moment tiré au hasard dans la panique, les paupières de l’image se ferment et tout se tait 0,7 s, comme juste avant l’explosion. Deux yeux avancent sur les paupières closes, des mâchoires claquent sur l’écran, et la partie reprend. Le serveur n’en sait rien : la mèche brûle pendant ce temps, et les lettres restent lisibles et jouables.

L’explosion est à la hauteur de la panique (demande de Rocma, 28/12/2026). L’image se fige en négatif, puis un éclair crème, une boule de feu qui avale l’écran, une fumée bleu nuit ; quand la fumée se déchire, la bête est là, plus grande que l’image, et elle rugit. Toute l’image tremble, les gravats volent vers la salle, les joueurs sont projetés. Tout suit une seule valeur, `puissance` (`logique.ts`) : moitié moins à l’essai, déjà forte à la première bombe, au maximum à la dernière.

La vitre : chaque explosion laisse un impact de plus, jusqu’à la fin de la partie.

Son : aucune voix pendant le jeu (demande de Rocma, 28/12/2026). Tout monte avec la tension : le tic-tac, le cœur, les alarmes, les coups de métal, les pas de la bête, et un fond calculé en direct qui grimpe sans fin. Le film de présentation garde sa voix, il explique la règle.

Les téléphones sonnent aussi : le compteur Geiger crépite chez celui qui tient la bombe ; passé 0,8, un hurlement partout, puis chaque téléphone bipe sa note, à un demi-ton du voisin ; l’explosion éclate sur tous. Ils se taisent si le Capitaine coupe le son.

Relevé le 28/12/2026 sur une partie filmée à quatre téléphones : un silence net de 0,4 s précède chaque explosion, le moment le plus fort de la partie. Sa première seconde dépasse les six dernières secondes de panique de 5,6 dB à la première bombe, 6,4 à la deuxième, 6,5 à la troisième ; de 7 à 8 dB entre 120 et 2 000 Hz, ce qu’une télé rend le mieux. La sortie est plafonnée à 0,93 : elle ne peut pas saturer. À la fausse fin, le claquement et les mâchoires tombent à moins de 0,05 s l’un de l’autre.

Éclairs : la règle est tenue. Contre l’épilepsie, pas plus de trois par seconde au même endroit, sauf sur 2 % de l’écran au plus (DESIGN.md) ; la norme WCAG 2.3.1 va jusqu’à 6 % environ, pour une télé de 55 pouces vue à 3 m. Mesuré le 30/12/2026 sur les nouveaux écrans : quinze bombes jouées au rythme des bots, à huit, à trois et en duel, avec cinq longueurs de panique, fausse fin et explosion comprises. Filmées à 60 images par seconde (12 303 images), puis comparées par carrés de 48 px. Un éclair : une variation de luminance d’au moins 10 %, dans un sens puis dans l’autre, ou un aller-retour vers un rouge vif.

| Part de l’écran au-dessus de trois éclairs par seconde, au pire instant | Luminance | Rouge vif |
| --- | --- | --- |
| La première version de ces écrans | 18 % | 16 % |
| La version jouée | 0,9 % | 1,4 % |

Ce qui a suffi : ce qui tremble plus de trois fois par seconde ne bouge plus que d’un pixel de chaque côté, et les grandes secousses sont comptées une par une (`pouls.tsx`). Avant d’ajouter un tremblement, refaire la mesure.

Avec « moins d’animations » : ni tremblement, ni panne d’image, ni éclair, ni image figée, ni essaim, ni mâchoires ; les paliers, les couleurs, les textes et les sons restent.

Touches du clavier : 36 à 42 px de large selon le téléphone, 60 à 71 px de haut. Dix touches par rangée ne tiennent pas à 48 px sur 360 px ; `cibles-48` accepte donc une largeur plus petite pour ce clavier.

| Critère | Ce qu’il faut constater | Constat | Date |
| --- | --- | --- | --- |
| `oeil-captures` | Les captures relues une par une. Un sujet par écran, du bon ordre de lecture, rien d’aligné au hasard, conforme à DESIGN.md. Un écran d’attente dit ce qui vient et quand. | Écrans refaits le 30/12/2026 (direction « Clin d’œil »), relus par Claude sur les aperçus : 10 de la télé (présentation, départ, les quatre paliers, explosion, duel, huit joueurs, résultats) et 10 du téléphone, en 390 × 664, puis une partie contre des bots, filmée et regardée aux moments forts. Le bandeau prend la couleur de celui qui joue, la bombe porte les lettres, le mot s’écrit en bas, et le sol monte avec la peur, de l’orange au rouge. À chaque palier, les lettres et le mot se lisent. Pendant une panne d’image, moins de 0,3 s, les noms ne se lisent plus. Au téléphone, le rouge monte derrière les mêmes lettres, jusqu’aux yeux de la bête ; une fois sauté, un seul bouton, « Souffler ». À corriger : les éclairs, plus haut. Non vus : une partie entière, un vrai téléphone. | 30/12/2026 |
| `oeil-textes` | Les textes relus. Chaque phrase dit quoi faire, dans les mots d’un joueur. Aucun remplissage. | Tous les textes du jeu relus dans le code par Claude, le 30/12/2026 : la télé, le téléphone, les refus, le départage et les résultats. Un refus dit pourquoi (« pas dans le dictionnaire », « il manque OUR », « déjà dit »). Le téléphone tutoie ; la télé parle à la table, sauf la règle de la présentation, qui tutoie. Règle de 102 caractères, rappel de 61. Les mots s’écrivent sans accents, comme sur le clavier du jeu : « ETABLISSEMENT ». | 30/12/2026 |
| `oeil-tele` | Sur une vraie télé, à 3 m. Tout se lit. Quelqu’un sans téléphone dit qui gagne et pourquoi. | À REMPLIR | À REMPLIR |
| `oeil-telephones` | Sur un vrai iPhone et un vrai Android. Barres de Safari, clavier, écran verrouillé puis rouvert : rien ne se cache et la partie reprend. | À REMPLIR | À REMPLIR |
| `oeil-premiere-fois` | Compris du premier coup. Quelqu’un qui ne connaît pas le jeu joue juste dès la première question, sans aide. | À REMPLIR | À REMPLIR |
| `oeil-plaisir` | On veut recommencer. Au moins un moment fait réagir la tablée ; noter lequel. | À REMPLIR | À REMPLIR |
| `oeil-bots` | Les bots ont l’air de joueurs. Hésitations, erreurs et réussites crédibles, sans moment où ils se trahissent. | À REMPLIR | À REMPLIR |
| `oeil-reseau` | Wi-Fi coupé en pleine manche. La manche continue avec le repli, et la suivante repart au retour du réseau. | Non applicable : aucun contenu externe, le dictionnaire est sur le serveur. | 22/12/2026 |
| `oeil-son` | Avec et sans le son. Les sons marquent les moments forts sans couvrir les voix ; muet, rien ne manque. | À REMPLIR | À REMPLIR |
| `oeil-contenu` | Contenu relu. Sources notées, droits vérifiés, rien de gênant en famille ; écrire combien de contenus existent. | À REMPLIR : 424 064 mots acceptés (dictionnaire Dicollecte, MPL 2.0, source dans `ca-va-sauter-dico/LISEZMOI.md`), 1 076 suites de lettres, 3 016 mots courants écrits pour ce jeu et montrés en exemple. Le dictionnaire accepte aussi les gros mots qu’un joueur taperait. | À REMPLIR |
