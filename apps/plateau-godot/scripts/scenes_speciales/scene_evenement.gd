class_name SceneEvenement
extends SceneSpeciale
## Événement du plateau (`scene` « evenement », données `DonneesSceneEvenement`), en trois temps possibles :
## `annonce` (la caméra va là où ça se passe, le titre dit la règle, la marque durable se pose), `resultat` (fin d’un
## choix fait sur les téléphones) et `effet` (le danger annoncé frappe, le colis est ramassé).
## Ce qui dure ensuite est dans `MarquesEvenement`, refait depuis l’état : cette scène ne fait que l’amener.
## La durée est celle du serveur : le temps de lire la phrase.

const DISTANCE: float = 15.0
const DISTANCE_QUARTIER: float = 31.0
const ELEVATION_QUARTIER: float = 47.0
const DISTANCE_CITROUILLE: float = 24.0
## Part de la hauteur de l’image dont le sujet descend, pour ne pas passer derrière le titre.
const SOUS_LE_TITRE: float = 0.12
## Deux pions plus éloignés que cela (m) ne tiennent pas dans un cadre serré ; au plus trois arrêts : on a le temps de voir.
const PORTEE_GROUPE: float = 9.5
const ARRETS_MAX: int = 3

var _duree: float = 6.0
var _params: Dictionary = {}
var _projecteur: Projecteur = null


## Joue un groupe (voir `Regroupement`) : la scène, et les objets et pièces donnés à toute la table en même temps.
static func jouer_groupe(a: AnimateurPlateau, evs: Array) -> void:
	var ev: Dictionary = evs[0]
	var donnees: Dictionary = ev.get("donnees", {}) if typeof(ev.get("donnees")) == TYPE_DICTIONARY else {}
	var s: SceneEvenement = SceneEvenement.new()
	a.plateau.add_child(s)
	s.add_to_group(AnimateurPlateau.GROUPE_SCENES)
	var params: Dictionary = donnees.duplicate()
	params["duree"] = clampf(float(ev.get("dureeMs", 6000)) / 1000.0, 1.0, Rythme.duree("scene_max"))
	params["suites"] = evs.slice(1)
	params["premier"] = str(a.etat.ordre_ids[0]) if a.etat != null and not a.etat.ordre_ids.is_empty() else ""
	a.dire(Recit.typo(str(donnees.get("texte", ""))))
	var g: int = a._generation
	await s.jouer(a.plateau, params)
	await a._garde(g)
	for e: Variant in evs.slice(1):
		if Regroupement.type_de(e) == "pieces":
			a._compter(e as Dictionary)
	a.plateau.interface.cartes.afficher(a.plateau.joueurs, a.plateau.actif_id)
	s.queue_free()


func jouer(p: Plateau, params: Dictionary) -> void:
	plateau = p
	_params = params
	_duree = float(params.get("duree", 6.0))
	var id: String = str(params.get("id", ""))
	var temps: String = str(params.get("temps", "annonce"))
	var danger: bool = id == "grand_arrosage"
	plateau.interface.titre_scene(Recit.typo(str(params.get("nom", ""))), Recit.typo(str(params.get("texte", ""))),
			MarquesEvenement.SAUMON if danger else MarquesEvenement.TURQUOISE, _duree)
	Sons.jouer("case_chaos" if danger else ("notification" if temps == "effet" else "annonce_tour"))
	var minuteur: SceneTreeTimer = get_tree().create_timer(_duree)
	if temps == "annonce":
		await _annoncer(id)
	else:
		await _conclure(id)
	if minuteur.time_left > 0.02:
		await minuteur.timeout


## Scène finie, ou coupée par `AnimateurPlateau.interrompre` : la lumière revient dans tous les cas.
func _exit_tree() -> void:
	if is_instance_valid(_projecteur):
		_projecteur.queue_free()


