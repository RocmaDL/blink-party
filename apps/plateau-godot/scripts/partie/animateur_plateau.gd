class_name AnimateurPlateau
extends Node
## Joue les événements du serveur sur le plateau : un groupe (voir `Regroupement`) à la fois, `jouer` ne rend
## la main qu’à la fin de l’animation, suivie d’un silence (`pause_action`). Chaque groupe a son animation, son
## son (voir `Sons`) et sa phrase dans le bandeau de récit (voir `Recit`) : qui, quoi, pourquoi.

const SCENE_ACHAT: PackedScene = preload("res://scenes/scenes_speciales/AchatBlink.tscn")
const SCENE_VOL: PackedScene = preload("res://scenes/scenes_speciales/VolBlink.tscn")
const ROSE: Color = Color("FF6FD8")
const LAMPE: Color = Color("FFF3D6")
## Titre de l’ordre de passage (le jaune est réservé au Blink).
const TURQUOISE: Color = Color("7BFFE8")
const SAUMON: Color = Color("FF6B4A")
const ARGENT: Color = Color("DCE3FF")
const JAUNE: Color = Color("FFD23F")
## Écart entre deux dés lancés ensemble, centrés sur le joueur (px).
const ECART_DES_PX: float = 200.0
## Une phrase ne retient jamais la table plus longtemps que cela (s).
const LECTURE_MAX_S: float = 6.0

var plateau: Plateau
var etat: EtatPlateau
## Groupe des effets visuels temporaires (étiquettes, anneaux, coffre) : `interrompre` les libère.
const GROUPE_EFFETS: StringName = &"effet_animateur"
## Groupe des scènes spéciales en cours (achat, vol) : `interrompre` les libère.
const GROUPE_SCENES: StringName = &"scene_animateur"
## Marge ajoutée à la durée attendue d’une animation avant d’abandonner l’attente de son signal.
const MARGE_ATTENTE_S: float = 3.0

## Ces événements commencent à l’écran : la page peut les dire à voix haute.
signal commence(ids: PackedStringArray)
signal _reveil(jeton: int)
## Jamais émis : une coroutine abandonnée (voir `interrompre`) s’y suspend pour de bon.
signal _abandon

var _vol_en_attente: Dictionary = {}
var _des_en_plus: Array[De3D] = []
var _generation: int = 0          # +1 à chaque `interrompre` : les anciennes coroutines ne poursuivent pas
var _jeton_attente: int = 0
var _tweens: Array[Tween] = []
var _son_roule: Callable = Sons.jouer.bind("de_roule")
var _son_de: Callable = Sons.jouer.bind("de_stop")
var _phrase_de: Callable = Callable()
var _vient_du_de: bool = false
## Route annoncée au dernier embranchement (« vers la Serre »), tant que sa destination est devant le pion.
var _route: String = ""
## Tour où l’annonce « La nuit tombe » a déjà montré le Crépuscule (`MomentsNouveaute`), −1 sinon.
var nuit_annoncee_au: int = -1
## Cases Chaos déjà jouées dans cette partie : à partir de la troisième, la roulette est plus courte.
var _nb_chaos: int = 0
const CHAOS_EN_ENTIER: int = 2
var _pion_pas: Pion = null
var _fin_pas: Callable = Callable()


func jouer(evs: Array) -> void:
	if evs.is_empty() or plateau == null:
		return
	var ev: Dictionary = evs[0]
	var type: String = str(ev.get("type", ""))
	if type == "scene" and etat != null:
		for e: Dictionary in evs:
			_noter_filant(e)
	# à la fin, les messages du serveur nomment déjà les gagnants des Blinks filants : c’est la scène qui les révèle
	if etat != null and etat.plateau_cache() and (type != "message" or etat.phase_recue in ["bonus_fin", "podium"]):
		_sans_animation(evs)
		return
	if type != "scene" and type != "blink_vole" and not _vol_en_attente.is_empty():
		_vol_en_attente = {}
	var silence: bool = true
	if type != "chaos":    # la scène du Chaos garde son suspense : c’est elle qui dit quand parler
		commence.emit(Regroupement.identifiants(evs))
	match type:
		"ordre_passage":
			await _ordre_passage(ev)
		"tour_joueur":
			await _tour_joueur(ev)
		"de":
			await _de(ev)
		"pas":
			await _pas(evs)
			silence = false    # l’arrêt sur la case (`arrivee_case`) joue déjà ce rôle
		"deplacement":
			await _deplacement(evs)
		"pieces":
			match Regroupement.raison(ev):
				"Serre":
					await MomentsAttractions.graine(self, evs)
				"Lunette":
					await MomentsAttractions.lunette(self, evs)
				"Pie":
					await MomentsAttractions.blink(self, evs)
				_:
					await _pieces(evs)
		"blink_achete":
			await _blink_achete(evs)
		"blink_vole":
			await _blink_vole(evs)
		"blink_deplace":
			await _blink_deplace(ev)
		"objet_utilise":
			await _objet_utilise(evs)
		"objet_gagne":
			await _objet_gagne(ev)
		"chaos":
			await _chaos(evs)
			silence = false    # ses effets s’enchaînent
		"rattrapage":
			await _dire_et_attendre(Recit.rattrapage(evs, _noms()), str(ev.get("joueurId", "")) if evs.size() == 1 else "")
		"scene":
			if str(ev.get("nom", "")) == "evenement":
				await SceneEvenement.jouer_groupe(self, evs)
			else:
				await _scene(ev)
		"message":
			await _message(evs)
		"notion":
			await _notion(ev)
			silence = false
		"tournesol":
			await MomentsClairiere.tourner(self, evs)
		"citerne":
			MomentsClairiere.couler(self, evs)
			silence = false
		"paris":    # le pion part en même temps : rien à attendre, l’acquittement part tout de suite
			MomentsParis.regler(self, ev)
			silence = false
		"pari_avance":    # un pari de plusieurs coups, réglé à l’avance : même pastille, rien à attendre
			MomentsParis.regler_avance(self, ev)
			silence = false
		"attraction":
			await MomentsAttractions.arriver(self, ev)
		"cueillette":
			await MomentsAttractions.cueillette(self, evs)
		"pie":
			await MomentsAttractions.pie(self, evs)
		"duel":
			await _quitter_la_halte()    # arrivé pile sur la Cueillette ou une Station déjà occupée : le panneau couvrirait le duel
			await SceneDuel.annoncer(self, ev)
		"duel_resultat":
			await SceneDuel.conclure(self, evs)
		"citerne_videe":
			await MomentsClairiere.vider(self, evs)
		"crepuscule":
			if nuit_annoncee_au >= 0 and nuit_annoncee_au == int(ev.get("tour", nuit_annoncee_au)):
				silence = false    # déjà vu : la nouveauté « La nuit tombe » vient de le montrer
			else:
				await MomentsClairiere.crepuscule(self, evs)
		"nouveaute":
			await MomentsNouveaute.jouer(self, evs)
		"pousse":
			await MomentsPousses.planter(self, evs)
		"peage":
			await MomentsPousses.peage(self, evs)
			silence = false    # le pion repart tout de suite
		_:
			silence = false
	if silence:
		await _attendre(Rythme.duree("pause_action"))


