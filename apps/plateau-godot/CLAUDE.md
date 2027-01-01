# Plateau Blink Party (Godot 4.8)

Projet Godot du plateau tour par tour, exporté en web (sans threads, rendu Compatibility) et
affiché dans une iframe de la page télé Next. Spec : `docs/superpowers/specs/2026-12-18-refonte-plateau-godot-design.md`.
Recherche : `docs/recherche-claude-godot.md`. Style : `DESIGN.md` à la racine fait foi.

## Règles GDScript (Godot 4, pas 3)
- Typer partout (`var x: int`, `Array[Node3D]`, retours de fonction). Un fichier = une responsabilité.
- Interdit : `yield` (→ `await`), `export var` / `onready var` (→ `@export` / `@onready`), `setget`,
  nœud `Tween` (→ `create_tween()`), `connect("signal", obj, "methode")` par chaîne (→ `signal.connect(callable)`).
- Pont web : une fonction passée à `JavaScriptBridge.create_callback` prend **un seul paramètre `Array`**,
  et le callback est **gardé dans une variable membre** ; tout accès au pont passe par `OS.has_feature("web")`.
- Un `PackedStringArray` obtenu par `as` est une copie : réaffecter après modification.
- Ne pas éditer les `uid://` à la main ; ne pas committer `.godot/`.

## Rendu
- Compatibility (WebGL 2) : pas d’effet plein écran basé sur les normales ou la profondeur, pas de glow ni de
  brouillard volumétrique. Ombrage toon = `shaders/toon.gdshader` (`light()`), contour = coque inversée
  `shaders/contour.gdshader` avec normales lissées dans `CUSTOM0` (`OutilsMesh`).
- Qualité d’image : autoload `Qualite` (`scripts/outils/qualite.gd`), trois niveaux, voir « Qualité d’image et budget ».
- Les modèles Kenney (CC0, `assets/tiers/kenney/`) stockent leurs couleurs en sRGB dans un champ linéaire :
  `OutilsMesh.habiller` corrige avec `srgb_to_linear()`.

## Vérifier (obligatoire après chaque modification visible)
1. Logique : `godot --headless --audio-driver Dummy --path apps/plateau-godot -s addons/gut/gut_cmdln.gd -gdir=res://tests -gexit`
   (`--headless` convient aux tests, jamais aux captures : rendu factice).
2. Visuel : `bash apps/plateau-godot/outils/capturer.sh res://scenes/plateau/Plateau.tscn /tmp/x.png 4`
   (xvfb, 1920 × 1080 depuis la caméra du jeu) puis **regarder l’image**. Séries : `--serie <base> t1,t2` ;
   vidéo : `--video <sortie.avi> <secondes>`. Arguments de scène via `ARGS_SCENE` :
   `--vue=ensemble`, `--cible=P5`, `--mesure` (diamètre des cases en px), `--fixe`, `--sans-demo`, `--pont`, `--niveau=basse`,
   `--demo-lobby` (six joueurs qui arrivent, partent, puis passage au plateau), `--demo-lobby-10` (lobby à dix joueurs) et
   `--chrono` (durée de chaque étape de la construction du plateau et tranche la plus longue, sur la sortie standard).
3. Export web : `npm run plateau:exporter` (écrit `apps/web/public/plateau/`, ignoré par git).
4. Critères : case ≥ 120 px de diamètre en vue de suivi, une seule chose en mouvement, pion actif lisible,
   textes ≥ 36 px, aucun élément de Nintendo.

