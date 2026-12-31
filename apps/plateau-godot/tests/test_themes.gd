extends GutTest
## Un thème par plateau : chacun se construit avec ses quartiers, ses mécaniques et ses angles de caméra, et la télé passe de l’un
## à l’autre, même en pleine construction, sans rien garder du précédent.

const IDS: PackedStringArray = ["potager", "port-brume", "potager-saturne"]
const NB_CASES: Dictionary = {"potager": 30, "port-brume": 29, "potager-saturne": 79}
const PARTAGE: String = "../../packages/shared/src/plateaux/"
const DELAI_MAX_S: float = 120.0


func _donnees(id: String) -> DonneesPlateau:
	return DonneesPlateau.charger(ThemePlateau.pour(id).fichier)


func _plateau(id: String, progressif: bool = false) -> Plateau:
	var vue: SubViewport = SubViewport.new()
	vue.size = Vector2i(1920, 1080)
	vue.own_world_3d = true
	add_child_autofree(vue)
	var p: Plateau = Plateau.new()
	p.id_plateau = id
	p.progressif = progressif
	vue.add_child(p)
	return p


## Un seul plateau dans la scène, et c’est celui-là.
func _verifier(p: Plateau, id: String) -> void:
	assert_true(p.complet, id)
	assert_eq(p.id_plateau, id)
	assert_eq(p.donnees.id, id)
	assert_eq(p.cases.size(), int(NB_CASES[id]), id)
	var noms: Array = p.quartiers.keys()
	noms.sort()
	var voulus: Array = Array(p.donnees.noms_quartiers())
	voulus.sort()
	assert_eq(noms, voulus, id)
	var decors: Array = p.get_children().filter(func(n: Node) -> bool: return str(n.name).begins_with("Decor"))
	assert_eq(decors.size(), 1, "un seul décor")
	assert_eq(p.find_children("*", "Terrain", true, false).size(), 1, "une seule île")
	assert_eq(p.find_children("*", "CasePlateau", true, false).size(), int(NB_CASES[id]), "les cases d’un seul plateau")
	assert_eq(p.find_children("*", "Quartier", true, false).size(), voulus.size(), "les quartiers d’un seul plateau")


# ---------------------------------------------------------------- données et thèmes

func test_les_donnees_sont_celles_du_partage() -> void:
	for id: String in IDS:
		var source: String = FileAccess.get_file_as_string(ProjectSettings.globalize_path("res://").path_join(PARTAGE + id + ".json"))
		assert_ne(source, "", id)
		assert_eq(FileAccess.get_file_as_string("res://donnees/%s.json" % id), source, "%s : relancer outils/exporter.sh" % id)


func test_chaque_theme_couvre_son_plateau() -> void:
	for id: String in IDS:
		var t: ThemePlateau = ThemePlateau.pour(id)
		assert_eq(t.id, id)
		assert_eq(t.fichier, "res://donnees/%s.json" % id)
		var d: DonneesPlateau = _donnees(id)
		assert_eq(d.id, id)
		for q: String in d.noms_quartiers():
			assert_true(t.quartiers().has(q), "%s : pas de scène pour « %s »" % [id, q])
			assert_true(ResourceLoader.exists(str(t.quartiers().get(q, ""))), "%s : scène de « %s »" % [id, q])
			assert_eq((t.palettes().get(q, []) as Array).size(), 4, "%s : couleurs de « %s »" % [id, q])
		for heure: String in ["jour", "soir"]:
			for cle: String in ["soleil", "fond", "fond_bas"]:
				assert_true((t.ciel().get(heure, {}) as Dictionary).get(cle) is Color, "%s : ciel, %s, %s" % [id, heure, cle])
		assert_eq((autofree(t.nouveau_terrain()) as Terrain).palettes, t.palettes(), id)


## Aucune scène de quartier n’est chargée tant qu’on n’en a pas besoin : un thème ne donne que des chemins.
func test_les_scenes_ne_sont_que_des_chemins() -> void:
	for id: String in IDS:
		for chemin: Variant in ThemePlateau.pour(id).quartiers().values():
			assert_eq(typeof(chemin), TYPE_STRING, id)


