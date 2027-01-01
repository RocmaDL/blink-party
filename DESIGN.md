# Blink Party : les règles de l’interface

Référence courte pour la télé et les téléphones. Elle fait foi. Direction « Clin d’œil », depuis le 30/12/2026 ; l’univers et la direction d’avant sont dans `direction-artistique/`. Les valeurs sont dans le code : prendre un jeton, jamais recopier un code (`apps/web/src/mini-jeux/design.ts` le vérifie dans les mini-jeux). Jetons : `apps/web/src/styles/tokens.css`. Gestes : `apps/web/src/styles/mouvement.css`. Composants : `apps/web/src/composants/REGISTRE.md`. Plateau 3D : `apps/plateau-godot/scripts/interface/charte.gd`.

## 1. La loi

Un petit ciel où les astres font la fête et se reconnaissent à un clin d’œil. **Ce qui joue est ouvert, ce qui change cligne, ce qui compte est regardé.**

- **Ouvert.** Ce qui se touche ou se lit a le haut en arc, comme une paupière. Une annonce est un œil qui s’ouvre puis se referme. Ce que dit le téléphone lui-même (réseau, refus, rang de Capitaine) et son menu sont une paupière de papier baissée du haut, sur l’en-tête. Pas d’autre style d’annonce.
- **Cligne.** Un nombre, une ligne, une case qui vient de changer cligne une fois.
- **Regardé.** Les pions tournent les yeux vers ce qui compte, sautent quand leur joueur a répondu, font la tête quand ils perdent.
- Un seul verbe par moment, en grand, sans boîte. On compte avec des pions et des ronds, pas avec des phrases.
- Des aplats. Le trait d’encre va aux dessins, les yeux à ce qui vit (pions, Blink, Mira).
- **Télé** : un sol clair, le texte dessus, des blocs blancs pour lire, l’équipe sur une colline. La nuit reste au ciel du plateau 3D.
- **Téléphone** : la couleur du joueur en fond, une feuille blanche pour ce qui se touche.

## 2. Couleurs

Un écran prend un rôle ; les pigments (`--c-…`) et le décor (`--d-…`) sont aux dessins. Contrastes WCAG 2.x.

| Rôle | Valeur | Usage |
| --- | --- | --- |
| `--texte` (`--encre`) | `#0E1652` | textes et icônes : 16,7:1 sur papier, 10,3:1 au moins sur un sol pâle |
| `--texte-doux` (`--encre-douce`) | `#3F4A86` | texte secondaire : 8,3:1 sur papier, 5,1:1 au moins sur un sol pâle |
| `--papier`, `--creux` | `#FFFFFF`, `#E9EEFF` | une feuille, un bloc à lire ; dessus, une touche calme ou un champ |
| `--perte`, `--erreur` | `#C22312` | « −3 », une erreur : 5,1:1 au moins sur papier ou creux. Sur un sol pâle (3,6:1 au moins), un chiffre géant seulement |
| `--joueur` | selon le joueur | fond de son téléphone, son bouton, son choix : 4,7:1 au moins sous l’encre |

L’hôte pose le sol du mini-jeu (`data-sol`, réglé dans `apps/web/src/mini-jeux/index.ts`). Le pâle, `--sol`, porte le contenu ; le vif, `--sol-vif`, fait la colline et les cartons.

| Sol | Pâle, vif | Où |
| --- | --- | --- |
| ciel | `#94DAFF`, `#35B0FF` | par défaut, Balade ministère, Passager clandestin, l’album |
| menthe | `#8AE8C4`, `#2FC592` | Tout pour ma pomme, Grand quiz, « Qui commence ? », la boutique sans 3D |
| pêche | `#FFC8A3`, `#FF9A52` | La roulette à tartes, Ça va sauter |
| rose | `#FFC0E2`, `#F07FD3` | Compte juste, Mème pas peur |
| lilas | `#CFC4FF`, `#A48BFF` | Blind test, Trait pour trait, la pause |

