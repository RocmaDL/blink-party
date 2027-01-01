extends GutTest
## Événements du plateau : chacun a sa scène et sa marque, rien ne cache une case, tout se range à la fin, et les
## phrases disent qui gagne ou perd quoi. Sur le vrai plateau, avec les identifiants du serveur.

const VITESSE: float = 12.0

var _vue: SubViewport = null
var _p: Plateau = null
var _demo: DemoPartie = null
var _n: int = 0


func before_all() -> void:
	_vue = SubViewport.new()
	_vue.size = Vector2i(ZoneEcran.TAILLE_REF)
	_vue.own_world_3d = true
	add_child(_vue)
	_p = Plateau.new()
	_p.id_plateau = "potager-saturne"
	_vue.add_child(_p)
	if not _p.complet:
		await wait_for_signal(_p.construit, 120.0)
	if _p.demo != null:
		_p.demo.free()    # sinon la démonstration joue sa partie pendant les tests
		_p.demo = null
	_demo = DemoPartie.new()
	_demo.preparer(_p.donnees, 8)


func after_all() -> void:
	Engine.time_scale = 1.0
	_demo.free()
	_vue.free()


func before_each() -> void:
	Engine.time_scale = 1.0
	_p.partie.animateur.interrompre()
	MarquesEvenement.actualiser(_p, {})
	var liste: Array = []
	for i: int in range(10):
		liste.append({"id": "j%d" % (i + 1), "pseudo": "Joueur %d" % (i + 1), "astre": Astres.ASTRES[i], "couleur": Plateau.COULEURS_JOUEUR.keys()[i], "pieces": 9, "blinks": 0})
	_p.creer_joueurs(liste)
	var cases: Array[String] = ["P02", "P05", "P05", "P12", "P21", "P24", "P31", "P37", "P16", "P02"]
	for i: int in range(10):
		_p.poser_sur_case("j%d" % (i + 1), cases[i])
	_p.replacer_toutes(false)
	_p.placer_blink("P11")
	_p.navettes_par_tour = 2
	_p.afficher_navette_ouverte(1)


func _ids() -> Array:
	var texte: String = FileAccess.get_file_as_string(ProjectSettings.globalize_path("res://").path_join("../server/src/moteur/reglages.json"))
	return ((JSON.parse_string(texte) as Dictionary)["evenements"]["liste"] as Dictionary).keys()


func _donnees(id: String) -> Dictionary:
	var d: Dictionary = DemoEvenement.donnees(_demo, id)
	d["id"] = id
	return d


func _scene(id: String, temps: String, extra: Dictionary = {}) -> Dictionary:
	_n += 1
	var d: Dictionary = _donnees(id)
	d["temps"] = temps
	d.merge(extra, true)
	return {"id": "e%d" % _n, "type": "scene", "nom": "evenement", "dureeMs": 4000, "donnees": d}


func _rouges() -> Array:
	return _p.cases.values().filter(func(c: CasePlateau) -> bool: return c.type_case == "rouge")


func test_chaque_evenement_du_serveur_a_sa_scene() -> void:
	assert_eq(_ids().size(), 11)
	for id: String in _ids():
		assert_false(DemoEvenement.donnees(_demo, id).is_empty(), id)


## Une scène dure ce que le serveur attend, ne laisse rien derrière elle et ne change pas les bourses.
func test_chaque_scene_se_joue_et_se_range() -> void:
	Engine.time_scale = VITESSE
	for id: String in _ids():
		for temps: String in ["annonce", "effet", "resultat"]:
			var horloge: SceneTreeTimer = get_tree().create_timer(100.0)    # temps du jeu : juste même si le PC est chargé
			await _p.partie.animateur.jouer([_scene(id, temps, {"reponses": {"j2": "tout_prendre"}})])
			assert_between(100.0 - horloge.time_left, 3.7, 7.0, "%s, %s" % [id, temps])    # à une image près (0,2 s à cette vitesse)
		MarquesEvenement.actualiser(_p, {})
		await wait_seconds(0.12)
	await wait_process_frames(3)
	assert_eq(get_tree().get_nodes_in_group(AnimateurPlateau.GROUPE_SCENES).size(), 0)
	assert_eq(_p.interface._racine.find_children("*", "Projecteur", true, false).size(), 0)
	assert_eq(_p.find_children("MarquesEvenement*", "MarquesEvenement", true, false).size(), 0)
	assert_eq(int(_p.joueur("j1")["pieces"]), 9)


