extends GutTest
## Les navettes plongent dans la planète : rien ne vole au-dessus du plateau, rien ne dépasse dans le vide sous une île,
## et un vaisseau posé ne cache ni une case ni un pion. Mesures sur les vrais modèles et la vraie caméra.

const NAVETTES: Array[int] = [1, 2, 3]

var _vue: SubViewport = null
var _p: Plateau = null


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


func after_all() -> void:
	_vue.free()


func before_each() -> void:
	_p.partie.animateur.interrompre()
	var liste: Array = []
	for i: int in range(10):
		liste.append({"id": "j%d" % (i + 1), "pseudo": "Joueur %d" % (i + 1), "astre": Astres.ASTRES[i], "couleur": Plateau.COULEURS_JOUEUR.keys()[i], "pieces": 0, "blinks": 0})
	_p.creer_joueurs(liste)
	_p.navettes.afficher_ouvertes(NAVETTES, false)


## Boîte d’un nœud dans le repère du monde.
func _boite(racine: Node3D) -> AABB:
	var res: AABB = AABB()
	var vide: bool = true
	for m: MeshInstance3D in racine.find_children("*", "MeshInstance3D", true, false):
		if m.is_visible_in_tree() and m.mesh != null:
			var b: AABB = m.global_transform * m.get_aabb()
			res = b if vide else res.merge(b)
			vide = false
	return res


## Plus grande distance à plat entre un sommet du modèle et `centre`.
func _rayon(racine: Node3D, centre: Vector3) -> float:
	var res: float = 0.0
	for m: MeshInstance3D in racine.find_children("*", "MeshInstance3D", true, false):
		for v: Vector3 in m.mesh.get_faces():
			var w: Vector3 = m.global_transform * v - centre
			res = maxf(res, Vector2(w.x, w.z).length())
	return res


func test_un_trajet_ne_depasse_jamais_un_vaisseau_pose() -> void:
	var n: Navettes = _p.navettes
	for num: int in NAVETTES:
		for quai: String in [n.quai_depart(num), n.quai_arrivee(num)]:
			var sol: float = n.to_global(n.poste(quai)).y
			for i: int in range(99):
				n.poser(num, quai, i / 100.0)
				assert_lte(_boite(n.vaisseaux[num]).end.y - sol, Navettes.HAUT_VAISSEAU, "navette %d, étape %.2f" % [num, i / 100.0])
			n.retablir()


## Au fond, le vaisseau et le plus grand des passagers sont entièrement sous la trappe, et la trappe tient sur l’île.
func test_la_trappe_avale_le_vaisseau_et_son_passager() -> void:
	var n: Navettes = _p.navettes
	for num: int in NAVETTES:
		for quai: String in [n.quai_depart(num), n.quai_arrivee(num)]:
			var poste: Vector3 = n.poste(quai)
			for id: String in _p.pions.keys():
				TrajetNavette._a_bord(n, _p.pions[id], num, quai, 0.9)
				assert_lt(_boite(_p.pions[id]).end.y, n.to_global(poste).y, "%s dépasse de la trappe (navette %d)" % [id, num])
			var b: AABB = _boite(n.vaisseaux[num])
			assert_lt(b.end.y, n.to_global(poste).y, "la navette %d dépasse de la trappe" % num)
			# au moment où il passe le bord du quai, il tient dans la trappe
			n.poser(num, quai, 0.45)
			assert_lt(_rayon(n.vaisseaux[num], n.to_global(poste)), Navettes.RAYON_TRAPPE, "navette %d trop large" % num)
			assert_lt(_p.terrain.sdf(Vector2(poste.x, poste.z)), -(Navettes.RAYON_TRAPPE + Navettes.LISERE), "%s : la trappe dépasse de l’île" % quai)
			n.retablir()


## Pour chaque case suivie, dans l’angle de son quartier : aucun vaisseau posé n’est entre la caméra et cette case, le
## pion qui s’y tient, ou une case voisine qui se voit dans la zone d’action.
func test_un_vaisseau_pose_ne_cache_ni_case_ni_pion() -> void:
	var n: Navettes = _p.navettes
	var formes: Array = []    # [TriangleMesh, Transform3D inverse, numéro]
	for num: int in NAVETTES:
		for m: MeshInstance3D in (n.vaisseaux[num] as Node3D).find_children("*", "MeshInstance3D", true, false):
			formes.append([m.mesh.generate_triangle_mesh(), m.global_transform.affine_inverse(), num])
	var ecran: Vector2 = ZoneEcran.TAILLE_REF
	var zone: Rect2 = ZoneEcran.action(ecran)
	var fautes: PackedStringArray = PackedStringArray()
	var rayons: int = 0
	var suivi: Pion = _p.pions["j1"]
	for cid: String in _p.donnees.ordre_ids:
		if cid == _p.donnees.depart:
			continue
		_p.poser_sur_case("j1", cid)
		suivi.position = _p.donnees.position_case(cid) + Vector3(0, Plateau.HAUT_CASE, 0)
		_p.suivre_joueur("j1")
		_p.camera.snap()
		var oeil: Vector3 = _p.camera.global_position
		for vue: String in _p.donnees.ordre_ids:
			if vue == _p.donnees.depart:
				continue
			var centre: Vector3 = _p.to_global(_p.donnees.position_case(vue))
			if _p.camera.is_position_behind(centre) or not zone.has_point(_p.camera.unproject_position(centre)):
				continue
			for h: float in ([0.25, 0.8, 1.5] if vue == cid else [0.25]):
				rayons += 1
				for f: Array in formes:
					var inverse: Transform3D = f[1]
					if not (f[0] as TriangleMesh).intersect_segment(inverse * oeil, inverse * (centre + Vector3(0, h, 0))).is_empty():
						fautes.append("caméra sur %s : la navette %d cache %s (%.2f m)" % [cid, int(f[2]), vue, h])
	gut.p("%d rayons, %d cachés" % [rayons, fautes.size()])
	assert_gt(rayons, 200)
	assert_eq(fautes.size(), 0, "\n".join(fautes.slice(0, 30)))