## Écran Next par-dessus le plateau : on tient les compteurs à jour, sans rien montrer ni attendre.
## La phrase qui explique un Blink filant arrive avec l’événement, dès le début de la phase : on la garde, `SceneFilants` la montre quand
## le Blink s’est posé.
func _noter_filant(e: Dictionary) -> void:
	var x: Variant = e.get("donnees")
	if str(e.get("nom", "")) == "blink_filant" and typeof(x) == TYPE_DICTIONARY and str((x as Dictionary).get("phrase", "")) != "":
		etat.phrases_filants[str((x as Dictionary).get("categorie", ""))] = str((x as Dictionary)["phrase"])


func _sans_animation(evs: Array) -> void:
	for e: Variant in evs:
		if Regroupement.type_de(e) == "pieces":
			_compter(e as Dictionary)
		elif Regroupement.type_de(e) == "paris":
			MomentsParis.compter(plateau, e as Dictionary)
		elif Regroupement.type_de(e) == "pari_avance":
			MomentsParis.compter_avance(plateau, e as Dictionary)
	plateau.interface.cartes.afficher(plateau.joueurs, plateau.actif_id)


func _compter(ev: Dictionary) -> void:
	var j: Dictionary = plateau.joueur(str(ev.get("joueurId", "")))
	if not j.is_empty():
		j["pieces"] = maxi(int(j["pieces"]) + int(ev.get("delta", 0)), 0)


func _noms() -> Dictionary:
	var res: Dictionary = {}
	for j: Dictionary in plateau.joueurs:
		res[str(j["id"])] = str(j["pseudo"])
	return res


func _pseudo(id: String) -> String:
	return str(plateau.joueur(id).get("pseudo", "Un joueur"))


func _couleur(id: String) -> Color:
	return plateau.joueur(id).get("couleur", Interface.TRAIT)


func _picto(id: String) -> Texture2D:
	var j: Dictionary = plateau.joueur(id)
	return PictosPions.texture(str(j["astre"]), j["couleur"], str(j["couleur_nom"])) if not j.is_empty() else null


## Phrase du récit, à la couleur et avec l’astre du joueur dont on parle (`id` vide : tout le monde).
func dire(texte: String, id: String = "") -> void:
	if id == "":
		id = Recit.sujet(texte, _noms())
	var j: Dictionary = plateau.joueur(id)
	plateau.interface.recit(texte, str(j.get("pseudo", "")), j.get("couleur", Interface.TRAIT), _picto(id))


func _dire_et_attendre(texte: String, id: String = "") -> void:
	dire(texte, id)
	Sons.jouer("notification")
	await _attendre(_temps_effet(texte))


## Durée d’un effet : celle du rythme, ou le temps de lire la phrase si elle est plus longue.
func _temps_effet(texte: String, cle: String = "effet_case") -> float:
	return clampf(Rythme.lecture(texte), Rythme.duree(cle), maxf(LECTURE_MAX_S, Rythme.duree(cle)))


func _attendre(s: float) -> void:
	var g: int = _generation
	await get_tree().create_timer(s).timeout
	await _garde(g)


## Si `interrompre` a eu lieu pendant l’attente, la coroutine appelante est abandonnée ici.
func _garde(g: int) -> void:
	if g != _generation:
		await _abandon


## Attend `signal_` au plus `plafond` secondes : une animation interrompue ou perdue ne bloque jamais le lecteur.
func _attendre_signal(signal_: Signal, plafond: float) -> void:
	var g: int = _generation
	_jeton_attente += 1
	var jeton: int = _jeton_attente
	# Une fonction neuve à chaque attente : Godot tient deux `emit.bind(…)` pour la même, quels que soient leurs arguments, et
	# refuserait de brancher celle-ci tant que l’attente d’un geste coupé tient encore le signal.
	var reveil: Callable = func() -> void: _reveil.emit(jeton)
	signal_.connect(reveil, CONNECT_ONE_SHOT)
	get_tree().create_timer(plafond).timeout.connect(reveil)
	while true:
		var j: int = await _reveil
		if j == jeton:
			break
	if signal_.is_connected(reveil):
		signal_.disconnect(reveil)
	await _garde(g)


## Tween lié au nœud animé (il meurt avec lui) et suivi pour être tué par `interrompre`.
func _tween_sur(noeud: Node) -> Tween:
	var t: Tween = noeud.create_tween()
	_tweens = _tweens.filter(func(x: Tween) -> bool: return x.is_valid())
	_tweens.append(t)
	return t


