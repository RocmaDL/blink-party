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
| `--c-boutique` | `#33D69F` | la boutique | 7,70:1 |
| `--c-chaos` | `#FF2E3E` | bord de la case Chaos | 3,91:1 |
| `--c-chaos-fond` | `#1A0509` | cœur de la case Chaos, sous la tête de mort crème | décor |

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
- Le jaune `#FFD23F` ne sert qu’au Blink (icône, case Blink, bouton « Acheter un Blink », et, sur la carte du téléphone, le chemin qui y mène). Les pièces sont argentées.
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
| Tout texte, sauf le téléphone incrusté (voir ci-dessous) | 36 px (`--tv-min`) |
| Consignes, récap | 44 px |
| Chiffres mis en avant (récap, résultats, fin) | 56 px, Unbounded 800 |
| Chiffres du classement permanent | 40 px, Unbounded 800 |
| Titres | 80 px ; nom du mini-jeu ou gagnant 136 px |
| Code de partie | 150 px, Mono 700 |
| QR code | 420 px de côté au moins, noir sur blanc, marge blanche de 4 modules |
| Zone sûre | 96 px à gauche et à droite, 54 px en haut et en bas |

Le téléphone incrusté en bas à droite de la télé (touche T) est la seule exception : ses textes sont sous 36 px parce que c’est le reflet du téléphone du joueur actif, qui a les mêmes informations en main ; les spectateurs n’en ont pas besoin pour suivre.

| Élément téléphone | Taille |
| --- | --- |
| Texte courant | 17 px (16 px au plus petit) |
| Cible tactile | 48 × 48 px au moins, 8 px entre deux cibles. Seule exception : les lettres d’un clavier maison, 36 px de large et 60 px de haut au moins, sans trou entre deux touches |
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
- 88 px sur le plateau. Pseudo dans une pastille de sa couleur, texte nuit 36 px, au-dessus du pion quand personne ne joue ; 12 caractères au plus.
- En 3D, un astre en volume sur un socle de pièce de jeu (`outils/blender/pions.py`). Le visage regarde toujours la caméra et rien ne passe devant les yeux : blanc `--c-lampe` cerné de nuit, pupille nuit, un reflet.
- Plusieurs pions sur une case : 2 ou 3 en rosace, 4 à 8 en rosace à 70 % (62 px). Pas de liste de noms à côté : la colonne des scores la remplace.
- Joueur déconnecté : pion à 40 % d’opacité, mention « en orbite », jamais retiré du plateau.

### Affichage pendant la partie (télé)

Une question du spectateur, une seule place. Le centre et la droite de l’écran restent au plateau.

| Question | Place | Contenu |
| --- | --- | --- |
| Où en est-on ? | en haut à gauche, pastille nuit | « Tour 5 sur 8 », Unbounded 600, 36 px |
| Qui gagne ? | colonne à gauche, sous le tour | une ligne nuit de 70 px par joueur : astre, Blinks, pièces (40 px). Du premier au dernier. La ligne du joueur actif prend sa couleur |
| Qui est qui ? | la même colonne, dépliée | les noms, seulement quand personne ne joue |
| Que se passe-t-il ? | carte vedette, en bas à gauche | astre sur sa couleur, nom 52 px, cause 36 px, une phrase de 44 px, deux lignes au plus |
| Événement qui arrête tout | titre de scène, en haut | la vedette s’efface pendant ce temps |

- Paris sur le dé : gains et pertes dans une pastille à côté de la ligne du joueur, « +8 » ou « −14 », avec « 3 d’affilée » quand la série paie. « Mise tout » se dit dans la carte vedette pendant que le dé roule. Le téléphone ne donne le résultat qu’après la télé.
- Pendant un tour, au-dessus des pions : le compteur de cases et les gains, rien d’autre. Un joueur touché pendant le tour d’un autre porte son nom.
- Le classement ne se réordonne qu’entre deux joueurs.
- Aucune autre information permanente : ce qui manque se dit dans la vedette.
- Le compte à rebours n’apparaît que dans les dix dernières secondes, en haut à droite. Seule exception : le « 3, 2, 1 » avant un mini-jeu, en bas à gauche, à la suite de la phrase qui dit quel écran regarder (`--tv-affiche`) ; le téléphone compte en même temps.

### Les lieux et les grands moments (télé)

