class_name AnimateurPlateau
extends Node
## Joue les événements du serveur sur le plateau : un événement (ou un bloc de `pas`) à
## la fois, `jouer` ne rend la main qu’à la fin de l’animation. Chaque événement est lié à
## son animation et à son son (voir `Sons`).

const SCENE_ACHAT: PackedScene = preload("res://scenes/scenes_speciales/AchatBlink.tscn")
const SCENE_VOL: PackedScene = preload("res://scenes/scenes_speciales/VolBlink.tscn")
const ROSE: Color = Color("FF6FD8")
const LAMPE: Color = Color("FFF3D6")
const SAUMON: Color = Color("FF6B4A")
## Recul de la caméra (m) pendant le lancer du dé, rétabli ensuite.
const RECUL_DE: float = 2.5

var plateau: Plateau
var etat: EtatPlateau
var _vol_en_attente: Dictionary = {}
var _de2: De3D


func jouer(evs: Array) -> void:
	if evs.is_empty() or plateau == null:
		return
	var ev: Dictionary = evs[0]
	var type: String = str(ev.get("type", ""))
	if type != "scene" and type != "blink_vole" and not _vol_en_attente.is_empty():
		_vol_en_attente = {}
	match type:
		"ordre_passage":
			await _ordre_passage(ev)
		"tour_joueur":
			await _tour_joueur(ev)
		"de":
			await _de(ev)
		"pas":
			await _pas(evs)
		"deplacement":
			await _deplacement(ev)
		"pieces":
			await _pieces(ev)
		"blink_achete":
			await _blink_achete(ev)
		"blink_vole":
			_blink_vole(ev)
		"blink_deplace":
			await _blink_deplace(ev)
		"objet_utilise":
			await _objet_utilise(ev)
		"objet_gagne":
			await _objet_gagne(ev)
		"chaos":
			await _chaos(ev)
		"rattrapage":
			await _rattrapage(ev)
		"scene":
			await _scene(ev)
		"message":
			await _message(ev)


func _attendre(s: float) -> void:
	await get_tree().create_timer(s).timeout


func _pion(id: String) -> Pion:
	return plateau.pions.get(id) as Pion


# ---------------------------------------------------------------- ordre et tours

func _ordre_passage(ev: Dictionary) -> void:
	var valeurs: Dictionary = ev.get("valeurs", {})
	var ordre: Array = ev.get("ordre", [])
	Sons.jouer("de_roule")
	for jid: Variant in valeurs.keys():
		var pion: Pion = _pion(str(jid))
		if pion != null:
			_nombre_flottant(pion, str(int(valeurs[jid])), LAMPE, 2.6)
	await _attendre(Rythme.duree("de"))
	Sons.jouer("de_stop")
	if ordre.is_empty():
		plateau.interface.titre_scene("Égalité !", "Les ex æquo relancent le dé", ROSE, 2.0)
		await _attendre(2.0)
		return
	var noms: Array[String] = []
	var rang: int = 1
	for jid: Variant in ordre:
		noms.append("%d. %s" % [rang, str(plateau.joueur(str(jid)).get("pseudo", "?"))])
		rang += 1
	plateau.interface.titre_scene("Ordre de passage", "  ".join(noms), Color("FFD23F"), 3.4)
	Sons.jouer("annonce_tour")
	await _attendre(3.4)


func _tour_joueur(ev: Dictionary) -> void:
	var jid: String = str(ev.get("joueurId", ""))
	var pion: Pion = _pion(jid)
	if pion == null:
		return
	var j: Dictionary = plateau.joueur(jid)
	for p: Pion in plateau.pions.values():
		p.afficher_pseudo(true, true)
		p.masquer_compteur()
	plateau.cacher_choix_route()
	plateau.suivre_joueur(jid)
	plateau.interface.annoncer(str(j["pseudo"]), j["couleur"], Rythme.duree("annonce_joueur"))
	plateau.interface.cartes.afficher(plateau.joueurs, jid)
	pion.afficher_pseudo(true)
	pion.attente(true)
	plateau.replacer_toutes(true)
	Sons.jouer("tour_joueur")
	await _attendre(Rythme.duree("annonce_joueur"))


