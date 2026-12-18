# 05 — Les huit joueurs

## Couleurs et astres

Chaque joueur a une couleur **et** une silhouette d’astre, toutes deux uniques dans la partie. Le profil propose l’astre et la couleur séparément ; ce qui est déjà pris est grisé et barré. Par défaut, le jeu attribue la paire de la même ligne.

| # | Couleur | Hex | Astre | Contraste sur outremer | Texte nuit dessus |
| --- | --- | --- | --- | --- | --- |
| 1 | Tomate | `#FF3D2E` | Anneau (planète à anneau) | 4,08:1 | 4,75:1 |
| 2 | Ciel | `#7AB4FF` | Croissant (lune) | 6,71:1 | 7,81:1 |
| 3 | Pomme | `#C8F290` | Comète (goutte à traînée) | 11,33:1 | 13,19:1 |
| 4 | Lilas | `#9670FF` | Caillou (astéroïde à cratères) | 4,15:1 | 4,83:1 |
| 5 | Mandarine | `#FFA114` | Soleil (disque à rayons) | 7,09:1 | 8,25:1 |
| 6 | Lagon | `#3FE6E6` | Nuage (nébuleuse) | 9,36:1 | 10,89:1 |
| 7 | Rose | `#F7699F` | Satellite (corps carré, deux panneaux) | 5,12:1 | 5,96:1 |
| 8 | Lune | `#F4F1E4` | Fusée | 12,69:1 | 14,78:1 |

Toutes les couleurs dépassent 3:1 sur le fond (seuil WCAG 1.4.11 pour un élément graphique) et 4,5:1 avec le texte nuit des étiquettes (seuil 1.4.3). Pas de jaune : il est réservé au Blink.

Fichiers : `assets/pion-<astre>.svg` (couleur par `currentColor`, à colorer en CSS ou en teinte de sprite Pixi) et `assets/pion-<astre>-<couleur>.svg` (les huit paires par défaut).

## Test du daltonisme

### Méthode

1. **Calcul.** `outils/couleurs.py` simule chaque couleur avec les matrices de Machado, Oliveira et Fernandes (2009) à sévérité maximale (protanopie, deutéranopie, tritanopie), plus l’achromatopsie, puis mesure l’écart perçu CIEDE2000 (ΔE00) entre chaque paire. Les couleurs ont été optimisées pour maximiser l’écart minimal tout en restant saturées et en gardant leur teinte de départ à ±9° près.
2. **Rendu.** La planche a été capturée dans Chromium sous les quatre émulations de vision de DevTools (même modèle de Machado) et en vision floue : `captures/tele-visions.png` et `captures/joueurs-visions.png` (ordre : normale, protanopie, deutéranopie ; tritanopie, achromatopsie, flou). Le script : `outils/capture-visions.js`.
3. **Silhouettes.** La planche montre les huit pions en niveaux de gris : ils restent tous différents.

### Résultats (ΔE00, les trois paires les plus proches)

| Vision | Paires les plus proches |
| --- | --- |
| Normale | pomme/lune 20,8 ; ciel/lilas 23,0 ; tomate/rose 24,5 |
| Protanopie | lagon/lune 12,6 ; ciel/lilas 15,1 ; pomme/mandarine 16,6 |
| Deutéranopie | tomate/mandarine 11,9 ; ciel/lilas 12,3 ; pomme/mandarine 13,0 |
| Tritanopie | mandarine/rose 10,0 ; ciel/lagon 10,9 ; tomate/rose 13,3 |
| Achromatopsie | tomate/lilas 0,7 ; ciel/mandarine 1,4 ; pomme/lune 2,8 |

Lecture : avec un daltonisme rouge-vert, qui touche environ 1 homme sur 12 et 1 femme sur 200 d’ascendance nord-européenne (MedlinePlus), deux joueurs restent séparés d’au moins 10 ΔE00 : distincts côte à côte. En achromatopsie (très rare), plusieurs couleurs se confondent ; la silhouette prend le relais. Pour comparer : la palette de départ choisie à l’œil descendait à 1,5 ΔE00 (lagon et rose en deutéranopie).

Ce test ne remplace pas un essai avec un joueur daltonien : à faire pendant la partie de test du 27 ou du 28 décembre.

## Dessin des pions

- Boîte de 120 × 120, silhouette d’environ 100, contour nuit de 6, deux yeux (blanc lampe, pupille nuit, regard vers le bas à droite).
- Chaque silhouette doit se reconnaître seule, en gris, à 40 px : vérifié sur la planche.
- Clignement au repos : les deux paupières se ferment 150 ms toutes les 4 à 9 s, avec un délai propre à chaque pion (classe `.pions-vivants` ; en Pixi, un minuteur aléatoire par pion).
- Expressions (option, après le 31) : yeux plissés pour un gain, yeux ronds pour une perte, yeux mi-clos pour « en orbite ».

## Sur le plateau

- Pion de 88 px. Pseudo dans une pastille de la couleur du joueur, contour nuit de 4, texte nuit Atkinson 700 en 36 px, posée au-dessus du pion.
- Pseudo : 12 caractères au plus à la saisie ; au-delà de 10 dans le classement, points de suspension.

### Plusieurs pions sur une même case

Décalages mesurés depuis le centre de la case, pour des pions de 88 px (fonction `rosace()` dans `outils/generer.py`) :

| Pions | Placement | Pseudos |
| --- | --- | --- |
| 1 | au centre, 30 px plus haut | au-dessus |
| 2 | à −36 et +36 px | au-dessus, la seconde étiquette 58 px plus haut |
| 3 | en arc : (−46, −16), (0, −50), (46, −16) | au-dessus, étagées de 58 px |
| 4 à 8 | en couronne de rayon 60 px, pions réduits à 70 % (62 px) | liste verticale de pastilles sur un panneau nuit à 94 %, posée vers l’intérieur du plateau, reliée à la case par un trait lampe |

L’ordre dans la couronne et dans la liste est l’ordre d’arrivée sur la case. Quand un pion arrive ou repart, les autres glissent à leur nouvelle place en 360 ms.

### États

| État | Rendu |
| --- | --- |
| Normal | pion plein, yeux qui clignent |
| Doit agir (choix d’objet, achat) | pastille de pseudo cerclée de lampe (6 px), qui grossit une fois à 110 % puis reste fixe |
| En orbite (déconnecté) | pion à 40 % d’opacité, yeux fermés, mention « en orbite » sous le pseudo ; jamais retiré |
| Capitaine | petite casquette nuit à côté du pseudo |

## Sur le téléphone

- Le téléphone prend la couleur de son joueur : en-tête, bouton du dé, sélection. On voit d’un coup d’œil à qui il est.
- Le pion du joueur est affiché en grand dans l’en-tête (72 px) et sur l’écran d’attente (160 px).
- Dans le classement du téléphone, la ligne du joueur porte un cadre de 4 px à sa couleur (jamais jaune, réservé au Blink).
