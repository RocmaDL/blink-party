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
   `--vue=ensemble`, `--cible=P5`, `--mesure` (diamètre des cases en px), `--fixe`, `--sans-demo`, `--pont`, `--basse`.
3. Export web : `npm run plateau:exporter` (écrit `apps/web/public/plateau/`, ignoré par git).
4. Critères : case ≥ 120 px de diamètre en vue de suivi, une seule chose en mouvement, pion actif lisible,
   textes ≥ 36 px, aucun élément de Nintendo.

## Structure
`scripts/plateau` (données, case, décor) · `scripts/pion` · `scripts/de` · `scripts/camera` · `scripts/interface` ·
`scripts/maquette` (assemblage, démo, mode piloté) · `scripts/pont` (autoload `Pont`) · `scripts/rythme.gd`
(durées de `packages/shared/src/rythme.json`, copiées dans `donnees/` par l’export) · `tests/` (GUT).

## Poids de l’export (maquette)
Mesuré le 18/12/2026 (export release, sans threads) : `index.wasm` 32 Mo (9,6 Mo servi en gzip par Next),
`index.pck` 1,2 Mo, `index.js` 0,3 Mo ; dossier `apps/web/public/plateau/` : 33 Mo.
Chargement jusqu’au message `pret` : environ 4,3 s (Chromium, localhost, rendu logiciel SwiftShader).