- Joueurs, dans l’ordre d’attribution, chacun avec son astre : `--j-tomate` Anneau, `--j-ciel` Croissant, `--j-pomme` Comète, `--j-lilas` Caillou, `--j-mandarine` Soleil, `--j-lagon` Nuage, `--j-rose` Satellite, `--j-lune` Fusée, `--j-canard` Soucoupe, `--j-caramel` Ballon.
- Le jaune `#FFD23F` ne sert qu’au Blink : icône, case, bouton « Acheter », et, sur la carte du téléphone, le chemin qui y mène. Les pièces sont argentées.
- Une couleur qui informe a toujours une forme, un signe (+, −) ou un mot avec elle.
- Texte à l’encre partout, jamais de blanc sur une couleur de joueur ou de case. `--texte-doux` : jamais sur une couleur de joueur, et en gros seulement sur un sol vif.
- **Risque ouvert** : un écran clair peut éblouir dans un salon sombre. À juger le soir, sur une vraie télé. Remède : assombrir d’un cran les cinq sols pâles, tant que `--encre-douce` garde 4,5:1 dessus.
- Case Chaos, l’autre moitié : bord rond et trèfle `--c-chaos-chance` `#3EE05A`, fond `--c-chaos-chance-fond` `#06280F`. Décor seulement.
- Décor des plateaux : `--d-ambre`, `--d-terre`, `--d-braise`, `--d-allee` (jamais pour du texte ni de l’interface). Au Potager s’ajoutent la terre riche des lits à Pousses (`#A5583F`) et le rose des fleurs (`#FF9FC4`), dans le décor 3D seulement.

### Port-Brume (plateau 3D)

Un port de contrebande, la nuit, au-dessus d’une mer de nuages : bois et cuivre sur fond pétrole, formes anguleuses. À part le crème, qui est celui de `--c-lampe`, ces teintes ne servent qu’au décor de ce plateau, jamais au texte ni à l’interface. Trois ont une variable CSS, pour la carte du téléphone.

| Teinte | Valeur | Usage |
| --- | --- | --- |
| Pétrole, `--d-petrole` | `#0C2B2E` | ciel et creux de la mer de nuages ; fond de la carte du téléphone |
| Brume, `--d-brume-port` | `#BFD8CF` | nuages éclairés, collier de brume au pied des rochers ; perles du chemin sur la petite carte |
| Bois | `#8A5A3C` | planches, poteaux |
| Bois clair | `#9C6A48` | une planche sur quatre, bras des lanternes |
| Bois foncé | `#7B4F35` | une planche sur quatre, pieds et renforts |
| Poutre | `#6A4630` | dessous des pontons, socles, intérieur de l’épave |
| Bois neuf | `#C7A57A` | caisses tombées du navire, pour les séparer des planches |
| Cuivre, `--d-cuivre` | `#C9743A` | ferrures, faîtages, têtes de pieux, cerclage de la place ; quais tracés sur la carte |
| Corde | `#DCC19A` | cordages, filet, guirlandes |
| Toile | `#2B7A75` | bâches, cabine de la grue, toit des échoppes, bouées |
| Toile claire | `#3A928A` | dessus des ballots, fanions, bardeaux clairs |
| Verre | `#3FA59B` | boules de verre du filet |
| Lanterne | `#FFF3D6` | verres allumés, lettres du portique |
| Fond d’échoppe | `#F3CFA0` | mur du fond, éclairé de l’intérieur |

Le bois des pontons est assombri de 18 % (`TerrainPort.SOL_ASSOMBRI`) : les cases ressortent, et les objets posés dessus aussi. Contrastes relevés sur des captures en 1920 × 1080, contre la teinte médiane des planches à l’écran (`#6B452D` à `#6E4831`), puis contre leurs parties les plus claires (neuvième décile).

| Case | Planche médiane | Planche claire |
| --- | --- | --- |
| Bleue | 2,3:1 | 1,7:1 |
| Rouge | 2,8:1 | 2,1:1 |
| Pie | 2,4:1 | 1,7:1 |
| Boutique | 4,2:1 | 3,2:1 |
| Cadeau | 4,5:1 | 3,4:1 |
| Blink | 5,5:1 | 4,1:1 |

- La bleue, la rouge et la Pie restent sous 3:1. Ce qui les détache est ailleurs : contour nuit, liseré clair, teinte froide ou vive sur un bois terne, symbole nuit. Ne retirer ni le contour ni le liseré sur ce plateau.
- Le chemin outremer n’a que 1,5:1 contre le bois : ses chevrons crème et son bord nuit le dessinent.
- Lumières peintes : un halo ajouté par lanterne et une tache chaude sur la mer, aucune lampe de plus.

## 3. Typographies (SIL Open Font License 1.1)

