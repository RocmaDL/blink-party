class_name Regroupeur
extends RefCounted
## Fond le décor immobile (serres, arbres, rochers, plantes) en quelques grands maillages, un par carré de terrain :
## le navigateur dessine une dizaine d’objets au lieu de plus de cent. L’image est la même. Le trait des contours est un
## nœud à part, qui ne porte pas d’ombre : la qualité basse le cache sans toucher aux matériaux.
##
## Restent tels quels : ce qui bouge déjà (`relever` puis `mobiles`), ce qui n’est pas en ombrage toon coloré par sommet,
## les objets nommés « Station_… » (les scènes les montrent de près) et ceux du groupe « anime » (à y mettre si un script
## doit les faire bouger, les cacher ou les recolorer plus tard).

const COTE: float = 15.0
const GROUPE_ANIME: StringName = &"anime"
const PARAMS_NEUTRES: Dictionary = {"utiliser_tex": false, "sillons": false, "emission_force": 0.0}

static var _matieres: Dictionary = {}


## Place de chaque objet du décor à cet instant.
static func relever(racines: Array) -> Dictionary:
	var places: Dictionary = {}
	for r: Node in racines:
		for n: Node in r.find_children("*", "MeshInstance3D", true, false):
			places[n] = (n as MeshInstance3D).global_transform
	return places


## Images à laisser passer entre `relever` et `mobiles`.
const IMAGES_DE_GUET: int = 3


## Objets qui ont bougé depuis `relever` : pales du moulin, soucoupe, parabole. Comparaison exacte, exprès : ce qui est
## immobile garde sa place au bit près, et le départ très lent d’une animation se voit dès la première image.
static func mobiles(places: Dictionary) -> Dictionary:
	var res: Dictionary = {}
	for n: Variant in places:
		if is_instance_valid(n) and (n as MeshInstance3D).global_transform != (places[n] as Transform3D):
			res[n] = true
	return res


## Coroutine (voir `Tranches`). Renvoie le nombre d’objets fondus. Les originaux restent à leur place, cachés et sans
## maillage ; les maillages qu’ils portaient sont ajoutés à `remplaces` (voir `OutilsMesh.oublier_copies`). `a_part` : à laisser.
## Tous les quartiers d’un coup : un carré à cheval sur deux d’entre eux ne donne qu’un maillage.
static func fondre(racines: Array, parent: Node3D, remplaces: Dictionary = {}, a_part: Dictionary = {}, cote: float = COTE) -> int:
	var lots: Dictionary = {}
	for racine: Node in racines:
		for n: Node in racine.find_children("*", "MeshInstance3D", true, false):
			var mi: MeshInstance3D = n as MeshInstance3D
			var mat: ShaderMaterial = null if a_part.has(mi) else _matiere_fondable(mi, racine)
			if mat == null:
				continue
			var trait_px: float = 0.0
			if mat.next_pass is ShaderMaterial:
				trait_px = float((mat.next_pass as ShaderMaterial).get_shader_parameter("epaisseur_px"))
			var p: Vector3 = mi.global_position
			var cle: Array = [floori(p.x / cote), floori(p.z / cote), trait_px, mi.cast_shadow]
			(lots.get_or_add(cle, []) as Array).append(mi)
	var fondus: int = 0
	for cle: Array in lots:
		if (lots[cle] as Array).size() < 2:
			continue
		await Tranches.ceder(parent)
		_fondre_lot(lots[cle], cle, parent)
		for mi: MeshInstance3D in lots[cle]:
			remplaces[mi.mesh] = true
			mi.mesh = null    # sans le cacher : ses enfants (les pales sur leur mât) restent peut-être à part
		fondus += (lots[cle] as Array).size()
	return fondus


## Matériau de l’objet s’il peut être fondu avec ses voisins, sinon null.
static func _matiere_fondable(mi: MeshInstance3D, racine: Node) -> ShaderMaterial:
	if mi.mesh == null or not mi.is_inside_tree() or not mi.visible or mi.transparency > 0.0:
		return null
	var n: Node = mi
	while n != null and n != racine:
		if n.is_in_group(GROUPE_ANIME) or str(n.name).begins_with("Station_") or not (n as Node3D).visible:
			return null
		n = n.get_parent()
	var e: Vector3 = mi.global_basis.get_scale()
	if absf(e.x - e.y) > 0.01 or absf(e.x - e.z) > 0.01 or mi.global_basis.determinant() <= 0.0:
		return null
	var premiere: ShaderMaterial = null
	for s: int in range(mi.mesh.get_surface_count()):
		var mat: ShaderMaterial = mi.get_active_material(s) as ShaderMaterial
		if mat == null or mat.shader != OutilsMesh.TOON or mat.get_shader_parameter("couleur_sommet") != true:
			return null
		var teinte: Variant = mat.get_shader_parameter("albedo")
		if teinte != null and not (teinte as Color).is_equal_approx(Color.WHITE):
			return null
		for cle: String in PARAMS_NEUTRES:
			var v: Variant = mat.get_shader_parameter(cle)
			if v != null and v != PARAMS_NEUTRES[cle]:
				return null
		if mat.next_pass != null and OutilsMesh.normales_lissees(mi.mesh, s).is_empty():
			return null
		premiere = mat if premiere == null else premiere
	return premiere


