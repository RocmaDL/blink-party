# Fiche de qualité : Ça va sauter

Ce que seule une personne peut juger. Le reste est vérifié par `npm run verifier-mini-jeu`. Écrire ce qui a été constaté (qui, sur quel appareil, ce qui s’est passé) et la date, au format JJ/MM/AAAA. Un critère sans objet s’écrit « Non applicable : » suivi de la raison.

Sans chrono : l’heure de l’explosion est secrète, un compte à rebours la donnerait. La télé montre une tension, de 0 à 1, qui monte avec la mèche et avec la cadence des mots, et qui ment un peu : la même tension laisse de presque rien à plus de dix secondes.

Règles depuis le 28/12/2026 : une seule vie, une seule partie. La bombe qui saute élimine ; le premier éliminé est dernier, le dernier debout gagne. Au premier tour de table la bombe est froide : pas de mot en 15 s, elle passe sans sauter, et personne n’est éliminé avant d’avoir joué. Ensuite la mèche raccourcit à chaque mot et à chaque éliminé, les lettres se corsent, et à deux la partie s’annonce comme un duel.

Durées simulées le 28/12/2026, 40 parties par nombre de joueurs, en temps de jeu (médiane, puis ce que 95 % des parties ne dépassent pas) :

| Joueurs | Bots | Modèle de joueurs moyens | Personne ne tape |
| --- | --- | --- | --- |
| 3 | 2 min 21 s, 2 min 53 s | 2 min 18 s, 3 min 03 s | 1 min 32 s |
| 4 | 3 min 14 s, 3 min 58 s | 3 min 22 s, 4 min 14 s | 2 min 09 s |
| 6 | 4 min 01 s, 4 min 35 s | 4 min 14 s, 5 min 08 s | 3 min 03 s |
| 8 | 4 min 43 s, 5 min 09 s | 4 min 48 s, 5 min 19 s | 4 min 14 s |

La plus longue des parties simulées dure 5 min 29 s (huit joueurs qui trouvent tout en trois secondes). Entraînement : 25 à 72 s, et 83 s à huit si personne ne tape. À trois, la partie passe souvent sous les trois minutes : deux explosions suffisent à la finir.

Éclairs : un seul par explosion, et les explosions sont séparées de 4 s au moins. En panique, les tremblements et l’image dédoublée ne changent pas la luminosité de tout l’écran, et la vignette rouge reste sur les bords. Avec « moins d’animations » : ni tremblement, ni éclair, ni image figée ; les paliers, les couleurs et les textes restent. À remesurer sur les images d’un film, comme le 22/12/2026 pour l’ancienne version.

Touches du clavier : 36 à 39 px de large selon le téléphone, 60 à 71 px de haut. Dix touches par rangée ne tiennent pas à 48 px sur 360 px ; `cibles-48` accepte donc une largeur plus petite pour ce clavier.

| Critère | Ce qu’il faut constater | Constat | Date |
| --- | --- | --- | --- |
| `oeil-captures` | Les captures relues une par une. Un sujet par écran, du bon ordre de lecture, rien d’aligné au hasard, conforme à DESIGN.md. Un écran d’attente dit ce qui vient et quand. | Relues une par une : 20 écrans de télé en 1920 × 1080 (accueil, prêts, chaque palier, trois, quatre et huit joueurs, refus, souffle, duel, essai, explosion, résultats), 11 écrans de téléphone en 390 × 844 et en 375 × 547, l’explosion à sept instants, les versions en mouvement réduit, et des parties jouées sur `/dev/mini-jeu/ca-va-sauter`. À chaque palier, les lettres, le joueur visé et le mot tapé se lisent, tremblements et fissures compris. Corrigé en relisant : l’éclair passait devant les noms, « Boum ! » touchait un long pseudo à huit joueurs, les lettres débordaient des téléphones simulés, et un refus serrait les touches sur iPhone SE. À revoir sur une vraie télé : l’image figée en négatif, 0,4 s, où le mot n’a pas à se lire. | 28/12/2026 |
| `oeil-textes` | Les textes relus. Chaque phrase dit quoi faire, dans les mots d’un joueur. Aucun remplissage. | Tous les textes du jeu relus dans le code : consignes de la télé et du téléphone, refus, départage, résultats, ruban d’alerte. Un refus dit pourquoi (« pas dans le dictionnaire », « il manque OUR »). Le téléphone tutoie, la télé parle à la table. Règle de 102 caractères, rappel de 61 ; ni tiret cadratin ni phrase de remplissage. Les mots s’écrivent sans accents, comme sur le clavier du jeu : « ETABLISSEMENT ». | 28/12/2026 |
| `oeil-tele` | Sur une vraie télé, à 3 m. Tout se lit. Quelqu’un sans téléphone dit qui gagne et pourquoi. | À REMPLIR | À REMPLIR |
| `oeil-telephones` | Sur un vrai iPhone et un vrai Android. Barres de Safari, clavier, écran verrouillé puis rouvert : rien ne se cache et la partie reprend. | À REMPLIR | À REMPLIR |
| `oeil-premiere-fois` | Compris du premier coup. Quelqu’un qui ne connaît pas le jeu joue juste dès la première question, sans aide. | À REMPLIR | À REMPLIR |
| `oeil-plaisir` | On veut recommencer. Au moins un moment fait réagir la tablée ; noter lequel. | À REMPLIR | À REMPLIR |
| `oeil-bots` | Les bots ont l’air de joueurs. Hésitations, erreurs et réussites crédibles, sans moment où ils se trahissent. | À REMPLIR | À REMPLIR |
| `oeil-reseau` | Wi-Fi coupé en pleine manche. La manche continue avec le repli, et la suivante repart au retour du réseau. | Non applicable : aucun contenu externe, le dictionnaire est sur le serveur. | 22/12/2026 |
| `oeil-son` | Avec et sans le son. Les sons marquent les moments forts sans couvrir les voix ; muet, rien ne manque. | À REMPLIR | À REMPLIR |
| `oeil-contenu` | Contenu relu. Sources notées, droits vérifiés, rien de gênant en famille ; écrire combien de contenus existent. | À REMPLIR : 424 064 mots acceptés (dictionnaire Dicollecte, MPL 2.0, source dans `ca-va-sauter-dico/LISEZMOI.md`), 1 076 suites de lettres, 3 016 mots courants écrits pour ce jeu et montrés en exemple. Le dictionnaire accepte aussi les gros mots qu’un joueur taperait. | À REMPLIR |