| Rôle | Famille | Graisse | Variable |
| --- | --- | --- | --- |
| Tout ce qui est court : titres, prénoms, boutons, onglets, étiquettes, nombres, code de partie | Lilita One | une seule, écrite 800 | `--police-titre`, `--police-code` |
| Les phrases | Winky Sans | 500 courant, 700 à la télé et pour celles qui comptent | `--police-texte` |
| Signes + − × des deux | Grandstander | la même | chargée avec elles |

- Lilita One : dès les tailles minimales du § 4. Jamais pour une phrase : elle n’a qu’une graisse, tout y crierait. Jamais deux polices dans un mot. Seule exception : les légendes des mèmes, en Winky Sans 800.
- Dans le code, elle s’appelle « Blink Titre » : sa licence réserve le nom « Lilita » à l’original, et la nôtre a d’autres espaces, et des chiffres à largeur fixe pour les compteurs du plateau 3D.
- Fichiers locaux, pas d’appel réseau pendant la soirée : `apps/web/src/styles/polices.css` et `styles/fonts/`, `apps/plateau-godot/assets/polices/`. Recette : `direction-artistique/outils/polices.py`.
- Nombres en Lilita One : chiffres à leur largeur, même quand ils changent sur place. À largeur fixe, le « 1 » flotte (« 4 1 » pour « 41 ») : `font-variant-numeric: tabular-nums` ne sert qu’aux nombres en Winky Sans. Sur le plateau 3D, seuls ceux qui défilent (les scores, la Citerne) l’ont : `Polices.nombre()`. Interligne : titres 1,12, texte 1,35. Approche 0.
- Espace insécable `U+00A0` avant « : ; ! ? » et dans les guillemets, la fine `U+202F` entre les milliers. Moins typographique `−` (`U+2212`) pour les pertes. Apostrophe ’. Pas de tiret long. « Tu » sur le téléphone, « vous » sur la télé, sauf pour un texte écrit une seule fois pour les deux (la règle d’un mini-jeu, la fiche d’un objet) : il dit « tu ».
- Code de partie : 4 caractères tirés de `ACDEFGHJKMNPQRTUVWXY34679` (ni O/0, I/1/L, S/5, B/8, Z/2).

## 4. Tailles minimales

Télé : canevas 1920 × 1080, télé de 55″ vue à 3 m. Pour une télé de moins de 50″ ou plus loin que 3,5 m, passer `--tv-echelle` à 1.25.

| Élément télé | Taille |
| --- | --- |
| Tout texte | 36 px (`--tv-min`) |
| Phrase courante ; consigne et chiffre à lire de loin | 46 px (`--tv-texte`) ; 66 px (`--tv-chiffre`) |
| Titre ; nom annoncé en grand | 100 px (`--tv-titre`) ; 180 px (`--tv-affiche`), moins si le mot est long |
| Code de partie | 170 px (`--tv-code`) |
| QR code | 420 px de côté au moins, noir sur blanc, marge blanche de 4 modules |
| Zone sûre | 96 px à gauche et à droite, 54 px en haut et en bas |

Seule exception : le téléphone incrusté en bas à droite de la télé (touche T). C’est le reflet de celui du joueur actif ; personne d’autre n’en a besoin pour suivre.

| Élément téléphone | Taille |
| --- | --- |
| Texte courant ; titre | 18 px, 16 px au plus petit ; 34 px |
| Cible tactile | 48 × 48 px au moins, 8 px entre deux cibles. Seule exception : les lettres d’un clavier maison, 36 px de large et 60 px de haut au moins, sans trou entre deux touches |
| Bouton principal ; bouton du dé | 68 px de haut, 58 px sur un petit écran ; disque de 148 à 208 px, selon la place |
| Zone d’action | moitié basse ; rien d’indispensable à toucher dans le premier quart |
| Écrans à vérifier | 390 × 664, 375 × 547, 320 × 547 (ce que Safari laisse voir) |
| Tablette, dès 640 px de large | une colonne de 600 px au milieu (760 px pour un clavier ou des outils de dessin) ; les couleurs, la carte et la feuille à dessin vont d’un bord à l’autre. Mêmes tailles de texte : un pixel d’iPad est déjà plus grand que celui d’un téléphone |

## 5. Espaces, formes, tranches

