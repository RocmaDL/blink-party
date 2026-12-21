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
var _premier_recalage: bool = true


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
	plateau.construit.connect(_sur_plateau_complet)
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


func _sur_config(d: Dictionary) -> void:
	if str(d.get("qualite", "haute")) == "basse":
		plateau.appliquer_qualite_basse()


func recevoir_etat(d: Dictionary) -> void:
	var phase_recue: String = str(d.get("phase", etat.phase))
	etat.phase_recue = phase_recue
	if phase_recue != etat.phase:
		plateau.quai.afficher_phase(phase_recue)
	if phase_recue == "lobby":
		_etat_retenu = {}         # retour au lobby : un état de partie retenu n’a plus lieu d’être
	elif not plateau.complet:
		_etat_retenu = d          # appliqué dès que le plateau est prêt
		return
	_appliquer_etat_recu(d)


func _appliquer_etat_recu(d: Dictionary) -> void:
	if not etat.recu:
		etat.appliquer(d)         # premier état : on construit tout de suite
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
	etat.appliquer(d)


func _sur_lot_joue(ids: PackedStringArray) -> void:
	if envoyer_fini:
		Pont.envoyer("fini", {"ids": Array(ids)})


# ---------------------------------------------------------------- recalage de la vue

func _creer_joueurs() -> void:
	plateau.creer_joueurs(etat.liste_joueurs())


func _recaler_vue() -> void:
	if etat.phase == "lobby":
		plateau.quai.actualiser(etat.liste_joueurs(), etat.capitaine_id)
		_musique()
		etat_applique.emit()
		return
	plateau.interface.afficher_tour(etat.tour, etat.tours_total)
	plateau.afficher_navette_ouverte(etat.navette_ouverte)
	plateau.placer_blink(etat.case_blink)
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
	plateau.replacer_toutes(not _premier_recalage)
	plateau.interface.cartes.afficher(plateau.joueurs, etat.actif_id)
	if _premier_recalage:
		plateau.camera.snap()
		_premier_recalage = false
	_etape_ui()
	_musique()
	etat_applique.emit()


## Interface pilotée par l’étape en cours : flèches de route, Station ouverte.
func _etape_ui() -> void:
	var actif: Pion = plateau.pions.get(etat.actif_id) as Pion
	if etat.etape == "route" and actif != null:
		var suites: PackedStringArray = plateau.donnees.suivants_ouverts(actif.case_id, etat.navette_ouverte)
		plateau.montrer_choix_route(actif.case_id, suites)
		plateau.interface.message("Quelle route ?", Rythme.duree("route_max"))
	else:
		plateau.cacher_choix_route()
	if etat.etape == "station" and actif != null:
		if _station == null or not is_instance_valid(_station):
			_station = SCENE_STATION.instantiate() as SceneStation
			plateau.add_child(_station)
			_station.ouvrir(plateau, actif.case_id)
			plateau.interface.message("La Station est ouverte", Rythme.duree("achat_max"))
	elif _station != null and is_instance_valid(_station):
		_station.fermer()
		_station = null
	if etat.etape == "blink" and actif != null:
		plateau.interface.message("Le Blink : acheter ou passer ?", Rythme.duree("achat_max"))


func _musique() -> void:
	match etat.phase:
		"ordre_passage", "annonce_tour", "tour_joueur":
			Sons.musique("musique_plateau")
			Sons.ambiance("ambiance_plateau")
		"lobby":
			Sons.musique("")
			Sons.ambiance("")
		_:
			Sons.musique("")
			Sons.ambiance("")
