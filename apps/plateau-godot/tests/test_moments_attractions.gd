extends GutTest
## Les moments des carrefours et des attractions, sur le vrai plateau : chacun dure ce que prévoit `rythme.json`, compte les
## bonnes pièces, ne laisse rien derrière lui ; et la télé rechargée au milieu d’une attraction ou d’un duel retrouve sa place.

const VITESSE: float = 5.0    # plus vite, sur un PC chargé, chaque attente dépasse d’une image et les durées ne veulent plus rien dire
## À cette vitesse, une image dure jusqu’à 0,2 s de jeu.
const TOLERANCE: float = 0.75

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
		_p.demo.free()
		_p.demo = null


func after_all() -> void:
	Engine.time_scale = 1.0
	_vue.free()


func before_each() -> void:
	Engine.time_scale = 1.0
	ZoneEcran.telephone = false
	_p.partie.animateur.interrompre()
	_demo = DemoPartie.new()
	autofree(_demo)
	_demo.partie = _p.partie
	_demo.preparer(_p.donnees, 8)
	for j: Dictionary in _demo.joueurs:
		j["pieces"] = 20
		j["position"] = "P05"
	_demo.actif = "j2"
	_demo.etape = "fin"
	_demo.attendus = []
	await _etat()
	_p.interface.places_reservees = [] as Array[Rect2]


## Le lecteur attend un court instant que les événements arrivent avant d’appliquer un état.
func _etat() -> void:
	_p.partie.recevoir_etat(_demo.etat_public())
	await wait_seconds(0.4)


func _poser(id: String, cid: String) -> void:
	_demo.joueur(id)["position"] = cid
	_p.poser_sur_case(id, cid)
	_p.replacer_toutes(false)


## Joue un groupe d’événements et renvoie sa durée en secondes de jeu.
func _jouer(evs: Array) -> float:
	Engine.time_scale = VITESSE
	var horloge: SceneTreeTimer = get_tree().create_timer(200.0)
	await _p.partie.animateur.jouer(evs)
	var duree: float = 200.0 - horloge.time_left
	Engine.time_scale = 1.0
	return duree


func _dure(cle: String, mesure: float, silence: bool = true) -> void:
	var prevu: float = Rythme.duree(cle)
	gut.p("%s : %.2f s mesurées pour %.1f s prévues%s" % [cle, mesure, prevu, " (dont 0,4 s de silence en plus)" if silence else ""])
	assert_between(mesure, prevu - 0.2, prevu + TOLERANCE + (Rythme.duree("pause_action") if silence else 0.0), cle)


func _pieces(id: String) -> int:
	return int(_p.joueur(id)["pieces"])


func test_tournesol_paye() -> void:
	_poser("j2", "C0")
	var avant: String = _demo.cote
	var evs: Array = DemoAttractions.ouvrir_la_route(_demo, _demo.joueur("j2"), "C0", _p.donnees.route_du_tournesol("ouest")[1])
	var groupes: Array = Regroupement.regrouper(evs)
	assert_eq(groupes.size(), 1, "payer et tourner : un seul geste")
	_dure("tournesol_tourne", await _jouer(groupes[0]))
	var t: Tournesol = _p.ancre_attraction("tournesol") as Tournesol
	assert_eq(avant, "est")
	assert_eq(t.cote, "ouest")
	assert_almost_eq(t.plante.rotation_degrees.y, float(Tournesol.ANGLES["ouest"]), 1.0)
	assert_eq(_pieces("j2"), 20 - EconomieDemo.TOURNESOL_PRIX)
	assert_eq(_p.interface.citerne.total, EconomieDemo.CITERNE_DEPART + EconomieDemo.TOURNESOL_PRIX, "le prix coule dans la Citerne")


## Le Tournesol s’enchaîne à l’annonce du tour sans l’allonger.
func test_debut_de_tour() -> void:
	var evs: Array = [_demo.ev("message", {"texte": "Tour 2 sur 8 : la navette 2 est ouverte."}), _demo.ev("tournesol", {"vers": "ouest", "joueurId": null})]
	var groupes: Array = Regroupement.regrouper(evs)
	assert_eq(groupes.size(), 1)
	_dure("debut_tour", await _jouer(groupes[0]))
	assert_eq((_p.ancre_attraction("tournesol") as Tournesol).cote, "ouest")


