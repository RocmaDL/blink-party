extends GutTest
## La roulette à tartes jouée par Godot : déroulé des vues du serveur, télé rechargée, vue répétée, fermeture, textes, budget.

const SCENE_PLATEAU: String = "res://scenes/plateau/Plateau.tscn"
const NOMS: Array[String] = ["Maximilienne", "Bartholoméo", "Wolfgang-Wil", "Commandant M", "Marie-Hélène", "Mamadou-Wam", "Gwendolyne M", "Wwwwwwmmmmmm", "Marie-Sophie", "Mohammed-Wam"]
const PAS: float = 1.0 / 20.0

var plateau: Plateau
var _ecran: SubViewport
var heure: float = 1000000.0


func before_all() -> void:
	_ecran = SubViewport.new()    # une télé : la fenêtre des tests n’a pas ce format
	_ecran.size = Vector2i(1920, 1080)
	add_child(_ecran)
	plateau = (load(SCENE_PLATEAU) as PackedScene).instantiate() as Plateau
	plateau.id_plateau = "potager-saturne"
	_ecran.add_child(plateau)
	if plateau.demo != null:
		plateau.demo.free()    # sinon la démonstration joue sa partie pendant les essais
		plateau.demo = null
	await wait_process_frames(2)


func after_all() -> void:
	_ecran.free()


func before_each() -> void:
	heure = 1000000.0


func after_each() -> void:
	var s: SceneRoulette = SceneRoulette.en_cours(get_tree())
	if s != null:
		s.free()


func _attabler(n: int) -> void:
	var js: Array = []
	for i: int in range(n):
		js.append({"id": "j%d" % (i + 1), "pseudo": NOMS[i], "astre": Astres.ASTRES[i], "couleur_nom": Plateau.COULEURS_JOUEUR.keys()[i]})
	plateau.creer_joueurs(js)


func _joueurs(n: int, vies: int = 2) -> Array:
	var js: Array = []
	for i: int in range(n):
		js.append({"joueurId": "j%d" % (i + 1), "vies": vies, "viesMax": 2, "points": 10, "gadgets": [], "ficele": false, "tartes": 0, "serie": null})
	return js


func _vue(mode: String, coup: int, n: int, plus: Dictionary = {}, duree: float = 4.0) -> Dictionary:
	var v: Dictionary = {"etape": "jeu", "mode": mode, "manche": {"numero": 1, "titre": "Dernière fournée"}, "coup": coup, "joueurs": _joueurs(n), "actifId": "j1",
		"charge": null, "restants": 8, "cibleId": null, "gadget": null, "doubleCreme": false, "verdict": null, "parieurs": [], "cibleChoisie": false, "attendus": n - 1,
		"phrase": "Le canon cherche quelqu’un à aimer, et ce sera très salissant.", "finA": heure + duree * 1000.0, "dureeMs": duree * 1000.0}
	v.merge(plus, true)
	return v


func _verdict(cible: String, projectile: String, plus: Dictionary = {}) -> Dictionary:
	var v: Dictionary = {"projectile": projectile, "tireurId": "j1", "cibleId": cible, "degats": 1 if projectile == "tarte" else 0, "elimine": false, "rejoue": false, "gains": [{"joueurId": "j1", "gain": 20}], "paris": [], "revenantId": null}
	v.merge(plus, true)
	return v


func _envoyer(v: Dictionary, pause: bool = false) -> SceneRoulette:
	SceneRoulette.recevoir(plateau, {"id": SceneRoulette.ID, "vue": v, "maintenant": heure, "pause": pause})
	var s: SceneRoulette = SceneRoulette.en_cours(get_tree())
	if not s._dedans:    # sans attendre le volet
		s._entrer()
	return s


## Fait passer le temps à la main, tweens compris : un test ne dépend pas de la vitesse du PC.
func _avancer(s: SceneRoulette, duree: float, a_chaque_pas: Callable = Callable()) -> void:
	s.set_process(false)
	var fait: float = 0.0
	while fait < duree - 0.001:
		s._process(PAS)
		s.canon._process(PAS)
		for c: Convive in s.convives:
			c._process(PAS)
			if c.en_trajet():
				c._tween.custom_step(PAS)
		fait += PAS
		heure += PAS * 1000.0
		if a_chaque_pas.is_valid():
			a_chaque_pas.call()
	s.set_process(true)


func test_le_pont_transmet_le_mini_jeu() -> void:
	watch_signals(Pont)
	Pont.simuler_message(JSON.stringify({"type": "miniJeu", "version": 1, "donnees": {"id": null}}))
	assert_signal_emitted(Pont, "mini_jeu_recu")


