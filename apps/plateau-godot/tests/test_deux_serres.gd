extends GutTest
## Le petit Potager a deux Serres : on achète à celle de sa case, jamais à l’autre bout de l’île.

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


func test_chaque_case_serre_a_la_sienne() -> void:
	var vues: Array[Node3D] = []
	for cid: String in ["P02", "P12"]:
		var place: Vector3 = plateau.donnees.position_case(cid)
		var serre: Node3D = plateau.ancre_attraction("serre", place)
		assert_not_null(serre, cid)
		assert_lt(serre.global_position.distance_to(place), 9.0, "%s : la Serre d’à côté" % cid)
		vues.append(serre)
	assert_ne(vues[0], vues[1], "deux Serres différentes")


func test_le_joueur_va_a_la_serre_de_sa_case() -> void:
	var joueur: String = str(plateau.pions.keys()[0]) if not plateau.pions.is_empty() else ""
	assert_ne(joueur, "", "un pion sur le plateau")
	if joueur == "":
		return
	var pion: Pion = plateau.pions[joueur]
	for cid: String in ["P02", "P12"]:
		pion.case_id = cid
		assert_eq(plateau.attraction_du_joueur("serre", joueur), plateau.ancre_attraction("serre", plateau.donnees.position_case(cid)), cid)


## Le Blink revient partout, et son œil monte quand quelqu’un est sur sa case : pendant l’achat, il ne passe jamais devant le client.
func test_le_blink_ne_passe_pas_devant_le_client() -> void:
	var joueur: String = str(plateau.pions.keys()[0])
	var pion: Pion = plateau.pions[joueur]
	var camera: Camera3D = plateau.camera
	for cid: String in ["P02", "P12"]:
		pion.case_id = cid
		SceneAttraction.cadrer(plateau, "serre", joueur, true)
		plateau.camera.snap()
		var droite: Vector3 = camera.global_basis.x
		var place: Vector3 = SceneAttraction.place_du_joueur(plateau.attraction_du_joueur("serre", joueur), "serre")
		var client: Rect2 = _a_l_ecran([place - droite * 0.6, place + droite * 0.6, place + Vector3(0, Cadrage.HAUTEUR_PION, 0)])
		for b: String in plateau.donnees.emplacements_blink:
			var c: Vector3 = plateau.donnees.position_case(b)
			if camera.is_position_behind(c) or camera.global_position.distance_to(c) > camera.global_position.distance_to(place):
				continue
			var haut: Vector3 = Vector3(0, MarqueurBlink.HAUTEUR_OCCUPEE + 0.5, 0)
			var blink: Rect2 = _a_l_ecran([c - droite, c + droite, c + haut - droite * 0.6, c + haut + droite * 0.6])
			assert_false(blink.intersects(client), "Serre de %s : le Blink en %s passe devant le client" % [cid, b])
	assert_eq(SceneAttraction.place_du_joueur(plateau.ancre_attraction("serre", plateau.donnees.position_case("P02")), "serre"),
			plateau.ancre_attraction("serre", plateau.donnees.position_case("P02")).global_transform.orthonormalized() * Vector3(SceneAttraction.PLACES["serre"].x, 0.0, SceneAttraction.PLACES["serre"].y),
			"à la Serre de P02, la place habituelle")


func _a_l_ecran(points: Array[Vector3]) -> Rect2:
	var r: Rect2 = Rect2(plateau.camera.unproject_position(points[0]), Vector2.ZERO)
	for p: Vector3 in points:
		r = r.expand(plateau.camera.unproject_position(p))
	return r


func test_la_citrouille_geante_n_est_pas_derriere_une_serre() -> void:
	var pied: Vector3 = MarquesEvenement.pied_citrouille(plateau.donnees)
	var devant: int = 0
	for n: Node in plateau.find_children("Serre", "Node3D", true, false):
		var serre: Vector3 = (n as Node3D).global_position
		if serre.z - pied.z > SceneEvenement.DISTANCE_CITROUILLE:    # l’autre Serre est dans le dos de la caméra
			continue
		devant += 1
		assert_gt(absf(serre.x - pied.x), 6.0, "la Serre ne la cache pas")
	assert_eq(devant, 1, "une seule Serre dans l’image")
