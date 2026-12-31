class_name OutilsMesh
extends RefCounted
## Outils de rendu « toon » : matériaux, normales lissées pour les contours,
## chargement et habillage des modèles Kenney.

const TOON: Shader = preload("res://shaders/toon.gdshader")
const CONTOUR: Shader = preload("res://shaders/contour.gdshader")
const NUIT: Color = Color("0E1652")
## Matières des modèles Kenney encore utilisés, ramenées à la palette du jeu (les mêmes teintes que les modèles
## Blender de `outils/blender/atelier.py`). Sans cela, l’herbe tire au cyan et la roche à l’orange vif.
const MATIERES: Dictionary = {
	"grass": Color("2FBF8C"), "leafsGreen": Color("2FBF8C"), "leafsDark": Color("1F9E78"), "leafsFall": Color("E9A35C"),
	"wood": Color("D98A55"), "woodBark": Color("B8563A"), "woodDark": Color("B8563A"), "woodBarkDark": Color("8E4436"),
	"woodInner": Color("F3CFA0"), "woodBirch": Color("FFF3D6"), "corn": Color("E9A35C"),
	"dirt": Color("C96F45"), "dirtDark": Color("B8563A"), "stone": Color("B9C2F0"), "stoneDark": Color("8E97DA"),
	"metal": Color("E4E8FF"), "metalDark": Color("9AA4E2"), "metalRed": Color("FF6B4A"), "dark": Color("2A3794"),
	"rock": Color("9C97DC"), "rockDark": Color("6D78C8"), "rockTrack": Color("B9B4EC"), "crystal": Color("7AB4FF"),
	"colorRed": Color("FF6B4A"), "colorRedDark": Color("B8563A"), "colorYellow": Color("FFF3D6"),
	"colorPurple": Color("9670FF"), "colorTan": Color("E9A35C"), "_defaultMat": Color("FFF3D6"),
}

static var _cache_lisse: Dictionary = {}
static var _cache_scenes: Dictionary = {}
static var _cache_habille: Dictionary = {}
static var _cache_tableaux: Dictionary = {}    # maillage -> tableaux de ses surfaces (voir `tableaux`)
static var _cache_normales: Dictionary = {}    # maillage -> normales lissées de ses surfaces
static var _garder_copies: bool = true         # faux une fois le plateau construit (voir `oublier_copies`)
static var _contour_mat: ShaderMaterial = null
static var contours_actifs: bool = true
static var ms_lisse: int = 0   # chronométrage (`--chrono`) : temps passé dans avec_normales_lissees


static func materiau_contour(epaisseur_px: float = 4.0) -> ShaderMaterial:
	var m: ShaderMaterial = ShaderMaterial.new()
	m.shader = CONTOUR
	m.set_shader_parameter("couleur", NUIT)
	m.set_shader_parameter("epaisseur_px", epaisseur_px)
	return m


## Balancement au vent (amplitude en mètres, voir `shaders/vent.gdshaderinc`), sur l’ombrage et sur son contour.
static func balancer(m: ShaderMaterial, balancement: float) -> void:
	m.set_shader_parameter("balancement", balancement)
	if m.next_pass is ShaderMaterial:
		(m.next_pass as ShaderMaterial).set_shader_parameter("balancement", balancement)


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


## Tableaux d’une surface, gardés en mémoire le temps de la construction. Les relire à chaque fois obligerait le
## navigateur à attendre la carte graphique (569 relectures, 3 à 5 s de chargement, mesuré le 22/12/2026).
static func tableaux(m: Mesh, s: int) -> Array:
	var cle: int = m.get_instance_id()
	if not _cache_tableaux.has(cle):
		var liste: Array = []
		if m is PrimitiveMesh:
			liste.append((m as PrimitiveMesh).get_mesh_arrays())
		else:
			for i: int in range(m.get_surface_count()):
				liste.append(m.surface_get_arrays(i))
		if not _garder_copies:
			return liste[s]
		_cache_tableaux[cle] = liste
	return (_cache_tableaux[cle] as Array)[s]