## Télé rechargée : la vue arrive avant les joueurs. Elle attend, puis reprend là où le jeu en est vraiment.
func test_une_vue_en_avance_attend_les_joueurs() -> void:
	plateau.creer_joueurs([])
	var partie: Partie = Partie.new()
	partie.plateau = plateau
	add_child_autofree(partie)
	var accueil: AccueilMiniJeu = AccueilMiniJeu.brancher(partie)
	accueil.recevoir({"id": SceneRoulette.ID, "vue": _vue("tir", 4, 3, {"cibleId": "j2"}), "maintenant": heure + 1000.0, "pause": false})
	assert_null(SceneRoulette.en_cours(get_tree()))
	partie.etat_applique.emit()
	assert_null(SceneRoulette.en_cours(get_tree()), "toujours personne à table")
	accueil._recu_a -= 500
	_attabler(3)
	partie.etat_applique.emit()
	var s: SceneRoulette = SceneRoulette.en_cours(get_tree())
	assert_not_null(s)
	assert_eq(s.convives.size(), 3)
	assert_almost_eq(s.t, 1.5, 0.1, "le temps d’attente compte")
	accueil.recevoir({"id": null})
	assert_null(SceneRoulette.en_cours(get_tree()))


func test_une_partie_se_deroule_vue_apres_vue() -> void:
	_attabler(3)
	var s: SceneRoulette = _envoyer(_vue("charge", 1, 3, {"charge": {"tartes": 3, "confettis": 4}}, 5.5))
	assert_eq(s.convives.size(), 3)
	_avancer(s, 4.4)
	assert_eq([s.compte_tartes, s.compte_confettis], [3, 4], "tout est entré, bien compté")
	s = _envoyer(_vue("choix", 2, 3, {}, 12.0))
	_avancer(s, 1.0)
	assert_false(s.convives[0].au_banc)
	s = _envoyer(_vue("tir", 3, 3, {"cibleId": "j2"}))
	_avancer(s, 4.0)
	assert_almost_eq(angle_difference(s.canon.angle, RegieRoulette.angle_place(1, 3)), 0.0, 0.02, "le canon s’arrête sur la cible")
	var js: Array = _joueurs(3)
	js[1]["vies"] = 0
	js[1]["tartes"] = 2
	s = _envoyer(_vue("verdict", 4, 3, {"cibleId": "j2", "joueurs": js, "verdict": _verdict("j2", "tarte", {"degats": 2, "elimine": true})}, 4.4))
	_avancer(s, 0.05)
	assert_eq(s.vies_de("j2"), 2, "rien ne se voit avant l’impact")
	assert_eq(s.phrase(), "", "la phrase non plus")
	_avancer(s, 4.3)
	assert_eq(s.vies_de("j2"), 0)
	assert_true(s.convives[1].au_banc, "éliminé : il a glissé jusqu’au banc")
	assert_almost_eq(s.convives[1].position, RegieRoulette.place_banc(1, 3), Vector3.ONE * 0.05)


func test_le_revenant_retrouve_sa_place() -> void:
	_attabler(4)
	var js: Array = _joueurs(4)
	js[2]["vies"] = 0
	var s: SceneRoulette = _envoyer(_vue("choix", 1, 4, {"joueurs": js}))
	_avancer(s, 0.5)
	assert_true(s.convives[2].au_banc)
	js = _joueurs(4)
	js[2]["vies"] = 1
	s = _envoyer(_vue("verdict", 2, 4, {"joueurs": js, "cibleId": "j2", "verdict": _verdict("j2", "confettis", {"revenantId": "j3"})}, 4.4))
	_avancer(s, 0.3)
	assert_true(s.convives[2].au_banc, "pas avant l’heure")
	_avancer(s, 3.8)
	assert_false(s.convives[2].au_banc)
	assert_almost_eq(s.convives[2].position, RegieRoulette.place(2, 4), Vector3.ONE * 0.05)


func test_une_vue_repetee_ne_rejoue_rien() -> void:
	_attabler(3)
	var v: Dictionary = _vue("verdict", 9, 3, {"cibleId": "j2", "verdict": _verdict("j2", "tarte")})
	var s: SceneRoulette = _envoyer(v)
	_avancer(s, 2.0)
	var sons: int = Sons.journal.count("case_rouge")
	var ici: float = s.t
	_envoyer(v)
	assert_almost_eq(s.t, ici, 0.1, "le film continue où il en était")
	_avancer(s, 1.0)
	assert_eq(Sons.journal.count("case_rouge"), sons, "un seul SPLAF")


func test_les_paris_arrivent_sans_relancer_le_choix() -> void:
	_attabler(3)
	var v: Dictionary = _vue("choix", 5, 3, {}, 12.0)
	var s: SceneRoulette = _envoyer(v)
	_avancer(s, 3.0)
	v = v.duplicate(true)
	v["parieurs"] = ["j3"]
	v["finA"] = heure + 2000.0
	v["dureeMs"] = 5000.0
	_envoyer(v)
	assert_almost_eq(s.duree - s.t, 2.0, 0.1, "le compte à rebours suit le serveur")
	assert_almost_eq(s.t, 3.0, 0.1, "la cible choisie raccourcit l’attente, elle ne rejoue pas l’entrée du canon")
	assert_true(s._textes._a_parie(s.convives[2]))