func test_l_etat_se_lit_sur_les_quais() -> void:
	var n: Navettes = _p.navettes
	n.afficher_ouvertes([1, 2] as Array[int], false)
	assert_true((n.vaisseaux[1] as Node3D).visible)
	assert_false((n.vaisseaux[3] as Node3D).visible, "navette fermée : pas de vaisseau")
	assert_false((n._trappes["port"] as Node3D).visible, "trappe close")
	n.afficher_ouvertes([1, 3] as Array[int])
	await wait_seconds(Navettes.DUREE_TRAPPE * 0.5)
	assert_true((n._trappes["port"] as Node3D).visible, "la trappe s’ouvre pendant la sortie")
	await wait_seconds(Navettes.DUREE_TRAPPE * 0.5 + 0.2)
	assert_true((n.vaisseaux[3] as Node3D).visible)
	assert_almost_eq((n.vaisseaux[3] as Node3D).position, n.poste("port"), Vector3.ONE * 0.01)
	assert_false((n.vaisseaux[2] as Node3D).visible)


## Marche, navette, marche : le pion passe par chaque case, retrouve sa taille, et chaque vaisseau rentre à son quai.
func test_un_trajet_complet() -> void:
	var n: Navettes = _p.navettes
	n.afficher_ouvertes([1, 3] as Array[int], false)
	var pion: Pion = _p.pions["j1"]
	_p.poser_sur_case("j1", "P02")
	_p.replacer_toutes(false)
	var grandeur: Vector3 = pion.scale
	var debut: int = Time.get_ticks_msec()
	await _p.partie.animateur._pas([
		{"type": "pas", "joueurId": "j1", "de": "P02", "vers": "P03", "restants": 2},
		{"type": "pas", "joueurId": "j1", "de": "P03", "vers": "P24", "restants": 1},
		{"type": "pas", "joueurId": "j1", "de": "P24", "vers": "P25", "restants": 0},
	])
	var duree: float = (Time.get_ticks_msec() - debut) / 1000.0
	assert_eq(pion.case_id, "P25")
	assert_almost_eq(pion.position, _p.donnees.position_case("P25") + Vector3(0, Plateau.HAUT_CASE, 0), Vector3.ONE * 0.05)
	assert_almost_eq(pion.scale, grandeur, Vector3.ONE * 0.01)
	assert_true(pion.visible)
	assert_lt(duree, LecteurEvenements.DELAI_MAX_S)
	await wait_seconds(Navettes.DUREE_TRAPPE * 2.0 + 0.5)
	for num: int in [1, 3]:
		assert_true((n.vaisseaux[num] as Node3D).visible, "navette %d à quai" % num)
		assert_almost_eq((n.vaisseaux[num] as Node3D).position, n.poste(n.quai_depart(num)), Vector3.ONE * 0.01)


func test_un_trajet_interrompu_remet_tout_en_place() -> void:
	var n: Navettes = _p.navettes
	n.afficher_ouvertes([1, 3] as Array[int], false)
	var pion: Pion = _p.pions["j1"]
	_p.poser_sur_case("j1", "P03")
	_p.partie.animateur._pas([{"type": "pas", "joueurId": "j1", "de": "P03", "vers": "P24", "restants": 0}])
	await wait_seconds(Rythme.duree("navette_embarquement") + Rythme.duree("navette_plongee") + 0.3)
	assert_false(pion.visible, "il est sous la planète")
	_p.partie.animateur.interrompre()
	assert_true(pion.visible)
	assert_true((n.vaisseaux[1] as Node3D).visible)
	assert_almost_eq((n.vaisseaux[1] as Node3D).scale, Vector3.ONE, Vector3.ONE * 0.01)
	assert_false((n._trappes["potager"] as Node3D).visible)
	await wait_seconds(0.3)
	assert_true(pion.visible, "l’ancien trajet ne reprend pas la main")


func test_le_serveur_attend_la_duree_du_trajet() -> void:
	assert_almost_eq(TrajetNavette.duree_totale(), Rythme.duree("vol_navette"), 0.001)