## Les marques restent au sol ou à côté : jamais au-dessus du dessin d’une case, jamais plus hautes qu’un pion.
func test_une_marque_ne_cache_pas_de_case() -> void:
	for id: String in _ids():
		if id == "citrouille_geante":
			continue
		var m: MarquesEvenement = MarquesEvenement.actualiser(_p, _donnees(id))
		if m == null:
			continue
		var points: Array[Vector3] = []
		for t: Transform3D in m._poses_fleurs:
			points.append(t.origin)
		var au_pied: Array = m._suivis.map(func(s: Dictionary) -> Node3D: return s["noeud"])    # à côté d’un pion, sur sa case
		for o: Node3D in m._objets:
			if not au_pied.has(o) and not o is Label3D:    # un nom est décalé à l’écran, sous la case
				points.append(o.position)
		for pt: Vector3 in points:
			for cid: String in _p.donnees.ordre_ids:
				if _p.donnees.navette_de_case(cid) == 0 and cid != _p.donnees.depart:
					var c: Vector3 = _p.donnees.position_case(cid)
					assert_gt(Vector2(pt.x - c.x, pt.z - c.z).length(), 1.05, "%s sur %s" % [id, cid])
	var citrouille: MarquesEvenement = MarquesEvenement.actualiser(_p, _donnees("citrouille_geante"))
	var centre: Vector3 = citrouille.objet().position
	for cid: String in _p.donnees.ordre_ids:
		var c: Vector3 = _p.donnees.position_case(cid)
		assert_gt(Vector2(centre.x - c.x, centre.z - c.z).length(), MarquesEvenement.TAILLE_CITROUILLE + 1.4, "la citrouille ne touche pas %s" % cid)
	for id: String in Attractions.CASES:
		var a: Vector3 = _p.ancre_attraction(id).global_position
		assert_gt(Vector2(centre.x - a.x, centre.z - a.z).length(), MarquesEvenement.TAILLE_CITROUILLE + Attractions.RAYON, "la citrouille ne touche pas %s" % id)


## L’état est réappliqué souvent : la marque n’est refaite que si l’événement change.
func test_la_marque_suit_l_etat() -> void:
	var a: MarquesEvenement = MarquesEvenement.actualiser(_p, _donnees("floraison"))
	var annonce: Dictionary = _donnees("floraison")
	annonce["temps"] = "annonce"
	assert_eq(MarquesEvenement.actualiser(_p, annonce), a, "la scène et l’état posent la même marque")
	var b: MarquesEvenement = MarquesEvenement.actualiser(_p, _donnees("colis_perdu"))
	assert_ne(a, b)
	assert_null(MarquesEvenement.actualiser(_p, {}))


func test_le_jour_de_treve_rend_les_cases_rouges() -> void:
	_p.montrer_nouveautes(null)
	var avant: int = _rouges().size()
	assert_gt(avant, 0)
	MarquesEvenement.actualiser(_p, _donnees("jour_bleu"))
	assert_eq(_rouges().size(), 0)
	_p.montrer_nouveautes(["rouges"])
	assert_eq(_rouges().size(), 0, "l’état réappliqué ne casse pas la trêve")
	MarquesEvenement.actualiser(_p, {})
	assert_eq(_rouges().size(), avant)
	# avant leur palier, il n’y a pas de case rouge : la trêve n’en invente pas
	_p.montrer_nouveautes([])
	MarquesEvenement.actualiser(_p, _donnees("jour_bleu"))
	MarquesEvenement.actualiser(_p, {})
	assert_eq(_rouges().size(), 0)
	_p.montrer_nouveautes(null)


