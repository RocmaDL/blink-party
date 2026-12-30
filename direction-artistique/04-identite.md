# 04. Identité

**État au 30 décembre 2026.** Le logo, le Blink et les huit joueurs n’ont pas changé depuis le 18 décembre. Les polices, les fonds et la couleur des textes, si : c’est la direction « Clin d’œil » (`DESIGN.md`). Les anciennes valeurs sont gardées ici, datées.

Les dessins cités sont dans `assets/` et sortent de `outils/generer.py --dessins` ; la planche les montre en situation.

## Le logo

### Concept

« Blink Party » écrit en Unbounded, dont le point du « i » est remplacé par le Blink, l’œil jaune. Le clin d’œil est dans une lettre, pas sur un personnage : on évite la mascotte qui cligne (précédent de Mailchimp) et l’étoile à visage (Mario Party). Cet œil cligne toutes les 4,8 s, tout seul : l’animation est dans le fichier du logo, et s’arrête si l’appareil demande moins de mouvement.

### Construction (méthode reprise d’Aperçu)

- Le mot est tiré d’Unbounded (instance à la graisse 800) en tracés par fontTools : aucun fichier logo ne dépend d’une police chargée.
- Le « i » est remplacé par le « ı » sans point. Approches resserrées ou ouvertes, en unités pour 1000 : « B » + « l » +10, « l » + « ı » +84, « ı » + « n » +74, pour laisser de l’air à l’œil.
- L’œil mesure 470 unités de large (deux fois le fût du « ı », de 52 à 281), centré sur le fût, son centre à 752 unités au-dessus de la ligne de base. Les cils dépassent la hampe du « l » (770) : l’œil passe au-dessus du mot.
- Version empilée : « PARTY » en Unbounded 600, capitales espacées de 0,22 em, même largeur que « Blink ».
- Version horizontale : « Blink » 800 et « Party » 500, même corps, même ligne de base.
- Version petite (moins de 240 px de large) : œil agrandi à 620 unités, sans cils, contour épaissi ; approches de 150 et 140.

### Variantes

| Fichier | Usage |
| --- | --- |
| `logo-empile-lampe.svg`, `logo-horizontal-lampe.svg` | le jeu : écran de chargement, lobby, saisie du code, cartes de souvenir. Lettres à l’encre, sur du papier ou un sol clair |
| `logo-empile-ciel.svg`, `logo-horizontal-ciel.svg` | un fond de nuit. Lettres crème. Ni le jeu ni ses films ne s’en servent aujourd’hui |
| `logo-petit-ciel.svg`, `-lampe.svg`, `-mono.svg` | un coin d’écran, 72 px de haut. Le jeu ne s’en sert pas aujourd’hui |
| `logo-*-mono.svg` | une couleur (`currentColor`), l’œil en contour |
| `logo-symbole.svg` | l’œil seul sur un carré outremer : icône d’app, partage |
| `favicon.svg` | 32 px, sans cils |

### Règles

- Zone de protection : la hauteur d’x du mot tout autour.
- Taille minimale : 240 px de large pour la version normale, 120 px pour la petite. En dessous, le symbole seul.
- Deux couleurs au plus : encre ou crème pour le mot, jaune pour l’œil. Jamais d’ombre, de contour ajouté, de dégradé ni de lueur.
- Ne jamais recomposer le mot avec la police : utiliser les fichiers.

## Le Blink

### Dessin (boîte de 120 × 84)

- **Ouvert** : amande jaune `#FFD23F` (deux courbes quadratiques), contour nuit de 6, iris nuit de rayon 18, reflet lampe décalé en haut à droite, trois cils sur le dessus.
- **Fermé, le clin d’œil** : la paupière devient un croissant jaune tourné vers le bas, cils vers le bas. Le jaune reste visible, l’œil reste un Blink même fermé.
- **24 px** : sans cils, contour épaissi à 9. Testé à 24, 48 et 96 px sur la première planche.

