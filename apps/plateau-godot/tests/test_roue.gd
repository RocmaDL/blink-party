extends GutTest
## La roue des mini-jeux au milieu du plateau : mêmes calculs que la page, posée là où elle ne gêne rien, arrêtée à l’heure du
## serveur sur le jeu tiré, et rien ne reste quand elle s’en va.

## Calculé par `apps/web/src/lib/roue.ts` : [quartier, nombre de jeux, angles aux instants ci-dessous].
const INSTANTS: Array[float] = [0.03, 0.3, 0.6, 0.75, 0.9, 1.0]
const PAGE: Array = [
	[0, 8, [-3.542, 998.296, 1406.766, 1416.150, 1439.692, 1440.000]],
	[3, 8, [-3.542, 902.733, 1272.452, 1281.150, 1304.692, 1305.000]],
	[7, 8, [-3.542, 775.317, 1093.367, 1101.150, 1124.692, 1125.000]],
	[1, 2, [-3.542, 823.098, 1160.524, 1168.650, 1258.599, 1260.000]],
	[5, 11, [-3.542, 886.806, 1250.067, 1258.650, 1276.155, 1276.364]],
]

var plateau: Plateau


func before_all() -> void:
	plateau = Plateau.new()
	add_child(plateau)
	if not plateau.complet:
		await wait_for_signal(plateau.construit, 120.0)


func after_all() -> void:
	plateau.free()


func _ouvrir(reste: float, tire: String = "blind-test") -> SceneRoue:
	var scene: SceneRoue = SceneRoue.new()
	plateau.add_child(scene)
	scene.ouvrir(plateau, DemoRoue.etat(tire)["roueMiniJeu"], 2, reste)
	scene.set_process(false)
	return scene


## Le quartier en haut de la roue, d’après la place réelle des personnages.
func _en_haut(scene: SceneRoue) -> String:
	var mieux: String = ""
	var haut: float = -INF
	for id: String in scene.roue.pieces:
		var y: float = (scene.roue.pieces[id] as Node3D).global_position.y
		if y > haut:
			haut = y
			mieux = id
	return mieux


func test_la_roue_tourne_comme_celle_de_la_page() -> void:
	for cas: Array in PAGE:
		for k: int in range(INSTANTS.size()):
			assert_almost_eq(RoueCalcul.angle(INSTANTS[k], cas[0], cas[1]), float(cas[2][k]), 0.002, "%d/%d à %.2f" % [cas[0], cas[1], INSTANTS[k]])


func test_chaque_jeu_a_son_dessin_et_sa_silhouette() -> void:
	for id: String in DemoRoue.JEUX:
		assert_has(Decoupe.connus(), id)
	for id: String in Decoupe.connus():
		var aire: float = 0.0
		for contour: PackedVector2Array in Decoupe.silhouette(id):
			assert_false(Geometry2D.triangulate_polygon(contour).is_empty(), "%s se découpe" % id)
			for i: int in range(contour.size()):
				assert_gt(contour[i].distance_to(contour[(i + 1) % contour.size()]), 0.004, "%s : deux points confondus laissent une fente" % id)
				aire += contour[i].cross(contour[(i + 1) % contour.size()]) * 0.5
		assert_between(absf(aire), 0.15, 1.0, "%s couvre une bonne part de son carré" % id)
	assert_eq(Decoupe.dessin("jamais-vu"), Decoupe.dessin(Decoupe.INCONNU), "un jeu nouveau a quand même un personnage")


func test_elle_se_pose_dans_l_herbe_pres_du_milieu() -> void:
	var ici: Transform3D = SceneRoue.trouver_place(plateau)
	var milieu: Vector3 = plateau.donnees.centre()
	assert_lt(Vector2(ici.origin.x - milieu.x, ici.origin.z - milieu.z).length(), SceneRoue.ECART_MAX + 0.01)
	for cote: float in [-1.0, 1.0]:
		var pied: Vector3 = ici * Vector3(RoueForaine.PIED * cote, 0, RoueForaine.RECUL_PIEDS)
		assert_gt(plateau.terrain.distance_chemin(Vector2(pied.x, pied.z)), SceneRoue.LIBRE_CHEMIN - 0.01, "un pied sur le chemin")