func test_un_plateau_inconnu_prend_le_theme_du_potager() -> void:
	assert_eq(ThemePlateau.pour("lune-en-fromage").id, "potager")
	assert_push_warning("lune-en-fromage")


## La citrouille géante pousse à cette distance du bord : aucune case dehors.
func test_l_etendue_touche_les_cases_du_bord() -> void:
	for id: String in IDS:
		var d: DonneesPlateau = _donnees(id)
		var x: Array = []
		var z: Array = []
		for cid: String in d.ordre_ids:
			x.append(d.position_case(cid).x)
			z.append(d.position_case(cid).z)
		var e: Rect2 = d.etendue()
		assert_almost_eq(e.position, Vector2(x.min(), z.min()), Vector2.ONE * 0.001, id)
		assert_almost_eq(e.end, Vector2(x.max(), z.max()), Vector2.ONE * 0.001, id)
	assert_almost_eq(MarquesEvenement.pied_citrouille(_donnees("potager-saturne")), Vector3(17.0, -6.0, -16.0), Vector3.ONE * 0.001, "même place qu’avant sur l’ancien plateau")


## Photo du plateau, fin d’une annonce : rien d’utile hors de l’image ni sous les scores, sur aucun plateau.
func test_la_vue_d_ensemble_montre_tout_le_plateau() -> void:
	# à droite de la colonne des scores, dépliée en début de tour (444 px relevés à l’écran)
	var gauche: float = ZoneEcran.MARGE_X + 444.0 + ZoneEcran.ECART
	for id: String in IDS:
		var p: Plateau = _plateau(id)
		p.camera.regler_yaw(0.0)
		p.camera.ensemble(p.donnees.centre())
		p.camera.snap()
		var points: Dictionary = {}
		for cid: String in p.donnees.ordre_ids:
			for bord: Vector3 in [Vector3(0, 0, -1.2), Vector3(0, 0, 1.2), Vector3(0, 1.5, 0)]:
				points["%s %s" % [cid, bord]] = p.donnees.position_case(cid) + bord
		for i: int in range(p.donnees.places_depart.size()):
			points["place %d" % i] = p.donnees.places_depart[i] + Vector3(0, 1.5, 0)
		points["haut de l’arche"] = (p.place_depart.get_node("Arche") as Node3D).position + Vector3(0, 5.0, 0)
		for q: Quartier in p.quartiers.values():
			for a: String in q.attractions:
				var n: Node3D = q.attractions[a]
				points["%s, pied" % a] = n.position + Vector3(0, 0, 0.8)
				points["%s, haut" % a] = n.position + Vector3(0, float(Attractions.HAUTEURS.get(a, 2.0)), 0)
		var image: Rect2 = Rect2(gauche, 24.0, 1920.0 - gauche - ZoneEcran.MARGE_X, 1080.0 - 48.0)
		for nom: String in points:
			var e: Vector2 = p.camera.unproject_position(points[nom])
			assert_true(image.has_point(e), "%s, %s : %s" % [id, nom, e])


func test_toutes_les_cases_ont_un_angle() -> void:
	for id: String in IDS:
		var d: DonneesPlateau = _donnees(id)
		assert_eq(d.cases.size(), int(NB_CASES[id]), id)
		for cid: String in d.ordre_ids:
			assert_has([0.0, -90.0, 90.0, 180.0], d.angle(cid), "%s, %s" % [id, cid])
			if (d.cases[cid] as Dictionary).has("angle"):
				assert_eq(d.angle(cid), float(d.cases[cid]["angle"]), "%s, %s : celui de la case d’abord" % [id, cid])
			elif id != "potager-saturne":
				fail_test("%s : la case %s n’a pas d’angle" % [id, cid])
	# l’ancien plateau : un angle par quartier, les mêmes qu’avant
	var ancien: DonneesPlateau = _donnees("potager-saturne")
	for paire: Array in [["P03", 0.0], ["P14", -90.0], ["P24", 180.0], ["P34", 90.0], ["C0", 0.0]]:
		assert_eq(ancien.angle(str(paire[0])), float(paire[1]), str(paire[0]))


