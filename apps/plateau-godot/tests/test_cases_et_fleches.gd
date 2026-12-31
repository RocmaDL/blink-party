extends GutTest
## Ce que disent les cases et les flèches de route : les vraies valeurs, à l’endroit, au bon moment.


func test_valeur_gravee_identique_aux_reglages_du_serveur() -> void:
	var chemin: String = ProjectSettings.globalize_path("res://").path_join("../server/src/moteur/reglages.json")
	var reglages: Dictionary = JSON.parse_string(FileAccess.get_file_as_string(chemin))
	for type: String in ["bleue", "rouge"]:
		var modele: Node = (load("res://assets/modeles/case_%s.glb" % type) as PackedScene).instantiate()
		autofree(modele)
		var attendu: String = "Valeur_%d" % int((reglages["cases"] as Dictionary)[type])
		assert_not_null(modele.find_child(attendu, true, false), "case %s : refaire `outils/blender/modeler.sh case_%s`" % [type, type])


## Au Crépuscule, la case montre ce qu’on gagne vraiment : le montant des réglages multiplié par le facteur du soir.
func test_valeur_du_soir_identique_aux_reglages_du_serveur() -> void:
	var chemin: String = ProjectSettings.globalize_path("res://").path_join("../server/src/moteur/reglages.json")
	var reglages: Dictionary = JSON.parse_string(FileAccess.get_file_as_string(chemin))
	var facteur: float = float(reglages["attractions"]["crepuscule"]["facteur"])
	for type: String in ["bleue", "rouge"]:
		var modele: Node = (load("res://assets/modeles/case_%s_soir.glb" % type) as PackedScene).instantiate()
		autofree(modele)
		var attendu: String = "Valeur_%d" % roundi(float(reglages["cases"][type]) * facteur)
		assert_not_null(modele.find_child(attendu, true, false), "case %s du soir : refaire `outils/blender/modeler.sh case_%s_soir`" % [type, type])


## Le soir change le visage des cases bleues et rouges, et lui seul : la petite case ne double pas.
func test_le_soir_double_les_bleues_et_les_rouges() -> void:
	var attendus: Dictionary = {"bleue": ["Valeur_4", "Valeur_8"], "rouge": ["Valeur_2", "Valeur_4"], "petite": ["Valeur_2", "Valeur_2"]}
	for type: String in attendus:
		var case_: CasePlateau = CasePlateau.new()
		add_child_autofree(case_)
		case_.configurer(type)
		assert_not_null(case_._corps.find_child(attendus[type][0], true, false), "%s, le jour" % type)
		case_.montrer_soir(true)
		assert_not_null(case_._corps.find_child(attendus[type][1], true, false), "%s, le soir" % type)
		case_.montrer_blink(true)
		case_.montrer_blink(false)
		assert_not_null(case_._corps.find_child(attendus[type][1], true, false), "%s : le soir reste après le Blink" % type)
		case_.montrer_soir(false)
		assert_not_null(case_._corps.find_child(attendus[type][0], true, false), "%s, le jour revenu" % type)


func test_la_case_se_tourne_vers_la_camera() -> void:
	var camera: Camera3D = Camera3D.new()
	add_child_autofree(camera)
	camera.look_at_from_position(Vector3(10, 10, 0), Vector3.ZERO)    # caméra à l’est
	camera.make_current()
	var case_: CasePlateau = CasePlateau.new()
	add_child_autofree(case_)
	case_.configurer("rouge", 0.0)
	for i: int in range(60):
		case_._process(0.05)
	assert_almost_eq(rad_to_deg(case_._corps.rotation.y), 90.0, 1.0)
	case_.montrer_blink(true)
	assert_almost_eq(case_._corps.rotation_degrees.y, 90.0, 1.0, "l’angle est gardé quand la case change d’aspect")


func test_fleches_une_par_route_puis_effacees_au_depart() -> void:
	var pion: Pion = Pion.new()
	add_child_autofree(pion)
	pion.configurer("comete", Color("C8F290"))
	var fleches: FlechesEmbranchement = FlechesEmbranchement.new()
	add_child_autofree(fleches)
	var arrivees: Array[Vector3] = [Vector3(4, 0, 0), Vector3(3, 0, 4)]
	fleches.montrer(pion, Vector3.ZERO, arrivees, PackedStringArray(["route principale", "détour"]))
	assert_eq(fleches.panneaux.size(), 2)
	assert_eq(str(fleches.panneaux[1]["texte"]), "détour")
	fleches._process(0.1)
	assert_eq(fleches.panneaux.size(), 2, "le pion n’a pas bougé : le choix est toujours là")
	pion.position = Vector3(1.0, 0, 0)
	fleches._process(0.1)
	assert_eq(fleches.panneaux.size(), 0, "le pion est parti : plus de flèches")


func test_blink_au_dessus_du_pion_qui_occupe_sa_case() -> void:
	var blink: MarqueurBlink = MarqueurBlink.new()
	add_child_autofree(blink)
	var occupe: Array[bool] = [false]
	blink.occupee = func() -> bool: return occupe[0]
	for i: int in range(40):
		blink._process(0.05)
	assert_true(blink._oeil.position.y < 2.1)
	occupe[0] = true
	for i: int in range(40):
		blink._process(0.05)
	assert_true(blink._oeil.position.y > 2.9, "l’œil laisse voir le pion")