func test_citerne_videe() -> void:
	_poser("j2", "C0")
	_demo.citerne = 23
	var groupes: Array = Regroupement.regrouper(DemoAttractions.vider(_demo, _demo.joueur("j2")))
	assert_eq(groupes.size(), 1)
	_dure("citerne_videe", await _jouer(groupes[0]))
	assert_eq(_pieces("j2"), 43)
	var pastille: PastilleCiterne = _p.interface.citerne
	assert_eq(pastille.total, EconomieDemo.CITERNE_RESTE)
	assert_eq(pastille._nombre(), pastille.ardoise.text, "un seul nombre pour la pastille et l’ardoise")
	assert_eq(_p.interface._scene._fond, Charte.fond_joueur(_p.joueur("j2")["couleur"]), "l’annonce a le visage de celui qui gagne")


## Pendant le grand moment, l’ardoise se lit : la pastille reste fermée. Loin de la Clairière, elle s’ouvre quand le nombre change, le
## temps de le lire.
func test_pastille_ou_ardoise() -> void:
	_poser("j2", "C0")
	_demo.citerne = 23
	var pastille: PastilleCiterne = _p.interface.citerne
	_p.partie.animateur.jouer(Regroupement.regrouper(DemoAttractions.vider(_demo, _demo.joueur("j2")))[0])
	await wait_seconds(2.4)
	assert_true(pastille.en_grand, "la Citerne tient l’écran : pas de doublon")
	assert_false(pastille.visible)
	_p.partie.animateur.interrompre()
	_p.camera.regarder(_p.donnees.position_case("P05"), 16.0)
	_p.camera.snap()
	pastille.afficher(31, true)
	await wait_seconds(0.6)
	assert_false(pastille.en_grand)
	assert_true(pastille.visible, "le nombre change : elle s’ouvre")
	await wait_seconds(PastilleCiterne.LECTURE_S)
	assert_false(pastille.visible, "lu : elle se referme")
	var ailleurs: Camera3D = Camera3D.new()    # la boutique, le podium : l’étal occupe la place de la pastille
	ailleurs.add_to_group(Pion.CAMERA_A_PART)
	_p.add_child(ailleurs)
	ailleurs.make_current()
	pastille.afficher(33, true)
	await wait_seconds(0.6)
	assert_false(pastille.visible, "dans un lieu à part, elle se tait")
	ailleurs.free()
	_p.camera.make_current()


func test_pousse_et_peage() -> void:
	var j: Dictionary = _demo.joueur("j2")
	var evs: Array = DemoAttractions.planter(_demo, j, "P05")
	var groupes: Array = Regroupement.regrouper(evs)
	assert_eq(groupes.size(), 1, "l’objet utilisé ne fait pas un second moment")
	_dure("pousse_plantee", await _jouer(groupes[0]))
	var paie: Array = Regroupement.regrouper(DemoAttractions.peage(_demo, _demo.joueur("j3"), "P05"))
	assert_eq(paie.size(), 1)
	_dure("pousse_peage", await _jouer(paie[0]), false)
	assert_eq([_pieces("j3"), _pieces("j2")], [20 - EconomieDemo.PEAGE, 20 + EconomieDemo.PEAGE])
	# deux Pousses au plus : la troisième fait faner la plus ancienne, dans le même moment
	DemoAttractions.planter(_demo, j, "P10")
	var trois: Array = Regroupement.regrouper(DemoAttractions.planter(_demo, j, "P19"))
	assert_eq(trois.size(), 1)
	assert_eq(_demo.pousses.map(func(p: Dictionary) -> String: return p["caseId"]), ["P10", "P19"])
	_dure("pousse_plantee", await _jouer(trois[0]))


func _ouvrir_halte(id: String) -> SceneAttraction:
	_demo.etape = "attraction"
	_demo.attraction = {"id": id, "joueurId": "j2", "nom": DemoAttractions.NOMS[id], "consigne": "Que faire\u00a0?", "options": []}
	if id == "cueillette":
		_demo.attraction["cueillette"] = {"panier": 0, "cueillies": 0, "pommes": 6}
	_demo.attraction["options"] = DemoAttractions.options(_demo, _demo.joueur("j2"), id)
	_demo.attendus = ["j2"]    # la question est ouverte, sans compte à rebours
	for c: String in _p.donnees.ordre_ids:
		if DemoAttractions.ATTRACTION_DE.get(_p.donnees.type_case(c), "") == id:
			_poser("j2", c)
	await _etat()
	return SceneAttraction.en_cours(get_tree())