func test_chaque_jeu_tire_finit_en_haut_puis_saute_dans_l_herbe() -> void:
	for id: String in DemoRoue.JEUX:
		var scene: SceneRoue = _ouvrir(5.4, id)
		scene.regler(scene.arret)
		assert_eq(_en_haut(scene), id)
		assert_false(scene._heros.visible, "il n’a pas encore quitté la roue")
		scene.regler(scene.arret + 3.0)
		assert_true(scene._heros.visible)
		assert_almost_eq(scene._heros.position.y, scene._sol.y, 0.05, "debout dans l’herbe")
		var vers: Vector3 = scene._camera.global_position - scene._heros.global_position
		var ecart: float = rad_to_deg(scene._heros.global_basis.z.signed_angle_to(Vector3(vers.x, 0, vers.z), Vector3.UP))
		assert_between(ecart, -35.0, 35.0, "%s fait face à la caméra" % id)
		assert_false((scene.roue.pieces[id] as Node3D).visible, "il n’est pas à deux endroits")
		scene.free()


func test_une_tele_rechargee_voit_tout_de_suite_le_jeu() -> void:
	for reste: float in [1.0, -2.0, -INF]:
		var scene: SceneRoue = _ouvrir(reste)
		assert_eq(_en_haut(scene), "blind-test", "reste %s" % reste)
		assert_eq(scene.arret, 0.0, "rien ne tourne")
		scene.free()


func test_l_heure_du_serveur_et_la_pause() -> void:
	var scene: SceneRoue = _ouvrir(5.4)
	scene.actualiser(5.2, false)
	assert_eq(scene.temps, 0.0, "deux dixièmes d’écart : pas d’à-coup")
	scene.actualiser(2.0, true)
	assert_almost_eq(scene.temps, 3.4, 0.001)
	scene._process(1.0)
	assert_almost_eq(scene.temps, 3.4, 0.001, "en pause, la roue attend")
	scene.free()


func test_aucun_pion_ne_cache_le_jeu_tire() -> void:
	var avant: Dictionary = {}
	for pion: Pion in plateau.pions.values():
		avant[pion] = [pion.global_position, pion.visible]
	var scene: SceneRoue = _ouvrir(5.4)
	var devant: String = ""
	var ailleurs: String = ""
	for cid: String in plateau.donnees.ordre_ids:
		if scene.masque_le_heros(plateau.donnees.position_case(cid)):
			devant = cid
		else:
			ailleurs = cid
	assert_ne(devant, "", "une case au moins est entre la caméra et le personnage")
	var genant: Pion = plateau.pions.values()[0]
	var autre: Pion = plateau.pions.values()[1]
	genant.visible = true
	autre.visible = true
	genant.global_position = plateau.donnees.position_case(devant)
	autre.global_position = plateau.donnees.position_case(ailleurs)
	scene.regler(scene.arret)
	assert_true(genant.visible, "tant que la roue tourne, tout le monde est là")
	scene.regler(scene.arret + 2.0)
	assert_false(genant.visible, "il s’efface devant le jeu tiré")
	assert_true(autre.visible, "les autres restent")
	genant.visible = true    # un état reçu pendant le résultat
	scene.regler(scene.arret + 2.1)
	assert_false(genant.visible)
	scene.free()
	assert_true(genant.visible, "il revient après la roue")
	for pion: Pion in avant:
		pion.global_position = avant[pion][0]
		pion.visible = avant[pion][1]


func test_rien_ne_reste_apres_elle() -> void:
	var enfants: int = plateau.interface.get_child_count()
	var scene: SceneRoue = _ouvrir(5.4)
	assert_true(scene._camera.current)
	var oiseau: Node3D = plateau.ancre_attraction("pie").find_child("Oiseau", true, false) as Node3D
	assert_false(oiseau.visible, "une seule Pie à la fois")
	scene.free()
	await wait_process_frames(2)
	assert_true(oiseau.visible)
	assert_true(plateau.camera.current, "la caméra du plateau reprend")
	assert_eq(plateau.interface.get_child_count(), enfants, "les textes sont partis")


func test_les_textes_tiennent_dans_l_ecran() -> void:
	for id: String in DemoRoue.JEUX:
		var scene: SceneRoue = _ouvrir(5.4, id)
		for t: float in [1.2, scene.arret + 3.0]:
			scene.regler(t)
			var r: Rect2 = scene._textes.rect()
			assert_true(scene._textes.get_viewport_rect().encloses(r), "%s à %.1f : %s" % [id, t, r])
		scene.free()
