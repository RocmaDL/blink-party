class_name ThemePlateau
extends RefCounted
## L’habit d’un plateau : ses données, les scènes de ses quartiers, les couleurs de son sol et de son ciel, son terrain et ce qui
## l’entoure. Une sous-classe par plateau ; `Plateau` ne connaît que celle-ci. Les règles, elles, sont dans les données
## (`DonneesPlateau` : mécaniques, paliers, angles) : un thème ne décide jamais de ce qui se joue.
##
## Ajouter un plateau : son JSON (recopié par `outils/exporter.sh`), une sous-classe, une ligne dans `pour`.

const DONNEES: String = "res://donnees/%s.json"

var id: String
var fichier: String                          # res://donnees/<id>.json


func _init(id_plateau: String) -> void:
	id = id_plateau
	fichier = DONNEES % id_plateau


## Le thème de ce plateau. Inconnu : celui du Potager, avec un avertissement.
static func pour(id_plateau: String) -> ThemePlateau:
	match id_plateau:
		"potager":
			return ThemePotager.new()
		"port-brume":
			return ThemePort.new()
		"potager-saturne":
			return ThemeSaturne.new()
	push_warning("Plateau inconnu : « %s », le Potager prend sa place" % id_plateau)
	return ThemePotager.new()


## Nom de quartier -> chemin de sa scène (`Quartier`). Un chemin, jamais une scène préchargée : on ne charge que le plateau joué.
func quartiers() -> Dictionary:
	return {}


## Nom de quartier -> [sol, sol clair, roche, roche profonde], comme `Terrain.PALETTES`.
func palettes() -> Dictionary:
	return Terrain.PALETTES


## Couleurs du soleil, du haut du ciel et de son bas, à deux moments : { jour, soir } -> { soleil, fond, fond_bas }.
## Le Chaos a les siennes, les mêmes partout (`Crepuscule`).
func ciel() -> Dictionary:
	return {"jour": Crepuscule.JOUR, "soir": Crepuscule.SOIR}


## Vue d’ensemble : { distance, decalage }, en mètres. `decalage` : du centre des cases au point regardé. Tout doit tenir à droite des
## scores, de l’arche du départ à l’attraction la plus basse (`tests/test_themes.gd`).
func vue_ensemble() -> Dictionary:
	return {"distance": 72.0, "decalage": Vector3(-8.2, 0.0, 2.0)}


## Le terrain, déjà à ses couleurs ; `Plateau` le construit.
func nouveau_terrain() -> Terrain:
	var t: Terrain = Terrain.new()
	t.palettes = palettes()
	return t


## Ce qui flotte autour de l’île, loin des cases ; `Plateau` le construit.
func nouveau_lointain() -> DecorLointain:
	return DecorLointain.new()
