class_name DonneesPlateau
extends RefCounted
## Données d’un plateau (même format que `packages/shared/src/plateau.ts`, étendu).
## Convention : dans le JSON, x et y sont les coordonnées du plan (mètres) et z la hauteur.
## Dans Godot : Vector3(x, z, y) (Y vers le haut).

## Angle de la caméra par quartier (degrés), quand la case ne dit pas le sien : l’ancien plateau, où la caméra est à l’intérieur de la
## boucle. La Clairière s’y regarde comme le Potager, d’où l’on vient. Absent : 0, vu de face.
const ANGLE_QUARTIER: Dictionary = {"observatoire": -90.0, "port": 180.0, "verger": 90.0}

var id: String = ""
var nom: String = ""
var cases: Dictionary = {}        # id -> Dictionary (type, x, y, z, quartier, emplacementBlink)
var ordre_ids: PackedStringArray = PackedStringArray()
var liens: Array = []             # [{de, vers, navette?, sensUnique?, aiguillage?}]
var emplacements_blink: PackedStringArray = PackedStringArray()
var navettes: Array = []          # [{id, de, vers, quaiDepart, quaiArrivee}] (ancien format : cases: [..])
var quais: Array = []             # [{id, x, y, z, cap, depart?: {navette, case}, arrivee?: {navette, case}}]
var depart: String = ""           # place de départ (hors anneau, on n’y revient jamais) ; "" si le plateau n’en a pas
var places_depart: Array[Vector3] = []   # une place par joueur, de gauche à droite
var navettes_ouvertes: Array[int] = []   # vaisseaux à quai en ce moment (voir `Plateau.afficher_navette_ouverte`)
var noms_routes: Dictionary = {}         # "de>vers" -> nom de la route au carrefour (« Vers la Serre ») ; vide si absent
var mecaniques: PackedStringArray = PackedStringArray()   # ce que ce plateau a : « navettes », « pousses », « tournesol »… (voir `a_mecanique`)
var evenements: PackedStringArray = PackedStringArray()   # événements qui vont à ce plateau ; vide : tous (voir `a_evenement`)
var ouverture: Dictionary = {}           # nouveauté -> place dans la partie, de 0 à 1 (voir `Evolution`)
var ouvre_cases: Dictionary = {}         # type de case -> nouveauté qui l’ouvre
var premier_blink: String = ""           # case du Blink au début de la partie
var nouveautes: Variant = null           # paliers ouverts (voir `Evolution`) ; null : le serveur n’en parle pas, tout est ouvert
var _suivants: Dictionary = {}    # id -> PackedStringArray
var _navette_du_lien: Dictionary = {}   # "de>vers" -> numéro de navette (entrée seulement)
var _case_navette: Dictionary = {}      # id de case suspendue -> numéro de navette


static func charger(chemin: String) -> DonneesPlateau:
	var f: FileAccess = FileAccess.open(chemin, FileAccess.READ)
	if f == null:
		push_error("Plateau introuvable : %s" % chemin)
		return DonneesPlateau.new()
	var d: Variant = JSON.parse_string(f.get_as_text())
	if typeof(d) != TYPE_DICTIONARY:
		push_error("Plateau illisible : %s" % chemin)
		return DonneesPlateau.new()
	return depuis_dictionnaire(d as Dictionary)


static func depuis_dictionnaire(d: Dictionary) -> DonneesPlateau:
	var p: DonneesPlateau = DonneesPlateau.new()
	p.id = str(d.get("id", ""))
	p.nom = str(d.get("nom", ""))
	for c: Dictionary in d.get("cases", []):
		var cid: String = str(c["id"])
		p.cases[cid] = c
		p.ordre_ids.append(cid)
		p._suivants[cid] = PackedStringArray()
	for l: Dictionary in d.get("liens", []):
		p.liens.append(l)
		var de: String = str(l["de"])
		if not p._suivants.has(de):
			p._suivants[de] = PackedStringArray()
		var liste: PackedStringArray = p._suivants[de]
		liste.append(str(l["vers"]))
		p._suivants[de] = liste
		if l.has("navette"):
			p._navette_du_lien["%s>%s" % [de, str(l["vers"])]] = int(l["navette"])
	for e: Variant in d.get("emplacementsBlink", []):
		p.emplacements_blink.append(str(e))
	for q: Dictionary in d.get("quais", []):
		p.quais.append(q)
	var routes: Variant = d.get("nomsRoutes", {})
	p.noms_routes = routes if routes is Dictionary else {}
	for m: Variant in d.get("mecaniques", []):
		p.mecaniques.append(str(m))
	for e: Variant in d.get("evenements", []):
		p.evenements.append(str(e))
	p.ouverture = d.get("ouverture", {})
	p.ouvre_cases = d.get("ouvreCases", {})
	p.premier_blink = str(d.get("premierBlink", ""))
	var dep: Dictionary = d.get("depart", {})
	p.depart = str(dep.get("case", ""))
	for pl: Dictionary in dep.get("places", []):
		p.places_depart.append(Vector3(float(pl["x"]), float(pl["z"]), float(pl["y"])))
	for n: Dictionary in d.get("navettes", []):
		p.navettes.append(n)
		for cid: Variant in n.get("cases", []):
			p._case_navette[str(cid)] = int(n["id"])
	return p


