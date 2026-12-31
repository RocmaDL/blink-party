class_name MomentsAttractions
extends RefCounted
## Ce qui se passe aux attractions : l’arrivée, la Graine de la Serre, la Lunette qui envoie le Blink, la Pie qui chipe, et les pommes
## de la Cueillette. Coroutines appelées par `AnimateurPlateau` ; chacune dure ce que prévoit `rythme.json`. Le panneau de choix
## (`SceneAttraction`) reste en place tant que la Cueillette n’est pas finie ; ailleurs, le choix retenu s’éclaire puis il se range.

const ARGENT: Color = Color("DCE3FF")
const SAUMON: Color = Color("FF6B4A")
const TURQUOISE: Color = Color("7BFFE8")
const CHOIX_S: float = 0.5
const MODELE_GRAINE: String = "res://assets/modeles/objet_graine.glb"
## Au-dessus des pots posés à droite de la porte (voir `Attractions._serre`) : la Graine vient de là.
const TABLE_DE_SEMIS: Vector3 = Vector3(1.05, 1.0, 1.5)


## La caméra rejoint l’attraction pendant que la phrase dit où l’on est. Le choix s’affiche aussitôt après.
static func arriver(a: AnimateurPlateau, ev: Dictionary) -> void:
	var jid: String = str(ev.get("joueurId", ""))
	var id: String = str(ev.get("attraction", ""))
	a.dire(Recit.attraction(a._pseudo(jid), id), jid)
	Sons.jouer("notification")
	var pion: Pion = a._pion(jid)
	if pion != null:
		pion.masquer_compteur()
	SceneAttraction.accompagner(a.plateau, id, jid)
	SceneAttraction.cadrer(a.plateau, id, jid, true)
	await a._attendre(Rythme.duree("attraction_arrivee") - Rythme.duree("pause_action"))


## Le choix du joueur, une demi-seconde en lumière, puis le panneau se range. Renvoie le temps pris.
static func _retenir(a: AnimateurPlateau, option: String) -> float:
	var s: SceneAttraction = SceneAttraction.en_cours(a.get_tree())
	if s == null or not is_instance_valid(s.panneau):
		return 0.0
	s.choisir(option)
	Sons.jouer("clic")
	await a._attendre(CHOIX_S)
	s.ranger()
	return CHOIX_S


# ---------------------------------------------------------------- Serre

static func graine(a: AnimateurPlateau, evs: Array) -> void:
	var p: Plateau = a.plateau
	var jid: String = str((evs[0] as Dictionary).get("joueurId", ""))
	var prix: int = absi(int((evs[0] as Dictionary).get("delta", 0)))
	var duree: float = Rythme.duree("effet_case")
	var pion: Pion = a._pion(jid)
	a.dire(Recit.graine(a._pseudo(jid), prix), jid)
	var pris: float = await _retenir(a, "graine")
	MomentsClairiere.regler(a, evs, duree - pris)
	Sons.jouer("achat_objet")
	var serre: Node3D = p.attraction_du_joueur("serre", jid)
	if pion != null and serre != null and ResourceLoader.exists(MODELE_GRAINE):
		var g: Node3D = OutilsMesh.modele(MODELE_GRAINE, true, 3.0)
		p.add_child(g)
		a._effet(g)
		var de: Vector3 = serre.to_global(TABLE_DE_SEMIS)
		var vers: Vector3 = pion.position + Vector3(0, pion.hauteur * pion.scale.y + 0.5, 0)
		g.position = de
		g.scale = Vector3.ONE * 0.05
		var t: Tween = a._tween_sur(g)
		t.tween_property(g, "scale", Vector3.ONE * 1.4, 0.3).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
		t.parallel().tween_method(func(u: float) -> void:
			g.position = de.lerp(vers, u) + Vector3(0, 3.0 * u * (1.0 - u), 0)
			g.rotation.y = TAU * u, 0.0, 1.0, 1.0).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN_OUT)
		t.tween_interval(0.6)
		t.tween_property(g, "position", pion.position + Vector3(0, 0.6, 0), 0.25)
		t.parallel().tween_property(g, "scale", Vector3.ONE * 0.05, 0.25)
		t.tween_callback(pion.rebondir)
		t.tween_callback(g.queue_free)
	await a._attendre(duree - pris)


# ---------------------------------------------------------------- Lunette

