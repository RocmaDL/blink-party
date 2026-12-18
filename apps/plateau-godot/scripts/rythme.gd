class_name Rythme
extends RefCounted
## Table de rythme partagée (`packages/shared/src/rythme.json`, copiée dans
## `res://donnees/rythme.json` par l’export). Durées en secondes.

const CHEMIN: String = "res://donnees/rythme.json"
const PAR_DEFAUT: Dictionary = {
	"annonce_joueur": 1.5, "de": 1.5, "saut_case": 0.45, "effet_case": 1.5,
	"scene_max": 8.0, "fin_joueur": 0.5, "debut_tour": 8.0, "choix_max": 20.0,
	"route_max": 8.0, "achat_max": 8.0, "secours_marge": 3.0, "auto_absent": 1.5,
}
static var _table: Dictionary = {}


static func duree(cle: String) -> float:
	if _table.is_empty():
		_table = PAR_DEFAUT.duplicate()
		if FileAccess.file_exists(CHEMIN):
			var d: Variant = JSON.parse_string(FileAccess.get_file_as_string(CHEMIN))
			if typeof(d) == TYPE_DICTIONARY:
				_table.merge(d as Dictionary, true)
	return float(_table.get(cle, 0.0))
