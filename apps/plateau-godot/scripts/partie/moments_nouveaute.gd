class_name MomentsNouveaute
extends RefCounted
## Le plateau évolue sous les yeux de la table (événement `nouveaute`, voir `Evolution`) : titre en grand et phrase courte pendant
## toute l’annonce ; la caméra va voir trois endroits au plus, où les cases se retournent ; puis une vue large, et les autres
## suivent en cascade depuis le centre. Le serveur a réglé `dureeMs` sur la voix : on tient cette durée, ni plus ni moins.

const ROUGE: Color = Color("FF6B4A")
const SANG: Color = Color("FF2E3E")
const TURQUOISE: Color = Color("7BFFE8")
const LAMPE: Color = Color("FFF3D6")
const ARRETS_MAX: int = 3
## Part de l’annonce passée de près, et durée minimale d’un arrêt (s) : en dessous, la caméra n’a pas le temps d’arriver.
const PART_DE_PRES: float = 0.62
const ARRET_MIN_S: float = 1.05
const DISTANCE: float = 16.0
const ELEVATION: float = 44.0
## Les cases à moins de cela de l’arrêt se retournent avec lui (m).
const VOISINAGE: float = 7.0
## L’étal, l’attraction ou le quai est derrière la case : on vise un peu plus loin (m), sinon il passe sous le titre.
const RECUL: Dictionary = {"boutique": 2.4, "attractions": 2.4, "navettes": 3.0}
const COULEURS: Dictionary = {"rouges": ROUGE, "chaos": SANG, "final": LAMPE}
## Ce qu’on entend quand un groupe de cases se retourne.
const SONS: Dictionary = {"rouges": "case_rouge", "chaos": "grondement", "boutique": "case_cadeau", "attractions": "case_cadeau", "navettes": "annonce_tour"}


static func jouer(a: AnimateurPlateau, evs: Array) -> void:
	var ev: Dictionary = evs[0]
	var p: Plateau = a.plateau
	var id: String = str(ev.get("nouveaute", ""))
	var duree: float = clampf(float(ev.get("dureeMs", 5000)) / 1000.0, 3.0, 14.0)
	# un état arrivé avant l’annonce a pu tout ouvrir : on referme sans rien dire, pour le rouvrir devant tout le monde
	var avant: Array = Evolution.NOUVEAUTES if p.donnees.nouveautes == null else p.donnees.nouveautes
	var fermees: Array = avant.filter(func(n: String) -> bool: return n != id)
	p.montrer_nouveautes(fermees)
	p.donnees.nouveautes = fermees + [id]
	if a.etat != null:
		a.etat.nouveautes = p.donnees.nouveautes
	p.interface.titre_scene(Recit.typo(str(ev.get("titre", ""))), Recit.typo(str(ev.get("texte", ""))), COULEURS.get(id, TURQUOISE), duree, Interface.TAILLE_GRAND_TITRE)
	Sons.jouer("grondement" if id == "final" else "annonce_tour")
	match id:
		"paris":
			await _paris(a, duree)
		"final":
			await _nuit(a, evs, duree)
		_:
			await _cases(a, id, _liste(p.donnees, id, ev.get("cases")), duree)
	p.interface.cacher_titre_scene()
	if p.pions.has(p.actif_id):
		p.suivre_joueur(p.actif_id)


## Cases annoncées par le serveur ; à défaut, celles que ce palier ouvre.
static func _liste(d: DonneesPlateau, id: String, brutes: Variant) -> Array[String]:
	var res: Array[String] = []
	if typeof(brutes) == TYPE_ARRAY:
		for c: Variant in brutes:
			if d.a_case(str(c)):
				res.append(str(c))
	if res.is_empty():
		for cid: String in d.ordre_ids:
			if str(Evolution.OUVERTURE.get(d.type_case(cid), "")) == id:
				res.append(cid)
	return res


## Où la caméra s’arrête : au plus trois cases, chacune dans un quartier différent tant qu’il y en a.
static func arrets(d: DonneesPlateau, cases: Array[String]) -> Array[String]:
	var res: Array[String] = []
	var vus: Array[String] = []
	for neuf: bool in [true, false]:
		for cid: String in cases:
			if res.size() < ARRETS_MAX and not res.has(cid) and vus.has(d.quartier(cid)) != neuf:
				res.append(cid)
				vus.append(d.quartier(cid))
	return res


