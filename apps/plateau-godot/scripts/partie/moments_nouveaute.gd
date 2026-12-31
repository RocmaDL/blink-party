class_name MomentsNouveaute
extends RefCounted
## Le plateau évolue sous les yeux de la table (événement `nouveaute`, voir `Evolution`) : titre en grand et phrase courte pendant
## toute l’annonce ; la caméra va voir un endroit, où les cases se retournent ; puis une vue large, et les autres suivent en
## cascade depuis le centre. Un seul endroit, et vu de face quand c’est possible : passer d’un quartier à l’autre donnait le tournis. Le serveur a réglé `dureeMs` sur la voix : on tient cette durée, ni plus ni moins.

const ROUGE: Color = Color("FF6B4A")
const SANG: Color = Color("FF2E3E")
const TURQUOISE: Color = Color("7BFFE8")
const LAMPE: Color = Color("FFF3D6")
## Part de l’annonce passée de près.
const PART_DE_PRES: float = 0.5
const DISTANCE: float = 16.0
const ELEVATION: float = 44.0
## Les cases à moins de cela de l’arrêt se retournent avec lui (m).
const VOISINAGE: float = 7.0
## Place gardée au-dessus de ce qu’on découvre, pour l’envol de la bâche (m).
const AIR: float = 1.0
## Hauteur d’un vaisseau à quai (m).
const HAUT_VAISSEAU: float = 2.4
## Les cases que nomme le titre de chaque palier. Il peut en ouvrir d’autres (les cadeaux avec la boutique) : la caméra n’y va pas.
const NOMMEES: Dictionary = {
	"rouges": ["rouge"], "boutique": ["boutique"], "chaos": ["chaos"], "jardin": ["cueillette"], "pie": ["vol_blink"],
	"attractions": ["serre", "lunette", "vol_blink", "cueillette"],
}
const COULEURS: Dictionary = {"rouges": ROUGE, "chaos": SANG, "final": LAMPE}
## Ce qu’on entend quand un groupe de cases se retourne.
const SONS: Dictionary = {"rouges": "case_rouge", "chaos": "grondement", "boutique": "case_cadeau", "attractions": "case_cadeau", "jardin": "case_cadeau", "pie": "case_cadeau", "navettes": "annonce_tour"}


static func jouer(a: AnimateurPlateau, evs: Array) -> void:
	var ev: Dictionary = evs[0]
	var p: Plateau = a.plateau
	var id: String = str(ev.get("nouveaute", ""))
	var duree: float = clampf(float(ev.get("dureeMs", 5000)) / 1000.0, 3.0, 14.0)
	# un état arrivé avant l’annonce a pu tout ouvrir : on referme sans rien dire, pour le rouvrir devant tout le monde
	var toutes: Array = Evolution.NOUVEAUTES.filter(func(n: String) -> bool: return p.donnees.ouverture.has(n))
	var avant: Array = toutes if p.donnees.nouveautes == null else p.donnees.nouveautes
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
			if Evolution.ouverture_de(d.type_case(cid), d) == id:
				res.append(cid)
	return res


## Où la caméra s’arrête : parmi les cases que nomme le titre, la première vue de face (la caméra n’a pas à tourner), sinon la
## première.
static func arret(d: DonneesPlateau, id: String, cases: Array[String]) -> String:
	var nommees: Array = cases.filter(func(c: String) -> bool: return (NOMMEES.get(id, []) as Array).has(d.type_case(c)))
	if nommees.is_empty():
		nommees = cases
	for cid: String in nommees:
		if d.angle(cid) == 0.0:
			return cid
	return "" if nommees.is_empty() else nommees[0]


## La case et ce que le palier y découvre (l’étal, l’attraction, le vaisseau à quai), entiers sous le titre.
static func _cadrer(p: Plateau, id: String, cid: String) -> void:
	var yaw: float = p.yaw_pour_case(cid)
	var points: Array[Vector3] = Cadrage.bords_case(p, cid, yaw)
	if id == "navettes":
		var ligne: Dictionary = p.donnees.navettes.filter(func(n: Dictionary) -> bool: return str(n["de"]) == cid)[0]
		var poste: Vector3 = p.navettes.poste(p.navettes.quai_depart(int(ligne["id"])))
		points.append_array([poste, poste + Vector3(0, HAUT_VAISSEAU, 0)])
	else:
		points.append_array(p.baches.coins(id, p.donnees.position_case(cid), AIR))
	Cadrage.contenir(p, points, Cadrage.sous_le_titre(p), yaw, ELEVATION, DISTANCE)


static func _cases(a: AnimateurPlateau, id: String, cases: Array[String], duree: float) -> void:
	var p: Plateau = a.plateau
	var d: DonneesPlateau = p.donnees
	var reste: Array[String] = cases.duplicate()
	var cid: String = arret(d, id, _quais(p) if id == "navettes" else cases)
	var pas: float = duree * PART_DE_PRES
	if id == "chaos":
		p.ciel_rouge(true, 0.7, Crepuscule.TENDU)    # pas de rouge : une case Chaos peut aussi porter chance
	if cid != "":
		_cadrer(p, id, cid)
	await a._attendre(pas * 0.5)
	Sons.jouer(str(SONS.get(id, "case_bleue")))
	if id == "navettes":    # les vaisseaux sortent du hangar ; l’état d’avant pouvait n’en compter aucun
		p.navettes_par_tour = maxi(p.navettes_par_tour, 1)
		p.afficher_navette_ouverte(maxi(p.navette_ouverte, 1))
	else:
		p.baches.decouvrir(id, duree * 0.3)
	if id == "chaos":
		p.camera.secouer(0.22, 0.7)
	if cid != "":
		var ici: Vector3 = d.position_case(cid)
		var groupe: Array = reste.filter(func(c: String) -> bool: return d.position_case(c).distance_to(ici) < VOISINAGE)
		groupe.sort_custom(func(x: String, y: String) -> bool: return d.position_case(x).distance_to(ici) < d.position_case(y).distance_to(ici))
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
		p.ciel_rouge(false, fin * 0.3, Crepuscule.TENDU)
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
