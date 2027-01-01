extends GutTest
## Les plans que toute la table regarde sans que personne joue : le départ, l’ordre de passage, l’annonce du tour, et la
## carte du joueur en marche. Défauts vus sur la télé le 22/12/2026, dans une partie à huit : un nom absent, des noms sur les
## yeux des pions, la moitié d’un carrefour sous les scores, deux nombres de cases différents à l’écran.

const NOMBRES: Array[int] = [8, 3]
const ROUTES: Array[String] = ["C0", "CE1", "CE2", "CE3", "CO1", "CO2", "CO3"]

var _vue: SubViewport = null
var _p: Plateau = null
var _demo: DemoPartie = null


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
	ZoneEcran.telephone = false
	_vue.free()


func after_each() -> void:
	ZoneEcran.telephone = false
	_p.partie.animateur.interrompre()


func _partie_a(nombre: int, phase: String) -> void:
	_p.partie.animateur.interrompre()
	_demo = DemoPartie.new()
	autofree(_demo)
	_demo.partie = _p.partie
	_demo._noms_longs = true
	_demo.preparer(_p.donnees, nombre)
	_demo.phase = phase
	_demo.actif = ""
	_demo.etape = ""
	_p.partie.recevoir_etat(_demo.etat_public())
	await wait_seconds(1.2)    # l’état, puis les pions neufs qui rejoignent leur socle
	_p.camera.snap()
	_p.interface.etiquettes.ranger(-1.0)


## Les yeux d’un pion à l’écran : ce que rien ne doit couvrir.
func _yeux(pion: Pion) -> Rect2:
	var c: Camera3D = _p.camera
	var pied: Vector2 = c.unproject_position(pion.global_position)
	var tete: Vector2 = EtiquettesPions.point_tete(c, pion)
	var h: float = pied.y - tete.y
	return Rect2(pied.x - h * 0.24, tete.y + h * 0.24, h * 0.48, h * 0.24)


## Ce que l’interface couvre vraiment, d’après ce qui est visible.
func _couvert() -> Dictionary:
	var i: Interface = _p.interface
	var res: Dictionary = {}
	if i.cartes.visible:
		res["la colonne des scores"] = i.cartes.rect()
	if i.citerne.visible and i.citerne.modulate.a > 0.0 and i.citerne.self_modulate.a > 0.1:
		res["la pastille de la Citerne"] = Rect2(i.citerne.position, i.citerne.size)
	if i.vedette.modulate.a > 0.01:
		res["la carte du joueur"] = Rect2(i.vedette.position, i.vedette.size)
	for r: Rect2 in i.places_reservees:
		res["le panneau"] = r
	if i._scene_visible:
		res["le titre"] = Rect2(i._scene.position, i._scene.size)
	if ZoneEcran.telephone:
		res["le téléphone"] = ZoneEcran.TELEPHONE
	return res


## Chacun a son nom, sur les yeux de personne, sous aucun titre.
func _verifier_les_noms(contexte: String) -> void:
	var e: EtiquettesPions = _p.interface.etiquettes
	var ecran: Rect2 = Rect2(ZoneEcran.MARGE_X, ZoneEcran.MARGE_HAUT, 1920.0 - 2.0 * ZoneEcran.MARGE_X, 1080.0 - 2.0 * ZoneEcran.MARGE_HAUT)
	for id: String in _p.pions.keys():
		var pion: Pion = _p.pions[id]
		assert_true((e.places.get(id, {}) as Dictionary).has("rect"), "%s : %s n’a pas son nom" % [contexte, pion.pseudo])
		if not e.places.has(id):
			continue
		var nom: Rect2 = (e.places[id] as Dictionary)["rect"]
		assert_true(ecran.encloses(nom), "%s : le nom de %s sort de la zone sûre (%s)" % [contexte, pion.pseudo, nom])
		for autre: String in _p.pions.keys():
			assert_false(nom.intersects(_yeux(_p.pions[autre])), "%s : le nom de %s couvre les yeux de %s" % [contexte, pion.pseudo, (_p.pions[autre] as Pion).pseudo])
			if autre != id and e.places.has(autre):
				assert_false(nom.intersects((e.places[autre] as Dictionary)["rect"]), "%s : deux noms se chevauchent" % contexte)
		for quoi: String in _couvert():
			assert_false(nom.intersects(_couvert()[quoi]), "%s : %s couvre le nom de %s" % [contexte, quoi, pion.pseudo])
			assert_false(_yeux(pion).intersects(_couvert()[quoi]), "%s : %s couvre les yeux de %s" % [contexte, quoi, pion.pseudo])