func _de(ev: Dictionary) -> void:
	var jid: String = str(ev.get("joueurId", ""))
	var pion: Pion = _pion(jid)
	if pion == null:
		return
	var total: int = int(ev.get("total", 1))
	var valeurs: Array = ev.get("valeurs", [total])
	if valeurs.is_empty():
		valeurs = [total]
	var yaw: float = plateau.camera.yaw_courant_deg()
	var droite: Vector3 = Vector3(cos(deg_to_rad(yaw)), 0, -sin(deg_to_rad(yaw)))
	var haut: Vector3 = Vector3(0, pion.hauteur + 2.5, 0)
	var deux: bool = valeurs.size() >= 2
	plateau.de.position = pion.position + haut + (droite * -0.85 if deux else Vector3.ZERO)
	Sons.jouer("de_roule")
	plateau.de.frappe.connect(Sons.jouer.bind("de_stop"), CONNECT_ONE_SHOT)
	# cadrage : la caméra recule pendant le lancer pour garder le dé dans le cadre
	plateau.camera.zoom(plateau.camera.distance_suivi + RECUL_DE)
	plateau.de.lancer(int(valeurs[0]), yaw)
	if deux:
		if _de2 == null:
			_de2 = (preload("res://scenes/de/De3D.tscn")).instantiate() as De3D
			plateau.add_child(_de2)
		_de2.position = pion.position + haut + droite * 0.85
		_de2.lancer(int(valeurs[1]), yaw)
	await plateau.de.fini
	plateau.camera.zoom(plateau.camera.distance_suivi)    # fin du recul : retour à la distance de suivi
	if deux:
		_nombre_flottant(pion, "= %d" % total, LAMPE, 1.0)


# ---------------------------------------------------------------- déplacements

func _pas(evs: Array) -> void:
	var premier: Dictionary = evs[0]
	var jid: String = str(premier.get("joueurId", ""))
	var pion: Pion = _pion(jid)
	if pion == null:
		return
	var d: DonneesPlateau = plateau.donnees
	var depart: String = str(premier.get("de", ""))
	if d.a_case(depart) and pion.case_id != depart:
		plateau.poser_sur_case(jid, depart)
		pion.position = d.position_case(depart) + Vector3(0, Plateau.HAUT_CASE, 0)
	plateau.retirer_de_case(jid)
	plateau.suivre_joueur(jid)
	var positions: Array[Vector3] = []
	var levees: Array = []
	var cibles: Array[String] = []
	var restants: Array[int] = []
	var cur: String = depart
	for e: Variant in evs:
		var ev: Dictionary = e
		var vers: String = str(ev.get("vers", ""))
		if not d.a_case(vers):
			push_warning("Case inconnue ignorée (pas) : %s" % vers)
			continue
		positions.append(d.position_case(vers) + Vector3(0, Plateau.HAUT_CASE, 0))
		levees.append(Navettes.levee_saut(d, cur, vers))
		cibles.append(vers)
		restants.append(int(ev.get("restants", 0)))
		cur = vers
	if positions.is_empty():
		return
	pion.afficher_pseudo(false)
	pion.afficher_compteur(restants[0] + 1)
	var fin_pas: Callable = func(index: int, _p: Vector3) -> void:
		pion.afficher_compteur(restants[index])
		pion.case_id = cibles[index]
		# l’angle ne change qu’aux frontières de quartier (pas à chaque case) ; transition douce côté caméra
		var avant: String = cibles[index - 1] if index > 0 else depart
		if d.quartier_change(avant, cibles[index]):
			plateau.camera.regler_yaw(plateau.yaw_pour_case(cibles[index]))
		Sons.jouer("saut_case", index)
		Sons.jouer("compteur_tic", index)
		if index < cibles.size() - 1:
			(plateau.cases[cibles[index]] as CasePlateau).passage()
	pion.pas_fini.connect(fin_pas)
	pion.parcourir(positions, levees)
	await pion.parcours_fini
	pion.pas_fini.disconnect(fin_pas)
	var derniere: String = cibles[cibles.size() - 1]
	if restants[restants.size() - 1] <= 0:
		plateau.poser_sur_case(jid, derniere)
		pion.masquer_compteur()
		pion.rebondir()
		(plateau.cases[derniere] as CasePlateau).arret()
		pion.afficher_pseudo(true)
		_son_case(d.type_case(derniere))
		plateau.replacer_toutes(true)
		await _attendre(0.25)
	else:
		pion.case_id = derniere     # pause (embranchement, Blink) : le pion reste en l’air sur la case


