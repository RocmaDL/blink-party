extends GutTest
## Le décor des quartiers et le ruban du chemin : rien sur les cases ni sur le chemin, rien devant une case.

const Occupation = preload("res://scripts/plateau/occupation.gd")
const Lumiere = preload("res://scripts/outils/lumiere.gd")

var donnees: DonneesPlateau
var terrain: Terrain
var occupation: Occupation


func before_all() -> void:
	donnees = DonneesPlateau.charger(ThemePlateau.pour("potager-saturne").fichier)
	terrain = Terrain.new()
	add_child(terrain)
	await terrain.construire(donnees)
	occupation = Occupation.new()
	await occupation.preparer(donnees, terrain, func(_c: String) -> float: return 0.0, 16.0, 50.0, Vector3(0, 1.2, 0.35))


func after_all() -> void:
	terrain.free()


func _au_sol() -> Array[String]:
	var res: Array[String] = []
	for cid: String in donnees.ordre_ids:
		if donnees.navette_de_case(cid) == 0:
			res.append(cid)
	return res


func test_une_case_n_est_jamais_une_place_libre() -> void:
	for cid: String in _au_sol():
		var p: Vector3 = donnees.position_case(cid)
		assert_false(occupation.libre(Vector2(p.x, p.z), 0.3), cid)


func test_une_place_prise_ne_l_est_pas_deux_fois() -> void:
	var o: Occupation = Occupation.new()
	assert_false(o.touche(Vector2(3, 3), 1.0))
	o.occuper(Vector2(3, 3), 1.0)
	assert_true(o.touche(Vector2(4.5, 3), 1.0), "deux disques de 1 m à 1,5 m se recouvrent")
	assert_false(o.touche(Vector2(5.5, 3), 1.0))
	assert_eq(o.nb_objets, 1)


func test_une_grande_reserve_couvre_tout_son_disque() -> void:
	var o: Occupation = Occupation.new()
	o.reserver(Vector2.ZERO, 4.2)
	for i: int in range(24):
		for r: float in [0.0, 1.5, 3.0, 3.9]:
			assert_true(o.touche(Vector2.from_angle(TAU * i / 24.0) * r, 0.3), "rayon %.1f, angle %d" % [r, i * 15])
	assert_eq(o.nb_objets, 0, "réserver n’est pas poser")


func test_un_objet_haut_devant_une_case_est_refuse_un_bas_accepte() -> void:
	var cid: String = _au_sol()[0]
	var p: Vector3 = donnees.position_case(cid)
	var devant: Vector2 = Vector2(p.x, p.z + 2.4)    # la caméra du test regarde depuis +Z
	assert_true(occupation.masque(devant, 0.8, p.y + 6.0))
	assert_false(occupation.masque(devant, 0.8, p.y - 1.0))
	assert_false(occupation.masque(Vector2(p.x, p.z - 40.0), 0.8, p.y + 6.0), "loin derrière la case")


func test_le_ruban_reste_sous_le_dessus_des_cases() -> void:
	var chemins: Chemins = Chemins.new()
	add_child_autofree(chemins)
	await chemins.construire(donnees, terrain)
	var sommets: PackedVector3Array = PackedVector3Array()
	var rubans: PackedStringArray = []
	for n: Node in chemins.get_children():
		if n is MeshInstance3D and (n as MeshInstance3D).visible:
			rubans.append(n.name)
			sommets.append_array((n as MeshInstance3D).mesh.surface_get_arrays(0)[Mesh.ARRAY_VERTEX])
	for attendu: String in ["Ruban", "Route_est", "Route_ouest"]:
		assert_has(rubans, attendu, "un maillage pour tout le chemin, et un par route du Tournesol")
	assert_gt(sommets.size(), 1000)
	for cid: String in _au_sol():
		var p: Vector3 = donnees.position_case(cid)
		var haut: float = -INF
		for s: Vector3 in sommets:
			if Vector2(s.x - p.x, s.z - p.z).length() < 0.85:
				haut = maxf(haut, s.y - p.y)
		assert_lt(haut, 0.20, "%s : le ruban dépasse de la case (dessus à 0,20 m)" % cid)


func test_la_lumiere_est_blanche_et_unitaire() -> void:
	# le ton clair doit rendre exactement la couleur demandée : ni teinte ni surexposition
	assert_eq(Lumiere.SOLEIL_COULEUR, Color.WHITE)
	assert_eq(Lumiere.SOLEIL_ENERGIE, 1.0)
