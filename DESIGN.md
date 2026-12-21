# DESIGN.md — Blink Party

Référence courte pour toute l’interface (télé et téléphones). Elle fait foi. Le détail et les justifications sont dans `direction-artistique/` (piste « Ciel de poche »). Les valeurs existent aussi en variables CSS (`direction-artistique/system/tokens.css`) et en JSON (`system/tokens.json`) : importer ces fichiers plutôt que recopier les codes.

## 1. Idée en une phrase

Un petit ciel où les étoiles font la fête et se reconnaissent à un clin d’œil. Fond bleu nuit uni, couleurs de fête franches, un seul jaune : celui du Blink.

## 2. Couleurs

Fond et texte repris d’Aperçu (même client), le reste est propre à Blink Party. Contrastes WCAG 2.x mesurés par `direction-artistique/outils/couleurs.py`.

| Variable | Valeur | Usage | Contraste |
| --- | --- | --- | --- |
| `--c-outremer` | `#14206E` | fond du plateau télé | — |
| `--c-nuit` | `#0E1652` | fond des téléphones, contours des pions et des cases, texte sur couleur | — |
| `--c-rue` | `#080D3A` | paupières des transitions, relief des boutons | — |
| `--c-releve` | `#1C2A86` | panneaux et cartes posés sur le fond | — |
| `--c-trait` | `#6D78C8` | bordures, jamais du texte | 3,54:1 sur outremer |
| `--c-lampe` | `#FFF3D6` | texte principal | 13,03:1 sur outremer, 15,17:1 sur nuit |
| `--c-brume` | `#B9C2F0` | texte secondaire, case générique | 8,24:1 sur outremer |
| `--c-blink` | `#FFD23F` | **le Blink et lui seul** | 9,95:1 sur outremer |
| `--c-argent` | `#DCE3FF` | pièces | 11,27:1 |
| `--c-case-bleue` | `#3F86FF` | case bleue | 4,15:1 |
| `--c-store` | `#FF6B4A` | case rouge, perte, erreur | 5,10:1 |
| `--c-boutique` | `#33D69F` | la Station (boutique) | 7,70:1 |
| `--c-chaos` | `#FF6FD8` | case Chaos | 5,83:1 |

Joueurs (ordre d’attribution par défaut). Chaque couleur va avec une forme d’astre. Texte `--c-nuit` posé dessus : 4,75:1 au moins pour les huit.

| Variable | Valeur | Astre par défaut |
| --- | --- | --- |
| `--j-tomate` | `#FF3D2E` | Anneau |
| `--j-ciel` | `#7AB4FF` | Croissant |
| `--j-pomme` | `#C8F290` | Comète |
| `--j-lilas` | `#9670FF` | Caillou |
| `--j-mandarine` | `#FFA114` | Soleil |
| `--j-lagon` | `#3FE6E6` | Nuage |
| `--j-rose` | `#F7699F` | Satellite |
| `--j-lune` | `#F4F1E4` | Fusée |

Règles :
- Le jaune `#FFD23F` ne sert qu’au Blink (icône, case Blink, bouton « Acheter un Blink »). Les pièces sont argentées.
- La couleur ne porte jamais seule une information : toujours une forme, un signe (+, −) ou un mot avec elle.
- Texte sur une couleur de joueur ou de case : `--c-nuit`, jamais blanc.
- Aucun dégradé décoratif, aucun néon, aucun violet en fond.
- Décor des plateaux : `--d-ambre`, `--d-terre`, `--d-braise`, `--d-allee` (jamais pour du texte ni de l’interface).

## 3. Typographies (SIL Open Font License 1.1)

| Rôle | Famille | Graisses | Variable |
| --- | --- | --- | --- |
| Titres, chiffres, logo | Unbounded | 600, 700, 800 | `--police-titre` |
| Texte, pseudos, consignes | Atkinson Hyperlegible Next | 400, 700 | `--police-texte` |
| Code de partie | Atkinson Hyperlegible Mono | 700 | `--police-code` |

- En jeu : fichiers locaux `direction-artistique/system/polices.css` + `system/fonts/` (pas d’appel réseau pendant la soirée).
- En maquette : `https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible+Mono:wght@700&family=Atkinson+Hyperlegible+Next:ital,wght@0,400;0,700;1,400&family=Unbounded:wght@600;700;800&display=swap`
- Chiffres : `font-variant-numeric: tabular-nums` (les scores ne dansent pas).
- Titres : interligne 1,08, approche −0,02 em, `text-wrap: balance`. Texte : interligne 1,5.
- Espace insécable `U+00A0` avant « : ; ! ? » (les polices n’ont pas l’espace fine `U+202F`). Moins typographique `−` (`U+2212`) pour les pertes.
- Code de partie : 4 caractères tirés de `ACDEFGHJKMNPQRTUVWXY34679` (ni O/0, I/1/L, S/5, B/8, Z/2).

## 4. Tailles minimales

Télé : canevas 1920 × 1080, télé de 55″ vue à 3 m. Pour une télé de moins de 50″ ou plus loin que 3,5 m, passer `--tv-echelle` à 1.25.