func test_au_depart_chacun_a_son_nom() -> void:
	for n: int in NOMBRES:
		for tel: bool in [false, true]:
			ZoneEcran.telephone = tel
			await _partie_a(n, "ordre_passage")
			assert_eq(_p.pions.size(), n)
			assert_eq(_p.interface.etiquettes.places.size(), n)
			_verifier_les_noms("Départ à %d%s" % [n, ", téléphone montré" if tel else ""])


func test_l_ordre_de_passage_laisse_voir_les_pions() -> void:
	for n: int in NOMBRES:
		await _partie_a(n, "ordre_passage")
		var ids: Array = _demo.joueurs.map(func(j: Dictionary) -> String: return str(j["id"]))
		var valeurs: Dictionary = {}
		for id: String in ids:
			valeurs[id] = 6
		_p.partie.animateur.jouer([_demo.ev("ordre_passage", {"valeurs": valeurs, "ordre": ids})])
		await wait_seconds(Rythme.duree("de") + 0.5)
		assert_true(_p.interface._scene_visible, "le bandeau est là")
		_p.interface.etiquettes.ranger(-1.0)
		_verifier_les_noms("Ordre de passage à %d" % n)
		await _verifier_les_rangs(n)
		_p.partie.animateur.interrompre()


## Le premier dans le titre, à sa couleur ; un numéro aux pieds de chacun, sur le nom et les yeux de personne.
func _verifier_les_rangs(n: int) -> void:
	var e: EtiquettesPions = _p.interface.etiquettes
	assert_eq(_p.interface._scene.titre.text, "%s commence" % _demo.joueurs[0]["pseudo"])
	await wait_until(func() -> bool: return e.rangs.size() == n, 8.0)
	assert_true(_p.interface._scene_visible, "le dernier numéro s’ouvre avant que le titre se ferme")
	assert_eq(e.rangs.keys(), _demo.joueurs.map(func(j: Dictionary) -> String: return str(j["id"])))
	assert_eq(e.rangs.values().map(func(r: Dictionary) -> int: return r["rang"]), range(1, n + 1))
	for id: String in e.rangs:
		var place: Rect2 = e.place_du_rang(_p.pions[id])
		assert_true(Rect2(0, 0, 1920, 1080).encloses(place), "%d joueurs : le numéro de %s sort de l’image (%s)" % [n, id, place])
		for autre: String in _p.pions.keys():
			assert_false(place.intersects(_yeux(_p.pions[autre])) or place.intersects((e.places[autre] as Dictionary)["rect"]), "%d joueurs : le numéro de %s couvre %s" % [n, id, autre])


## Le Tournesol, la Citerne et les deux routes entières se voient pendant qu’on lit laquelle s’ouvre.
func test_l_annonce_du_tour_montre_les_deux_routes() -> void:
	for n: int in NOMBRES:
		for cote: String in ["ouest", "est"]:
			for tel: bool in [false, true]:
				ZoneEcran.telephone = tel
				await _partie_a(n, "annonce_tour")
				_p.partie.animateur.jouer([_demo.ev("message", {"texte": "Tour 2 sur 8 : la navette 2 est ouverte."}), _demo.ev("tournesol", {"vers": cote, "joueurId": null})])
				await wait_seconds(3.0)
				var contexte: String = "Tour à %d, route à l’%s%s" % [n, cote, ", téléphone montré" if tel else ""]
				var zone: Rect2 = Rect2(ZoneEcran.MARGE_X, 0, 1920.0 - 2.0 * ZoneEcran.MARGE_X, 1080.0 - ZoneEcran.MARGE_BAS)
				var droite: Vector3 = _p.camera.global_basis.x
				var points: Dictionary = {}
				for cid: String in ROUTES:
					for s: float in [-0.95, 0.0, 0.95]:
						points["%s %+.0f" % [cid, s]] = _p.donnees.position_case(cid) + droite * s + Vector3(0, 0.25, 0)
				var fleur: Tournesol = _p.ancre_attraction("tournesol") as Tournesol
				points["le pied du Tournesol"] = fleur.global_position
				var tete: Vector3 = fleur.tete.global_position
				for s: float in [-0.9, 0.9]:
					points["la tête du Tournesol %+.0f" % s] = tete + droite * s
				for nom: String in points:
					var e: Vector2 = _p.camera.unproject_position(points[nom])
					assert_true(zone.has_point(e), "%s : %s sort de l’image (%s)" % [contexte, nom, e])
					for quoi: String in _couvert():
						assert_false((_couvert()[quoi] as Rect2).has_point(e), "%s : %s couvre %s" % [contexte, quoi, nom])
				_p.partie.animateur.interrompre()
				assert_true(_p.interface.cartes.visible, "les scores reviennent toujours")


