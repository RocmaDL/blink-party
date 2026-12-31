extends GutTest
## Le plateau qui évolue : l’annonce d’une nouveauté, la halte, le Blink proposé, l’objet regardé. Sur le vrai plateau.

var _vue: SubViewport
var _p: Plateau
var _demo: DemoPartie


func before_all() -> void:
	_vue = SubViewport.new()
	_vue.size = Vector2i(1920, 1080)
	_vue.own_world_3d = true
	add_child(_vue)
	_p = Plateau.new()
	_p.id_plateau = "potager-saturne"
	_vue.add_child(_p)
	if not _p.complet:
		await wait_for_signal(_p.construit, 120.0)
	if _p.demo != null:
		_p.demo.free()
		_p.demo = null


func after_all() -> void:
	Engine.time_scale = 1.0
	_vue.free()


func before_each() -> void:
	Engine.time_scale = 1.0
	_p.partie.animateur.interrompre()
	_demo = DemoPartie.new()
	autofree(_demo)
	_demo.partie = _p.partie
	_demo.preparer(_p.donnees, 6)
	_demo.evolue = true
	_demo.actif = "j2"
	_demo.etape = "fin"


func _etat() -> void:
	_p.partie.recevoir_etat(_demo.etat_public())
	await wait_seconds(0.5)


func _types() -> Dictionary:
	var res: Dictionary = {}
	for cid: String in _p.cases:
		var t: String = (_p.cases[cid] as CasePlateau).type_case
		res[t] = int(res.get(t, 0)) + 1
	return res


func test_au_premier_tour_les_cases_fermees_sont_petites() -> void:
	await _etat()
	var vus: Dictionary = _types()
	for type: String in _p.donnees.ouvre_cases:
		assert_false(vus.has(type), "%s est encore fermée au tour 1" % type)
	assert_gt(int(vus.get("petite", 0)), 20)
	assert_gt(int(vus.get("bleue", 0)), 0)
	assert_eq(_p.interface.etiquettes.panneaux.size(), 0)


## Chaque annonce ouvre ses cases, à la bonne durée, sans toucher aux autres.
func test_chaque_nouveaute_ouvre_ses_cases() -> void:
	for tour: int in range(1, _demo.tours_total + 1):
		_demo.tour = tour
		for id: String in Evolution.du_tour(tour, _demo.tours_total, _demo.d):
			var ev: Dictionary = DemoEvolution.evenement(_demo, id)
			Engine.time_scale = 4.0
			var debut: int = Time.get_ticks_msec()
			await _p.partie.animateur.jouer([ev])
			var duree: float = (Time.get_ticks_msec() - debut) / 1000.0 * Engine.time_scale
			Engine.time_scale = 1.0
			assert_between(duree, DemoEvolution.DUREE_MS / 1000.0 - 0.6, DemoEvolution.DUREE_MS / 1000.0 + 2.0, id)
			await wait_seconds(0.8)
			for cid: String in _p.donnees.ordre_ids:
				if Evolution.ouverture_de(_p.donnees.type_case(cid), _p.donnees) == id:
					assert_eq((_p.cases[cid] as CasePlateau).type_case, _p.donnees.type_case(cid), "%s, case %s" % [id, cid])
		await _etat()
	assert_false(_types().has("petite") and _p.donnees.case_de_type("petite") == "", "tout est ouvert à la fin")


## Un seul arrêt, dans un quartier vu de face dès qu’il y en a un : la caméra n’a pas à tourner.
func test_un_seul_arret_vu_de_face() -> void:
	for id: String in Evolution.NOUVEAUTES:
		var cases: Array[String] = MomentsNouveaute._liste(_p.donnees, id, null)
		var cid: String = MomentsNouveaute.arret(_p.donnees, id, cases)
		if cases.is_empty():
			assert_eq(cid, "", id)
			continue
		assert_has(cases, cid, id)
		var nommees: Array = cases.filter(func(c: String) -> bool: return (MomentsNouveaute.NOMMEES.get(id, []) as Array).has(_p.donnees.type_case(c)))
		if not nommees.is_empty():
			assert_has(nommees, cid, "%s : la caméra va voir ce que dit le titre" % id)
		var de_face: bool = (cases if nommees.is_empty() else nommees).any(func(c: String) -> bool: return _p.yaw_pour_case(c) == 0.0)
		if de_face:
			assert_eq(_p.yaw_pour_case(cid), 0.0, "%s : %s" % [id, cid])


## La nuit s’annonce une fois : l’événement `crepuscule` du même tour ne la rejoue pas.
func test_une_seule_tombee_de_la_nuit() -> void:
	_demo.tour = Evolution.tour_nouveaute("final", _demo.tours_total, _demo.d)
	Engine.time_scale = 4.0
	await _p.partie.animateur.jouer([DemoEvolution.evenement(_demo, "final")])
	Engine.time_scale = 1.0
	assert_true(_p.fait_soir())
	var debut: int = Time.get_ticks_msec()
	await _p.partie.animateur.jouer([_demo.ev("crepuscule", {"toursRestants": 2})])
	assert_lt(Time.get_ticks_msec() - debut, 300, "déjà dit : on passe tout de suite")


