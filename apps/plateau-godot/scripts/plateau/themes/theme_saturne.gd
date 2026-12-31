class_name ThemeSaturne
extends ThemePlateau
## Grand Saturne, 78 cases en cinq quartiers : le plus grand des trois plateaux proposés au lobby.


func _init() -> void:
	super("potager-saturne")


func quartiers() -> Dictionary:
	return {
		"potager": "res://scenes/quartiers/Potager.tscn",
		"observatoire": "res://scenes/quartiers/Observatoire.tscn",
		"port": "res://scenes/quartiers/Port.tscn",
		"verger": "res://scenes/quartiers/Verger.tscn",
		"clairiere": "res://scenes/quartiers/Clairiere.tscn",
	}
