extends GutTest
## Le dé, le compteur et les gains restent entièrement dans l’image, hors de la colonne des scores et de la carte
## vedette, pour chaque case du plateau (embranchements et navettes compris), chaque angle que la caméra
## peut y prendre et chaque distance de suivi. Mesure faite avec la vraie caméra et les vrais pions.

const TAILLES: Array[Vector2i] = [Vector2i(1920, 1080), Vector2i(1920, 1200)]
## Suivi normal, scène d’achat, bras raccourci par un décor.
const DISTANCES: Array[float] = [16.0, 12.0, 6.0]

var _vue: SubViewport = null


func _plateau(nb: int) -> Plateau:
	_vue = SubViewport.new()
	_vue.size = TAILLES[0]
	_vue.own_world_3d = true
	add_child_autofree(_vue)
	var p: Plateau = Plateau.new()
	p.id_plateau = "potager-saturne"
	_vue.add_child(p)
	if not p.complet:
		await wait_for_signal(p.construit, 120.0)
	var liste: Array = []
	var astres: PackedStringArray = Astres.ASTRES
	for i: int in range(nb):
		liste.append({"id": "j%d" % (i + 1), "pseudo": DemoPartie.NOMS_LONGS[i], "astre": astres[i], "couleur": Plateau.COULEURS_JOUEUR.keys()[i], "pieces": 0, "blinks": 0})
	p.creer_joueurs(liste)
	for pion: Pion in p.pions.values():
		pion.afficher_pseudo(true, true)
	p.interface.montrer_scores(true)    # on mesure un tour de jeu : la démo du plateau commence, elle, par l’ordre de passage
	return p


## Angles essayés sur une case : le sien, ceux des voisines (la caméra tourne en route) et les quatre quartiers.
func _angles(p: Plateau, cid: String) -> Array[float]:
	var angles: Array[float] = [p.yaw_pour_case(cid)]
	for v: String in p.donnees.suivants(cid):
		if not angles.has(p.yaw_pour_case(v)):
			angles.append(p.yaw_pour_case(v))
	for y: float in [0.0, 90.0, 180.0, -90.0]:
		if not angles.has(y):
			angles.append(y)
	return angles


## Boîte à l’écran des huit coins du dé, tel qu’il est vraiment placé devant la caméra.
func _boite_de(p: Plateau) -> Rect2:
	var r: Rect2 = Rect2()
	var d: float = De3D.TAILLE * 0.5
	for i: int in range(8):
		var coin: Vector3 = Vector3(d if i & 1 else -d, d if i & 2 else -d, d if i & 4 else -d)
		var e: Vector2 = p.camera.unproject_position(p.de.global_transform * coin)
		r = Rect2(e, Vector2.ZERO) if i == 0 else r.expand(e)
	return r


func test_de_compteur_et_gains_dans_l_image_sur_chaque_case() -> void:
	var p: Plateau = await _plateau(4)
	p.interface.afficher_tour(12, 12)
	p.actif_id = "j1"
	var actif: Pion = p.pions["j1"]
	var e: EtiquettesPions = p.interface.etiquettes
	var mesures: int = 0
	var fautes: PackedStringArray = PackedStringArray()
	for taille: Vector2i in TAILLES:
		_vue.size = taille
		var zone: Rect2 = ZoneEcran.action(Vector2(taille)).grow(0.5)
		for cid: String in p.donnees.ordre_ids:
			# les quatre pions sur la même case : le cas le plus chargé
			for id: String in p.pions.keys():
				p.poser_sur_case(id, cid)
			p.replacer_toutes(false)
			for yaw: float in _angles(p, cid):
				p.camera.suivre(actif)
				p.camera.regler_yaw(yaw)
				for distance: float in DISTANCES:
					p.camera.zoom(distance)
					p.camera.snap()
					var ou: String = "%s, angle %d, %d m, %s" % [cid, int(yaw), int(distance), taille]
					# 1. le dé
					actif.compteur_visible = false
					p.de.ancrer(p.camera, actif)
					p.de.en_jeu = true
					p.de._suivre_ecran()
					if not zone.encloses(_boite_de(p)) or not zone.encloses(p.de.rect_ecran(Vector2(taille))):
						fautes.append("dé : %s %s" % [ou, _boite_de(p)])
					e.ranger(-1.0)
					for id: String in e.places.keys():
						if ((e.places[id] as Dictionary)["bloc"] as Rect2).intersects(p.de.rect_ecran(Vector2(taille))):
							fautes.append("étiquette %s sous le dé : %s" % [id, ou])
					p.de.en_jeu = false
					# 2. le compteur, la bulle de pièces du joueur actif, et celle d’un autre joueur avec son nom
					actif.compteur_visible = true
					e.bulle("j1", -100, Color.RED, 99.0)
					e.bulle("j2", 100, Color.RED, 99.0)
					e.ranger(-1.0)
					e.effacer_bulles()
					var place: Dictionary = e.places.get("j1", {})
					if not place.has("compteur") or not place.has("bulle"):
						fautes.append("compteur absent : " + ou)
						continue
					for quoi: String in ["compteur", "bulle"]:
						if not zone.encloses(place[quoi]):
							fautes.append("%s : %s %s" % [quoi, ou, place[quoi]])
					# 3. les étiquettes ne se chevauchent pas
					var ids: Array = e.places.keys()
					for a: int in range(ids.size()):
						for b: int in range(a + 1, ids.size()):
							if ((e.places[ids[a]] as Dictionary)["bloc"] as Rect2).grow(-0.5).intersects((e.places[ids[b]] as Dictionary)["bloc"]):
								fautes.append("%s et %s se chevauchent : %s" % [ids[a], ids[b], ou])
					mesures += 1
	actif.compteur_visible = false
	gut.p("%d cadrages mesurés sur %d cases" % [mesures, p.donnees.ordre_ids.size()])
	assert_gt(mesures, 500)
	assert_eq(fautes.size(), 0, "\n".join(fautes.slice(0, 12)))