func _annoncer(id: String) -> void:
	var marques: MarquesEvenement = null
	if id != "jour_bleu" and id != "grand_depart":
		marques = MarquesEvenement.actualiser(plateau, _params)
	match id:
		"panier_garni":
			await _panier_garni()
		"grand_depart":
			await _grand_depart()
		"jour_bleu":
			await _jour_bleu()
		"blink_brade":
			var b: Vector3 = plateau.position_blink()
			_cadrer(b + Vector3(0, 0.6, 0), plateau.yaw_pour_case(plateau.case_blink), DISTANCE)
			_eclairer(plateau.marqueur_blink(), 3.4)
			_eclore(marques.objet() if marques != null else null, 1.2)
			await _attendre(1.4)
			EffetEtincelles.jaillir(self, b + Vector3(0, 0.6, 0))
			await _attendre(maxf(_duree - 2.2, 0.2))
			_projecteur.eteindre()
		"floraison":
			_cadrer_quartier(str(_params.get("quartier", "")))
			if marques != null:
				marques.pousser(0.0)
				await _attendre(0.6)
				if is_instance_valid(marques):
					create_tween().tween_method(marques.pousser, 0.0, 1.0, 2.2)
		"grand_arrosage":
			_cadrer_quartier(str(_params.get("quartier", "")))
		"colis_perdu":
			await _colis_perdu(marques)
		"vent_dans_le_dos":
			var ids: Array[String] = []
			for x: Variant in _params.get("joueurs", []):
				ids.append(str(x))
			await _tournee(_groupes(ids), func(g: Array) -> void:
				for jid: String in g:
					(plateau.pions[jid] as Pion).feter(1))
		"un_de_pour_tous":
			await _un_de_pour_tous(marques)
		"citrouille_geante":
			_cadrer_citrouille()
			_eclore(marques.objet() if marques != null else null, 0.7, 1.5)
		"vote_blink":
			await _vote(marques)


func _conclure(id: String) -> void:
	match id:
		"grand_arrosage":
			await _arroser()
		"colis_perdu":
			MarquesEvenement.actualiser(plateau, {})
			for jid: Variant in _params.get("joueurs", []):
				var pion: Pion = plateau.pions.get(str(jid)) as Pion
				if pion != null:
					EffetEtincelles.jaillir(self, pion.position + Vector3(0, 1.0, 0), MarquesEvenement.ARGENT)
					pion.feter(1)
		"citrouille_geante":
			_cadrer_citrouille()
			await _attendre(_duree * 0.45)
			EffetEtincelles.jaillir(self, MarquesEvenement.pied_citrouille(plateau.donnees) + Vector3(0, 8.5, 0), MarquesEvenement.ARGENT, 60)
			MarquesEvenement.actualiser(plateau, {})
			var osent: Array = _qui_a_repondu("tout_prendre")
			if osent.size() == 1:    # seul à oser : on va le voir
				await _attendre(0.5)
				var gagnant: Pion = plateau.pions[osent[0]]
				_cadrer(gagnant.position + Vector3(0, 0.6, 0), plateau.yaw_pour_case(gagnant.case_id), DISTANCE)
				await _attendre(0.6)
				gagnant.feter(2)
			else:    # la citrouille partie, il ne reste que le ciel : on revient sur ceux qui se la partagent, puis sur leurs gains
				var servis: Array = _qui_a_repondu("partager")
				Cadrage.joueurs(plateau, servis if not servis.is_empty() else plateau.pions.keys(), true)
		"vote_blink":
			# seule la place gagnante garde son anneau ; l’œil s’y rend juste après (`blink_deplace`)
			var marques: MarquesEvenement = MarquesEvenement.actualiser(plateau, _params)
			var cases: Array[String] = marques.cases_visees() if marques != null else ([] as Array[String])
			if not cases.is_empty():
				_cadrer(plateau.donnees.position_case(cases[0]) + Vector3(0, 0.6, 0), plateau.yaw_pour_case(cases[0]), DISTANCE)
				await _attendre(_duree - 0.5)
			MarquesEvenement.actualiser(plateau, {})
		_:
			MarquesEvenement.actualiser(plateau, {})


# ---------------------------------------------------------------- un événement, une petite mise en scène

## Un paquet à côté de chacun ; la caméra passe voir tout le monde.
func _panier_garni() -> void:
	var ids: Array[String] = []
	for id: String in plateau.pions.keys():
		ids.append(id)
	var pleins: Dictionary = {}    # sac plein : des pièces à la place
	for e: Variant in _params.get("suites", []):
		if Regroupement.type_de(e) == "pieces":
			pleins[str((e as Dictionary).get("joueurId", ""))] = int((e as Dictionary).get("delta", 0))
	await _tournee(_groupes(ids), func(g: Array) -> void:
		var yaw: float = deg_to_rad(plateau.camera.yaw_courant_deg())
		for jid: String in g:
			var pion: Pion = plateau.pions[jid]
			pion.rebondir()
			if pleins.has(jid):
				plateau.interface.etiquettes.bulle(jid, pleins[jid], MarquesEvenement.ARGENT, 2.0)
				continue
			var paquet: Node3D = OutilsMesh.modele(MarquesEvenement.COLIS, true, 3.0)
			add_child(paquet)
			var a: float = minf(pion.scale.x, 1.0)
			paquet.position = pion.position + (Vector3(cos(yaw), 0, -sin(yaw)) * 0.85 + Vector3(sin(yaw), 0, cos(yaw)) * 0.6) * a
			paquet.rotation.y = yaw + 0.3
			paquet.scale = Vector3.ONE * 0.85 * a
			_eclore(paquet, 0.25))


