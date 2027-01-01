class_name Demo
extends Node
## Démonstration du plateau : joue en boucle un tour de 3 joueurs avec des valeurs
## fixées (survol, puis annonce, dé, déplacement, effet), ou bien exécute les
## événements envoyés par le pont (mode piloté, voir pont.gd).

signal etape_jouee(ids: Array)

const SCENE_PION: PackedScene = preload("res://scenes/pion/Pion.tscn")
const SCENE_DE: PackedScene = preload("res://scenes/de/De3D.tscn")
const SCENE_INTERFACE: PackedScene = preload("res://scenes/interface/Interface.tscn")
const HAUT_CASE: float = 0.25

const JOUEURS: Array = [
	{"id": "j1", "pseudo": "Léa", "astre": "anneau", "couleur_nom": "tomate", "couleur": Color("FF3D2E")},
	{"id": "j2", "pseudo": "Samir", "astre": "croissant", "couleur_nom": "ciel", "couleur": Color("7AB4FF")},
	{"id": "j3", "pseudo": "Jo", "astre": "comete", "couleur_nom": "pomme", "couleur": Color("C8F290")},
	{"id": "j4", "pseudo": "Nadia", "astre": "caillou", "couleur_nom": "lilas", "couleur": Color("9670FF")},
	{"id": "j5", "pseudo": "Tom", "astre": "soleil", "couleur_nom": "mandarine", "couleur": Color("FFA114")},
	{"id": "j6", "pseudo": "Inès", "astre": "nuage", "couleur_nom": "lagon", "couleur": Color("3FE6E6")},
	{"id": "j7", "pseudo": "Maxime", "astre": "satellite", "couleur_nom": "rose", "couleur": Color("F7699F")},
	{"id": "j8", "pseudo": "Zoé", "astre": "fusee", "couleur_nom": "lune", "couleur": Color("F4F1E4")},
	{"id": "j9", "pseudo": "Hugo", "astre": "soucoupe", "couleur_nom": "canard", "couleur": Color("1F998B")},
	{"id": "j10", "pseudo": "Alice", "astre": "ballon", "couleur_nom": "caramel", "couleur": Color("B28668")},
]
const DEPARTS: Dictionary = {"j1": "P0", "j2": "P0", "j3": "P0", "j4": "P1", "j5": "P1", "j6": "P2", "j7": "P4", "j8": "P4", "j9": "P1", "j10": "P2"}
const DES: Array = [[4, 6, 3], [5, 2, 6], [3, 4, 5], [6, 3, 2]]

var maquette: Maquette
var interface: Interface
var de: De3D
var pions: Dictionary = {}          # id -> Pion
var joueurs: Array = []
var _sur_case: Dictionary = {}      # case_id -> Array[String] (ordre d’arrivée)
var _tour_n: int = 1
var _total_tours: int = 8
var actif_id: String = ""


func demarrer(m: Maquette) -> void:
	maquette = m
	joueurs = []
	for j: Dictionary in JOUEURS:
		var c: Dictionary = j.duplicate()
		var k: int = joueurs.size()
		c["blinks"] = [1, 0, 2, 0, 1, 0, 0, 1][k]
		c["pieces"] = [14, 9, 21, 6, 17, 12, 8, 11][k]
		joueurs.append(c)
	interface = SCENE_INTERFACE.instantiate() as Interface
	maquette.add_child(interface)
	de = SCENE_DE.instantiate() as De3D
	maquette.add_child(de)
	var racine: Node3D = Node3D.new()
	racine.name = "Pions"
	maquette.add_child(racine)
	for j: Dictionary in joueurs:
		var p: Pion = SCENE_PION.instantiate() as Pion
		racine.add_child(p)
		p.configurer(str(j["astre"]), j["couleur"])
		p.pseudo = str(j["pseudo"])
		p.identifiant = str(j["id"])
		p.hauteur = 1.5
		pions[str(j["id"])] = p
	for j: Dictionary in joueurs:
		_poser_sur_case(str(j["id"]), str(DEPARTS[j["id"]]))
	_replacer_toutes(false)
	interface.cartes.afficher(joueurs, "")
	interface.afficher_tour(1, _total_tours)
	maquette.camera.snap()