## Tout le monde passe l’essai pendant sa première charge : la vraie partie commence par la même étape et le même numéro.
func test_l_essai_passe_ne_laisse_pas_ses_projectiles() -> void:
	_attabler(3)
	var s: SceneRoulette = _envoyer(_vue("charge", 1, 3, {"manche": {"numero": 1, "titre": "Essai"}, "charge": {"tartes": 2, "confettis": 2}}, 5.5))
	_avancer(s, 2.0)
	s = _envoyer(_vue("charge", 1, 3, {"manche": {"numero": 1, "titre": "Manche 1"}, "charge": {"tartes": 3, "confettis": 3}}, 5.5))
	assert_eq(s._projectiles.size(), 6, "la télé montre le contenu de la vraie partie")
	assert_lt(s.t, 0.2, "la charge recommence du début")


func test_une_tele_rechargee_retombe_au_bon_endroit() -> void:
	_attabler(5)
	var js: Array = _joueurs(5)
	js[1]["vies"] = 1
	js[1]["tartes"] = 2
	js[3]["vies"] = 0
	js[4]["ficele"] = true
	var v: Dictionary = _vue("verdict", 12, 5, {"cibleId": "j2", "joueurs": js, "verdict": _verdict("j2", "tarte")})
	heure += 3000.0
	var sons: int = Sons.journal.count("case_rouge")
	var s: SceneRoulette = _envoyer(v)
	_avancer(s, 0.2)
	assert_almost_eq(s.t, 3.2, 0.1)
	assert_eq(s.vies_de("j2"), 1)
	assert_eq(Sons.journal.count("case_rouge"), sons, "l’impact est passé : ni son ni crème une deuxième fois")
	assert_true(s.convives[3].au_banc)
	assert_true(s.convives[4]._liens.visible)
	assert_true((s.convives[1]._traces.get_child(1) as Node3D).visible, "deux tartes : deux taches")


func test_la_pause_arrete_le_film() -> void:
	_attabler(3)
	var v: Dictionary = _vue("tir", 3, 3, {"cibleId": "j3"})
	var s: SceneRoulette = _envoyer(v)
	_avancer(s, 1.0)
	_envoyer(v, true)
	var ici: float = s.t
	_avancer(s, 1.0)
	assert_eq(s.t, ici)


## Une « Dernière fournée » peut couper une manche : tout le monde se rassoit, propre.
func test_nouvelle_manche_tout_le_monde_revient() -> void:
	_attabler(3)
	var js: Array = _joueurs(3)
	js[0]["vies"] = 0
	js[0]["tartes"] = 3
	var s: SceneRoulette = _envoyer(_vue("choix", 7, 3, {"joueurs": js, "actifId": "j2"}))
	_avancer(s, 0.3)
	assert_true(s.convives[0].au_banc)
	s = _envoyer(_vue("charge", 8, 3, {"charge": {"tartes": 5, "confettis": 1}}, 4.5))
	_avancer(s, 0.3)
	assert_false(s.convives[0].au_banc)
	assert_false((s.convives[0]._traces.get_child(0) as Node3D).visible)


func test_fermer_rend_le_plateau_et_la_memoire() -> void:
	_attabler(3)
	await wait_until(func() -> bool: return plateau.interface._mini_jeu.get_child_count() == 0, 5.0)    # la scène de l’essai d’avant finit de s’effacer
	var habilles: int = OutilsMesh._cache_habille.size()
	var peints: int = Astres._peints.size()
	var enfants: int = plateau.interface._racine.get_child_count()
	var s: SceneRoulette = _envoyer(_vue("choix", 1, 3))
	_avancer(s, 0.5)
	assert_false(plateau.interface.vedette.is_visible_in_tree(), "l’affichage de jeu s’efface")
	assert_true(s._textes.is_visible_in_tree(), "les textes de la scène restent")
	var miens: int = plateau.interface._mini_jeu.get_child_count()
	assert_eq(miens, 3, "textes, projecteur et volet")
	assert_true(s._projecteur.get_index() < s._textes.get_index() and s._textes.get_index() < s._volet.get_index(), "du fond vers le devant")
	SceneRoulette.recevoir(plateau, {"id": null})
	assert_null(SceneRoulette.en_cours(get_tree()))
	await wait_seconds(1.2)
	assert_false(is_instance_valid(s), "la scène est libérée")
	assert_true(plateau.camera.current, "la caméra du plateau revient")
	assert_true(plateau.interface.vedette.is_visible_in_tree())
	assert_eq(plateau.interface._mini_jeu.get_child_count(), 0)
	assert_eq(OutilsMesh._cache_habille.size(), habilles, "aucun modèle gardé")
	assert_eq(Astres._peints.size(), peints)
	assert_eq(plateau.interface._racine.get_child_count(), enfants)