## Devant la boutique, une ligne et rien d’autre : la caméra ne bouge pas, aucune scène ne s’ouvre.
func test_halte_sans_mouvement_de_camera() -> void:
	_demo.tour = _demo.tours_total
	_demo.joueur("j2")["position"] = _p.donnees.case_de_type("boutique")
	_demo.etape = "deplacement"
	await _etat()
	var avant: Vector3 = Vector3.INF
	for i: int in range(40):    # la caméra finit d’arriver, venue de loin
		if _p.camera.global_position.distance_to(avant) < 0.01:
			break
		avant = _p.camera.global_position
		await wait_seconds(0.25)
	avant = _p.camera.global_position
	_demo.etape = "halte"
	_demo.halte = {"joueurId": "j2", "lieu": "boutique", "nom": "La boutique", "caseId": _demo.joueur("j2")["position"]}
	_demo.attendus = ["j2"]
	await _etat()
	await wait_seconds(0.6)
	assert_lt(_p.camera.global_position.distance_to(avant), 0.25, "la caméra reste où elle est")
	assert_eq(_p.interface.vedette.phrase.text, "peut entrer à la boutique")
	assert_null(SceneProposition.en_cours(get_tree()))


## Le Blink se propose : gros plan, prix, question ; refusé, tout se range et rien n’est célébré.
func test_blink_propose_puis_laisse() -> void:
	_demo.joueur("j2")["pieces"] = 35
	_demo.joueur("j2")["position"] = _demo.case_blink
	_demo.etape = "blink"
	_demo.blink_propose = {"joueurId": "j2", "prix": 20}
	_demo.attendus = ["j2"]
	await _etat()
	assert_not_null(SceneProposition.en_cours(get_tree()))
	var e: Dictionary = _demo.etat_public()
	assert_null(e["phaseFinA"], "pas de compte à rebours")
	_demo.blink_propose = {}
	_demo.attendus = []
	_demo.etape = "deplacement"
	await _etat()
	await wait_seconds(0.4)
	assert_null(SceneProposition.en_cours(get_tree()))


func test_prix_du_blink_a_l_ecran() -> void:
	await _etat()
	assert_true(_p.interface.prix_blink.visible)
	assert_eq(_p.interface.prix_blink.prix, 20)
	_demo.nb_achats = 1
	await _etat()
	assert_eq(_p.interface.prix_blink.prix, 30)


## En promotion, la pastille garde le prix de la table ; la proposition montre celui du joueur et rappelle l’autre.
func test_prix_du_blink_en_promotion() -> void:
	_demo.joueur("j2")["position"] = _demo.case_blink
	_demo.etape = "blink"
	_demo.blink_propose = {"joueurId": "j2", "prix": 12}
	_demo.attendus = ["j2"]
	await _etat()
	assert_eq(_p.interface.prix_blink.prix, _p.partie.etat.prix_blink)
	var panneau: PanneauBlink = SceneProposition.en_cours(get_tree()).panneau
	assert_eq([panneau.prix, panneau.plein], [12, _p.partie.etat.prix_blink])
	_demo.blink_propose = {}
	_demo.attendus = []
	_demo.etape = "deplacement"
	await _etat()
	await wait_seconds(0.4)


## L’achat est secret : même si l’état disait ce que l’acheteur regarde, la télé n’en montrerait rien.
func test_la_boutique_ne_trahit_pas_l_acheteur() -> void:
	_demo.tour = _demo.tours_total
	_demo.joueur("j2")["pieces"] = 40
	_demo.joueur("j2")["position"] = _p.donnees.case_de_type("boutique")
	_demo.etape = "station"
	_demo.attendus = ["j2"]
	await _etat()
	await wait_seconds(1.5)
	var s: SceneStation = null
	for n: Node in _p.find_children("*", "SceneStation", true, false):
		s = n as SceneStation
	assert_not_null(s)
	if s == null:
		return
	for o: Dictionary in _demo._offre_station()["offres"]:
		var avant: int = s.en_vue
		var dite: Dictionary = _demo._offre_station()
		dite["regarde"] = o["objet"]
		s.actualiser(dite)
		assert_eq(s.en_vue, avant, str(o["objet"]))
		for i: int in range(s._objets.size()):
			if s._objets[i] != null:
				assert_almost_eq(s._objets[i].position.x, s._ancres_objet[i].x, 0.001, "tous restent sur l’étal")
	_demo.etape = "fin"
	_demo.attendus = []
	await _etat()


## La voix du jeu parle : musique et ambiance s’effacent, puis reviennent.
func test_la_voix_baisse_la_musique() -> void:
	Sons.voix(true)
	assert_true(Sons._voix_active)
	Sons.voix(false)
	assert_false(Sons._voix_active)
