# 06. Plateau et cases

**État au 30 décembre 2026.** Le plateau du jeu est en 3D : 78 cases, cinq quartiers, une caméra qui suit le pion. La direction « Clin d’œil » n’y touche pas ; seuls les textes posés dessus ont changé. Les règles à jour sont dans `DESIGN.md` (§ 6 : pions et affichage, § 7 : les douze cases) et dans `apps/plateau-godot/CLAUDE.md`.

De ce fichier, il reste trois choses qui servent : les trois indices d’une case, la recette pour en créer une, et le Potager de Saturne. Le reste décrit le plateau plat dessiné le 18 décembre, gardé pour l’histoire.

Les plateaux (tracé, nombre de cases, embranchements, emplacements du Blink) sont conçus par le game designer. Exemple du plateau plat : `assets/plateau-exemple.svg`.

## Les calques du plateau plat (18 décembre)

| Calque | Contenu | Règles |
| --- | --- | --- |
| 1. Ciel | fond outremer uni, étoiles (`assets/ciel-tuile.svg`, tuile de 960 × 540 raccordable) | 140 étoiles au plus sur 1920 × 1080, dont 40 qui scintillent ; rayon de 1 à 3 px, quelques étoiles à huit rais d’Aperçu de 6 à 11 px |
| 2. Décor | la planète du plateau et 3 à 6 éléments du thème | aplats, contour nuit de 8, une seule animation lente au plus (rotation, balancement) ; jamais derrière un texte |
| 3. Chemin | la constellation : un ruban relevé `#1C2A86` de 40 px et des pointillés lampe à 55 % (trait de 5, motif 2/16) par-dessus | angles arrondis ; les embranchements gardent le même ruban, une flèche nuit dans un disque lampe indique le sens |
| 4. Cases | voir ci-dessous | centre de la case sur le tracé, 150 px au moins entre deux centres |
| 5. Pions | 88 px, voir `05-joueurs.md` | toujours au-dessus des cases |
| 6. Étiquettes et effets | pseudos, « +3 », « −3 » | au-dessus de tout le plateau, jamais coupés par le classement |
| 7. Interface (HUD) | logo petit et tour en haut à gauche, classement à droite (580 px), bandeau d’événement en bas à gauche. Aujourd’hui, tout est à gauche : la colonne des joueurs, la pastille du Blink, la carte vedette | dans la zone sûre de 5 % (96 px sur les côtés, 54 px en haut et en bas) |

Ce plateau occupait la zone de 96 à 1244 px en largeur et de 140 à 940 px en hauteur. Il tenait tout entier à l’écran, sans caméra. Celui du jeu ne tient plus : la caméra suit le pion.

## Les cases

Trois indices par case : la forme, la couleur et un symbole nuit au centre. Boîte de 120 × 120. Dessins plats : `apps/web/public/da/case-*.svg` ; cases en 3D : `outils/blender/`. Voici les six premières ; `DESIGN.md` § 7 donne la liste complète.

| Case | Forme | Couleur | Symbole | Effet (PRD) |
| --- | --- | --- | --- | --- |
| Bleue | disque, anneau intérieur clair | `#3F86FF` | + | gagne des pièces |
| Rouge | disque, anneau intérieur clair | `#FF6B4A` | − | perd des pièces |
| Blink | grand disque jaune, 8 rayons courts autour | `#FFD23F` | le Blink | acheter un Blink en passant |
| Boutique | carré aux angles arrondis | `#33D69F` | devanture à auvent festonné | acheter un objet |
| Chaos | disque à 11 dents de scie | `#FF2E3E`, cœur `#1A0509` | tête de mort crème | un sort, bon ou mauvais |
| Générique | hexagone | `#B9C2F0` par défaut | icône libre dans un cercle pointillé | gabarit des futures cases |

Dans `assets/`, la case Chaos est encore l’ancienne, rose avec une spirale. Celle du jeu est rouge, avec sa tête de mort.

### États d’une case sur le plateau plat

| État | Rendu |
| --- | --- |
| Repos | comme ci-dessus |
| Un pion passe dessus | la case grossit à 112 % puis revient, 200 ms |
| Un pion s’arrête dessus | grossit à 118 %, le symbole pulse une fois, 360 ms ; l’effet s’affiche au récap |
| Case Blink active | rayons qui tournent lentement (un tour en 12 s) ; le Blink cligne quand un pion passe |
| Emplacement Blink inactif | hexagone brume en pointillés, sans symbole (si le game designer prévoit des emplacements fixes) |

### Lisibilité à 3 m

