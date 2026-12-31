extends GutTest
## La case Chaos : les mêmes sorts que le serveur, une roulette qui ne triche pas, une scène qui tient dans son temps et rend l’écran.

const SERVEUR: String = "../server/src/cases/chaos"


func _hors(chemin: String) -> String:
	return ProjectSettings.globalize_path("res://").path_join(chemin)


func test_memes_sorts_que_le_serveur() -> void:
	var vus: Array[String] = []
	var dossier: String = _hors(SERVEUR)
	assert_true(DirAccess.dir_exists_absolute(dossier), "dossier des sorts introuvable")
	for f: String in DirAccess.get_files_at(dossier):
		var s: String = FileAccess.get_file_as_string(dossier.path_join(f))
		var m: RegExMatch = RegEx.create_from_string("id: \"(\\w+)\",\\s*nom: \"([^\"]+)\",\\s*bon: (true|false)").search(s)
		if m == null:
			continue
		vus.append(m.get_string(1))
		assert_eq(ToileChaos.SORTS.get(m.get_string(1)), [m.get_string(2), m.get_string(3) == "true"], f)
	assert_eq(vus.size(), ToileChaos.SORTS.size(), "un sort du serveur manque à la télé, ou l’inverse")
	var r: Dictionary = JSON.parse_string(FileAccess.get_file_as_string(_hors("../server/src/moteur/reglages.json")))
	for c: Dictionary in r["chaos"]:
		assert_true(ToileChaos.SORTS.has(c["id"]), "réglé sur le serveur, inconnu ici : %s" % c["id"])


func test_la_voix_a_un_mot_pour_chaque_sort() -> void:
	var texte: String = FileAccess.get_file_as_string(_hors("../../outils/voix/repliques.json"))
	if texte == "":
		pending("outils/voix/repliques.json absent")
		return
	for id: String in ToileChaos.SORTS:
		assert_true(texte.contains("\"chaos.%s\"" % id), id)


## La roulette laisse lire des noms différents, frôle l’autre camp, puis s’arrête sur le sort tiré par le serveur.
func test_la_roulette_finit_sur_le_sort_tire() -> void:
	for id: String in ToileChaos.SORTS:
		var bon: bool = ToileChaos.SORTS[id][1]
		for graine: int in range(1, 30):
			var d: PackedStringArray = ToileChaos.defile(id, bon, graine)
			assert_eq(d.size(), ToileChaos.TOURS)
			for i: int in range(1, d.size()):
				if d[i] == d[i - 1]:
					fail_test("deux fois %s de suite" % d[i])
			if d[-1] == id or bool(ToileChaos.SORTS[d[-1]][1]) == bon:
				fail_test("%s : l’avant-dernier cran doit être de l’autre camp" % id)
	var t: ToileChaos = ToileChaos.new()
	t.preparer("bombe", "Bombe", "Boum.", false, 3)
	assert_eq(t.noms[t.noms.size() - 1], "Bombe")
	assert_eq(t.noms.size(), ToileChaos.TOURS + 1)
	t.preparer("sort_inconnu", "", "", true, 3)
	assert_ne(t.noms[t.noms.size() - 1], "", "un sort inconnu a quand même un nom")
	t.free()


func test_la_roulette_ralentit() -> void:
	assert_eq(ToileChaos.avancee(0.0), 0.0)
	assert_almost_eq(ToileChaos.avancee(1.0), float(ToileChaos.TOURS), 0.001)
	assert_gt(ToileChaos.avancee(0.1), ToileChaos.avancee(1.0) - ToileChaos.avancee(0.6), "elle part à fond, elle finit au pas")
	assert_eq(SceneChaos.ROULETTE_S, 3.0, "trois secondes, comme demandé")


func test_camp_d_un_serveur_plus_ancien() -> void:
	assert_true(SceneChaos.est_bon({"evenementChaos": "jackpot"}))
	assert_false(SceneChaos.est_bon({"evenementChaos": "bombe"}))
	assert_false(SceneChaos.est_bon({"evenementChaos": "jackpot", "bon": false}), "ce que dit le serveur l’emporte")