## Normales lissées d’une surface, si elle vient d’`avec_normales_lissees` ou d’`habiller` ; sinon, un tableau vide.
static func normales_lissees(m: Mesh, s: int) -> PackedVector3Array:
	var liste: Array = _cache_normales.get(m.get_instance_id(), [])
	return liste[s] if s < liste.size() else PackedVector3Array()


## Un autre plateau va se construire (`Plateau.changer_plateau`) : les copies resservent, jusqu’au prochain `oublier_copies`. Les
## modèles déjà habillés ont perdu leurs normales lissées, sans lesquelles le `Regroupeur` ne les fondrait plus : à refaire.
static func garder_copies() -> void:
	if not _garder_copies:
		_garder_copies = true
		_cache_habille.clear()


## Une fois le plateau construit, les copies intermédiaires des maillages ne servent plus. `fondus` : ceux que le
## `Regroupeur` a remplacés, à ne pas garder non plus.
static func oublier_copies(fondus: Dictionary = {}) -> void:
	_cache_tableaux.clear()
	_cache_normales.clear()
	_cache_lisse.clear()
	_garder_copies = false
	for cle: Variant in _cache_habille.keys():
		if fondus.has(_cache_habille[cle]):
			_cache_habille.erase(cle)


## Format de CUSTOM0 : trois flottants par sommet.
const FORMAT_LISSE: int = Mesh.ARRAY_CUSTOM_RGB_FLOAT << Mesh.ARRAY_FORMAT_CUSTOM0_SHIFT


## Copie d’un maillage dont CUSTOM0 porte les normales lissées (positions soudées).
static func avec_normales_lissees(src: Mesh) -> ArrayMesh:
	var cle: int = src.get_instance_id()
	if _cache_lisse.has(cle):
		return _cache_lisse[cle]
	var t_debut: int = Time.get_ticks_msec()
	var res: ArrayMesh = ArrayMesh.new()
	var toutes: Array = []
	var copies: Array = []
	for s: int in range(src.get_surface_count()):
		var arr: Array = tableaux(src, s).duplicate()
		var verts: PackedVector3Array = arr[Mesh.ARRAY_VERTEX]
		var lisses: PackedVector3Array = _lisser(verts, arr[Mesh.ARRAY_INDEX])
		arr[Mesh.ARRAY_CUSTOM0] = lisses.to_byte_array().to_float32_array()
		res.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr, [], {}, FORMAT_LISSE)
		res.surface_set_material(s, src.surface_get_material(s))
		toutes.append(lisses)
		copies.append(arr)
	if _garder_copies:
		_cache_lisse[cle] = res
		_cache_normales[res.get_instance_id()] = toutes
		_cache_tableaux[res.get_instance_id()] = copies
	ms_lisse += Time.get_ticks_msec() - t_debut
	return res


static func _lisser(verts: PackedVector3Array, idx: Variant) -> PackedVector3Array:
	# positions soudées au millimètre : un numéro par point, puis la somme des normales de ses faces
	var numeros: Dictionary = {}
	var point: PackedInt32Array = PackedInt32Array()
	point.resize(verts.size())
	for i: int in range(verts.size()):
		var k: Vector3i = Vector3i((verts[i] * 1000.0).round())
		var num: int = numeros.get(k, -1)
		if num < 0:
			num = numeros.size()
			numeros[k] = num
		point[i] = num
	var somme: PackedVector3Array = PackedVector3Array()
	somme.resize(numeros.size())
	var tri_n: int = (idx as PackedInt32Array).size() if idx != null else verts.size()
	for t: int in range(0, tri_n, 3):
		var i0: int = idx[t] if idx != null else t
		var i1: int = idx[t + 1] if idx != null else t + 1
		var i2: int = idx[t + 2] if idx != null else t + 2
		# Godot : faces avant dans le sens horaire, donc produit vectoriel inversé pour la normale sortante
		var fn: Vector3 = (verts[i2] - verts[i0]).cross(verts[i1] - verts[i0])
		somme[point[i0]] += fn
		somme[point[i1]] += fn
		somme[point[i2]] += fn
	var lisses: PackedVector3Array = PackedVector3Array()
	lisses.resize(verts.size())
	for i: int in range(verts.size()):
		lisses[i] = somme[point[i]].normalized()
	return lisses