## Sur les petites cartes, la caméra tourne au milieu d’un quartier : le pas qui change d’angle compte comme une frontière.
func test_l_angle_change_dans_un_meme_quartier() -> void:
	var d: DonneesPlateau = _donnees("potager")
	assert_eq(d.quartier("P04"), d.quartier("P05"))
	assert_true(d.quartier_change("P04", "P05"))
	assert_false(d.quartier_change("P01", "P02"))
	assert_true(d.quartier_change("P10", "P11"), "frontière, même angle")
	var port: DonneesPlateau = _donnees("port-brume")
	assert_eq(port.quartier("P05"), port.quartier("P06"))
	assert_true(port.quartier_change("P05", "P06"))


# ---------------------------------------------------------------- construction

func test_chaque_plateau_se_construit() -> void:
	for id: String in IDS:
		var p: Plateau = _plateau(id)
		_verifier(p, id)
		assert_eq(p.quai.visible, false)
		assert_true(p.donnees.a_case(p.donnees.premier_blink), "%s : premier Blink" % id)
		for cid: String in p.donnees.ordre_ids:
			assert_eq(p.yaw_pour_case(cid), p.donnees.angle(cid), "%s, %s" % [id, cid])
		p.get_parent().free()


## Ce qu’un plateau n’a pas ne se construit nulle part ; ce qu’il a est là.
func test_les_mecaniques_du_plateau_et_elles_seules() -> void:
	var potager: Plateau = _plateau("potager")
	assert_not_null(potager.ancre_attraction("tournesol"))
	assert_not_null(potager.ancre_attraction("citerne"))
	assert_not_null(potager.pousses)
	assert_null(potager.navettes, "pas de vaisseau au Potager")
	assert_eq(potager.find_children("*", "Navettes", true, false).size(), 0)
	for id: String in ["serre", "pie", "cueillette"]:
		assert_not_null(potager.ancre_attraction(id), id)
	assert_null(potager.ancre_attraction("lunette"))
	potager.get_parent().free()

	var port: Plateau = _plateau("port-brume")
	for id: String in ["tournesol", "citerne", "serre", "lunette", "cueillette"]:
		assert_null(port.ancre_attraction(id), id)
	assert_eq(port.find_children("*", "Tournesol", true, false).size(), 0)
	assert_eq(port.find_children("*", "Citerne", true, false).size(), 0)
	assert_null(port.pousses)
	assert_not_null(port.ancre_attraction("pie"))
	assert_eq(port.navettes.vaisseaux.size(), 3)
	# rien ne casse si un ordre arrive quand même
	port.tourner_tournesol("ouest", 0.0)
	port.afficher_citerne(12, false)
	port.poser_pousses([{"caseId": "P01", "couleur": Color.WHITE}])
	port.planter_pousse("P02", Color.WHITE, false)
	port.faner_pousse("P02", false)
	port.get_parent().free()


## Les navettes de Port-Brume n’ont pas de palier : elles sont à quai dès le premier tour, tout le reste étant fermé.
func test_les_navettes_du_port_partent_au_premier_tour() -> void:
	var p: Plateau = _plateau("port-brume")
	p.montrer_nouveautes([])
	p.navettes_par_tour = 1
	p.afficher_navette_ouverte(1)
	assert_eq(p.donnees.navettes_ouvertes, [1] as Array[int])
	p.get_parent().free()
	var ancien: Plateau = _plateau("potager-saturne")
	ancien.montrer_nouveautes([])
	ancien.afficher_navette_ouverte(1)
	assert_eq(ancien.donnees.navettes_ouvertes, [] as Array[int], "là, elles ont leur palier")