## La Lunette pivote vers le quartier choisi, puis le Blink s’y envole (animation habituelle).
static func lunette(a: AnimateurPlateau, evs: Array) -> void:
	var p: Plateau = a.plateau
	var jid: String = str((evs[0] as Dictionary).get("joueurId", ""))
	var prix: int = absi(int((evs[0] as Dictionary).get("delta", 0)))
	var envol: Dictionary = {}
	for e: Variant in evs:
		if Regroupement.type_de(e) == "blink_deplace":
			envol = e
	var vers: String = str(envol.get("vers", ""))
	var quartier: String = p.donnees.quartier(vers) if p.donnees.a_case(vers) else ""
	var duree: float = Rythme.duree("effet_case")
	a.dire(Recit.lunette(a._pseudo(jid), prix, quartier), jid)
	var pris: float = await _retenir(a, "quartier:" + quartier)
	MomentsClairiere.regler(a, evs, duree - pris)
	Sons.jouer("objet_utilise")
	pointer(a, vers)
	await a._attendre(duree - pris)
	if not envol.is_empty():
		await a._blink_deplace(envol)


## Tourne le `Tube` de la Lunette vers une case.
static func pointer(a: AnimateurPlateau, vers: String) -> void:
	var p: Plateau = a.plateau
	var ancre: Node3D = p.ancre_attraction("lunette")
	var tube: Node3D = ancre.find_child("Tube", true, false) as Node3D if ancre != null else null
	if tube == null or not p.donnees.a_case(vers):
		return
	var d: Vector3 = p.donnees.position_case(vers) - tube.global_position
	var parent: Node3D = tube.get_parent() as Node3D
	var angle: float = atan2(d.x, d.z) - (parent.global_rotation.y if parent != null else 0.0)
	var t: Tween = a._tween_sur(tube)
	t.tween_property(tube, "rotation:y", tube.rotation.y + wrapf(angle - tube.rotation.y, -PI, PI), 1.0).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_IN_OUT)


# ---------------------------------------------------------------- Pie

## L’oiseau quitte son perchoir, prend ses pièces à la victime et les rapporte. La caméra le suit de bout en bout.
static func pie(a: AnimateurPlateau, evs: Array) -> void:
	var p: Plateau = a.plateau
	var ev: Dictionary = evs[0]
	var voleur: Pion = a._pion(str(ev.get("voleurId", "")))
	var victime: Pion = a._pion(str(ev.get("victimeId", "")))
	var montant: int = int(ev.get("montant", 0))
	var duree: float = Rythme.duree("pie_vol")
	var phrase: String = Recit.pie(a._pseudo(str(ev.get("voleurId", ""))), a._pseudo(str(ev.get("victimeId", ""))), montant)
	a.dire(phrase, str(ev.get("voleurId", "")))
	var pris: float = await _retenir(a, "pieces:" + str(ev.get("victimeId", "")))
	var reste: float = duree - pris
	if voleur == null or victime == null:
		MomentsClairiere.regler(a, evs, reste)
		await a._attendre(reste)
		return
	# aller, chapardage, retour, remise : dans le temps qui reste
	var oiseau: OiseauVol = OiseauVol.decoller(p)
	a._effet(oiseau)
	Sons.jouer("objet_utilise")
	var chez_elle: Vector3 = victime.position + Vector3(0, victime.hauteur * victime.scale.y + 0.7, 0)
	var chez_lui: Vector3 = voleur.position + Vector3(0, voleur.hauteur * voleur.scale.y + 0.7, 0)
	var aller: float = reste * 0.32
	p.camera.regler_yaw(p.yaw_pour_case(victime.case_id))
	oiseau.filmer(p, 17.0, 44.0)
	oiseau.voler(chez_elle, aller, 3.0 + oiseau.global_position.distance_to(chez_elle) * 0.06)
	await a._attendre(aller)
	_bouger(a, evs, false, reste * 0.4)
	victime.encaisser()
	if montant > 0:
		oiseau.prendre()
	await a._attendre(reste * 0.18)
	p.camera.regler_yaw(p.yaw_pour_case(voleur.case_id))
	oiseau.voler(chez_lui, reste * 0.28, 3.0 + chez_elle.distance_to(chez_lui) * 0.06)
	await a._attendre(reste * 0.28)
	oiseau.lacher()
	_bouger(a, evs, true, reste * 0.4)
	if montant > 0:
		voleur.feter(1)
	Sons.jouer("case_bleue" if montant > 0 else "erreur_douce")
	p.camera.regler_yaw(p.yaw_pour_case(voleur.case_id))
	p.camera.suivre(voleur)
	p.camera.zoom(13.0, 42.0)
	await a._attendre(reste * 0.22)
	oiseau.queue_free()