## Un pion à l’écran, de la tête au pied.
func _silhouette(pion: Pion) -> Rect2:
	var pied: Vector2 = _p.camera.unproject_position(pion.global_position)
	var tete: Vector2 = EtiquettesPions.point_tete(_p.camera, pion)
	var h: float = pied.y - tete.y
	return Rect2(pied.x - h * 0.4, tete.y, h * 0.8, h)


## La moitié haute, plus étroite : les yeux et ce qui les entoure.
func _visage(pion: Pion) -> Rect2:
	var s: Rect2 = _silhouette(pion)
	return Rect2(s.position.x + s.size.x * 0.2, s.position.y + s.size.y * 0.15, s.size.x * 0.6, s.size.y * 0.4)


func test_chaque_attraction_montre_son_choix() -> void:
	for id: String in DemoAttractions.NOMS.keys():
		for c: String in _p.donnees.ordre_ids:
			if DemoAttractions.ATTRACTION_DE.get(_p.donnees.type_case(c), "") == id:
				_poser("j3", _p.donnees.suivants(c)[0])
				_poser("j4", str(_demo._reculer(c, 1)[-1]))
		for tel: bool in [false, true]:    # le téléphone montré par la page télé repousse le panneau vers la gauche
			ZoneEcran.telephone = tel
			await _verifier_le_choix(id, "%s, téléphone %s" % [id, "montré" if tel else "caché"])
	ZoneEcran.telephone = false


## Le panneau dans la zone sûre ; l’attraction entière et le joueur, visage dégagé, entre les scores et lui.
func _verifier_le_choix(id: String, contexte: String) -> void:
	var s: SceneAttraction = await _ouvrir_halte(id)
	assert_not_null(s, contexte)
	if s == null:
		return
	assert_eq(s.panneau.options.size(), (_demo.attraction["options"] as Array).size(), contexte)
	var ecran: Rect2 = Rect2(Vector2(ZoneEcran.MARGE_X, ZoneEcran.MARGE_HAUT), ZoneEcran.TAILLE_REF - Vector2(2 * ZoneEcran.MARGE_X, 2 * ZoneEcran.MARGE_HAUT))
	var panneau: Rect2 = Rect2(s.panneau.position, s.panneau.size)
	assert_true(ecran.encloses(panneau), "%s : panneau hors de la zone sûre %s" % [contexte, panneau])
	if ZoneEcran.telephone:
		assert_false(panneau.intersects(ZoneEcran.TELEPHONE), "%s : panneau sous le téléphone" % contexte)
	await wait_seconds(1.6)    # la caméra arrive
	var libre: Rect2 = Rect2(_p.interface.cartes.rect().end.x, 0.0, s.panneau.position.x - _p.interface.cartes.rect().end.x, 1080.0 - ZoneEcran.MARGE_BAS - ZoneEcran.HAUTEUR_VEDETTE).grow(1.0)
	for p: Vector3 in SceneAttraction.reperes(_p.ancre_attraction(id), id):
		assert_true(libre.has_point(_p.camera.unproject_position(p)), "%s : caché ou hors de l’image (%s, place %s)" % [contexte, _p.camera.unproject_position(p), libre])
	assert_true(libre.encloses(_silhouette(_p.pions["j2"])), "%s : joueur caché (%s)" % [contexte, _silhouette(_p.pions["j2"])])
	for autre: String in ["j3", "j4"]:    # un pion sur la case d’après, un autre sur celle d’avant : aucun ne lui cache le visage
		var voisin: Rect2 = _silhouette(_p.pions[autre])
		assert_false(voisin.intersects(_visage(_p.pions["j2"])), "%s : le pion de %s cache %s (%s, %s)" % [contexte, (_p.pions[autre] as Pion).case_id, "j2", voisin, _visage(_p.pions["j2"])])
	_demo.etape = "fin"
	_demo.attendus = []
	await _etat()
	await wait_seconds(0.3)
	assert_null(SceneAttraction.en_cours(get_tree()), "%s : rangée" % contexte)
	assert_eq(_p.interface.places_reservees.size(), 0)


## Vu sur la télé : « La Cueillette » restait ouverte par-dessus « Duel de dés », et cachait l’un des deux joueurs.
func test_le_duel_ferme_l_attraction() -> void:
	await _ouvrir_halte("cueillette")
	_poser("j3", (_p.pions["j2"] as Pion).case_id)
	_p.partie.animateur.jouer([_demo.ev("duel", {"attaquantId": "j2", "defenseurId": "j3", "mise": 5})])
	await wait_seconds(0.5)
	assert_not_null(SceneDuel.en_cours(get_tree()))
	assert_null(SceneAttraction.en_cours(get_tree()), "le panneau se range avant le duel")
	assert_eq(_p.interface.places_reservees.size(), 0)
	_p.partie.animateur.interrompre()