func test_une_scene_coupee_rend_la_lumiere() -> void:
	_p.partie.animateur.jouer([_scene("colis_perdu", "annonce")])
	await wait_seconds(0.6)
	assert_eq(_p.interface._racine.find_children("*", "Projecteur", true, false).size(), 1)
	_p.partie.animateur.interrompre()
	await wait_process_frames(3)
	assert_eq(_p.interface._racine.find_children("*", "Projecteur", true, false).size(), 0)


## Panier garni : huit objets reçus d’un coup, une seule scène ; un sac plein vaut des pièces, comptées.
func test_le_panier_garni_est_une_seule_action() -> void:
	var lot: Array = [_scene("panier_garni", "annonce")]
	for i: int in range(7):
		lot.append({"id": "o%d" % i, "type": "objet_gagne", "joueurId": "j%d" % (i + 1), "source": "evenement"})
	lot.append({"id": "p", "type": "pieces", "joueurId": "j8", "delta": 3, "raison": "panier garni"})
	var groupes: Array = Regroupement.regrouper(lot)
	assert_eq(groupes.size(), 1)
	Engine.time_scale = VITESSE
	await _p.partie.animateur.jouer(groupes[0])
	assert_eq(int(_p.joueur("j8")["pieces"]), 12)


## Le défaut vu à la télé le 22/12/2026 : la citrouille partie, les gains s’affichaient plusieurs secondes sur le ciel vide.
## Pour chaque événement qui finit par des pièces, voisins ou aux quatre coins du plateau : pendant l’annonce des gains, au moins un des
## joueurs concernés est à l’image, sitôt la caméra arrivée.
func test_un_sujet_reste_a_l_image_pendant_les_gains() -> void:
	var tous: Array = range(1, 11).map(func(i: int) -> String: return "j%d" % i)
	var places: Dictionary = {"voisins": ["P02", "P02", "P03", "P04", "P04", "B1a", "B1a", "P03", "P02", "P05"], "dispersés": ["P02", "P05", "P12", "P16", "P21", "P24", "P31", "P37", "P05", "P31"]}
	var fins: Array = [
		["citrouille_geante", "resultat", {}, tous, 3], ["citrouille_geante", "resultat", {"j1": "tout_prendre", "j2": "tout_prendre"}, tous.slice(2), 3],
		["citrouille_geante", "resultat", {"j4": "tout_prendre"}, tous, 3], ["grand_arrosage", "effet", {}, tous, 2], ["colis_perdu", "effet", {}, ["j5"], 8]]
	for ou: String in places:
		for f: Array in fins:
			before_each()
			for i: int in range(10):
				_p.poser_sur_case(tous[i], places[ou][i])
			_p.replacer_toutes(false)
			_p.actif_id = ""
			var reponses: Dictionary = {}
			for id: String in tous:
				reponses[id] = str((f[2] as Dictionary).get(id, "partager"))
			var pieces: Array = (f[3] as Array).map(func(id: String) -> Dictionary: return _pi(id, int(f[4]), str(f[0])))
			var quoi: String = "%s (%s), joueurs %s" % [f[0], f[2], ou]
			Engine.time_scale = 4.0
			await _p.partie.animateur.jouer([_scene(f[0], f[1], {"reponses": reponses, "joueurs": f[3] if f[0] == "colis_perdu" else []})])
			var fini: Array = [false]
			var jeu: Callable = func() -> void:
				await _p.partie.animateur.jouer(pieces)
				fini[0] = true
			jeu.call()
			var t: float = 0.0
			var vides: int = 0
			var images: int = 0
			while not fini[0] and t < 12.0:
				await get_tree().process_frame
				t += get_process_delta_time()
				if t > 1.0 and not fini[0]:
					images += 1
					if not (f[3] as Array).any(func(id: String) -> bool: return Cadrage.visible(_p, (_p.pions[id] as Pion).position + Vector3(0, 0.8, 0))):
						vides += 1
			assert_gt(images, 3, quoi)
			assert_eq(vides, 0, "%s : %d images sans personne sur %d" % [quoi, vides, images])
			Engine.time_scale = 1.0