## Mode autonome : boucle sans fin d’un tour de trois joueurs.
func boucle() -> void:
	var tour: int = 0
	while true:
		interface.afficher_tour((tour % _total_tours) + 1, _total_tours)
		var valeurs: Array = DES[tour % DES.size()]
		await debut_de_tour(JOUEURS[0]["id"])
		for i: int in range(3):
			var id: String = str(JOUEURS[i]["id"])
			var choix: Dictionary = {"P5": "Q1"} if (tour + i) % 2 == 0 else {"P5": "P6"}
			await jouer_tour_joueur(id, int(valeurs[i]), choix)
		tour += 1


func debut_de_tour(premier_id: String) -> void:
	var cam: CameraSuivi = maquette.camera
	var pts: Array[Vector3] = [Vector3(0, 0, 0), maquette.donnees.position_case("P8"), pions[premier_id].position]
	cam.survoler(pts, Rythme.duree("debut_tour"))
	await cam.survol_fini


func jouer_tour_joueur(id: String, valeur: int, choix: Dictionary) -> void:
	var pion: Pion = pions[id]
	var j: Dictionary = _joueur(id)
	actif_id = id
	# 1. annonce
	maquette.camera.suivre(pion)
	interface.annoncer(str(j["pseudo"]), j["couleur"], PictosPions.texture(str(j["astre"]), j["couleur"]))
	interface.cartes.afficher(joueurs, id)
	pion.afficher_pseudo(true)
	pion.attente(true)
	await _attendre(Rythme.duree("annonce_joueur"))
	# 2. choix objet ou dé (la démo n’attend que 1,2 s)
	interface.recit("À toi de jouer !")
	await _attendre(1.2)
	# 3. dé
	de.position = pion.position + Vector3(0, pion.hauteur + 1.9, 0)
	de.lancer(valeur)
	await de.fini
	# 4. déplacement
	var chemin: PackedStringArray = maquette.donnees.chemin(pion.case_id, valeur, choix)
	await _deplacer(pion, valeur, chemin)
	# 5. case d’arrivée
	await _effet_case(pion, j, maquette.donnees.type_case(pion.case_id))
	# 6. fin
	_replacer_toutes(true)
	await _attendre(Rythme.duree("fin_joueur"))
	interface.cartes.afficher(joueurs, "")
	etape_jouee.emit([id])


func _deplacer(pion: Pion, valeur: int, chemin: PackedStringArray) -> void:
	var depart: String = pion.case_id
	_retirer_de_case(pion.identifiant)
	var restants: int = valeur
	pion.afficher_compteur(restants)
	var morceau: Array[Vector3] = []
	var ids_morceau: PackedStringArray = PackedStringArray()
	var precedent: String = depart
	for i: int in range(chemin.size()):
		var cid: String = chemin[i]
		morceau.append(maquette.donnees.position_case(cid) + Vector3(0, HAUT_CASE, 0))
		ids_morceau.append(cid)
		var derniere: bool = i == chemin.size() - 1
		var fourche: bool = maquette.donnees.est_embranchement(cid) and not derniere
		if derniere or fourche:
			await _sauter(pion, morceau, ids_morceau, restants)
			restants -= morceau.size()
			morceau = []
			ids_morceau = PackedStringArray()
			if fourche:
				await _embranchement(pion, cid, chemin[i + 1])
		precedent = cid
	_poser_sur_case(pion.identifiant, precedent)
	pion.masquer_compteur()
	pion.rebondir()
	(maquette.cases[precedent] as CasePlateau).arret()


func _sauter(pion: Pion, positions: Array[Vector3], ids: PackedStringArray, restants_avant: int) -> void:
	var fin_pas: Callable = func(index: int, _p: Vector3) -> void:
		pion.afficher_compteur(restants_avant - index - 1)
		if index < ids.size() - 1:
			(maquette.cases[ids[index]] as CasePlateau).passage()
		pion.case_id = ids[index]
	pion.pas_fini.connect(fin_pas)
	pion.parcourir(positions)
	await pion.parcours_fini
	pion.pas_fini.disconnect(fin_pas)