## Les étals et les attractions font face à la caméra de leur case, même quand l’angle change dans le quartier.
func test_les_facades_regardent_la_camera() -> void:
	for id: String in IDS:
		var p: Plateau = _plateau(id)
		var vus: int = 0
		for n: Node in p.find_children("Station_*", "Node3D", true, false):
			var cid: String = str(n.name).trim_prefix("Station_")
			var ecart: float = rad_to_deg(angle_difference(deg_to_rad((n as Node3D).rotation_degrees.y), deg_to_rad(p.donnees.angle(cid))))
			assert_lt(absf(ecart), 6.0, "%s, étal de %s" % [id, cid])
			vus += 1
		assert_gt(vus, 0, "%s : au moins un étal" % id)
		for a: String in Attractions.CASES:
			var ancre: Node3D = p.ancre_attraction(a)
			if ancre != null:
				var angles: Array = Array(p.donnees.ordre_ids).filter(func(c: String) -> bool: return p.donnees.type_case(c) == str(Attractions.CASES[a])) \
						.map(func(c: String) -> float: return roundf(wrapf(p.donnees.angle(c), -180.0, 180.0)))
				assert_has(angles, roundf(wrapf(ancre.rotation_degrees.y, -180.0, 180.0)), "%s, %s" % [id, a])
		p.get_parent().free()


# ---------------------------------------------------------------- changer de plateau

func test_changer_pendant_la_construction() -> void:
	var p: Plateau = _plateau("potager", true)
	watch_signals(p)
	await wait_frames(12)    # le terrain du premier est en route
	assert_false(p.complet)
	assert_not_null(p.terrain, "la construction du premier a commencé")
	p.changer_plateau("port-brume")
	assert_false(p.complet)
	await wait_for_signal(p.construit, DELAI_MAX_S)
	await wait_frames(5)
	_verifier(p, "port-brume")
	assert_signal_emit_count(p, "construit", 1, "le premier n’a jamais été fini")
	assert_false(p._racine_decor.visible, "toujours derrière le quai")


func test_changer_apres_la_construction() -> void:
	var p: Plateau = _plateau("potager")
	_verifier(p, "potager")
	p.changer_plateau("port-brume")    # hors du lobby : construit d’un trait
	await wait_frames(4)
	_verifier(p, "port-brume")
	assert_null(p.pousses)
	assert_null(p.ancre_attraction("citerne"))
	p.changer_plateau("potager-saturne")
	await wait_frames(4)
	_verifier(p, "potager-saturne")
	p.changer_plateau("potager")
	await wait_frames(4)
	_verifier(p, "potager")
	assert_null(p.navettes)
	assert_true(p._racine_decor.visible)


func test_sans_effet_si_c_est_deja_lui() -> void:
	var p: Plateau = _plateau("potager")
	var decor: Node3D = p._racine_decor
	p.changer_plateau("potager")
	p.changer_plateau("")
	assert_eq(p._racine_decor, decor)
	p.changer_plateau("lune-en-fromage")    # inconnu : le Potager, qui est déjà là
	assert_eq(p._racine_decor, decor)
	assert_push_warning("lune-en-fromage")


## Le Capitaine change d’avis alors que la télé a déjà construit l’autre plateau, puis lance la partie.
func test_le_bon_plateau_au_lancement() -> void:
	var p: Plateau = _plateau("potager", true)
	await wait_for_signal(p.construit, DELAI_MAX_S)
	p.partie.recevoir_etat(_etat("lobby", "potager"))
	assert_true(p.complet, "déjà le bon")
	p.partie.recevoir_etat(_etat("lobby", "port-brume"))
	assert_false(p.complet)
	await wait_frames(8)
	p.partie.recevoir_etat(_etat("ordre_passage", "port-brume"))    # lancé avant la fin : le reste d’un trait
	await wait_for_signal(p.construit, DELAI_MAX_S)
	await wait_seconds(0.6)
	_verifier(p, "port-brume")
	assert_false(p.quai.visible)
	assert_true(p._racine_decor.visible)
	assert_eq(p.partie.etat.phase, "ordre_passage")
	assert_eq((p.pions["j1"] as Pion).case_id, "D0")
	assert_almost_eq((p.pions["j1"] as Pion).position.x, p.donnees.places_depart[PlaceDepart.place(p.donnees, 0, 2)].x, 0.5)