Fichiers : `blink-ouvert.svg`, `blink-ferme.svg`, `blink-anime.svg` (démo en boucle).

### Pourquoi un œil et pas une étoile

Une étoile à cinq branches se lit comme une note, et une étoile jaune à visage est l’emblème de Mario Party. Aperçu avait déjà écarté l’étincelle à quatre branches, devenue le symbole des fonctions d’IA. L’œil dit le nom du jeu (Blink, clin d’œil) et se dessine en deux courbes.

### Animation

| Phase | Durée | Ce qui bouge |
| --- | --- | --- |
| Fermeture | 90 ms | l’amande s’écrase en hauteur (scaleY de 1 à 0,12) |
| Tenue | 120 ms | la paupière fermée remplace l’amande |
| Ouverture | 260 ms | l’amande revient de 0,3 à 1 |

Total : 470 ms. Le rythme suit la mesure d’un clignement volontaire (fermeture en 76 ms, réouverture bien plus lente, Kwon et al. 2013) ; la tenue de 120 ms rend le geste lisible comme un clin d’œil plutôt qu’un clignement. Dans le jeu : le composant `Blink` (`apps/web/src/da/index.tsx`), prop `clin`, et la classe `.bk--clin` de `apps/web/src/styles/mouvement.css`. Courbe : `cubic-bezier(0.65, 0, 0.35, 1)`.

Le Blink cligne quand il lui arrive quelque chose : achat, vol, bonus de fin, victoire. Seul en grand sur un écran, au-dessus de sa case ou dans la pastille du plateau, il cligne aussi de lui-même, de temps en temps. Petit à côté d’un nombre, il ne bouge pas : c’est le nombre qui cligne.

## Palette

Contrastes calculés avec la formule de luminance relative de WCAG 2.x (`outils/couleurs.py`). Rappel des seuils WCAG 2.2 AA : 4,5:1 pour le texte, 3:1 pour le grand texte (24 px, ou 18,5 px en gras) et pour les éléments graphiques utiles.

### Sols, papier, encre (depuis le 30 décembre 2026)

La règle complète et les valeurs sont dans `DESIGN.md` § 2 et `apps/web/src/styles/tokens.css`. Un écran de télé a un sol, un téléphone a la couleur de son joueur, et ce qu’on lit est posé sur du papier.

| Nom | Hex | Rôle | Encre dessus | Encre douce dessus |
| --- | --- | --- | --- | --- |
| Papier | `#FFFFFF` | feuille du téléphone, bloc à lire | 16,73:1 | 8,28:1 |
| Creux | `#E9EEFF` | touche calme, champ | 14,45:1 | 7,15:1 |
| Ciel | `#94DAFF` | sol, colline `#35B0FF` | 10,94:1 | 5,42:1 |
| Menthe | `#8AE8C4` | sol, colline `#2FC592` | 11,49:1 | 5,69:1 |
| Pêche | `#FFC8A3` | sol, colline `#FF9A52` | 11,19:1 | 5,54:1 |
| Rose | `#FFC0E2` | sol, colline `#F07FD3` | 11,07:1 | 5,48:1 |
| Lilas | `#CFC4FF` | sol, colline `#A48BFF` | 10,35:1 | 5,13:1 |

L’encre est la nuit d’Aperçu, `#0E1652` ; l’encre douce est `#3F4A86`. Le rouge des pertes et des erreurs, `#C22312`, se lit sur papier (5,93:1) et sur creux (5,12:1). Sur un sol pâle il tombe entre 3,67:1 et 4,07:1 : un chiffre géant seulement.

### Le ciel et les traits (repris d’Aperçu)

Le rôle d’avant le 30 décembre est rappelé quand il a changé.