## Vu sur la télé : arrivé pile sur la Serre sans une pièce, le joueur restait sous la colonne des scores, et la phrase ne disait
## pas de qui elle parlait. Chaque nouvel état remettait aussi le pion sur sa case, au milieu du choix.
func test_le_joueur_reste_a_cote_de_l_attraction() -> void:
	_poser("j2", "B1a")
	_demo.joueur("j2")["pieces"] = 0
	_demo.etape = "attraction"
	_demo.attraction = {"id": "serre", "joueurId": "j2", "nom": "Serre", "consigne": "", "options": []}
	await _etat()
	var place: Vector3 = SceneAttraction.place_du_joueur(_p.ancre_attraction("serre"), "serre")
	_p.partie.animateur.jouer([_demo.ev("attraction", {"joueurId": "j2", "attraction": "serre", "caseId": "B1a"})])
	await wait_seconds(1.0)
	assert_lt((_p.pions["j2"] as Pion).position.distance_to(place), 0.3, "il rejoint la Serre dès l’arrivée")
	await _etat()
	await wait_seconds(0.8)
	assert_lt((_p.pions["j2"] as Pion).position.distance_to(place), 0.3, "un nouvel état ne le ramène pas sur sa case")
	_p.partie.animateur.interrompre()
	_p.partie.animateur.jouer([_demo.ev("message", {"texte": "Rien à ta portée pour l’instant."})])
	await wait_seconds(0.2)
	assert_eq(_p.interface.vedette.nom.text, str(_p.joueur("j2")["pseudo"]))
	assert_eq(_p.interface.vedette.phrase.text, "n’a rien à sa portée")
	_demo.etape = "fin"
	_demo.attendus = []
	await _etat()
	await wait_seconds(1.0)
	assert_lt((_p.pions["j2"] as Pion).position.distance_to(_p.donnees.position_case("B1a")), 1.6, "puis il revient sur sa case")


func test_serre_et_lunette() -> void:
	await _ouvrir_halte("serre")
	var evs: Array = Regroupement.regrouper(DemoAttractions._effet(_demo, _demo.joueur("j2"), "graine"))
	assert_eq(evs.size(), 1, "payer, couler, recevoir : un seul moment")
	_dure("effet_case", await _jouer(evs[0]))
	assert_eq(_pieces("j2"), 20 - EconomieDemo.PRIX_GRAINE)
	_demo.etape = "fin"
	_demo.attendus = []
	_demo.attraction = {}
	await _etat()
	_demo.case_blink = "P11"
	await _ouvrir_halte("lunette")
	var libres: Array = DemoAttractions.options(_demo, _demo.joueur("j2"), "lunette")
	var envoi: Array = Regroupement.regrouper(DemoAttractions._effet(_demo, _demo.joueur("j2"), str(libres[0]["id"])))
	assert_eq(envoi.size(), 1)
	var duree: float = await _jouer(envoi[0])
	gut.p("lunette : %.2f s mesurées pour %.1f s prévues" % [duree, Rythme.duree("effet_case") + Rythme.duree("blink_deplace")])
	assert_between(duree, 5.0, Rythme.duree("effet_case") + Rythme.duree("blink_deplace") + TOLERANCE + 0.4)
	assert_eq(_p.case_blink, _demo.case_blink)


func test_pie() -> void:
	await _ouvrir_halte("pie")
	_poser("j4", "P31")
	var evs: Array = Regroupement.regrouper(DemoAttractions._effet(_demo, _demo.joueur("j2"), "pieces:j4"))
	assert_eq(evs.size(), 1)
	_dure("pie_vol", await _jouer(evs[0]))
	assert_eq([_pieces("j2"), _pieces("j4")], [25, 15])
	await wait_seconds(0.2)
	assert_true((_p.ancre_attraction("pie").find_child("Oiseau", true, false) as Node3D).visible, "l’oiseau est revenu sur son perchoir")
	assert_eq(get_tree().get_nodes_in_group(AnimateurPlateau.GROUPE_EFFETS).filter(func(n: Node) -> bool: return n is OiseauVol and not n.is_queued_for_deletion()).size(), 0)