Une case de 96 px mesure environ 61 mm sur une télé de 55″, soit 70 minutes d’arc à 3 m ; son symbole (36 px de haut) en fait environ 26. C’est au-dessus des 16 à 22 minutes d’arc demandées pour un caractère (ANSI/HFS 100-1988). En 3D, une case fait 120 px de diamètre au moins quand la caméra suit le pion. En niveaux de gris, bleue et rouge se distinguent par le « + » et le « − » (vérifié sous émulation d’achromatopsie, `captures/tele-visions.png`).

### Créer une case

Le PRD prévoit qu’une case s’ajoute sans toucher au moteur. Côté graphisme :

1. Partir du gabarit générique (`case-generique.svg`, boîte de 120, trait d’encre de 6).
2. Choisir une forme encore libre : losange, goutte, étoile à huit rais d’Aperçu, nuage. Pas de disque simple (réservé aux cases bleue et rouge).
3. Choisir une couleur hors jaune, à 3:1 au moins sur outremer, et différente des cases existantes d’au moins 15 ΔE00 en vision normale. L’ajouter dans `apps/web/src/styles/tokens.css`, relancer `outils/generer.py`, ajouter son nom dans `CASES` (`outils/couleurs.py`) et lancer ce script. Une exception existe déjà : la case rouge et le Chaos ne sont séparés que de 10,7 ; leur forme et leur symbole font le reste.
4. Dessiner un symbole nuit lisible à 40 px : un objet, un geste, jamais un mot.
5. Vérifier la case en niveaux de gris : l’émulation « achromatopsie » des outils de développement de Chrome suffit.
6. Lui écrire sa fiche dans la vitrine (`DESIGN.md` § 10).

La case rare qui vole un Blink, une piste du PRD, existe depuis : c’est la Pie, un losange violet au masque de voleur. La goutte est devenue la Citerne.

## Trois décors

Chaque décor est une planète et 3 à 6 éléments. Une seule animation de décor par plateau. C’est le Potager de Saturne qui a été gardé, puis agrandi en cinq quartiers (`game-design/05b-plateau-potager-saturne.md`). Les deux autres n’ont pas été faits.

### 1. Le Potager de Saturne (dessiné)

- **Planète** : Saturne en terre labourée, sillons orange brique, pousses vertes sur le dessus ; l’anneau devient une allée de jardin bleu relevé.
- **Éléments** : arrosoir en orbite, épouvantail-satellite, carottes plantées dans l’anneau.
- **Animation** : les pousses se balancent (rotation de ±4°, 3 s).
- **Couleurs du décor** : `#E9A35C`, `#C96F45`, `#B8563A` (lumières chaudes d’Aperçu), `#33D69F` pour les pousses.

### 2. La Laverie orbitale

- **Planète** : une machine à laver ronde vue de face, hublot qui laisse voir un ciel.
- **Éléments** : chaussettes dépareillées qui flottent en petite constellation, pince à linge, panier, bulles de savon.
- **Animation** : le hublot tourne lentement (un tour en 8 s).
- **Couleurs** : blanc lampe, bleu ciel `#7AB4FF` pour l’eau, chaussettes aux couleurs des joueurs (clin d’œil au mélange du linge).

### 3. La Fête foraine de la Petite Ourse

- **Planète** : une grande roue dont la jante est l’anneau d’une planète.
- **Éléments** : la Petite Ourse en peluche sur un manège, ballons, stand de barbe à papa, guirlande de lampions.
- **Animation** : la grande roue tourne (un tour en 20 s).
- **Couleurs** : rose `#F7699F`, lagon `#3FE6E6`, lampe ; les lampions s’allument quand un joueur achète un Blink.

## Performance du plateau plat

Écrit pour PixiJS, avant le passage à Godot. Le budget d’aujourd’hui est dans `apps/plateau-godot/CLAUDE.md`, « Qualité d’image et budget ».

- Rendre le ciel et le décor une fois dans une texture (Pixi : `RenderTexture` ou sprite pré-rendu) : seuls les pions, les cases actives et les effets bougent.
- Cases et pions en feuille de sprites générée depuis les SVG au chargement ; un lot PixiJS accepte jusqu’à 16 textures selon le matériel, garder tout le plateau dans une ou deux feuilles.
- Le texte qui change (pièces, Blinks) en `BitmapText`, comme le recommande la documentation de PixiJS ; ne pas le recréer à chaque image.
- Aucun filtre (flou, ombre portée, lueur) sur le plateau.
- Une image plein écran 1080p décodée pèse environ 8 Mo (guide mémoire de Samsung pour les télés Tizen) : un seul fond plein écran à la fois.
