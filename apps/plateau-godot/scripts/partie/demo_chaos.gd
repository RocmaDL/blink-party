class_name DemoChaos
extends RefCounted
## Les sorts du Chaos dans la démonstration : mêmes noms, mêmes phrases et même ordre que le serveur
## (`apps/server/src/cases/chaos`) : l’événement `chaos` d’abord, avec son camp, puis ce qu’il change.
## « Un Blink s’envole » et « Droit au Blink » demandent au plateau une place sûre : la démonstration s’en passe si elle n’en a pas.


## Sorts qui changeraient quelque chose maintenant.
static func possibles(demo: DemoPartie, j: Dictionary) -> Array[String]:
	var res: Array[String] = []
	var autres: Array = _autres(demo, j)
	for id: String in ToileChaos.SORTS:
		var oui: bool = true
		match id:
			"braquage":
				oui = int(j["pieces"]) > 0
			"retour_depart":
				oui = str(j["position"]) != demo.d.depart
			"blink_perdu":
				oui = int(j["blinks"]) > 0 and demo._classement()[-1] != j
			"purge":
				oui = demo.joueurs.any(func(o: Dictionary) -> bool: return int(o["nbObjets"]) > 0)
			"impot", "bombe":
				oui = demo.joueurs.any(func(o: Dictionary) -> bool: return int(o["pieces"]) > 3)
			"troc_total":
				oui = autres.any(func(o: Dictionary) -> bool: return o["pieces"] != j["pieces"])
			"boulet", "prison":
				oui = demo.tour < demo.tours_total
			"robin":
				oui = demo._classement()[0] != j and int(demo._classement()[0]["pieces"]) > 0
			"rejoue":
				oui = not bool(j.get("a_rejoue", false))
			"blink_cadeau":
				oui = int(j["blinks"]) < EconomieDemo.BLINKS_MAX and demo._classement()[0] != j
			"recul", "teleport_blink":
				oui = str(j["position"]) != demo.d.depart
		if oui:
			res.append(id)
	return res


