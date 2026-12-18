class_name Astres
extends RefCounted
## Fabrique des 8 astres (silhouettes distinctes) à partir de formes simples.
## Chaque astre est un Node3D dont les pieds sont à y = 0 et qui regarde vers +Z
## (la caméra). Retourne aussi la hauteur des yeux pour poser les paupières.

const NUIT: Color = Color("0E1652")
const LAMPE: Color = Color("FFF3D6")

const ASTRES: PackedStringArray = ["anneau", "croissant", "comete", "caillou", "soleil", "nuage", "satellite", "fusee"]


static func _noeud(parent: Node3D, mesh: Mesh, couleur: Color, pos: Vector3, rot_deg: Vector3 = Vector3.ZERO, echelle: Vector3 = Vector3.ONE, contour: bool = true) -> MeshInstance3D:
	var mi: MeshInstance3D = OutilsMesh.primitive(mesh, couleur, contour, 4.0)
	mi.position = pos
	mi.rotation_degrees = rot_deg
	mi.scale = echelle
	parent.add_child(mi)
	return mi


static func _sphere(r: float, seg: int = 28, anneaux: int = 14) -> SphereMesh:
	var s: SphereMesh = SphereMesh.new()
	s.radius = r
	s.height = r * 2.0
	s.radial_segments = seg
	s.rings = anneaux
	return s


static func _cone(r: float, h: float, seg: int = 16) -> CylinderMesh:
	var c: CylinderMesh = CylinderMesh.new()
	c.top_radius = 0.0
	c.bottom_radius = r
	c.height = h
	c.radial_segments = seg
	c.rings = 1
	return c


static func _boite(t: Vector3) -> BoxMesh:
	var b: BoxMesh = BoxMesh.new()
	b.size = t
	return b


static func _cyl(r: float, h: float, seg: int = 20) -> CylinderMesh:
	var c: CylinderMesh = CylinderMesh.new()
	c.top_radius = r
	c.bottom_radius = r
	c.height = h
	c.radial_segments = seg
	c.rings = 1
	return c


## Prisme extrudé (profondeur sur Z) à partir d’un polygone 2D (x, y).
static func extruder(poly: PackedVector2Array, epaisseur: float) -> ArrayMesh:
	var tri: PackedInt32Array = Geometry2D.triangulate_polygon(poly)
	var st: SurfaceTool = SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var h: float = epaisseur * 0.5
	for i: int in range(0, tri.size(), 3):
		for k: int in [2, 1, 0]:
			var p: Vector2 = poly[tri[i + k]]
			st.add_vertex(Vector3(p.x, p.y, h))
		for k: int in [0, 1, 2]:
			var p2: Vector2 = poly[tri[i + k]]
			st.add_vertex(Vector3(p2.x, p2.y, -h))
	var n: int = poly.size()
	for i: int in range(n):
		var a: Vector2 = poly[i]
		var b: Vector2 = poly[(i + 1) % n]
		var va: Vector3 = Vector3(a.x, a.y, h)
		var vb: Vector3 = Vector3(b.x, b.y, h)
		var vc: Vector3 = Vector3(b.x, b.y, -h)
		var vd: Vector3 = Vector3(a.x, a.y, -h)
		for v: Vector3 in [va, vb, vc, va, vc, vd]:
			st.add_vertex(v)
	st.generate_normals()
	return st.commit()


static func _croissant_poly() -> PackedVector2Array:
	var ext: PackedVector2Array = PackedVector2Array()
	var inte: PackedVector2Array = PackedVector2Array()
	for i: int in range(48):
		var a: float = TAU * float(i) / 48.0
		ext.append(Vector2(cos(a), sin(a)) * 0.72)
		inte.append(Vector2(cos(a), sin(a)) * 0.6 + Vector2(0.36, 0.1))
	var res: Array[PackedVector2Array] = Geometry2D.clip_polygons(ext, inte)
	if res.is_empty():
		return ext
	var plus_grand: PackedVector2Array = res[0]
	for p: PackedVector2Array in res:
		if p.size() > plus_grand.size():
			plus_grand = p
	return plus_grand


