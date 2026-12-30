# 07. Écrans

**État au 30 décembre 2026.** Ce fichier décrit les écrans tels que le jeu les affiche. Pour les voir tous : lancer le site (`npm run dev -w @blink/web`) et ouvrir `/dev/ecrans`. Chaque écran y est un scénario d’aperçu, avec de faux joueurs. Les maquettes du 18 décembre sont décrites à la fin, pour l’histoire.

Règles communes : télé en 1920 × 1080, avec une zone sûre de 96 × 54 px ; téléphone en portrait, vérifié à 390 × 664, 375 × 547 et 320 × 547 px, l’action dans la moitié basse. Tailles, couleurs et formes : `../DESIGN.md`.

## Télé

Personne n’a besoin de toucher la télé : elle affiche, les téléphones commandent. Un sol de couleur, une phrase énorme, l’équipe au complet sur sa colline. Pas de panneau, pas de barre de titre.

| Écran | Ce qu’on voit |
| --- | --- |
| Lobby | à gauche, une carte blanche : le logo, le QR code, l’adresse et le code de la partie. À droite, le quai en 3D : chacun arrive sur son socle, la casquette pour le Capitaine. En haut, qui vient d’embarquer, puis « Inès peut lancer la partie ». En bas, l’heure de fin estimée |
| Qui commence ? | l’équipe, un dé sous chaque pion. Celui qui a lancé montre un « ? » jusqu’à la révélation |
| Plateau | le plateau en 3D au centre et à droite, les scores et ce qui se passe à gauche (`../DESIGN.md` § 6) |
| Boutique, Blink, duel, Chaos | chacun sa scène en 3D, avec sa caméra et ses textes (`../DESIGN.md` § 6) |
| Entrée d’un mini-jeu | le nom en très grand, la règle en une phrase, le dessin du jeu, l’équipe qui passe la tête en bas. Puis « 3, 2, 1 » |
| Mini-jeu | le jeu, seul, dans toute la zone sûre. À la fin, les pions poussent les barres du classement |
| Les gains | chaque pion debout sur sa pile de pièces, et l’objet du gagnant au-dessus de lui |
| Blinks filants | le nom du bonus, l’œil qui cherche au-dessus de l’équipe, puis le gagnant dans un œil à sa couleur |
| Fin | « L’Étoile de la soirée, c’est Inès », le podium avec tout le monde dessus, puis le QR code de l’album |
| Pause, panne | une phrase, l’équipe qui dort ou qui attend |

**Le QR code.** 556 px de côté au lobby, 420 px pour l’album. Modules noirs sur blanc, marge blanche de 4 modules. On ne le colore pas et on ne pose pas le logo dedans : il doit se lire du premier coup, même depuis le fond de la pièce.

**Sans la 3D.** Si l’appareil branché à la télé ne sait pas afficher le plateau, un message le dit, et les scènes passent en dessins plats. La partie continue sur les téléphones.

## Téléphone

Tout l’écran est à la couleur du joueur. Une feuille blanche monte du bas avec ce qu’on lit et ce qu’on touche, et le pion se tient dessus. En partie, en haut : ses Blinks et ses pièces à gauche, la carte et le menu à droite.

| Écran | Ce qu’on voit |
| --- | --- |
| Rejoindre | par le QR code, on arrive droit sur le profil. À la main, quatre cases pour le code ; au-dessus de chacune, un astre se réveille quand elle est remplie |
| Profil | son pion en grand, son pseudo (12 caractères), huit astres, huit couleurs, « Embarquer » |
| Lobby | « Inès lance la partie » et l’équipe à bord. Pour le Capitaine : ajouter un bot, inviter, régler la durée et l’esprit, « Lancer la partie » dès trois joueurs |
| Mon tour | « À toi ! », à combien de cases est le Blink, les objets à jouer, et un grand disque : « Lancer ». On appuie, on lâche, le dé part vers la télé |
| Le tour d’un autre | quand vient mon tour (« Tu joues juste après »), le pion de celui qui joue, la carte. En bas, deux onglets, « Carte » et « Mes objets », et un troisième, « Paris », quand on peut parier |
| Choisir | qui viser, quelle route, quel objet : les choix en touches, avec un mot sur ce qu’ils coûtent ou rapportent |
| Boutique | les objets, leur effet et leur prix ; les trois places du sac ; ce qu’il te restera après l’achat, ou ce qu’il manque |
| Blink | « Tu veux ce Blink ? », « Acheter » en jaune, « Laisser » |
| Mini-jeu | la consigne, le temps qui reste, la réponse. Après l’envoi, une coche et le pion qui lève les yeux |
| Rien à faire | « Regarde la télé », et le pion la regarde |
| Fin | son rang en très grand, ses Blinks, ses pièces, le bonus gagné, l’album. Pour le Capitaine : « Rejouer », « Changer les réglages » |
| Problème | une phrase et un bouton : « Partie ouverte dans un autre onglet », « Reprendre ici ». Une erreur courte passe en haut, avec une icône, 4,5 s |

Les objets d’un joueur restent sur son téléphone : la télé ne les montre pas (PRD).

## Les maquettes du 18 décembre

`maquettes/ecrans.html`, son modèle `outils/ecrans.template.html` et la capture `captures/ecrans.png` montrent la première idée : un fond de nuit, des textes crème, des boutons en relief. Elles ont servi à construire la première version. On ne les met plus à jour : le vrai jeu les remplace.

Ce qu’elles prévoyaient et que le jeu ne fait pas :

- tout le monde lance son dé en même temps, avec 10 s pour choisir un objet ;
- le classement permanent à droite de la télé, avec les pseudos ;
- une démonstration de 15 s et une vignette du téléphone avant chaque mini-jeu ;
- un gabarit en trois bandes pour tous les mini-jeux : chaque jeu dispose maintenant de tout l’écran.
