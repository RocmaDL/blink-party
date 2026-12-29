class_name Regroupement
extends RefCounted
## Prépare un lot d’événements du serveur pour qu’un spectateur le comprenne (fonctions pures, testées par
## `test_regroupement.gd`). Le serveur émet dans l’ordre de ses calculs ; à l’écran il faut :
## 1. la cause avant l’effet : `objet_utilise` arrive après les pièces qu’il fait bouger, comme `chaos` sur les serveurs d’avant le
##    28/12/2026 (depuis, `chaos` porte `bon` et part avant ses effets : il reste où il est) ;
## 2. une seule scène par fait : 14 événements `pieces` du pot commun sont UNE action, pas 14 ;
## 3. rien en double : la scène « échange de pièces » et l’événement Chaos disent la même phrase.
## Aucun événement n’est perdu : chacun reste dans un groupe, donc il est acquitté.


## Groupes à jouer l’un après l’autre. Le premier événement de chaque groupe donne le type de l’animation.
static func regrouper(lot: Array) -> Array:
	var res: Array = []
	for e: Variant in _causes_d_abord(lot):
		if typeof(e) == TYPE_DICTIONARY and not res.is_empty() and _va_avec(res[res.size() - 1], e as Dictionary):
			(res[res.size() - 1] as Array).append(e)
		else:
			res.append([e])
	return res


static func type_de(e: Variant) -> String:
	return str((e as Dictionary).get("type", "")) if typeof(e) == TYPE_DICTIONARY else ""


static func identifiants(evs: Array) -> PackedStringArray:
	var res: PackedStringArray = PackedStringArray()
	for e: Variant in evs:
		if typeof(e) == TYPE_DICTIONARY and str((e as Dictionary).get("id", "")) != "":
			res.append(str((e as Dictionary)["id"]))
	return res


static func raison(e: Dictionary) -> String:
	return str(e.get("raison", ""))


## Vrai si `e` se joue en même temps que le groupe en cours.
static func _va_avec(groupe: Array, e: Dictionary) -> bool:
	if typeof(groupe[0]) != TYPE_DICTIONARY:
		return false
	var premier: Dictionary = groupe[0]
	var type: String = type_de(e)
	match type_de(premier):
		"pas":
			return type == "pas" and e.get("joueurId") == premier.get("joueurId")
		"blink_achete":
			return type == "pieces" and raison(e) == "Blink"
		"blink_vole":
			return type == "scene" and str(e.get("nom", "")) == "vol_blink"
		"deplacement", "rattrapage":
			return type == type_de(premier)
		"chaos":
			return type == "scene" and str(e.get("nom", "")) == "echange_pieces"
		"scene":
			# panier garni : la scène montre d’un coup ce que chacun reçoit
			return str(premier.get("nom", "")) == "evenement" and (type == "objet_gagne" and str(e.get("source", "")) == "evenement" \
					or type == "pieces" and raison(e) == "panier garni")
		"message":
			if annonce_du_tour(premier):
				return _tournesol_du_tour(e)
			return type == "pieces" and raison(e) == "peau de banane" or type == "citerne" and groupe.size() > 1
		"objet_utilise":
			return type == "message" and _annonce_piege(e)
		"pieces":
			if raison(premier) == "Station":
				return (type == "pieces" and raison(e) == "Station") or _suite_achat(e)
			if raison(premier) == "Serre" and type == "objet_gagne" and str(e.get("source", "")) == "serre":
				return true
			if raison(premier) == "Lunette" and type == "blink_deplace":
				return true
			if raison(premier) == "Pie" and (type == "blink_vole" or type == "scene" and str(e.get("nom", "")) == "vol_blink"):
				return true
			return type == "citerne" or type == "pieces" and famille(raison(e)) == famille(raison(premier))
		"pousse":
			# la vieille Pousse fane quand la troisième est plantée ; la Graine jouée dit la même chose
			return e.get("joueurId") == premier.get("joueurId") and (type == "pousse" or type == "objet_utilise" and str(e.get("objet", "")) == "graine")
		"crepuscule":
			return _du_crepuscule(e)
		"nouveaute":    # la dernière nouveauté fait tomber la nuit : une seule fois à l’écran
			return _nuit_annoncee(premier) and _du_crepuscule(e)
	return SES_PIECES.has(type_de(premier)) and (type == "citerne" or type == "pieces" and raison(e) == SES_PIECES[type_de(premier)])


## Moments qui montrent eux-mêmes les pièces qu’ils font bouger : type -> raison de ces pièces.
const SES_PIECES: Dictionary = {
	"tournesol": "Grand Tournesol", "citerne_videe": "Citerne", "cueillette": "Cueillette", "pie": "Pie", "peage": "Pousse", "duel_resultat": "Duel",
}


