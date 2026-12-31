class_name Partie
extends Node
## Colle tout le jeu : reçoit l’état et les événements (du pont ou d’une démo), les confie
## à `EtatPlateau`, `LecteurEvenements` et `AnimateurPlateau`, et renvoie `fini` au serveur.
##
## Règle d’or : un `etat` reçu pendant qu’un lot se joue est mis de côté et appliqué quand la
## file est vide (le serveur publie la position d’arrivée avant que la télé ait fini de jouer
## les sauts). Un `etat` reçu au repos est appliqué après un court délai, pour laisser passer
## les événements qui le suivent immédiatement.
##
## Tant que le plateau n’est pas entièrement construit (il se bâtit en tâche de fond pendant le
## lobby), un état de partie et les lots d’événements sont retenus : rien ne se joue avant, et
## `fini` n’est donc envoyé qu’après coup. Le lancement force la fin de la construction.
##
## L’état dit aussi sur quel plateau on joue (`plateau.id`) : dès qu’il change, au lobby ou parce que la télé est rechargée en
## pleine partie, on passe à celui-là. Un état sans identifiant (serveur plus ancien) garde le plateau en place.

signal etat_applique

const DELAI_REPOS_S: float = 0.25
const SCENE_STATION: PackedScene = preload("res://scenes/scenes_speciales/Station.tscn")

var plateau: Plateau
var etat: EtatPlateau = EtatPlateau.new()
var lecteur: LecteurEvenements
var animateur: AnimateurPlateau
var envoyer_fini: bool = true

var _en_attente: Dictionary = {}
var _etat_retenu: Dictionary = {}     # état de partie reçu avant la fin du plateau
var _lots_retenus: Array = []          # lots d’événements reçus avant la fin du plateau
var _delai: Timer
var _station: SceneStation
var _podium: ScenePodium
var _filants: SceneFilants
var _roue: SceneRoue
## Heure du dernier état reçu (`maintenantServeur`, ms) et instant de sa réception (`Time.get_ticks_msec`).
var _heure_recue: float = -1.0
var _recu_a: int = 0
var _premier_recalage: bool = true
## Ce qui est montré dans la Clairière, pour ne refaire que ce qui change.
var _cote: String = ""
var _pousses: Array = []


func demarrer(p: Plateau) -> void:
	plateau = p
	lecteur = LecteurEvenements.new()
	lecteur.name = "Lecteur"
	add_child(lecteur)
	animateur = AnimateurPlateau.new()
	animateur.name = "Animateur"
	animateur.plateau = p
	animateur.etat = etat
	add_child(animateur)
	lecteur.animateur = animateur
	lecteur.lot_joue.connect(_sur_lot_joue)
	lecteur.file_vide.connect(_sur_file_vide)
	lecteur.anomalie.connect(_sur_anomalie)
	animateur.commence.connect(_sur_commence)
	plateau.construit.connect(_sur_plateau_complet)
	plateau.chantier.connect(_sur_chantier)
	etat.joueurs_changes.connect(_creer_joueurs)
	etat.recale.connect(_recaler_vue)
	_delai = Timer.new()
	_delai.one_shot = true
	_delai.timeout.connect(_sur_delai)
	add_child(_delai)


func brancher_pont() -> void:
	Pont.etat_recu.connect(recevoir_etat)
	Pont.evenements_recus.connect(recevoir_evenements)
	Pont.config_recue.connect(_sur_config)
	AccueilMiniJeu.brancher(self)


func _sur_config(d: Dictionary) -> void:
	ZoneEcran.telephone = bool(d.get("telephone", false))


func recevoir_etat(d: Dictionary) -> void:
	var phase_recue: String = str(d.get("phase", etat.phase))
	etat.phase_recue = phase_recue
	etat.lire_ordre(d)
	var heure: float = float(d.get("maintenantServeur", 0.0))
	if heure != _heure_recue:    # le même état renvoyé garde son heure d’arrivée
		_heure_recue = heure
		_recu_a = Time.get_ticks_msec()
	if phase_recue != etat.phase:
		plateau.quai.afficher_phase(phase_recue)
	var pl: Variant = d.get("plateau")
	if typeof(pl) == TYPE_DICTIONARY:
		plateau.changer_plateau(str((pl as Dictionary).get("id", "")))
	if phase_recue == "lobby":
		_etat_retenu = {}         # retour au lobby : un état de partie retenu n’a plus lieu d’être
	elif not plateau.complet:
		_etat_retenu = d          # appliqué dès que le plateau est prêt
		return
	_appliquer_etat_recu(d)