## L’oiseau est le sujet : du perchoir à la victime la plus lointaine et retour, il ne quitte jamais la place libre de l’écran,
## même sur une télé qui n’affiche que huit images par seconde.
func test_on_suit_la_pie_tout_le_long() -> void:
	for cadence: int in [0, 8]:
		_poser("j4", _p.donnees.depart)
		await _ouvrir_halte("pie")
		await wait_seconds(1.5)
		var scores: Rect2 = _p.interface.cartes.rect()
		var place: Rect2 = Rect2(scores.end.x, 0.0, 1920.0 - scores.end.x, 1080.0 - ZoneEcran.MARGE_BAS - ZoneEcran.HAUTEUR_VEDETTE)
		var evs: Array = Regroupement.regrouper(DemoAttractions._effet(_demo, _demo.joueur("j2"), "pieces:j4"))
		Engine.max_fps = cadence
		_p.partie.animateur.jouer(evs[0])
		var debut: int = Time.get_ticks_msec()
		var vus: int = 0
		var perdus: PackedStringArray = PackedStringArray()
		while Time.get_ticks_msec() - debut < 5200:
			await get_tree().process_frame    # l’image précédente vient d’être dessinée : c’est elle qu’on juge
			for n: Node in get_tree().get_nodes_in_group(AnimateurPlateau.GROUPE_EFFETS):
				if n is OiseauVol and not n.is_queued_for_deletion():
					var corps: Vector3 = (n as OiseauVol).global_position + Vector3(0, 0.4, 0)
					vus += 1
					if _p.camera.is_position_behind(corps) or not place.has_point(_p.camera.unproject_position(corps)):
						perdus.append("%d ms : %s" % [Time.get_ticks_msec() - debut, _p.camera.unproject_position(corps).round()])
		Engine.max_fps = 0
		gut.p("Pie, limite %d images par seconde : %d images, %d hors de la place libre" % [cadence, vus, perdus.size()])
		assert_gt(vus, 15)
		assert_eq(perdus.size(), 0, "\n".join(perdus.slice(0, 12)))


func test_cueillette_gardee_puis_vereuse() -> void:
	var s: SceneAttraction = await _ouvrir_halte("cueillette")
	var arbre: ArbreCueillette = s.cueillette
	var repos: Array = arbre._places.duplicate()
	assert_eq(repos.size(), EconomieDemo.CUEILLETTE_POMMES)
	for k: int in [1, 2]:
		_dure("cueillette_pomme", await _jouer([_demo.ev("cueillette", {"joueurId": "j2", "temps": "pomme", "bonne": true, "panier": 3 * k, "cueillies": k})]))
	assert_eq(arbre.cueillies, 2)
	assert_not_null(SceneAttraction.en_cours(get_tree()), "la scène reste ouverte entre deux pommes")
	var fin: Array = Regroupement.regrouper([_demo.ev("cueillette", {"joueurId": "j2", "temps": "fin", "bonne": true, "panier": 6, "cueillies": 2}),
		_demo.ev("pieces", {"joueurId": "j2", "delta": 6, "raison": "Cueillette"})])
	assert_eq(fin.size(), 1)
	_dure("cueillette_fin", await _jouer(fin[0]))
	assert_eq(_pieces("j2"), 26)
	_demo.etape = "fin"
	_demo.attendus = []
	await _etat()
	s = await _ouvrir_halte("cueillette")
	_dure("cueillette_pomme", await _jouer([_demo.ev("cueillette", {"joueurId": "j2", "temps": "pomme", "bonne": false, "panier": 0, "cueillies": 0})]))
	var ver: Vector2 = _p.camera.unproject_position(s.cueillette._verte.global_position)
	var rayon: float = ver.distance_to(_p.camera.unproject_position(s.cueillette._verte.global_position + _p.camera.global_basis.x * ArbreCueillette.RAYON * 3.0))
	assert_false(_visage(_p.pions["j2"]).intersects(Rect2(ver - Vector2(rayon, rayon), Vector2(rayon, rayon) * 2.0)), "la véreuse laisse voir la tête que fait le joueur")
	_dure("cueillette_fin", await _jouer([_demo.ev("cueillette", {"joueurId": "j2", "temps": "fin", "bonne": false, "panier": 0, "cueillies": 0})]))
	assert_eq(_pieces("j2"), 20, "l’état du serveur fait foi")
	_demo.etape = "fin"
	_demo.attendus = []
	await _etat()
	await wait_seconds(0.3)
	var pommier: Node3D = _p.ancre_attraction("cueillette")
	for i: int in range(EconomieDemo.CUEILLETTE_POMMES):
		var pomme: Node3D = pommier.find_child("Pomme_%d" % i, true, false) as Node3D
		assert_true(pomme.visible and pomme.global_position.distance_to((repos[i] as Transform3D).origin) < 0.02, "Pomme_%d est revenue dans l’arbre" % i)