func a_case(case_id: String) -> bool:
	return cases.has(case_id)


## Ce plateau a-t-il cette mécanique ? (« navettes », « pousses », « tournesol », « citerne », « cueillette », « lunette »)
func a_mecanique(mecanique: String) -> bool:
	return mecaniques.has(mecanique)


## Cet événement peut-il arriver ici ? (`Plateau.evenements`, packages/shared/src/plateau.ts)
func a_evenement(evenement: String) -> bool:
	return evenements.is_empty() or evenements.has(evenement)


## Angle de la caméra de suivi sur cette case (degrés) : le sien, sinon celui de son quartier.
func angle(case_id: String) -> float:
	var c: Dictionary = cases.get(case_id, {})
	return float(c.get("angle", ANGLE_QUARTIER.get(str(c.get("quartier", "")), 0.0)))


## Angle d’où l’on regarde un quartier entier : celui de la plupart de ses cases.
func angle_quartier(q: String) -> float:
	var voix: Dictionary = {}
	var res: float = 0.0
	for cid: String in ordre_ids:
		if quartier(cid) == q and cid != depart:
			var a: float = angle(cid)
			voix[a] = int(voix.get(a, 0)) + 1
			if int(voix[a]) > int(voix.get(res, 0)) or voix.size() == 1:
				res = a
	return res


## Place que prennent les cases au sol, vue de dessus (m) : x, puis z de Godot.
func etendue() -> Rect2:
	if ordre_ids.is_empty():
		return Rect2()
	var premiere: Vector3 = position_case(ordre_ids[0])
	var res: Rect2 = Rect2(premiere.x, premiere.z, 0.0, 0.0)
	for cid: String in ordre_ids:
		var p: Vector3 = position_case(cid)
		res = res.expand(Vector2(p.x, p.z))
	return res


func type_case(case_id: String) -> String:
	return str((cases[case_id] as Dictionary).get("type", "bleue"))


## Ce que la case montre et fait en ce moment : son type, ou `petite` tant que sa nouveauté n’est pas arrivée.
func type_visible(case_id: String) -> String:
	return Evolution.type_visible(type_case(case_id), nouveautes, self)


## Vrai si le pas de `de` vers `vers` doit réorienter la caméra : frontière de quartier (à pied ou en vaisseau), changement
## d’angle au milieu d’un quartier (les petites cartes tournent à chaque coin), ou sortie d’une case de navette. Arriver sur une
## case de navette ne change rien (la caméra garde l’angle du départ, voir `Plateau.yaw_pour_case`).
func quartier_change(de: String, vers: String) -> bool:
	if not a_case(de) or not a_case(vers):
		return false
	if navette_de_case(vers) != 0:
		return false
	if navette_de_case(de) != 0:
		return true
	return quartier(de) != quartier(vers) or angle(de) != angle(vers)


func quartier(case_id: String) -> String:
	return str((cases[case_id] as Dictionary).get("quartier", ""))


func position_case(case_id: String) -> Vector3:
	var c: Dictionary = cases[case_id]
	return Vector3(float(c["x"]), float(c.get("z", 0.0)), float(c["y"]))


## Numéro de la navette dont la case suspendue fait partie (0 si case ordinaire).
func navette_de_case(case_id: String) -> int:
	return int(_case_navette.get(case_id, 0))


## Numéro de la navette empruntée par le lien de -> vers à l’entrée (0 sinon).
func navette_du_lien(de: String, vers: String) -> int:
	return int(_navette_du_lien.get("%s>%s" % [de, vers], 0))


