extends GutTest
## Ce que la télé montre pendant les annonces et vu de loin, sur les trois plateaux : la caméra filme ce que le titre nomme, le titre
## ne cache pas ce qu’il présente, et aucun nom ne cache le Blink. Défauts vus à la relecture du 29/12/2026.

const ECRAN: Rect2 = Rect2(0, 0, 1920, 1080)
## Ce que nomme le titre de chaque palier (`evolution-moteur.ts`).
const NOMMES: Dictionary = {
	"rouges": ["rouge"], "boutique": ["boutique"], "chaos": ["chaos"], "jardin": ["cueillette"], "pie": ["vol_blink"],
	"attractions": ["serre", "lunette", "vol_blink", "cueillette"],
}

var _p: Plateau = null
var _demo: DemoPartie = null


func after_each() -> void:
	Engine.time_scale = 1.0


func test_potager() -> void:
	await _tout_controler("potager")


func test_port_brume() -> void:
	await _tout_controler("port-brume")


func test_potager_saturne() -> void:
	await _tout_controler("potager-saturne")


func _tout_controler(id: String) -> void:
	var vue: SubViewport = SubViewport.new()
	vue.size = Vector2i(1920, 1080)
	vue.own_world_3d = true
	add_child_autofree(vue)
	_p = Plateau.new()
	_p.id_plateau = id
	vue.add_child(_p)
	if not _p.complet:
		await wait_for_signal(_p.construit, 120.0)
	if _p.demo != null:
		_p.demo.free()
		_p.demo = null
	_demo = DemoPartie.new()
	autofree(_demo)
	_demo.partie = _p.partie
	_demo._noms_longs = true
	_demo.preparer(_p.donnees, 8)
	_demo.phase = "annonce_tour"
	_demo.actif = ""
	_demo.etape = ""
	_p.partie.recevoir_etat(_demo.etat_public())
	await wait_seconds(1.0)
	_le_blink_et_le_depart_se_voient(id)
	_les_quartiers_tiennent_sous_le_titre(id)
	await _le_vote_se_lit(id)
	await _les_routes_disent_leur_nom(id)
	await _les_annonces_filment_ce_qu_elles_nomment(id)
	_p.partie.animateur.interrompre()


# ---------------------------------------------------------------- mesures

func _cadre(points: Array[Vector3]) -> Rect2:
	var r: Rect2 = Rect2(_p.camera.unproject_position(points[0]), Vector2.ZERO)
	for x: Vector3 in points:
		r = r.expand(_p.camera.unproject_position(x))
	return r


func _titre() -> Rect2:
	return Rect2(_p.interface._scene.position, _p.interface._scene.size)


func _rect_case(cid: String) -> Rect2:
	return _cadre(Cadrage.bords_case(_p, cid, rad_to_deg(_p.camera.global_rotation.y)))


func _rect_blink() -> Rect2:
	var haut: float = MarqueurBlink.HAUTEUR if _p.ids_sur_case(_p.case_blink).is_empty() else MarqueurBlink.HAUTEUR_OCCUPEE
	var oeil: Vector3 = _p.position_blink() + Vector3(0, haut, 0)
	var cote: Vector3 = _p.camera.global_basis.x * 0.6
	return _cadre([oeil + cote, oeil - cote, oeil + Vector3(0, 0.5, 0)] as Array[Vector3]).merge(_rect_case(_p.case_blink))


func _rect_depart() -> Rect2:
	var pied: Vector3 = (_p.place_depart.find_child("Arche", false, false) as Node3D).global_position
	return _cadre([pied + Vector3(-1.9, 3.0, 0.2), pied + Vector3(1.9, 3.0, 0.2), pied + Vector3(1.9, 3.6, 0), pied + Vector3(-1.9, 3.6, 0)] as Array[Vector3])


## Un sujet visible en entier : dans l’image, hors du titre et de la colonne des scores.
func _se_voit(r: Rect2, contexte: String) -> void:
	assert_true(ECRAN.encloses(r), "%s sort de l’image (%s)" % [contexte, r])
	assert_false(r.intersects(_titre()), "%s passe sous le titre (%s, titre %s)" % [contexte, r, _titre()])
	assert_false(r.intersects(_p.interface.cartes.rect()), "%s passe sous les scores (%s)" % [contexte, r])


# ---------------------------------------------------------------- contrôles

