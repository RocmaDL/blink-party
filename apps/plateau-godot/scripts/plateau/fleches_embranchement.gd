class_name FlechesEmbranchement
extends Node3D
## Flèches dorées qui flottent au-dessus des cases possibles à un embranchement,
## pendant que le joueur actif choisit sa route sur son téléphone.

const OR: Color = Color("FFD23F")
const NUIT: Color = Color("0E1652")

var _tween: Tween


func montrer(positions: Array[Vector3]) -> void:
	cacher()
	for p: Vector3 in positions:
		var f: Node3D = Node3D.new()
		f.position = p + Vector3(0, 2.3, 0)
		var cone: CylinderMesh = CylinderMesh.new()
		cone.top_radius = 0.0
		cone.bottom_radius = 0.62
		cone.height = 0.8
		cone.radial_segments = 4
		var pointe: MeshInstance3D = OutilsMesh.primitive(cone, OR, true, 3.5)
		pointe.rotation_degrees.x = 180.0
		pointe.rotation_degrees.y = 45.0
		f.add_child(pointe)
		var tige: BoxMesh = BoxMesh.new()
		tige.size = Vector3(0.34, 0.8, 0.34)
		var t: MeshInstance3D = OutilsMesh.primitive(tige, OR, true, 3.5)
		t.position = Vector3(0, 0.75, 0)
		f.add_child(t)
		add_child(f)
	_tween = create_tween().set_loops()
	_tween.tween_property(self, "position:y", 0.45, 0.45).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN_OUT)
	_tween.tween_property(self, "position:y", 0.0, 0.45).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN_OUT)


func cacher() -> void:
	if _tween != null and _tween.is_valid():
		_tween.kill()
	position.y = 0.0
	for c: Node in get_children():
		c.queue_free()