## Joue le sort `id` : l’événement, puis ses effets.
static func jouer(demo: DemoPartie, j: Dictionary, id: String) -> Array:
	var qui: String = str(j["pseudo"])
	var r: Dictionary = EconomieDemo.CHAOS.get(id, {})
	var apres: Array = []
	var phrase: String = ""
	match id:
		"braquage":
			var butin: int = mini(int(r["max"]), ceili(int(j["pieces"]) * float(r["part"])))
			phrase = "%s se fait braquer et perd %s." % [qui, Recit.n_pieces(butin)]
			apres = DemoAttractions.depenser(demo, j, butin, "braquage")
		"retour_depart":
			phrase = "%s retourne à la case départ." % qui
			apres = [_deplacer(demo, j, [j["position"], demo.d.depart])]
		"blink_perdu":
			j["blinks"] = int(j["blinks"]) - 1
			demo.nb_perdus += 1
			phrase = "%s perd un Blink. %s" % [qui, "Il lui en reste %d." % int(j["blinks"]) if int(j["blinks"]) > 0 else "C’était le seul."]
		"purge":
			var n: int = 0
			for o: Dictionary in demo.joueurs:
				n += int(o["nbObjets"])
				o["nbObjets"] = 0
			demo.graines.clear()
			phrase = "%s déclenche la purge\u00a0: %s." % [qui, "les %d\u00a0objets de la table disparaissent" % n if n > 1 else "le seul objet de la table disparaît"]
		"impot":
			var total: int = 0
			for o: Dictionary in demo.joueurs:
				var perte: int = ceili(int(o["pieces"]) * float(r["part"]))
				total += perte
				apres += demo._perdre(o, perte, "impôt surprise")
			apres += DemoAttractions.verser(demo, null, total)
			phrase = "%s déclenche l’impôt\u00a0: la table perd %s en tout." % [qui, Recit.n_pieces(total)]
		"troc_total":
			var autres: Array = _autres(demo, j).filter(func(o: Dictionary) -> bool: return o["pieces"] != j["pieces"])
			var autre: Dictionary = autres[demo._rng.randi_range(0, autres.size() - 1)]
			var delta: int = int(autre["pieces"]) - int(j["pieces"])
			phrase = "%s et %s échangent tout\u00a0: %s passe de %d à %s." % [qui, autre["pseudo"], qui, int(j["pieces"]), Recit.n_pieces(int(autre["pieces"]))]
			apres = [demo.ev("scene", {"nom": "echange_pieces", "dureeMs": 4000, "donnees": {"joueurId": j["id"], "autreId": autre["id"], "delta": delta}})]
			apres += demo._transferer(autre, j, delta, "troc total") if delta > 0 else demo._transferer(j, autre, -delta, "troc total")
		"bombe":
			var victimes: Array = demo.joueurs.filter(func(o: Dictionary) -> bool:
				return int(o["pieces"]) > 0 and mini(demo.d.distance(str(j["position"]), str(o["position"])), demo.d.distance(str(o["position"]), str(j["position"]))) <= int(r["cases"]))
			var perdu: int = 0
			for o: Dictionary in victimes:
				perdu += mini(int(o["pieces"]), int(r["pieces"]))
				apres += demo._perdre(o, int(r["pieces"]), "bombe")
			apres += DemoAttractions.verser(demo, null, perdu)
			phrase = "La bombe de %s explose\u00a0: %d\u00a0joueur%s %s%s." % [qui, victimes.size(), "s perdent" if victimes.size() > 1 else " perd", Recit.n_pieces(perdu), " en tout" if victimes.size() > 1 else ""]
		"boulet":
			j["boulet"] = true
			phrase = "Un boulet pour %s\u00a0: son prochain dé est divisé par deux." % qui
		"prison":
			j["prison"] = true
			phrase = "%s file en prison et passera son prochain tour." % qui
		"recul":
			phrase = "%s recule de %d\u00a0cases." % [qui, int(r["cases"])]
			apres = [_deplacer(demo, j, demo._reculer(str(j["position"]), int(r["cases"])))]
		"blink_senvole":
			var avant: String = demo.case_blink
			demo.case_blink = demo._place_blink({})
			phrase = "Le Blink s’envole et se pose ailleurs."
			apres = [demo.ev("blink_deplace", {"de": avant, "vers": demo.case_blink})]
		"jackpot":
			phrase = "Jackpot\u00a0! %s gagne %s." % [qui, Recit.n_pieces(int(r["pieces"]))]
			apres = demo._gagner(j, int(r["pieces"]), "jackpot")
		"robin":
			var premier: Dictionary = demo._classement()[0]
			var pris: int = mini(int(premier["pieces"]), int(r["pieces"]))
			phrase = "%s prend %s à %s, premier du classement." % [qui, Recit.n_pieces(pris), premier["pseudo"]]
			apres = demo._transferer(premier, j, pris, "Robin des bois")
		"rejoue":
			j["rejouera"] = true
			phrase = "%s rejoue tout de suite." % qui
		"blink_cadeau":
			j["blinks"] = int(j["blinks"]) + 1
			demo.nb_offerts += 1
			phrase = "Blink gratuit\u00a0! %s en a maintenant %d." % [qui, int(j["blinks"])]
		"pluie":
			phrase = "Grâce à %s, chaque joueur gagne %s." % [qui, Recit.n_pieces(int(r["pieces"]))]
			for o: Dictionary in demo.joueurs:
				apres += demo._gagner(o, int(r["pieces"]), "pluie de pièces")
		"teleport_blink":
			phrase = "%s réapparaît %d\u00a0cases avant le Blink." % [qui, int(r["cases"])]
			apres = [_deplacer(demo, j, [j["position"], demo._reculer(demo.case_blink, int(r["cases"]))[-1]])]
		"cadeau_mystere":
			phrase = "Un colis arrive pour %s." % qui
			apres = demo._donner_objet(j, "chaos", "colis (inventaire plein)")
	return [demo.ev("chaos", {"joueurId": j["id"], "evenementChaos": id, "libelle": ToileChaos.SORTS[id][0], "description": phrase, "bon": ToileChaos.SORTS[id][1]})] + apres


static func _autres(demo: DemoPartie, j: Dictionary) -> Array:
	return demo.joueurs.filter(func(o: Dictionary) -> bool: return o["id"] != j["id"])


static func _deplacer(demo: DemoPartie, j: Dictionary, chemin: Array) -> Dictionary:
	j["position"] = str(chemin[-1])
	return demo.ev("deplacement", {"joueurId": j["id"], "chemin": chemin})
