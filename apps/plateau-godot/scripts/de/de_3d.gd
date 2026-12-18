class_name De3D
extends Node3D
## Dé 3D qui apparaît au-dessus de la tête du joueur, est « frappé », tourne,
## puis s’arrête sur sa valeur. Durée totale : Rythme.duree("de") (1,5 s).

signal fini

const FACES: Dictionary = {1: Vector3.UP, 6: Vector3.DOWN, 3: Vector3.RIGHT, 4: Vector3.LEFT, 2: Vector3.BACK, 5: Vector3.FORWARD}
const POINTS: Dictionary = {
	1: [Vector2(0, 0)],
	2: [Vector2(-1, -1), Vector2(1, 1)],
	3: [Vector2(-1, -1), Vector2(0, 0), Vector2(1, 1)],
	4: [Vector2(-1, -1), Vector2(1, -1), Vector2(-1, 1), Vector2(1, 1)],
	5: [Vector2(-1, -1), Vector2(1, -1), Vector2(0, 0), Vector2(-1, 1), Vector2(1, 1)],
	6: [Vector2(-1, -1), Vector2(1, -1), Vector2(-1, 0), Vector2(1, 0), Vector2(-1, 1), Vector2(1, 1)],
}
const TAILLE: float = 0.9

var _cube: Node3D
var _tween: Tween


func _ready() -> void:
	_cube = Node3D.new()
	add_child(_cube)
	var boite: BoxMesh = BoxMesh.new()
	boite.size = Vector3.ONE * TAILLE
	var corps: MeshInstance3D = OutilsMesh.primitive(boite, Color("FFF3D6"), true, 4.5)
	_cube.add_child(corps)
	for v: int in FACES.keys():
		var n: Vector3 = FACES[v]
		var base: Basis = Basis(Quaternion(Vector3.UP, n)) if n != Vector3.DOWN else Basis(Vector3.RIGHT, PI)
		for p: Vector2 in POINTS[v]:
			var pt: MeshInstance3D = MeshInstance3D.new()
			var c: CylinderMesh = CylinderMesh.new()
			c.top_radius = 0.1
			c.bottom_radius = 0.1
			c.height = 0.02
			c.radial_segments = 14
			pt.mesh = c
			var m: StandardMaterial3D = StandardMaterial3D.new()
			m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
			m.albedo_color = Color("0E1652")
			pt.material_override = m
			pt.transform = Transform3D(base, base * Vector3(p.x * 0.27, TAILLE * 0.5 + 0.006, p.y * 0.27))
			pt.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			_cube.add_child(pt)
	visible = false


## Frappe le dé : il jaillit, tourne et s’arrête sur `valeur`. Émet `fini` après 1,5 s.
func lancer(valeur: int) -> void:
	if _tween != null and _tween.is_valid():
		_tween.kill()
	visible = true
	var total: float = Rythme.duree("de")
	var n: Vector3 = FACES[clampi(valeur, 1, 6)]
	var finale: Basis = Basis(Quaternion(n, Vector3.UP))
	finale = Basis(Vector3.UP, deg_to_rad(18.0)) * finale
	_cube.scale = Vector3.ZERO
	_cube.position = Vector3.ZERO
	var q_fin: Quaternion = finale.get_rotation_quaternion()
	var q_deb: Quaternion = Quaternion(Vector3(1, 0.3, 0.2).normalized(), 0.5)
	var t_pop: float = 0.15 * total / 1.5
	var t_vol: float = 0.85 * total / 1.5
	var t_rebond: float = 0.25 * total / 1.5
	_tween = create_tween()
	_tween.tween_property(_cube, "scale", Vector3.ONE, t_pop).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	_tween.tween_method(_vol.bind(q_deb, q_fin), 0.0, 1.0, t_vol)
	_tween.tween_property(_cube, "position:y", 0.25, t_rebond * 0.5).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
	_tween.tween_property(_cube, "position:y", 0.0, t_rebond * 0.5).set_trans(Tween.TRANS_BOUNCE).set_ease(Tween.EASE_OUT)
	var reste: float = total - t_pop - t_vol - t_rebond
	_tween.tween_interval(maxf(reste - 0.2, 0.0))
	_tween.tween_property(_cube, "scale", Vector3.ZERO, 0.2).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_IN)
	_tween.tween_callback(_terminer)


func _vol(t: float, q_deb: Quaternion, q_fin: Quaternion) -> void:
	# deux tours et demi : l’angle décroît jusqu’à la position finale
	var spin: Quaternion = Quaternion(Vector3(0.6, 1.0, 0.35).normalized(), (1.0 - t) * TAU * 2.5)
	var base: Quaternion = q_deb.slerp(q_fin, smoothstep(0.0, 1.0, t))
	_cube.quaternion = spin * base
	_cube.position.y = 3.0 * t * (1.0 - t) * 4.0 * 0.55 + 0.0


func _terminer() -> void:
	visible = false
	fini.emit()