func _effet(noeud: Node) -> void:
	noeud.add_to_group(GROUPE_EFFETS)


## Abandonne tout ce qui est en cours (délai du lecteur dépassé) : tweens tués, caméra, dé, pions,
## scènes spéciales et effets rétablis ou libérés ; les coroutines en attente ne reprennent plus.
func interrompre() -> void:
	_generation += 1
	for t: Tween in _tweens:
		if t != null and t.is_valid():
			t.kill()
	_tweens.clear()
	if plateau == null:
		return
	if _pion_pas != null and is_instance_valid(_pion_pas):
		if _fin_pas.is_valid() and _pion_pas.pas_fini.is_connected(_fin_pas):
			_pion_pas.pas_fini.disconnect(_fin_pas)
		_pion_pas.arreter_parcours()
		_pion_pas.masquer_compteur()
		_pion_pas.afficher_pseudo(true)
		_pion_pas.visible = true    # trajet en navette coupé pendant la plongée
	_pion_pas = null
	if plateau.navettes != null:
		plateau.navettes.retablir()
	_fin_pas = Callable()
	if plateau.de != null:
		_debrancher_de()
		plateau.de.interrompre()
	for de: De3D in _des_en_plus:
		de.interrompre()
	plateau.process_mode = Node.PROCESS_MODE_INHERIT    # figé par le choc du Chaos
	if plateau.camera != null:
		plateau.camera.finir_course()
		plateau.camera.calmer()
	plateau.interface.etiquettes.effacer_bulles()
	for n: Node in get_tree().get_nodes_in_group(GROUPE_SCENES):
		if is_instance_valid(n) and plateau.is_ancestor_of(n):
			n.queue_free()
	for n: Node in get_tree().get_nodes_in_group(GROUPE_EFFETS):
		if is_instance_valid(n) and plateau.is_ancestor_of(n):
			n.queue_free()
	_vol_en_attente = {}
	if plateau.marqueur_blink() != null:
		plateau.marqueur_blink().scale = Vector3.ONE    # achat coupé pendant que l’œil entrait dans le pion
		plateau.marqueur_blink().visible = plateau.case_blink != ""
	plateau.cacher_titre_si_besoin()
	plateau.interface.degager(false)
	plateau.ciel_rouge(false, 0.3)
	plateau.montrer_nouveautes(plateau.donnees.nouveautes)    # une annonce coupée : les cases prennent tout de suite leur visage
	plateau.replacer_toutes(true)


func _pion(id: String) -> Pion:
	return plateau.pions.get(id) as Pion


# ---------------------------------------------------------------- ordre et tours

## Le dé d’ordre : un titre pendant que les dés roulent, puis la liste, un joueur toutes les 0,7 s, et le temps
## de la lire. Mêmes durées que le serveur (`dureeRevelationOrdreMs`). Aucun dé à l’écran : on l’entend rouler, se taire, puis
## tomber quand la liste s’ouvre, avec les mêmes écarts que pendant un tour.
func _ordre_passage(ev: Dictionary) -> void:
	_nb_chaos = 0    # une nouvelle partie commence
	var valeurs: Dictionary = ev.get("valeurs", {})
	var ordre: Array = ev.get("ordre", [])
	plateau.interface.titre_scene("Qui commence ?".replace(" ?", "\u00A0?"), "Chacun lance un dé, le plus grand passe en premier.", LAMPE, Rythme.duree("de"))
	var suspense: float = De3D.arret_s() - De3D.roulement_s()
	await _attendre(Rythme.duree("de") - suspense)
	Sons.jouer("de_roule")
	await _attendre(suspense)
	Sons.jouer("de_stop")
	if ordre.is_empty():
		plateau.interface.titre_scene("Égalité", "Les ex æquo relancent le dé.", ROSE, Rythme.duree("annonce_joueur"))
		await _attendre(Rythme.duree("annonce_joueur"))
		return
	var entrees: PackedStringArray = PackedStringArray()
	for i: int in range(ordre.size()):
		var jid: String = str(ordre[i])
		var qui: String = _pseudo(jid).replace(" ", Recit.NBSP)    # une ligne ne coupe jamais un pseudo
		entrees.append("%d.\u00A0%s\u00A0(%d)" % [i + 1, qui, int(valeurs.get(jid, 0))] if valeurs.has(jid) else "%d.\u00A0%s" % [i + 1, qui])
	var pas: float = Rythme.duree("ordre_par_joueur")
	var total: float = pas * entrees.size() + Rythme.duree("ordre_liste")
	plateau.interface.titre_scene("Ordre de passage", "\u00A0\u00A0 ".join(entrees), TURQUOISE, total)
	plateau.interface.devoiler_titre(0)
	var visibles: int = 0
	for i: int in range(entrees.size()):
		visibles += entrees[i].length() + (3 if i > 0 else 0)
		plateau.interface.devoiler_titre(visibles)
		Sons.jouer("compteur_tic", i)
		await _attendre(pas)
	plateau.interface.devoiler_titre(-1)
	plateau.interface.cartes.ordonner(PackedStringArray(ordre))
	Sons.jouer("annonce_tour")
	await _attendre(Rythme.duree("ordre_liste"))


