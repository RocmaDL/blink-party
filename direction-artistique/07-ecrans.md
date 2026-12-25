# 07 — Écrans

Maquettes dessinées : le plateau télé, le lancer de dé et la Station dans [planche.html](planche.html) ; le lobby, l’intro de mini-jeu, les résultats, le classement final et les écrans téléphone de connexion, de profil, d’attente, de mini-jeu et de fin dans [maquettes/ecrans.html](maquettes/ecrans.html). Captures : `captures/planche.png`, `captures/ecrans.png`.

Règles communes : télé en 1920 × 1080 avec zone sûre de 96 × 54 px ; téléphone en portrait, maquetté à 390 × 844, actions dans la moitié basse ; tailles et couleurs de `../DESIGN.md`.

## Télé

Personne ne touche la télé : elle affiche, les téléphones commandent.

### Lobby (l’Embarquement)

- **À gauche** (60 % de la largeur) : logo empilé (l’œil cligne toutes les 4,8 s), puis « Scanne pour embarquer » (80 px) et le QR code sur une carte lampe : 420 px de côté au moins, modules noirs sur blanc, marge blanche de 4 modules. On ne colore pas le QR code et on ne pose pas le logo dedans : il doit se lire du premier coup, même depuis le fond de la pièce.
- **Sous le QR code** : « ou tape ce code » et le code en Atkinson Mono 150 px (`K7PX`), plus l’adresse courte du site (à choisir).
- **À droite** : la liste des joueurs embarqués, un par ligne (pion 72 px, pseudo 44 px, casquette du Capitaine pour le premier). Les places libres sont des cercles pointillés numérotés de 1 à 8.
- **En bas** : durée choisie par le Capitaine et heure de fin estimée (« 90 min · fin vers 23 h 40 »), catégories de Blinks filants annoncées dès le début (PRD).
- **Arrivée d’un joueur** : son pion tombe dans sa ligne avec un rebond (360 ms) et cligne des yeux.

### Plateau

Voir la planche. Logo petit et « Tour 4 / 12 » en haut à gauche, classement permanent à droite (rang, pion, pseudo, Blinks, pièces), bandeau d’événement en bas à gauche. Pendant la phase de dé : « Tout le monde lance » et, au-dessus de chaque pion, une pastille « prêt » quand le joueur a lancé.

### Récap express

Sur le plateau, sans changer d’écran : tous les petits effets (+3, −3, objet utilisé) apparaissent ensemble au-dessus des pions concernés, dans une pastille nuit avec la pièce et le signe, pendant 900 ms, puis le classement se réordonne (les lignes glissent, 360 ms). Un gros événement (vol, achat de Blink) a sa scène, 15 s au plus : voir `08-motion-et-feedback.md`.

### Intro de mini-jeu

- Transition « paupières », puis fond relevé.
- « Clin d’œil n° 3 » (44 px, brume), le nom du mini-jeu en 136 px, la règle en une phrase (44 px), et la démonstration de 15 s au plus dans un cadre 16:9 à droite (PRD).
- Pour un mini-jeu déjà joué : nom et rappel en une phrase seulement, 4 s.
- En bas : « Sur ton téléphone » avec une vignette de l’interface du téléphone.
- Mira peut apparaître en bas à gauche (160 px), clin d’œil à l’entrée.

### Résultats de mini-jeu

- Classement complet sans ex æquo (PRD), une ligne par joueur : rang en 80 px, pion, pseudo, gain de pièces (« +10 »), et l’objet gratuit du gagnant.
- Les lignes arrivent de la dernière à la première, délais irréguliers (entre 140 et 220 ms), le gagnant en dernier, plus grand (pion 120 px). 15 s au plus en tout.

### Classement final

- Avant : les Blinks filants (bonus de fin), chacun dans sa scène de 8 s au plus.
- Podium à trois marches (aplats relevé, chiffres 136 px), les autres joueurs alignés dessous, tous visibles : personne n’est caché.
- « L’Étoile de la soirée, c’est Inès » en 80 px, le pion du gagnant au centre en 240 px, qui cligne.
- Égalité finale (Blinks puis pièces, puis tirage) : les pions ex æquo tournent l’un autour de l’autre et un Blink tombe sur le gagnant, 6 s.
- Sur les téléphones : « Rejouer » et « Changer les réglages » pour le Capitaine.

## Téléphone

Le téléphone prend la couleur de son joueur dès que le profil est choisi. Fond nuit, texte lampe, boutons à la couleur du joueur avec texte nuit.

### Rejoindre

- Ouvert par le QR code : le code est déjà rempli, un seul bouton « Embarquer ».
- Ouvert à la main : un champ de 4 cases en Atkinson Mono 28 px, clavier en majuscules, les caractères ambigus refusés.
- Si la page s’ouvre dans le navigateur intégré d’une autre app (PRD) : bandeau lampe « Ouvre Blink Party dans ton navigateur pour ne pas perdre ta place », bouton « Ouvrir dans le navigateur ».

### Profil

- Champ « Ton pseudo » (12 caractères).
- « Choisis ton astre » : grille de 4 × 2 pions de 72 px ; un astre pris est grisé, barré, avec le pseudo de celui qui l’a.
- « Choisis ta couleur » : 8 pastilles de 52 px sur deux rangées de 4 ; prise = grisée et barrée. L’aperçu du pion se colore en direct.
- Bouton « C’est moi » en bas.

### Attente

- Le pion du joueur en 160 px qui cligne, « Tu es à bord » et la liste des autres.
- Pour le Capitaine : réglages (durée 60, 90 ou 120 min) et « Lancer la partie », grisé tant qu’il y a moins de 3 joueurs.

### Lancer de dé et objets

Voir la planche. Compteurs (Blinks, pièces, rang) en haut, bouton du dé de 200 px au centre bas, la fenêtre de 10 s pour choisir un objet sous forme de barre qui se vide, puis les 3 emplacements d’objets. Après le lancer : le résultat en 64 px et « Regarde la télé ».

### Inventaire

Toujours accessible par l’onglet « Mes objets » en bas : 3 cartes (icône 56 px, nom, effet en une ligne). L’inventaire est privé (PRD) : il n’apparaît jamais sur la télé.

### La Station (boutique)

Voir la planche. Pièces disponibles, Coup de pouce annoncé si le joueur est dernier (prix réduits, PRD), 3 articles avec prix et bouton « Acheter » ou « Trop cher », bouton « Rien pour moi ». Inventaire plein : « Remplacer un objet ? ».

### Achat d’un Blink

Écran plein, Blink de 160 px qui cligne, « Le Blink est là. 30 pièces ? », bouton jaune « Acheter le Blink » (seul bouton jaune du jeu) et « Garder mes pièces ». Si le joueur n’a pas assez : « Il te manque 6 pièces ».

### Interface type d’un mini-jeu

Un gabarit en trois bandes pour tous les mini-jeux :

| Bande | Contenu |
| --- | --- |
| Haut (15 %) | règle en une phrase, minuteur en barre qui se vide (couleur du joueur) |
| Milieu (55 %) | la zone propre au mini-jeu : réponse, vote, choix secret |
| Bas (30 %) | l’action : un ou deux boutons de 64 px, ou le clavier |

Après l’envoi : « Réponse envoyée » et le pion qui attend, pour que personne ne se demande si ça a marché.

### Fin

Rang final en 64 px, Blinks et pièces, le badge éventuel de Blink filant gagné, et « Merci d’avoir joué ». Pour le Capitaine : « Rejouer » et « Changer les réglages ».