## Un quai après l’autre ; le vaisseau qui manquait sort de sa trappe quand la caméra arrive sur lui.
func _grand_depart() -> void:
	var n: Navettes = plateau.navettes
	var nums: Array[int] = []
	for l: Dictionary in plateau.donnees.navettes:
		nums.append(int(l["id"]))
	var ordre: Array[int] = nums.filter(func(x: int) -> bool: return n.ouvertes.has(x))
	ordre.append_array(nums.filter(func(x: int) -> bool: return not n.ouvertes.has(x)))
	var pas: float = _duree / maxf(ordre.size(), 1)
	for num: int in ordre:
		plateau.cadrer_quai(str(n._ligne(num).get("de", "")), n.quai_depart(num))
		if num == ordre[-1]:
			await _attendre(pas * 0.4)
			plateau.navettes_par_tour = nums.size()
			plateau.afficher_navette_ouverte(maxi(plateau.navette_ouverte, 1))
			await _attendre(pas * 0.6)
		else:
			await _attendre(pas)


## Les cases rouges du quartier le plus fréquenté basculent sous les yeux de tous, puis celles du reste du plateau.
func _jour_bleu() -> void:
	var rouges: Array[String] = MarquesEvenement.cases_rouges(plateau.donnees)
	var foule: Dictionary = {}
	for pion: Pion in plateau.pions.values():
		var q: String = plateau.donnees.quartier(pion.case_id)
		foule[q] = int(foule.get(q, 0)) + 1
	var quartiers: PackedStringArray = plateau.donnees.noms_quartiers()
	var ou: String = quartiers[0]
	for q: String in quartiers:
		if int(foule.get(q, 0)) > int(foule.get(ou, 0)):
			ou = q
	var ici: Array = rouges.filter(func(c: String) -> bool: return plateau.donnees.quartier(c) == ou)
	var ailleurs: Array = rouges.filter(func(c: String) -> bool: return not ici.has(c))
	_cadrer_quartier(ou)
	await _attendre(_duree * 0.22)
	await _basculer(ici, _duree * 0.2)
	await _attendre(_duree * 0.08)
	_cadrer_plateau()
	await _attendre(_duree * 0.18)
	await _basculer(ailleurs, _duree * 0.2)
	MarquesEvenement.actualiser(plateau, _params)


func _basculer(cases: Array, duree: float) -> void:
	for c: String in cases:
		MarquesEvenement.colorer(plateau, [c], "bleue", true)
		Sons.jouer("saut_case")
		await _attendre(duree / cases.size())


func _colis_perdu(marques: MarquesEvenement) -> void:
	var cases: Array[String] = marques.cases_visees() if marques != null else ([] as Array[String])
	if cases.is_empty():
		return
	_cadrer(plateau.donnees.position_case(cases[0]) + Vector3(0, 0.6, 0), plateau.yaw_pour_case(cases[0]), DISTANCE)
	_eclairer(marques.objet(), 2.6, 0.5)
	_eclore(marques.objet(), 1.1)
	await _attendre(1.3)
	(plateau.cases[cases[0]] as CasePlateau).arret()
	EffetEtincelles.jaillir(self, marques.objet().position + Vector3(0, 0.8, 0), MarquesEvenement.ARGENT)
	await _attendre(maxf(_duree - 2.0, 0.2))
	_projecteur.eteindre()