## Structure
`scripts/plateau` (données, case, décor) · `scripts/pion` · `scripts/de` · `scripts/camera` ·
`scripts/interface` (couleurs, paupières et gestes de toute la 2D : `charte.gd` ; le pion qui cligne et regarde : `pion_vivant.gd` ; l’œil de début de tour : `annonce_tour.gd` ; les phrases de `Recit` que l’écran n’écrit pas : `tri_recit.gd`) ·
`scripts/lobby` (lobby : `quai.gd` pour les joueurs, `decor_quai.gd` pour le lieu, `noms_quai.gd`, `places_quai.gd`) · `scripts/maquette` (assemblage, démo, mode piloté) · `scripts/pont` (autoload `Pont`) · `scripts/rythme.gd`
(durées de `packages/shared/src/rythme.json`, copiées dans `donnees/` par l’export) · `tests/` (GUT).

## Trois plateaux, un thème chacun
Conception : `docs/superpowers/specs/2026-12-29-deux-plateaux-design.md`. Au lobby : `potager`, `port-brume` et le plus grand,
`potager-saturne` (« Grand Saturne », 78 cases).
- Les règles d’un plateau sont dans `donnees/<id>.json` : mécaniques, paliers, angles, événements. Demander `DonneesPlateau.a_mecanique` ou
  `a_evenement`, jamais l’identifiant du plateau. Ces fichiers sont écrits par `game-design/simulation/tracer_plateaux.py`, pas à la main.
- L’habit est un thème : `ThemePlateau.pour(id)` (`scripts/plateau/themes/`) donne quartiers, terrain, lointain, ciel et vue d’ensemble.
- `Plateau` construit celui de `--plateau=<id>`, sinon le Potager. `changer_plateau(id)` le remplace quand l’état en nomme un autre.
- Potager : `QuartierJardin` (Semailles, Pommeraie, Cœur) sur `TerrainPotager`. Un lit de terre par case plantable ; ni citrouille ni navet en
  décor, on les prendrait pour une Pousse mûre. Il a **deux Serres** : prendre `attraction_du_joueur("serre", joueur)`, jamais
  `ancre_attraction("serre")` seule. La citrouille géante y a sa place à part (`MarquesEvenement.PIED_CITROUILLE`).
- Port-Brume : `QuartierQuai` (Grue, Lanternes, Caisses, Jetée) sur `TerrainPort`, pontons déduits de la carte, mer de nuages dans
  `LointainPort`. Un objet qui gêne n’est pas posé et rejoint `refuses`, que les essais veulent vide. Les passerelles de ses navettes
  partagent une seule matière (`QuartierGrue`) : une par planche en ajouterait 64, sur 125 permises.
- Aucun texte ne nomme une mécanique absente du plateau joué : `tests/test_demo_honnete.gd`, et côté serveur `deux-plateaux.test.ts`.

## Grand Saturne : carte, Clairière et attractions
Le premier plateau, proposé au lobby comme les deux autres. Conception : `docs/superpowers/specs/2026-12-22-plateau-carrefours-et-attractions.md`. Carte : `donnees/potager-saturne.json` (78 cases et D0).
- Cinq quartiers. La Clairière est au centre, au sol, vue de face (angle 0). Chaque quartier se construit en deux temps :
  `preparer()` pose l’attraction et les Stations de tous les quartiers, puis `decorer()` remplit ce qui reste.
- Les attractions (`attractions.gd`, une par quartier, près de leur case) partagent l’estrade crème et le matériau du décor.
  Les scènes les trouvent par `Plateau.ancre_attraction(id)` et leurs pièces mobiles par leur nom, qui est aussi celui de l’ancre dans
  `outils/blender/attractions.py` : `Tube` ; `Oiseau`, `Aile_G`, `Aile_D`, `Bec` ; `Pomme_0` à `Pomme_5`, `Panier` ; `Plante`, `Tete` ;
  `Eau`, `Goulot`, `Nombre`. Tout ce qui bouge est dans le groupe `anime`. `tests/test_attractions.gd` vérifie les noms.
- Le Grand Tournesol (`tournesol.gd`) ouvre la route « est » ou « ouest » : `Chemins.eclairer_route` allume toute la route ouverte, éteint
  toute la route fermée, et lève ou baisse les portillons. Il est corail et mandarine : le jaune #FFD23F reste au Blink.