func _tour_joueur(ev: Dictionary) -> void:
	var jid: String = str(ev.get("joueurId", ""))
	var pion: Pion = _pion(jid)
	if pion == null:
		return
	await _quitter_la_halte()
	var j: Dictionary = plateau.joueur(jid)
	for p: Pion in plateau.pions.values():
		p.afficher_pseudo(true, true)
		p.masquer_compteur()
		p.attente(false)
	plateau.cacher_choix_route()
	plateau.suivre_joueur(jid)
	plateau.interface.annoncer(str(j["pseudo"]), j["couleur"], _picto(jid))
	dire(Recit.tour(str(j["pseudo"]), etat.suivant_de(jid) if etat != null else ""), jid)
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
	var tout: Array[Dictionary] = MomentsParis.mises_tout(ev)
	if tout.is_empty():
		dire(Recit.lance(_pseudo(jid), valeurs.size()), jid)
	else:    # la carte annonce qui risque tout, puis reprend sa phrase du tour quand le dé s’arrête
		dire(Recit.mise_tout(tout, _noms()), str(tout[0]["joueurId"]) if tout.size() == 1 else "")
	sonner_le_de()
	# le résultat s’écrit quand le dé s’arrête, pas avant
	_phrase_de = dire.bind(Recit.resultat_de(_pseudo(jid), valeurs, total), jid)
	plateau.de.frappe.connect(_phrase_de, CONNECT_ONE_SHOT)
	pion.masquer_compteur()
	# de gauche à droite dans l’ordre de la phrase « fait 2, 6 et 4 »
	var des: Array[De3D] = _des(clampi(valeurs.size(), 1, 3))
	var demi: float = ECART_DES_PX * (des.size() - 1) * 0.5
	for i: int in range(des.size()):
		des[i].ancrer(plateau.camera, pion, ECART_DES_PX * i - demi, demi)
		# le premier hésite, les autres se posent avant lui ; les paris comptent sur lui, un liseré clair le dit
		des[i].distinguer(i == 0 and des.size() > 1 and MomentsParis.en_jeu(ev))
		des[i].lancer(int(valeurs[i]), 0.0, i == 0)
	pion.regarder(plateau.de)
	await _attendre_signal(plateau.de.fini, Rythme.duree("de") + MARGE_ATTENTE_S)
	_debrancher_de()
	pion.regarder(null)
	pion.afficher_compteur(total)
	_vient_du_de = true


## Les dés d’un lancer : celui du plateau, puis ceux du Dé double et de « Vent dans le dos », créés au premier besoin.
func _des(nombre: int) -> Array[De3D]:
	while _des_en_plus.size() < nombre - 1:
		var de: De3D = (preload("res://scenes/de/De3D.tscn")).instantiate() as De3D
		plateau.add_child(de)
		_des_en_plus.append(de)
	var res: Array[De3D] = [plateau.de]
	res.append_array(_des_en_plus.slice(0, nombre - 1))
	for de: De3D in res:
		de.distinguer(false)
	return res


## Les deux bruits du prochain lancer partent quand l’image les donne : le roulement, puis l’arrêt du premier dé.
func sonner_le_de() -> void:
	if not plateau.de.roule.is_connected(_son_roule):
		plateau.de.roule.connect(_son_roule, CONNECT_ONE_SHOT)
	if not plateau.de.frappe.is_connected(_son_de):
		plateau.de.frappe.connect(_son_de, CONNECT_ONE_SHOT)


func _debrancher_de() -> void:
	if plateau.de.roule.is_connected(_son_roule):
		plateau.de.roule.disconnect(_son_roule)
	for f: Callable in [_son_de, _phrase_de]:
		if f.is_valid() and plateau.de.frappe.is_connected(f):
			plateau.de.frappe.disconnect(f)
	_phrase_de = Callable()


# ---------------------------------------------------------------- déplacements

## Halte à la Station (ou à une attraction) en passant : on revient au plateau avant que le pion reparte, sinon ses sauts se jouent derrière l’étal.
func _quitter_la_halte() -> void:
	var halte: SceneAttraction = SceneAttraction.en_cours(get_tree())
	if halte != null:
		halte.fermer()
	var duel: SceneDuel = SceneDuel.en_cours(get_tree())
	if duel != null:
		duel.fermer()
	var proposition: SceneProposition = SceneProposition.en_cours(get_tree())
	if proposition != null:    # il a passé son chemin
		proposition.fermer()
	var etal: SceneStation = get_tree().get_first_node_in_group(SceneStation.GROUPE) as SceneStation
	if etal == null:
		return
	etal.fermer()
	await _attendre(StationVolet.DUREE * 2.0 + 0.1)


