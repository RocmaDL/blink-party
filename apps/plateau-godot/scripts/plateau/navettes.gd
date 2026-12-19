class_name Navettes
extends Node3D
## Les trois navettes : arcs suspendus entre deux quartiers, avec leurs trois cases
## flottantes. Une seule est ouverte par tour : éclairée et pulsante ; les autres
## sont éteintes. La courbe sert aussi au saut du pion (`levee_saut`).

const OUVERT: Color = Color("7BFFE8")
const FERME: Color = Color("5A5F9E")
const LAMPE: Color = Color("FFF3D6")
const HAUT_CASE: float = 0.25

var donnees: DonneesPlateau
var ouverte: int = 0
var _arcs: Dictionary = {}       # numéro -> Array[MeshInstance3D]
var _halos: Dictionary = {}      # numéro -> Array[MeshInstance3D]
var _lampes: Dictionary = {}     # numéro -> Array[OmniLight3D]
var _mat_ouvert: ShaderMaterial
var _mat_ferme: ShaderMaterial
var _tween: Tween


## Hauteur de l’arc d’un saut (0 pour un saut ordinaire) : sert au ruban et au pion.
static func levee_saut(d: DonneesPlateau, de: String, vers: String) -> float:
	var ni: int = d.navette_de_case(de)
	var nj: int = d.navette_de_case(vers)
	if ni == 0 and nj == 0:
		return 0.0
	var a: Vector3 = d.position_case(de)
	var b: Vector3 = d.position_case(vers)
	var hz: float = Vector2(a.x - b.x, a.z - b.z).length()
	if ni != 0 and nj != 0:
		return clampf(hz * 0.22, 0.8, 2.0)
	return clampf(hz * 0.3, 2.0, 5.0)


static func point_courbe(a: Vector3, b: Vector3, levee: float, t: float) -> Vector3:
	var ctrl: Vector3 = (a + b) * 0.5 + Vector3(0, 2.0 * levee, 0)
	var u: float = 1.0 - t
	return a * (u * u) + ctrl * (2.0 * u * t) + b * (t * t)


## Coroutine (voir `Tranches`).
func construire(d: DonneesPlateau) -> void:
	donnees = d
	var sh: Shader = load("res://shaders/navette.gdshader")
	_mat_ouvert = ShaderMaterial.new()
	_mat_ouvert.shader = sh
	_mat_ouvert.set_shader_parameter("couleur", OUVERT)
	_mat_ouvert.set_shader_parameter("force", 1.0)
	_mat_ferme = ShaderMaterial.new()
	_mat_ferme.shader = sh
	_mat_ferme.set_shader_parameter("couleur", FERME)
	_mat_ferme.set_shader_parameter("alpha_base", 0.5)
	_mat_ferme.set_shader_parameter("force", 0.9)
	for n: Dictionary in d.navettes:
		var num: int = int(n["id"])
		_arcs[num] = []
		_halos[num] = []
		_lampes[num] = []
		var chaine: Array[String] = [str(n["de"])]
		for c: Variant in n["cases"]:
			chaine.append(str(c))
		chaine.append(str(n["vers"]))
		for i: int in range(chaine.size() - 1):
			await Tranches.ceder(self)
			_arc(num, chaine[i], chaine[i + 1])
		for c: Variant in n["cases"]:
			await Tranches.ceder(self)
			_support(num, str(c))
		_halo_entree(num, str(n["de"]))
		_halo_entree(num, str(n["vers"]))
	afficher_ouverte(0)


func _arc(num: int, de: String, vers: String) -> void:
	var a: Vector3 = donnees.position_case(de) + Vector3(0, -0.1, 0)
	var b: Vector3 = donnees.position_case(vers) + Vector3(0, -0.1, 0)
	var levee: float = levee_saut(donnees, de, vers)
	var pas: int = clampi(int(a.distance_to(b) / 0.9), 8, 26)
	var prev: Vector3 = a
	for i: int in range(1, pas + 1):
		var cur: Vector3 = point_courbe(a, b, levee, float(i) / pas)
		var box: BoxMesh = BoxMesh.new()
		box.size = Vector3(0.9, 0.18, prev.distance_to(cur) + 0.06)
		var m: MeshInstance3D = MeshInstance3D.new()
		m.mesh = box
		m.material_override = _mat_ferme
		m.position = (prev + cur) * 0.5
		m.look_at_from_position(m.position, cur, Vector3.UP)
		m.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		add_child(m)
		(_arcs[num] as Array).append(m)
		prev = cur


## Dessous d’une case suspendue : un petit propulseur et un halo lumineux.
func _support(num: int, case_id: String) -> void:
	var p: Vector3 = donnees.position_case(case_id)
	var cone: CylinderMesh = CylinderMesh.new()
	cone.top_radius = 0.9
	cone.bottom_radius = 0.2
	cone.height = 1.2
	cone.radial_segments = 20
	var m: MeshInstance3D = OutilsMesh.primitive(cone, Color("6D78C8"), true, 3.0)
	m.position = p + Vector3(0, -1.05, 0)
	add_child(m)
	var tor: TorusMesh = TorusMesh.new()
	tor.inner_radius = 1.12
	tor.outer_radius = 1.3
	tor.rings = 32
	tor.ring_segments = 6
	var h: MeshInstance3D = MeshInstance3D.new()
	h.mesh = tor
	var mat: StandardMaterial3D = StandardMaterial3D.new()
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.albedo_color = FERME
	h.material_override = mat
	h.position = p + Vector3(0, 0.0, 0)
	h.scale = Vector3(1, 0.35, 1)
	h.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(h)
	(_halos[num] as Array).append(h)


func _halo_entree(num: int, case_id: String) -> void:
	var p: Vector3 = donnees.position_case(case_id)
	var tor: TorusMesh = TorusMesh.new()
	tor.inner_radius = 1.3
	tor.outer_radius = 1.5
	tor.rings = 36
	tor.ring_segments = 6
	var h: MeshInstance3D = MeshInstance3D.new()
	h.mesh = tor
	var mat: StandardMaterial3D = StandardMaterial3D.new()
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.albedo_color = FERME
	h.material_override = mat
	h.position = p + Vector3(0, 0.05, 0)
	h.scale = Vector3(1, 0.3, 1)
	h.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(h)
	(_halos[num] as Array).append(h)


## Allume la navette `numero` (0 : toutes éteintes).
func afficher_ouverte(numero: int) -> void:
	ouverte = numero
	for num: int in _arcs.keys():
		var on: bool = num == numero
		for m: Variant in _arcs[num]:
			var mi: MeshInstance3D = m as MeshInstance3D
			mi.material_override = _mat_ouvert if on else _mat_ferme
			mi.scale.x = 1.0 if on else 0.4
		for h: Variant in _halos[num]:
			var hi: MeshInstance3D = h as MeshInstance3D
			hi.visible = on
			(hi.material_override as StandardMaterial3D).albedo_color = OUVERT
	if _tween != null and _tween.is_valid():
		_tween.kill()
	if numero != 0:
		_tween = create_tween().set_loops()
		_tween.tween_property(_mat_ouvert, "shader_parameter/force", 1.2, 0.9).set_trans(Tween.TRANS_SINE)
		_tween.tween_property(_mat_ouvert, "shader_parameter/force", 0.75, 0.9).set_trans(Tween.TRANS_SINE)
