class_name OutilsMesh
extends RefCounted
## Outils de rendu « toon » : matériaux, normales lissées pour les contours,
## chargement et habillage des modèles Kenney.

const TOON: Shader = preload("res://shaders/toon.gdshader")
const CONTOUR: Shader = preload("res://shaders/contour.gdshader")
const NUIT: Color = Color("0E1652")

static var _cache_lisse: Dictionary = {}
static var _cache_scenes: Dictionary = {}
static var _cache_habille: Dictionary = {}
static var _contour_mat: ShaderMaterial = null
static var contours_actifs: bool = true
static var ms_lisse: int = 0   # chronométrage (`--chrono`) : temps passé dans avec_normales_lissees


static func materiau_contour(epaisseur_px: float = 4.0) -> ShaderMaterial:
	var m: ShaderMaterial = ShaderMaterial.new()
	m.shader = CONTOUR
	m.set_shader_parameter("couleur", NUIT)
	m.set_shader_parameter("epaisseur_px", epaisseur_px)
	return m


static func toon(couleur: Color, contour: bool = true, tex: Texture2D = null, epaisseur_px: float = 4.0) -> ShaderMaterial:
	var m: ShaderMaterial = ShaderMaterial.new()
	m.shader = TOON
	m.set_shader_parameter("albedo", couleur)
	if tex != null:
		m.set_shader_parameter("tex", tex)
		m.set_shader_parameter("utiliser_tex", true)
	if contour and contours_actifs:
		m.next_pass = materiau_contour(epaisseur_px)
	return m


## Copie d’un maillage dont CUSTOM0 porte les normales lissées (positions soudées).
static func avec_normales_lissees(src: Mesh) -> ArrayMesh:
	var cle: int = src.get_instance_id()
	if _cache_lisse.has(cle):
		return _cache_lisse[cle]
	var t_debut: int = Time.get_ticks_msec()
	var res: ArrayMesh = ArrayMesh.new()
	for s: int in range(src.get_surface_count()):
		var arr: Array = src.surface_get_arrays(s)
		var verts: PackedVector3Array = arr[Mesh.ARRAY_VERTEX]
		var idx: Variant = arr[Mesh.ARRAY_INDEX]
		var somme: Dictionary = {}
		var tri_n: int = (idx as PackedInt32Array).size() if idx != null else verts.size()
		for t: int in range(0, tri_n, 3):
			var i0: int = idx[t] if idx != null else t
			var i1: int = idx[t + 1] if idx != null else t + 1
			var i2: int = idx[t + 2] if idx != null else t + 2
			# Godot : faces avant dans le sens horaire, donc produit vectoriel inversé pour la normale sortante
			var fn: Vector3 = (verts[i2] - verts[i0]).cross(verts[i1] - verts[i0])
			for i: int in [i0, i1, i2]:
				var k: Vector3i = Vector3i((verts[i] * 1000.0).round())
				somme[k] = (somme.get(k, Vector3.ZERO) as Vector3) + fn
		var cols: PackedFloat32Array = PackedFloat32Array()
		cols.resize(verts.size() * 4)
		for i: int in range(verts.size()):
			var k: Vector3i = Vector3i((verts[i] * 1000.0).round())
			var n: Vector3 = (somme.get(k, Vector3.UP) as Vector3).normalized()
			cols[i * 4] = n.x
			cols[i * 4 + 1] = n.y
			cols[i * 4 + 2] = n.z
			cols[i * 4 + 3] = 1.0
		arr[Mesh.ARRAY_CUSTOM0] = cols
		var fmt: int = Mesh.ARRAY_CUSTOM_RGBA_FLOAT << Mesh.ARRAY_FORMAT_CUSTOM0_SHIFT
		res.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr, [], {}, fmt)
		res.surface_set_material(s, src.surface_get_material(s))
	_cache_lisse[cle] = res
	ms_lisse += Time.get_ticks_msec() - t_debut
	return res


