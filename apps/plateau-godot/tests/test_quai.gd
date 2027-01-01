extends GutTest

const QuaiSceneScript = preload("res://scripts/lobby/quai.gd")
const PlacesQuaiScript = preload("res://scripts/lobby/places_quai.gd")
const NomsQuaiScript = preload("res://scripts/lobby/noms_quai.gd")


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
	assert_false(quai.noms.noms.has("b"), "le nom attend que le pion touche le sol")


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
	assert_eq(float(quai.noms.noms["a"]["echelle"]), 1.0, "le nom est là tout de suite")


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
	assert_true(bool(quai.noms.noms["a"]["orbite"]), "un téléphone barré au-dessus du nom")
	assert_eq((quai.noms.rects["a"] as Rect2).size.y, NomsQuaiScript.HAUTEUR_DEUX_LIGNES)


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
	assert_almost_eq(pion._corps.scale.x, pion._corps.scale.y, 0.001, "un astre n’est jamais étiré")
	assert_eq(quai.noms.noms["a"]["texte"], "Nouveau")
	var anneau: MeshInstance3D = quai.anneaux[int(quai.positions["a"])]
	var teinte: Color = (anneau.material_override as ShaderMaterial).get_shader_parameter("albedo")
	assert_eq(teinte, QuaiSceneScript.COULEURS["lagon"])
	assert_eq(quai.noms.noms["a"]["couleur"], QuaiSceneScript.COULEURS["lagon"])
	assert_eq(quai.pions.size(), 1)
	# les anciens corps remplacés par `reconfigurer` sont libérés au prochain passage : on le laisse venir
	await wait_process_frames(2)


func test_noms_au_dessus_des_tetes_sans_rien_couvrir() -> void:
	# l’écran de la télé : la fenêtre des tests n’a pas la même taille
	var ecran: SubViewport = SubViewport.new()
	ecran.size = Vector2i(1920, 1080)
	add_child_autofree(ecran)
	var quai: QuaiSceneScript = load("res://scenes/lobby/Quai.tscn").instantiate() as QuaiSceneScript
	ecran.add_child(quai)
	# les pseudos les plus larges : douze lettres courantes, puis douze « M »
	for pseudo: String in ["Maximilienne", "MMMMMMMMMMMM"]:
		for en_orbite: bool in [false, true]:
			var joueurs: Array = []
			for i: int in range(PlacesQuaiScript.NB_PLACES):
				var j: Dictionary = _joueur("j%d" % i)
				j["pseudo"] = pseudo
				j["astre"] = Astres.ASTRES[i]
				j["connecte"] = not en_orbite
				joueurs.append(j)
			quai.actualiser(joueurs, "j0")
			_verifier_noms(quai)
	assert_eq(quai.pions.size(), PlacesQuaiScript.NB_PLACES)


func _verifier_noms(quai: QuaiSceneScript) -> void:
	var ids: Array = quai.noms.rects.keys()
	assert_eq(ids.size(), PlacesQuaiScript.NB_PLACES)
	for id: String in ids:
		var pion: Pion = quai.pions[id]
		var tete: float = float(quai._tetes[id])
		assert_true(tete > 0.8 and tete <= QuaiSceneScript.TAILLE_ASTRE + 0.001, "%s : tête à %.2f" % [pion.astre, tete])
		var nom: Rect2 = quai.noms.rects[id]
		assert_lt(nom.end.y, quai.camera.unproject_position(pion.to_global(Vector3.UP * tete)).y, "%s : le nom passe au-dessus de la tête" % pion.astre)
		assert_true(nom.position.x >= NomsQuaiScript.ZONE_X.x and nom.end.x <= NomsQuaiScript.ZONE_X.y, "%s : entre la carte du QR code et le bord sûr" % pion.astre)
		for autre: String in ids:
			if autre == id:
				continue
			for a: Rect2 in quai.noms.morceaux(id):
				for b: Rect2 in quai.noms.morceaux(autre):
					assert_false(a.intersects(b), "%s et %s se chevauchent : %s, %s" % [id, autre, a, b])
			var visage: Vector2 = quai.camera.unproject_position((quai.pions[autre] as Pion).to_global(Vector3(0.0, float(quai._tetes[autre]) * 0.5, 0.3)))
			for a: Rect2 in quai.noms.morceaux(id):
				assert_false(a.grow(12.0).has_point(visage), "le nom de %s couvre le visage de %s" % [id, autre])


## Les places, la caméra et le soleil sont écrits deux fois : dans le jeu et dans l’atelier Blender, qui retire du modèle
## ce que ce point de vue ne montre pas. S’ils divergent, il faut refabriquer `lobby.glb` et `fusee.glb`.
func test_le_modele_correspond_a_la_scene() -> void:
	var quai: QuaiSceneScript = _nouveau_quai()
	for i: int in range(QuaiSceneScript.POSITIONS.size()):
		assert_almost_eq(quai.decor.ancre("Place_%d" % i), QuaiSceneScript.POSITIONS[i], Vector3.ONE * 0.01, "place %d" % i)
	assert_almost_eq(quai.decor.ancre("Vue"), quai.camera.position, Vector3.ONE * 0.01, "caméra")
	var soleil: DirectionalLight3D = quai.get_node("LumiereQuai")
	assert_almost_eq(quai.decor.ancre("Soleil"), soleil.basis.z, Vector3.ONE * 0.01, "soleil")


func test_une_seule_chose_bouge() -> void:
	var quai: QuaiSceneScript = _nouveau_quai()
	quai.actualiser([_joueur("a")], "a")
	assert_eq(quai._place_attendue, 1, "la prochaine place libre appelle le joueur suivant")
	assert_false(quai.decor.fusee_prete())
	quai.actualiser([_joueur("a"), _joueur("b"), _joueur("c")], "a")
	assert_true(quai.decor.fusee_prete(), "à trois, la fusée prend le relais")
	var parti: Dictionary = _joueur("c")
	parti["connecte"] = false
	quai.actualiser([_joueur("a"), _joueur("b"), parti], "a")
	assert_false(quai.decor.fusee_prete(), "un joueur en orbite ne compte pas")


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