func _embranchement(pion: Pion, case_id: String, choisie: String) -> void:
	interface.recit("Quelle route ?")
	for s: String in maquette.donnees.suivants(case_id):
		(maquette.cases[s] as CasePlateau).arret()
	await _attendre(1.2)
	(maquette.cases[choisie] as CasePlateau).arret()
	await _attendre(0.4)


func _effet_case(pion: Pion, j: Dictionary, type: String) -> void:
	var texte: String = ""
	var couleur: Color = Color("FFF3D6")
	match type:
		"bleue":
			texte = "+3"
			j["pieces"] = int(j["pieces"]) + 3
		"rouge":
			texte = "−3"
			couleur = Color("FF6B4A")
			j["pieces"] = maxi(int(j["pieces"]) - 3, 0)
		"blink":
			texte = "Le Blink est là !"
		"chaos":
			texte = "Tourbillon !"
			couleur = Color("FF6FD8")
		"boutique":
			texte = "La boutique"
			couleur = Color("33D69F")
		_:
			texte = "Cadeau !"
	await _effet_texte(pion, texte, couleur)
	interface.cartes.afficher(joueurs, actif_id)
	_replacer_toutes(true)


func _effet_texte(pion: Pion, texte: String, couleur: Color) -> void:
	pion.afficher_pseudo(false)
	var etiquette: Label3D = Label3D.new()
	etiquette.text = texte
	etiquette.font = Polices.titre(800)
	etiquette.font_size = 100
	etiquette.pixel_size = 0.0056
	etiquette.outline_size = 34
	etiquette.outline_modulate = Color("0E1652")
	etiquette.modulate = couleur
	etiquette.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	etiquette.no_depth_test = true
	etiquette.render_priority = 7
	etiquette.position = pion.position + Vector3(0, pion.hauteur + 1.1, 0.3)
	maquette.add_child(etiquette)
	var duree: float = Rythme.duree("effet_case")
	var t: Tween = create_tween()
	etiquette.scale = Vector3.ZERO
	t.tween_property(etiquette, "scale", Vector3.ONE, 0.25).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	t.parallel().tween_property(etiquette, "position:y", etiquette.position.y + 0.9, duree)
	t.tween_property(etiquette, "modulate:a", 0.0, 0.25).set_delay(0.0)
	t.tween_callback(etiquette.queue_free)
	await _attendre(duree)


# ---------------------------------------------------------------- placement des pions

func _joueur(id: String) -> Dictionary:
	for j: Dictionary in joueurs:
		if str(j["id"]) == id:
			return j
	return {}


func _attendre(s: float) -> void:
	await get_tree().create_timer(s).timeout


func _poser_sur_case(id: String, case_id: String) -> void:
	var p: Pion = pions[id]
	p.case_id = case_id
	if not _sur_case.has(case_id):
		_sur_case[case_id] = []
	(_sur_case[case_id] as Array).append(id)
	var liste: Array = _sur_case[case_id]
	var slot: Dictionary = _slot(case_id, liste.size(), _ordre_slots(liste).find(id), id == actif_id)
	p.position = slot["pos"]
	p.regler_echelle(slot["echelle"])


func _retirer_de_case(id: String) -> void:
	var p: Pion = pions[id]
	if _sur_case.has(p.case_id):
		(_sur_case[p.case_id] as Array).erase(id)


func _ordre_slots(liste: Array) -> Array:
	var ordre: Array = liste.duplicate()
	if actif_id != "" and ordre.has(actif_id):
		ordre.erase(actif_id)
		ordre.push_front(actif_id)   # le pion actif reste devant
	return ordre