## Construit l’astre ; renvoie {"noeud": Node3D, "oeil_y": float, "oeil_z": float, "oeil_x": float}.
static func construire(astre: String, couleur: Color) -> Dictionary:
	var racine: Node3D = Node3D.new()
	var clair: Color = couleur.lightened(0.28)
	var fonce: Color = couleur.darkened(0.28)
	var oeil_y: float = 0.75
	var oeil_z: float = 0.52
	var oeil_x: float = 0.2
	match astre:
		"anneau":
			_noeud(racine, _sphere(0.62), couleur, Vector3(0, 0.66, 0))
			var tor: TorusMesh = TorusMesh.new()
			tor.inner_radius = 0.78
			tor.outer_radius = 1.0
			tor.rings = 36
			tor.ring_segments = 10
			_noeud(racine, tor, clair, Vector3(0, 0.66, 0), Vector3(-18, 0, -14), Vector3(1, 0.4, 1))
			oeil_y = 0.76
			oeil_z = 0.55
		"croissant":
			var corps: MeshInstance3D = _noeud(racine, extruder(_croissant_poly(), 0.55), couleur, Vector3(0, 0.8, 0), Vector3(0, 0, -20))
			corps.scale = Vector3.ONE * 1.12
			oeil_y = 0.92
			oeil_z = 0.3
			oeil_x = 0.15
		"comete":
			_noeud(racine, _sphere(0.6), couleur, Vector3(0.1, 0.62, 0))
			_noeud(racine, _cone(0.4, 1.1), clair, Vector3(-0.5, 0.98, -0.05), Vector3(0, 0, 58))
			_noeud(racine, _cone(0.24, 0.8), couleur.lightened(0.5), Vector3(-0.38, 0.5, -0.08), Vector3(0, 0, 80))
			oeil_y = 0.7
			oeil_z = 0.52
			oeil_x = 0.2
		"caillou":
			var sp: SphereMesh = _sphere(0.66, 9, 5)
			_noeud(racine, sp, couleur, Vector3(0, 0.62, 0), Vector3(0, 20, 0), Vector3(1.08, 0.92, 1.0))
			for c: Array in [[Vector3(-0.36, 0.28, 0.36), 0.15], [Vector3(0.4, 0.98, 0.1), 0.13], [Vector3(-0.1, 1.12, 0.1), 0.1]]:
				var cr: MeshInstance3D = _noeud(racine, _cyl(float(c[1]), 0.05, 12), fonce, c[0], Vector3(60, 0, 0), Vector3.ONE, false)
				cr.look_at_from_position((c[0] as Vector3), (c[0] as Vector3) * 2.0 + Vector3(0, -0.6, 0), Vector3.UP)
				cr.rotate_object_local(Vector3.RIGHT, deg_to_rad(90))
			oeil_y = 0.7
			oeil_z = 0.55
		"soleil":
			_noeud(racine, _sphere(0.55), couleur, Vector3(0, 0.68, 0))
			for i: int in range(10):
				var a: float = TAU * float(i) / 10.0
				var ray: MeshInstance3D = _noeud(racine, _cone(0.18, 0.5, 8), clair, Vector3(cos(a) * 0.78, 0.68 + sin(a) * 0.78, 0.0), Vector3(0, 0, rad_to_deg(a) - 90.0))
				ray.rotation_degrees = Vector3(0, 0, rad_to_deg(a) - 90.0)
			oeil_y = 0.72
			oeil_z = 0.5
		"nuage":
			for b: Array in [[Vector3(-0.42, 0.45, 0), 0.4], [Vector3(0.42, 0.45, 0), 0.4], [Vector3(0, 0.7, 0), 0.52], [Vector3(-0.2, 0.5, 0.1), 0.4], [Vector3(0.2, 0.5, 0.1), 0.4]]:
				_noeud(racine, _sphere(float(b[1])), couleur, b[0])
			oeil_y = 0.62
			oeil_z = 0.56
			oeil_x = 0.24
		"satellite":
			_noeud(racine, _boite(Vector3(0.95, 0.95, 0.95)), couleur, Vector3(0, 0.55, 0), Vector3(0, 0, 0))
			for cote: float in [-1.0, 1.0]:
				_noeud(racine, _boite(Vector3(0.95, 0.07, 0.62)), clair, Vector3(cote * 1.0, 0.62, 0))
				_noeud(racine, _cyl(0.04, 0.3, 8), fonce, Vector3(cote * 0.62, 0.62, 0), Vector3(0, 0, 90))
			_noeud(racine, _cyl(0.035, 0.5, 8), fonce, Vector3(0.18, 1.2, 0))
			_noeud(racine, _sphere(0.08, 10, 6), clair, Vector3(0.18, 1.5, 0))
			oeil_y = 0.62
			oeil_z = 0.49
		"fusee":
			var corps2: CylinderMesh = _cyl(0.42, 1.0, 24)
			_noeud(racine, corps2, couleur, Vector3(0, 0.75, 0))
			_noeud(racine, _cone(0.42, 0.6, 24), fonce, Vector3(0, 1.55, 0))
			for cote: float in [-1.0, 1.0]:
				_noeud(racine, _boite(Vector3(0.5, 0.55, 0.12)), fonce, Vector3(cote * 0.5, 0.42, 0), Vector3(0, 0, cote * -18.0))
			_noeud(racine, _cyl(0.25, 0.2, 14), fonce.darkened(0.3), Vector3(0, 0.2, 0))
			_noeud(racine, _cyl(0.3, 0.12, 24), Color("1C2A86"), Vector3(0, 0.95, 0.36), Vector3(90, 0, 0), Vector3(1.5, 1, 1.15))
			oeil_y = 0.95
			oeil_z = 0.4
			oeil_x = 0.17
	return {"noeud": racine, "oeil_y": oeil_y, "oeil_z": oeil_z, "oeil_x": oeil_x}
