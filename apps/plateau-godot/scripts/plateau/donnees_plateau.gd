class_name DonneesPlateau
extends RefCounted
## Données d’un plateau (même format que `packages/shared/src/plateau.ts`, étendu).
## Convention : dans le JSON, x et y sont les coordonnées du plan (mètres) et z la hauteur.
## Dans Godot : Vector3(x, z, y) (Y vers le haut).

var id: String = ""
var nom: String = ""
var cases: Dictionary = {}        # id -> Dictionary (type, x, y, z, quartier, emplacementBlink)
var ordre_ids: PackedStringArray = PackedStringArray()
var _suivants: Dictionary = {}    # id -> PackedStringArray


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
		var de: String = str(l["de"])
		if not p._suivants.has(de):
			p._suivants[de] = PackedStringArray()
		var liste: PackedStringArray = p._suivants[de]
		liste.append(str(l["vers"]))
		p._suivants[de] = liste
	return p


func a_case(case_id: String) -> bool:
	return cases.has(case_id)


func type_case(case_id: String) -> String:
	return str((cases[case_id] as Dictionary).get("type", "bleue"))


func position_case(case_id: String) -> Vector3:
	var c: Dictionary = cases[case_id]
	return Vector3(float(c["x"]), float(c.get("z", 0.0)), float(c["y"]))


func suivants(case_id: String) -> PackedStringArray:
	if _suivants.has(case_id):
		return _suivants[case_id]
	return PackedStringArray()


func est_embranchement(case_id: String) -> bool:
	return suivants(case_id).size() > 1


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
