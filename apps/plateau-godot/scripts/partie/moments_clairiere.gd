class_name MomentsClairiere
extends RefCounted
## La Clairière, au centre du plateau : le Grand Tournesol qui ouvre une des deux routes, la Citerne où coulent les pièces
## perdues, et le Crépuscule. Coroutines appelées par `AnimateurPlateau`, qui tient les attentes (`_attendre` abandonne tout seul si
## le lecteur interrompt) ; chacune dure ce que prévoit `rythme.json`.

const ARGENT: Color = Color("DCE3FF")
const TURQUOISE: Color = Color("7BFFE8")
const SAUMON: Color = Color("FF6B4A")
const LAMPE: Color = Color("FFF3D6")
const DISTANCE_FLEUR: float = 14.0
const DISTANCE_CITERNE: float = 12.0
## Encombrement du Tournesol (d’où qu’il regarde) et d’une case, en mètres, pour les cadrer entiers.
const HAUTEUR_FLEUR: float = 4.3
const RAYON_FLEUR: float = 2.0
const RAYON_CASE: float = 1.2
## Le Tournesol au début d’un tour, pris sur `debut_tour`.
const PART_FLEUR_S: float = 3.8


# ---------------------------------------------------------------- Tournesol

## Au début d’un tour : la fleur tourne, la route s’ouvre. Les scores s’écartent : on voit les deux routes entières, celle qui
## s’ouvre et celle qui se ferme. Renvoie le temps pris (0 : le plateau n’a pas de Tournesol).
static func fleur_du_tour(a: AnimateurPlateau, ev: Dictionary, titre: String) -> float:
	var p: Plateau = a.plateau
	var fleur: Node3D = p.ancre_attraction("tournesol")
	if fleur == null:
		return 0.0
	var cote: String = str(ev.get("vers", ""))
	p.interface.degager(true)
	p.interface.titre_scene(titre, Recit.tournesol(cote, p.donnees), TURQUOISE, PART_FLEUR_S + 0.3)
	_cadrer_les_routes(p, fleur)
	await a._attendre(1.1)
	Sons.jouer("objet_utilise")
	p.tourner_tournesol(cote, 1.1)
	await a._attendre(PART_FLEUR_S - 1.1)
	p.interface.degager(false)
	return PART_FLEUR_S


## La Citerne, le Tournesol et toutes les cases des deux routes, sous le titre, d’une marge à l’autre.
static func _cadrer_les_routes(p: Plateau, fleur: Node3D) -> void:
	var centre: String = p.donnees.case_de_type("citerne")
	var points: Array[Vector3] = [fleur.global_position]
	for dx: float in [-RAYON_FLEUR, RAYON_FLEUR]:
		points.append(fleur.global_position + Vector3(dx, HAUTEUR_FLEUR, 0))
	for cote: String in ["est", "ouest"]:
		for cid: String in p.donnees.route_du_tournesol(cote):
			if p.donnees.quartier(cid) == p.donnees.quartier(centre):
				for dx: float in [-RAYON_CASE, RAYON_CASE]:
					points.append(p.donnees.position_case(cid) + Vector3(dx, 0, 0))
	var haut: float = p.interface.bas_du_titre() + ZoneEcran.ECART
	Cadrage.contenir(p, points, ZoneEcran.sans_scores(haut, p.interface.taille()), p.yaw_pour_case(centre), 42.0, DISTANCE_FLEUR)


## Un joueur paie : ses pièces vont dans la Citerne, la fleur pivote.
static func tourner(a: AnimateurPlateau, evs: Array) -> void:
	var ev: Dictionary = evs[0]
	var p: Plateau = a.plateau
	var duree: float = Rythme.duree("tournesol_tourne")
	var cote: String = str(ev.get("vers", ""))
	if ev.get("joueurId") == null:
		a.dire(Recit.tournesol(cote, p.donnees))
		_viser_la_fleur(p)
		p.tourner_tournesol(cote, duree * 0.5)
		await a._attendre(duree)
		return
	var jid: String = str(ev.get("joueurId"))
	p.cacher_choix_route()
	a.dire(Recit.tournesol_paye(a._pseudo(jid), cote, p.donnees), jid)
	_viser_la_fleur(p)
	regler(a, evs, duree)
	await a._attendre(duree * 0.35)
	Sons.jouer("objet_utilise")
	p.tourner_tournesol(cote, duree * 0.45)
	await a._attendre(duree * 0.65)


## La fleur et le carrefour de la Citerne, entiers.
static func _viser_la_fleur(p: Plateau) -> void:
	var centre: String = p.donnees.case_de_type("citerne")
	var fleur: Node3D = p.ancre_attraction("tournesol")
	if fleur == null or centre == "":
		return
	var yaw: float = p.yaw_pour_case(centre)
	var points: Array[Vector3] = [fleur.global_position, fleur.global_position + Vector3(0, HAUTEUR_FLEUR, 0)]
	for cid: String in Cadrage.voisines(p.donnees, centre):
		points.append_array(Cadrage.bords_case(p, cid, yaw))
	Cadrage.contenir(p, points, Cadrage.libre(false, false, p.interface.taille()), yaw, 42.0, DISTANCE_FLEUR)


# ---------------------------------------------------------------- Citerne