## Le plateau a des événements en retard (télé lente) : ils se jouent et s’acquittent, mais rien ne passe par-dessus la scène, et
## leur titre ne revient pas après.
func test_aucun_bandeau_du_plateau_par_dessus_la_scene() -> void:
	_attabler(3)
	var i: Interface = plateau.interface
	i.titre_scene("Navettes ouvertes", "Commencé avant le mini-jeu", Color.WHITE, 60.0)
	assert_true(_bandeau_visible())
	var s: SceneRoulette = _envoyer(_vue("choix", 1, 3))
	_avancer(s, 0.2)
	assert_false(_bandeau_visible(), "un titre déjà affiché s’en va")
	var carton: Control = Control.new()
	i.ajouter(carton)    # le panneau d’un duel ou d’une attraction en retard
	assert_false(carton.is_visible_in_tree())
	carton.free()

	var lecteur: LecteurEvenements = plateau.partie.lecteur
	var envoyait: bool = plateau.partie.envoyer_fini
	plateau.partie.envoyer_fini = false
	watch_signals(lecteur)
	var vus: Array = [0]
	var guet: Callable = func() -> void: vus[0] += int(_bandeau_visible())
	get_tree().process_frame.connect(guet)
	Engine.time_scale = 12.0
	lecteur.recevoir_lot([{"id": "tard1", "type": "ordre_passage", "valeurs": {"j1": 6, "j2": 4, "j3": 2}, "ordre": ["j1", "j2", "j3"]},
		{"id": "tard2", "type": "message", "texte": "Tour 1 sur 3. Navettes ouvertes : 1."}])
	if lecteur.occupe():
		await wait_for_signal(lecteur.lot_joue, 60.0)
	Engine.time_scale = 1.0
	get_tree().process_frame.disconnect(guet)
	plateau.partie.envoyer_fini = envoyait
	assert_signal_emit_count(lecteur, "lot_joue", 1)
	assert_eq(Array(get_signal_parameters(lecteur, "lot_joue")[0]), ["tard1", "tard2"], "le serveur reçoit bien ses acquittements")
	assert_eq(vus[0], 0, "aucune image avec un bandeau")
	assert_not_null(SceneRoulette.en_cours(get_tree()))

	SceneRoulette.recevoir(plateau, {"id": null})
	await wait_seconds(1.2)
	assert_false(_bandeau_visible(), "rien n’est gardé pour après")
	i.titre_scene("Tour 2 sur 3", "", Color.WHITE, 5.0)
	assert_true(_bandeau_visible(), "les titres suivants se voient de nouveau")
	i.cacher_titre_scene()


## Le tour suivant commence pendant que le volet referme la scène : ce titre-là n’est pas en retard.
func test_un_titre_demande_pendant_la_fermeture_est_garde() -> void:
	_attabler(3)
	var s: SceneRoulette = _envoyer(_vue("choix", 1, 3))
	_avancer(s, 0.2)
	SceneRoulette.recevoir(plateau, {"id": null})
	plateau.interface.titre_scene("Tour 2 sur 3", "", Color.WHITE, 30.0)
	assert_false(_bandeau_visible(), "pas avant que le volet couvre l’écran")
	await wait_seconds(1.2)
	assert_true(_bandeau_visible())
	plateau.interface.cacher_titre_scene()


func _bandeau_visible() -> bool:
	return plateau.interface._scene_visible and plateau.interface._scene.is_visible_in_tree()


## De 2 à 10 joueurs, des pseudos de douze lettres : chaque plaque est dans la zone sûre, aucune n’en touche une autre.
func test_les_plaques_tiennent_dans_leur_cadre() -> void:
	var sure: Rect2 = Rect2(ZoneEcran.MARGE_X, ZoneEcran.MARGE_HAUT, ZoneEcran.TAILLE_REF.x - 2.0 * ZoneEcran.MARGE_X, ZoneEcran.TAILLE_REF.y - ZoneEcran.MARGE_HAUT - ZoneEcran.MARGE_BAS)
	for n: int in range(2, 11):
		_attabler(n)
		var tous: Array = range(1, n + 1).map(func(i: int) -> String: return "j%d" % i)
		var s: SceneRoulette = _envoyer(_vue("choix", 1, n, {"parieurs": tous}))
		_avancer(s, 1.5)
		var ps: Array[Dictionary] = s._textes.plaques()
		assert_eq(ps.size(), n)
		for i: int in range(ps.size()):
			var r: Rect2 = ps[i]["rect"]
			assert_true(sure.encloses(r), "%d joueurs, plaque %d : %s" % [n, i, r])
			assert_lte(s._textes._large(s._textes.nom_court((ps[i]["convive"] as Convive).pseudo), s._textes._titre, TextesRoulette.TAILLE_NOM), r.size.x - 30.0)
			for k: int in range(i):
				assert_false(r.intersects(ps[k]["rect"]), "%d joueurs : plaques %d et %d" % [n, k, i])
		s.free()