func _appliquer_etat_recu(d: Dictionary) -> void:
	if not etat.recu:
		etat.appliquer(_a_l_heure(d))         # premier état : on construit tout de suite
		return
	_en_attente = d
	if lecteur.occupe():
		return                    # appliqué à la fin de la file
	_delai.start(DELAI_REPOS_S)


func recevoir_evenements(lot: Array) -> void:
	if not plateau.complet:
		_lots_retenus.append(lot)
		return
	_delai.stop()
	lecteur.recevoir_lot(lot)


## On passe à un autre plateau : ce qui se jouait et l’état mis de côté parlaient de l’ancien. Tout sera reposé d’un coup, comme au
## premier état.
func _sur_chantier() -> void:
	lecteur.abandonner()
	_delai.stop()
	_en_attente = {}
	_etat_retenu = {}
	_cote = ""
	_pousses = []
	_premier_recalage = true
	plateau.interface.citerne.ardoise = null


## Le plateau vient d’être terminé : on rejoue, dans l’ordre, l’état puis les lots retenus.
func _sur_plateau_complet() -> void:
	if not _etat_retenu.is_empty():
		var d: Dictionary = _etat_retenu
		_etat_retenu = {}
		_appliquer_etat_recu(d)
	var lots: Array = _lots_retenus
	_lots_retenus = []
	for lot: Variant in lots:
		recevoir_evenements(lot as Array)
	if envoyer_fini:    # dans la page : ce qui figerait l’image en pleine partie se prépare pendant le lobby
		await Prechauffage.matieres_rares(plateau)
		if is_instance_valid(plateau):
			SceneRoue.prechauffer(plateau)


func _sur_anomalie(message: String) -> void:
	if envoyer_fini:
		Pont.envoyer("erreur", {"message": message})


func _sur_delai() -> void:
	if lecteur.occupe():
		return
	_appliquer_en_attente()


func _sur_file_vide() -> void:
	if not _en_attente.is_empty():
		_delai.start(0.05)        # laisse une rafale de lots proches se suivre


func _appliquer_en_attente() -> void:
	if _en_attente.is_empty():
		return
	var d: Dictionary = _en_attente
	_en_attente = {}
	etat.appliquer(_a_l_heure(d))


## Un état appliqué après coup (plateau en construction, file d’événements) porte une heure passée : on lui ajoute le temps
## écoulé depuis sa réception, sinon les comptes à rebours et la remise des Blinks filants prendraient du retard.
func _a_l_heure(d: Dictionary) -> Dictionary:
	if not d.has("maintenantServeur") or d.get("pause", null) != null:
		return d
	var copie: Dictionary = d.duplicate()
	copie["maintenantServeur"] = float(d["maintenantServeur"]) + Time.get_ticks_msec() - _recu_a
	return copie


func _sur_lot_joue(ids: PackedStringArray) -> void:
	if envoyer_fini:
		Pont.envoyer("fini", {"ids": Array(ids)})


## Ces événements commencent à l’écran : la page dit leur voix maintenant, pas quand elle les a reçus.
func _sur_commence(ids: PackedStringArray) -> void:
	if envoyer_fini and not ids.is_empty():
		Pont.envoyer("joue", {"ids": Array(ids)})


# ---------------------------------------------------------------- recalage de la vue

func _creer_joueurs() -> void:
	plateau.creer_joueurs(etat.liste_joueurs())