- La pelouse, les dalles et les cercles de tonte sont peints par l’ombrage du sol (`Terrain.dessiner_pelouse`), pas par des objets.
  Les quartiers voisins ne posent rien à moins de 10,5 m de C0 (`QuartierClairiere.RAYON_RESERVE`).
- Le Crépuscule (`crepuscule.gd`) change seulement la couleur du soleil et celles du ciel. La lueur du couchant se place d’après le bas de
  l’image (`ciel.gdshader`) : la caméra regarde toujours vers le bas, un dégradé selon la direction ne se verrait pas.
- **Rien ne cache une case ni un pion.** `Regards` pose la caméra de suivi sur chaque case, sous chaque angle qu’elle prend en jeu, et
  lance des rayons contre les vrais triangles du décor. `tests/test_regards.gd` refuse la moindre gêne sur la case suivie, ses voisines
  et le pion, et plus de 34 % d’une case lointaine. À relancer dès qu’un objet haut change de place.
- Captures : `--fixe --apercu=ouest,citerne40,pousses,soir` règle le Tournesol, la Citerne, seize Pousses et le crépuscule ; `stades` plante les trois âges côte à côte.

## Le plateau évolue pendant la partie
Spec : `docs/superpowers/specs/2026-12-28-retours-soiree.md` §2 à §5.
- `plateau.nouveautes` (état) : paliers ouverts, null = tout est ouvert. `Evolution` recopie la petite table de
  `packages/shared/src/evolution.ts` ; `tests/test_evolution.gd` compare les deux. Ne jamais lire `type_case` pour savoir ce qu’une case
  fait maintenant : c’est `DonneesPlateau.type_visible`. Une case fermée est une `petite` (+2).
- `Plateau.montrer_nouveautes(liste)` met cases, bâches (`Baches`), navettes et Tournesol d’accord, sans animation. L’annonce
  (`nouveaute`) est dans `MomentsNouveaute` : un seul arrêt, sur une case que nomme le titre (`NOMMEES`), avec ce que la bâche
  découvre, entiers sous le titre (`Cadrage.contenir` dans `Cadrage.sous_le_titre`), puis une vue large ; `dureeMs` fixe la durée.
- Vu de loin, aucun nom ne couvre le Blink, sa case ni « DÉPART » (`EtiquettesPions._a_laisser_voir`). Au vote du Blink, les quartiers sont des
  enseignes à l’écart, au bout d’un trait (`EtiquettesPions.lieux`). Contrôle sur les trois plateaux : `tests/test_annonces_lisibles.gd`.
- `final` et `crepuscule` tombent le même tour : la nuit n’est annoncée qu’une fois (`AnimateurPlateau.nuit_annoncee_au`).
- **Aucun compte à rebours sur le plateau.** Quand la table attend quelqu’un (`attente`, `EtatPlateau.attend`), une ligne calme :
  `Recit.choisit`, `Recit.halte`. L’étape `halte` ne bouge jamais la caméra. L’étape `blink` ouvre `SceneProposition` ; la cérémonie
  ne part que sur `blink_achete`.
- Boutique : l’achat est secret. Le serveur n’envoie rien de ce que l’acheteur regarde, et la télé n’a plus de quoi le montrer : l’ardoise présente
  les objets un à un. Leurs phrases sont celles de `apps/web/src/lib/libelles.ts`, comparées par `tests/test_scene_station.gd`.
- Prix du Blink : pastille permanente (`PastilleBlink`), le même pour tous (`plateau.prixBlink`). `joueurs[].prixBlink` comprend une promotion : la
  proposition d’achat (`PanneauBlink`) montre alors ce prix, et celui de la table barré à côté.