- Espaces : 4, 8, 12, 16, 24, 32, 48, 64, 96 px (`--e-1` à `--e-9`). Entre deux groupes : 24 à 48 px à la télé, 12 à 24 au téléphone.
- Formes : la paupière (`--r-bouton`, `--r-touche`, `--r-carte`, `--r-panneau`, `--r-feuille`), la barre de score (`--r-course`), la pastille (`--r-pastille`), la petite pièce sans arc (`--r-champ`). Un rayon s’emploie seul, `border-radius: var(--r-carte)` : il est elliptique.
- Seule ombre : la tranche, le bas d’une touche vu de face (`--ombre-tranche…`), jamais floue. Pas de bordure autour d’une boîte : un espace ou un aplat sépare.
- Trait d’encre de 6 unités sur les pions et les cases (dans leur boîte de 120).

## 6. Pions

- Dix astres (section 2), `direction-artistique/assets/pion-*.svg`, couleur par `currentColor`. Couleur et astre sont uniques dans une partie : ce qui est pris dort et ne se choisit plus.
- Un pion se tient sur un sol, jamais enfermé dans un cadre ou un rond. Taille : `--pion`, posé sur un parent. Au téléphone, il a la couleur du fond et se lit par son trait : c’est voulu.
- À chaque écran, décider où il regarde et ce qu’il ressent (`PionJoueur`, prop `regard`).
- Pseudo de 12 caractères au plus. Sur le plateau, à l’encre (38 px) dans une pastille de sa couleur, au-dessus du pion quand personne ne joue.
- En 3D (`outils/blender/pions.py`), le visage regarde toujours la caméra et rien ne passe devant les yeux : blanc `--c-lampe` cerné de nuit, pupille nuit, un reflet.
- Plusieurs pions sur une case : à deux, côte à côte ; à trois et plus, celui qui joue devant, les autres en arc derrière, plus petits.
- Joueur déconnecté : sur les écrans du site, pion à 40 % d’opacité, yeux presque fermés ; sur le plateau, un téléphone barré à côté de son nom. Jamais retiré. S’il faut un mot, « en orbite ».

### Affichage pendant la partie (télé)

Une question du spectateur, une seule place. Le centre et la droite de l’écran restent au plateau.

| Question | Place | Contenu |
| --- | --- | --- |
| Où en est-on ? | en tête de la colonne | « Tour 3 sur 8 », 38 px ; « ×2 » dès le Crépuscule |
| Qui gagne ? | colonne de papier, à gauche | du premier au dernier, une ligne de 70 px (60 à partir de sept joueurs) : pion, Blinks, pièces (44 px). Celle du joueur actif prend sa couleur et avance |
| Qui est qui ? | la même colonne, dépliée | les noms, seulement quand personne ne joue |
| Combien coûte un Blink ? | pastille, sous la colonne | un œil, le prix, une pièce |
| À qui le tour ? | un œil, d’un bord à l’autre | « C’est à Léa », 2,2 s au premier tour, 1,3 s ensuite |
| Que se passe-t-il ? | carte vedette, en bas à gauche | à la couleur du joueur : pion, nom 66 px, une phrase de 46 px, sa cause 38 px |
| Événement qui arrête tout | titre de scène, en haut | titre 100 px, phrase 50 px ; la vedette s’efface pendant ce temps |

- Paris sur le dé : « +8 » ou « −14 » à côté de la ligne du joueur, avec « 3 d’affilée » quand la série paie. « Mise tout » se dit dans la vedette pendant que le dé roule. Le téléphone ne donne le résultat qu’après la télé.
- Pendant un tour, au-dessus des pions : le compteur de cases et les gains, rien d’autre. Un joueur touché pendant le tour d’un autre porte son nom.
- Le classement ne se réordonne qu’entre deux joueurs. Rien d’autre en permanence : le reste se dit dans la vedette.
- Le compte à rebours n’apparaît que dans les dix dernières secondes, en haut à droite. Exceptions : un jeu de vitesse (Blind test, Grand quiz) ; « Balade ministère », où les secondes restent affichées du début à la fin, à la télé et sur le téléphone ; et le « 3, 2, 1 » avant un mini-jeu, au milieu de son dessin, avec l’icône de l’écran à regarder ; le téléphone compte en même temps.

### Les lieux et les grands moments (télé)

