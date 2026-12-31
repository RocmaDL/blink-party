extends GutTest
## Le décor du petit Potager : on y plante. Les deux Serres sont les plus grandes bâtisses du tour, chaque case plantable a son bac à la
## place exacte de sa Pousse, et rien ne gêne ni le départ ni la roue des mini-jeux.

var plateau: Plateau
var vue: SubViewport


func before_all() -> void:
	vue = SubViewport.new()
	vue.size = Vector2i(ZoneEcran.TAILLE_REF)
	vue.own_world_3d = true
	add_child(vue)
	plateau = Plateau.new()
	plateau.id_plateau = "potager"
	vue.add_child(plateau)
	if not plateau.complet:
		await wait_for_signal(plateau.construit, 120.0)


func after_all() -> void:
	vue.free()


func _serres() -> Array[Node3D]:
	var res: Array[Node3D] = []
	for n: Node in plateau.find_children("Serre", "Node3D", true, false):
		res.append(n as Node3D)
	return res


## Boîte de tout ce qui est dessiné sous `n`, dans son repère.
func _boite(n: Node3D) -> AABB:
	var res: AABB = AABB()
	for m: Node in n.find_children("*", "MeshInstance3D", true, false):
		var b: AABB = n.global_transform.affine_inverse() * (m as MeshInstance3D).global_transform * (m as MeshInstance3D).get_aabb()
		res = b if res.size == Vector3.ZERO else res.merge(b)
	return res


func test_les_deux_serres_sont_les_plus_grandes_batisses() -> void:
	var serres: Array[Node3D] = _serres()
	assert_eq(serres.size(), 2, "une Serre par case Serre")
	for s: Node3D in serres:
		var ma_case: String = plateau.terrain.case_proche(Vector2(s.global_position.x, s.global_position.z))
		var pres: float = INF
		for cid: String in plateau.donnees.ordre_ids:
			if plateau.donnees.type_case(cid) == "serre":
				var c: Vector3 = plateau.donnees.position_case(cid)
				pres = minf(pres, Vector2(c.x - s.global_position.x, c.z - s.global_position.z).length())
		assert_between(pres, 2.2, 7.5, "la Serre près de %s est à %.1f m de sa case" % [ma_case, pres])
		var b: AABB = _boite(s)
		for st: Node in plateau.find_children("Station_*", "Node3D", true, false):
			var autre: AABB = _boite(st as Node3D)
			var echelle: float = (st as Node3D).scale.x
			assert_gt(b.size.x * b.size.y, autre.size.x * autre.size.y * echelle * echelle, "de face, elle est plus grande que %s" % st.name)


func test_le_depart_garde_sa_place() -> void:
	for s: Node3D in _serres():
		var demi: Vector2 = TerrainPotager.DEMI_TERRASSE
		for p: Vector3 in plateau.donnees.places_depart:
			var v: Vector3 = s.global_transform.affine_inverse() * p
			var ecart: float = (Vector2(absf(v.x), absf(v.z)) - demi).max(Vector2.ZERO).length()
			assert_gt(ecart, 2.4, "une terrasse à %.1f m d’un socle du départ" % ecart)


func test_un_bac_attend_chaque_pousse() -> void:
	var plantables: int = 0
	for cid: String in plateau.donnees.ordre_ids:
		var bac: Node3D = plateau.find_child("Lit_%s" % cid, true, false) as Node3D
		if not plateau.donnees.type_case(cid) in ["bleue", "rouge"]:
			assert_null(bac, "%s ne se plante pas" % cid)
			continue
		plantables += 1
		assert_not_null(bac, "%s n’a pas de bac" % cid)
		if bac != null:
			assert_lt(bac.position.distance_to(plateau.pousses.place(cid)), 0.05, "le bac de %s n’est pas sous sa Pousse" % cid)
	assert_gt(plantables, 10)


## Le résultat de la roue : la caméra descend au ras du jardin. Rien ne passe devant le personnage, et rien n’est collé à l’objectif.
func test_la_roue_voit_son_personnage() -> void:
	var scene: SceneRoue = SceneRoue.new()
	plateau.add_child(scene)
	scene.ouvrir(plateau, DemoRoue.etat("ca-va-sauter")["roueMiniJeu"], 2, 5.4)
	scene.set_process(false)
	scene.regler(scene.arret + 3.0)
	var oeil: Vector3 = scene._camera.global_position
	var pied: Vector3 = scene._heros.global_position
	var droite: Vector3 = scene._camera.global_basis.x
	var image: Array[Vector3] = []    # un rayon tous les dixièmes d’image
	for i: int in range(11):
		for k: int in range(11):
			image.append(scene._camera.project_ray_normal(ZoneEcran.TAILLE_REF * Vector2(i, k) / 10.0))
	scene.free()
	var regards: Regards = Regards.new()
	await regards.preparer(plateau)
	var espace: PhysicsDirectSpaceState3D = plateau.get_world_3d().direct_space_state
	var genes: PackedStringArray = []
	for haut: float in [0.7, 1.6, 2.6, 3.6]:
		for cote: float in [-1.5, -0.75, 0.0, 0.75, 1.5]:
			var r: PhysicsRayQueryParameters3D = PhysicsRayQueryParameters3D.create(oeil, pied + Vector3(0, haut, 0) + droite * cote)
			r.hit_back_faces = true
			var touche: Dictionary = espace.intersect_ray(r)
			if not touche.is_empty():
				genes.append("%.1f m de haut, %.1f m de côté : obstacle à %.1f m de l’objectif" % [haut, cote, oeil.distance_to(touche["position"])])
	assert_eq(genes.size(), 0, "\n".join(genes))
	var plus_pres: float = INF
	for vers: Vector3 in image:
		var touche: Dictionary = espace.intersect_ray(PhysicsRayQueryParameters3D.create(oeil, oeil + vers * 30.0))
		if not touche.is_empty():
			plus_pres = minf(plus_pres, oeil.distance_to(touche["position"]))
	assert_gt(plus_pres, 1.5, "un objet collé à l’objectif, à %.1f m" % plus_pres)
	regards.liberer()
	await wait_physics_frames(1)