func _pas(evs: Array) -> void:
	var premier: Dictionary = evs[0]
	var jid: String = str(premier.get("joueurId", ""))
	var pion: Pion = _pion(jid)
	if pion == null:
		return
	await _quitter_la_halte()
	var d: DonneesPlateau = plateau.donnees
	var depart: String = str(premier.get("de", ""))
	if d.a_case(depart) and pion.case_id != depart:
		plateau.poser_sur_case(jid, depart)
		pion.position = d.position_case(depart) + Vector3(0, Plateau.HAUT_CASE, 0)
	plateau.retirer_de_case(jid)
	plateau.refermer_place()
	plateau.cacher_choix_route()
	plateau.actif_id = jid
	var positions: Array[Vector3] = []
	var lignes: Array[int] = []       # navette prise à chaque pas, 0 à pied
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
		lignes.append(d.navette_du_lien(cur, vers))
		cibles.append(vers)
		restants.append(int(ev.get("restants", 0)))
		cur = vers
	if positions.is_empty():
		return
	_annoncer_reprise(jid, depart, cibles[0])
	pion.afficher_compteur(restants[0] + 1)
	var premier_index: Array[int] = [0]    # `pas_fini` compte à partir du début de chaque marche
	var fin_pas: Callable = func(k: int, _p: Vector3) -> void:
		var index: int = premier_index[0] + k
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
			var cote: String = d.aiguillage_du_lien(cibles[index], cibles[index + 1])
			if cote != "":    # le Tournesol a choisi pour lui : pas de quoi payer l’autre route
				_route = Recit.route(d, cibles[index], cibles[index + 1])
				dire(Recit.tournesol_suivi(_pseudo(jid), cote), jid)
			elif _route != "" and Recit.au_bout(d, _route, cibles[index]):
				_route = ""
				dire(Recit.poursuit(_pseudo(jid)), jid)
			if cibles[index] == plateau.case_blink and restants[index] > 0:
				_blink_hors_de_prix(jid)
	if _pion_pas != null and is_instance_valid(_pion_pas) and _fin_pas.is_valid() and _pion_pas.pas_fini.is_connected(_fin_pas):
		_pion_pas.pas_fini.disconnect(_fin_pas)
	_pion_pas = pion
	_fin_pas = fin_pas
	pion.pas_fini.connect(fin_pas)
	while premier_index[0] < cibles.size():
		var i: int = premier_index[0]
		if lignes[i] != 0:
			await TrajetNavette.jouer(self, pion, lignes[i], cibles[i - 1] if i > 0 else depart, cibles[i])
			fin_pas.call(0, positions[i])
			premier_index[0] = i + 1
			continue
		var fin: int = i + 1
		while fin < cibles.size() and lignes[fin] == 0:
			fin += 1
		plateau.suivre_joueur(jid, true)
		var yaws: Array[float] = []
		for c: String in cibles.slice(i, fin):
			yaws.append(plateau.yaw_pour_case(c))
		plateau.camera.cadrer_course(positions.slice(i, fin), yaws)
		pion.parcourir(positions.slice(i, fin))
		await _attendre_signal(pion.parcours_fini, (fin - i) * Rythme.duree("saut_case") + MARGE_ATTENTE_S)
		premier_index[0] = fin
	plateau.suivre_joueur(jid, true)
	if pion.pas_fini.is_connected(fin_pas):
		pion.pas_fini.disconnect(fin_pas)
	_pion_pas = null
	_fin_pas = Callable()
	var derniere: String = cibles[cibles.size() - 1]
	if restants[restants.size() - 1] <= 0:
		plateau.poser_sur_case(jid, derniere)
		pion.masquer_compteur()
		pion.rebondir()
		(plateau.cases[derniere] as CasePlateau).arret()
		pion.afficher_pseudo(true)
		var type_arrivee: String = (plateau.cases[derniere] as CasePlateau).type_case    # bleue pendant le Jour de trêve
		_son_case(type_arrivee)
		plateau.replacer_toutes(true)
		plateau.camera.finir_course()
		await _attendre(Rythme.duree("arrivee_case"))
		# le serveur n’envoie rien quand il n’y a rien à perdre : sans phrase, on croirait à un oubli
		if type_arrivee == "rouge" and derniere != plateau.case_blink and int(plateau.joueur(jid).get("pieces", 0)) == 0:
			await _dire_et_attendre(Recit.rien_a_perdre(_pseudo(jid)), jid)
	else:
		plateau.camera.finir_course()
		pion.case_id = derniere     # pause (embranchement, Blink, Station) : il n’est que de passage sur la case
		plateau.faire_place(derniere)


## Le pion repart après un arrêt (embranchement, Station, Blink) : dire quelle route il prend.
func _annoncer_reprise(jid: String, depart: String, vers: String) -> void:
	var du_de: bool = _vient_du_de
	_vient_du_de = false
	_route = ""
	var carrefour: bool = plateau.donnees.suivants(depart).size() > 1
	if carrefour:
		_route = Recit.route(plateau.donnees, depart, vers)
		dire(Recit.repart(_pseudo(jid), plateau.donnees, depart, vers), jid)
	elif not du_de:
		dire(Recit.reprend(_pseudo(jid)), jid)


## Le Blink ne va qu’à qui peut le payer : dire pourquoi le pion passe tout droit.
func _blink_hors_de_prix(jid: String) -> void:
	var prix: int = etat.prix_blink_de(jid) if etat != null else 0
	var pieces: int = int(plateau.joueur(jid).get("pieces", 0))
	if prix > pieces:
		dire(Recit.blink_trop_cher(_pseudo(jid), prix, prix - pieces), jid)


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


## Déplacements forcés (un joueur, ou deux qui échangent leur place) : les pions rétrécissent ensemble, la caméra
## va voir l’arrivée, ils réapparaissent.
func _deplacement(evs: Array) -> void:
	var d: DonneesPlateau = plateau.donnees
	var trajets: Array[Dictionary] = []
	for e: Variant in evs:
		var jid: String = str((e as Dictionary).get("joueurId", ""))
		var chemin: Array = (e as Dictionary).get("chemin", [])
		var cible: String = str(chemin[-1]) if not chemin.is_empty() else ""
		if _pion(jid) == null or not d.a_case(cible):
			push_warning("Case ou joueur inconnu ignoré (deplacement) : %s %s" % [jid, cible])
			continue
		trajets.append({"id": jid, "cible": cible})
	if trajets.is_empty():
		return
	var duree: float = Rythme.duree("deplacement_force")
	dire(Recit.deplacement_force(evs, _noms(), d), str(trajets[0]["id"]) if trajets.size() == 1 else "")
	Sons.jouer("piege")
	for tr: Dictionary in trajets:
		var pion: Pion = _pion(tr["id"])
		plateau.retirer_de_case(tr["id"])
		_tween_sur(pion).tween_property(pion, "scale", Vector3.ONE * 0.05, 0.35).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_IN)
	await _attendre(0.45)
	for tr: Dictionary in trajets:
		var pion: Pion = _pion(tr["id"])
		plateau.poser_sur_case(tr["id"], tr["cible"])
		pion.position = d.position_case(tr["cible"]) + Vector3(0, Plateau.HAUT_CASE, 0)
	var vu: String = str(trajets[0]["id"])
	for tr: Dictionary in trajets:
		if str(tr["id"]) == plateau.actif_id:
			vu = str(tr["id"])
	plateau.camera.regler_yaw(plateau.yaw_pour_case(_pion(vu).case_id))
	plateau.camera.suivre(_pion(vu))
	await _attendre(duree * 0.4)
	plateau.replacer_toutes(true)
	for tr: Dictionary in trajets:
		_pion(tr["id"]).rebondir()
	await _attendre(maxf(duree * 0.6 - 0.45, 0.4))


