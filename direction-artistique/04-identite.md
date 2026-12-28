# 04 — Identité

Tous les fichiers cités sont dans `assets/` et sortent de `outils/generer.py` ; la planche les montre en situation.

## Le logo

### Concept

« Blink Party » écrit en Unbounded, dont le point du « i » est remplacé par le Blink, l’œil jaune. Le clin d’œil est dans une lettre, pas sur un personnage : on évite la mascotte qui cligne (précédent de Mailchimp) et l’étoile à visage (Mario Party). Le logo complet ne cligne qu’une fois, à l’ouverture de la page ou à l’écran titre, puis toutes les 4,8 s au plus dans le lobby.

### Construction (méthode reprise d’Aperçu)

- Le mot est tiré d’Unbounded (instance à la graisse 800) en tracés par fontTools : aucun fichier logo ne dépend d’une police chargée.
- Le « i » est remplacé par le « ı » sans point. Approches resserrées ou ouvertes, en unités pour 1000 : « B » + « l » +10, « l » + « ı » +84, « ı » + « n » +74, pour laisser de l’air à l’œil.
- L’œil mesure 470 unités de large (deux fois le fût du « ı », de 52 à 281), centré sur le fût, son centre à 752 unités au-dessus de la ligne de base. Les cils dépassent la hampe du « l » (770) : l’œil passe au-dessus du mot.
- Version empilée : « PARTY » en Unbounded 600, capitales espacées de 0,22 em, même largeur que « Blink ».
- Version horizontale : « Blink » 800 et « Party » 500, même corps, même ligne de base.
- Version petite (moins de 240 px de large) : œil agrandi à 620 unités, sans cils, contour épaissi ; approches de 150 et 140.

### Variantes

| Fichier | Usage |
| --- | --- |
| `logo-empile-ciel.svg` | écran titre et lobby, sur fond outremer (texte lampe) |
| `logo-empile-lampe.svg` | sur fond clair (texte nuit) |
| `logo-horizontal-ciel.svg`, `-lampe.svg` | bandeaux, en-têtes larges |
| `logo-petit-ciel.svg`, `-lampe.svg`, `-mono.svg` | coin d’écran télé (72 px de haut), téléphone |
| `logo-*-mono.svg` | une couleur (`currentColor`), l’œil en contour |
| `logo-symbole.svg` | l’œil seul sur un carré outremer : icône d’app, partage |
| `favicon.svg` | 32 px, sans cils |

### Règles

- Zone de protection : la hauteur d’x du mot tout autour.
- Taille minimale : 240 px de large pour la version normale, 120 px pour la petite. En dessous, le symbole seul.
- Deux couleurs au plus : lampe ou nuit pour le mot, jaune pour l’œil. Jamais d’ombre, de contour ajouté, de dégradé ni de lueur.
- Ne jamais recomposer le mot avec la police : utiliser les fichiers.

## Le Blink

### Dessin (boîte de 120 × 84)

- **Ouvert** : amande jaune `#FFD23F` (deux courbes quadratiques), contour nuit de 6, iris nuit de rayon 18, reflet lampe décalé en haut à droite, trois cils sur le dessus.
- **Fermé, le clin d’œil** : la paupière devient un croissant jaune tourné vers le bas, cils vers le bas. Le jaune reste visible, l’œil reste un Blink même fermé.
- **24 px** : sans cils, contour épaissi à 9. Testé à 24, 48 et 96 px sur la planche.

Fichiers : `blink-ouvert.svg`, `blink-ferme.svg`, `blink-anime.svg` (démo en boucle).

### Pourquoi un œil et pas une étoile

Une étoile à cinq branches se lit comme une note, et une étoile jaune à visage est l’emblème de Mario Party. Aperçu avait déjà écarté l’étincelle à quatre branches, devenue le symbole des fonctions d’IA. L’œil dit le nom du jeu (Blink, clin d’œil) et se dessine en deux courbes.

### Animation

| Phase | Durée | Ce qui bouge |
| --- | --- | --- |
| Fermeture | 90 ms | l’amande s’écrase en hauteur (scaleY de 1 à 0,12) |
| Tenue | 120 ms | la paupière fermée remplace l’amande |
| Ouverture | 260 ms | l’amande revient de 0,3 à 1 |

Total : 470 ms. Le rythme suit la mesure d’un clignement volontaire (fermeture en 76 ms, réouverture bien plus lente, Kwon et al. 2013) ; la tenue de 120 ms rend le geste lisible comme un clin d’œil plutôt qu’un clignement. Classes CSS : `.bk--clin` dans `system/mouvement.css`. En PixiJS : deux sprites (ouvert, fermé), `scale.y` et `alpha`, même courbe `cubic-bezier(0.65, 0, 0.35, 1)`.

Le Blink ne cligne que sur un événement : achat, changement de place, vol, bonus de fin, victoire. Jamais en boucle pendant le jeu.

## Palette

Contrastes calculés avec la formule de luminance relative de WCAG 2.x (`outils/couleurs.py`). Rappel des seuils WCAG 2.2 AA : 4,5:1 pour le texte, 3:1 pour le grand texte (24 px, ou 18,5 px en gras) et pour les éléments graphiques utiles.

### Fonds et textes (repris d’Aperçu)

| Nom | Hex | Rôle | Mesures |
| --- | --- | --- | --- |
| Outremer | `#14206E` | fond du plateau | lampe dessus 13,03:1 ; brume 8,24:1 |
| Nuit | `#0E1652` | fond des téléphones, contours | lampe 15,17:1 ; brume 9,59:1 |
| Rue | `#080D3A` | paupières, relief | lampe 16,87:1 |
| Relevé | `#1C2A86` | panneaux | lampe 11,04:1 ; brume 6,98:1 |
| Trait | `#6D78C8` | bordures seulement | 3,54:1 sur outremer, 4,12:1 sur nuit |
| Lampe | `#FFF3D6` | texte principal | — |
| Brume | `#B9C2F0` | texte secondaire | — |
| Store | `#FF6B4A` | case rouge, perte, erreur | 5,10:1 sur outremer ; nuit dessus 5,94:1 |
| Vitrine | `#FFE9A8` | couronne de Mira, décor seulement | — |