## Côté du Tournesol qui ouvre ce lien (« est » ou « ouest ») ; "" si le lien est toujours ouvert.
func aiguillage_du_lien(de: String, vers: String) -> String:
	for l: Dictionary in liens:
		if str(l["de"]) == de and str(l["vers"]) == vers:
			return str(l.get("aiguillage", ""))
	return ""


## Route ouverte par le Tournesol tourné vers `cote` : les cases, du carrefour jusqu’à la sortie du quartier comprise.
func route_du_tournesol(cote: String) -> PackedStringArray:
	var res: PackedStringArray = PackedStringArray()
	for l: Dictionary in liens:
		if str(l.get("aiguillage", "")) != cote:
			continue
		res.append(str(l["de"]))
		var cid: String = str(l["vers"])
		while cid != "" and not res.has(cid):
			res.append(cid)
			var suite: PackedStringArray = suivants(cid)
			cid = suite[0] if quartier(cid) == quartier(res[0]) and not suite.is_empty() else ""
	return res


## Noms des quartiers, dans l’ordre où le parcours les rencontre.
func noms_quartiers() -> PackedStringArray:
	var res: PackedStringArray = PackedStringArray()
	for cid: String in ordre_ids:
		if not res.has(quartier(cid)):
			res.append(quartier(cid))
	return res


## Première case d’un type ; "" si aucune.
func case_de_type(type: String) -> String:
	for cid: String in ordre_ids:
		if type_case(cid) == type:
			return cid
	return ""


## Quartier du quai d’une navette (« potager »…) ; `bout` : « quaiDepart » ou « quaiArrivee ». "" si inconnu.
func quai(navette: int, bout: String) -> String:
	for n: Dictionary in navettes:
		if int(n["id"]) == navette:
			return str(n.get(bout, ""))
	return ""


## Numéro de la navette dont le vaisseau part de cette case (0 si aucun).
func navette_au_quai(case_id: String) -> int:
	for n: Dictionary in navettes:
		if str(n["de"]) == case_id:
			return int(n["id"])
	return 0


func suivants(case_id: String) -> PackedStringArray:
	if _suivants.has(case_id):
		return _suivants[case_id]
	return PackedStringArray()


## Nombre de cases de `de` à `vers` en avançant, tous les vaisseaux à quai ; 99 si on n’y arrive pas.
func distance(de: String, vers: String) -> int:
	if de == vers:
		return 0
	var vues: Dictionary = {de: true}
	var front: Array[String] = [de]
	var pas: int = 0
	while not front.is_empty():
		pas += 1
		var suite: Array[String] = []
		for cid: String in front:
			for s: String in suivants(cid):
				if s == vers:
					return pas
				if not vues.has(s):
					vues[s] = true
					suite.append(s)
		front = suite
	return 99


## Suites possibles à pied, avec la navette `navette_ouverte` et avec tous les vaisseaux à quai (`navettes_ouvertes`).
func suivants_ouverts(case_id: String, navette_ouverte: int) -> PackedStringArray:
	var res: PackedStringArray = PackedStringArray()
	for s: String in suivants(case_id):
		var n: int = navette_du_lien(case_id, s)
		if n == 0 or n == navette_ouverte or navettes_ouvertes.has(n):
			res.append(s)
	return res


func est_embranchement(case_id: String) -> bool:
	return suivants(case_id).size() > 1


## Embranchement réel : plusieurs suites ouvertes.
func est_embranchement_ouvert(case_id: String, navette_ouverte: int) -> bool:
	return suivants_ouverts(case_id, navette_ouverte).size() > 1


## Cases visitées en avançant de `pas` cases depuis `depart` (départ exclu).
## `choix` : à un embranchement, id de la case choisie ; sinon le premier suivant.
func chemin(depart: String, pas: int, choix: Dictionary = {}) -> PackedStringArray:
	var res: PackedStringArray = PackedStringArray()
	var courant: String = depart
	for _i: int in range(pas):
		var s: PackedStringArray = suivants(courant)
		if s.is_empty():
			break
		var prochain: String = s[0]
		if s.size() > 1 and choix.has(courant) and s.has(str(choix[courant])):
			prochain = str(choix[courant])
		res.append(prochain)
		courant = prochain
	return res


## Point central de l’anneau (plan), utile à la caméra d’ensemble.
func centre() -> Vector3:
	var s: Vector3 = Vector3.ZERO
	var n: int = 0
	for cid: String in ordre_ids:
		if navette_de_case(cid) == 0 and cid != depart:
			s += position_case(cid)
			n += 1
	return s / maxf(n, 1)