- Roue des mini-jeux (`scripts/scenes_speciales/roue/`) : `SceneRoue`, ouverte par `Partie._roue_ui` pendant `transition_mini_jeu`.
  Elle reste sur le plateau (sa caméra n’est pas dans `CAMERA_A_PART`) et cherche seule une place libre près du centre
  (`trouver_place`). Mêmes calculs que `apps/web/src/lib/roue.ts` : changer l’un, c’est changer l’autre (`test_roue.gd`).
  Personnages : `donnees/personnages.json`, écrit par `npm run personnages` (apps/web) après chaque retouche de `PersonnageJeu.tsx`.
  Captures : `--fixe --moment=roue` (ou `roue:blind-test`), `--ecoule=6` pour une télé rechargée.
- Préparation pendant le lobby : une matière vue pour la première fois se compile et fige l’image un quart de seconde.
  `Prechauffage.matieres_rares` puis `SceneRoue.prechauffer` les dessinent en minuscule, une par une, dès que le plateau est construit
  (lancés par `Partie`, dans la page seulement). Un shader qui n’apparaît qu’en cours de partie s’ajoute à `matieres_rares`.
- Blinks filants : trois prix, un joueur différent à chaque fois. Le gagnant n’est pas toujours le premier : le trio de tête, montré une fois
  le Blink posé, écrit « en a déjà un » sur la ligne de celui qui avait mieux fait (`FilantsTextes`).
- Un seul nom à l’écran : « la boutique ». « Station » ne reste que dans le code et dans `raison`.
- Pont : `voix { active }` baisse musique et ambiance (`Sons.voix`) ; `joue { ids }` prévient la page qu’un groupe d’événements
  commence. Pour `chaos`, il part 2,5 s avant le verdict : la voix ne souffle pas le résultat de la roulette.
- Captures : `--fixe --apercu=debut` (tout fermé), `--moment=nouveaute:chaos`, `--moment=blink_refus`.

## La case Chaos
- Une case Chaos peut porter chance autant que malheur : moitié crâne, moitié trèfle à quatre feuilles. Tant que le sort n’est pas tombé, ni
  rouge seul, ni sirène, ni « Oh non » : ciel presque noir (`Crepuscule.TENDU`), et une médaille à deux faces qui hésite sur la tranche.
- `SceneChaos` mène le temps (6,6 s ; 5,1 s à partir de la troisième fois dans la partie, roulette raccourcie), `ToileChaos` dessine la
  vignette, la roulette et le verdict, `EffetsChaos` joue en une seconde le geste propre à chaque sort. Les pièces et les déplacements
  sont les événements suivants. `chaos` dans `rythme.json` doit rester au-dessus de `SceneChaos.duree_s()`.
- La prison pose une `Cage` sur le pion. Elle y reste tant que l’état porte l’effet « prison » (`Partie` la remet après un rechargement)
  et s’envole au tour passé (`AnimateurPlateau._tour_saute`).
- `ToileChaos.SORTS` porte les noms et le camp de chaque sort ; `tests/test_chaos.gd` les compare aux modules du serveur.
- `chaos` arrive avant ses effets et porte `bon` ; `Regroupement` accepte encore l’ordre inverse d’un serveur plus ancien.
- Un sort coupé au milieu rend toujours l’écran (`SceneChaos.ranger`, appelé aussi par `_exit_tree`).
- Captures : `--fixe --actif=j2 --moment=chaos:bombe` (ou tout autre sort).

## Lieux à part et grands moments (`scripts/scenes_speciales`)
- `scene_station.gd` et `scene_podium.gd` sont des lieux loin au-dessus du plateau, avec leur propre caméra (groupe
  `Pion.CAMERA_A_PART` : pions et cases du plateau ne se tournent pas vers elle). Les ancres du modèle placent pions et
  textes ; un test vérifie qu’ils tiennent dans la zone sûre. `StationVolet` cache le changement de lieu.
