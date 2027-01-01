# 08. Mouvement et feedback

Le mouvement sert à dire ce qui vient de se passer, pas à décorer. La règle à jour est dans `DESIGN.md` § 8. Les classes du site sont dans `apps/web/src/styles/mouvement.css` ; le plateau 3D reprend les mêmes gestes dans `apps/plateau-godot/scripts/interface/charte.gd`.

**État au 30 décembre 2026.** Le catalogue du 18 décembre décrivait un jeu où tous les pions avançaient ensemble, sur un plateau plat. Le jeu se joue à tour de rôle, en 3D, et tout s’ouvre et se ferme maintenant comme une paupière. Les durées ci-dessous sont celles du code.

## Règles

- On n’anime que la position, l’échelle, la rotation et l’opacité. Pas de filtre, de flou, d’ombre animée ni de mode de fusion : trop coûteux pour un navigateur de télé (recommandations de web.dev et de PixiJS). Une exception, dans « Ça va sauter » : voir `DESIGN.md` § 8.
- Délais irréguliers, réglés à la main (140, 190, 165 ms plutôt que 100, 200, 300).
- Un seul mouvement principal à la fois sur la télé ; les petits effets du récap peuvent être simultanés.
- Sous `prefers-reduced-motion`, l’état final s’affiche directement. Une télé n’expose pas toujours cette préférence : un réglage chez le Capitaine reste à faire.
- Le PRD fixe les plafonds : gros événement de 15 s au plus, démonstration de mini-jeu de 15 s au plus, résultats en 15 s au plus.

## Courbes

| Nom | Valeur | Usage |
| --- | --- | --- |
| Sortie | `cubic-bezier(0.22, 1, 0.36, 1)` (Aperçu) | un texte qui monte, un gain |
| Paupière | `cubic-bezier(0.65, 0, 0.35, 1)` (Aperçu, « entrée-sortie ») | clin d’œil, ce qui se ferme, transitions |
| Rebond | `cubic-bezier(0.34, 1.56, 0.64, 1)` | une touche relâchée |
| Feuille | `cubic-bezier(0.32, 0.72, 0, 1)` | la feuille du téléphone qui monte |
| Ressort | `cubic-bezier(0.3, 2.1, 0.5, 1)` | un pion, un chiffre, une coche qui saute à sa place |

Là où le navigateur connaît `linear()`, le rebond et le ressort deviennent de vraies courbes de ressort. Toutes sont dans `apps/web/src/styles/tokens.css`.

## Catalogue

### Partout

| Moment | Durée | Séquence |
| --- | --- | --- |
| Clin d’œil du Blink | 470 ms | amande écrasée en 90 ms, paupière fermée 120 ms, réouverture en 260 ms |
| Clignement des pions au repos | toutes les 4 à 9 s | paupières de la couleur du pion, délai propre à chaque pion |
| Un nombre qui change | 420 ms | il cligne et se rouvre sur sa nouvelle valeur |
| Transition « paupières » | 600 ms | deux rideaux à bord courbe se ferment du haut et du bas (220 ms), tiennent 100 ms pendant que la scène change, et se rouvrent (280 ms). Leur couleur est celle de l’écran qui vient |
| Annonce | ouverture 420 à 620 ms, fermeture 220 à 260 ms | un œil s’ouvre, le pion saute dedans, le nom arrive en grand, tout se referme |

### Sur le plateau

| Moment | Durée | Séquence |
| --- | --- | --- |
| À qui le tour | 2,2 s au premier tour, 1,3 s ensuite | un œil à la couleur du joueur s’ouvre d’un bord à l’autre |
| Lancer de dé | 3 s | le joueur appuie, le dé tremble ; il lâche, le dé quitte son téléphone (620 ms) et roule sur la télé. Le téléphone ne donne le chiffre qu’une fois le dé arrêté |
| Pas d’un pion | 0,7 s par case | un petit saut par case ; ses yeux regardent la case où il va |
| Gain ou perte de pièces | 900 ms | « +3 » monte au-dessus du pion, « −3 » descend en tremblant |
| Classement | 0,5 s, après 0,9 s d’attente | les lignes glissent à leur nouvelle place, celui qui monte saute |
| Achat d’un Blink | 5,2 s | la scène s’assombrit autour du pion, l’œil vole jusqu’à lui et entre dedans |
| Le Blink change de place | 3 s | l’œil part en arc vers sa nouvelle case. C’est l’effet du comparateur à clignotement : il saute d’un point du ciel à l’autre. Après un achat, l’œil acheté reste au joueur : un autre s’ouvre ailleurs |
| Case Chaos | 6,6 s, puis 5,1 s à partir de la troisième fois | l’image se fige, la scène rougit et tremble, le crâne tourne les sorts, le verdict s’affiche |
| Crépuscule | 6 s | une colline orange monte, l’équipe derrière : « Tout compte double » |
| Blinks filants (bonus de fin) | 15 s par catégorie | la catégorie s’annonce, les candidats se placent, l’œil cherche puis se pose sur le gagnant |
| Podium | le nom du gagnant après 6,2 s | le troisième, le deuxième, un silence, puis le gagnant sous l’œil doré |

## Feedback sur le téléphone

| Action | Retour |
| --- | --- |
| Toucher un bouton | il s’écrase sur sa base en 60 ms, sa tranche se réduit ; relâché, il remonte comme un ressort en 360 ms. Le pion baisse les yeux vers ce qu’on touche |
| Attendre le serveur | le bouton reste enfoncé, à sa couleur, et trois points clignent. Pâlir se lirait comme un refus |
| Action envoyée | le bouton cligne et prend une coche, ou l’écran passe à « Regarde la télé », le pion les yeux levés |
| Erreur (pas assez de pièces, objet impossible) | la chose secoue la tête, jamais l’écran ; un message en clair, avec une icône, reste 4,5 s |
| La main passe à ce téléphone | une vibration de 200 ms et un petit son, une seule fois |
| Une fenêtre | elle monte du bas comme une paupière, et se referme par le même chemin |
| Reconnexion | « Connexion perdue. On te reconnecte… », puis « Te revoilà ! » 1,8 s, et la partie reprend où elle en est |

## Performance sur la télé

- 30 images par seconde suffisent pour ce jeu : pas de réflexes.
- 40 étoiles qui scintillent au plus, 10 pions qui clignent, une animation de décor.
- Le plateau règle sa qualité tout seul, sur trois niveaux (`apps/plateau-godot/CLAUDE.md`, « Qualité d’image et budget »).
- Tester d’abord sur la télé du 31 (PRD, premier test technique).