func _slot(case_id: String, n: int, index: int, _actif: bool) -> Dictionary:
	var centre: Vector3 = maquette.donnees.position_case(case_id) + Vector3(0, HAUT_CASE, 0)
	if n <= 1:
		return {"pos": centre, "echelle": 1.0}
	var rayon: float = 0.5 if n == 2 else (0.58 if n == 3 else 0.72)
	var a: float = TAU * float(index) / float(n)
	if n == 2:
		a = PI * 0.5 + PI * float(index)   # à gauche et à droite
		a = -PI * 0.5 if index == 0 else PI * 0.5
	var echelle: float = 0.92 if n == 2 else (0.82 if n == 3 else 0.7)
	return {"pos": centre + Vector3(sin(a), 0, cos(a)) * rayon + Vector3(0, 0, 0.1), "echelle": echelle}


func _replacer_toutes(animer: bool) -> void:
	for case_id: String in _sur_case.keys():
		var liste: Array = _sur_case[case_id]
		var ordre: Array = _ordre_slots(liste)
		for i: int in range(ordre.size()):
			var s: Dictionary = _slot(case_id, ordre.size(), i, false)
			var p: Pion = pions[ordre[i]]
			if animer:
				p.glisser_vers(s["pos"], s["echelle"])
			else:
				p.position = s["pos"]
				p.regler_echelle(s["echelle"])


# ---------------------------------------------------------------- mode piloté par le pont

const COULEURS_JOUEUR: Dictionary = {
	"tomate": Color("FF3D2E"), "ciel": Color("7AB4FF"), "pomme": Color("C8F290"), "lilas": Color("9670FF"),
	"mandarine": Color("FFA114"), "lagon": Color("3FE6E6"), "rose": Color("F7699F"), "lune": Color("F4F1E4"),
	"canard": Color("1F998B"), "caramel": Color("B28668"),
}
var _file_lots: Array = []
var _lot_en_cours: bool = false
var _pilote: bool = false
var _etat_initialise: bool = false


## Branche le plateau sur le pont : l’état public place les pions, les lots d’événements
## sont joués dans l’ordre, et `fini` est renvoyé après chaque lot.
func piloter_par_pont() -> void:
	_pilote = true
	Pont.etat_recu.connect(_sur_etat)
	Pont.evenements_recus.connect(_sur_evenements)
	Pont.config_recue.connect(_sur_config)


func _sur_config(d: Dictionary) -> void:
	if str(d.get("qualite", "haute")) == "basse":
		maquette.soleil.shadow_enabled = false


func _sur_etat(d: Dictionary) -> void:
	var liste: Array = d.get("joueurs", [])
	if liste.is_empty():
		return
	if not _etat_initialise:
		_construire_depuis_etat(liste)
		_etat_initialise = true
	var regl: Dictionary = d.get("reglages", {})
	_total_tours = int(regl.get("toursTotal", _total_tours))
	interface.afficher_tour(int(d.get("tour", 1)), _total_tours)
	for j: Dictionary in liste:
		var c: Dictionary = _joueur(str(j["id"]))
		if not c.is_empty():
			c["pieces"] = int(j.get("pieces", c["pieces"]))
			c["blinks"] = int(j.get("blinks", c["blinks"]))
	var actif: Variant = d.get("joueurActifId", null)
	interface.cartes.afficher(joueurs, str(actif) if actif != null else "")


func _construire_depuis_etat(liste: Array) -> void:
	for p: Pion in pions.values():
		p.queue_free()
	pions.clear()
	_sur_case.clear()
	var nouveaux: Array = []
	var racine: Node = maquette.get_node("Pions")
	for j: Dictionary in liste:
		var nom_couleur: String = str(j.get("couleur", "tomate"))
		var c: Dictionary = {
			"id": str(j["id"]), "pseudo": str(j.get("pseudo", "?")), "astre": str(j.get("astre", "anneau")),
			"couleur_nom": nom_couleur, "couleur": COULEURS_JOUEUR.get(nom_couleur, Color.WHITE),
			"blinks": int(j.get("blinks", 0)), "pieces": int(j.get("pieces", 0)),
		}
		nouveaux.append(c)
		var p: Pion = SCENE_PION.instantiate() as Pion
		racine.add_child(p)
		p.configurer(c["astre"], c["couleur"])
		p.pseudo = c["pseudo"]
		p.identifiant = c["id"]
		pions[c["id"]] = p
	joueurs = nouveaux
	# l’interface des cartes est reconstruite avec les vrais joueurs
	interface.cartes.vider()
	for j: Dictionary in liste:
		var cid: String = str(j.get("position", "P0"))
		if not maquette.donnees.a_case(cid):
			cid = "P0"
		_poser_sur_case(str(j["id"]), cid)
	_replacer_toutes(false)
	maquette.camera.snap()