## Compte les pièces du groupe, montre les bulles, et fait couler vers la Citerne ce qui y va.
static func regler(a: AnimateurPlateau, evs: Array, duree: float) -> void:
	var p: Plateau = a.plateau
	for e: Variant in evs:
		var ev: Dictionary = e
		if Regroupement.type_de(ev) != "pieces":
			continue
		a._compter(ev)
		var delta: int = int(ev.get("delta", 0))
		p.interface.etiquettes.bulle(str(ev.get("joueurId", "")), delta, ARGENT if delta > 0 else SAUMON, duree)
	p.interface.cartes.afficher(p.joueurs, p.actif_id)
	couler(a, evs)


## Les pièces perdues vont dans la Citerne : elles y tombent si on la voit, sinon elles partent vers elle et la pastille
## « Citerne » compte. Ne retient jamais l’action.
static func couler(a: AnimateurPlateau, evs: Array) -> void:
	var p: Plateau = a.plateau
	var total: int = -1
	for e: Variant in evs:
		var ev: Dictionary = e
		if Regroupement.type_de(ev) != "citerne":
			continue
		total = int(ev.get("total", 0))
		var pion: Pion = a._pion(str(ev.get("joueurId", "")))
		var eau: Vector3 = point_eau(p)
		if pion == null or not pion.visible or eau == Vector3.INF:
			continue
		var tete: Vector3 = pion.position + Vector3(0, pion.hauteur * pion.scale.y * 0.6, 0)
		a._effet(EffetTrajet.lancer(p, tete, eau, mini(absi(int(ev.get("delta", 0))), 5), 1.1, not Cadrage.visible(p, eau)))
	if total < 0:
		return
	p.get_tree().create_timer(0.8).timeout.connect(func() -> void:    # quand les pièces touchent l’eau
		if is_instance_valid(p):
			p.interface.citerne.afficher(total, true)
			p.afficher_citerne(total, true))


## Surface de l’eau, `Vector3.INF` si le plateau n’a pas de Citerne.
static func point_eau(p: Plateau) -> Vector3:
	var c: Node3D = p.ancre_attraction("citerne")
	if c == null or not c.is_inside_tree():
		return Vector3.INF
	var eau: Node3D = c.find_child("Eau", true, false) as Node3D
	return eau.global_position if eau != null else c.global_position + Vector3(0, 1.2, 0)


## L’arrêt pile sur la Citerne : tout ce que les autres ont perdu tombe sur ce joueur.
static func vider(a: AnimateurPlateau, evs: Array) -> void:
	var ev: Dictionary = evs[0]
	var p: Plateau = a.plateau
	var jid: String = str(ev.get("joueurId", ""))
	var pion: Pion = a._pion(jid)
	var montant: int = int(ev.get("montant", 0))
	var reste: int = int(ev.get("total", 0))
	var duree: float = Rythme.duree("citerne_videe")
	var phrase: String = Recit.citerne_videe(a._pseudo(jid), montant)
	a.dire(phrase, jid)
	p.interface.titre_scene("Toute la Citerne !".replace(" !", "\u00A0!"), "%s gagne %s" % [a._pseudo(jid), Recit.n_pieces(montant)], ARGENT, duree)
	var eau: Vector3 = point_eau(p)
	if pion == null or eau == Vector3.INF:
		regler(a, evs, duree)
		await a._attendre(duree)
		return
	Cadrage.viser(p, (eau + pion.position) * 0.5 + Vector3(0, 0.6, 0), Cadrage.centre(true), p.yaw_pour_case(pion.case_id), DISTANCE_CITERNE, 44.0)
	await a._attendre(0.7)
	Sons.jouer("victoire_manche")
	EffetEtincelles.jaillir(p, eau, ARGENT, 40)
	a._effet(EffetTrajet.lancer(p, eau, pion.position + Vector3(0, 1.0, 0), clampi(montant, 6, EffetTrajet.NB_MAX), 1.9, false, 2.6))
	# le nombre descend pendant que les pièces sortent
	var crans: int = 10
	for i: int in range(crans):
		var vu: int = roundi(lerpf(reste + montant, reste, float(i + 1) / crans))
		p.afficher_citerne(vu, true)
		p.interface.citerne.afficher(vu, false)
		Sons.jouer("compteur_tic", i)
		await a._attendre(0.17)
	pion.feter(3)
	EffetEtincelles.jaillir(p, pion.position + Vector3(0, 1.0, 0), pion.couleur)
	regler(a, evs.filter(func(e: Variant) -> bool: return Regroupement.type_de(e) == "pieces"), duree - 2.4)
	await a._attendre(duree - 2.4)


# ---------------------------------------------------------------- Crépuscule

## Les derniers tours : le soir tombe sur tout le plateau, une annonce tient l’écran, puis « ×2 » reste à côté du tour.
static func crepuscule(a: AnimateurPlateau, evs: Array) -> void:
	var p: Plateau = a.plateau
	var duree: float = Rythme.duree("crepuscule")
	var tours: int = int((evs[0] as Dictionary).get("toursRestants", 0))
	if a.etat != null:
		a.etat.crepuscule = true
	a.dire(Recit.crepuscule(tours))
	var annonce: AnnonceCrepuscule = AnnonceCrepuscule.new()
	a._effet(annonce)
	annonce.ouvrir(p.interface, tours, duree)
	p.camera.regler_yaw(0.0)
	p.camera.ensemble(p.donnees.centre())
	Sons.jouer("annonce_tour")
	await a._attendre(0.8)
	p.crepuscule(true, duree * 0.45)
	Sons.jouer("mini_jeu_fin")
	await a._attendre(duree - 0.8)
	p.interface.afficher_double(true)
	p.suivre_joueur(p.actif_id)