## Remplace les matériaux d’un modèle importé par du toon (+ contour). `balancement` : voir `balancer`.
static func habiller(racine: Node, contour: bool = true, epaisseur_px: float = 3.5, teinte: Color = Color.WHITE, balancement: float = 0.0) -> void:
	for n: Node in racine.find_children("*", "MeshInstance3D", true, false):
		var mi: MeshInstance3D = n as MeshInstance3D
		if mi.mesh == null:
			continue
		var src: Mesh = mi.mesh
		# Les instances d’un même modèle partagent un seul maillage habillé (et ses matériaux) :
		# habiller coûte une copie des sommets et un envoi au GPU, inutiles à répéter.
		var cle: String = "%d|%s|%.2f|%s|%.3f" % [src.get_instance_id(), str(contour and contours_actifs), epaisseur_px, teinte.to_html(), balancement]
		if _cache_habille.has(cle):
			mi.mesh = _cache_habille[cle]
			mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
			continue
		var cible: Mesh = src
		if contour and contours_actifs:
			cible = avec_normales_lissees(src)
		var nouveau: ArrayMesh = ArrayMesh.new()
		var copies: Array = []
		for s: int in range(cible.get_surface_count()):
			var mat: Material = src.surface_get_material(s)
			var couleur: Color = Color.WHITE
			var tex: Texture2D = null
			var sommet: bool = false
			if mat is BaseMaterial3D:
				couleur = MATIERES.get(mat.resource_name, (mat as BaseMaterial3D).albedo_color.srgb_to_linear())
				tex = (mat as BaseMaterial3D).albedo_texture
				sommet = (mat as BaseMaterial3D).vertex_color_use_as_albedo
			var arr: Array = tableaux(cible, s)
			copies.append(arr)
			var fmt: int = FORMAT_LISSE if contour and contours_actifs else 0
			nouveau.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr, [], {}, fmt)
			var tm: ShaderMaterial = toon(couleur * teinte, contour, tex, epaisseur_px)
			tm.set_shader_parameter("couleur_sommet", sommet)
			if balancement > 0.0:
				balancer(tm, balancement)
			nouveau.surface_set_material(s, tm)
		_cache_habille[cle] = nouveau
		if _garder_copies:
			_cache_tableaux[nouveau.get_instance_id()] = copies
			_cache_normales[nouveau.get_instance_id()] = _cache_normales.get(cible.get_instance_id(), [])
		mi.mesh = nouveau
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON


## Instancie un modèle .glb habillé en toon.
static func modele(chemin: String, contour: bool = true, epaisseur_px: float = 3.5, teinte: Color = Color.WHITE, balancement: float = 0.0) -> Node3D:
	var ps: PackedScene = _cache_scenes.get(chemin)
	if ps == null:
		ps = load(chemin)
		_cache_scenes[chemin] = ps
	var inst: Node3D = ps.instantiate()
	habiller(inst, contour, epaisseur_px, teinte, balancement)
	if chemin.get_file().begins_with("case_"):    # au ras du sol : les cases reçoivent les ombres peintes
		for n: Node in inst.find_children("*", "MeshInstance3D", true, false):
			OmbresPeintes.recevoir(n as MeshInstance3D)
	return inst


## Maillage primitif avec contour : renvoie un MeshInstance3D toon.
static func primitive(mesh: Mesh, couleur: Color, contour: bool = true, epaisseur_px: float = 4.0) -> MeshInstance3D:
	var mi: MeshInstance3D = MeshInstance3D.new()
	mi.mesh = avec_normales_lissees(mesh) if (contour and contours_actifs) else mesh
	mi.material_override = toon(couleur, contour, null, epaisseur_px)
	return mi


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
