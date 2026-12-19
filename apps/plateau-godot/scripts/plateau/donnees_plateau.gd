class_name DonneesPlateau
extends RefCounted
## Données d’un plateau (même format que `packages/shared/src/plateau.ts`, étendu).
## Convention : dans le JSON, x et y sont les coordonnées du plan (mètres) et z la hauteur.
## Dans Godot : Vector3(x, z, y) (Y vers le haut).

var id: String = ""
var nom: String = ""
var cases: Dictionary = {}        # id -> Dictionary (type, x, y, z, quartier, emplacementBlink)
var ordre_ids: PackedStringArray = PackedStringArray()
var liens: Array = []             # [{de, vers, navette?, navetteRetour?}]
var emplacements_blink: PackedStringArray = PackedStringArray()
var navettes: Array = []          # [{id, de, vers, cases: [..]}]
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
	for n: Dictionary in d.get("navettes", []):
		p.navettes.append(n)
		for cid: Variant in n.get("cases", []):
			p._case_navette[str(cid)] = int(n["id"])
	return p


func a_case(case_id: String) -> bool:
	return cases.has(case_id)


func type_case(case_id: String) -> String:
	return str((cases[case_id] as Dictionary).get("type", "bleue"))


## Vrai si le pas de `de` vers `vers` doit réorienter la caméra : frontière de quartier, ou sortie
## d’une navette. Arriver sur une case de navette ne change rien (la caméra garde l’angle du
## départ, voir `Plateau.yaw_pour_case`).
func quartier_change(de: String, vers: String) -> bool:
	if not a_case(de) or not a_case(vers):
		return false
	if navette_de_case(vers) != 0:
		return false
	if navette_de_case(de) != 0:
		return true
	return quartier(de) != quartier(vers)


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


func suivants(case_id: String) -> PackedStringArray:
	if _suivants.has(case_id):
		return _suivants[case_id]
	return PackedStringArray()


## Suites possibles quand la navette `navette_ouverte` est la seule utilisable.
func suivants_ouverts(case_id: String, navette_ouverte: int) -> PackedStringArray:
	var res: PackedStringArray = PackedStringArray()
	for s: String in suivants(case_id):
		var n: int = navette_du_lien(case_id, s)
		if n == 0 or n == navette_ouverte:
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


## Point central du plateau (plan), utile à la caméra d’ensemble.
func centre() -> Vector3:
	var s: Vector3 = Vector3.ZERO
	var n: int = 0
	for cid: String in ordre_ids:
		if navette_de_case(cid) == 0:
			s += position_case(cid)
			n += 1
	return s / maxf(n, 1)