func _recaler_vue() -> void:
	_podium_ui(_premier_recalage)
	MarquesEvenement.actualiser(plateau, etat.evenement)
	if etat.nouveautes != plateau.donnees.nouveautes:    # dès le lobby : le plateau se construit déjà avec ses cases fermées
		plateau.montrer_nouveautes(etat.nouveautes)
	if etat.phase == "lobby":
		plateau.quai.actualiser(etat.liste_joueurs(), etat.capitaine_id)
		_musique()
		etat_applique.emit()
		return
	plateau.interface.afficher_tour(etat.tour, etat.tours_total)
	plateau.interface.prix_blink.afficher(etat.prix_blink, not _premier_recalage)
	plateau.afficher_navette_ouverte(etat.navette_ouverte)
	plateau.placer_blink(etat.case_blink)
	_recaler_clairiere()
	for jid: String in etat.ids:
		var m: Dictionary = etat.joueurs[jid]
		var c: Dictionary = plateau.joueur(jid)
		if c.is_empty():
			continue
		c["pieces"] = int(m["pieces"])
		c["blinks"] = int(m["blinks"])
		var pion: Pion = plateau.pions.get(jid) as Pion
		if pion == null:
			continue
		var absent: bool = not bool(m.get("connecte", true))
		if pion.en_orbite != absent:    # téléphone déconnecté : le pion s’efface à 40 %, il ne quitte jamais le plateau
			pion.afficher_orbite(absent)
			pion.regler_opacite(0.4 if absent else 1.0)
		Cage.regler(pion, bool(m["prison"]), not _premier_recalage)
		var cid: String = str(m["position"])
		if cid != "" and not plateau.donnees.a_case(cid):
			push_warning("Case inconnue dans l’état : %s (pion laissé à sa place)" % cid)
			continue
		pion.visible = cid != ""
		if pion.visible and pion.case_id != cid:
			plateau.poser_sur_case(jid, cid)
		elif pion.visible and not (plateau.ids_sur_case(cid).has(jid)):
			plateau.poser_sur_case(jid, cid)
	plateau.actif_id = etat.actif_id
	for jid: String in plateau.pions.keys():
		var pn: Pion = plateau.pions[jid]
		pn.afficher_pseudo(true, jid != etat.actif_id)
		if jid != etat.actif_id or etat.pas_restants <= 0:
			pn.masquer_compteur()
	if etat.actif_id != "" and plateau.pions.has(etat.actif_id):
		plateau.suivre_joueur(etat.actif_id)
	elif etat.phase == "ordre_passage":
		Cadrage.rangee_de_depart(plateau)
	elif _premier_recalage and etat.tour <= 1 and not plateau.vue_imposee():
		plateau.cadrer_depart()
	plateau.replacer_toutes(not _premier_recalage)
	plateau.interface.montrer_scores(etat.phase not in ["introduction", "ordre_passage"])
	plateau.interface.cartes.ordonner(etat.ordre_ids)
	plateau.interface.cartes.afficher(plateau.joueurs, etat.actif_id)
	if _premier_recalage:
		plateau.camera.snap()
		_premier_recalage = false
	_etape_ui()
	_musique()
	etat_applique.emit()


## Le podium s’ouvre à la fin de la partie et se ferme quand une autre commence. `deja_vu` : la télé vient d’être
## rechargée sur le podium, on ne rejoue pas la révélation.
func _podium_ui(deja_vu: bool) -> void:
	if etat.phase == "podium" and not etat.fin.is_empty():
		if _podium == null or not is_instance_valid(_podium):
			_podium = ScenePodium.new()
			_podium.album = etat.album
			plateau.add_child(_podium)
			_podium.ouvrir(plateau, etat.fin, deja_vu, _filants != null)
	elif _podium != null and is_instance_valid(_podium):
		_podium.fermer()
		_podium = null
	_filants_ui()
	_roue_ui()


## La roue des mini-jeux, au milieu du plateau, le temps de « transition_mini_jeu ». Une télé rechargée après coup voit tout de
## suite le jeu tiré : la scène se cale sur l’heure d’arrêt donnée par le serveur.
func _roue_ui() -> void:
	if not is_instance_valid(_roue):
		_roue = null
	if etat.phase == "transition_mini_jeu":
		var arret: Variant = etat.roue.get("arretA")
		var reste: float = (float(arret) - etat.maintenant) / 1000.0 if arret != null else -INF
		if _roue == null:
			_roue = SceneRoue.new()
			plateau.add_child(_roue)
			_roue.ouvrir(plateau, etat.roue, etat.numero_clin, reste, etat.en_pause)
		else:
			_roue.actualiser(reste, etat.en_pause)
	elif _roue != null:
		_roue.fermer()
		_roue = null


## La remise des Blinks filants, juste avant le podium et au même endroit. Une télé rechargée au milieu retombe sur le bon prix :
## la scène se cale sur la fin de la phase.
func _filants_ui() -> void:
	if not is_instance_valid(_filants):    # libérée avec le plateau : on ne parle jamais à une scène disparue
		_filants = null
	if etat.phase == "bonus_fin" and not etat.fin.is_empty():
		var reste: float = maxf((etat.phase_fin_a - etat.maintenant) / 1000.0, 0.0) if etat.phase_fin_a >= 0.0 else -1.0
		if _filants == null:
			_filants = SceneFilants.new()
			plateau.add_child(_filants)
			_filants.ouvrir(plateau, etat.fin, reste, etat.en_pause)
		else:
			_filants.actualiser(reste, etat.en_pause)
	elif _filants != null:
		_filants.fermer(etat.phase == "podium")
		_filants = null