### Couleurs du jeu (propres à Blink Party)

| Nom | Hex | Rôle | Sur outremer | Texte nuit dessus |
| --- | --- | --- | --- | --- |
| Blink | `#FFD23F` | le Blink et lui seul | 9,95:1 | 11,59:1 |
| Argent | `#DCE3FF` | pièces | 11,27:1 | 13,12:1 |
| Case bleue | `#3F86FF` | case bleue, gain | 4,15:1 | 4,83:1 |
| Boutique | `#33D69F` | la Station | 7,70:1 | 8,97:1 |
| Chaos | `#FF2E3E` | bord de la case Chaos | 3,91:1 | 4,55:1 |

Les huit couleurs de joueur et leur test daltonisme sont dans `05-joueurs.md`.

### Interdits

- Brume pour une information indispensable à la télé : elle reste aux compléments (légendes, unités) ; ce qu’il faut lire en premier est en lampe.
- Trait (`#6D78C8`) en texte : réservé aux bordures.
- Texte lampe sur une couleur de joueur ou de case : toujours le texte nuit.

## Typographies

| Rôle | Famille | Pourquoi | Licence | Lien |
| --- | --- | --- | --- | --- |
| Titres, chiffres, logo | **Unbounded** (variable, 200 à 900) | Large et ronde, hauteur d’x de 566/1000 : se lit de loin et donne un ton de fête sans être enfantine. Chiffres tabulaires (`tnum`). Aucun usage dans un jeu relevé sur Fonts In Use (vu en recherche). | SIL OFL 1.1, © 2022 The Unbounded Project Authors, sans nom réservé | [Google Fonts](https://fonts.google.com/specimen/Unbounded) · [dépôt](https://github.com/google/fonts/tree/main/ofl/unbounded) |
| Texte, pseudos, consignes | **Atkinson Hyperlegible Next** (variable, 200 à 800, italique) | Dessinée par le Braille Institute pour distinguer les lettres proches ; déjà retenue pour Aperçu (fichiers repris tels quels). | SIL OFL 1.1, © 2020-2024 The Atkinson Hyperlegible Next Project Authors | [Google Fonts](https://fonts.google.com/specimen/Atkinson+Hyperlegible+Next) · [dépôt](https://github.com/google/fonts/tree/main/ofl/atkinsonhyperlegiblenext) |
| Code de partie | **Atkinson Hyperlegible Mono** (variable, 200 à 800) | Chasse fixe, formes distinctes, faite pour un code lu sur la télé et retapé sur un téléphone. | SIL OFL 1.1, © 2020-2024 The Atkinson Hyperlegible Mono Project Authors | [Google Fonts](https://fonts.google.com/specimen/Atkinson+Hyperlegible+Mono) · [dépôt](https://github.com/google/fonts/tree/main/ofl/atkinsonhyperlegiblemono) |

La licence OFL permet l’usage, la modification et la redistribution avec un logiciel, à condition de joindre le copyright et la licence : c’est fait dans `system/fonts/` (`*-OFL.txt`). Unbounded et Atkinson Mono y sont réduites au jeu latin (55 Ko et 16 Ko en woff2).

Écartées : Inter et Geist (signes d’interfaces générées), Young Serif (le titre d’Aperçu, trop calme pour une fête), Fredoka et Baloo (rondes et douces, elles tirent le ton vers l’enfantin).

### Échelle

| Niveau | Télé (1080p, 3 m) | Téléphone |
| --- | --- | --- |
| Minimum absolu | 36 px, Atkinson 700 | 15 px |
| Texte | 44 px | 17 px |
| Chiffres mis en avant | 56 px, Unbounded 800 (classement permanent : 40 px) | 30 px |
| Titre | 80 px, Unbounded 800 | 28 px |
| Affiche (mini-jeu, gagnant) | 136 px | 64 px (résultat du dé) |
| Code | 150 px, Mono 700 | 28 px pour la saisie |

**D’où viennent les 36 et 44 px.** Sur une télé de 55″, un pixel d’un écran 1080p mesure environ 0,63 mm. La norme d’ergonomie ANSI/HFS 100-1988 demande une hauteur de caractère d’au moins 16 minutes d’arc et en recommande 20 à 22 (la version 2007 recommanderait 22 à 30 : extrait vu en recherche, texte payant non consulté). À 3 m, 16′ font 14 mm, soit 22 px de hauteur de capitale. Les capitales d’Atkinson mesurent 0,668 em : 36 px donnent 24 px de capitale, environ 17,5′ ; 44 px en donnent 29, environ 21′. C’est plus grand que les minimums des consoles (Xbox : 26 px à 1080p pour la hauteur du corps ; Microsoft, interfaces à 3 m : 15 epx, soit 30 px ; tvOS : 23 pt), parce qu’une soirée se joue en parlant, de biais, parfois depuis le fond de la pièce. Pour une télé de 43″ (0,50 mm par pixel), passer `--tv-echelle` à 1.25.

### Code de partie

Quatre caractères tirés de 25 signes sans ambiguïté : `A C D E F G H J K M N P Q R T U V W X Y 3 4 6 7 9`. On retire O et 0, I, 1 et L, S et 5, B et 8, Z et 2. Avec 25 signes, 4 caractères donnent 390 625 codes.