## Le compteur au-dessus du pion dit combien de cases il reste : la carte n’en donne pas un autre, et ne parle plus de la
## Serre une fois la Serre passée.
func test_la_carte_suit_le_pion_en_marche() -> void:
	await _partie_a(10, "tour_joueur")
	_demo.actif = "j2"
	_demo.joueur("j2")["position"] = "P02"
	_p.partie.recevoir_etat(_demo.etat_public())
	await wait_seconds(0.4)
	var vus: Dictionary = {}
	var pion: Pion = _p.pions["j2"]
	pion.pas_fini.connect(func(_k: int, _ou: Vector3) -> void: vus[pion.case_id] = _p.interface.vedette.phrase.text, CONNECT_DEFERRED)
	var evs: Array = []
	var d: String = "P02"
	var suite: Array[String] = ["B1a", "B1b", "B1c", "B1d"]
	for i: int in range(suite.size()):
		evs.append(_demo.ev("pas", {"joueurId": "j2", "de": d, "vers": suite[i], "restants": 4 - i}))
		d = suite[i]
	_p.partie.animateur.jouer(evs)
	await wait_seconds(0.1)
	assert_string_contains(_p.interface.vedette.phrase.text, "vers la Serre", "au carrefour, la route choisie est dite")
	var chiffre: RegEx = RegEx.create_from_string("[0-9]")
	assert_null(chiffre.search(_p.interface.vedette.phrase.text), "un seul nombre de cases à l’écran : %s" % _p.interface.vedette.phrase.text)
	await wait_seconds(Rythme.duree("saut_case") * 4.0 + 0.8)
	assert_eq(vus.size(), 4, "quatre cases franchies")
	for cid: String in ["B1b", "B1c", "B1d"]:
		assert_false(str(vus.get(cid, "la Serre")).contains("Serre"), "%s : la Serre est derrière lui (%s)" % [cid, vus.get(cid)])
		assert_null(chiffre.search(str(vus.get(cid, "0"))), "%s : %s" % [cid, vus.get(cid)])


## Les noms reviennent à leur place, jamais à celle d’avant : entre-temps, la caméra a pu traverser la carte.
func test_les_noms_reviennent_au_bon_endroit() -> void:
	await _partie_a(6, "ordre_passage")
	var e: EtiquettesPions = _p.interface.etiquettes
	assert_eq(e.places.size(), 6, "au départ, les noms se lisent")
	e.visible = false
	_p.camera.regarder(_p.donnees.position_case("C0"), 30.0)
	_p.camera.snap()
	e.visible = true    # aucune image ne passe entre les deux : la suivante dessine ces places-là
	assert_gt(e.places.size(), 0, "la rangée de départ se voit encore, au loin")
	for id: String in e.places.keys():
		var tete: Vector2 = EtiquettesPions.point_tete(_p.camera, _p.pions[id])
		assert_almost_eq((e.places[id]["tete"] as Vector2).distance_to(tete), 0.0, 1.0, "%s est nommé là où il est" % id)