func _les_annonces_filment_ce_qu_elles_nomment(plateau: String) -> void:
	_demo.evolue = true
	for id: String in _p.donnees.ouverture:
		if not NOMMES.has(id) and id != "navettes":
			continue
		_demo.tour = Evolution.tour_nouveaute(id, _demo.tours_total, _p.donnees)
		_p.partie.animateur.jouer([DemoEvolution.evenement(_demo, id)])
		await wait_seconds(0.4)
		_p.camera.snap()
		var ou: String = "%s, « %s »" % [plateau, id]
		if id == "navettes":
			var num: int = int((_p.donnees.navettes[0] as Dictionary)["id"])
			var poste: Vector3 = _p.navettes.poste(_p.navettes.quai_depart(num))
			_se_voit(_cadre([poste, poste + Vector3(0, 2.0, 0)] as Array[Vector3]), ou + " : le quai")
		else:
			var filmee: String = MomentsNouveaute.arret(_p.donnees, id, MomentsNouveaute._liste(_p.donnees, id, null))
			assert_has(NOMMES[id], _p.donnees.type_case(filmee), "%s : la caméra filme %s" % [ou, filmee])
			_se_voit(_rect_case(filmee), "%s : la case %s" % [ou, filmee])
			var b: Dictionary = _bache(id, _p.donnees.position_case(filmee))
			if not b.is_empty():
				var coins: Array[Vector3] = []
				for x: float in [-1.0, 1.0]:
					for z: float in [-1.0, 1.0]:
						for y: float in [0.0, 1.0]:
							coins.append((b["repere"] as Transform3D).orthonormalized() * Vector3((b["demi"] as Vector2).x * x, float(b["haut"]) * y, (b["demi"] as Vector2).y * z))
				_se_voit(_cadre(coins), ou + " : ce que la bâche découvre")
		_p.partie.animateur.interrompre()
		_p.interface.cacher_titre_scene()
		_p.montrer_nouveautes(null)


func _bache(id: String, pres_de: Vector3) -> Dictionary:
	var res: Dictionary = {}
	for q: Quartier in _p.quartiers.values():
		for b: Dictionary in q.bachables:
			var loin: float = (b["repere"] as Transform3D).origin.distance_to(pres_de)
			if str(b["cle"]) == id and (res.is_empty() or loin < (res["repere"] as Transform3D).origin.distance_to(pres_de)):
				res = b
	return res


## Vue d’ensemble à huit joueurs, noms longs, tous autour du Blink puis tous au départ : ni lui ni « DÉPART » ne sont cachés.
func _le_blink_et_le_depart_se_voient(plateau: String) -> void:
	var e: EtiquettesPions = _p.interface.etiquettes
	_p.camera.regler_yaw(0.0)
	_p.camera.ensemble(_p.donnees.centre())
	_p.camera.snap()
	var avant: String = _p.case_blink
	for lieu: String in Array(_p.donnees.emplacements_blink) + [_p.donnees.depart]:
		var autour: Array[String] = [lieu]
		if lieu != _p.donnees.depart:
			_p.placer_blink(lieu)
			autour = Cadrage.voisines(_p.donnees, lieu)
		var ids: Array = _p.pions.keys()
		for i: int in range(ids.size()):
			_p.poser_sur_case(ids[i], autour[i % autour.size()])
		_p.replacer_toutes(false)
		e.ranger(-1.0)
		var ou: String = "%s, joueurs autour de %s" % [plateau, lieu]
		assert_eq(e.places.size(), 8, "%s : chacun a son nom" % ou)
		for id: String in e.places:
			var nom: Rect2 = (e.places[id] as Dictionary)["bloc"]
			assert_false(nom.intersects(_rect_blink()), "%s : le nom de %s cache le Blink" % [ou, id])
			assert_false(nom.intersects(_rect_depart()), "%s : le nom de %s cache « DÉPART »" % [ou, id])
			for autre: String in e.places:
				assert_false(autre != id and nom.intersects((e.places[autre] as Dictionary)["bloc"]), "%s : deux noms se touchent" % ou)
	_p.placer_blink(avant)


func _les_quartiers_tiennent_sous_le_titre(plateau: String) -> void:
	var s: SceneEvenement = SceneEvenement.new()
	s.plateau = _p
	_p.add_child(s)
	_p.interface.titre_scene("Grand arrosage", "Au prochain tour, l’eau monte au Verger. Sur place : 5 pièces de moins. Ailleurs : 2 de plus.", Color.WHITE, 9.0)
	for q: String in _p.donnees.noms_quartiers():
		s._cadrer_quartier(q)
		_p.camera.snap()
		for cid: String in _p.donnees.ordre_ids:
			if _p.donnees.quartier(cid) == q and _p.donnees.navette_de_case(cid) == 0 and cid != _p.donnees.depart:
				_se_voit(_rect_case(cid), "%s, quartier %s : la case %s" % [plateau, q, cid])
	_p.interface.cacher_titre_scene()
	s.free()