static func _cases(a: AnimateurPlateau, id: String, cases: Array[String], duree: float) -> void:
	var p: Plateau = a.plateau
	var d: DonneesPlateau = p.donnees
	var reste: Array[String] = cases.duplicate()
	var lieux: Array[String] = arrets(d, cases)
	if id == "navettes":
		lieux = _quais(p)
	lieux = lieux.slice(0, clampi(floori(duree * PART_DE_PRES / ARRET_MIN_S), 1, ARRETS_MAX))
	var pas: float = duree * PART_DE_PRES / maxf(lieux.size(), 1)
	if id == "chaos":
		p.ciel_rouge(true, 0.7)
	for i: int in range(lieux.size()):
		var cid: String = lieux[i]
		var recul: Vector3 = Vector3.FORWARD.rotated(Vector3.UP, deg_to_rad(p.yaw_pour_case(cid))) * float(RECUL.get(id, 0.0))
		Cadrage.viser(p, d.position_case(cid) + recul + Vector3(0, 0.6, 0), Cadrage.centre(true, false, p.get_viewport().get_visible_rect().size), p.yaw_pour_case(cid), DISTANCE, ELEVATION)
		await a._attendre(pas * 0.5)
		Sons.jouer(str(SONS.get(id, "case_bleue")), i)
		if i == 0:
			if id == "navettes":    # les vaisseaux sortent du hangar ; l’état d’avant pouvait n’en compter aucun
				p.navettes_par_tour = maxi(p.navettes_par_tour, 1)
				p.afficher_navette_ouverte(maxi(p.navette_ouverte, 1))
			else:
				p.baches.decouvrir(id, duree * 0.3)
		if id == "chaos":
			p.camera.secouer(0.22, 0.7)
		var groupe: Array = reste.filter(func(c: String) -> bool: return d.position_case(c).distance_to(d.position_case(cid)) < VOISINAGE)
		groupe.sort_custom(func(x: String, y: String) -> bool: return d.position_case(x).distance_to(d.position_case(cid)) < d.position_case(y).distance_to(d.position_case(cid)))
		for k: int in range(groupe.size()):
			_retourner(a, groupe[k], 0.1 * k)
			reste.erase(groupe[k])
		await a._attendre(pas * 0.5)
	# vue large : le reste du plateau change en cascade, du centre vers les bords
	p.camera.regler_yaw(0.0)
	p.camera.ensemble(d.centre())
	var fin: float = duree * (1.0 - PART_DE_PRES)
	await a._attendre(fin * 0.25)
	if not reste.is_empty():
		Sons.jouer(str(SONS.get(id, "case_bleue")))
	reste.sort_custom(func(x: String, y: String) -> bool: return d.position_case(x).distance_to(d.centre()) < d.position_case(y).distance_to(d.centre()))
	for k: int in range(reste.size()):
		_retourner(a, reste[k], fin * 0.35 * float(k) / maxf(reste.size() - 1, 1))
	await a._attendre(fin * 0.45)
	if id == "chaos":
		p.ciel_rouge(false, fin * 0.3)
	await a._attendre(fin * 0.3)


## Une case vide se retourne ; sous des pions, elle change de visage pendant qu’ils sautent : elle ne leur passe pas au travers.
static func _retourner(a: AnimateurPlateau, cid: String, delai: float) -> void:
	var p: Plateau = a.plateau
	var c: CasePlateau = p.cases.get(cid) as CasePlateau
	if c == null or cid == p.donnees.depart:
		return
	var type: String = p.donnees.type_visible(cid)
	if c.type_case == type:
		return
	var ids: Array = p.ids_sur_case(cid)
	if ids.is_empty():
		c.retourner(type, delai)
		return
	c.rhabiller(type)
	for jid: String in ids:
		(p.pions[jid] as Pion).rebondir()


static func _quais(p: Plateau) -> Array[String]:
	var res: Array[String] = []
	for n: Dictionary in p.donnees.navettes:
		if p.donnees.a_case(str(n["de"])):
			res.append(str(n["de"]))
	return res


## Les paris se passent sur les téléphones : on montre ceux qui vont parier, qui sautent l’un après l’autre.
static func _paris(a: AnimateurPlateau, duree: float) -> void:
	var p: Plateau = a.plateau
	Cadrage.joueurs(p, p.pions.keys(), true)
	await a._attendre(minf(1.0, duree * 0.25))
	var ids: Array = p.pions.keys()
	var pas: float = minf(0.35, duree * 0.4 / maxf(ids.size(), 1))
	for i: int in range(ids.size()):
		(p.pions[ids[i]] as Pion).rebondir()
		Sons.jouer("compteur_tic", i)
		await a._attendre(pas)
	await a._attendre(maxf(duree - minf(1.0, duree * 0.25) - pas * ids.size(), 0.1))


## La nuit tombe et tout compte double. L’événement `crepuscule` qui suit dirait la même chose : l’animateur le passe.
static func _nuit(a: AnimateurPlateau, evs: Array, duree: float) -> void:
	var p: Plateau = a.plateau
	a.nuit_annoncee_au = int((evs[0] as Dictionary).get("tour", a.etat.tour if a.etat != null else 0))
	if a.etat != null:
		a.etat.crepuscule = true
	p.camera.regler_yaw(0.0)
	p.camera.ensemble(p.donnees.centre())
	await a._attendre(minf(0.9, duree * 0.2))
	if not p.fait_soir():
		p.crepuscule(true, duree * 0.45)
	await a._attendre(duree * 0.45)
	p.interface.afficher_double(true)
	Sons.jouer("case_cadeau")
	await a._attendre(duree * 0.55 - minf(0.9, duree * 0.2))