## Vol en arc d’une navette ou d’un déplacement forcé : le pion monte, le compteur reste dans l’image.
func test_compteur_pendant_un_vol() -> void:
	var p: Plateau = await _plateau(1)
	p.actif_id = "j1"
	var actif: Pion = p.pions["j1"]
	actif.compteur_visible = true
	var e: EtiquettesPions = p.interface.etiquettes
	var zone: Rect2 = ZoneEcran.action(Vector2(TAILLES[0])).grow(0.5)
	var vus: int = 0
	for cid: String in p.donnees.ordre_ids:
		p.poser_sur_case("j1", cid)
		p.replacer_toutes(false)
		p.camera.regler_yaw(p.yaw_pour_case(cid))
		p.camera.suivre(actif)
		p.camera.snap()
		var sol: Vector3 = actif.position
		for h: float in [0.0, 1.5, 4.0, 8.0, 14.0]:
			for cote: float in [-6.0, 0.0, 6.0]:
				actif.position = sol + Vector3(cote, h, 0)
				e.ranger(-1.0)
				vus += 1
				if not e.places.has("j1"):    # pion resté loin à côté de l’image : son compteur attend la caméra
					if cote == 0.0:
						fail_test("%s, %d m de haut : compteur absent" % [cid, int(h)])
					continue
				var c: Rect2 = (e.places["j1"] as Dictionary)["compteur"]
				if not zone.encloses(c):
					fail_test("%s, %d m de haut : %s" % [cid, int(h), c])
		actif.position = sol
	assert_gt(vus, 20)


## Un joueur de passage (Blink, Station, embranchement) reste bien visible : les pions déjà là s’écartent, puis reviennent.
func test_les_autres_font_place_au_joueur_de_passage() -> void:
	var p: Plateau = await _plateau(4)
	var cid: String = p.donnees.ordre_ids[12]
	for id: String in ["j2", "j3", "j4"]:
		p.poser_sur_case(id, cid)
	p.poser_sur_case("j1", p.donnees.ordre_ids[10])
	p.replacer_toutes(false)
	var avant: Vector3 = (p.pions["j2"] as Pion).position
	p.faire_place(cid)
	await get_tree().create_timer(0.5).timeout
	var centre: Vector3 = p.donnees.position_case(cid) + Vector3(0, Plateau.HAUT_CASE, 0)
	for id: String in ["j2", "j3", "j4"]:
		assert_gt((p.pions[id] as Pion).position.distance_to(centre), 1.0, "%s laisse le milieu libre" % id)
	p.refermer_place()
	await get_tree().create_timer(0.5).timeout
	assert_almost_eq((p.pions["j2"] as Pion).position, avant, Vector3.ONE * 0.05)


## Personne ne joue, dix pions sur une case, noms de douze lettres : aucun nom n’en recouvre un autre. Ceux qui
## ne tiennent pas se lisent dans la colonne des scores, dépliée à ce moment-là.
func test_dix_pions_sur_une_case_noms_separes() -> void:
	var p: Plateau = await _plateau(10)
	for cid: String in [p.donnees.ordre_ids[0], p.donnees.ordre_ids[13], p.donnees.ordre_ids[24]]:
		for id: String in p.pions.keys():
			p.poser_sur_case(id, cid)
		p.replacer_toutes(false)
		p.camera.regler_yaw(p.yaw_pour_case(cid))
		p.camera.suivre(p.pions["j1"])
		p.camera.snap()
		p.actif_id = ""
		var e: EtiquettesPions = p.interface.etiquettes
		e.ranger(-1.0)
		assert_gt(e.places.size(), 3, "%s : des noms affichés" % cid)
		var rects: Array = e.places.values().map(func(x: Dictionary) -> Rect2: return x["rect"])
		for a: int in range(rects.size()):
			assert_true(Rect2(0, 0, 1920, 1080).encloses(rects[a]), "%s : nom dans l’image" % cid)
			for b: int in range(a + 1, rects.size()):
				assert_false((rects[a] as Rect2).intersects(rects[b]), "%s : deux noms se chevauchent" % cid)


