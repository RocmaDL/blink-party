# 08 — Mouvement et feedback

Le mouvement sert à dire ce qui vient de se passer, pas à décorer. Classes CSS de référence : `system/mouvement.css` ; côté PixiJS, reproduire les mêmes durées et courbes sur `scale`, `alpha` et `position`.

## Règles

- On n’anime que la position, l’échelle, la rotation et l’opacité. Pas de filtre, de flou, d’ombre animée ni de mode de fusion : trop coûteux pour un navigateur de télé (recommandations de web.dev et de PixiJS).
- Délais irréguliers, réglés à la main (140, 190, 165 ms plutôt que 100, 200, 300).
- Un seul mouvement principal à la fois sur la télé ; les petits effets du récap peuvent être simultanés.
- Sous `prefers-reduced-motion`, l’état final s’affiche directement (côté télé, prévoir aussi un réglage « animations réduites » chez le Capitaine, car une télé n’expose pas toujours cette préférence).
- Le PRD fixe les plafonds : gros événement de 15 s au plus, démonstration de mini-jeu de 15 s au plus, résultats en 15 s au plus.

## Courbes

| Nom | Valeur | Usage |
| --- | --- | --- |
| Sortie | `cubic-bezier(0.22, 1, 0.36, 1)` (Aperçu) | apparitions, gains |
| Paupière | `cubic-bezier(0.65, 0, 0.35, 1)` (Aperçu, « entrée-sortie ») | clin d’œil, transitions |
| Rebond | `cubic-bezier(0.34, 1.56, 0.64, 1)` | pions qui atterrissent, cases qui grossissent |

## Catalogue

| Moment | Durée | Séquence |
| --- | --- | --- |
| Clin d’œil du Blink | 470 ms | amande écrasée en 90 ms, paupière fermée 120 ms, réouverture en 260 ms |
| Clignement des pions au repos | 150 ms, toutes les 4 à 9 s | paupières de la couleur du pion, délai propre à chaque pion |
| Transition « paupières » | 600 ms | deux rideaux rue à bord courbe se ferment du haut et du bas (220 ms), noir 100 ms pendant le changement de scène, réouverture (280 ms) |
| Lancer de dé (téléphone) | 900 ms | le dé tremble (rotation ±8°), puis le chiffre apparaît en 64 px avec un rebond ; vibration de 30 ms si le téléphone le permet |
| Déplacement des pions (télé) | 180 ms par case | tous les pions avancent en même temps (PRD) ; petit saut de 24 px par case, atterrissage avec écrasement léger |
| Passage sur une case | 200 ms | la case grossit à 112 % et revient |
| Gain de pièces (récap) | 900 ms | pastille « +3 » et pièce qui montent au-dessus du pion, puis s’effacent |
| Perte de pièces (récap) | 900 ms | pastille « −3 » qui descend en tremblant ; le pion s’écrase (420 ms) |
| Réordonnancement du classement | 360 ms | les lignes glissent à leur nouvelle place |
| Achat d’un Blink | 2,4 s | la case Blink s’illumine (rayons à 120 %, 300 ms) ; le Blink décolle en arc vers le pion (900 ms) ; il cligne au-dessus du pion (470 ms) ; le compteur du classement passe de 2 à 3 avec un rebond (400 ms) |
| Le Blink change de place | 1,6 s | à l’ancien emplacement, il se ferme et disparaît (clin d’œil, 470 ms) ; une ligne de pointillés court vers le nouvel emplacement (600 ms) ; il s’y rouvre (470 ms). C’est l’effet du comparateur à clignotement : il saute d’un point du ciel à l’autre |
| Vol de pièces (« chiper ») | 12 s au plus | transition paupières ; les deux pions face à face en grand (240 px) ; Mira annonce « Léa chipe 5 pièces à Tom » ; les pièces sautent une par une d’un pion à l’autre (180 ms chacune, délais irréguliers) ; Tom fait les yeux ronds ; retour au plateau |
| Case Chaos | 6 s au plus | la spirale tourne et grossit jusqu’à couvrir l’écran, la roue des effets tourne, l’effet s’affiche en 80 px |
| Coup de pouce (rattrapage) | 2 s | bandeau lampe « Coup de pouce : … » au-dessus du classement ; jamais caché (PRD) |
| Joueur déconnecté | 360 ms | le pion passe à 40 % d’opacité, ses yeux se ferment, « en orbite » apparaît ; à son retour, il cligne et reprend sa couleur |
| Blinks filants (bonus de fin) | 8 s au plus chacun | la catégorie s’affiche (« Le plus d’objets utilisés ») ; trois pions candidats se placent ; une étoile filante traverse l’écran en diagonale (1,2 s) et laisse tomber un Blink sur le gagnant, qui cligne ; son total passe à +1 |
| Égalité finale | 6 s | les pions ex æquo tournent l’un autour de l’autre, un Blink tombe sur le gagnant |
| Gagnant de la soirée | 8 s | podium, le pion du gagnant grossit à 240 px et cligne trois fois, pluie de 30 petites étoiles lampe |

Le total de la fin (trois Blinks filants, égalité éventuelle, podium) tient en 38 s au plus, découpé en scènes de 8 s.

## Feedback sur le téléphone

| Action | Retour |
| --- | --- |
| Toucher un bouton | il s’enfonce de 4 px (`:active`) et son ombre pleine se réduit, 120 ms |
| Action envoyée | le bouton devient « Envoyé » et se grise ; le pion du joueur apparaît en petit avec « Regarde la télé » |
| Erreur (plus assez de pièces, inventaire plein) | message en clair sous le bouton, texte lampe et icône store, jamais une couleur seule |
| Fenêtre de 10 s pour un objet | barre de la couleur du joueur qui se vide ; à 3 s, la barre passe en store |
| Reconnexion | écran « Te revoilà » 1 s, puis directement la phase en cours (PRD) |

## Performance sur la télé

- 30 images par seconde suffisent pour ce jeu : pas de réflexes.
- 40 étoiles qui scintillent au plus, 8 pions qui clignent, une animation de décor.
- Préparer les textures (pions, cases, Blink ouvert et fermé, pièce) au chargement et ne plus les recréer.
- Tester d’abord sur la télé du 31 (PRD, premier test technique) : si les 30 images ne tiennent pas, couper dans cet ordre le scintillement, l’animation de décor, puis le clignement des pions au repos.