## Le dé roule une seule fois, à côté du premier joueur ; il l’accompagne ensuite, puis passe au suivant.
func _un_de_pour_tous(marques: MarquesEvenement) -> void:
	var premier: Pion = plateau.pions.get(str(_params.get("premier", ""))) as Pion
	if premier == null and not plateau.pions.is_empty():
		premier = plateau.pions.values()[0]
	if premier == null:
		return
	if marques != null:
		marques.suivis_visibles = false
	var yaw: float = deg_to_rad(plateau.yaw_pour_case(premier.case_id))
	var devant: Vector3 = premier.position + Vector3(sin(yaw), 0, cos(yaw)) * 2.7    # au bas de l’image, il ne cache personne
	_cadrer((premier.position + devant) * 0.5, rad_to_deg(yaw), 12.5)
	var de: Node3D = OutilsMesh.modele(MarquesEvenement.DE, true, 4.0)
	var pivot: Node3D = Node3D.new()
	pivot.rotation.y = yaw
	pivot.position = devant
	pivot.add_child(de)
	add_child(pivot)
	var cote: float = 1.5
	var fin: Quaternion = MarquesEvenement.orientation_de(int(_params.get("valeur", 1)))
	de.scale = Vector3.ONE * cote / De3D.TAILLE
	Sons.jouer("de_roule")
	var roule: Callable = func(u: float) -> void:
		var reste: float = 1.0 - u
		de.quaternion = Quaternion(Vector3(0.5, 0.2, -1.0).normalized(), reste * reste * TAU * 2.0) * fin
		de.position = Vector3(3.2 * reste * reste, cote * 0.5 + absf(sin(u * PI * 3.0)) * 0.9 * reste, 0.4 * reste)
	roule.call(0.0)
	create_tween().tween_method(roule, 0.0, 1.0, 1.7)
	await _attendre(1.7)
	Sons.jouer("de_stop")
	_eclairer(pivot, 2.6, 0.6)
	await _attendre(maxf(_duree - 2.5, 0.4))
	_projecteur.eteindre()
	create_tween().tween_property(pivot, "scale", Vector3.ONE * 0.01, 0.4).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_IN)
	await _attendre(0.35)
	if is_instance_valid(marques):
		marques.suivis_visibles = true


## Les places proposées, l’une après l’autre, puis les trois d’un coup d’œil pendant le vote.
func _vote(marques: MarquesEvenement) -> void:
	if marques == null:
		return
	var cases: Array[String] = marques.cases_visees()
	var pas: float = _duree / float(cases.size() + 1)
	for c: String in cases:
		_cadrer(plateau.donnees.position_case(c), plateau.yaw_pour_case(c), 20.0)
		await _attendre(pas * 0.6)
		(plateau.cases[c] as CasePlateau).arret()
		await _attendre(pas * 0.4)
	_cadrer_plateau()


## Le danger annoncé frappe : l’eau monte autour des cases du quartier, puis redescend.
func _arroser() -> void:
	var marques: MarquesEvenement = MarquesEvenement.actualiser(plateau, _params)
	_cadrer_quartier(str(_params.get("quartier", "")))
	if marques == null:
		return
	var avant: float = minf(1.0, _duree * 0.2)
	await _attendre(avant)
	create_tween().tween_method(marques.monter_l_eau, 0.0, 1.0, 1.6).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_OUT)
	await _attendre(1.2)
	for id: Variant in _params.get("joueurs", []):
		var pion: Pion = plateau.pions.get(str(id)) as Pion
		if pion != null:
			EffetEtincelles.jaillir(self, pion.position + Vector3(0, 0.3, 0), MarquesEvenement.EAU, 40)
			pion.encaisser()
	await _attendre(maxf(_duree - 1.2 - avant - 0.5, 0.3))
	MarquesEvenement.actualiser(plateau, {})


# ---------------------------------------------------------------- caméra et petits effets

## Cadre `point` dans la place libre : à droite des scores, et un peu plus bas que le milieu puisque le titre est là.
func _cadrer(point: Vector3, yaw: float, distance: float, elevation: float = 50.0) -> void:
	var haut_visible: float = 2.0 * tan(deg_to_rad(plateau.camera.fov * 0.5)) * distance
	var recul: Vector3 = Vector3(0, 0, -SOUS_LE_TITRE * haut_visible / sin(deg_to_rad(elevation))).rotated(Vector3.UP, deg_to_rad(yaw))
	plateau.oeil.position = plateau._oeil_pour(point + recul, yaw, distance, elevation)
	plateau.camera.regler_yaw(yaw)
	plateau.camera.suivre(plateau.oeil)
	plateau.camera.zoom(distance, elevation)


## Toutes les cases du quartier, entières sous le titre. On vise les cases elles-mêmes : le Verger est en arc, le milieu de son
## rectangle est dans l’herbe.
func _cadrer_quartier(q: String) -> void:
	var yaw: float = plateau.donnees.angle_quartier(q)
	var points: Array[Vector3] = []
	for cid: String in plateau.donnees.ordre_ids:
		if plateau.donnees.quartier(cid) == q and plateau.donnees.navette_de_case(cid) == 0 and cid != plateau.donnees.depart:
			points.append_array(Cadrage.bords_case(plateau, cid, yaw))
	if not points.is_empty():
		Cadrage.contenir(plateau, points, Cadrage.sous_le_titre(plateau), yaw, ELEVATION_QUARTIER, DISTANCE_QUARTIER)