- Un pion posé dans un lieu à part prend `fige = true`, sinon il se tourne vers la caméra du plateau le temps du volet.
- La vie des pions est dans `pion.gd` : souffle, `attente()`, `regarder(cible)`. Le souffle ne compte pas dans « une seule
  chose en mouvement » : il reste assez faible pour ne jamais attirer l’œil.
- `Projecteur` (assombrit autour d’un sujet, rayons dorés réservés au Blink), `EffetEtincelles`, `Pion.feter()` et
  `Pion.encaisser()` servent à toutes les cérémonies : les réutiliser plutôt qu’en écrire d’autres.
- Captures : `--fixe --actif=j2 --case=P11 --moment=achat` (ou `vol`, `blink`, `halte`, `station`, `navette`, `des`, `podium`, `evenement:<id>`), et
  `--etape=station` pour l’étal ; `--avance=N` joue N tours d’avance pour avoir des bourses pleines.

## Le dé et les paris
- Le déroulé du dé est écrit en parts de sa durée dans `scripts/de/de_3d.gd` : il roule, montre une autre face, hésite sur l’arête, tombe
  sur la bonne à 58 % (1,75 s sur 3) et ne bouge plus. **Tout est posé avant 65 %** : le téléphone du lanceur montre son chiffre à 75 %.
  À plusieurs dés, seul le premier hésite, les autres sont déjà posés. Les sons partent des signaux `roule` et `frappe`, jamais d’un délai.
- Événement `paris` (`scripts/partie/moments_paris.gd`) : ne retient jamais la file. Il pose les nouveaux totaux du serveur, il n’ajoute pas
  `delta` : l’état public porte les mêmes pièces. Les pastilles claires sont dans `ColonneJoueurs.montrer_paris`.
- Captures : `--fixe --joueurs=3 --actif=j2 --case=P10 --moment=paris` (ou `paris_tous` avec `--joueurs=8`, `paris_double` pour deux dés).

## Modèles 3D : l’atelier Blender
- Les modèles de `assets/modeles/*.glb` sont fabriqués par des scripts versionnés, `outils/blender/modeles/<nom>.py`. On ne
  retouche jamais un `.glb` à la main : on change le script, puis `bash outils/blender/modeler.sh <nom>` (sans nom : tous).
  Blender est le Flatpak `org.blender.Blender`, installé pour l’utilisateur ; il ne voit pas `/tmp`.
- `outils/blender/atelier.py` : formes, palette de DESIGN.md, dégradé et ombres de creux peints par sommet. `cases.py` : gabarit
  commun des cases (`socle` : d’un seul tenant, sans face cachée, car il y a près de quatre-vingts cases). `attractions.py` : Clairière et
  attractions. `pions.py` : les dix pions ; leurs pièces blanches prennent la couleur du joueur dans Godot
  (`Astres.peindre`). À chaque fabrication, un contrôle signale les pièces flottantes, les trous et les faces confondues ;
  l’anneau de la planète de l’arche flotte exprès.
- `allegement.py` allège chaque modèle à la fabrication : il retire les facettes que personne ne peut voir (enfouies dans une autre pièce,
  plaquées au sol) et soude les points de même place, même normale et même teinte. Dans le doute, une facette reste.
  Il compare ensuite le résultat au modèle complet, rayon par rayon, sous treize à vingt vues : silhouette, surface, teinte. Une facette
  manquante est remise et le contrôle reprend sous d’autres vues ; s’il reste un écart, rien n’est écrit et la fabrication s’arrête
  (« ABÎMÉ par l’allègement »). Le 22/12/2026, un premier tri sans ce contrôle avait effacé les bras de l’Ancre et troué le rocher.
  Une pièce qu’un script déplacera doit être un modèle à part : sous elle, il n’y a plus rien. Un objet posé ne se filme pas de plus
  bas que 20° sous l’horizon. Les modèles de la liste `ENTIERS` gardent toutes leurs facettes : une facette enfouie près de la surface y
  porte encore une ombre ou un trait. Un modèle nouveau y entre si l’image change avec le tri.