## Pendant tout le tir et tout le verdict, le visage de la cible est à l’écran, dans la zone sûre.
func test_la_cible_reste_a_l_image() -> void:
	var sure: Rect2 = Rect2(ZoneEcran.MARGE_X, ZoneEcran.MARGE_HAUT, 1728.0, 972.0)
	for n: int in [2, 3, 5, 8, 10]:
		_attabler(n)
		var s: SceneRoulette = null
		for i: int in range(n):
			for m: String in ["tir", "verdict"]:
				var id: String = "j%d" % (i + 1)
				s = _envoyer(_vue(m, 20 + i * 2 + (1 if m == "verdict" else 0), n, {"cibleId": id, "verdict": _verdict(id, "tarte") if m == "verdict" else null}))
				var hors: Array = [0]
				_avancer(s, 3.9, func() -> void:
					if not sure.has_point(s._textes._vers_ecran(s.convives[i].visage())):
						hors[0] += 1
						gut.p("hors : %d/%d %s t=%.2f gros=%.2f %s" % [i, n, m, s.t, s.gros_plan, s._textes._vers_ecran(s.convives[i].visage())]))
				assert_eq(hors[0], 0, "%d joueurs, %s sur %d" % [n, m, i])
		s.free()


func test_le_canon_frole_un_voisin_puis_tombe_juste() -> void:
	for n: int in range(2, 11):
		for i: int in range(n):
			for coup: int in range(6):
				var fin: float = RegieRoulette.angle_canon(1.0, 0.7, i, n, coup, 4.0)
				assert_almost_eq(angle_difference(fin, RegieRoulette.angle_place(i, n)), 0.0, 0.001)
				var avant: float = RegieRoulette.angle_canon(0.0, 0.7, i, n, coup, 4.0)
				assert_almost_eq(avant, 0.7, 0.001, "il part d’où il était")
				for u: float in [0.6999, 0.8599]:    # sans à-coup d’une étape à l’autre
					assert_almost_eq(RegieRoulette.angle_canon(u, 0.7, i, n, coup, 4.0), RegieRoulette.angle_canon(u + 0.0002, 0.7, i, n, coup, 4.0), 0.02)


## « SPLAF ! » ne touche jamais la plaque de la cible, qui montre pendant plus d’une seconde la vie perdue.
func test_la_vie_perdue_se_voit() -> void:
	for n: int in [2, 3, 5, 8, 10]:
		_attabler(n)
		var s: SceneRoulette = null
		for i: int in range(n):
			for mort: bool in [false, true]:
				var id: String = "j%d" % (i + 1)
				var js: Array = _joueurs(n)
				js[i]["vies"] = 0 if mort else 1
				s = _envoyer(_vue("verdict", 100 + i * 2 + (1 if mort else 0), n, {"cibleId": id, "joueurs": js, "verdict": _verdict(id, "tarte", {"degats": 2, "elimine": mort})}, 4.4))
				_avancer(s, s.instant_impact() + 0.05)
				var vu: Array = [0.0]
				var touche: Array = [0]
				_avancer(s, 1.5, func() -> void:
					for p: Dictionary in s._textes.plaques():
						if p["convive"] == s.convives[i] and float(p["alpha"]) > 0.4:
							vu[0] += PAS
							if s.age_onomatopee < 1.15 and (p["rect"] as Rect2).intersects(s._textes.cadre_onomatopee()):
								touche[0] += 1)
				assert_gt(vu[0], 0.99, "%d joueurs, place %d, éliminé %s" % [n, i, mort])
				assert_eq(touche[0], 0, "%d joueurs, place %d : le bruit couvre la plaque" % [n, i])
				_avancer(s, 2.9)
				s.convives[i].installer(false)
		s.free()


## Une machine à une image par seconde : `delta` est plafonné, mais la scène garde l’heure et revient à la vue large.
func test_une_machine_lente_garde_l_heure() -> void:
	_attabler(8)
	var s: SceneRoulette = _envoyer(_vue("tir", 1, 8, {"cibleId": "j3"}))
	_avancer(s, 3.9)
	assert_gt(s.gros_plan, 0.9)
	s = _envoyer(_vue("choix", 2, 8, {}, 12.0))
	s.set_process(false)
	s._process(PAS)
	s._image_a = Time.get_ticks_msec() - 1000
	s._process(0.14)
	assert_almost_eq(s.t, 1.05, 0.06)
	assert_almost_eq(s._camera.position, s._cadre_large().origin, Vector3.ONE * 0.05, "la vue large est revenue en une image")
	assert_almost_eq(RegieRoulette.temps_reel(PAS, Time.get_ticks_msec() - 5000), PAS, 0.001, "à vitesse normale, rien ne change")


## Les chiffres du temps qui reste font au moins 60 px de haut.
func test_le_temps_se_lit_de_loin() -> void:
	var police: Font = Polices.titre(800)
	var boite: Rect2 = Rect2()
	var ts: TextServer = TextServerManager.get_primary_interface()
	var rid: RID = police.get_rids()[0]
	for k: int in range(10):
		var g: int = ts.font_get_glyph_index(rid, TextesRoulette.TAILLE_RESTE, 48 + k, 0)
		ts.font_render_glyph(rid, Vector2i(TextesRoulette.TAILLE_RESTE, 0), g)
		boite.size.y = maxf(boite.size.y, ts.font_get_glyph_size(rid, Vector2i(TextesRoulette.TAILLE_RESTE, 0), g).y)
	gut.p("chiffre : %.0f px" % boite.size.y)
	assert_gt(boite.size.y, 60.0)


