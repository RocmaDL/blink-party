extends GutTest

const QuaiSceneScript = preload("res://scripts/lobby/quai.gd")
const PlacesQuaiScript = preload("res://scripts/lobby/places_quai.gd")


func test_attribution_stable_par_id() -> void:
	var ids: Array[String] = ["a", "b", "c"]
	var premieres: Dictionary = PlacesQuaiScript.reconcilier(ids, {})
	var ensuite: Array[String] = ["c", "a", "b", "d"]
	var secondes: Dictionary = PlacesQuaiScript.reconcilier(ensuite, premieres)
	assert_eq(secondes["a"], premieres["a"])
	assert_eq(secondes["b"], premieres["b"])
	assert_eq(secondes["c"], premieres["c"])
	assert_eq(secondes["d"], 3)


func test_nouvel_id_une_seule_arrivee() -> void:
	var avant: Array[String] = ["a", "b"]
	var apres: Array[String] = ["a", "b", "c"]
	var arrivees: Array[String] = PlacesQuaiScript.nouveaux_ids(avant, apres)
	assert_eq(arrivees, ["c"])
	assert_true(PlacesQuaiScript.nouveaux_ids(apres, apres).is_empty())
	var quai: QuaiSceneScript = _nouveau_quai()
	quai.actualiser([_joueur("a")], "")
	quai.actualiser([_joueur("a"), _joueur("b")], "")
	assert_true((quai.pions["b"] as Pion).position.y > QuaiSceneScript.POSITIONS[1].y)
	var etiquettes: Array[Node] = (quai.pions["b"] as Pion).find_children("*", "Label3D", true, false)
	assert_false((etiquettes[0] as Label3D).visible)


func test_depart_libere_l_emplacement_sans_decaler() -> void:
	var avant: Array[String] = ["a", "b", "c"]
	var places_avant: Dictionary = PlacesQuaiScript.reconcilier(avant, {})
	var apres: Array[String] = ["a", "c", "d"]
	var places_apres: Dictionary = PlacesQuaiScript.reconcilier(apres, places_avant)
	assert_eq(places_apres["a"], places_avant["a"])
	assert_eq(places_apres["c"], places_avant["c"])
	assert_eq(places_apres["d"], places_avant["b"])


func test_premier_etat_sans_animation() -> void:
	var aucun: Array[String] = []
	assert_false(PlacesQuaiScript.doit_animer_arrivee(true, aucun, "a"))
	assert_true(PlacesQuaiScript.doit_animer_arrivee(false, aucun, "a"))
	var quai: QuaiSceneScript = _nouveau_quai()
	quai.actualiser([_joueur("a")], "")
	var pion: Pion = quai.pions["a"]
	assert_almost_eq(pion.position.y, quai._position_place(0).y, 0.001)
	var etiquettes: Array[Node] = pion.find_children("*", "Label3D", true, false)
	assert_true((etiquettes[0] as Label3D).visible)


func test_casquette_suit_le_capitaine() -> void:
	var quai: QuaiSceneScript = _nouveau_quai()
	var joueurs: Array = [_joueur("a"), _joueur("b")]
	quai.actualiser(joueurs, "a")
	assert_true((quai.casquettes["a"] as Node3D).visible)
	assert_false((quai.casquettes["b"] as Node3D).visible)
	quai.actualiser(joueurs, "b")
	assert_false((quai.casquettes["a"] as Node3D).visible)
	assert_true((quai.casquettes["b"] as Node3D).visible)


func test_deconnecte_a_40_pour_cent() -> void:
	var quai: QuaiSceneScript = _nouveau_quai()
	var joueur: Dictionary = _joueur("a")
	joueur["connecte"] = false
	quai.actualiser([joueur], "")
	var pion: Pion = quai.pions["a"]
	assert_almost_eq(pion.opacite, 0.4, 0.001)
	assert_true(pion.en_orbite)
	var etiquettes: Array[Node] = pion.find_children("*", "Label3D", true, false)
	assert_eq(etiquettes.size(), 1)
	assert_true((etiquettes[0] as Label3D).text.contains("en orbite"))


func test_changement_de_profil_reconfigure_le_pion() -> void:
	var quai: QuaiSceneScript = _nouveau_quai()
	quai.actualiser([_joueur("a")], "")
	var pion: Pion = quai.pions["a"]
	var corps_avant: Node3D = pion._corps
	assert_eq(pion.astre, "anneau")
	var change: Dictionary = _joueur("a")
	change["astre"] = "soleil"
	change["couleur"] = "lagon"
	change["pseudo"] = "Nouveau"
	quai.actualiser([change], "")
	assert_same(quai.pions["a"], pion)
	assert_eq(pion.astre, "soleil")
	assert_eq(pion.couleur, QuaiSceneScript.COULEURS["lagon"])
	assert_ne(pion._corps, corps_avant)
	assert_almost_eq(pion._corps.scale.x, pion._corps.scale.y * QuaiSceneScript.ECHELLE_CORPS_HORIZONTAL, 0.001)
	var etiquettes: Array[Node] = pion.find_children("*", "Label3D", true, false)
	assert_eq((etiquettes[0] as Label3D).text, "Nouveau")
	var anneau: MeshInstance3D = quai.anneaux[int(quai.positions["a"])]
	var teinte: Color = (anneau.material_override as ShaderMaterial).get_shader_parameter("albedo")
	assert_eq(teinte, QuaiSceneScript.COULEURS["lagon"])
	var pastille: MeshInstance3D = quai.pastilles["a"]
	var fond: Color = (pastille.material_override as StandardMaterial3D).albedo_color
	assert_eq(fond, QuaiSceneScript.COULEURS["lagon"])
	assert_eq(quai.pions.size(), 1)
	# les anciens corps remplacés par `reconfigurer` sont libérés au prochain passage : on le laisse venir
	await wait_process_frames(2)


func test_pastilles_au_dessus_de_la_tete_sans_chevauchement() -> void:
	var quai: QuaiSceneScript = _nouveau_quai()
	var joueurs: Array = []
	for i: int in range(8):
		var j: Dictionary = _joueur("j%d" % i)
		j["pseudo"] = "Maximilienne"
		joueurs.append(j)
	quai.actualiser(joueurs, "j0")
	var hauteurs: Array[float] = []
	for id: String in quai.pastilles:
		var pion: Pion = quai.pions[id]
		hauteurs.append(pion._etiquette.position.y)
		assert_true(pion._etiquette.position.y >= QuaiSceneScript.TETE_MIN)
	for h: float in hauteurs:
		assert_almost_eq(h, hauteurs[0], 0.01)
	assert_eq(quai.pions.size(), 8)


func test_phase_suivante_masque_le_quai() -> void:
	var quai: QuaiSceneScript = _nouveau_quai()
	quai.visible = true
	quai.afficher_phase("ordre_passage")
	await get_tree().create_timer(0.24).timeout
	assert_false(quai.visible)


func _nouveau_quai() -> QuaiSceneScript:
	var quai: QuaiSceneScript = load("res://scenes/lobby/Quai.tscn").instantiate() as QuaiSceneScript
	add_child_autofree(quai)
	return quai


func _joueur(id: String) -> Dictionary:
	return {
		"id": id, "pseudo": "Joueur%s" % id, "astre": "anneau", "couleur": "tomate",
		"connecte": true,
	}