func test_duel() -> void:
	_poser("j2", "P10")
	_poser("j3", "P10")
	_dure("duel_annonce", await _jouer([_demo.ev("duel", {"attaquantId": "j2", "defenseurId": "j3", "caseId": "P10", "mise": 5})]))
	assert_not_null(SceneDuel.en_cours(get_tree()))
	_p.interface.etiquettes.bulle("j3", -5, Color.WHITE, 1.0)
	assert_false(_p.interface.etiquettes._bulles.has("j3"), "pas de bulle sur ses yeux : le titre et la colonne disent son gain")
	var evs: Array = [_demo.ev("duel_resultat", {"attaquantId": "j2", "defenseurId": "j3", "valeurs": {"j2": 6, "j3": 2}, "gagnantId": "j2", "montant": 5})]
	evs += _demo._transferer(_demo.joueur("j3"), _demo.joueur("j2"), 5, "Duel")
	var groupes: Array = Regroupement.regrouper(evs)
	assert_eq(groupes.size(), 1)
	_dure("duel_des", await _jouer(groupes[0]))
	assert_eq([_pieces("j2"), _pieces("j3")], [25, 15])
	await _etat()
	await wait_seconds(0.3)
	assert_null(SceneDuel.en_cours(get_tree()), "le duel se range quand le tour continue")
	assert_eq(_p.interface.etiquettes.sans_bulle.size(), 0)


## Rien n’a été annoncé à cette télé : elle vient de se recharger.
func test_recharger_au_milieu_d_un_duel() -> void:
	_poser("j2", "P10")
	_poser("j3", "P10")
	_demo.etape = "duel"
	_demo.duel = {"attaquantId": "j2", "defenseurId": "j3", "mise": 5, "valeurs": {"j3": 4}}
	await _etat()
	var s: SceneDuel = SceneDuel.en_cours(get_tree())
	assert_not_null(s)
	assert_eq(s._cartons.cartons.map(func(c: Dictionary) -> String: return c["etat"]), ["lance son dé", "dé lancé"], "qui a lancé, jamais la valeur")
	await wait_seconds(1.2)
	var r: Array[Rect2] = s._cartons.rects()
	assert_eq(r.size(), 2)
	assert_false(r[0].intersects(r[1]), "les deux noms se chevauchent")


func test_crepuscule() -> void:
	_demo.tour = 7
	_dure("crepuscule", await _jouer([_demo.ev("crepuscule", {"toursRestants": 2})]))
	await wait_process_frames(2)
	assert_true(_p.interface._compte_double, "le rappel reste à l’écran")
	assert_true(_p.interface.vedette.visible and _p.interface.etiquettes.visible, "l’annonce rend l’écran au jeu")
	_demo.tour = 1    # nouvelle partie sur la même télé : le jour revient
	await _etat()
	assert_false(_p.interface._compte_double)


## Une télé rechargée le soir, avec des Pousses et une Citerne pleine.
func test_etat_complet_au_rechargement() -> void:
	_demo.tour = 7
	_demo.cote = "ouest"
	_demo.citerne = 31
	_demo.pousses = [{"caseId": "P10", "joueurId": "j3"}, {"caseId": "P19", "joueurId": "j2"}]
	await _etat()
	assert_eq((_p.ancre_attraction("tournesol") as Tournesol).cote, "ouest")
	assert_eq(_p.interface.citerne.total, 31)
	assert_true(_p.interface._compte_double)
	assert_eq(_p.partie.etat.peage, EconomieDemo.PEAGE * 2)


## Une victime inconnue, une case absente : le moment se termine quand même, dans son temps.
func test_evenements_incomplets_ne_bloquent_pas() -> void:
	for e: Dictionary in [
		{"type": "tournesol", "vers": "nulle_part", "joueurId": "x"}, {"type": "citerne", "joueurId": "x", "delta": 2, "total": 12}, {"type": "citerne_videe"},
		{"type": "attraction"}, {"type": "cueillette"}, {"type": "pie"}, {"type": "pousse"}, {"type": "peage"}, {"type": "duel"}, {"type": "duel_resultat"}, {"type": "crepuscule"},
	]:
		_n += 1
		e["id"] = "vide%d" % _n
		assert_lt(await _jouer([e]), 8.0, str(e["type"]))