## La seule consigne est pour ceux qui n’ont pas encore parié : qui vise est déjà écrit en grand, en haut.
func test_la_consigne_s_adresse_aux_parieurs() -> void:
	_attabler(8)
	var s: SceneRoulette = _envoyer(_vue("choix", 1, 8, {"actifId": "j8"}, 12.0))
	_avancer(s, 0.5)
	assert_eq(s._textes.consigne(), "Les autres, pariez\u00A0: tarte ou confettis\u00A0?")
	assert_lt(s._textes._large(s._textes.consigne(), s._textes._titre, TextesRoulette.TAILLE_CONSIGNE), 1500.0)
	_envoyer(_vue("choix", 1, 8, {"actifId": "j8", "parieurs": ["j1", "j2", "j3", "j4", "j5", "j6", "j7"]}, 12.0))
	assert_eq(s._textes.consigne(), "")


func _dit(s: SceneRoulette) -> String:
	return "".join(PackedStringArray(s._textes.mots_du_tour().map(func(m: Array) -> String: return m[0])))


## En haut, en grand : qui tire. Sur qui, seulement quand le canon s’est arrêté.
func test_la_bande_dit_qui_tire_et_sur_qui() -> void:
	_attabler(4)
	var s: SceneRoulette = _envoyer(_vue("choix", 1, 4, {"actifId": "j2"}, 60.0))
	assert_eq(_dit(s), "Au tour de Bartholoméo")
	s = _envoyer(_vue("tir", 2, 4, {"actifId": "j2", "cibleId": "j4"}))
	_avancer(s, RegieRoulette.arret(4.0) - 0.2)
	assert_eq(_dit(s), "Au tour de Bartholoméo", "le canon tourne encore")
	_avancer(s, 0.4)
	assert_eq(_dit(s), "Bartholoméo vise Commandant M")
	s = _envoyer(_vue("verdict", 3, 4, {"actifId": "j2", "cibleId": "j2", "verdict": _verdict("j2", "confettis")}))
	assert_eq(_dit(s), "Bartholoméo se vise")


## La cible est choisie, en secret : la bande ne compte plus que les paris.
func test_la_bande_compte_les_derniers_paris() -> void:
	_attabler(5)
	var s: SceneRoulette = _envoyer(_vue("choix", 1, 5, {"parieurs": ["j2"]}, 60.0))
	assert_false(s._textes.derniers_paris())
	_envoyer(_vue("choix", 1, 5, {"parieurs": ["j2"], "cibleChoisie": true}, 10.0))
	assert_true(s._textes.derniers_paris())
	assert_eq(s._textes.consigne(), "")


## « Élodie vise Éva » : l’accent d’une capitale sortait de la bande.
func test_la_bande_laisse_sa_place_a_un_accent() -> void:
	_attabler(3)
	var s: SceneRoulette = _envoyer(_vue("choix", 1, 3, {"actifId": "j2"}))
	assert_eq(s._textes.cadre_bande().size.y, TextesRoulette.HAUT_BANDE)
	s.convive("j2").pseudo = "Élodie"
	assert_gt(s._textes.cadre_bande().size.y, TextesRoulette.HAUT_BANDE + 10.0)


## Même avec les deux pseudos les plus larges : la bande ne touche ni le titre de la manche, ni le compte à rebours, ni un joueur.
func test_la_bande_et_le_compteur_ont_leur_place() -> void:
	for n: int in range(2, 11):
		_attabler(n)
		var s: SceneRoulette = null
		for cas: Array in [["choix", false], ["choix", true], ["gadget", false], ["tir", false]]:
			s = _envoyer(_vue(cas[0], 10 + (3 if cas[1] else 0), n, {"actifId": "j%d" % n, "cibleId": "j1" if cas[0] == "tir" else null, "cibleChoisie": cas[1], "doubleCreme": true,
				"gadget": {"type": "serviette", "victimeId": null, "montre": null} if cas[0] == "gadget" else null}, 4.0 if cas[0] != "choix" else 9.0))
			_avancer(s, 2.0 if cas[0] == "choix" else 0.05)
			var bande: Rect2 = s._textes.cadre_bande()
			assert_gt(bande.position.x - s._textes.bord_pastille(), 23.0, "%s à %d : le titre" % [cas[0], n])
			assert_lt(bande.end.x, 1920.0 - ZoneEcran.MARGE_X - 150.0 - 16.0, "%s à %d : le compte à rebours" % [cas[0], n])
			var canon: Rect2 = s._textes.cadre_canon()
			for p: Dictionary in s._textes.plaques():
				assert_false((p["rect"] as Rect2).intersects(bande), "%s à %d : une plaque sous la bande" % [cas[0], n])
				assert_false((p["rect"] as Rect2).intersects(canon), "%s à %d : une plaque sous le compteur" % [cas[0], n])
			for c: Convive in s.convives:
				assert_false(canon.has_point(s._textes._vers_ecran(c.visage())), "%s à %d : un visage sous le compteur" % [cas[0], n])
			assert_lt(canon.end.y, s._textes._haut_des_phrases(), "%s à %d : le compteur sous la consigne" % [cas[0], n])
			if cas[0] == "gadget" or cas == ["choix", false]:
				assert_lt(s._textes._haut_des_phrases(), 1080.0 - ZoneEcran.MARGE_BAS - 80.0, "%s à %d : une phrase en bas" % [cas[0], n])
			else:    # rien à dire : la phrase du serveur est pour la voix, le compteur prend sa place
				assert_almost_eq(canon.end.y, 1080.0 - ZoneEcran.MARGE_BAS, 1.0, "%s à %d : le compteur tout en bas" % [cas[0], n])
			assert_gt(canon.position.x, ZoneEcran.MARGE_X, "%s à %d : le compteur tient dans l’écran" % [cas[0], n])
		s.free()