func _son_case(type: String) -> void:
	match type:
		"bleue":
			Sons.jouer("case_bleue")
		"rouge":
			Sons.jouer("case_rouge")
		"chaos":
			Sons.jouer("case_chaos")
		"cadeau":
			Sons.jouer("case_cadeau")


func _deplacement(ev: Dictionary) -> void:
	var jid: String = str(ev.get("joueurId", ""))
	var pion: Pion = _pion(jid)
	var chemin: Array = ev.get("chemin", [])
	if pion == null or chemin.is_empty():
		return
	var d: DonneesPlateau = plateau.donnees
	var cible: String = str(chemin[chemin.size() - 1])
	if not d.a_case(cible):
		push_warning("Case inconnue ignorée (deplacement) : %s" % cible)
		return
	plateau.retirer_de_case(jid)
	plateau.suivre_joueur(jid)
	# déplacement forcé : le pion rétrécit, réapparaît à l’arrivée avec un petit tourbillon
	var echelle: float = pion.scale.x
	var t: Tween = create_tween()
	t.tween_property(pion, "scale", Vector3.ONE * 0.05, 0.3).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_IN)
	Sons.jouer("piege")
	await _attendre(0.35)
	plateau.poser_sur_case(jid, cible)
	pion.position = d.position_case(cible) + Vector3(0, Plateau.HAUT_CASE, 0)
	plateau.camera.regler_yaw(plateau.yaw_pour_case(cible))
	plateau.camera.suivre(pion)
	await _attendre(0.45)
	var t2: Tween = create_tween()
	t2.tween_property(pion, "scale", Vector3.ONE * echelle, 0.35).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	pion.rebondir()
	plateau.replacer_toutes(true)
	await _attendre(0.5)


# ---------------------------------------------------------------- pièces, Blink, objets

func _pieces(ev: Dictionary) -> void:
	var jid: String = str(ev.get("joueurId", ""))
	var pion: Pion = _pion(jid)
	var delta: int = int(ev.get("delta", 0))
	var j: Dictionary = plateau.joueur(jid)
	if j.is_empty():
		return
	j["pieces"] = maxi(int(j["pieces"]) + delta, 0)
	plateau.interface.cartes.afficher(plateau.joueurs, plateau.actif_id)
	if pion == null or delta == 0:
		return
	Sons.jouer("case_bleue" if delta > 0 else "case_rouge")
	var texte: String = ("+%d" % delta) if delta > 0 else ("−%d" % absi(delta))
	await _etiquette_effet(pion, texte, LAMPE if delta > 0 else SAUMON)


func _blink_achete(ev: Dictionary) -> void:
	var s: SceneAchatBlink = SCENE_ACHAT.instantiate() as SceneAchatBlink
	plateau.add_child(s)
	await s.jouer(plateau, ev)
	s.queue_free()


func _blink_vole(ev: Dictionary) -> void:
	# la scène « vol_blink » qui suit joue l’animation et met les compteurs à jour
	_vol_en_attente = ev


func _blink_deplace(ev: Dictionary) -> void:
	var d: DonneesPlateau = plateau.donnees
	var vers: String = str(ev.get("vers", ""))
	if not d.a_case(vers):
		push_warning("Case inconnue ignorée (blink_deplace) : %s" % vers)
		return
	var marque: Node3D = plateau.marqueur_blink()
	var de: String = str(ev.get("de", ""))
	var a: Vector3 = marque.position if marque.visible else (d.position_case(de) + Vector3(0, Plateau.HAUT_CASE, 0) if d.a_case(de) else d.position_case(vers))
	var b: Vector3 = d.position_case(vers) + Vector3(0, Plateau.HAUT_CASE, 0)
	marque.visible = true
	var dist: float = a.distance_to(b)
	var milieu: Vector3 = (a + b) * 0.5
	plateau.camera.regarder(milieu, clampf(14.0 + dist * 0.45, 14.0, 60.0))
	Sons.jouer("blink_apparait")
	var t: Tween = create_tween()
	t.tween_method(func(u: float) -> void: marque.position = Navettes.point_courbe(a, b, 3.0 + dist * 0.18, u), 0.0, 1.0, 1.9).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN_OUT)
	await _attendre(2.0)
	plateau.placer_blink(vers)
	plateau.suivre_joueur(plateau.actif_id)
	await _attendre(0.4)