- Repère : échelle réelle en mètres, pied à l’origine, avant vers la caméra (−Y dans Blender, +Z dans Godot).
- Regarder les modèles : `godot --audio-driver Dummy --path apps/plateau-godot res://scenes/outils/Vitrine.tscn -- --modeles=arche,quai --duree=8`.
  `--modeles=pions` montre les dix joueurs ensemble. Pas de son pendant le travail : `--audio-driver Dummy` à chaque lancement.
- Dans un modèle, les traits fins se bouchent sous le contour à la distance du jeu : juger sur une capture de `Plateau.tscn`.
- `objets.py` : les dix objets (neuf de la Station, et la Graine de la Serre), le paquet et l’étal. Leurs images pour les téléphones se refont avec
  `res://scenes/outils/IconesObjets.tscn -- --sortie=<dossier>` (PNG transparents, à convertir en WebP dans `apps/web/public/objets/`).
- La scène `scenes/maquette/Maquette.tscn` est périmée (son fichier de données n’existe plus).

## Lobby
- Le lieu entier (îlot, quai à deux étages, jardin, ciel) est un seul maillage, `lobby.glb`, assemblé par `outils/blender/modeles/lobby.py` avec
  ses contours, ses creux et son vent. Seuls la fusée, le Blink et la casquette du Capitaine sont à part. Rien n’est calculé au démarrage.
- Les places des pions (`POSITIONS` dans `quai.gd`) doivent rester sur les ancres `Place_n` du modèle : `tests/test_quai.gd` le vérifie.
- Les noms, dessinés à l’écran, et le HUD (QR code, réglages, « Encore 2 joueurs ») vivent à deux endroits : `noms_quai.gd` et `apps/web/src/tele/Lobby.tsx`.
- Pendant l’ordre de passage, la colonne des scores est cachée : tout le monde est à zéro, et dès huit elle couvrait un pion.

## Démarrage, chargement et construction progressive
- `pret` part une fois la scène principale prête, le quai du lobby construit et une image dessinée (`scripts/pont/pont.gd`).
  Le plateau n’existe pas encore à ce moment : il se construit ensuite par tranches (`scripts/plateau/tranches.gd`), tant que le
  quai est seul visible. `Tranches.ceder(noeud)` rend la main au moteur dès que la tranche courante dépasse son budget de temps.
- Au lancement de la partie, `terminer_construction()` (dans `plateau.gd`) passe `Tranches` en mode synchrone : le reste se
  construit d’un trait, pendant que l’écran est noir. Le signal `construit` annonce la fin.
- Shell HTML personnalisé : `web/shell.html` (réglé dans `export_presets.cfg`). Pas d’écran de chargement dedans, la page Next
  affiche le sien ; le shell envoie seulement le message `chargement` avec `{ progression }` (0 à 1, au plus un message par 0,5 %).
- Pictos des pions des cartes joueurs : `scripts/interface/pictos_pions.gd` recolore à l’exécution un dessin par astre, pour
  les 8 × 8 combinaisons astre et couleur. Il n’y a plus un fichier SVG par combinaison.

## Qualité d’image et budget
Le jeu tourne dans le navigateur d’une télé : la carte graphique et le processeur y sont bien plus lents que sur un PC.

### Trois niveaux, choisis tout seuls
| Niveau | Ombres | Contours | Bords | Finesse de la 3D |
|---|---|---|---|---|
| haute | en direct | partout | lissés 4 fois | 100 puis 85 % |
| moyenne | décor : peintes une fois ; Station et podium : en direct | partout | lissés 2 fois | 100, 85, 70 % |
| basse | peintes | cases, pions, dé, Blink, quais, Stations | lissés 2 fois | 75 puis 50 %, puis 30 images par seconde |

