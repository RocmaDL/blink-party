extends GutTest
## Les bâches couvrent vraiment ce qu’elles couvrent : aucun sommet de la boutique ni de l’attraction ne dépasse de la toile. Une seule
## exception, voulue : l’enseigne des échoppes de Port-Brume.

const PLATEAUX: Array[String] = ["potager", "port-brume", "potager-saturne"]
## Sous cette hauteur (m), le pied s’enfonce dans le sol.
const PIED: float = 0.03
## L’enseigne d’une échoppe et ses montants, autour de l’ancre `Enseigne` (m) : demi-largeur, et ce qui descend sous l’ancre.
const DEMI_ENSEIGNE: float = 0.64
const SOUS_ENSEIGNE: float = 0.80


func _plateau(id: String) -> Plateau:
	var vue: SubViewport = SubViewport.new()
	vue.size = Vector2i(ZoneEcran.TAILLE_REF)
	vue.own_world_3d = true
	add_child_autofree(vue)
	var p: Plateau = Plateau.new()
	p.id_plateau = id
	vue.add_child(p)
	if not p.complet:
		await wait_for_signal(p.construit, 120.0)
	return p


## Ce que les bâches doivent cacher : les boutiques et les attractions dont le palier n’est pas arrivé.
func _couverts(p: Plateau) -> Array[Node3D]:
	var res: Array[Node3D] = []
	for n: Node in p.find_children("Station_*", "Node3D", true, false):
		if n.get_parent() is Quartier:
			res.append(n as Node3D)
	for q: Quartier in p.quartiers.values():
		for id: String in q.attractions:
			if Attractions.CASES.has(id) and Evolution.ouverture_de(str(Attractions.CASES[id]), p.donnees) != "":
				res.append(q.attractions[id])
	return res


## Les toiles posées : { maillage, inverse de sa place }. Un point est dessous si quelque chose le surplombe.
func _toiles(p: Plateau) -> Array[Dictionary]:
	var res: Array[Dictionary] = []
	for m: Node in p.baches.find_children("*", "MeshInstance3D", true, false):
		var mi: MeshInstance3D = m as MeshInstance3D
		if not mi.is_queued_for_deletion():
			res.append({"mi": mi, "triangles": mi.mesh.generate_triangle_mesh(), "vers": mi.global_transform.affine_inverse()})
	return res


func _couvert(point: Vector3, toiles: Array[Dictionary]) -> bool:
	return toiles.any(func(t: Dictionary) -> bool: return not (t["triangles"] as TriangleMesh).intersect_ray((t["vers"] as Transform3D) * point, Vector3.UP).is_empty())


func test_rien_ne_depasse(id: String = use_parameters(PLATEAUX)) -> void:
	var p: Plateau = await _plateau(id)
	p.montrer_nouveautes([])
	var toiles: Array[Dictionary] = _toiles(p)
	var couverts: Array[Node3D] = _couverts(p)
	assert_gt(couverts.size(), 1, "%s : boutiques et attractions" % id)
	for n: Node3D in couverts:
		var enseigne: Node3D = n.find_child("Enseigne", true, false) as Node3D
		var dehors: PackedStringArray = []
		var vus: Dictionary = {}
		for m: Node in n.find_children("*", "MeshInstance3D", true, false):
			var mi: MeshInstance3D = m as MeshInstance3D
			for s: int in range(mi.mesh.get_surface_count()):
				for v: Vector3 in (mi.mesh.surface_get_arrays(s)[Mesh.ARRAY_VERTEX] as PackedVector3Array):
					var point: Vector3 = mi.global_transform * v
					var ici: Vector3 = (point - n.global_position) * n.global_basis.orthonormalized()    # dans son repère, en mètres
					if ici.y < PIED or vus.has(ici.snappedf(0.01)):
						continue
					vus[ici.snappedf(0.01)] = true
					if enseigne != null:
						var e: Vector3 = (enseigne.global_position - n.global_position) * n.global_basis.orthonormalized()
						if absf(ici.x - e.x) < DEMI_ENSEIGNE and ici.y > e.y - SOUS_ENSEIGNE:
							continue
					if not _couvert(point, toiles):
						dehors.append(str(ici.snappedf(0.01)))
		gut.p("%s, %s : %d sommets, %d dehors" % [id, n.name, vus.size(), dehors.size()])
		assert_eq(dehors.size(), 0, "%s, %s dépasse en %s" % [id, n.name, ", ".join(dehors.slice(0, 6))])
		if enseigne != null:
			assert_false(_couvert(enseigne.global_position, toiles), "%s : l’enseigne se voit au-dessus de la toile" % n.name)
	assert_push_warning_count(0, "%s : tout a trouvé sa place, aucun avertissement au démarrage" % id)


## À Port-Brume, la toile a la couleur de `DESIGN.md`, sans une matière de plus ; ailleurs, celle du modèle.
func test_couleur_de_la_toile(id: String = use_parameters(PLATEAUX)) -> void:
	var p: Plateau = await _plateau(id)
	p.montrer_nouveautes([])
	var voulue: Color = Color("2B7A75") if id == "port-brume" else Color("6D78C8")
	for t: Dictionary in _toiles(p).slice(0, 1):    # toutes partagent le même maillage
		var mi: MeshInstance3D = t["mi"]
		assert_eq(mi.material_override, Quartier.matiere(true), "la matière de tout le décor")
		var arr: Array = mi.mesh.surface_get_arrays(0)
		var pire: float = 0.0
		var teintes: PackedColorArray = arr[Mesh.ARRAY_COLOR]
		var claire: Color = Color.BLACK
		var corde: int = 0
		for c: Color in teintes:
			if c.r > c.b:
				corde += 1
				continue
			claire = c if c.get_luminance() > claire.get_luminance() else claire
			pire = maxf(pire, absf(c.r / c.g - voulue.r / voulue.g))
		assert_gt(corde, 0, "la corde garde sa couleur")
		assert_lt(pire, 0.12, "%s : une seule teinte, plus ou moins sombre" % id)
		for k: int in range(3):
			assert_almost_eq(claire[k], voulue[k], 0.05, "%s : au clair, la couleur demandée" % id)


## Une bâche ne cache ni une case que l’on suit ni son pion. Port-Brume le vérifie déjà dans `test_decor_port.gd`.
func test_les_baches_ne_cachent_pas_les_cases(id: String = use_parameters(["potager", "potager-saturne"])) -> void:
	var p: Plateau = await _plateau(id)
	p.montrer_nouveautes([])
	var regards: Regards = Regards.new()
	await regards.preparer(p, p.baches)
	var proches: PackedStringArray = []
	var lointaines: PackedStringArray = []
	for g: Dictionary in regards.balayer(p.donnees.ordre_ids):
		var texte: String = "%s@%d voit %s cachée à %d %% par %s" % [g["suivie"], g["angle"], g["vue"], roundi(float(g["part"]) * 100.0), g["par"]]
		if Regards.est_proche(p.donnees, g):
			proches.append(texte)
		elif float(g["part"]) > Regards.PART_LOINTAINE:
			lointaines.append(texte)
	assert_eq(proches.size(), 0, "case suivie, voisine ou pion caché : %s" % "\n".join(proches))
	assert_eq(lointaines.size(), 0, "case de l’image cachée en grande partie : %s" % "\n".join(lointaines))
	regards.liberer()