func _dit(groupe: Array, attendu: String) -> void:
	assert_eq(Recit.pieces(groupe, {"a": "Léa", "b": "Inès", "c": "Tom", "d": "Jo"}).replace(Recit.NBSP, " "), attendu)


func _pi(id: String, delta: int, raison: String) -> Dictionary:
	return {"type": "pieces", "joueurId": id, "delta": delta, "raison": raison}


func test_phrases() -> void:
	_dit([_pi("a", -5, "grand arrosage"), _pi("b", 2, "grand arrosage"), _pi("c", 2, "grand arrosage")], "Grand arrosage : Léa perd 5 pièces ; les autres gagnent 2 pièces.")
	_dit([_pi("a", -5, "grand arrosage"), _pi("b", -3, "grand arrosage"), _pi("c", 2, "grand arrosage")], "Grand arrosage : Léa perd 5 pièces ; Inès perd 3 pièces ; Tom gagne 2 pièces.")
	_dit([_pi("a", 3, "citrouille géante"), _pi("b", 3, "citrouille géante"), _pi("c", 8, "citrouille géante")], "Citrouille géante : Léa et Inès gagnent 3 pièces ; Tom gagne 8 pièces.")
	# à table pleine : jamais une liste de dix noms, sa carte couvrirait une case
	_dit([_pi("a", 3, "citrouille géante"), _pi("b", 3, "citrouille géante"), _pi("c", 8, "citrouille géante"), _pi("d", 3, "citrouille géante")], "Citrouille géante : Tom gagne 8 pièces, les autres 3.")
	_dit(["a", "b", "c", "d"].map(func(i: String) -> Dictionary: return _pi(i, 3, "citrouille géante")), "Citrouille géante : chacun gagne 3 pièces.")
	_dit(["a", "b", "c", "d"].map(func(i: String) -> Dictionary: return _pi(i, 2, "grand arrosage")), "Grand arrosage : chacun gagne 2 pièces.")
	var table: Dictionary = {}
	for i: int in range(10):
		table["j%d" % i] = "Joueur%d" % i
	assert_eq(Recit.pieces(range(6).map(func(i: int) -> Dictionary: return _pi("j%d" % i, 3, "citrouille géante")), table).replace(Recit.NBSP, " "), "Citrouille géante : 6 joueurs gagnent 3 pièces.")
	_dit([_pi("a", 4, "floraison")], "Floraison : Léa gagne 4 pièces.")
	var ev: Dictionary = {"nom": "Floraison", "rappel": "+4 au Port", "repondu": ["a"], "attendus": 4}
	assert_eq(Recit.rappel_evenement(ev, "a").replace(Recit.NBSP, " "), " Floraison : +4 au Port.")
	assert_eq(Recit.rappel_evenement({}, "a"), "")
	assert_eq(Recit.rappel_evenement({"nom": "Vent dans le dos", "rappel": "deux dés", "joueurs": ["b"]}, "a"), "", "ne concerne pas ce joueur")
	assert_eq(Recit.choix_evenement(ev).replace(Recit.NBSP, " "), "Floraison : 1 réponse sur 4, sur les téléphones.")


## Le dé posé montre bien la valeur commune : la face est tournée vers le haut et la caméra.
func test_face_du_de() -> void:
	for v: int in range(1, 7):
		var face: Vector3 = MarquesEvenement.orientation_de(v) * (De3D.FACES[v] as Vector3)
		assert_gt(face.dot(Vector3(0, sin(deg_to_rad(50.0)), cos(deg_to_rad(50.0)))), 0.85, "face %d" % v)