- L’interface reste à 1920 × 1080 à tous les niveaux.
- `web/shell.html` mesure la carte graphique et le rythme de l’écran pendant le téléchargement ; `Qualite` en tire un échelon,
  puis le corrige d’après la durée réelle des images. L’échelon trouvé est retenu sur l’appareil pour la fois suivante.
- Remonter d’un échelon se tente après 12 s de calme. Un essai raté n’est refait qu’au prochain retour du plateau à l’écran, et les
  3 premières secondes de ce retour ne comptent pas.
- La finesse change tout de suite. Un changement de niveau attend que le plateau soit caché, sauf sous 17 images par seconde.
- À la main : touche Q sur la page télé, `?qualite=auto|haute|moyenne|basse`, ou `--niveau=` en local.
- Un nouvel effet demande son niveau à `Qualite.niveau()` ; il écoute `Qualite.change` s’il vit longtemps.
- Plateau caché (mini-jeu à l’écran) : plus rien n’est dessiné, le jeu tourne au ralenti (message `visible`).

### Quand la carte graphique lâche
- `web/shell.html` (partie 5) recharge le plateau, deux échelons plus bas (message `reprise`). La page parente renvoie l’état,
  puis les événements de moins de 22 s ; les plus vieux sont acquittés sans être joués.
- Après deux pannes rapprochées, Chrome refuse la 3D à la page pendant deux minutes. Seule une personne qui recharge la page
  lève ce refus, un script n’y peut rien : la télé le conseille. Sinon, le shell redemande la 3D jusqu’à quatre minutes
  après la dernière panne. Passé dix secondes (`{ longue: true }`), la télé continue sans plateau jusqu’à son retour.
- Trois pannes en cinq minutes : on arrête (`contexte-perdu`), pour ne pas tourner en rond.
- Essai : `npm run e2e -- panne-3d` tue le processus graphique de Chrome en pleine partie.

### Ce qui rend le plateau léger
- `Regroupeur` fond le décor immobile en un maillage par carré de 15 m, tous quartiers ensemble, juste après la construction. Ce qui bouge déjà (pales du
  moulin, soucoupe) est reconnu et laissé à part. Un objet qu’un script fera bouger, cachera ou recolorera plus tard doit être
  dans le groupe `anime`, posé avant la fin de la construction.
- `OmbresPeintes` photographie les ombres du décor du dessus, une fois. Un objet immobile ajouté après n’y figure pas.
- La passe de profondeur préalable est coupée (`driver/depth_prepass/enable`) : elle dessinait tout deux fois. Godot la coupe
  de lui-même sur les puces des télés, sauf dans un navigateur, qui cache le nom de la puce.
- Aucun reflet du ciel (`Lumiere.environnement`) : sinon, 48 images de reflet recalculées à chaque image.
- `web/shell.html` répond à la place de la carte graphique à trois questions du moteur. L’une revenait à chaque image et
  prenait 69 % du temps de calcul.

### Budget, vérifié par `tests/test_budget.gd`
Les limites sont dans `scripts/outils/budget.gd`. Relevé du 01/01/2027, à dix joueurs, pour le plateau, le lobby, les mini-jeux et le poids des modèles ; du 22/12/2026 pour le reste :

| | Relevé | Limite |
|---|---|---|
| Triangles, ancien plateau entier, tout ouvert, contours compris (tout fermé : 383 750) | 410 902 | 420 000 |
| Appels de dessin, plateau entier, sans les ombres (tout fermé : 371) | 366 | 420 |
| Matériaux différents, une fois le décor fondu (124 seul, 128 après d’autres scènes) | 128 | 130 |
| Triangles d’un pion | 1 069 à 2 672 | 4 500 |
| Triangles d’une case (Chaos : 1 224) | 568 à 2 198 | 3 000 |
| Podium | 8 115 | 10 000 |
| Particules par effet | 70 | 80 |
| Lumières qui portent une ombre | 1 | 1 |
| Lobby à dix joueurs : triangles (Roulette à dix : 115 996 ; Pomme à dix : 110 968) | 100 575 | 120 000 |
| Lobby à dix joueurs : appels de dessin (matériaux : 132, limite 140) | 133 | 140 |
| Modèles (`assets/modeles`) : il reste 97 452 octets | 6 602 548 octets | 6 700 000 octets |
| Sons (`assets/son`) | 3,6 Mo | 4,5 Mo |