## La scène et ses effets tiennent dans la durée que le serveur leur compte, secours compris.
func test_dans_le_temps() -> void:
	assert_lt(SceneChaos.duree_s(), Rythme.duree("chaos"), "le serveur compte plus long que la scène")
	assert_lte(Rythme.duree("chaos"), 7.0)
	assert_lt(SceneChaos.duree_s(true), SceneChaos.duree_s() - 1.4)
	for courte: bool in [false, true]:
		assert_gt(SceneChaos.avant_verdict_s(courte), SceneChaos.AVANT_VERDICT_S)
	assert_almost_eq(ToileChaos.avancee(0.0, SceneChaos.DEPART_COURT), SceneChaos.DEPART_COURT, 0.001)
	assert_almost_eq(ToileChaos.avancee(1.0, SceneChaos.DEPART_COURT), float(ToileChaos.TOURS), 0.001)


## Mêmes durées que la source partagée : sinon le serveur et la télé ne comptent plus pareil avant l’export.
func test_rythme_partage() -> void:
	var r: Dictionary = JSON.parse_string(FileAccess.get_file_as_string(_hors("../../packages/shared/src/rythme.json")))
	assert_eq(Rythme.duree("chaos"), float(r["chaos"]))


## Chaque sort est joué en entier sur le vrai plateau, dans les deux camps : rien ne reste à l’écran, et le jeu reprend.
func test_chaque_sort_rend_l_ecran() -> void:
	var vue: SubViewport = SubViewport.new()
	vue.size = Vector2i(1920, 1080)
	vue.own_world_3d = true
	add_child_autofree(vue)
	var p: Plateau = Plateau.new()
	p.id_plateau = "potager-saturne"
	vue.add_child(p)
	if not p.complet:
		await wait_for_signal(p.construit, 120.0)
	if p.demo != null:
		p.demo.free()
		p.demo = null
	var demo: DemoPartie = DemoPartie.new()
	autofree(demo)
	demo.partie = p.partie
	demo.preparer(p.donnees, 6)
	for j: Dictionary in demo.joueurs:
		j["pieces"] = 22
		j["blinks"] = 1
		j["nbObjets"] = 2
	demo.actif = "j2"
	var temoin: Dictionary = {"prevenus": 0}
	p.partie.animateur.commence.connect(func(_ids: PackedStringArray) -> void: temoin["prevenus"] += 1)
	Engine.time_scale = 4.0
	var rang: int = 0
	var enfants: int = p.camera.get_child_count()
	for id: String in ToileChaos.SORTS:
		demo.joueur("j2")["position"] = p.donnees.case_de_type("chaos")
		demo.joueur("j2")["blinks"] = 1
		p.partie.recevoir_etat(demo.etat_public())
		await wait_seconds(0.4)
		var ev: Dictionary = demo.ev("chaos", {"joueurId": "j2", "evenementChaos": id, "libelle": ToileChaos.SORTS[id][0], "description": "Une phrase.", "bon": ToileChaos.SORTS[id][1]})
		temoin["prevenus"] = 0
		var debut: int = Time.get_ticks_msec()
		await p.partie.animateur.jouer([ev])
		var duree: float = (Time.get_ticks_msec() - debut) / 1000.0 * Engine.time_scale
		assert_lt(duree, SceneChaos.duree_s(rang >= 2) + Rythme.duree("pause_action") + 0.9, id)    # 0,9 s : les images sautées, à vitesse 4
		rang += 1
		assert_eq(temoin["prevenus"], 1, "%s : la page est prévenue une fois" % id)
		await wait_process_frames(3)
		assert_eq(p.process_mode, Node.PROCESS_MODE_INHERIT, "%s : le plateau reste figé" % id)
		assert_eq(Cage.de(p.pions["j2"]) != null, id == "prison", "%s : la cage" % id)
		assert_eq(p.camera.get_child_count(), enfants, "%s : un morceau reste devant la caméra" % id)
		assert_eq(p.interface.find_children("*", "ToileChaos", true, false).size(), 0, "%s : la toile reste" % id)
		assert_true(p.interface.cartes.visible, "%s : les scores ne reviennent pas" % id)
	assert_eq(rang, ToileChaos.SORTS.size())
	Engine.time_scale = 1.0
	# la prison dure jusqu’au tour passé : l’état la garde, le message la fait voir, puis elle s’ouvre
	demo.joueur("j2")["prison"] = true
	p.partie.recevoir_etat(demo.etat_public())
	await wait_seconds(0.5)
	assert_not_null(Cage.de(p.pions["j2"]), "une télé rechargée remet les barreaux")
	demo.joueur("j2")["prison"] = false
	await p.partie.animateur.jouer([demo.ev("message", {"texte": "%s est en prison et passe son tour." % demo.joueur("j2")["pseudo"]})])
	assert_null(Cage.de(p.pions["j2"]), "il ressort")
	# coupée au milieu (délai dépassé, plateau rechargé) : pareil
	p.partie.animateur.jouer([demo.ev("chaos", {"joueurId": "j2", "evenementChaos": "bombe", "libelle": "Bombe", "description": "Boum.", "bon": false})])
	await wait_seconds(1.6)
	p.partie.animateur.interrompre()
	await wait_process_frames(3)
	assert_eq(p.process_mode, Node.PROCESS_MODE_INHERIT)
	assert_eq(p.camera.get_child_count(), enfants)
	assert_true(p.interface.cartes.visible)


