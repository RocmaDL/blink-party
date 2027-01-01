extends GutTest
## Place de départ (une place par joueur) et vaisseaux à quai, sur la vraie scène du plateau.

func _plateau(nb: int) -> Plateau:
	# une vraie image de 1920 × 1080 : sans fenêtre, la vue principale n’a pas cette taille
	var vue: SubViewport = SubViewport.new()
	vue.size = Vector2i(ZoneEcran.TAILLE_REF)
	vue.own_world_3d = true
	add_child_autofree(vue)
	var p: Plateau = Plateau.new()
	p.id_plateau = "potager-saturne"
	vue.add_child(p)
	if not p.complet:
		await wait_for_signal(p.construit, 120.0)
	var liste: Array = []
	for i: int in range(nb):
		liste.append({"id": "j%d" % (i + 1), "pseudo": "Joueur %d" % (i + 1), "astre": Astres.ASTRES[i], "couleur": Plateau.COULEURS_JOUEUR.keys()[i], "pieces": 0, "blinks": 0})
	p.creer_joueurs(liste)
	return p


func test_chacun_sa_place_et_la_meme_jusqu_au_depart() -> void:
	for nb: int in [3, 8, 10]:
		var p: Plateau = await _plateau(nb)
		for id: String in p.pions.keys():
			p.poser_sur_case(id, "D0")
		p.replacer_toutes(false)
		var avant: Dictionary = {}
		for id: String in p.pions.keys():
			var pion: Pion = p.pions[id]
			avant[id] = pion.position
			for autre: String in p.pions.keys():
				if autre != id:
					assert_gt(pion.position.distance_to((p.pions[autre] as Pion).position), 1.6, "%s et %s se gênent" % [id, autre])
		# le premier joueur part : personne d’autre ne bouge
		p.actif_id = "j1"
		p.poser_sur_case("j1", "P02")
		p.replacer_toutes(false)
		for id: String in p.pions.keys():
			if id != "j1":
				assert_eq((p.pions[id] as Pion).position, avant[id], "%s a changé de place" % id)


func test_vaisseaux_a_quai_selon_le_tour() -> void:
	var p: Plateau = await _plateau(3)
	p.montrer_nouveautes(null)    # avant leur palier, elles restent au hangar (`test_nouveautes.gd`)
	p.afficher_navette_ouverte(2)
	assert_eq(p.donnees.navettes_ouvertes, [2, 3] as Array[int])
	assert_eq(Recit.navettes_ouvertes(p.donnees), "Navettes ouvertes à l’Observatoire et au Port.")
	p.afficher_navette_ouverte(3)
	assert_eq(p.donnees.navettes_ouvertes, [3, 1] as Array[int])
	assert_eq(Recit.navettes_ouvertes(p.donnees), "Navettes ouvertes au Potager et au Port.")
	await wait_seconds(Navettes.DUREE_TRAPPE + 0.3)
	assert_true((p.navettes.vaisseaux[1] as Node3D).visible)
	assert_false((p.navettes.vaisseaux[2] as Node3D).visible, "la navette 2 est sous sa trappe")
	assert_almost_eq((p.navettes.vaisseaux[1] as Node3D).position, p.navettes.poste("potager"), Vector3.ONE * 0.01)
	p.afficher_navette_ouverte(0)
	assert_eq(Recit.navettes_ouvertes(p.donnees), "")


func test_nombre_de_vaisseaux_dit_par_le_serveur() -> void:
	var p: Plateau = await _plateau(3)
	p.montrer_nouveautes(null)
	Pont.etat_recu.emit({"phase": "tour_joueur", "plateau": {"navetteOuverte": 1, "navettesOuvertes": [1]}, "joueurs": []})
	p.afficher_navette_ouverte(1)
	assert_eq(p.donnees.navettes_ouvertes, [1] as Array[int])
	assert_eq(Recit.navettes_ouvertes(p.donnees), "Navette ouverte au Potager.")
	assert_eq(p.donnees.suivants_ouverts("P13", 1), PackedStringArray(["P14"]))
	Pont.etat_recu.emit({"phase": "tour_joueur", "plateau": {"navetteOuverte": 1, "navettesOuvertes": [1, 2, 3]}, "joueurs": []})
	p.afficher_navette_ouverte(1)
	assert_eq(Recit.navettes_ouvertes(p.donnees), "Toutes les navettes sont ouvertes.")
	assert_true(p.donnees.suivants_ouverts("P13", 1).has("P34"), "Clé de navette : les trois sont ouvertes")


## Tant que le joueur n’est pas parti, la caméra montre toute la rangée : chaque pion, en entier, dans la zone d’action,
## quel que soit celui qui joue, et le dé de chacun aussi.
func test_la_rangee_de_depart_est_cadree() -> void:
	for nb: int in [2, 3, 5, 8, 10]:
		var p: Plateau = await _plateau(nb)
		for id: String in p.pions.keys():
			p.poser_sur_case(id, "D0")
		p.replacer_toutes(false)
		var ecran: Vector2 = ZoneEcran.TAILLE_REF
		var zone: Rect2 = ZoneEcran.action(ecran)
		var vue: Transform3D
		for id: String in p.pions.keys():
			p.suivre_joueur(id)
			p.camera.snap()
			if id == "j1":
				vue = p.camera.global_transform
			assert_almost_eq(p.camera.global_position, vue.origin, Vector3.ONE * 0.05, "la vue ne bouge pas d’un joueur à l’autre")
			var pion: Pion = p.pions[id]
			for h: float in [0.0, pion.hauteur]:
				var e: Vector2 = p.camera.unproject_position(pion.global_position + Vector3.UP * h)
				assert_true(zone.has_point(e), "%d joueurs, %s à %s" % [nb, id, e])
			p.de.ancrer(p.camera, pion)
			assert_true(zone.grow(0.5).encloses(p.de.rect_ecran(ecran)), "%d joueurs, dé de %s" % [nb, id])
		# il part : la caméra l’accompagne
		p.suivre_joueur("j1", true)
		assert_true(p.camera.suit(p.pions["j1"]))


## Événements et photos de plateau : la vue d’ensemble montre toutes les cases et la place de départ, sans rien couper.
func test_la_vue_d_ensemble_montre_tout() -> void:
	var p: Plateau = await _plateau(3)
	p.camera.regler_yaw(0.0)
	p.camera.ensemble(p.donnees.centre())
	p.camera.snap()
	# à droite de la colonne des scores, dépliée en début de tour (444 px relevés à l’écran)
	var gauche: float = ZoneEcran.MARGE_X + 444.0 + ZoneEcran.ECART
	var image: Rect2 = Rect2(gauche, ZoneEcran.MARGE_HAUT, ZoneEcran.TAILLE_REF.x - gauche - ZoneEcran.MARGE_X, ZoneEcran.TAILLE_REF.y - ZoneEcran.MARGE_HAUT - ZoneEcran.MARGE_BAS)
	var points: Array[Vector3] = p.donnees.places_depart.duplicate()
	for cid: String in p.donnees.ordre_ids:
		points.append(p.donnees.position_case(cid))
	for q: Vector3 in points:
		for bord: Vector3 in [Vector3(0, 0, -1.2), Vector3(0, 0, 1.2), Vector3(0, 1.5, 0)]:
			var e: Vector2 = p.camera.unproject_position(p.to_global(q + bord))
			assert_true(image.has_point(e), "%s se voit à %s" % [q, e])