| Moment | Ce que voit la table |
| --- | --- |
| Mini-jeu | son nom, sa règle et son dessin, l’équipe qui passe la tête en bas, « 3, 2, 1 », puis le jeu dans toute la zone sûre (1728 × 972 px). À la fin, les pions poussent les barres du classement, du dernier au premier |
| La boutique | un étal à part : les objets en vente et leur prix payé. L’ardoise les présente un à un, avec leur nom et leur effet, sans suivre l’acheteur : ce qu’il regarde reste sur son téléphone, et aucune voix ne le dit. Aucun compte à rebours. L’achat reste secret : un paquet fermé |
| Nouveauté | la caméra passe sur les cases concernées, elles se retournent et changent de visage ; un titre, une phrase, la voix. Sans voix enregistrée, la phrase reste 2 s et 0,35 s par mot, 7 s au plus |
| Case Chaos | pile ou face : l’image se fige, le ciel devient presque noir, la vignette est rouge à gauche et verte à droite, une médaille géante (crâne d’un côté, trèfle à quatre feuilles de l’autre) tourne avec la roulette des sorts, hésite sur la tranche et montre le camp tiré. Rien n’annonce un malheur avant le verdict. Mauvais : le crâne avale l’image, tout devient rouge. Bon : le trèfle vient en grand et s’épanouit, l’écran passe au vert et au chaud, sans rayons ni or. Chaque nom de sort porte le signe de son camp. 6,6 s, puis 5,1 s à partir de la troisième fois. Avec l’explosion de « Ça va sauter », la seule scène qui a le droit de secouer l’écran |
| Blink gagné, chipé | la scène s’assombrit autour du pion, l’œil vole jusqu’à lui et entre dedans. Rayons et étincelles dorés sont réservés au Blink |
| Crépuscule | une colline orange monte, l’équipe derrière : « Tout compte double », 6 s |
| Fin de partie | le podium en 3D : troisième, deuxième, puis le gagnant sous l’œil doré. Un nom n’apparaît qu’une fois son pion arrivé. Sans la 3D, le gagnant d’abord, puis les marches |

Dans un lieu à part, le reste de l’affichage s’efface ou reste entier, jamais à moitié. Les objets ont une seule image : le modèle de l’étal, rendu en 256 px pour les téléphones (`apps/web/public/objets/`).

- Ordre de passage : le bandeau montre la face du dé de chacun, jamais un chiffre entre parenthèses ; le rang (« 1. », « 2. ») précède le pseudo. Le téléphone montre la même face.
- Roue des mini-jeux, avant chaque Clin d’œil : une roue de fête foraine tombe au milieu du plateau, un quartier et un personnage en bois peint par jeu, un clou à chaque frontière. La Pie s’y perche et son bec claque sur les clous. En 6 s, chute comprise : élan à reculons, pleine vitesse, ralenti pendant que la caméra s’approche, puis la roue cale sur le quartier d’avant et bascule. Le personnage tiré quitte la roue, fait un tour sur lui-même et se pose au sol (l’herbe au Potager, les planches à Port-Brume), vu d’en bas, la roue en décor. Son nom s’écrit à gauche sur un panneau de sa couleur (132 px). Chaque jeu garde la même couleur partout où sa roue apparaît ; ni jaune ni violet. Un jeu sans dessin reçoit une boîte crème. Après un rechargement ou avec un seul jeu possible : le jeu tiré, sans rotation. Sans plateau 3D, la page dessine la même roue.

## 7. Cases

Trois indices par case : forme, couleur, symbole nuit au centre.

| Case | Forme | Couleur | Symbole |
| --- | --- | --- | --- |
| Petite (case pas encore ouverte) | disque plus petit | `--c-anneau-bleue` | « +2 », le gain exact |
| Bleue | disque | `--c-case-bleue` | « +4 », le gain exact |
| Rouge | disque | `--c-store` | « −2 », la perte exacte |
| Blink | grand disque à 8 rayons | `--c-blink` | le Blink |
| Boutique | carré arrondi | `--c-boutique` | devanture à auvent |
| Chaos | disque coupé de haut en bas : dents de scie à gauche, rond lisse à droite | `--c-chaos-fond` bordé `--c-chaos`, `--c-chaos-chance-fond` bordé `--c-chaos-chance` | moitié de tête de mort crème, trèfle à quatre feuilles |
| Cadeau | hexagone | `--c-brume` | paquet, ruban `--c-store` |
| Pie (`vol_blink`) | losange | violet `#9670FF` | masque de voleur, yeux crème |
| Serre | arche | `--c-serre` | pousse à deux feuilles |
| Lunette | octogone | `--c-lunette` | télescope sur pied |
| Cueillette | pomme | `--c-cueillette` | pomme et sa feuille verte |
| Citerne | goutte, plus grande que les autres | `--c-citerne` | pièce au-dessus des vagues |
| Générique (futures cases) | hexagone | `--c-brume` par défaut | icône libre, trait nuit |

