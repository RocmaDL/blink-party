class_name Partie
extends Node
## Colle tout le jeu : reçoit l’état et les événements (du pont ou d’une démo), les confie
## à `EtatPlateau`, `LecteurEvenements` et `AnimateurPlateau`, et renvoie `fini` au serveur.
##
## Règle d’or : un `etat` reçu pendant qu’un lot se joue est mis de côté et appliqué quand la
## file est vide (le serveur publie la position d’arrivée avant que la télé ait fini de jouer
## les sauts). Un `etat` reçu au repos est appliqué après un court délai, pour laisser passer
## les événements qui le suivent immédiatement.

signal etat_applique

const DELAI_REPOS_S: float = 0.25
const SCENE_STATION: PackedScene = preload("res://scenes/scenes_speciales/Station.tscn")

var plateau: Plateau
var etat: EtatPlateau = EtatPlateau.new()
var lecteur: LecteurEvenements
var animateur: AnimateurPlateau
var envoyer_fini: bool = true

var _en_attente: Dictionary = {}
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
		plateau.soleil.shadow_enabled = false


func recevoir_etat(d: Dictionary) -> void:
	if not etat.recu:
		etat.appliquer(d)         # premier état : on construit tout de suite
		return
	_en_attente = d
	if lecteur.occupe():
		return                    # appliqué à la fin de la file
	_delai.start(DELAI_REPOS_S)


func recevoir_evenements(lot: Array) -> void:
	_delai.stop()
	lecteur.recevoir_lot(lot)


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
		pn.afficher_pseudo(jid == etat.actif_id)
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
			Sons.musique("musique_lobby")
			Sons.ambiance("")
		_:
			Sons.musique("")
			Sons.ambiance("")