## Pendant un tour, la carte vedette nomme déjà le joueur actif : seul un autre joueur touché par un gain est nommé.
func test_noms_pendant_un_tour() -> void:
	var p: Plateau = await _plateau(3)
	p.de.visible = true    # le plateau rend visibles ses enfants en remplaçant le quai : le dé ne passe pas pour lancé
	for id: String in ["j1", "j2", "j3"]:
		p.poser_sur_case(id, p.donnees.ordre_ids[5])
	p.replacer_toutes(false)
	p.suivre_joueur("j1")
	p.camera.snap()
	var e: EtiquettesPions = p.interface.etiquettes
	e.ranger(-1.0)
	assert_eq(e.places.size(), 0, "aucun nom sur le plateau")
	e.bulle("j1", 4, Color.WHITE, 99.0)
	e.bulle("j2", -2, Color.WHITE, 99.0)
	e.ranger(-1.0)
	assert_eq(e.places.size(), 2)
	assert_false((e.places["j1"] as Dictionary).has("rect"), "le joueur actif n’est pas nommé deux fois")
	assert_true((e.places["j2"] as Dictionary).has("rect"), "le gain d’un autre joueur porte son nom")


## Un pion derrière la caméra n’est pas à l’image : son nom s’affichait au milieu, sur le pion du joueur actif.
func test_un_pion_derriere_la_camera_n_est_pas_nomme() -> void:
	var p: Plateau = await _plateau(10)
	p.poser_sur_case("j1", p.donnees.ordre_ids[20])
	p.suivre_joueur("j1")
	p.replacer_toutes(false)
	p.camera.snap()
	p.actif_id = ""
	var arriere: Vector3 = p.camera.global_position + p.camera.global_basis.z * 5.0
	for id: String in ["j2", "j3", "j4", "j5", "j6", "j7", "j8"]:
		p.poser_sur_case(id, p.donnees.ordre_ids[40])
		(p.pions[id] as Pion).position = arriere
	p.interface.etiquettes.ranger(-1.0)
	assert_eq(p.interface.etiquettes.places.keys(), ["j1"])


## À chaque embranchement (navettes comprises) : un panneau par route, dans l’image, sans rien couvrir d’utile.
func test_un_panneau_lisible_par_route() -> void:
	var p: Plateau = await _plateau(4)
	p.interface.afficher_tour(3, 8)
	p.actif_id = "j1"
	var actif: Pion = p.pions["j1"]
	var e: EtiquettesPions = p.interface.etiquettes
	var zone: Rect2 = ZoneEcran.action(Vector2(TAILLES[0])).grow(0.5)
	var vus: int = 0
	for cid: String in p.donnees.ordre_ids:
		var routes: PackedStringArray = PackedStringArray()
		for v: String in p.donnees.suivants(cid):
			routes.append(v)
		if routes.size() < 2:
			continue
		p.poser_sur_case("j1", cid)
		p.replacer_toutes(false)
		p.camera.suivre(actif)
		p.camera.regler_yaw(p.yaw_pour_case(cid))
		p.camera.snap()
		actif.afficher_compteur(2)
		p.montrer_choix_route(cid, routes)
		e.ranger(-1.0)
		assert_eq(e.panneaux.size(), routes.size(), "%s : un panneau par route" % cid)
		for i: int in range(e.panneaux.size()):
			var r: Rect2 = e.panneaux[i]["rect"]
			assert_true(zone.encloses(r), "%s : panneau hors de l’image" % cid)
			assert_false(r.intersects((e.places["j1"] as Dictionary)["bloc"]), "%s : panneau sur le compteur" % cid)
			assert_true(r.get_center().distance_to(e.panneaux[i]["point"]) < 330.0, "%s : panneau loin de sa flèche" % cid)
			for k: int in range(i):
				assert_false(r.intersects(e.panneaux[k]["rect"]), "%s : deux panneaux l’un sur l’autre" % cid)
			vus += 1
	gut.p("%d panneaux vérifiés" % vus)
	assert_gt(vus, 7)


func test_trois_des_restent_ensemble_et_dans_l_ecran() -> void:
	var taille: Vector2 = Vector2(1920, 1080)
	var zone: Rect2 = ZoneEcran.action(taille)
	var ecart: float = AnimateurPlateau.ECART_DES_PX
	for tete: Vector2 in [Vector2(960, 500), Vector2(-300, 40), Vector2(2400, 500), Vector2(700, 1500)]:
		var centres: Array[Vector2] = []
		for decalage: float in [-ecart, 0.0, ecart]:
			centres.append(De3D.centre_ecran(tete, decalage, taille, ecart))
			assert_true(zone.grow(0.5).has_point(centres[-1] - Vector2.ONE * De3D.RAYON_PX), "dé dans l’écran, tête en %s" % tete)
			assert_true(zone.grow(0.5).has_point(centres[-1] + Vector2.ONE * De3D.RAYON_PX), "dé dans l’écran, tête en %s" % tete)
		assert_almost_eq(centres[1].x - centres[0].x, ecart, 0.01, "les dés gardent leur écart au bord")
		assert_almost_eq(centres[2].x - centres[1].x, ecart, 0.01, "les dés gardent leur écart au bord")
	assert_gt(ecart, De3D.COTE_PX * 1.25, "posés, ils ne se touchent pas")