func _objet_utilise(ev: Dictionary) -> void:
	var pion: Pion = _pion(str(ev.get("joueurId", "")))
	Sons.jouer("objet_utilise")
	if pion != null:
		pion.rebondir()
	var texte: String = str(ev.get("effet", ""))
	if texte == "":
		texte = "Objet utilisé"
	plateau.interface.message(texte, Rythme.duree("effet_case"))
	await _attendre(Rythme.duree("effet_case"))


func _objet_gagne(ev: Dictionary) -> void:
	var jid: String = str(ev.get("joueurId", ""))
	var pion: Pion = _pion(jid)
	Sons.jouer("achat_objet")
	var pseudo: String = str(plateau.joueur(jid).get("pseudo", "?"))
	plateau.interface.message("%s gagne un objet !" % pseudo, 1.5)
	if pion != null:
		var coffre: Node3D = OutilsMesh.modele_centre("res://assets/tiers/kenney/platformer-kit/chest.glb", true, 3.0)
		coffre.scale = Vector3.ONE * 2.4
		plateau.add_child(coffre)
		coffre.position = pion.position + Vector3(0, pion.hauteur + 1.2, 0)
		coffre.scale = Vector3.ZERO
		var t: Tween = create_tween()
		t.tween_property(coffre, "scale", Vector3.ONE * 2.4, 0.3).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
		t.parallel().tween_property(coffre, "rotation:y", TAU, 1.2)
		t.tween_property(coffre, "position:y", coffre.position.y + 1.2, 0.4)
		t.tween_callback(coffre.queue_free)
	await _attendre(Rythme.duree("effet_case"))


func _chaos(ev: Dictionary) -> void:
	var pion: Pion = _pion(str(ev.get("joueurId", "")))
	Sons.jouer("case_chaos")
	plateau.interface.titre_scene(str(ev.get("libelle", "Chaos !")), str(ev.get("description", "")), ROSE, 3.2)
	if pion != null:
		_tourbillon(pion.position)
	await _attendre(3.2)


func _rattrapage(ev: Dictionary) -> void:
	Sons.jouer("notification")
	plateau.interface.message(str(ev.get("description", "Rattrapage")), 2.0)
	await _attendre(2.0)


func _message(ev: Dictionary) -> void:
	var texte: String = str(ev.get("texte", ""))
	var re: RegEx = RegEx.new()
	re.compile("^Tour (\\d+) sur (\\d+)(?: : la navette (\\d+) est ouverte)?")
	var m: RegExMatch = re.search(texte)
	if m != null:
		await _debut_de_manche(int(m.get_string(1)), int(m.get_string(2)), int(m.get_string(3)) if m.get_string(3) != "" else plateau.navette_ouverte, texte)
		return
	plateau.interface.message(texte, Rythme.duree("effet_case"))
	Sons.jouer("notification")
	await _attendre(Rythme.duree("effet_case"))


## Début de manche : « Tour n sur N », navette ouverte éclairée, survol des quatre quartiers (8 s).
func _debut_de_manche(n: int, total: int, navette: int, texte: String) -> void:
	plateau.interface.afficher_tour(n, total)
	plateau.afficher_navette_ouverte(navette)
	plateau.interface.titre_scene("Tour %d sur %d" % [n, total], "La navette %d est ouverte" % navette if navette > 0 else "", Color("7BFFE8"), Rythme.duree("debut_tour") * 0.45)
	Sons.jouer("annonce_tour")
	plateau.survoler_quartiers(Rythme.duree("debut_tour"))
	await plateau.camera.survol_fini
	plateau.cacher_titre_si_besoin()