## Une télé rechargée en pleine partie de l’ancien plateau : son premier état dit lequel.
func test_reprendre_une_partie_sur_l_ancien_plateau() -> void:
	var p: Plateau = _plateau("potager", true)
	await wait_frames(6)
	var e: Dictionary = _etat("tour_joueur", "potager-saturne")
	e["joueurs"][0]["position"] = "P24"
	e["plateau"]["caseBlink"] = "P27"
	p.partie.recevoir_etat(e)
	await wait_for_signal(p.construit, DELAI_MAX_S)
	await wait_seconds(0.6)
	_verifier(p, "potager-saturne")
	assert_eq((p.pions["j1"] as Pion).case_id, "P24")
	assert_eq(p.case_blink, "P27")


## Un serveur plus ancien ne dit pas l’identifiant : on garde le plateau en place.
func test_sans_identifiant_rien_ne_change() -> void:
	var p: Plateau = _plateau("port-brume", true)
	await wait_for_signal(p.construit, DELAI_MAX_S)
	p.partie.recevoir_etat({"phase": "lobby", "joueurs": [], "plateau": {"nouveautes": []}})
	assert_true(p.complet)
	assert_eq(p.donnees.id, "port-brume")
	assert_eq(p.donnees.nouveautes, [])


func _etat(phase: String, id: String) -> Dictionary:
	return {"phase": phase, "tour": 1, "ordre": ["j1", "j2"], "maintenantServeur": 0.0, "reglages": {"toursTotal": 8},
		"plateau": {"id": id, "caseBlink": "P11", "nouveautes": [], "navettesOuvertes": [1] if id != "potager" else [], "navetteOuverte": 1},
		"joueurs": [
			{"id": "j1", "pseudo": "Léa", "astre": "anneau", "couleur": "tomate", "position": "D0"},
			{"id": "j2", "pseudo": "Tom", "astre": "soleil", "couleur": "mandarine", "position": "D0"}]}


# ---------------------------------------------------------------- options, démonstration, musique

func test_l_option_plateau() -> void:
	assert_eq(Plateau.plateau_demande(PackedStringArray(["--fixe", "--plateau=port-brume"])), "port-brume")
	assert_eq(Plateau.plateau_demande(PackedStringArray(["--fixe"])), Plateau.PLATEAU_PAR_DEFAUT)
	assert_eq(Plateau.plateau_demande(PackedStringArray(["--plateau="])), Plateau.PLATEAU_PAR_DEFAUT)


## La démonstration joue une partie entière sur chaque plateau et n’envoie, comme le serveur, que ce que le plateau a.
func test_la_demo_suit_le_plateau() -> void:
	for id: String in IDS:
		var d: DonneesPlateau = _donnees(id)
		var demo: DemoPartie = DemoPartie.new()
		autofree(demo)
		demo.preparer(d, 6)
		demo.evolue = true
		demo._rng.seed = 7
		var pl: Dictionary = demo.etat_public()["plateau"]
		assert_eq(pl["id"], id)
		assert_eq(pl["caseBlink"], d.premier_blink, id)
		assert_eq(pl.has("tournesol"), d.a_mecanique("tournesol"), id)
		assert_eq(pl.has("citerne"), d.a_mecanique("citerne"), id)
		assert_eq(pl.has("pousses"), d.a_mecanique("pousses"), id)
		assert_eq(pl.has("peage"), d.a_mecanique("pousses"), id)
		assert_eq((pl["navettesOuvertes"] as Array).is_empty(), id != "port-brume", "%s, premier tour" % id)
		await demo.avance_rapide(demo.tours_total)
		for j: Dictionary in demo.joueurs:
			assert_true(d.a_case(str(j["position"])), "%s : %s" % [id, j["position"]])
			assert_gte(int(j["pieces"]), 0, id)
		assert_true(d.a_case(demo.case_blink), id)
		if not d.a_mecanique("pousses"):
			assert_eq(demo.pousses, [], id)


func test_la_musique_suit_le_quartier_du_bon_plateau() -> void:
	assert_eq(Sons._quartier_de("potager-saturne", "P14"), "observatoire")
	assert_eq(Sons._quartier_de("potager", "P14"), "verger")
	assert_eq(Sons._quartier_de("port-brume", "P14"), "caisses")
	assert_eq(Sons._quartier_de("lune-en-fromage", "P14"), "")