## L’objet géant a deux faces. La roulette l’amène sur la tranche, il hésite, puis le verdict montre la face du sort tiré.
func test_la_face_montree_est_celle_du_sort() -> void:
	for bon: bool in [false, true]:
		for depuis: float in [-7.3, -PI / 2, 0.0, PI / 2, 4.0, 11.5 * PI, 23.0]:
			var a: float = SceneChaos.angle_final(bon, depuis)
			assert_eq(SceneChaos.face_trefle(a), bon, "bon %s depuis %f" % [bon, depuis])
			assert_lte(absf(a - depuis), PI + 0.001, "il ne refait pas un tour entier")
	var bord: float = 9.5 * PI
	assert_almost_eq(SceneChaos.angle_roulette(0.0, 2.0, bord), 2.0, 0.001)
	assert_almost_eq(SceneChaos.angle_roulette(1.0, 2.0, bord), bord, 0.001, "la roulette finit sur la tranche")
	assert_almost_eq(SceneChaos.angle_roulette(SceneChaos.DERNIER_CRAN, 2.0, bord), bord, 0.001)
	var faces: Dictionary = {}
	for i: int in range(20):
		faces[SceneChaos.face_trefle(SceneChaos.angle_roulette(lerpf(SceneChaos.DERNIER_CRAN, 1.0, i / 19.0), 2.0, bord))] = true
	assert_eq(faces.size(), 2, "au dernier cran il hésite entre les deux faces")


## Tant que le sort n’est pas tombé, rien n’annonce un malheur : ni rouge, ni sirène.
func test_rien_de_rouge_avant_le_verdict() -> void:
	for bon: bool in [false, true]:
		assert_eq(ToileChaos.couleur_eclair(bon, 0.0), ToileChaos.LAMPE, "l’éclair du début est crème")
	assert_eq(ToileChaos.couleur_eclair(true, 0.5), ToileChaos.LAMPE)
	assert_eq(ToileChaos.couleur_eclair(false, 0.5), ToileChaos.ROUGE)
	var vue: SubViewport = SubViewport.new()
	vue.size = Vector2i(1920, 1080)
	vue.own_world_3d = true
	add_child_autofree(vue)
	var p: Plateau = Plateau.new()
	p.id_plateau = "potager-saturne"
	vue.add_child(p)
	if not p.complet:
		await wait_for_signal(p.construit, 120.0)
	var s: SceneChaos = SceneChaos.new()
	p.add_child(s)
	s.jouer(p, {"id": "1", "evenementChaos": "jackpot", "libelle": "Jackpot", "description": "Une phrase.", "bon": true})
	var lumiere: Crepuscule = p.find_children("*", "Crepuscule", true, false)[0] as Crepuscule
	var vus: int = 0
	var debut: int = Time.get_ticks_msec()
	while is_instance_valid(s.toile) and s.toile.verdict <= 0.0 and Time.get_ticks_msec() - debut < 9000:
		assert_true(lumiere.rouge == 0.0 or lumiere.humeur == Crepuscule.TENDU, "pas de ciel rouge")
		vus += 1
		await wait_seconds(0.2)
	assert_gt(vus, 10, "le suspense a bien été suivi")
	await wait_seconds(0.6)
	assert_true(s.face_montree_trefle(), "bon sort : le trèfle fait face")
	assert_eq(lumiere.humeur, Crepuscule.CHANCE)
	s.ranger()


## Les durées ne changent pas avec la nouvelle scène.
func test_durees_inchangees() -> void:
	assert_almost_eq(SceneChaos.duree_s(), 6.6, 0.001)
	assert_almost_eq(SceneChaos.duree_s(true), 5.1, 0.001)


func after_each() -> void:
	Engine.time_scale = 1.0
