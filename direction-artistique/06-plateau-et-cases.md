# 06 — Plateau et cases

Les plateaux (tracé, nombre de cases, embranchements, emplacements du Blink) sont conçus par le game designer. Ce fichier fixe l’habillage commun et propose trois décors. Exemple complet : `assets/plateau-exemple.svg` et l’écran télé de la planche.

## Les calques, de l’arrière vers l’avant

| Calque | Contenu | Règles |
| --- | --- | --- |
| 1. Ciel | fond outremer uni, étoiles (`assets/ciel-tuile.svg`, tuile de 960 × 540 raccordable) | 140 étoiles au plus sur 1920 × 1080, dont 40 qui scintillent ; rayon de 1 à 3 px, quelques étoiles à huit rais d’Aperçu de 6 à 11 px |
| 2. Décor | la planète du plateau et 3 à 6 éléments du thème | aplats, contour nuit de 8, une seule animation lente au plus (rotation, balancement) ; jamais derrière un texte |
| 3. Chemin | la constellation : un ruban relevé `#1C2A86` de 40 px et des pointillés lampe à 55 % (trait de 5, motif 2/16) par-dessus | angles arrondis ; les embranchements gardent le même ruban, une flèche nuit dans un disque lampe indique le sens |
| 4. Cases | voir ci-dessous | centre de la case sur le tracé, 150 px au moins entre deux centres |
| 5. Pions | 88 px, voir `05-joueurs.md` | toujours au-dessus des cases |
| 6. Étiquettes et effets | pseudos, « +3 », « −3 » | au-dessus de tout le plateau, jamais coupés par le classement |
| 7. Interface (HUD) | logo petit et tour en haut à gauche, classement à droite (580 px), bandeau d’événement en bas à gauche | dans la zone sûre de 5 % (96 px sur les côtés, 54 px en haut et en bas) |

Le plateau occupe la zone de 96 à 1244 px en largeur (à gauche du classement) et de 140 à 940 px en hauteur. Pas de caméra qui suit les pions pour le 31 : tout le plateau tient à l’écran, ce qui évite de faire défiler un décor sur une télé peu puissante.

## Les cases

Trois indices par case : la forme, la couleur et un symbole nuit au centre. Boîte de 120 × 120, affichée à 96 px (case Blink à 128 px). Fichiers : `assets/case-*.svg`.

| Case | Forme | Couleur | Symbole | Effet (PRD) |
| --- | --- | --- | --- | --- |
| Bleue | disque, anneau intérieur clair | `#3F86FF` | + | gagne des pièces |
| Rouge | disque, anneau intérieur clair | `#FF6B4A` | − | perd des pièces |
| Blink | grand disque jaune, 8 rayons courts autour | `#FFD23F` | le Blink | acheter un Blink en passant |
| La Station | carré aux angles arrondis | `#33D69F` | devanture à auvent festonné | acheter un objet |
| Chaos | disque à 11 dents de scie | `#FF2E3E`, cœur `#1A0509` | tête de mort crème | un sort, bon ou mauvais |
| Générique | hexagone | `#B9C2F0` par défaut | icône libre dans un cercle pointillé | gabarit des futures cases |

### États d’une case

| État | Rendu |
| --- | --- |
| Repos | comme ci-dessus |
| Un pion passe dessus | la case grossit à 112 % puis revient, 200 ms |
| Un pion s’arrête dessus | grossit à 118 %, le symbole pulse une fois, 360 ms ; l’effet s’affiche au récap |
| Case Blink active | rayons qui tournent lentement (un tour en 12 s) ; le Blink cligne quand un pion passe |
| Emplacement Blink inactif | hexagone brume en pointillés, sans symbole (si le game designer prévoit des emplacements fixes) |

### Lisibilité à 3 m

Une case de 96 px mesure environ 61 mm sur une télé de 55″, soit 70 minutes d’arc à 3 m ; son symbole (36 px de haut) en fait environ 26. C’est au-dessus des 16 à 22 minutes d’arc demandées pour un caractère (ANSI/HFS 100-1988). En niveaux de gris, bleue et rouge se distinguent par le « + » et le « − » (vérifié sous émulation d’achromatopsie, `captures/tele-visions.png`).

### Créer une case

Le PRD prévoit qu’une case s’ajoute sans toucher au moteur. Côté graphisme :

1. Partir du gabarit générique (`case-generique.svg`, boîte de 120, contour nuit de 6).
2. Choisir une forme encore libre : losange, goutte, étoile à huit rais d’Aperçu, nuage. Pas de disque simple (réservé aux cases bleue et rouge).
3. Choisir une couleur hors jaune, à 3:1 au moins sur outremer, et différente des cases existantes d’au moins 15 ΔE00 en vision normale (`outils/couleurs.py`, ajouter la couleur dans `CASES`).
4. Dessiner un symbole nuit lisible à 40 px : un objet, un geste, jamais un mot.
5. Vérifier la case dans la planche en niveaux de gris.

Piste du PRD, une case rare qui vole un Blink : proposition de forme en goutte, couleur lilas foncé `#6A4BD6` à valider au calcul, symbole d’une main qui pince un œil fermé.

## Trois décors

Chaque décor est une planète et 3 à 6 éléments. Une seule animation de décor par plateau. Le premier plateau du 31 : à choisir avec le game designer ; le Potager de Saturne est dessiné dans la planche.

### 1. Le Potager de Saturne (dessiné)

- **Planète** : Saturne en terre labourée, sillons orange brique, pousses vertes sur le dessus ; l’anneau devient une allée de jardin bleu relevé.
- **Éléments** : arrosoir en orbite, épouvantail-satellite, carottes plantées dans l’anneau.
- **Animation** : les pousses se balancent (rotation de ±4°, 3 s).
- **Couleurs du décor** : `#E9A35C`, `#C96F45`, `#B8563A` (lumières chaudes d’Aperçu), `#33D69F` pour les pousses.

### 2. La Laverie orbitale

- **Planète** : une machine à laver ronde vue de face, hublot qui laisse voir un ciel.
- **Éléments** : chaussettes dépareillées qui flottent en petite constellation, pince à linge, panier, bulles de savon.
- **Animation** : le hublot tourne lentement (un tour en 8 s).
- **Couleurs** : blanc lampe, bleu ciel `#7AB4FF` pour l’eau, chaussettes aux couleurs des joueurs (clin d’œil au mélange du linge).

### 3. La Fête foraine de la Petite Ourse

- **Planète** : une grande roue dont la jante est l’anneau d’une planète.
- **Éléments** : la Petite Ourse en peluche sur un manège, ballons, stand de barbe à papa, guirlande de lampions.
- **Animation** : la grande roue tourne (un tour en 20 s).
- **Couleurs** : rose `#F7699F`, lagon `#3FE6E6`, lampe ; les lampions s’allument quand un joueur achète un Blink.

## Performance

- Rendre le ciel et le décor une fois dans une texture (Pixi : `RenderTexture` ou sprite pré-rendu) : seuls les pions, les cases actives et les effets bougent.
- Cases et pions en feuille de sprites générée depuis les SVG au chargement ; un lot PixiJS accepte jusqu’à 16 textures selon le matériel, garder tout le plateau dans une ou deux feuilles.
- Le texte qui change (pièces, Blinks) en `BitmapText`, comme le recommande la documentation de PixiJS ; ne pas le recréer à chaque image.
- Aucun filtre (flou, ombre portée, lueur) sur le plateau.
- Une image plein écran 1080p décodée pèse environ 8 Mo (guide mémoire de Samsung pour les télés Tizen) : un seul fond plein écran à la fois.