# ---------------------------------------------------------------- pièces, Blink, objets

## Un gain, une perte, un transfert ou « tout le monde gagne » : une seule action, une seule phrase.
func _pieces(evs: Array) -> void:
	var texte: String = Recit.achats(evs, _noms()) if _est_achat(evs) else Recit.pieces(evs, _noms(), etat != null and etat.crepuscule)
	var totaux: Dictionary = {}
	for e: Variant in evs:
		var ev: Dictionary = e
		if Regroupement.type_de(ev) == "pieces":
			_compter(ev)
			var jid: String = str(ev.get("joueurId", ""))
			totaux[jid] = int(totaux.get(jid, 0)) + int(ev.get("delta", 0))
	var duree: float = _temps_effet(texte)
	_garder_un_sujet(totaux.keys())
	var etal: SceneStation = get_tree().get_first_node_in_group(SceneStation.GROUPE) as SceneStation
	if etal != null and _est_achat(evs):
		etal.livrer(evs.filter(func(e: Dictionary) -> bool: return Regroupement.type_de(e) == "objet_gagne").size())
	var bilan: int = 0
	for jid: String in totaux.keys():
		var delta: int = totaux[jid]
		bilan += delta
		if delta != 0:
			plateau.interface.etiquettes.bulle(jid, delta, ARGENT if delta > 0 else SAUMON, duree)
			# en volume pour un ou deux joueurs ; au-delà, les bulles et les cartes suffisent
			if _pion(jid) != null and totaux.size() <= 2 and etal == null and not _coule(evs):
				_effet(EffetPieces.lancer(plateau, _pion(jid), delta, deg_to_rad(plateau.camera.yaw_courant_deg())))
	plateau.interface.cartes.afficher(plateau.joueurs, plateau.actif_id)
	MomentsClairiere.couler(self, evs)
	dire(texte)
	Sons.jouer("achat_objet" if _est_achat(evs) else ("case_bleue" if bilan >= 0 else "case_rouge"))
	await _attendre(duree)


## Des gains ne s’annoncent jamais sur une image vide : si l’on ne voit ni le joueur dont c’est le tour ni aucun de ceux que
## cela concerne (fin d’un événement du plateau), la caméra revient sur eux.
func _garder_un_sujet(ids: Array) -> void:
	if ids.is_empty() or not plateau.camera.current:    # la Station et le podium ont leur propre caméra
		return
	for jid: Variant in ids + [plateau.actif_id]:
		var pion: Pion = _pion(str(jid))
		if pion != null and pion.visible and Cadrage.visible(plateau, pion.position + Vector3(0, 0.8, 0)):
			return
	Cadrage.joueurs(plateau, ids)


## Vrai si ces pièces perdues vont dans la Citerne : ce sont elles qu’on voit partir, pas une seconde gerbe autour du pion.
func _coule(evs: Array) -> bool:
	return evs.any(func(e: Variant) -> bool: return Regroupement.type_de(e) == "citerne")


func _est_achat(evs: Array) -> bool:
	return Regroupement.raison(evs[0] as Dictionary) == "Station" and evs.size() > 1


func _blink_achete(evs: Array) -> void:
	var proposition: SceneProposition = SceneProposition.en_cours(get_tree())
	if proposition != null:    # il a dit oui : la cérémonie prend la suite
		proposition.fermer()
	var s: SceneAchatBlink = SCENE_ACHAT.instantiate() as SceneAchatBlink
	plateau.add_child(s)
	s.add_to_group(GROUPE_SCENES)
	var ev: Dictionary = (evs[0] as Dictionary).duplicate()
	var jid: String = str(ev.get("joueurId", ""))
	var prix: int = int(ev.get("prix", etat.prix_blink_de(jid) if etat != null else 0))
	ev["prix"] = prix
	dire(Recit.achat_blink(_pseudo(jid), prix), jid)
	for e: Variant in evs:
		if Regroupement.type_de(e) == "pieces":
			_compter(e as Dictionary)
	var g: int = _generation
	await s.jouer(plateau, ev)
	await _garde(g)
	s.queue_free()


## Vol : l’événement et sa scène arrivent dans le même groupe ; seuls, la scène suivante prend le relais.
func _blink_vole(evs: Array) -> void:
	_vol_en_attente = evs[0]
	for e: Variant in evs:
		if Regroupement.type_de(e) == "scene":
			await _scene(e as Dictionary)
			return