- Le chiffre gravé vient de `reglages.json` : après un changement, `outils/blender/modeler.sh case_bleue case_rouge case_bleue_soir case_rouge_soir` (un test le rappelle).
- Au Crépuscule, les cases bleues et rouges se retournent et montrent le montant doublé (« +8 », « −4 »), du centre vers le bord du plateau. La petite case ne double pas.
- Une case se tourne vers la caméra : son symbole se lit toujours à l’endroit.
- Choix de route : une flèche en volume par route, à la couleur du joueur, avec le nom de la route écrit contre elle. Elles s’effacent dès que le pion part.
- Une nouvelle case : une forme encore libre, une couleur hors jaune, un symbole lisible à 40 px.

## 8. Mouvement

Trois gestes. **Ouvrir** : un ressort (`bp-ouvre`, `bp-saute` pour un pion ou un chiffre, `bp-monte` pour un texte). **Fermer** : 220 à 260 ms, sans rebond (`bp-ferme`, dans `Presence`). **Cligner** : ce qui vient de changer (`bp-chiffre` avec `key={valeur}`). Un refus secoue la chose, jamais l’écran (`bp-refus`). Plus c’est grand, moins ça rebondit.

- On n’anime que `transform`, `translate`, `scale`, `rotate` et `opacity`. Pas de filtre, de flou ni de mode de fusion. Délais irréguliers. Sous `prefers-reduced-motion`, tout s’arrête sur l’état final.
- Télé : le titre à 240 ms, la phrase à 380, l’équipe de 180 à 540, une liste en 600 au plus. Aucun écran immobile plus de 3 s, mais rien ne bouge derrière un texte lu contre la montre.
- Réponse révélée : 400 ms de silence, elle s’ouvre en 380, les pions réagissent, les points arrivent à 600.
- Téléphone : appui 60 ms, relâche 360. Aucune animation ne retarde une réponse ni ne bouge une cible.
- Une annonce à la fois, 900 ms au moins. Trois éclairs par seconde et 40 animations à la fois au plus.
- Navigateurs visés : Chromium 108 à la télé (ni `@starting-style`, ni `color-mix`), iOS 17.5 et Chrome 117 au téléphone.

À l’alerte de « Ça va sauter », la bombe se change en ogive sous les yeux de tous, en 1,9 s : elle avale sa mèche, sa coque s’ouvre le long d’une couture visible dès l’inquiétude, l’ogive pousse dedans, les deux moitiés rouges deviennent ses ailerons, le trèfle se plaque. Son visage et sa pancarte ne quittent jamais l’écran, et les lettres ne bougent pas. Le décor et la sirène attendent la fin.

Une exception, voulue par Rocma le 28/12/2026 : la panique de « Ça va sauter » a le droit d’abîmer l’image. L’écran perd le signal par à-coups de 0,1 à 0,3 s (bandes décalées, rouge séparé, neige), la caméra tangue et se resserre, la vitre se fend et garde ses impacts d’une bombe à l’autre, l’image se fige en noir et blanc 0,4 s avant l’explosion. L’explosion s’ouvre sur quatre images d’impact, comme dans l’animation japonaise (Rocma, 29/12/2026) : des dessins à l’encre, 84 ms chacun, blanc, noir, noir, blanc, seul endroit du jeu où le noir et le blanc sont purs (`--impact-noir`, `--impact-blanc`). La boule de feu naît derrière la dernière et la lumière ne fait plus que descendre : deux éclairs en tout. Puis un séisme de toute l’image ; elle grandit à chaque bombe. Le son est au maximum et sature exprès : quatre départs à 10 ms d’écart, puis trois ou quatre salves, une seule à l’essai. Une bête se lève derrière la colline ; une fois par bombe au plus, les paupières de l’image se ferment 0,7 s, puis ses mâchoires claquent sur l’écran : une fausse fin. Quatre limites :