## Rien ne cache ces cases : ni la colonne, ni la carte du joueur, ni un panneau, ni une étiquette de route.
func _verifier_les_cases(cids: Array, contexte: String) -> void:
	var couvert: Dictionary = _couvert()
	for pan: Dictionary in _p.interface.etiquettes.panneaux:
		couvert["« %s »" % pan["texte"]] = (pan["rect"] as Rect2).grow(-4.0)
	var zone: Rect2 = Rect2(ZoneEcran.MARGE_X, 0, 1920.0 - 2.0 * ZoneEcran.MARGE_X, 1080.0 - ZoneEcran.MARGE_BAS)
	for cid: String in cids:
		for k: int in range(12):
			var bord: Vector3 = _p.donnees.position_case(cid) + Vector3(0.92, 0, 0).rotated(Vector3.UP, TAU * k / 12.0) + Vector3(0, Plateau.HAUT_CASE, 0)
			var e: Vector2 = _p.camera.unproject_position(bord)
			assert_true(zone.has_point(e), "%s : %s sort de l’image (%s)" % [contexte, cid, e.round()])
			for quoi: String in couvert:
				if (couvert[quoi] as Rect2).has_point(e):
					fail_test("%s : %s couvre %s (%s)" % [contexte, quoi, cid, e.round()])


## La carte du joueur ne mord sur aucune case dont le milieu est à l’image, même loin du sujet.
func _verifier_la_carte(contexte: String) -> void:
	var carte: Rect2 = Rect2(_p.interface.vedette.position, _p.interface.vedette.size)
	assert_gt(_p.interface.vedette.modulate.a, 0.9, contexte)
	for cid: String in _p.donnees.ordre_ids:
		var centre: Vector3 = _p.donnees.position_case(cid) + Vector3(0, Plateau.HAUT_CASE, 0)
		if _p.camera.is_position_behind(centre) or not Rect2(0, 0, 1920, 1080).has_point(_p.camera.unproject_position(centre)):
			continue
		for k: int in range(12):
			var e: Vector2 = _p.camera.unproject_position(centre + Vector3(0.92, 0, 0).rotated(Vector3.UP, TAU * k / 12.0))
			assert_false(carte.has_point(e), "%s : la carte couvre %s (%s)" % [contexte, cid, e.round()])


## À chaque carrefour, le joueur et la table voient d’où l’on vient et où l’on peut aller.
func test_rien_ne_cache_un_carrefour() -> void:
	await _partie_a(10, "tour_joueur")
	var carrefours: Array = Array(_p.donnees.ordre_ids).filter(func(c: String) -> bool: return c != _p.donnees.depart and _p.donnees.suivants_ouverts(c, 0).size() > 1)
	assert_has(carrefours, "C0")
	var vers_la_citerne: int = 0
	for tel: bool in [false, true]:
		ZoneEcran.telephone = tel
		for cid: String in carrefours:
			_demo.actif = "j2"
			_demo.joueur("j2")["position"] = cid
			_demo.etape = "fin"
			_p.partie.recevoir_etat(_demo.etat_public())
			await wait_seconds(0.5)    # il est sur sa case avant que les flèches s’ouvrent
			_demo.etape = "route"
			_p.partie.recevoir_etat(_demo.etat_public())
			var e: EtiquettesPions = _p.interface.etiquettes
			# L’état s’applique après DELAI_REPOS_S : sur une machine chargée, 0,3 s ne suffisait pas toujours.
			await wait_until(func() -> bool: return not e.panneaux.is_empty(), 3.0)
			await wait_seconds(0.1)
			_p.camera.snap()
			e._ecarts_panneaux.clear()
			e.ranger(-1.0)
			var contexte: String = "Choix en %s%s" % [cid, ", téléphone montré" if tel else ""]
			_verifier_les_cases(Cadrage.voisines(_p.donnees, cid), contexte)
			assert_eq(e.panneaux.size(), _p.donnees.suivants_ouverts(cid, 0).size(), "%s : une étiquette par route" % contexte)
			if _p.fleches.panneaux.any(func(f: Dictionary) -> bool: return f["texte"] == Recit.LIEUX["clairiere"][1]):
				vers_la_citerne += 1
				assert_true(_p.interface.citerne.visible or _p.interface.citerne.en_grand, "%s : ce que contient la Citerne se lit" % contexte)
			for pan: Dictionary in e.panneaux:
				assert_lt((pan["bout"] as Vector2).distance_to(pan["point"]), 110.0, "%s : « %s » est loin de sa flèche" % [contexte, pan["texte"]])
				assert_false((pan["rect"] as Rect2).intersects(_yeux(_p.pions["j2"])), "%s : « %s » couvre ses yeux" % [contexte, pan["texte"]])
	assert_gt(vers_la_citerne, 0)
	_demo.etape = "fin"
	_p.partie.recevoir_etat(_demo.etat_public())