func _blink_deplace(ev: Dictionary) -> void:
	var d: DonneesPlateau = plateau.donnees
	var vers: String = str(ev.get("vers", ""))
	if not d.a_case(vers):
		push_warning("Case inconnue ignorée (blink_deplace) : %s" % vers)
		return
	var marque: Node3D = plateau.marqueur_blink()
	# après un achat, l’œil est entré dans le pion : un autre apparaît ailleurs (sinon on croirait que l’acheteur le perd)
	var nouveau: bool = not marque.visible
	var b: Vector3 = d.position_case(vers) + Vector3(0, Plateau.HAUT_CASE, 0)
	var a: Vector3 = b if nouveau else marque.position
	marque.visible = true
	var dist: float = a.distance_to(b)
	var duree: float = Rythme.duree("blink_deplace")
	var duree_vol: float = duree * 0.65
	dire(Recit.blink_deplace(d, vers, nouveau))
	Sons.jouer("blink_apparait")
	var t: Tween = _tween_sur(marque)
	if nouveau:
		plateau.camera.regler_yaw(plateau.yaw_pour_case(vers))
		plateau.camera.regarder(b, 20.0)
		plateau.camera.zoom(20.0, plateau.camera.elevation_suivi_deg)
		# la caméra arrive d’abord, l’œil éclot ensuite
		marque.position = b
		marque.scale = Vector3.ONE * 0.3
		marque.visible = false
		t.tween_interval(duree * 0.4)
		t.tween_callback(marque.show)
		t.tween_property(marque, "scale", Vector3.ONE, duree * 0.2).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	else:
		plateau.camera.regarder((a + b) * 0.5, clampf(14.0 + dist * 0.45, 14.0, 60.0))
		t.tween_method(func(u: float) -> void: marque.position = Navettes.point_courbe(a, b, 3.0 + dist * 0.18, u), 0.0, 1.0, duree * 0.65).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN_OUT)
		await _attendre(duree * 0.3)
		# l’œil se pose vu comme en jeu, de l’angle de sa case : de l’autre bout de la carte, le Tournesol cachait la case d’à côté
		plateau.camera.regler_yaw(plateau.yaw_pour_case(vers))
		plateau.camera.regarder(b, 20.0)
		plateau.camera.zoom(20.0, plateau.camera.elevation_suivi_deg)
		duree_vol = duree * 0.35
	await _attendre(duree_vol)
	plateau.placer_blink(vers)
	# on reste sur la nouvelle place le temps de la reconnaître, puis on revient au joueur
	await _attendre(duree * 0.35)
	plateau.suivre_joueur(plateau.actif_id)


func _objet_utilise(evs: Array) -> void:
	var jid: String = str((evs[0] as Dictionary).get("joueurId", ""))
	var pion: Pion = _pion(jid)
	Sons.jouer("objet_utilise")
	if pion != null:
		pion.rebondir()
	var texte: String = Recit.typo(str((evs[0] as Dictionary).get("effet", "")))
	if texte == "":
		texte = "%s utilise un objet." % _pseudo(jid)
	dire(texte, jid)
	await _attendre(_temps_effet(texte))


func _objet_gagne(ev: Dictionary) -> void:
	var jid: String = str(ev.get("joueurId", ""))
	var pion: Pion = _pion(jid)
	Sons.jouer("achat_objet")
	var texte: String = Recit.objet_gagne(_pseudo(jid), str(ev.get("source", "")))
	dire(texte, jid)
	if pion != null:
		var coffre: Node3D = OutilsMesh.modele_centre("res://assets/tiers/kenney/platformer-kit/chest.glb", true, 3.0)
		plateau.add_child(coffre)
		_effet(coffre)
		# à côté du pion, pas au-dessus : la place du pseudo et du dé reste libre
		var yaw: float = deg_to_rad(plateau.camera.yaw_courant_deg())
		coffre.position = pion.position + Vector3(cos(yaw), 0, -sin(yaw)) * 1.7 + Vector3(0, 0.5, 0)
		coffre.rotation.y = yaw
		coffre.scale = Vector3.ONE * 0.01
		var t: Tween = _tween_sur(coffre)
		t.tween_property(coffre, "scale", Vector3.ONE * 2.2, 0.35).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
		t.tween_interval(maxf(Rythme.duree("effet_case") - 0.9, 0.2))
		t.tween_property(coffre, "scale", Vector3.ONE * 0.01, 0.3).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_IN)
		t.tween_callback(coffre.queue_free)
	await _attendre(_temps_effet(texte))


## Événement Chaos : toute la scène (`SceneChaos`), jusqu’au sort qui frappe. Ses effets (pièces, déplacements) suivent, chacun
## avec sa phrase.
func _chaos(evs: Array) -> void:
	var ev: Dictionary = evs[0]
	var jid: String = str(ev.get("joueurId", ""))
	await _quitter_la_halte()
	var s: SceneChaos = SceneChaos.new()
	plateau.add_child(s)
	s.add_to_group(GROUPE_SCENES)
	s.voix_attendue.connect(commence.emit.bind(Regroupement.identifiants(evs)))
	s.frappe.connect(dire.bind(Recit.typo(str(ev.get("description", ""))), jid))
	var g: int = _generation
	_nb_chaos += 1
	await s.jouer(plateau, ev.merged({"courte": _nb_chaos > CHAOS_EN_ENTIER}, true))
	await _garde(g)
	s.queue_free()
	if plateau.pions.has(plateau.actif_id):
		plateau.suivre_joueur(plateau.actif_id)


## Légende d’une notion du jeu : le serveur a prévu `dureeMs` pour la lire.
func _notion(ev: Dictionary) -> void:
	var texte: String = Recit.typo(str(ev.get("texte", "")))
	if texte == "":
		return
	# « Un objet se joue au début de ton tour » arrive après l’achat : sur l’étal, le cadre cacherait les objets
	if str(ev.get("notion", "")) == "objets":
		await _quitter_la_halte()
	var duree: float = float(ev.get("dureeMs", 4000)) / 1000.0
	plateau.interface.titre_scene("Bon à savoir" if bool(ev.get("premiere", true)) else "Rappel", texte, TURQUOISE, duree)
	await _attendre(duree)


func _message(evs: Array) -> void:
	var texte: String = str((evs[0] as Dictionary).get("texte", ""))
	var re: RegEx = RegEx.new()
	re.compile("^Tour (\\d+) sur (\\d+)(?:[ \\x{00A0}]: la navette (\\d+) est ouverte)?")
	var m: RegExMatch = re.search(texte)
	if m != null:
		await _debut_de_manche(int(m.get_string(1)), int(m.get_string(2)), int(m.get_string(3)) if m.get_string(3) != "" else plateau.navette_ouverte, evs.slice(1))
		return
	if evs.size() > 1:
		await _pieces(evs.slice(1))    # « Léa glisse sur une peau de banane et perd 5 pièces. » dit déjà tout
		return
	if texte.begins_with("Rien à ta portée") and _pion(plateau.actif_id) != null:    # écrit pour le téléphone : à la télé, on dit qui et où
		await _dire_et_attendre(Recit.rien_a_portee(_pseudo(plateau.actif_id), plateau.donnees.type_case(_pion(plateau.actif_id).case_id)), plateau.actif_id)
		return
	if texte.contains("est en prison et passe son tour"):
		await _tour_saute(texte)
		return
	await _dire_et_attendre(Recit.typo(texte))