## Le rond de lumière est sur qui tire, et sur personne d’autre.
func test_la_lumiere_est_sur_le_tireur() -> void:
	_attabler(6)
	for i: int in range(6):
		var s: SceneRoulette = _envoyer(_vue("choix", 30 + i, 6, {"actifId": "j%d" % (i + 1)}, 60.0))
		_avancer(s, 1.0)
		var proche: Convive = s.convives[0]
		for c: Convive in s.convives:
			if c.position.distance_to(s._marque.position) < proche.position.distance_to(s._marque.position):
				proche = c
		assert_eq(proche.id, "j%d" % (i + 1))
		assert_lt(s._projecteur.rayon_m, 3.0)


## Soixante secondes pour viser : le compte à rebours ne se montre qu’à la fin.
func test_pas_de_compte_a_rebours_avant_la_fin() -> void:
	_attabler(3)
	var s: SceneRoulette = _envoyer(_vue("choix", 1, 3, {}, 60.0))
	_avancer(s, 48.0)
	assert_eq(s._textes.reste_visible(), -1)
	_avancer(s, 2.5)
	assert_between(s._textes.reste_visible(), 9, 10)


## En gros plan : le visage entier, le canon dans la même image pendant la visée, et rien devant. `noter` retire 1,5 point au
## moins pour un voisin devant, 6 pour un canon hors de l’image, et 0,3 pour un voisin un dixième plus gros que le sujet.
func test_rien_ne_cache_le_sujet() -> void:
	for n: int in range(2, 11):
		for i: int in range(n):
			for x: float in [0.0, RegieRoulette.APPROCHE_VISEE]:
				assert_gt(RegieRoulette.noter(RegieRoulette.sur_convive(i, n, x), i, n, true), -0.4, "tir, %d joueurs, place %d (%.2f)" % [n, i, x])
			assert_gt(RegieRoulette.noter(RegieRoulette.portrait(i, n), i, n, false), -0.4, "portrait, %d joueurs, place %d" % [n, i])


## L’image la plus chargée : dix joueurs, tous barbouillés deux fois, un ficelé, toute la table. Aucune lumière de plus.
func test_budget() -> void:
	_attabler(10)
	var js: Array = _joueurs(10)
	for j: Dictionary in js:
		j["tartes"] = 2
	js[3]["ficele"] = true
	var s: SceneRoulette = _envoyer(_vue("choix", 1, 10, {"joueurs": js}, 12.0))
	_avancer(s, 0.8)
	var b: Dictionary = Budget.compter(s._racine)
	gut.p("Roulette à dix, pire image : %s" % b)
	assert_lte(int(b["triangles"]), Budget.TRIANGLES_LOBBY, "contours compris, comme le lobby plein")
	var nus: int = 0
	for m: MeshInstance3D in s._racine.find_children("*", "MeshInstance3D", true, false):
		if m.mesh != null and m.is_visible_in_tree():
			for k: int in range(m.mesh.get_surface_count()):
				nus += Budget.triangles_surface(m.mesh, k)
	gut.p("sans les contours : %d" % nus)
	assert_lte(nus, 70000)
	assert_eq(s._racine.find_children("*", "Light3D", true, false).size(), 0)


## De vraies vues du serveur, du début à la fin, si elles sont là (`ROULETTE_VUES` : un fichier, une vue par ligne).
func test_vraies_vues() -> void:
	var fichier: String = OS.get_environment("ROULETTE_VUES")
	if fichier == "":
		pass_test("aucun fichier donné")
		return
	var vues: Array = Array(FileAccess.get_file_as_string(fichier).split("\n", false)).map(func(l: String) -> Variant: return JSON.parse_string(l))
	var n: int = 3
	for v: Dictionary in vues:
		if (v["vue"] as Dictionary).has("joueurs"):
			n = (v["vue"]["joueurs"] as Array).size()
			break
	_attabler(n)
	for k: int in range(vues.size()):
		var v: Dictionary = vues[k]["vue"]
		heure = float(vues[k]["a"])
		var s: SceneRoulette = _envoyer(v)
		var suite: float = (float(vues[k + 1]["a"]) - heure) / 1000.0 if k + 1 < vues.size() else 0.5
		_avancer(s, clampf(suite, 0.0, 14.0))
		if str(v["etape"]) == "jeu":
			for j: Dictionary in v["joueurs"]:
				var c: Convive = s.convive(j["joueurId"])
				if suite > 2.0:
					assert_eq(c.au_banc, int(j["vies"]) <= 0, "vue %d, %s, %s" % [k, v["mode"], j["joueurId"]])


