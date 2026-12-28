class_name ModelesPomme
extends RefCounted
## Les pièces de « Tout pour ma pomme » : `assets/modeles/pomme_<nom>.glb`. Ce qu’elles laissent dans les caches est noté chez
## `ModelesRoulette`, dont `oublier` vide tout à la fermeture : la table et le décor viennent de là.

const CHEMIN: String = "res://assets/modeles/pomme_%s.glb"
## Sans contour : petites pièces, jusqu’à huit fois à l’image, que leur forme suffit à lire.
const SANS_CONTOUR: PackedStringArray = ["ressort", "chocolat_1", "chocolat_2", "chocolat_3", "tas_1", "tas_2", "tas_3"]


static func piece(nom: String) -> Node3D:
	var n: Node3D = (load(CHEMIN % nom) as PackedScene).instantiate() as Node3D
	ModelesRoulette.habiller(n, 0.0 if SANS_CONTOUR.has(nom) else 3.5)
	return n


## Le plateau tournant de la roulette sans sa flèche corail, qui ne désigne personne ici.
static func plateau_tournant() -> Node3D:
	var n: Node3D = (load("res://assets/modeles/roulette_anneau.glb") as PackedScene).instantiate() as Node3D
	for mi: Node in n.find_children("*", "MeshInstance3D", true, false):
		(mi as MeshInstance3D).mesh = _sans_fleche((mi as MeshInstance3D).mesh)
	ModelesRoulette.habiller(n)
	return n


static func _sans_fleche(source: Mesh) -> ArrayMesh:
	var res: ArrayMesh = ArrayMesh.new()
	for s: int in range(source.get_surface_count()):
		var tab: Array = source.surface_get_arrays(s)
		var points: PackedVector3Array = tab[Mesh.ARRAY_VERTEX]
		var teintes: PackedColorArray = tab[Mesh.ARRAY_COLOR]
		var index: PackedInt32Array = tab[Mesh.ARRAY_INDEX]
		var gardes: PackedInt32Array = PackedInt32Array()
		for k: int in range(0, index.size(), 3):
			var fleche: bool = true
			for j: int in range(3):
				var p: Vector3 = points[index[k + j]]
				fleche = fleche and absf(p.x) < 0.35 and p.z > 1.13 and p.z < 1.63 and p.y > 0.12 and teintes[index[k + j]].r > teintes[index[k + j]].b
			if not fleche:
				gardes.append_array([index[k], index[k + 1], index[k + 2]])
		tab[Mesh.ARRAY_INDEX] = gardes
		res.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, tab)
		res.surface_set_material(s, source.surface_get_material(s))
	return res


## Une part de table à part : de l’angle `a` à l’angle `b`, sur la table puis sur le plateau tournant, cernée de nuit comme tout le
## reste. Elle dit qui joue ensemble. Deux surfaces : le trait, puis la part.
static func secteur(a: float, b: float, large: float, teinte: Color) -> MeshInstance3D:
	var mi: MeshInstance3D = MeshInstance3D.new()
	mi.mesh = _part(a - 0.012, b + 0.012, large, 0.05, 0.0, _part(a + 0.004, b - 0.004, large, 0.0, 0.006, null))
	for s: int in range(2):
		var m: StandardMaterial3D = StandardMaterial3D.new()
		m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		m.cull_mode = BaseMaterial3D.CULL_DISABLED
		m.render_priority = 1 - s
		m.albedo_color = Color(teinte if s == 0 else ModelesRoulette.NUIT, 0.0)
		mi.set_surface_override_material(s, m)
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	return mi


static func _part(a: float, b: float, large: float, bord: float, haut: float, suite: ArrayMesh) -> ArrayMesh:
	var st: SurfaceTool = SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for bande: Vector3 in [Vector3(0.45, 1.62, RegiePomme.HAUT_PLATEAU - 0.03), Vector3(2.42, 4.02, RegieRoulette.HAUT_TABLE + 0.012)]:
		for k: int in range(14):
			var u: Vector3 = RegieRoulette.direction(lerpf(a, b, k / 14.0)) * large
			var v: Vector3 = RegieRoulette.direction(lerpf(a, b, (k + 1) / 14.0)) * large
			var h: Vector3 = Vector3(0, bande.z + haut, 0)
			for p: Vector3 in [u * (bande.x - bord) + h, u * (bande.y + bord) + h, v * (bande.y + bord) + h, u * (bande.x - bord) + h, v * (bande.y + bord) + h, v * (bande.x - bord) + h]:
				st.set_normal(Vector3.UP)
				st.add_vertex(p)
	return st.commit(suite)


## Pièce dont le liseré prend la couleur du joueur.
static func piece_peinte(nom: String, couleur: Color) -> Node3D:
	var peints: int = Astres._peints.size()
	var habilles: int = OutilsMesh._cache_habille.size()
	var n: Node3D = Astres.modele_peint(CHEMIN % nom, couleur)
	ModelesRoulette._peints.append_array(Astres._peints.keys().slice(peints))
	ModelesRoulette._habilles.append_array(OutilsMesh._cache_habille.keys().slice(habilles))
	return n