## Remplace les matériaux d’un modèle importé par du toon (+ contour).
static func habiller(racine: Node, contour: bool = true, epaisseur_px: float = 3.5, teinte: Color = Color.WHITE) -> void:
	for n: Node in racine.find_children("*", "MeshInstance3D", true, false):
		var mi: MeshInstance3D = n as MeshInstance3D
		if mi.mesh == null:
			continue
		var src: Mesh = mi.mesh
		# Les instances d’un même modèle partagent un seul maillage habillé (et ses matériaux) :
		# habiller coûte une copie des sommets et un envoi au GPU, inutiles à répéter.
		var cle: String = "%d|%s|%.2f|%s" % [src.get_instance_id(), str(contour and contours_actifs), epaisseur_px, teinte.to_html()]
		if _cache_habille.has(cle):
			mi.mesh = _cache_habille[cle]
			mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
			continue
		var cible: Mesh = src
		if contour and contours_actifs:
			cible = avec_normales_lissees(src)
		var nouveau: ArrayMesh = ArrayMesh.new()
		for s: int in range(cible.get_surface_count()):
			var mat: Material = src.surface_get_material(s)
			var couleur: Color = Color.WHITE
			var tex: Texture2D = null
			var sommet: bool = false
			if mat is BaseMaterial3D:
				couleur = (mat as BaseMaterial3D).albedo_color.srgb_to_linear()
				tex = (mat as BaseMaterial3D).albedo_texture
				sommet = (mat as BaseMaterial3D).vertex_color_use_as_albedo
			var arr: Array = cible.surface_get_arrays(s)
			var fmt: int = 0
			if contour and contours_actifs:
				fmt = Mesh.ARRAY_CUSTOM_RGBA_FLOAT << Mesh.ARRAY_FORMAT_CUSTOM0_SHIFT
			nouveau.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr, [], {}, fmt)
			var tm: ShaderMaterial = toon(couleur * teinte, contour, tex, epaisseur_px)
			tm.set_shader_parameter("couleur_sommet", sommet)
			nouveau.surface_set_material(s, tm)
		_cache_habille[cle] = nouveau
		mi.mesh = nouveau
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON


## Instancie un modèle .glb habillé en toon.
static func modele(chemin: String, contour: bool = true, epaisseur_px: float = 3.5, teinte: Color = Color.WHITE) -> Node3D:
	var ps: PackedScene = _cache_scenes.get(chemin)
	if ps == null:
		ps = load(chemin)
		_cache_scenes[chemin] = ps
	var inst: Node3D = ps.instantiate()
	habiller(inst, contour, epaisseur_px, teinte)
	return inst


## Maillage primitif avec contour : renvoie un MeshInstance3D toon.
static func primitive(mesh: Mesh, couleur: Color, contour: bool = true, epaisseur_px: float = 4.0) -> MeshInstance3D:
	var mi: MeshInstance3D = MeshInstance3D.new()
	mi.mesh = avec_normales_lissees(mesh) if (contour and contours_actifs) else mesh
	mi.material_override = toon(couleur, contour, null, epaisseur_px)
	return mi


static func retirer_contour(mi: MeshInstance3D) -> void:
	if mi.material_override != null:
		mi.material_override.next_pass = null
	if mi.mesh == null:
		return
	for surface: int in range(mi.mesh.get_surface_count()):
		var mat: Material = mi.mesh.surface_get_material(surface)
		if mat != null:
			mat.next_pass = null


static var _cache_aabb: Dictionary = {}


## Boîte englobante (dans le repère du modèle) d’un .glb, mise en cache.
static func boite_modele(chemin: String) -> AABB:
	if _cache_aabb.has(chemin):
		return _cache_aabb[chemin]
	var ps: PackedScene = _cache_scenes.get(chemin)
	if ps == null:
		ps = load(chemin)
		_cache_scenes[chemin] = ps
	var inst: Node3D = ps.instantiate()
	var total: AABB = AABB()
	var premier: bool = true
	for n: Node in inst.find_children("*", "MeshInstance3D", true, false):
		var mi: MeshInstance3D = n as MeshInstance3D
		var t: Transform3D = mi.transform
		var parent: Node = mi.get_parent()
		while parent != null and parent != inst:
			t = (parent as Node3D).transform * t
			parent = parent.get_parent()
		var a: AABB = t * mi.get_aabb()
		total = a if premier else total.merge(a)
		premier = false
	inst.free()
	_cache_aabb[chemin] = total
	return total


## Modèle habillé dont le pied est à l’origine et le centre (x, z) à l’axe : indispensable
## pour les modèles du pack Space, dont l’origine est décalée.
static func modele_centre(chemin: String, contour: bool = true, epaisseur_px: float = 3.5, teinte: Color = Color.WHITE) -> Node3D:
	var racine: Node3D = Node3D.new()
	var m: Node3D = modele(chemin, contour, epaisseur_px, teinte)
	var a: AABB = boite_modele(chemin)
	m.position = Vector3(-(a.position.x + a.size.x * 0.5), -a.position.y, -(a.position.z + a.size.z * 0.5))
	racine.add_child(m)
	return racine