| Élément télé | Taille |
| --- | --- |
| Tout texte, sans exception | 36 px (`--tv-min`) |
| Consignes, récap | 44 px |
| Chiffres mis en avant (récap, résultats, fin) | 56 px, Unbounded 800 |
| Chiffres du classement permanent | 40 px, Unbounded 800 |
| Titres | 80 px ; nom du mini-jeu ou gagnant 136 px |
| Code de partie | 150 px, Mono 700 |
| QR code | 420 px de côté au moins, noir sur blanc, marge blanche de 4 modules |
| Zone sûre | 96 px à gauche et à droite, 54 px en haut et en bas |

| Élément téléphone | Taille |
| --- | --- |
| Texte courant | 17 px (15 px au plus petit) |
| Cible tactile | 48 × 48 px au moins, 8 px entre deux cibles |
| Bouton principal | 64 px de haut |
| Bouton du dé | disque de 200 px |
| Zone d’action | moitié basse de l’écran ; rien d’utile dans le premier quart |

## 5. Espaces, rayons, ombres

- Espaces : 4, 8, 12, 16, 24, 32, 48, 64, 96 px (`--e-1` à `--e-9`). Resserrer ce qui va ensemble, espacer les groupes.
- Rayons : champ 8, bouton 16, carte 22, panneau 32, pastille 999 px.
- Ombres : aucune ombre floue. Relief plein `0 6px 0 var(--c-rue)` sur les boutons ; pressé : `translateY(4px)` et `0 2px 0`.
- Contours : 6 unités nuit sur les pions et les cases (dans leur boîte de 120), bordure de panneau 3 px `--c-trait`.

## 6. Pions

- Huit astres : Anneau, Croissant, Comète, Caillou, Soleil, Nuage, Satellite, Fusée (`direction-artistique/assets/pion-*.svg`, couleur par `currentColor`).
- Couleur et astre sont uniques dans une partie : ce qui est pris est grisé dans le profil.
- 88 px sur le plateau. Pseudo dans une pastille de sa couleur, texte nuit 36 px, au-dessus du pion ; 12 caractères au plus.
- Plusieurs pions sur une case : 2 ou 3 en rosace avec chacun son pseudo (étiquettes décalées en hauteur) ; 4 à 8 en rosace à 70 % (62 px) et une liste de pseudos sur panneau nuit à côté de la case.
- Joueur déconnecté : pion à 40 % d’opacité, mention « en orbite », jamais retiré du plateau.

## 7. Cases

Trois indices par case : forme, couleur, symbole nuit au centre. 96 px de diamètre, case Blink 128 px.

| Case | Forme | Couleur | Symbole |
| --- | --- | --- | --- |
| Bleue | disque | `--c-case-bleue` | + |
| Rouge | disque | `--c-store` | − |
| Blink | grand disque à 8 rayons | `--c-blink` | le Blink |
| La Station (boutique) | carré arrondi | `--c-boutique` | devanture à auvent |
| Chaos | disque festonné | `--c-chaos` | spirale |
| Générique (futures cases) | hexagone | `--c-brume` par défaut | icône libre, trait nuit |

Une nouvelle case reprend le gabarit générique : une forme encore libre (losange, goutte, étoile à huit rais d’Aperçu), une couleur hors jaune, un symbole lisible à 40 px.

## 8. Mouvement

On n’anime que `transform` et `opacity` (et `scale`, `alpha`, `position` côté PixiJS). Pas de filtre, de flou ni de mode de fusion. Délais irréguliers. Tout s’arrête sous `prefers-reduced-motion` : l’état final s’affiche.

| Moment | Durée |
| --- | --- |
| Clin d’œil du Blink | 470 ms (fermeture 90, tenue 120, ouverture 260) |
| Transition « paupières » | 600 ms (220 fermeture, 100 noir, 280 ouverture) |
| Pas d’un pion d’une case à la suivante | 180 ms |
| Gain ou perte de pièces | 900 ms |
| Achat d’un Blink | 2,4 s |
| Vol de pièces (scène) | 12 s au plus |
| Bonus de fin (Blinks filants), par catégorie | 15 s (introduction de 4 s) |
| Tout gros événement | 15 s au plus (PRD) |

Courbes : sortie `cubic-bezier(0.22, 1, 0.36, 1)`, paupière `cubic-bezier(0.65, 0, 0.35, 1)`, rebond `cubic-bezier(0.34, 1.56, 0.64, 1)`. Au plus 40 étoiles qui scintillent à l’écran.

## 9. Interdit

- Le jaune ailleurs que sur le Blink ; des pièces jaunes.
- Une étoile à cinq branches, une étoile avec un visage (trop proche de l’étoile de Mario Party), une étincelle à quatre branches (signe des fonctions d’IA).
- Une information portée par la seule couleur.
- Du texte télé sous 36 px, du texte blanc sur une couleur de joueur.
- Inter, Geist, Space Grotesk ; un dégradé violet ou bleu ; du glassmorphisme ; des ombres floues ; un flou animé.
- Des émojis en guise d’icônes ; un composant shadcn/ui laissé par défaut.
- Toute reprise de personnage, logo, nom ou style reconnaissable d’un autre jeu (Mario, Jackbox, Fall Guys, Among Us…).
- Du sang, des armes, des mots violents : on « chipe » des pièces, on ne les vole pas à l’écran.