| Moment | Ce que voit la table |
| --- | --- |
| La boutique | un étal à part, derrière un volet turquoise : les objets en vente et leur prix payé. Celui que l’acheteur regarde sur son téléphone passe au premier plan, avec son nom et son effet. Aucun compte à rebours. L’achat reste secret : un paquet fermé |
| Nouveauté | la caméra passe sur les cases concernées, elles se retournent et changent de visage ; un titre, une phrase, la voix |
| Case Chaos | l’image se fige, la scène rougit et tremble, le crâne tourne les sorts, puis le verdict plein cadre, mauvais ou bon. 6,6 s, puis 5,1 s à partir de la troisième fois. Avec l’explosion de « Ça va sauter », la seule scène qui a le droit de secouer l’écran |
| Blink gagné | la scène s’assombrit autour du pion : il paie, l’œil vole jusqu’à lui, se montre dans ses rayons, entre dans le pion. Rayons dorés et étincelles dorées sont réservés au Blink |
| Blink chipé | même projecteur, sur la victime puis sur celui qui chipe |
| Fin de partie | le podium en 3D : troisième, deuxième, lumière sur la marche vide, puis le gagnant sous l’œil doré. Un nom n’apparaît qu’une fois son pion arrivé |

- Un lieu à part a sa caméra et ses textes ; le reste de l’affichage s’efface ou reste entier, jamais à moitié.
- Les objets ont une seule image : le modèle de l’étal, rendu en 256 px pour les téléphones (`apps/web/public/objets/`).

## 7. Cases

Trois indices par case : forme, couleur, symbole nuit au centre. 96 px de diamètre, case Blink 128 px.

| Case | Forme | Couleur | Symbole |
| --- | --- | --- | --- |
| Petite (case pas encore ouverte) | disque plus petit | `--c-anneau-bleue` | « +2 », le gain exact |
| Bleue | disque | `--c-case-bleue` | « +4 », le gain exact |
| Rouge | disque | `--c-store` | « −2 », la perte exacte |
| Blink | grand disque à 8 rayons | `--c-blink` | le Blink |
| Boutique | carré arrondi | `--c-boutique` | devanture à auvent |
| Chaos | disque à dents de scie | `--c-chaos-fond`, bord `--c-chaos` | tête de mort crème |
| Cadeau | hexagone | `--c-brume` | paquet, ruban `--c-store` |
| Pie (`vol_blink`) | losange | violet `#9670FF` | masque de voleur, yeux crème |
| Serre | arche | `--c-serre` | pousse à deux feuilles |
| Lunette | octogone | `--c-lunette` | télescope sur pied |
| Cueillette | pomme | `--c-cueillette` | pomme et sa feuille verte |
| Citerne | goutte, plus grande que les cases ordinaires | `--c-citerne` | pièce au-dessus des vagues |
| Générique (futures cases) | hexagone | `--c-brume` par défaut | icône libre, trait nuit |

- Le chiffre gravé vient de `reglages.json` : après un changement, `outils/blender/modeler.sh case_bleue case_rouge` (un test le rappelle).
- Une case se tourne vers la caméra : son symbole se lit toujours à l’endroit.
- Choix de route : une flèche en volume par route, à la couleur du joueur, avec le nom de la route écrit contre elle. Elles s’effacent dès que le pion part.

Une nouvelle case reprend le gabarit générique : une forme encore libre (l’étoile à huit rais d’Aperçu, par exemple), une couleur hors jaune, un symbole lisible à 40 px.

## 8. Mouvement

On n’anime que `transform` et `opacity` (et `scale`, `alpha`, `position` côté PixiJS). Pas de filtre, de flou ni de mode de fusion. Délais irréguliers. Tout s’arrête sous `prefers-reduced-motion` : l’état final s’affiche.

Une exception, voulue par Rocma le 28/12/2026 : la panique de « Ça va sauter » a le droit d’abîmer l’image. L’écran perd le signal par à-coups de 0,1 à 0,3 s (bandes décalées, rouge séparé, neige), la caméra tangue et se resserre, la vitre se fend et garde ses impacts d’une bombe à l’autre, l’image se fige en négatif 0,4 s avant l’explosion. L’explosion elle-même est un seul éclair, qui va du blanc au noir, puis un séisme de toute l’image ; elle grandit à chaque bombe. Une bête approche derrière la colline ; une fois par bombe au plus, tout s’éteint 0,7 s, puis ses mâchoires claquent sur l’écran : une fausse fin. Quatre limites :

