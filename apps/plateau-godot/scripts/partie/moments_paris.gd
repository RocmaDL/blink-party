class_name MomentsParis
extends RefCounted
## Les paris des autres sur le dé du joueur actif (docs/superpowers/specs/2026-12-23-paris-sur-le-de.md). La télé n’en montre que
## deux choses : qui mise tout, dans la carte vedette pendant que le dé roule (`AnimateurPlateau._de`), puis ce que chacun gagne ou
## perd, à côté de sa ligne, une fois le dé arrêté. Le reste se lit au téléphone.


## Vrai si des paris comptent sur ce lancer. Un serveur plus ancien n’en parle pas.
static func en_jeu(ev: Dictionary) -> bool:
	return typeof(ev.get("paris")) == TYPE_DICTIONARY


## Ceux qui misent toutes leurs pièces : [{ joueurId, mise }], vide le plus souvent.
static func mises_tout(ev: Dictionary) -> Array[Dictionary]:
	return _objets((ev["paris"] as Dictionary).get("tout")) if en_jeu(ev) else ([] as Array[Dictionary])


## Événement `paris` : les pièces changent dans la colonne, une pastille dit de combien, la Citerne prend son nouveau total. Ne
## retient jamais l’action : le pion part en même temps.
static func regler(a: AnimateurPlateau, ev: Dictionary) -> void:
	var p: Plateau = a.plateau
	var resultats: Array[Dictionary] = compter(p, ev)
	p.interface.cartes.montrer_paris(resultats)
	if ev.get("citerne") != null:
		# sans les pièces qui coulent : le regard est déjà parti du dé vers la colonne, puis vers le pion
		p.interface.citerne.afficher(int(ev["citerne"]), true)
		p.afficher_citerne(int(ev["citerne"]), true)


## Le serveur donne le nouveau total de chacun, pas seulement la différence : l’état public, qui porte les mêmes pièces, peut
## arriver avant ou après sans que rien soit compté deux fois. Renvoie les résultats lisibles.
static func compter(p: Plateau, ev: Dictionary) -> Array[Dictionary]:
	var res: Array[Dictionary] = []
	for r: Dictionary in _objets(ev.get("resultats")):
		var j: Dictionary = p.joueur(str(r.get("joueurId", "")))
		if j.is_empty():
			continue
		j["pieces"] = maxi(int(r.get("pieces", int(j["pieces"]) + int(r.get("delta", 0)))), 0)
		res.append({"id": str(j["id"]), "delta": int(r.get("delta", 0)), "pieces": int(j["pieces"]), "serie": int(r.get("serie", 0)), "bonus": int(r.get("bonus", 0))})
	return res


## Pari réglé à l’avance (`pari_avance`) : le résultat à côté de la ligne du parieur, comme les autres.
static func regler_avance(a: AnimateurPlateau, ev: Dictionary) -> void:
	var r: Array[Dictionary] = compter_avance(a.plateau, ev)
	a.plateau.interface.cartes.montrer_paris(r)


static func compter_avance(p: Plateau, ev: Dictionary) -> Array[Dictionary]:
	return compter(p, {"resultats": [{"joueurId": ev.get("joueurId", ""), "delta": ev.get("delta", 0), "pieces": ev.get("pieces")}]}) if ev.get("pieces") != null \
			else compter(p, {"resultats": [{"joueurId": ev.get("joueurId", ""), "delta": ev.get("delta", 0)}]})


static func _objets(v: Variant) -> Array[Dictionary]:
	var res: Array[Dictionary] = []
	if typeof(v) == TYPE_ARRAY:
		for x: Variant in v:
			if typeof(x) == TYPE_DICTIONARY:
				res.append(x)
	return res
