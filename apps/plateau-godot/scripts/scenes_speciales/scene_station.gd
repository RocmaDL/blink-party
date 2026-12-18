class_name SceneStation
extends SceneSpeciale
## La Station est ouverte : enseigne flottante et objets qui tournent au-dessus de la case,
## tant que le joueur choisit (8 s au plus côté serveur). `fermer()` la range.

var _racine: Node3D
var _objets: Array[Node3D] = []
var _t: float = 0.0


func ouvrir(p: Plateau, case_id: String) -> void:
	plateau = p
	var pos: Vector3 = plateau.donnees.position_case(case_id)
	_racine = Node3D.new()
	_racine.position = pos + Vector3(0, 0.25, 0)
	add_child(_racine)
	Sons.jouer("station_ouvre")
	var enseigne: Label3D = _label("STATION", 120, Color("33D69F"), Vector3(0, 4.5, 0), Color("0E1652"))
	enseigne.reparent(_racine, false)
	enseigne.position = Vector3(0, 4.5, 0)
	var modeles: Array = ["star", "heart", "jewel", "chest", "coin-gold"]
	for i: int in range(modeles.size()):
		var m: Node3D = OutilsMesh.modele_centre("res://assets/tiers/kenney/platformer-kit/%s.glb" % modeles[i], true, 3.0)
		m.scale = Vector3.ONE * 2.6
		_racine.add_child(m)
		_objets.append(m)
	_racine.scale = Vector3.ZERO
	create_tween().tween_property(_racine, "scale", Vector3.ONE, 0.4).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	set_process(true)


func _process(delta: float) -> void:
	_t += delta
	for i: int in range(_objets.size()):
		var a: float = _t * 1.2 + TAU * float(i) / float(_objets.size())
		_objets[i].position = Vector3(cos(a) * 1.9, 2.4 + 0.25 * sin(_t * 3.0 + i), sin(a) * 1.9)
		_objets[i].rotation.y = _t * 2.0 + i


func fermer() -> void:
	set_process(false)
	if _racine == null:
		queue_free()
		return
	var t: Tween = create_tween()
	t.tween_property(_racine, "scale", Vector3.ZERO, 0.3).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_IN)
	t.tween_callback(queue_free)
