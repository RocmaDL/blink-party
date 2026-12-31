class_name ThemePotager
extends ThemePlateau
## Le Potager, 30 cases : le même jardin de l’espace que l’ancien plateau, resserré sur trois quartiers à lui. Ici, on plante : deux
## grandes Serres sur leur terrasse, un lit de terre à chaque case plantable, des planches de culture tout autour de la Clairière.


func _init() -> void:
	super("potager")


func quartiers() -> Dictionary:
	return {
		"potager": "res://scenes/quartiers/Semailles.tscn",
		"verger": "res://scenes/quartiers/Pommeraie.tscn",
		"clairiere": "res://scenes/quartiers/Coeur.tscn",
	}


func vue_ensemble() -> Dictionary:
	return {"distance": 53.0, "decalage": Vector3(-6.4, 0.0, 1.3)}


func nouveau_terrain() -> Terrain:
	var t: TerrainPotager = TerrainPotager.new()
	t.palettes = palettes()
	return t
