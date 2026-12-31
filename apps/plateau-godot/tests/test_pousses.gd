extends GutTest
## La Pousse qui grandit : trois modèles de plus en plus gros, à la couleur du propriétaire, posés comme le serveur les donne.
## Et la démonstration, avec les mêmes stades, péages et limites que lui.

const LEA: Color = Color("FF7A5C")
const TOM: Color = Color("4FC3F7")

var plateau: Plateau


func before_all() -> void:
	plateau = Plateau.new()
	plateau.id_plateau = "potager"
	add_child(plateau)
	if not plateau.complet:
		await wait_for_signal(plateau.construit, 120.0)


func after_all() -> void:
	plateau.free()


func _plante(cid: String) -> Node3D:
	return plateau.pousses.plantees.get(cid) as Node3D


func _boite(n: Node3D) -> AABB:
	var res: AABB = AABB()
	for m: Node in n.find_children("*", "MeshInstance3D", true, false):
		var b: AABB = (m as MeshInstance3D).get_aabb()
		res = b if res.size == Vector3.ZERO else res.merge(b)
	return res


func test_chaque_stade_a_sa_taille() -> void:
	plateau.poser_pousses([1, 2, 3].map(func(s: int) -> Dictionary: return {"caseId": ["P01", "P03", "P04"][s - 1], "couleur": LEA, "stade": s}))
	var hauteurs: Array = ["P01", "P03", "P04"].map(func(c: String) -> float: return _boite(_plante(c)).end.y)
	assert_gt(hauteurs[1], hauteurs[0] * 1.4, "la pousse dépasse nettement le semis : %s" % str(hauteurs))
	assert_gt(hauteurs[2], hauteurs[1] * 1.1, "la citrouille dépasse la pousse : %s" % str(hauteurs))
	var citrouille: AABB = _boite(_plante("P04"))
	assert_gt(citrouille.size.x * citrouille.size.y, 2.0 * _boite(_plante("P01")).size.x * hauteurs[0], "elle prend bien plus de place à l’écran")
	assert_lt(maxf(citrouille.size.x, citrouille.size.z) * 0.5, 0.75, "sans mordre sur la case, dont le bord est à 0,5 m de son pied")


func test_elle_grandit_sur_place_et_seules_les_autres_ne_bougent_pas() -> void:
	plateau.poser_pousses([])
	plateau.planter_pousse("P01", LEA, false, Pousses.stade_neuf(plateau.donnees))
	plateau.planter_pousse("P03", TOM, false, 3)
	assert_eq(int(_plante("P01").get_meta("stade")), 1, "on plante un semis")
	var semis: Node3D = _plante("P01")
	var citrouille: Node3D = _plante("P03")
	var ou: Vector3 = semis.position
	plateau.poser_pousses([{"caseId": "P01", "couleur": LEA, "stade": 1}, {"caseId": "P03", "couleur": TOM, "stade": 3}], true)
	assert_same(_plante("P01"), semis, "même âge : rien ne bouge")
	plateau.poser_pousses([{"caseId": "P01", "couleur": LEA, "stade": 2.0}, {"caseId": "P03", "couleur": TOM, "stade": 3.0}], true)
	assert_same(_plante("P03"), citrouille)
	assert_eq(int(_plante("P01").get_meta("stade")), 2)
	assert_eq(_plante("P01").position, ou)
	assert_lt(_plante("P01").scale.x, 1.0, "elle gonfle sous nos yeux")
	await wait_seconds(Pousses.DUREE_CROISSANCE + 0.2)
	assert_almost_eq(_plante("P01").scale.x, 1.0, 0.001)
	# une télé rechargée la montre à sa taille, sans rien jouer
	plateau.poser_pousses([{"caseId": "P01", "couleur": LEA, "stade": 3}])
	assert_almost_eq(_plante("P01").scale.x, 1.0, 0.001)
	assert_eq(plateau.pousses.plantees.size(), 1)


func test_un_etat_sans_stade_montre_la_pousse_d_avant() -> void:
	plateau.poser_pousses([{"caseId": "P01", "couleur": LEA}])
	assert_eq(int(_plante("P01").get_meta("stade")), 2)


func test_la_demonstration_suit_les_regles_du_serveur() -> void:
	var demo: DemoPartie = _demo(plateau.donnees, 8)
	demo.tours_total = 12
	demo.tour = 2
	DemoAttractions.planter(demo, demo.joueur("j2"), "P01")
	for attendu: Array in [[2, 1, 3], [3, 2, 5], [4, 3, 8], [9, 3, 8], [11, 3, 16]]:
		demo.tour = attendu[0]
		assert_eq(DemoAttractions.pousses_publiques(demo), [{"caseId": "P01", "joueurId": "j2", "stade": attendu[1], "peage": attendu[2]}], "tour %d" % attendu[0])
	demo.tour = 5
	DemoAttractions.planter(demo, demo.joueur("j2"), "P03")
	assert_eq(demo.pousses.map(func(p: Dictionary) -> String: return p["caseId"]), ["P03"], "à huit, une seule Pousse chacun")
	assert_eq(DemoAttractions.pousses_publiques(demo)[0]["peage"], 3)


func test_sur_l_ancien_plateau_rien_ne_grandit() -> void:
	var ancien: DonneesPlateau = DonneesPlateau.charger("res://donnees/potager-saturne.json")
	var demo: DemoPartie = _demo(ancien, 8)
	demo.tours_total = 12
	assert_eq(Pousses.stade_neuf(ancien), 2)
	demo.tour = 1
	for cid: String in ["P01", "P05"]:
		DemoAttractions.planter(demo, demo.joueur("j2"), cid)
	demo.tour = 6
	assert_eq(DemoAttractions.pousses_publiques(demo), [{"caseId": "P01", "joueurId": "j2", "stade": 2, "peage": 5}, {"caseId": "P05", "joueurId": "j2", "stade": 2, "peage": 5}])


func _demo(d: DonneesPlateau, nb: int) -> DemoPartie:
	var demo: DemoPartie = DemoPartie.new()
	autofree(demo)
	demo.preparer(d, nb)
	return demo
