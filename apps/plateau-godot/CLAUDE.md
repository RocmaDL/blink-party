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
- Réglage « basse » (argument `--basse`, ou `config.qualite = "basse"`) : sans ombres ni contours.
- Les modèles Kenney (CC0, `assets/tiers/kenney/`) stockent leurs couleurs en sRGB dans un champ linéaire :
  `OutilsMesh.habiller` corrige avec `srgb_to_linear()`.

## Vérifier (obligatoire après chaque modification visible)
1. Logique : `godot --headless --path apps/plateau-godot -s addons/gut/gut_cmdln.gd -gdir=res://tests -gexit`
   (`--headless` convient aux tests, jamais aux captures : rendu factice).
2. Visuel : `bash apps/plateau-godot/outils/capturer.sh res://scenes/maquette/Maquette.tscn /tmp/x.png 4`
   (xvfb, 1920 × 1080 depuis la caméra du jeu) puis **regarder l’image**. Séries : `--serie <base> t1,t2` ;
   vidéo : `--video <sortie.avi> <secondes>`. Arguments de scène via `ARGS_SCENE` :
   `--vue=ensemble`, `--cible=P5`, `--mesure` (diamètre des cases en px), `--fixe`, `--sans-demo`, `--pont`, `--basse`,
   `--demo-lobby` (six joueurs qui arrivent, partent, puis passage au plateau), `--demo-lobby-8` (lobby à huit joueurs) et
   `--chrono` (durée de chaque étape de la construction du plateau et tranche la plus longue, sur la sortie standard).
3. Export web : `npm run plateau:exporter` (écrit `apps/web/public/plateau/`, ignoré par git).
4. Critères : case ≥ 120 px de diamètre en vue de suivi, une seule chose en mouvement, pion actif lisible,
   textes ≥ 36 px, aucun élément de Nintendo.

## Structure
`scripts/plateau` (données, case, décor) · `scripts/pion` · `scripts/de` · `scripts/camera` · `scripts/interface` ·
`scripts/lobby` (quai d’embarquement du lobby : `quai.gd`, `places_quai.gd`) · `scripts/maquette` (assemblage, démo, mode piloté) · `scripts/pont` (autoload `Pont`) · `scripts/rythme.gd`
(durées de `packages/shared/src/rythme.json`, copiées dans `donnees/` par l’export) · `tests/` (GUT).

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