## Les trois lieux du vote, vus de loin : trois noms, chacun relié à sa case, sans toucher ni un autre nom, ni le Blink, ni le titre.
func _le_vote_se_lit(plateau: String) -> void:
	var e: EtiquettesPions = _p.interface.etiquettes
	var donnees: Dictionary = DemoEvenement.donnees(_demo, "vote_blink")
	donnees["id"] = "vote_blink"
	var s: SceneEvenement = SceneEvenement.new()
	s.plateau = _p
	_p.add_child(s)
	MarquesEvenement.actualiser(_p, donnees)
	for titre: bool in [true, false]:
		if titre:
			_p.interface.titre_scene(donnees["nom"], donnees["texte"], Color.WHITE, 9.0)
		else:
			_p.interface.cacher_titre_scene()
		s._cadrer_plateau()
		_p.camera.snap()
		e.ranger(-1.0)
		var noms: Array = e.get("enseignes") if e.get("enseignes") != null else []
		assert_eq(noms.size(), (donnees["cases"] as Array).size(), "%s : un nom par lieu" % plateau)
		for i: int in range(noms.size()):
			var r: Rect2 = noms[i]["rect"]
			var ou: String = "%s, « %s »" % [plateau, noms[i]["texte"]]
			assert_true(_p.interface.zone_etiquettes().encloses(r), "%s sort de l’image (%s)" % [ou, r])
			assert_false(r.intersects(_rect_blink()), ou + " touche le Blink")
			assert_true(bool(noms[i]["trait"]), ou + " est relié à sa case")
			if titre:
				assert_false(r.intersects(_titre()), ou + " touche le titre")
			for cid: String in donnees["cases"]:
				assert_false(r.intersects(_rect_case(cid)), "%s couvre %s" % [ou, cid])
			for k: int in range(i):
				assert_false(r.intersects(noms[k]["rect"]), ou + " touche un autre lieu")
			for id: String in e.places:
				assert_false(r.intersects((e.places[id] as Dictionary)["bloc"]), "%s touche le nom de %s" % [ou, id])
	MarquesEvenement.actualiser(_p, {})
	e.ranger(-1.0)
	assert_eq((e.get("enseignes") as Array).size() if e.get("enseignes") != null else 0, 0, "%s : le vote fini, plus de noms" % plateau)
	s.free()
	await wait_seconds(0.5)


## Au choix d’une route, un panneau est du côté de sa flèche ; passé de l’autre côté du pion sans trait, on le prenait pour son nom.
func _les_routes_disent_leur_nom(plateau: String) -> void:
	var e: EtiquettesPions = _p.interface.etiquettes
	_demo.phase = "tour_joueur"
	_demo.actif = "j2"
	for cid: String in _p.donnees.ordre_ids:
		if cid == _p.donnees.depart or _p.donnees.suivants_ouverts(cid, 0).size() < 2:
			continue
		_demo.joueur("j2")["position"] = cid
		_demo.etape = "fin"
		_p.partie.recevoir_etat(_demo.etat_public())
		await wait_seconds(0.5)
		_demo.etape = "route"
		_p.partie.recevoir_etat(_demo.etat_public())
		await wait_until(func() -> bool: return not e.panneaux.is_empty(), 3.0)
		await wait_seconds(0.1)
		_p.camera.snap()
		e._ecarts_panneaux.clear()
		e.ranger(-1.0)
		var pion: Pion = _p.pions["j2"]
		var milieu: Vector2 = _p.camera.unproject_position(pion.global_position + Vector3.UP * pion.hauteur * 0.5)
		assert_eq(e.panneaux.size(), _p.fleches.panneaux.size(), "%s, choix en %s : un panneau par route" % [plateau, cid])
		for f: Dictionary in _p.fleches.panneaux:
			var fleche: Vector2 = _p.camera.unproject_position(f["point"])
			for pan: Dictionary in e.panneaux:
				if str(pan["texte"]).to_lower() == str(f["texte"]).to_lower() and not bool(pan["trait"]):
					assert_gt(((pan["rect"] as Rect2).get_center() - milieu).dot(fleche - milieu), 0.0, "%s, choix en %s : « %s » est de l’autre côté du pion, sans trait" % [plateau, cid, pan["texte"]])
	_demo.etape = "fin"
	_demo.actif = ""
	_demo.phase = "annonce_tour"
	_p.partie.recevoir_etat(_demo.etat_public())
	await wait_seconds(0.5)