func _sur_evenements(lot: Array) -> void:
	_file_lots.append(lot)
	if not _lot_en_cours:
		_traiter_file()


func _traiter_file() -> void:
	_lot_en_cours = true
	while not _file_lots.is_empty():
		var lot: Array = _file_lots.pop_front()
		var ids: Array = []
		for e: Variant in lot:
			if typeof(e) != TYPE_DICTIONARY:
				continue
			var ev: Dictionary = e
			await _jouer_evenement(ev)
			ids.append(str(ev.get("id", "")))
		Pont.envoyer("fini", {"ids": ids})
		etape_jouee.emit(ids)
	_lot_en_cours = false


func _jouer_evenement(ev: Dictionary) -> void:
	var jid: String = str(ev.get("joueurId", ""))
	var pion: Pion = pions.get(jid) as Pion
	match str(ev.get("type", "")):
		"tour_joueur":
			if pion == null:
				return
			var j: Dictionary = _joueur(jid)
			actif_id = jid
			maquette.camera.suivre(pion)
			interface.annoncer(str(j["pseudo"]), j["couleur"], PictosPions.texture(str(j["astre"]), j["couleur"]))
			interface.cartes.afficher(joueurs, jid)
			pion.afficher_pseudo(true)
			_replacer_toutes(true)
			await _attendre(Rythme.duree("annonce_joueur"))
		"de":
			if pion == null:
				return
			de.position = pion.position + Vector3(0, pion.hauteur + 1.9, 0)
			var total: int = int(ev.get("total", 1))
			var valeurs: Array = ev.get("valeurs", [total])
			de.lancer(int(valeurs[0]) if not valeurs.is_empty() else total)
			await de.fini
		"pas":
			if pion == null:
				return
			var vers: String = str(ev.get("vers", ""))
			if not maquette.donnees.a_case(vers):
				return
			if pion.case_id != "" and _sur_case.has(pion.case_id):
				_retirer_de_case(jid)
			var restants: int = int(ev.get("restants", 0))
			pion.afficher_compteur(restants + 1)
			var p3: Array[Vector3] = [maquette.donnees.position_case(vers) + Vector3(0, HAUT_CASE, 0)]
			pion.parcourir(p3)
			await pion.parcours_fini
			pion.case_id = vers
			pion.afficher_compteur(restants)
			if restants <= 0:
				pion.masquer_compteur()
				pion.rebondir()
				_poser_sur_case(jid, vers)
				(maquette.cases[vers] as CasePlateau).arret()
			else:
				(maquette.cases[vers] as CasePlateau).passage()
		"pieces":
			if pion == null:
				return
			var delta: int = int(ev.get("delta", 0))
			var c: Dictionary = _joueur(jid)
			c["pieces"] = maxi(int(c["pieces"]) + delta, 0)
			await _etiquette_effet(pion, ("+%d" % delta) if delta >= 0 else ("−%d" % absi(delta)), Color("FFF3D6") if delta >= 0 else Color("FF6B4A"))
		"message":
			interface.recit(str(ev.get("texte", "")))
			await _attendre(Rythme.duree("effet_case"))
		_:
			pass   # type inconnu : ignoré sans erreur


func _etiquette_effet(pion: Pion, texte: String, couleur: Color) -> void:
	pion.afficher_pseudo(false)
	await _effet_texte(pion, texte, couleur)
	interface.cartes.afficher(joueurs, actif_id)
	_replacer_toutes(true)