| Nom | Hex | Rôle | Mesures |
| --- | --- | --- | --- |
| Outremer | `#14206E` | le ciel autour du plateau, une annonce, le départ. Avant : le fond des écrans | lampe dessus 13,03:1 ; brume 8,24:1 |
| Nuit | `#0E1652` | le trait des dessins, l’encre des textes. Avant : le fond des téléphones | lampe 15,17:1 ; brume 9,59:1 |
| Rue | `#080D3A` | le plus profond du ciel. Avant : paupières et relief | lampe 16,87:1 |
| Relevé | `#1C2A86` | la route du plateau plat. Avant : aussi les panneaux | lampe 11,04:1 ; brume 6,98:1 |
| Trait | `#6D78C8` | bordures sur le ciel seulement | 3,54:1 sur outremer, 4,12:1 sur nuit |
| Lampe | `#FFF3D6` | le blanc des yeux, le texte posé sur le ciel. Avant : le texte principal | sans objet |
| Brume | `#B9C2F0` | case générique. Avant : le texte secondaire | sans objet |
| Store | `#FF6B4A` | case rouge. Avant : aussi les pertes et les erreurs | 5,10:1 sur outremer ; encre dessus 5,94:1 |
| Vitrine | `#FFE9A8` | couronne de Mira, décor seulement | sans objet |

### Couleurs du jeu (propres à Blink Party)

| Nom | Hex | Rôle | Sur outremer | Encre dessus |
| --- | --- | --- | --- | --- |
| Blink | `#FFD23F` | le Blink et lui seul | 9,95:1 | 11,59:1 |
| Argent | `#DCE3FF` | pièces | 11,27:1 | 13,12:1 |
| Case bleue | `#3F86FF` | case bleue, gain | 4,15:1 | 4,83:1 |
| Boutique | `#33D69F` | la boutique | 7,70:1 | 8,97:1 |
| Chaos | `#FF2E3E` | bord de la case Chaos | 3,91:1 | 4,55:1 |

Les huit couleurs de joueur et leur test daltonisme sont dans `05-joueurs.md`.

### Interdits

- Du blanc ou du crème sur une couleur de joueur, de case ou de sol : toujours l’encre.
- Encre douce sur une couleur de joueur : c’est du texte secondaire, sur du papier ou un sol clair seulement.
- Un texte au rouge des pertes sur un sol : il passe sur du papier ou un creux.
- Trait (`#6D78C8`) en texte : réservé aux bordures.

## Typographies

Depuis le 30 décembre 2026 :