En jeu, viser moins de 120 appels de dessin et 150 000 triangles dans la vue de suivi, en moyenne sur toutes les cases, pour la 3D seule.
Relever une limite demande une mesure qui le justifie, écrite ici. Objets 3D dans le champ de la caméra, qualité moyenne, six pions,
mesurés hors navigateur avec le même outil avant et après le passage à 78 cases (seize Pousses posées) :
| Vue de suivi | 55 cases | 78 cases |
|---|---|---|
| Appels de dessin, moyenne | 77 | 96 |
| Appels de dessin, pire case (B1a, tous les pions au départ) | 179 | 188 |
| Triangles, moyenne | 116 112 | 132 816 |

L’interface s’y ajoute : 137 appels en moyenne pour l’image entière (117 avant). La vue d’ensemble en demande 499 (389 avant).

Avant et après les réglages de qualité, sur l’ancienne carte de 55 cases, dans Chrome, page de 1920 × 1080 (vue de suivi / vue d’ensemble) :
| | Avant | Haute | Moyenne | Basse |
|---|---|---|---|---|
| Appels de dessin | 411 / 854 | 209 / 274 | 78 / 274 | 77 / 261 |
| Triangles | 350 457 / 686 811 | 274 029 / 353 203 | 103 975 / 353 203 | 95 568 / 313 374 |
| Textures, vue de suivi | 131 Mo | 133 Mo | 81 Mo | 68 Mo |

Ces comptes ne dépendent pas de la charge du PC. Les images par seconde n’ont pas encore été mesurées au calme.
Limites connues : l’ombre peinte d’un objet animé (pales du moulin) reste fixe ; les ombres sont peintes d’un coup, une fois,
pendant le lobby.

### Appareils
Il faut WebGL 2 et un WebAssembly avec SIMD et exceptions (moteur de Chrome 95 ou plus). La page le vérifie avant de télécharger
(`apps/web/src/lib/appareil-plateau.ts`). D’après les fiches des fabricants, cela correspond aux télés Samsung à partir de 2024,
LG à partir de webOS 24 et Titan OS à partir de 2023. Aucune n’a été essayée : le confirmer sur la télé de la soirée.

## Poids de l’export et temps de chargement
Poids mesuré le 18/12/2026 (export release, sans threads) : `index.wasm` 32 Mo (9,6 Mo servi en gzip par Next),
`index.pck` 1,2 Mo, `index.js` 0,3 Mo ; dossier `apps/web/public/plateau/` : 33 Mo.

Temps de chargement, mesuré le 19/12/2026 jusqu’au message `pret`, sur une machine très chargée (charge moyenne d’environ 40) :
environ 29 à 30 s avant la construction progressive, environ 13 à 15 s après. L’ancienne mesure de 18/12 (environ
4,3 s, Chromium, localhost, rendu logiciel) était trompeuse : `pret` partait avant la construction de la scène, donc avant
le vrai travail. Ne pas la reprendre.

Construction du plateau (option `--chrono`) :
- en natif, la construction complète, avant découpage, prend environ 1,6 à 1,7 s, dont environ 0,6 s pour le terrain ;
- la tranche la plus longue dure environ 17 à 19 ms en natif ;
- dans le navigateur, certaines tâches dépassent encore largement 50 ms, jusqu’à environ 800 ms sur la machine chargée.
  C’est un point ouvert : à reprendre sur l’appareil réel de la soirée.