## La crème et la fumée s’ouvrent en gerbe : au bout d’un quart de seconde, les boules sont loin les unes des autres.
func test_les_gerbes_s_ouvrent() -> void:
	var r: Node3D = add_child_autofree(Node3D.new())
	var gerbes: Dictionary = {
		"fumée": EffetsRoulette.fumee(r, Vector3.ZERO, Vector3.FORWARD, 14),
		"crème": EffetsRoulette.creme(r, Vector3.ZERO, Vector3(0, 0.5, 1), 14),
	}
	for nom: String in gerbes:
		var g: EffetsRoulette.Gerbe = gerbes[nom]
		g.placer(0.25)
		var boite: AABB = AABB(g.get_child(0).position, Vector3.ZERO)
		var proches: float = INF
		for i: int in range(g.get_child_count()):
			boite = boite.expand(g.get_child(i).position)
			for j: int in range(i):
				proches = minf(proches, g.get_child(i).position.distance_to(g.get_child(j).position))
		gut.p("%s : %d boules, gerbe %s, les deux plus proches à %.2f" % [nom, g.get_child_count(), boite.size, proches])
		assert_eq(g.get_child_count(), 14, nom)
		assert_gt(boite.size.length(), 0.9, nom)
		assert_gt(proches, 0.05, nom)
	await wait_seconds(1.3)
	assert_eq(r.get_child_count(), 0, "une gerbe finie disparaît")
	EffetsRoulette.oublier()


## « … gagne la manche » : la tête reste à l’image, même au sommet de son bond, pour toutes les places.
func test_la_tete_du_gagnant_reste_a_l_image() -> void:
	for n: int in range(2, 11):
		_attabler(n)
		for i: int in range(n):
			heure += 100000.0
			var s: SceneRoulette = _envoyer({"etape": "manche", "manche": {"numero": 1, "titre": "Manche 1"}, "coup": 90 + i, "gagnantId": "j%d" % (i + 1), "joueurs": _joueurs(n), "gains": [], "derniere": false, "finA": heure + 5000.0, "dureeMs": 5000.0})
			var c: Convive = s.convive("j%d" % (i + 1))
			_avancer(s, 1.5)
			for saut: float in [0.0, 1.05]:
				c.pion._corps.position.y = saut
				s._regler()
				var y: float = s._textes._vers_ecran(c.pion._souffle.global_position + Vector3(0, 1.62 * c.pion._echelle_base, 0)).y
				assert_gt(y, 10.0, "%d joueurs, place %d, à %.2f m" % [n, i, saut])
			c.pion._corps.position.y = 0.0
		SceneRoulette.en_cours(get_tree()).free()
		await wait_process_frames(2)


## La version web laisse des dossiers de côté (`exclude_filter`). Un script qui nomme une de leurs classes ne s’y charge pas, et
## entraîne tous ceux qui dépendent de lui : aucun script gardé ne doit le faire.
func test_aucun_script_exporte_ne_depend_d_un_script_exclu() -> void:
	var reglages: ConfigFile = ConfigFile.new()
	assert_eq(reglages.load("res://export_presets.cfg"), OK)
	var exclus: Array = Array(str(reglages.get_value("preset.0", "exclude_filter", "")).split(",")).map(func(x: String) -> String: return x.strip_edges())
	var absentes: Dictionary = {}
	for c: Dictionary in ProjectSettings.get_global_class_list():
		if _exclu(c["path"], exclus):
			absentes[str(c["class"])] = true
	assert_true(absentes.has("Demo"), "la maquette est bien exclue")
	var mot: RegEx = RegEx.create_from_string("\\b[A-Z][A-Za-z0-9]+\\b")
	var lus: int = 0
	for chemin: String in _scripts("res://scripts"):
		if _exclu(chemin, exclus):
			continue
		lus += 1
		for ligne: String in FileAccess.get_file_as_string(chemin).split("\n"):
			for m: RegExMatch in mot.search_all(ligne.get_slice("#", 0)):
				if absentes.has(m.get_string()) and not ligne.contains("\"%s\"" % m.get_string()):
					fail_test("%s nomme %s, absent de la version web : %s" % [chemin, m.get_string(), ligne.strip_edges()])
	assert_gt(lus, 50)


func _exclu(chemin: String, exclus: Array) -> bool:
	return exclus.any(func(f: String) -> bool: return f != "" and chemin.trim_prefix("res://").match(f))


func _scripts(dossier: String) -> Array[String]:
	var res: Array[String] = []
	for f: String in DirAccess.get_files_at(dossier):
		if f.ends_with(".gd"):
			res.append(dossier.path_join(f))
	for d: String in DirAccess.get_directories_at(dossier):
		res.append_array(_scripts(dossier.path_join(d)))
	return res