## Un Blink chez la victime : le prix d’abord, puis la grande scène du vol.
static func blink(a: AnimateurPlateau, evs: Array) -> void:
	var jid: String = str((evs[0] as Dictionary).get("joueurId", ""))
	var suite: Array = evs.filter(func(e: Variant) -> bool: return Regroupement.type_de(e) != "pieces")
	var victime: String = str((suite[0] as Dictionary).get("victimeId", "")) if not suite.is_empty() else ""
	var duree: float = Rythme.duree("effet_case") * (0.6 if not suite.is_empty() else 1.0)
	a.dire(Recit.pie_blink(a._pseudo(jid), absi(int((evs[0] as Dictionary).get("delta", 0)))), jid)
	var pris: float = await _retenir(a, "blink:" + victime)
	MomentsClairiere.regler(a, evs, duree - pris)
	Sons.jouer("achat_objet")
	await a._attendre(duree - pris)
	if not suite.is_empty() and Regroupement.type_de(suite[0]) == "blink_vole":
		await a._blink_vole(suite)


## Compte et montre les pertes, ou les gains, d’un groupe : la victime perd d’abord, le voleur gagne quand l’oiseau revient.
static func _bouger(a: AnimateurPlateau, evs: Array, gains: bool, duree: float) -> void:
	MomentsClairiere.regler(a, evs.filter(func(e: Variant) -> bool:
		return Regroupement.type_de(e) == "pieces" and (int((e as Dictionary).get("delta", 0)) > 0) == gains), duree)


# ---------------------------------------------------------------- Cueillette

static func cueillette(a: AnimateurPlateau, evs: Array) -> void:
	var ev: Dictionary = evs[0]
	var jid: String = str(ev.get("joueurId", ""))
	var s: SceneAttraction = SceneAttraction.en_cours(a.get_tree())
	var arbre: ArbreCueillette = s.cueillette if s != null else null
	if str(ev.get("temps", "")) == "pomme":
		await _pomme(a, ev, jid, s, arbre)
	else:
		await _fin(a, evs, jid, s, arbre)


## Une pomme : elle tremble, on retient son souffle, elle tombe dans le panier… ou un ver en sort.
static func _pomme(a: AnimateurPlateau, ev: Dictionary, jid: String, s: SceneAttraction, arbre: ArbreCueillette) -> void:
	var duree: float = Rythme.duree("cueillette_pomme")
	var bonne: bool = bool(ev.get("bonne", true))
	var panier: int = int(ev.get("panier", 0))
	if s != null:
		s.choisir("cueillir")
	if arbre == null:
		a.dire(Recit.pomme(a._pseudo(jid), bonne, panier), jid)
		await a._attendre(duree)
		return
	var suspense: float = 0.55
	if bonne:
		arbre.tomber(suspense)
		await a._attendre(suspense + 0.42)
		Sons.jouer("achat_objet")
		var rang: int = maxi(int(ev.get("cueillies", arbre.cueillies)), 1)
		a.plateau.interface.etiquettes.bulle_fixe("panier", arbre.dessus_panier(), panier, ARGENT, 60.0)
		a.dire(Recit.pomme(a._pseudo(jid), true, panier), jid)
		Sons.jouer("saut_case", rang)
	else:
		arbre.vereuse(suspense)
		await a._attendre(suspense + 0.3)
		Sons.jouer("erreur_douce")
		a.dire(Recit.pomme(a._pseudo(jid), false, 0), jid)
		var pion: Pion = a._pion(jid)
		if pion != null:
			pion.encaisser()
	await a._attendre(duree - suspense - 0.42)


## Fin : le panier se vide dans la bourse du joueur, ou se renverse.
static func _fin(a: AnimateurPlateau, evs: Array, jid: String, s: SceneAttraction, arbre: ArbreCueillette) -> void:
	var ev: Dictionary = evs[0]
	var duree: float = Rythme.duree("cueillette_fin")
	var bonne: bool = bool(ev.get("bonne", true))
	var panier: int = int(ev.get("panier", 0))
	var pion: Pion = a._pion(jid)
	a.dire(Recit.fin_cueillette(a._pseudo(jid), panier, bonne), jid)
	a.plateau.interface.etiquettes.effacer_fixe("panier")
	if bonne and s != null:
		s.choisir("garder")
	if bonne and panier > 0:
		Sons.jouer("case_cadeau")
		if arbre != null and pion != null:
			a._effet(EffetTrajet.lancer(a.plateau, arbre.dessus_panier() - Vector3(0, 0.8, 0), pion.position + Vector3(0, 1.0, 0), panier, duree * 0.45))
			await a._attendre(duree * 0.4)
			pion.feter(1)
			MomentsClairiere.regler(a, evs, duree * 0.6)
			await a._attendre(duree * 0.6)
		else:
			MomentsClairiere.regler(a, evs, duree)
			await a._attendre(duree)
		return
	if arbre != null:
		arbre.renverser(duree)
	await a._attendre(duree)
