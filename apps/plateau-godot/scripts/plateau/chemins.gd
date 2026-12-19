class_name Chemins
extends Node3D
## Rubans du chemin : un par lien entre deux cases posées au sol (les navettes ont leurs
## propres arcs, voir `Navettes`). Pointillés lampe au milieu, comme dans la maquette.

const ALLEE: Color = Color("3446B0")
const LAMPE: Color = Color("FFF3D6")
const LARGEUR: float = 0.95

var donnees: DonneesPlateau


## Coroutine (voir `Tranches`).
func construire(d: DonneesPlateau) -> void:
	donnees = d
	var mat_pt: StandardMaterial3D = StandardMaterial3D.new()
	mat_pt.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat_pt.albedo_color = LAMPE.darkened(0.15)
	var cyl: CylinderMesh = CylinderMesh.new()
	cyl.top_radius = 0.07
	cyl.bottom_radius = 0.07
	cyl.height = 0.03
	cyl.radial_segments = 8
	for l: Dictionary in d.liens:
		var de: String = str(l["de"])
		var vers: String = str(l["vers"])
		if d.navette_de_case(de) != 0 or d.navette_de_case(vers) != 0:
			continue
		await Tranches.ceder(self)
		_ruban(d.position_case(de), d.position_case(vers), cyl, mat_pt)


func _ruban(a: Vector3, b: Vector3, cyl: CylinderMesh, mat_pt: Material) -> void:
	var longueur: float = a.distance_to(b)
	var box: BoxMesh = BoxMesh.new()
	box.size = Vector3(LARGEUR, 0.5, longueur)
	var r: MeshInstance3D = OutilsMesh.primitive(box, ALLEE, true, 3.0)
	var decal: Vector3 = Vector3(0, -0.14, 0)
	r.position = (a + b) * 0.5 + decal
	r.look_at_from_position(r.position, b + decal, Vector3.UP)
	add_child(r)
	var n: int = int(longueur / 0.62)
	for i: int in range(1, n):
		var p: Vector3 = a.lerp(b, float(i) / n)
		var dot: MeshInstance3D = MeshInstance3D.new()
		dot.mesh = cyl
		dot.material_override = mat_pt
		dot.position = p + Vector3(0, 0.12, 0)
		dot.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		add_child(dot)