| Rôle | Famille | Pourquoi | Licence | Lien |
| --- | --- | --- | --- | --- |
| Titres, prénoms, boutons, étiquettes, nombres, code de partie | **Lilita One** (un seul dessin) | Trapue, ronde aux angles, elle crie sans fatiguer et ses creux restent ouverts dès 16 px au téléphone et 36 px à la télé. Une seule graisse : jamais pour une phrase. | SIL OFL 1.1, © 2011 Juan Montoreano, nom « Lilita » réservé : la version du jeu s’appelle « Blink Titre » | [Google Fonts](https://fonts.google.com/specimen/Lilita+One) · [dépôt](https://github.com/google/fonts/tree/main/ofl/lilitaone) |
| Les phrases | **Winky Sans** (variable, 300 à 900) | Ronde et vive, elle reste lisible en petit. Ses chiffres sont alignés sur les capitales. | SIL OFL 1.1, © 2024 The Winky Sans Project Authors | [Google Fonts](https://fonts.google.com/specimen/Winky+Sans) · [dépôt](https://github.com/google/fonts/tree/main/ofl/winkysans) |
| Les signes + − × | **Grandstander** (trois signes) | Ceux des deux autres sont trop maigres à côté d’un nombre. | SIL OFL 1.1, © 2020 The Grandstander Project Authors | [Google Fonts](https://fonts.google.com/specimen/Grandstander) · [dépôt](https://github.com/google/fonts/tree/main/ofl/grandstander) |

Les fichiers et leurs licences sont dans `apps/web/src/styles/fonts/` (10 Ko, 41 Ko et 2 Ko en woff2). `outils/polices.py` les refabrique : latin seulement, capitales centrées dans la ligne, chiffres à largeur fixe sur demande (`tnum`).

Avant le 30 décembre 2026, et encore dans le logo et les chiffres gravés en 3D :

| Rôle | Famille | Pourquoi | Licence | Lien |
| --- | --- | --- | --- | --- |
| Titres, chiffres, logo | **Unbounded** (variable, 200 à 900) | Large et ronde, hauteur d’x de 566/1000. Aucun usage dans un jeu relevé sur Fonts In Use (vu en recherche). | SIL OFL 1.1, © 2022 The Unbounded Project Authors, sans nom réservé | [Google Fonts](https://fonts.google.com/specimen/Unbounded) · [dépôt](https://github.com/google/fonts/tree/main/ofl/unbounded) |
| Texte, pseudos, consignes | **Atkinson Hyperlegible Next** (variable, 200 à 800, italique) | Dessinée par le Braille Institute pour distinguer les lettres proches ; déjà retenue pour Aperçu. | SIL OFL 1.1, © 2020-2024 The Atkinson Hyperlegible Next Project Authors | [Google Fonts](https://fonts.google.com/specimen/Atkinson+Hyperlegible+Next) · [dépôt](https://github.com/google/fonts/tree/main/ofl/atkinsonhyperlegiblenext) |
| Code de partie | **Atkinson Hyperlegible Mono** (variable, 200 à 800) | Chasse fixe, formes distinctes. | SIL OFL 1.1, © 2020-2024 The Atkinson Hyperlegible Mono Project Authors | [Google Fonts](https://fonts.google.com/specimen/Atkinson+Hyperlegible+Mono) · [dépôt](https://github.com/google/fonts/tree/main/ofl/atkinsonhyperlegiblemono) |

La licence OFL permet l’usage, la modification et la redistribution avec un logiciel, à condition de joindre le copyright et la licence : chaque police a son fichier `*-OFL.txt` à côté d’elle.

Écartées dès le départ : Inter et Geist (signes d’interfaces générées), Young Serif (le titre d’Aperçu, trop calme pour une fête), Fredoka et Baloo (rondes et douces, elles tirent le ton vers l’enfantin).

### Échelle

| Niveau | Télé (1080p, 3 m) | Téléphone |
| --- | --- | --- |
| Minimum absolu | 36 px | 16 px |
| Texte | 46 px | 18 px |
| Consigne, chiffre à lire de loin | 66 px | 30 px |
| Titre | 100 px | 34 px |
| Affiche : un nom, un gagnant | 180 px, moins si le mot est long | 84 px |
| Code | 170 px | 66 px pour la saisie |

**D’où viennent les 36 et 46 px.** Sur une télé de 55″, un pixel d’un écran 1080p mesure environ 0,63 mm. La norme d’ergonomie ANSI/HFS 100-1988 demande une hauteur de caractère d’au moins 16 minutes d’arc et en recommande 20 à 22 (la version 2007 recommanderait 22 à 30 : extrait vu en recherche, texte payant non consulté). À 3 m, 16′ font 14 mm, soit 22 px de hauteur de capitale. Les capitales de Winky Sans mesurent 0,67 em : 36 px donnent 24 px de capitale, environ 17,6′ ; 46 px en donnent 31, environ 22,5′. Celles de Lilita One mesurent 0,73 em : un titre de 100 px en donne 73, environ 53′. C’est plus grand que les minimums des consoles (Xbox : 26 px à 1080p pour la hauteur du corps ; Microsoft, interfaces à 3 m : 15 epx, soit 30 px ; tvOS : 23 pt), parce qu’une soirée se joue en parlant, de biais, parfois depuis le fond de la pièce. Pour une télé de 43″ (0,50 mm par pixel), passer `--tv-echelle` à 1.25.

### Code de partie

Quatre caractères en Lilita One, tirés de 25 signes sans ambiguïté : `A C D E F G H J K M N P Q R T U V W X Y 3 4 6 7 9`. On retire O et 0, I, 1 et L, S et 5, B et 8, Z et 2. Avec 25 signes, 4 caractères donnent 390 625 codes.
