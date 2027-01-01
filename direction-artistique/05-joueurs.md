# 05. Les dix joueurs

## Couleurs et astres

Chaque joueur a une couleur **et** une silhouette d’astre, toutes deux uniques dans la partie. Le profil propose l’astre et la couleur séparément. Un astre déjà pris dort, avec le pseudo de celui qui l’a ; une couleur prise ne se choisit plus. Par défaut, le jeu attribue la paire de la même ligne.

| # | Couleur | Hex | Astre | Contraste sur outremer | Encre dessus |
| --- | --- | --- | --- | --- | --- |
| 1 | Tomate | `#FF3D2E` | Anneau (planète à anneau) | 4,08:1 | 4,75:1 |
| 2 | Ciel | `#7AB4FF` | Croissant (lune) | 6,71:1 | 7,81:1 |
| 3 | Pomme | `#C8F290` | Comète (goutte à traînée) | 11,33:1 | 13,19:1 |
| 4 | Lilas | `#9670FF` | Caillou (astéroïde à cratères) | 4,15:1 | 4,83:1 |
| 5 | Mandarine | `#FFA114` | Soleil (disque à rayons) | 7,09:1 | 8,25:1 |
| 6 | Lagon | `#3FE6E6` | Nuage (nébuleuse) | 9,36:1 | 10,89:1 |
| 7 | Rose | `#F7699F` | Satellite (corps carré, deux panneaux) | 5,12:1 | 5,96:1 |
| 8 | Lune | `#F4F1E4` | Fusée | 12,69:1 | 14,78:1 |
| 9 | Canard | `#1F998B` | Soucoupe (dôme et hublots) | 4,10:1 | 4,77:1 |
| 10 | Caramel | `#B28668` | Ballon (montgolfière) | 4,45:1 | 5,18:1 |

Les deux dernières lignes datent du 1er janvier 2027, quand la table est passée de huit à dix joueurs.

Sur le ciel du plateau, toutes les couleurs dépassent 3:1 (seuil WCAG 1.4.11 pour un élément graphique). L’encre posée dessus dépasse 4,5:1 (seuil 1.4.3). Pas de jaune : il est réservé au Blink.

**Depuis le 30 décembre 2026, les pions se tiennent surtout sur des sols clairs.** Aucune couleur de joueur n’y atteint 3:1 : c’est le trait d’encre du pion (10,3:1 au moins) qui le détache du fond. Une couleur de joueur ne porte donc jamais un texte ni un signe à elle seule sur un sol clair.

Fichiers : `assets/pion-<astre>.svg` (couleur par `currentColor`, à colorer en CSS) et `assets/pion-<astre>-<couleur>.svg` (les dix paires par défaut). Dans le jeu, un pion passe par le composant `PionJoueur` ; sur le plateau, par les modèles 3D de `outils/blender/pions.py`.

## Test du daltonisme

### Méthode

1. **Calcul.** `outils/couleurs.py` simule chaque couleur avec les matrices de Machado, Oliveira et Fernandes (2009) à sévérité maximale (protanopie, deutéranopie, tritanopie), plus l’achromatopsie, puis mesure l’écart perçu CIEDE2000 (ΔE00) entre chaque paire. Les couleurs ont été optimisées pour maximiser l’écart minimal tout en restant saturées et en gardant leur teinte de départ à ±9° près.
2. **Rendu.** La première planche, celle du 18 décembre, a été capturée dans Chromium sous les quatre émulations de vision de DevTools (même modèle de Machado) et en vision floue : `captures/tele-visions.png` et `captures/joueurs-visions.png` (ordre : normale, protanopie, deutéranopie ; tritanopie, achromatopsie, flou). Le script : `outils/capture-visions.js`.
3. **Silhouettes.** La planche d’aujourd’hui montre encore les pions en niveaux de gris : ils restent tous différents.

### Résultats (ΔE00, les trois paires les plus proches)

| Vision | Paires les plus proches |
| --- | --- |
| Normale | mandarine/caramel 20,6 ; pomme/lune 20,8 ; lagon/canard 21,5 |
| Protanopie | canard/caramel 11,9 ; lagon/lune 12,6 ; tomate/caramel 13,8 |
| Deutéranopie | tomate/mandarine 11,9 ; tomate/caramel 12,2 ; ciel/lilas 12,3 |
| Tritanopie | mandarine/rose 10,0 ; ciel/lagon 10,9 ; mandarine/caramel 12,2 |
| Achromatopsie | lilas/canard 0,4 ; tomate/canard 0,4 ; tomate/lilas 0,7 |