## Interface pilotée par l’étape en cours : flèches de route, Station ouverte, et ce que la table attend.
## Ces phrases restent affichées tant que le joueur n’a pas décidé. Aucun compte à rebours : personne n’est pressé.
func _etape_ui() -> void:
	var actif: Pion = plateau.pions.get(etat.actif_id) as Pion
	var pseudo: String = str(plateau.joueur(etat.actif_id).get("pseudo", ""))
	if etat.etape == "choix" and actif != null:
		animateur.dire(Recit.va_lancer(pseudo) + Recit.rappel_evenement(etat.evenement, etat.actif_id), etat.actif_id)
	if etat.phase == "annonce_tour" and str(etat.evenement.get("etape", "")) == "choix":
		animateur.dire(Recit.choix_evenement(etat.evenement))
	if etat.etape == "route" and actif != null:
		var suites: PackedStringArray = _suites_ouvertes(actif.case_id)
		plateau.montrer_choix_route(actif.case_id, suites)
		Cadrage.carrefour(plateau, actif)
		if etat.tournesol != "" and plateau.donnees.type_case(actif.case_id) == "citerne" and suites.size() > 1:
			_prix_du_tournesol(actif.case_id, suites)
			animateur.dire(Recit.choix_tournesol(pseudo, etat.tournesol_prix), etat.actif_id)
		else:
			animateur.dire(Recit.choix_route(pseudo, plateau.donnees, actif.case_id, suites), etat.actif_id)
	else:
		plateau.cacher_choix_route()
	if etat.etape == "station" and actif != null:
		if _station == null or not is_instance_valid(_station):
			_station = SCENE_STATION.instantiate() as SceneStation
			plateau.add_child(_station)
			_station.ouvrir(plateau, etat.station, plateau.joueur(etat.actif_id))
			animateur.dire(Recit.choisit(pseudo), etat.actif_id)
		else:
			_station.actualiser(etat.station)
	elif _station != null and is_instance_valid(_station):
		_station.fermer()
		_station = null
	_attraction_ui(pseudo)
	_duel_ui()
	if etat.etape == "halte" and actif != null:    # une ligne, rien ne bouge : s’il passe, le pion repart aussitôt
		animateur.dire(Recit.halte(pseudo, etat.halte), etat.actif_id)
	_blink_ui(actif, pseudo)


## Le Blink proposé : gros plan, prix, « Achète ? », tant que le joueur n’a pas répondu.
func _blink_ui(actif: Pion, pseudo: String) -> void:
	var scene: SceneProposition = SceneProposition.en_cours(get_tree())
	if etat.etape != "blink" or etat.blink_propose.is_empty() or actif == null:
		if scene != null:
			scene.fermer()
		if etat.etape == "blink" and actif != null:
			actif.masquer_compteur()    # il cacherait l’œil qu’il vient de prendre ; il revient au pas suivant
		return
	var prix: int = int(etat.blink_propose.get("prix", etat.prix_blink_de(etat.actif_id)))
	if scene == null or scene.joueur_id != etat.actif_id:
		if scene != null:
			scene.fermer()
		scene = SceneProposition.new()
		plateau.add_child(scene)
		scene.ouvrir(plateau, etat.actif_id, prix, etat.prix_blink)
	else:
		scene.cadrer()
	animateur.dire(Recit.blink_propose(pseudo, prix), etat.actif_id)


## Les routes que le joueur peut prendre. Le Tournesol ne se paie pas avant son palier : seule sa route ouverte compte.
func _suites_ouvertes(case_id: String) -> PackedStringArray:
	var d: DonneesPlateau = plateau.donnees
	var suites: PackedStringArray = d.suivants_ouverts(case_id, etat.navette_ouverte if etat.active("navettes", d) else 0)
	if etat.tournesol == "" or etat.active(Evolution.palier_tournesol(d), d):
		return suites
	var res: PackedStringArray = PackedStringArray()
	for s: String in suites:
		if d.aiguillage_du_lien(case_id, s) in ["", etat.tournesol]:
			res.append(s)
	return res