- les lettres à placer, le mot tapé et le bandeau se lisent toujours, sauf dans l’image figée ; le mot et le bandeau restent hors de la caméra ;
- pas plus de trois éclairs par seconde, même dans les dernières secondes, sauf sur de petites zones (2 % de l’écran au plus) ;
- rien de tout ça sous `prefers-reduced-motion` ;
- sur le téléphone, le clavier ne bouge jamais.

| Moment | Durée |
| --- | --- |
| Clin d’œil du Blink | 470 ms (fermeture 90, tenue 120, ouverture 260) |
| Transition « paupières » | 600 ms (220, 100, 280), à la couleur de l’écran qui vient |
| Pion au repos | un souffle de 2,7 s, de 1,6 %, chacun à son rythme ; 3,4 % et un balancement pour celui qui joue |
| Regard des pions | tous suivent des yeux celui qui joue ; lui, son dé, puis la case où il saute |
| Dés lancés ensemble | dans l’ordre de la phrase (« fait 2, 6 et 4 »), 200 px d’écart |
| Pas d’un pion ; gain ou perte ; achat d’un Blink | 0,7 s ; 900 ms ; 5,2 s |
| Blinks filants, par catégorie | 15 s (introduction de 4 s) |
| Scène spéciale ; tout gros événement | 8 s ; 15 s au plus (PRD) |

## 9. Interdit

- Une étoile à cinq branches, surtout avec un visage (trop proche de l’étoile de Mario Party ; Mira est un disque à huit rais), une étincelle à quatre branches (signe des fonctions d’IA).
- Inter, Geist, Space Grotesk ; un dégradé ; du verre dépoli ; des ombres floues ; un flou animé.
- Des émojis en guise d’icônes ; un composant shadcn/ui laissé par défaut.
- Toute reprise de personnage, logo, nom ou style reconnaissable d’un autre jeu (Mario, Snipperclips, Jackbox, Fall Guys, Among Us…).
- Du sang, des armes, des mots violents : on « chipe » des pièces, on ne les vole pas à l’écran.

### Ce qu’on ne fait plus

- Un fond nuit et du texte crème, un liseré autour d’un panneau, un relief nuit sous un bouton, un pion dans une vignette.
- Unbounded et Atkinson Hyperlegible. Le logo et les chiffres gravés en 3D s’en servent encore.
- Une barre commune en haut des mini-jeux, « 3 sur 5 ont répondu » : sur la `Colline`, chaque pion saute et prend une coche.
- Une fenêtre ou un message qui apparaît d’un coup : `Feuille`, `Annonce` ou, au téléphone, la paupière de l’en-tête, dans `Presence`.
- Un surtitre ou un badge décoratif. Un texte utile aux seuls lecteurs d’écran passe en `sr-only`.

## 10. Vitrine (`/dev/vitrine`)

Tout ce que voient et entendent les joueurs, chaque élément avec sa fiche (nom, rôle, où le joueur le voit, fichier). Quatre onglets, `/dev` ouvre le premier : **Vitrine** (jetons, icônes, objets, modèles 3D, images, sons), **Écrans** (`/dev/ecrans` : chaque scénario `/apercu` en vignette), **Composants** (`/dev/composants`), **Mini-jeux** (`/dev/mini-jeu` : jouer un mini-jeu seul).

Règle : tout nouvel asset ou élément d’interface visible par les joueurs (modèle 3D, icône, image, son, jeton, composant, état d’écran, modale, alerte) apparaît dans la vitrine avec sa fiche.

- Fichier ou jeton : sa fiche dans `apps/web/src/dev/vitrine/fiches.ts` ; un son, son entrée `usage` dans `apps/web/public/son/manifeste.json`. Un nouveau dossier d’assets s’ajoute aux `SOURCES` de `apps/web/src/dev/vitrine/inventaire.ts`.
- Écran, modale, alerte : un scénario `/apercu` (`apps/web/src/apercu/scenarios.ts`) ; la vitrine le montre seule. Une page d’aperçu à part s’ajoute à `HORS_SCENARIOS` dans `apps/web/src/dev/vitrine/Vitrine.tsx`.
- Composant : la procédure de `apps/web/src/composants/CLAUDE.md` (sa `fiche.ts` suffit).
- `apps/web/src/dev/vitrine/vitrine.test.ts` échoue pour un fichier, un jeton ou une icône sans fiche, et pour une fiche dont l’élément a disparu.