Lecture : avec un daltonisme rouge-vert, qui touche environ 1 homme sur 12 et 1 femme sur 200 d’ascendance nord-européenne (MedlinePlus), deux joueurs restent séparés d’au moins 10 ΔE00 : distincts côte à côte. En achromatopsie (très rare), plusieurs couleurs se confondent ; la silhouette prend le relais. Pour comparer : la palette de départ choisie à l’œil descendait à 1,5 ΔE00 (lagon et rose en deutéranopie).

Ce test ne remplace pas un essai avec un joueur daltonien. Aucun essai de ce genre n’est noté dans le dépôt au 30 décembre 2026.

## Dessin des pions

- Boîte de 120 × 120, silhouette d’environ 100, contour nuit de 6, deux yeux (blanc lampe, pupille nuit, regard vers le bas à droite).
- Chaque silhouette doit se reconnaître seule, en gris, à 40 px : vérifié sur la planche.
- Clignement au repos : les deux paupières se ferment toutes les 4 à 9 s, avec un délai propre à chaque pion (classe `.pions-vivants` sur le site, un minuteur par pion dans Godot).
- Le regard et l’humeur se règlent sans toucher au dessin : les pupilles glissent, les paupières s’ouvrent plus ou moins. Prop `regard` de `PionJoueur` : `haut`, `bas`, `gauche`, `droite`, `haut-gauche`, `haut-droite`, `dort`, `clin`, `surpris`, `concentre`, `decu`, `malin`. La planche les montre.

## Sur le plateau

- Le plateau est en 3D : le visage du pion se tourne vers la caméra, et ses yeux vers celui qui joue.
- Pseudo dans une pastille de la couleur du joueur, sans contour, écrit à l’encre en Winky Sans 800, 38 px. Il se montre au-dessus du pion quand personne ne joue.
- Pseudo : 12 caractères au plus à la saisie. Trop long dans un classement, il rapetisse, puis finit par des points de suspension.

### Plusieurs pions sur une même case

À deux, côte à côte. À trois et plus, celui qui joue passe devant, un peu plus grand, et les autres se rangent en arc derrière lui, plus petits (`_slot()` dans `apps/plateau-godot/scripts/plateau/plateau.gd`). Quand un pion arrive ou repart, les autres glissent à leur nouvelle place en 360 ms.

Sur le plateau plat du 18 décembre, la règle était autre : des décalages depuis le centre de la case, pour des pions de 88 px. Elle est gardée ici pour l’histoire.

| Pions | Placement | Pseudos |
| --- | --- | --- |
| 1 | au centre, 30 px plus haut | au-dessus |
| 2 | à −36 et +36 px | au-dessus, la seconde étiquette 58 px plus haut |
| 3 | en arc : (−46, −16), (0, −50), (46, −16) | au-dessus, étagées de 58 px |
| 4 à 10 | en couronne de rayon 60 px, pions réduits à 70 % (62 px) | liste verticale de pastilles sur un panneau, reliée à la case par un trait |

### États

| État | Rendu |
| --- | --- |
| Normal | pion plein, yeux qui clignent |
| A répondu, est prêt | il se dresse un peu, une coche saute dans son coin |
| En orbite (déconnecté) | à la télé et au téléphone, pion à 40 % d’opacité, yeux presque fermés ; sur le plateau, un téléphone barré suit son nom. Jamais retiré |
| Capitaine | une casquette posée sur la tête de son pion, au lobby ; à côté de son pseudo sur son propre téléphone |

## Sur le téléphone

- Tout l’écran prend la couleur de son joueur ; ce qui se lit et se touche est posé sur une feuille blanche. On voit d’un coup d’œil à qui est le téléphone.
- Son pion est là en grand, de la même couleur que le fond : il se lit par son trait. C’est voulu.
- Dans un classement, sa barre garde sa couleur pleine et celles des autres pâlissent (jamais de jaune, réservé au Blink).
