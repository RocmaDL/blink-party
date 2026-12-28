extends PlanFilm
## Le jeu tel quel (démo choisie par ses propres options), sans aucune interface : pour repérer ses meilleurs moments.

const SCENE: PackedScene = preload("res://scenes/plateau/Plateau.tscn")


func duree() -> float:
	return 600.0


func preparer() -> void:
	chauffe = 0.0
	add_child(SCENE.instantiate())


func image(_t: float, _dt: float) -> void:
	cacher_interface(self)


static func cacher_interface(racine: Node) -> void:
	for n: Node in racine.get_tree().root.find_children("*", "CanvasLayer", true, false):
		if not n.has_meta("film"):
			(n as CanvasLayer).visible = false
	for n: Node in racine.get_tree().root.find_children("*", "Label3D", true, false):
		(n as Label3D).visible = false
