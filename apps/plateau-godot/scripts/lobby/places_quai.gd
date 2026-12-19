class_name PlacesQuai
extends RefCounted
## Attribution stable des huit emplacements du quai, indépendante du rendu.

const NB_PLACES: int = 8


static func nouveaux_ids(anciens: Array[String], actuels: Array[String]) -> Array[String]:
	var presents: Dictionary = {}
	for id: String in anciens:
		presents[id] = true
	var resultat: Array[String] = []
	for id: String in actuels:
		if not presents.has(id) and not resultat.has(id):
			resultat.append(id)
	return resultat


static func doit_animer_arrivee(premier_etat: bool, anciens: Array[String], id: String) -> bool:
	return not premier_etat and not anciens.has(id)


static func reconcilier(ids: Array[String], precedents: Dictionary) -> Dictionary:
	var actifs: Dictionary = {}
	for id: String in ids:
		if id != "":
			actifs[id] = true

	var places: Dictionary = {}
	var utilisees: Dictionary = {}
	for id: String in ids:
		if not actifs.has(id) or not precedents.has(id):
			continue
		var place: int = int(precedents[id])
		if place >= 0 and place < NB_PLACES and not utilisees.has(place):
			places[id] = place
			utilisees[place] = true

	for id: String in ids:
		if id == "" or places.has(id):
			continue
		for place: int in range(NB_PLACES):
			if not utilisees.has(place):
				places[id] = place
				utilisees[place] = true
				break
	return places