## Le prisonnier passe son tour : on va le voir derrière ses barreaux, puis la cage s’envole. Le message ne porte que son pseudo.
func _tour_saute(texte: String) -> void:
	for jid: String in plateau.pions:
		if texte.begins_with(_pseudo(jid) + " ") and Cage.de(plateau.pions[jid]) != null:
			Cadrage.joueurs(plateau, [jid])
			await _attendre(0.5)
			(plateau.pions[jid] as Pion).encaisser()
			await _dire_et_attendre(Recit.typo(texte), jid)
			Cage.regler(plateau.pions[jid], false, true)
			await _attendre(0.6)
			return
	await _dire_et_attendre(Recit.typo(texte))


## Début de manche, dans l’ordre où on en a besoin : le numéro du tour et la route qu’ouvre le Tournesol, les navettes ouvertes
## (la caméra passe de l’une à l’autre), puis où est le Blink.
func _debut_de_manche(n: int, total: int, navette: int, fleurs: Array = []) -> void:
	var duree: float = Rythme.duree("debut_tour")
	var titre: String = "Tour %d sur %d" % [n, total]
	plateau.interface.afficher_tour(n, total)
	plateau.interface.montrer_scores(true)    # cachés pendant l’ordre de passage
	plateau.afficher_navette_ouverte(navette)
	Sons.jouer("annonce_tour")
	if not fleurs.is_empty():
		duree -= await MomentsClairiere.fleur_du_tour(self, fleurs[0] as Dictionary, titre)
	dire(Recit.blink_en_place(plateau.donnees, plateau.case_blink, etat.prix_blink if etat != null and n <= 1 else 0))
	var navettes: String = Recit.navettes_ouvertes(plateau.donnees)
	if not fleurs.is_empty() and navettes != "":
		var lecture: float = minf(Rythme.lecture(navettes) + 0.4, duree * 0.62)
		plateau.interface.titre_scene(titre, navettes, TURQUOISE, lecture)
		_survoler_les_navettes(duree, lecture)
	else:
		plateau.interface.titre_scene(titre, navettes, TURQUOISE, duree * 0.45)
		plateau.survoler_quartiers(duree)
	await _attendre_signal(plateau.camera.survol_fini, duree + MARGE_ATTENTE_S)
	plateau.cacher_titre_si_besoin()


## Les vaisseaux à quai pendant qu’on lit leur nom, puis le Blink pendant que la carte vedette dit où il est.
func _survoler_les_navettes(duree: float, lecture: float) -> void:
	var d: DonneesPlateau = plateau.donnees
	var points: Array[Vector3] = []
	var yaws: Array[float] = []
	for k: int in d.navettes_ouvertes:
		points.append(plateau.navettes.poste(plateau.navettes.quai_depart(k)))
		yaws.append(float(Plateau.YAW_QUARTIER.get(d.quai(k, "quaiDepart"), 0.0)))
	var pas: float = lecture / maxf(points.size(), 1)
	if d.a_case(plateau.case_blink):
		# le Blink compte pour tout le temps qui reste
		for i: int in range(maxi(roundi((duree - lecture) / pas), 1)):
			points.append(d.position_case(plateau.case_blink))
			yaws.append(plateau.yaw_pour_case(plateau.case_blink))
	plateau.camera.survoler(points, duree, yaws, 25.0, 46.0)


func _scene(ev: Dictionary) -> void:
	var nom: String = str(ev.get("nom", ""))
	var donnees: Dictionary = ev.get("donnees", {}) if typeof(ev.get("donnees", {})) == TYPE_DICTIONARY else {}
	var duree: float = minf(float(ev.get("dureeMs", 3000)) / 1000.0, Rythme.duree("scene_max"))
	match nom:
		"vol_blink":
			var s: SceneVolBlink = SCENE_VOL.instantiate() as SceneVolBlink
			plateau.add_child(s)
			s.add_to_group(GROUPE_SCENES)
			var params: Dictionary = donnees.duplicate()
			if params.is_empty() and not _vol_en_attente.is_empty():
				params = {"voleurId": _vol_en_attente.get("voleurId"), "victimeId": _vol_en_attente.get("victimeId")}
			_vol_en_attente = {}
			var g: int = _generation
			await s.jouer(plateau, params)
			await _garde(g)
			s.queue_free()
		"echange_pieces":
			await _echange_pieces(donnees, minf(duree, 4.0))
		"visite_plateau":
			# pas de plafond `scene_max` ici : chaque partie dure `visite_partie` (9 s) d’après le serveur
			var d_visite: float = float(ev.get("dureeMs", 9000)) / 1000.0
			Sons.musique("musique_plateau")    # l’état « visite » n’est appliqué qu’après ces événements : la musique part avec eux
			Sons.ambiance("ambiance_plateau")
			await VisitePlateau.jouer(plateau, int(donnees.get("partie", 1)), d_visite, func() -> bool: return etat == null or etat.phase_recue in ["", "introduction"])
		_:
			pass    # blink_filant, tirage… : écrans Next


func _echange_pieces(donnees: Dictionary, duree: float) -> void:
	var a: String = str(donnees.get("joueurId", ""))
	var b: String = str(donnees.get("autreId", ""))
	plateau.interface.titre_scene("Échange de pièces", Recit.echange(_pseudo(a), _pseudo(b), int(donnees.get("plafond", 0))), ROSE, duree)
	Sons.jouer("case_chaos")
	await _attendre(duree)