func _cadrer_citrouille() -> void:
	_cadrer(MarquesEvenement.pied_citrouille(plateau.donnees) + Vector3(0, 6.0, 0), 0.0, DISTANCE_CITROUILLE, 34.0)


## Joueurs présents sur le plateau dont la réponse est `option` (connue seulement au temps « resultat »).
func _qui_a_repondu(option: String) -> Array:
	var r: Variant = _params.get("reponses", {})
	if typeof(r) != TYPE_DICTIONARY:
		return []
	return (r as Dictionary).keys().filter(func(id: Variant) -> bool: return str(r[id]) == option and plateau.pions.has(str(id)))


## Tout le plateau, sous le titre : de plus loin que la vue d’ensemble du jeu, qui passe derrière lui.
func _cadrer_plateau() -> void:
	_cadrer(plateau.donnees.centre(), 0.0, plateau.camera.distance_ensemble * 1.32, plateau.camera.elevation_ensemble_deg)


func _eclairer(sujet: Node3D, rayon: float, hauteur: float = 1.0) -> void:
	_projecteur = Projecteur.poser(plateau, sujet, rayon, hauteur)
	_projecteur.allumer()


## Joueurs voisins regroupés, dans l’ordre du chemin. Au-delà de `ARRETS_MAX` groupes, les deux plus proches fusionnent.
func _groupes(ids: Array[String]) -> Array[Array]:
	var ordre: PackedStringArray = PackedStringArray(plateau.donnees.ordre_ids)
	var presents: Array = ids.filter(func(id: String) -> bool:
		var p: Pion = plateau.pions.get(id) as Pion
		return p != null and p.visible)
	presents.sort_custom(func(a: String, b: String) -> bool:
		return ordre.find((plateau.pions[a] as Pion).case_id) < ordre.find((plateau.pions[b] as Pion).case_id))
	var res: Array[Array] = []
	for id: String in presents:
		if not res.is_empty() and _ecart([id], res[-1]) <= PORTEE_GROUPE:
			res[-1].append(id)
		else:
			res.append([id])
	while res.size() > ARRETS_MAX:
		var ou: int = 0
		for i: int in range(res.size() - 1):
			if _ecart(res[i], res[i + 1]) < _ecart(res[ou], res[ou + 1]):
				ou = i
		res[ou].append_array(res[ou + 1])
		res.remove_at(ou + 1)
	return res


## Plus grande distance entre un pion de `a` et un pion de `b`.
func _ecart(a: Array, b: Array) -> float:
	var loin: float = 0.0
	for x: String in a:
		for y: String in b:
			loin = maxf(loin, (plateau.pions[x] as Pion).position.distance_to((plateau.pions[y] as Pion).position))
	return loin


## La caméra va d’un groupe à l’autre ; `a_l_arrivee(groupe)` est appelé quand elle y est.
func _tournee(groupes: Array[Array], a_l_arrivee: Callable) -> void:
	var pas: float = _duree / maxf(groupes.size(), 1)
	for g: Array in groupes:
		var a: Vector3 = Vector3.INF
		var b: Vector3 = -Vector3.INF
		for jid: String in g:
			a = a.min((plateau.pions[jid] as Pion).position)
			b = b.max((plateau.pions[jid] as Pion).position)
		var case_id: String = (plateau.pions[g[0]] as Pion).case_id
		_cadrer((a + b) * 0.5 + Vector3(0, 0.7, 0), plateau.yaw_pour_case(case_id), clampf(11.0 + a.distance_to(b) * 0.7, 13.0, 34.0))
		var arrivee: float = minf(0.8, pas * 0.45)
		await _attendre(arrivee)
		a_l_arrivee.call(g)
		await _attendre(pas - arrivee)


## `n` sort du sol à sa taille actuelle, après `delai`.
func _eclore(n: Node3D, delai: float = 0.0, duree: float = 0.5) -> void:
	if n == null:
		return
	var taille: Vector3 = n.scale
	n.scale = taille * 0.01
	var t: Tween = create_tween()
	if delai > 0.0:
		t.tween_interval(delai)
	t.tween_property(n, "scale", taille, duree).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