static func _du_crepuscule(e: Variant) -> bool:
	return type_de(e) == "crepuscule" or type_de(e) == "notion" and str((e as Dictionary).get("notion", "")) == "crepuscule"


static func _nuit_annoncee(e: Variant) -> bool:
	return type_de(e) == "nouveaute" and str((e as Dictionary).get("nouveaute", "")) == "final"


## « Tour 3 sur 8 : la navette 1 est ouverte. »
static func annonce_du_tour(e: Variant) -> bool:
	return type_de(e) == "message" and str((e as Dictionary).get("texte", "")).begins_with("Tour ")


## Le Tournesol qui change de côté tout seul, au début d’un tour.
static func _tournesol_du_tour(e: Variant) -> bool:
	return type_de(e) == "tournesol" and (e as Dictionary).get("joueurId") == null


## Les gains du mini-jeu portent chacun leur rang (« mini-jeu, rang 2 ») : une seule famille.
static func famille(r: String) -> String:
	return "mini-jeu" if r.begins_with("mini-jeu, rang") else r


static func _suite_achat(e: Dictionary) -> bool:
	return (type_de(e) == "objet_gagne" and str(e.get("source", "")) == "station") \
			or (type_de(e) == "rattrapage" and str(e.get("description", "")).begins_with("Remise"))


static func _annonce_piege(e: Dictionary) -> bool:
	return str(e.get("texte", "")).contains("pose un piège")


## Remonte chaque cause devant les effets qui la précèdent dans le lot.
static func _causes_d_abord(lot: Array) -> Array:
	var res: Array = []
	for e: Variant in lot:
		var type: String = type_de(e)
		var place: int = res.size()
		match type:
			"chaos" when not (e as Dictionary).has("bon"):
				# un serveur d’avant : ses effets sont devant lui, tout ce qui suit le dernier message ou la légende du Chaos
				while place > 0 and not (type_de(res[place - 1]) in ["message", "notion", "objet_utilise", "tour_joueur", "de", "paris", "pas"] \
						and not (type_de(res[place - 1]) == "notion" and str((res[place - 1] as Dictionary).get("notion", "")) != "chaos")):
					place -= 1
				# l’échange de pièces rejoint le groupe du Chaos, juste après lui
				for j: int in range(place, res.size()):
					if type_de(res[j]) == "scene" and str((res[j] as Dictionary).get("nom", "")) == "echange_pieces":
						res.insert(place, res.pop_at(j))
						break
			"objet_utilise":
				while place > 0 and (type_de(res[place - 1]) in ["pieces", "citerne", "deplacement"] \
						or (type_de(res[place - 1]) == "message" and _annonce_piege(res[place - 1] as Dictionary))):
					place -= 1
			"message":
				# « Léa glisse sur une peau de banane. » suit la perte de pièces
				if str((e as Dictionary).get("texte", "")).contains("peau de banane"):
					place = _avant_ses_pieces(res, "peau de banane")
				elif annonce_du_tour(e) and place > 0 and _tournesol_du_tour(res[place - 1]):
					place -= 1
			"pousse":
				if str((e as Dictionary).get("temps", "")) == "plantee" and place > 0 and type_de(res[place - 1]) == "pousse":
					place -= 1    # la nouvelle d’abord, l’ancienne fane ensuite
			"nouveaute":
				while _nuit_annoncee(e) and place > 0 and _du_crepuscule(res[place - 1]):
					place -= 1    # le groupe se joue comme la nouveauté : titre, phrase et boutique au complet
			"crepuscule":
				if place > 0 and type_de(res[place - 1]) == "notion" and str((res[place - 1] as Dictionary).get("notion", "")) == "crepuscule":
					place -= 1
			_:
				if SES_PIECES.has(type) and not _tournesol_du_tour(e):
					place = _avant_ses_pieces(res, SES_PIECES[type])
		res.insert(place, e)
	return res


## Place d’une cause arrivée après les pièces (et l’argent de la Citerne) qu’elle a fait bouger ; à la fin s’il n’y en a pas.
static func _avant_ses_pieces(res: Array, sa_raison: String) -> int:
	var place: int = res.size()
	var trouve: bool = false
	while place > 0 and (type_de(res[place - 1]) == "citerne" or type_de(res[place - 1]) == "pieces" and raison(res[place - 1] as Dictionary) == sa_raison):
		place -= 1
		trouve = trouve or type_de(res[place]) == "pieces"
	# ces pièces ont déjà leur cause juste devant elles : deux péages à la suite ne s’échangent rien
	if place > 0 and SES_PIECES.get(type_de(res[place - 1]), "") == sa_raison:
		return res.size()
	return place if trouve else res.size()