## Le choix d’une attraction, tant que l’étape dure ; il se rouvre tel quel si la télé est rechargée au milieu.
func _attraction_ui(pseudo: String) -> void:
	var scene: SceneAttraction = SceneAttraction.en_cours(get_tree())
	if etat.etape != "attraction" or etat.attraction.is_empty():
		if scene != null:
			scene.fermer()
		return
	SceneAttraction.accompagner(plateau, str(etat.attraction.get("id", "")), etat.actif_id)
	var question: bool = etat.attend(etat.actif_id, etat.attraction.get("finA"))    # sinon : arrivée, ou effet d’une réponse en cours
	if scene != null and (scene.id != str(etat.attraction.get("id", "")) or question and not is_instance_valid(scene.panneau)):
		scene.fermer()
		scene = null
	if not question:
		return
	if scene == null:
		scene = SceneAttraction.new()
		plateau.add_child(scene)
		scene.ouvrir(plateau, etat.attraction)
	else:
		scene.actualiser(etat.attraction, question)
	var c: Variant = etat.attraction.get("cueillette")
	animateur.dire(Recit.choix_attraction(pseudo, scene.id, int((c as Dictionary).get("panier", 0)) if typeof(c) == TYPE_DICTIONARY else 0), etat.actif_id)


## Le duel en cours : les deux pions face à face, et qui a déjà lancé.
func _duel_ui() -> void:
	if etat.etape != "duel" or etat.duel.is_empty():
		var fini: SceneDuel = SceneDuel.en_cours(get_tree())
		if fini != null:
			fini.fermer()
		return
	var a: String = str(etat.duel.get("attaquantId", ""))
	var b: String = str(etat.duel.get("defenseurId", ""))
	var scene: SceneDuel = SceneDuel.obtenir(plateau, a, b, int(etat.duel.get("mise", 0)))
	if scene == null:
		return
	scene.actualiser(etat.duel)
	animateur.dire(Recit.duel_attente(str(plateau.joueur(a).get("pseudo", "")), str(plateau.joueur(b).get("pseudo", "")), SceneDuel.ont_lance(etat.duel, plateau)))


## Dans la Clairière, une des deux routes est ouverte et l’autre se paie : son panneau porte le prix.
func _prix_du_tournesol(case_id: String, suites: PackedStringArray) -> void:
	var d: DonneesPlateau = plateau.donnees
	for f: Dictionary in plateau.fleches.panneaux:
		for s: String in suites:
			var cote: String = d.aiguillage_du_lien(case_id, s)
			if cote != "" and cote != etat.tournesol and str(f["texte"]) == Recit.route(d, case_id, s):
				f["prix"] = etat.tournesol_prix


## Tournesol, Citerne, Pousses et soir, tels que l’état les donne, sans animation : au premier état (télé rechargée), puis à
## chaque retour au calme. Rien ne bouge si rien n’a changé.
func _recaler_clairiere() -> void:
	if etat.tournesol != "" and etat.tournesol != _cote:
		_cote = etat.tournesol
		plateau.tourner_tournesol(_cote, 0.0 if _premier_recalage else 0.6)
	var bassin: Node3D = plateau.ancre_attraction("citerne")
	plateau.interface.citerne.ardoise = bassin.find_child("Nombre", true, false) as Label3D if bassin != null else null
	plateau.interface.citerne.afficher(etat.citerne, false)
	if etat.citerne >= 0:
		plateau.afficher_citerne(etat.citerne, false)
	if etat.pousses != _pousses:
		_pousses = etat.pousses.duplicate(true)
		plateau.poser_pousses(_pousses, not _premier_recalage)
	if etat.crepuscule != plateau.fait_soir():
		plateau.crepuscule(etat.crepuscule, 0.0)
	plateau.interface.afficher_double(etat.crepuscule)


func _musique() -> void:
	if SceneRoulette.en_cours(get_tree()) != null or ScenePomme.en_cours(get_tree()) != null:    # ces mini-jeux ont la leur
		return
	match etat.phase:
		"ordre_passage", "annonce_tour", "tour_joueur":
			Sons.musique("musique_plateau")
			Sons.ambiance("ambiance_plateau")
		"transition_mini_jeu":    # la roue des mini-jeux : ses clics, et l’air du plateau
			Sons.musique("")
			Sons.ambiance("ambiance_plateau")
		"podium":
			Sons.musique("musique_podium")
			Sons.ambiance("")
		"introduction":    # les règles et « Tous prêts ? » ont la musique du lobby, jouée par la page ; la visite a celle du plateau
			Sons.musique("musique_plateau" if etat.introduction_etape == "visite" else "")
			Sons.ambiance("ambiance_plateau" if etat.introduction_etape == "visite" else "")
		"lobby":
			Sons.musique("")
			Sons.ambiance("")
		_:
			Sons.musique("")
			Sons.ambiance("")
