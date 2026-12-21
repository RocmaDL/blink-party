class_name De3D
extends Node3D
## Dé 3D (vrai cube aux points lisibles) qui apparaît au-dessus de la tête du joueur, est
## « frappé », tourne, puis s’arrête sur sa valeur, face tournée vers la caméra.
## Durée totale : Rythme.duree("de") (1,5 s).

signal fini
signal frappe          # le dé touche le sol de l’air : moment du son « de_stop »

const FACES: Dictionary = {1: Vector3.UP, 6: Vector3.DOWN, 3: Vector3.RIGHT, 4: Vector3.LEFT, 2: Vector3.BACK, 5: Vector3.FORWARD}
const POINTS: Dictionary = {
	1: [Vector2(0, 0)],
	2: [Vector2(-1, -1), Vector2(1, 1)],
	3: [Vector2(-1, -1), Vector2(0, 0), Vector2(1, 1)],
	4: [Vector2(-1, -1), Vector2(1, -1), Vector2(-1, 1), Vector2(1, 1)],
	5: [Vector2(-1, -1), Vector2(1, -1), Vector2(0, 0), Vector2(-1, 1), Vector2(1, 1)],
	6: [Vector2(-1, -1), Vector2(1, -1), Vector2(-1, 0), Vector2(1, 0), Vector2(-1, 1), Vector2(1, 1)],
}
const TAILLE: float = 1.25
## Hauteur du sommet de l’arc du lancer (m) : 1 m, pour que le dé reste dans le cadre (avant : 2,1 m).
const HAUTEUR_ARC: float = 1.0

var valeur_affichee: int = 0
var _cube: Node3D
var _tween: Tween


func _ready() -> void:
	_cube = Node3D.new()
	add_child(_cube)
	# cube aux arêtes arrondies : une boîte et six « coussins » légèrement plus petits
	var boite: BoxMesh = BoxMesh.new()
	boite.size = Vector3.ONE * TAILLE
	var corps: MeshInstance3D = OutilsMesh.primitive(boite, Color("FFF3D6"), true, 5.0)
	_cube.add_child(corps)
	for v: int in FACES.keys():
		var n: Vector3 = FACES[v]
		var base: Basis = Basis(Quaternion(Vector3.UP, n)) if n != Vector3.DOWN else Basis(Vector3.RIGHT, PI)
		for p: Vector2 in POINTS[v]:
			var pt: MeshInstance3D = MeshInstance3D.new()
			var c: CylinderMesh = CylinderMesh.new()
			c.top_radius = 0.15
			c.bottom_radius = 0.15
			c.height = 0.03
			c.radial_segments = 18
			pt.mesh = c
			var m: StandardMaterial3D = StandardMaterial3D.new()
			m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
			m.albedo_color = Color("0E1652")
			pt.material_override = m
			pt.transform = Transform3D(base, base * Vector3(p.x * 0.3, TAILLE * 0.5 + 0.008, p.y * 0.3))
			pt.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			_cube.add_child(pt)
	visible = false


## Frappe le dé : il jaillit, tourne et s’arrête sur `valeur` (face vers la caméra d’angle
## `yaw_deg`). Émet `fini` après la durée du rythme (1,5 s).
func lancer(valeur: int, yaw_deg: float = 0.0) -> void:
	if _tween != null and _tween.is_valid():
		_tween.kill()
	visible = true
	valeur_affichee = valeur
	var total: float = Rythme.duree("de")
	var n: Vector3 = FACES[clampi(valeur, 1, 6)]
	var yaw: float = deg_to_rad(yaw_deg)
	# la face gagnante regarde la caméra, un peu vers le haut : on voit aussi le dessus
	var vers_cam: Vector3 = (Vector3(sin(yaw), 0.0, cos(yaw)) * cos(deg_to_rad(32.0)) + Vector3(0, sin(deg_to_rad(32.0)), 0)).normalized()
	var finale: Basis = Basis(Quaternion(n, vers_cam))
	finale = Basis(vers_cam, deg_to_rad(16.0)) * finale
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
	_tween.tween_callback(frappe.emit)
	_tween.tween_property(_cube, "position:y", 0.3, t_rebond * 0.5).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
	_tween.tween_property(_cube, "position:y", 0.0, t_rebond * 0.5).set_trans(Tween.TRANS_BOUNCE).set_ease(Tween.EASE_OUT)
	var reste: float = total - t_pop - t_vol - t_rebond
	_tween.tween_interval(maxf(reste - 0.2, 0.0))
	_tween.tween_property(_cube, "scale", Vector3.ZERO, 0.2).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_IN)
	_tween.tween_callback(_terminer)


## Abandonne le lancer en cours : tween tué, dé masqué, sans émettre `fini` (l’appelant a renoncé à l’attendre).
func interrompre() -> void:
	if _tween != null and _tween.is_valid():
		_tween.kill()
	_tween = null
	visible = false


func _vol(t: float, q_deb: Quaternion, q_fin: Quaternion) -> void:
	# deux tours et demi : l’angle décroît jusqu’à la position finale
	var spin: Quaternion = Quaternion(Vector3(0.6, 1.0, 0.35).normalized(), (1.0 - t) * TAU * 2.5)
	var base: Quaternion = q_deb.slerp(q_fin, smoothstep(0.0, 1.0, t))
	_cube.quaternion = spin * base
	_cube.position.y = HAUTEUR_ARC * 4.0 * t * (1.0 - t)


func _terminer() -> void:
	visible = false
	fini.emit()