- les lettres à placer, le mot tapé et le bandeau se lisent toujours, sauf dans l’image figée ; le mot et le bandeau restent hors de la caméra ;
- pas plus de trois éclairs par seconde, même dans les dernières secondes, sauf sur de petites zones (2 % de l’écran au plus) ;
- rien de tout ça sous `prefers-reduced-motion` ;
- sur le téléphone, le clavier ne bouge jamais.

| Moment | Durée |
| --- | --- |
| Clin d’œil du Blink | 470 ms (fermeture 90, tenue 120, ouverture 260) |
| Transition « paupières » | 600 ms (220 fermeture, 100 noir, 280 ouverture) |
| Pion au repos | un souffle de 2,7 s, de 1,6 % à peine, chacun à son rythme ; 3,4 % et un léger balancement pour celui qui joue |
| Regard des pions | tous suivent des yeux celui qui joue ; lui regarde son dé, puis la case où il saute |
| Dés lancés ensemble | alignés dans l’ordre de la phrase (« fait 2, 6 et 4 »), 200 px d’écart, chacun roule à sa façon |
| Pas d’un pion d’une case à la suivante | 0,7 s |
| Gain ou perte de pièces | 900 ms |
| Achat d’un Blink | 5,2 s |
| Vol de pièces (scène) | 12 s au plus |
| Bonus de fin (Blinks filants), par catégorie | 15 s (introduction de 4 s) |
| Tout gros événement | 15 s au plus (PRD) |

Courbes : sortie `cubic-bezier(0.22, 1, 0.36, 1)`, paupière `cubic-bezier(0.65, 0, 0.35, 1)`, rebond `cubic-bezier(0.34, 1.56, 0.64, 1)`. Au plus 40 étoiles qui scintillent à l’écran.

## 9. Interdit

- Le jaune ailleurs que sur le Blink ; des pièces jaunes.
- Une étoile à cinq branches, une étoile avec un visage (trop proche de l’étoile de Mario Party), une étincelle à quatre branches (signe des fonctions d’IA).
- Une information portée par la seule couleur.
- Du texte télé sous 36 px (hors téléphone incrusté, section 4), du texte blanc sur une couleur de joueur.
- Inter, Geist, Space Grotesk ; un dégradé violet ou bleu ; du glassmorphisme ; des ombres floues ; un flou animé.
- Des émojis en guise d’icônes ; un composant shadcn/ui laissé par défaut.
- Toute reprise de personnage, logo, nom ou style reconnaissable d’un autre jeu (Mario, Jackbox, Fall Guys, Among Us…).
- Du sang, des armes, des mots violents : on « chipe » des pièces, on ne les vole pas à l’écran.

## 10. Vitrine (`/dev/vitrine`)

La base visuelle du jeu : tout ce que voient et entendent les joueurs, sur une page de développement, chaque élément avec sa fiche (nom, rôle, où le joueur le voit, fichier). Couleurs et autres jetons, icônes, objets, modèles 3D (qu’on fait tourner), composants, écrans, modales et alertes, images des mini-jeux, sons.

Les pages de développement partagent une barre d’onglets (`/dev` ouvre la première) : **Vitrine** (`/dev/vitrine` : jetons, icônes, objets, modèles 3D, images, sons), **Écrans** (`/dev/ecrans` : chaque scénario `/apercu` en vignette, plus les pages d’aperçu à part), **Composants** (`/dev/composants`) et **Mini-jeux** (`/dev/mini-jeu` : jouer un mini-jeu seul). Une nouvelle page d’aperçu hors `scenarios.ts` s’ajoute à `HORS_SCENARIOS` dans `apps/web/src/dev/vitrine/Vitrine.tsx`.

Règle : tout nouvel asset ou élément d’interface visible par les joueurs (modèle 3D, icône, image, son, jeton, composant, état d’écran, modale, alerte) apparaît dans la vitrine avec sa fiche.

- Fichier ou jeton : sa fiche dans `apps/web/src/dev/vitrine/fiches.ts` ; un son, son entrée `usage` dans `apps/web/public/son/manifeste.json`. Un nouveau dossier d’assets s’ajoute aux `SOURCES` de `apps/web/src/dev/vitrine/inventaire.ts`.
- Écran, modale, alerte : un scénario `/apercu` (`apps/web/src/apercu/scenarios.ts`) ; la vitrine le montre seule.
- Composant : la procédure de `apps/web/src/composants/CLAUDE.md` (sa `fiche.ts` suffit).
- `apps/web/src/dev/vitrine/vitrine.test.ts` échoue pour un fichier, un jeton ou une icône sans fiche, et pour une fiche dont l’élément a disparu.