static func _fondre_lot(objets: Array, cle: Array, parent: Node3D) -> void:
	var trait_px: float = cle[2]
	var verts: PackedVector3Array = PackedVector3Array()
	var normales: PackedVector3Array = PackedVector3Array()
	var lisses: PackedVector3Array = PackedVector3Array()
	var couleurs: PackedColorArray = PackedColorArray()
	var pieds: PackedVector2Array = PackedVector2Array()
	var amplitudes: PackedVector2Array = PackedVector2Array()
	var index: PackedInt32Array = PackedInt32Array()
	for mi: MeshInstance3D in objets:
		var t: Transform3D = mi.global_transform
		var tn: Transform3D = Transform3D(t.basis.orthonormalized(), Vector3.ZERO)
		for s: int in range(mi.mesh.get_surface_count()):
			var arr: Array = OutilsMesh.tableaux(mi.mesh, s)
			var base: int = verts.size()
			var v: PackedVector3Array = arr[Mesh.ARRAY_VERTEX]
			verts.append_array(t * v)
			normales.append_array(tn * (arr[Mesh.ARRAY_NORMAL] as PackedVector3Array))
			couleurs.append_array(arr[Mesh.ARRAY_COLOR])
			if trait_px > 0.0:
				lisses.append_array(tn * OutilsMesh.normales_lissees(mi.mesh, s))
			# pied et amplitude du vent, les mêmes pour tous les sommets de l’objet
			var vent: Variant = (mi.get_active_material(s) as ShaderMaterial).get_shader_parameter("balancement")
			var bloc: PackedVector2Array = PackedVector2Array()
			bloc.resize(v.size())
			bloc.fill(Vector2(t.origin.x, t.origin.z))
			pieds.append_array(bloc)
			bloc.fill(Vector2(t.origin.y, float(vent) if vent != null else 0.0))
			amplitudes.append_array(bloc)
			if arr[Mesh.ARRAY_INDEX] == null:
				index.append_array(PackedInt32Array(range(base, base + v.size())))
			else:
				for i: int in (arr[Mesh.ARRAY_INDEX] as PackedInt32Array):
					index.append(base + i)
	var donnees: Array = []
	donnees.resize(Mesh.ARRAY_MAX)
	donnees[Mesh.ARRAY_VERTEX] = verts
	donnees[Mesh.ARRAY_NORMAL] = normales
	donnees[Mesh.ARRAY_COLOR] = couleurs
	donnees[Mesh.ARRAY_TEX_UV] = pieds
	donnees[Mesh.ARRAY_TEX_UV2] = amplitudes
	donnees[Mesh.ARRAY_INDEX] = index
	var format: int = 0
	if trait_px > 0.0:
		donnees[Mesh.ARRAY_CUSTOM0] = lisses.to_byte_array().to_float32_array()
		format = OutilsMesh.FORMAT_LISSE
	var maillage: ArrayMesh = ArrayMesh.new()
	maillage.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, donnees, [], {}, format)
	var nom: String = "Fondu_%d_%d" % [int(cle[0]), int(cle[1])]
	_poser(maillage, _matiere(0.0), int(cle[3]), nom, parent)
	if trait_px > 0.0:
		var contour: MeshInstance3D = _poser(maillage, _matiere(trait_px), GeometryInstance3D.SHADOW_CASTING_SETTING_OFF, nom + "_trait", parent)
		contour.add_to_group(&"contours_decor")


static func _poser(maillage: Mesh, matiere: Material, ombre: int, nom: String, parent: Node3D) -> MeshInstance3D:
	var mi: MeshInstance3D = MeshInstance3D.new()
	mi.name = nom
	mi.mesh = maillage
	mi.material_override = matiere
	mi.cast_shadow = ombre as GeometryInstance3D.ShadowCastingSetting
	parent.add_child(mi)
	mi.global_transform = Transform3D.IDENTITY
	return mi


## Épaisseur 0 : l’ombrage ; sinon, le trait seul.
static func _matiere(trait_px: float) -> ShaderMaterial:
	if not _matieres.has(trait_px):
		var m: ShaderMaterial = OutilsMesh.toon(Color.WHITE, false) if trait_px <= 0.0 else OutilsMesh.materiau_contour(trait_px)
		if trait_px <= 0.0:
			m.set_shader_parameter("couleur_sommet", true)
		m.set_shader_parameter("vent_par_sommet", true)
		_matieres[trait_px] = m
	return _matieres[trait_px]
