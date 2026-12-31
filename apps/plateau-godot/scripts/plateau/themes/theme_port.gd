class_name ThemePort
extends ThemePlateau
## Port-Brume, 29 cases : un port de contrebande sur la face cachée d’une lune, au bord d’une mer de nuages. Bois et cuivre sur fond
## pétrole, tout en pans coupés. Son terrain, son lointain et ses quatre quartiers ne servent qu’à lui.

var _terrain: TerrainPort = null


func _init() -> void:
	super("port-brume")


func quartiers() -> Dictionary:
	return {
		"grue": "res://scenes/quartiers/Grue.tscn",
		"lanternes": "res://scenes/quartiers/Lanternes.tscn",
		"caisses": "res://scenes/quartiers/Caisses.tscn",
		"jetee": "res://scenes/quartiers/Jetee.tscn",
	}


func vue_ensemble() -> Dictionary:
	return {"distance": 71.0, "decalage": Vector3(-10.0, 0.0, 4.6)}


## La roche de lune, plus claire que le bois et moins que les cases : une teinte par quai. Les pontons ont celles de leur modèle.
func palettes() -> Dictionary:
	return {
		"grue": [Color("6F918D"), Color("86A6A0"), Color("4C7472"), Color("173A3F")],
		"lanternes": [Color("7FA39B"), Color("9DBFB4"), Color("4C7472"), Color("173A3F")],
		"caisses": [Color("8B8A7E"), Color("A39C8B"), Color("6A5D58"), Color("3A2630")],
		"jetee": [Color("6A8D96"), Color("83A3A9"), Color("3E6266"), Color("12343A")],
	}


func nouveau_terrain() -> Terrain:
	_terrain = TerrainPort.new()
	_terrain.palettes = palettes()
	return _terrain


## La mer de nuages épouse les rochers : elle lit le terrain bâti juste avant.
func nouveau_lointain() -> DecorLointain:
	var l: LointainPort = LointainPort.new()
	l.terrain = _terrain
	return l


func ciel() -> Dictionary:
	return {
		"jour": {"soleil": Color(1.0, 1.0, 1.0), "fond": Color("0C2B2E"), "fond_bas": Color("081F22")},
		"soir": {"soleil": Color(1.0, 0.86, 0.80), "fond": Color("1C1A38"), "fond_bas": Color("2C1B33")},
	}