func _scene(ev: Dictionary) -> void:
	var nom: String = str(ev.get("nom", ""))
	var donnees: Dictionary = ev.get("donnees", {}) if typeof(ev.get("donnees", {})) == TYPE_DICTIONARY else {}
	var duree: float = minf(float(ev.get("dureeMs", 3000)) / 1000.0, Rythme.duree("scene_max"))
	match nom:
		"vol_blink":
			var s: SceneVolBlink = SCENE_VOL.instantiate() as SceneVolBlink
			plateau.add_child(s)
			var params: Dictionary = donnees.duplicate()
			if params.is_empty() and not _vol_en_attente.is_empty():
				params = {"voleurId": _vol_en_attente.get("voleurId"), "victimeId": _vol_en_attente.get("victimeId")}
			_vol_en_attente = {}
			await s.jouer(plateau, params)
			s.queue_free()
		"echange_pieces":
			await _echange_pieces(donnees, minf(duree, 4.0))
		"visite_plateau":
			# pas de plafond `scene_max` ici : chaque partie dure `visite_partie` (9 s) d’après le serveur
			var d_visite: float = float(ev.get("dureeMs", 9000)) / 1000.0
			await VisitePlateau.jouer(plateau, int(donnees.get("partie", 1)), d_visite, func() -> bool: return etat == null or etat.phase_recue in ["", "introduction"])
		"roulette_tarte":
			plateau.interface.titre_scene("Roulette à la tarte", "On tente sa chance…", ROSE, minf(duree, 4.0))
			Sons.jouer("case_chaos")
			await _attendre(minf(duree, 4.0))
		_:
			pass    # blink_filant, tirage… : écrans Next


func _echange_pieces(donnees: Dictionary, duree: float) -> void:
	var a: String = str(donnees.get("joueurId", ""))
	var b: String = str(donnees.get("autreId", ""))
	var pa: String = str(plateau.joueur(a).get("pseudo", "?"))
	var pb: String = str(plateau.joueur(b).get("pseudo", "?"))
	plateau.interface.titre_scene("Échange de pièces", "%s et %s changent de pièces" % [pa, pb], Color("FFD23F"), duree)
	Sons.jouer("case_chaos")
	await _attendre(duree)


# ---------------------------------------------------------------- effets visuels

func _etiquette_effet(pion: Pion, texte: String, couleur: Color) -> void:
	pion.afficher_pseudo(false)
	_nombre_flottant(pion, texte, couleur, Rythme.duree("effet_case"))
	await _attendre(Rythme.duree("effet_case"))
	pion.afficher_pseudo(true, pion.identifiant != plateau.actif_id)
	plateau.replacer_toutes(true)


func _nombre_flottant(pion: Pion, texte: String, couleur: Color, duree: float) -> void:
	var l: Label3D = Label3D.new()
	l.text = texte
	l.font = Polices.texte(800)
	l.font_size = 150
	l.pixel_size = 0.0058
	l.outline_size = 40
	l.outline_modulate = Color("0E1652")
	l.modulate = couleur
	l.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	l.no_depth_test = true
	l.render_priority = 7
	l.position = pion.position + Vector3(0, pion.hauteur + 1.2, 0.3)
	plateau.add_child(l)
	l.scale = Vector3.ZERO
	var t: Tween = create_tween()
	t.tween_property(l, "scale", Vector3.ONE, 0.25).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	t.parallel().tween_property(l, "position:y", l.position.y + 0.9, duree)
	t.tween_property(l, "modulate:a", 0.0, 0.25)
	t.tween_callback(l.queue_free)


func _tourbillon(pos: Vector3) -> void:
	for i: int in range(3):
		var tor: TorusMesh = TorusMesh.new()
		tor.inner_radius = 0.8 + 0.5 * i
		tor.outer_radius = 0.95 + 0.5 * i
		tor.rings = 36
		tor.ring_segments = 6
		var m: MeshInstance3D = MeshInstance3D.new()
		m.mesh = tor
		var mat: StandardMaterial3D = StandardMaterial3D.new()
		mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		mat.albedo_color = ROSE
		m.material_override = mat
		m.position = pos + Vector3(0, 0.3 + 0.5 * i, 0)
		m.scale = Vector3(1, 0.3, 1)
		m.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		plateau.add_child(m)
		var t: Tween = create_tween()
		t.tween_property(m, "rotation:y", TAU * (2.0 + i), 3.0)
		t.parallel().tween_property(m, "position:y", m.position.y + 3.0, 3.0)
		t.parallel().tween_property(m, "scale", Vector3(2.2, 0.3, 2.2), 3.0)
		t.tween_callback(m.queue_free)