## Payer le Tournesol : la fleur tourne, le carrefour reste entier.
func test_rien_ne_cache_la_route_payee() -> void:
	await _partie_a(10, "tour_joueur")
	for vers: String in ["ouest", "est"]:
		_demo.actif = "j2"
		_demo.joueur("j2")["position"] = "C0"
		_demo.etape = "route"
		_p.partie.recevoir_etat(_demo.etat_public())
		await wait_seconds(0.5)
		_p.partie.animateur.jouer([_demo.ev("pieces", {"joueurId": "j2", "delta": -5, "raison": "Tournesol"}), _demo.ev("tournesol", {"vers": vers, "joueurId": "j2"})])
		await wait_seconds(1.6)
		_verifier_les_cases(Cadrage.voisines(_p.donnees, "C0"), "Route payée vers l’%s" % vers)
		_verifier_la_carte("Route payée vers l’%s" % vers)
		_p.partie.animateur.interrompre()


## Pendant le choix, la case de l’attraction se voit : on comprend où il faut passer pour y avoir droit.
func test_rien_ne_cache_la_case_de_l_attraction() -> void:
	await _partie_a(10, "tour_joueur")
	for tel: bool in [false, true]:
		ZoneEcran.telephone = tel
		for id: String in ["serre", "lunette", "pie", "cueillette"]:
			var cid: String = ""
			for c: String in _p.donnees.ordre_ids:
				if DemoAttractions.ATTRACTION_DE.get(_p.donnees.type_case(c), "") == id:
					cid = c
			_demo.actif = "j2"
			_demo.joueur("j2")["position"] = cid
			_demo.etape = "attraction"
			_demo.attraction = {"id": id, "joueurId": "j2", "nom": DemoAttractions.NOMS[id], "consigne": "Que faire\u00a0?", "options": []}
			if id == "cueillette":
				_demo.attraction["cueillette"] = {"panier": 6, "cueillies": 2, "pommes": 6}
			_demo.attraction["options"] = DemoAttractions.options(_demo, _demo.joueur("j2"), id)
			_demo.attendus = ["j2"]
			_p.partie.recevoir_etat(_demo.etat_public())
			await wait_seconds(0.5)
			_p.camera.snap()
			_verifier_les_cases([cid], "%s%s" % [DemoAttractions.NOMS[id], ", téléphone montré" if tel else ""])
			_demo.etape = "fin"
			_demo.attendus = []
			_p.partie.recevoir_etat(_demo.etat_public())
			await wait_seconds(0.3)


## Le Blink se pose : on le voit, avec les cases voisines ; la tête du Tournesol ne cache rien.
func test_on_voit_ou_le_blink_se_pose() -> void:
	await _partie_a(10, "tour_joueur")
	_demo.actif = "j2"
	_demo.joueur("j2")["position"] = "B2c"
	_p.partie.recevoir_etat(_demo.etat_public())
	await wait_seconds(0.4)
	for vers: String in ["CE1", "CO1"]:
		if not _p.donnees.emplacements_blink.has(vers):
			continue
		_p.partie.animateur.jouer([_demo.ev("blink_deplace", {"de": _p.case_blink, "vers": vers})])
		await wait_seconds(Rythme.duree("blink_deplace") * 0.92)
		_verifier_les_cases([vers], "Blink en %s" % vers)
		var fleur: Tournesol = _p.ancre_attraction("tournesol") as Tournesol
		var tete: Vector2 = _p.camera.unproject_position(fleur.tete.global_position)
		var rayon: float = tete.distance_to(_p.camera.unproject_position(fleur.tete.global_position + _p.camera.global_basis.x * 1.0))
		for cid: String in Cadrage.voisines(_p.donnees, vers):
			assert_gt(_p.camera.unproject_position(_p.donnees.position_case(cid)).distance_to(tete), rayon, "la tête du Tournesol cache %s" % cid)
		_p.partie.animateur.interrompre()
