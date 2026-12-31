class_name DemoAttractions
extends RefCounted
## Les attractions dans la démonstration : même contrat, mêmes prix et même ordre d’événements que le serveur
## (`apps/server/src/attractions`, `duel-moteur.ts`, `pousses-moteur.ts`…). Coroutines appelées par `DemoPartie`.

const ATTRACTION_DE: Dictionary = {"serre": "serre", "lunette": "lunette", "vol_blink": "pie", "cueillette": "cueillette"}
const NOMS: Dictionary = {"serre": "La Serre", "lunette": "La Lunette", "pie": "La Pie", "cueillette": "La Cueillette"}
const QUARTIERS: Dictionary = {"potager": "Le Potager", "observatoire": "L’Observatoire", "port": "Le Port", "verger": "Le Verger", "clairiere": "La Clairière",
	"grue": "Le quai de la Grue", "lanternes": "Le quai des Lanternes", "caisses": "Le quai aux Caisses", "jetee": "La Jetée"}
const REFLEXION: float = 4.5
const REFLEXION_POMME: float = 2.6


# ---------------------------------------------------------------- Citerne

## Des pièces perdues coulent dans la Citerne, jusqu’à son maximum. Sans Citerne, elles disparaissent.
static func verser(demo: DemoPartie, jid: Variant, montant: int) -> Array:
	if not demo.d.a_mecanique("citerne"):
		return []
	var verse: int = mini(montant, EconomieDemo.CITERNE_MAX - demo.citerne)
	if verse <= 0:
		return []
	demo.citerne += verse
	return [demo.ev("citerne", {"joueurId": jid, "delta": verse, "total": demo.citerne})]


## Pièces perdues sur le plateau : la perte, puis ce qui coule dans la Citerne.
static func depenser(demo: DemoPartie, j: Dictionary, montant: int, raison: String) -> Array:
	var retire: int = mini(montant, int(j["pieces"]))
	return demo._perdre(j, montant, raison) + (verser(demo, j["id"], retire) if retire > 0 else [])


static func vider(demo: DemoPartie, j: Dictionary) -> Array:
	var montant: int = demo.citerne
	demo.citerne = EconomieDemo.CITERNE_RESTE
	return [demo.ev("citerne_videe", {"joueurId": j["id"], "montant": montant, "total": demo.citerne})] + demo._gagner(j, montant, "Citerne")


# ---------------------------------------------------------------- Tournesol, Crépuscule

## Le joueur paie pour l’autre route (« tournesol », « pieces », « citerne »), si `vers` est celle qui est fermée.
static func ouvrir_la_route(demo: DemoPartie, j: Dictionary, de: String, vers: String) -> Array:
	var cote: String = demo.d.aiguillage_du_lien(de, vers)
	if cote == "" or cote == demo.cote:
		return []
	demo.cote = cote
	return depenser(demo, j, EconomieDemo.TOURNESOL_PRIX, "Grand Tournesol") + [demo.ev("tournesol", {"vers": cote, "joueurId": j["id"]})]


## Sans de quoi payer, il n’y a qu’une route.
static func routes(demo: DemoPartie, j: Dictionary, de: String, suites: PackedStringArray) -> PackedStringArray:
	if int(j["pieces"]) >= EconomieDemo.TOURNESOL_PRIX and demo.ouverte(Evolution.palier_tournesol(demo.d)):
		return suites
	var res: PackedStringArray = PackedStringArray()
	for s: String in suites:
		var c: String = demo.d.aiguillage_du_lien(de, s)
		if c == "" or c == demo.cote:
			res.append(s)
	return res


static func du_soir(demo: DemoPartie) -> bool:
	return demo.tour >= EconomieDemo.debut_crepuscule(demo.tours_total, demo.d)


# ---------------------------------------------------------------- Pousses

static func planter(demo: DemoPartie, j: Dictionary, cid: String) -> Array:
	var evs: Array = []
	var siennes: Array = demo.pousses.filter(func(p: Dictionary) -> bool: return p["joueurId"] == j["id"])
	var places: int = EconomieDemo.POUSSES_PAR_JOUEUR_DES_5 if Pousses.grandissent(demo.d) and demo.joueurs.size() >= 5 else EconomieDemo.POUSSES_PAR_JOUEUR
	if siennes.size() >= places:
		demo.pousses.erase(siennes[0])
		evs.append(demo.ev("pousse", {"joueurId": j["id"], "caseId": siennes[0]["caseId"], "temps": "fanee"}))
	demo.pousses.append({"caseId": cid, "joueurId": j["id"], "tour": demo.tour})
	return evs + [demo.ev("pousse", {"joueurId": j["id"], "caseId": cid, "temps": "plantee"}),
		demo.ev("objet_utilise", {"joueurId": j["id"], "objet": "graine", "effet": "%s plante une Graine." % j["pseudo"]})]


## Un stade de plus à chaque tour de table. Sans âge, ou sur l’ancien plateau, elle ne grandit pas.
static func stade(demo: DemoPartie, p: Dictionary) -> int:
	return clampi(demo.tour - int(p["tour"]) + 1, 1, 3) if p.has("tour") and Pousses.grandissent(demo.d) else 2


static func montant_peage(demo: DemoPartie, p: Dictionary) -> int:
	var base: int = EconomieDemo.PEAGE_STADES[stade(demo, p) - 1] if p.has("tour") and Pousses.grandissent(demo.d) else EconomieDemo.PEAGE
	return base * demo.facteur()


## Comme `EtatPublic.plateau.pousses` : l’âge et le péage du moment, jamais le tour où on l’a plantée.
static func pousses_publiques(demo: DemoPartie) -> Array:
	return demo.pousses.map(func(p: Dictionary) -> Dictionary:
		return {"caseId": p["caseId"], "joueurId": p["joueurId"], "stade": stade(demo, p), "peage": montant_peage(demo, p)})


static func peut_planter(demo: DemoPartie, cid: String) -> bool:
	return demo.d.a_mecanique("pousses") and demo.d.a_case(cid) and demo.type_case(cid) in ["bleue", "rouge"] and not demo.pousses.any(func(p: Dictionary) -> bool: return p["caseId"] == cid)


static func peage(demo: DemoPartie, j: Dictionary, cid: String) -> Array:
	for p: Dictionary in demo.pousses:
		if p["caseId"] == cid and p["joueurId"] != j["id"]:
			var montant: int = mini(int(j["pieces"]), montant_peage(demo, p))
			if montant > 0:
				return [demo.ev("peage", {"joueurId": j["id"], "proprietaireId": p["joueurId"], "caseId": cid, "montant": montant})] \
					+ demo._transferer(j, demo.joueur(p["joueurId"]), montant, "Pousse")
	return []


# ---------------------------------------------------------------- duel

static func adversaire(demo: DemoPartie, j: Dictionary) -> Dictionary:
	var riche: Dictionary = {}
	if demo.d.type_case(str(j["position"])) == "depart" or not demo.ouverte(Evolution.palier_duels(demo.d)):
		return riche
	for o: Dictionary in demo.joueurs:
		if o["id"] != j["id"] and o["position"] == j["position"] and (riche.is_empty() or int(o["pieces"]) > int(riche["pieces"])):
			riche = o
	return riche if not riche.is_empty() and int(riche["pieces"]) + int(j["pieces"]) > 0 else {}


static func duel(demo: DemoPartie, j: Dictionary, autre: Dictionary, des: Array = []) -> void:
	var mise: int = EconomieDemo.DUEL_MISE * demo.facteur()
	demo.etape = "duel"
	demo.duel = {"attaquantId": j["id"], "defenseurId": autre["id"], "mise": mise, "valeurs": {}}
	demo.publier_etat()
	await demo.lot([demo.ev("duel", {"attaquantId": j["id"], "defenseurId": autre["id"], "caseId": j["position"], "mise": mise})])
	demo.attendus = [j["id"], autre["id"]]
	demo.publier_etat()
	var a: int = int(des[0]) if des.size() == 2 else demo._rng.randi_range(1, 6)
	var b: int = int(des[1]) if des.size() == 2 else demo._rng.randi_range(1, 6)
	await demo.attendre(1.6)
	(demo.duel["valeurs"] as Dictionary)[j["id"]] = a
	demo.attendus = [autre["id"]]
	demo.publier_etat()
	await demo.attendre(1.2)
	(demo.duel["valeurs"] as Dictionary)[autre["id"]] = b
	demo.attendus = []
	demo.publier_etat()
	var gagnant: Dictionary = {} if a == b else (j if a > b else autre)
	var perdant: Dictionary = {} if a == b else (autre if a > b else j)
	var montant: int = 0 if gagnant.is_empty() else mini(mise, int(perdant["pieces"]))
	var evs: Array = [demo.ev("duel_resultat", {"attaquantId": j["id"], "defenseurId": autre["id"], "valeurs": (demo.duel["valeurs"] as Dictionary).duplicate(),
		"gagnantId": gagnant["id"] if not gagnant.is_empty() else null, "montant": montant})]
	if montant > 0:
		evs += demo._transferer(perdant, gagnant, montant, "Duel")
	await demo.lot(evs)
	demo.duel = {}


# ---------------------------------------------------------------- haltes

## L’attraction de cette case, si le joueur peut y faire quelque chose ; "" sinon.
static func ici(demo: DemoPartie, j: Dictionary, cid: String) -> String:
	var id: String = str(ATTRACTION_DE.get(demo.type_case(cid), ""))
	return id if id != "" and options(demo, j, id).any(func(o: Dictionary) -> bool: return bool(o["disponible"])) else ""


static func _option(o: Dictionary, raison: String) -> Dictionary:
	o["disponible"] = raison == ""
	if raison != "":
		o["raison"] = raison
	return o


static func _manque(j: Dictionary, prix: int) -> String:
	return "" if int(j["pieces"]) >= prix else "Il te manque %s" % Recit.n_pieces(prix - int(j["pieces"]))


static func options(demo: DemoPartie, j: Dictionary, id: String) -> Array:
	match id:
		"serre":
			var plein: String = "Tes %d places sont prises" % EconomieDemo.INVENTAIRE_MAX if int(j["nbObjets"]) >= EconomieDemo.INVENTAIRE_MAX else ""
			var tarif: Array = (EconomieDemo.PEAGE_STADES if Pousses.grandissent(demo.d) else [EconomieDemo.PEAGE]).map(func(n: int) -> int: return n * demo.facteur())
			var detail: String = ", puis ".join([Recit.n_pieces(tarif[0])] + tarif.slice(1).map(func(n: int) -> String: return str(n)))
			return [_option({"id": "graine", "libelle": "Une Graine", "detail": "Qui passe sur ta Pousse te paie %s" % detail, "prix": EconomieDemo.PRIX_GRAINE},
				plein if plein != "" else _manque(j, EconomieDemo.PRIX_GRAINE))]
		"lunette":
			var res: Array = []
			for q: String in demo.d.noms_quartiers():
				if not places_blink(demo, q).is_empty():
					var nom: String = str(QUARTIERS.get(q, q))
					res.append(_option({"id": "quartier:" + q, "libelle": nom, "prix": EconomieDemo.LUNETTE_PRIX, "quartier": q}, _manque(j, EconomieDemo.LUNETTE_PRIX)))
			return res
		"pie":
			return _options_pie(demo, j)
	var panier: int = int(demo.attraction.get("cueillette", {}).get("panier", 0))
	var cueillir: Dictionary = _option({"id": "cueillir", "libelle": "Encore une" if panier > 0 else "Cueillir une pomme", "detail": "%s de plus" % Recit.n_pieces(EconomieDemo.CUEILLETTE_PAR_POMME)}, "")
	return [cueillir, _option({"id": "garder", "libelle": "Je garde", "detail": Recit.n_pieces(panier)}, "")] if panier > 0 else [cueillir]


static func _options_pie(demo: DemoPartie, j: Dictionary) -> Array:
	var prix: int = demo.prix_pour(j) + EconomieDemo.PIE_SUPPLEMENT_BLINK
	var pieces: Array = []
	var blinks: Array = []
	for v: Dictionary in demo._classement():
		if v["id"] == j["id"]:
			continue
		var abri: String = "Protégé" if int(v["immunite"]) > 0 else ""
		var o: Dictionary = {"id": "pieces:%s" % v["id"], "libelle": v["pseudo"], "joueurId": v["id"]}
		if int(v["pieces"]) > 0:
			o["detail"] = Recit.n_pieces(mini(int(v["pieces"]), EconomieDemo.PIE_VOL))
		pieces.append(_option(o, abri if abri != "" else ("" if int(v["pieces"]) > 0 else "Aucune pièce")))
		var bloque: String = _manque(j, prix)
		if bloque == "":
			bloque = abri if abri != "" else ("" if int(v["blinks"]) > 0 else "Aucun Blink")
		blinks.append(_option({"id": "blink:%s" % v["id"], "libelle": v["pseudo"], "detail": "1\u00a0Blink", "prix": prix, "joueurId": v["id"]}, bloque))
	return pieces + blinks


static func places_blink(demo: DemoPartie, quartier: String) -> Array:
	var res: Array = []
	for cid: String in demo.d.emplacements_blink:
		if demo.d.quartier(cid) == quartier and cid != demo.case_blink and demo.joueurs.all(func(o: Dictionary) -> bool:
				return demo.d.distance(str(o["position"]), cid) >= EconomieDemo.DISTANCE_BLINK):
			res.append(cid)
	return res


static func _question(demo: DemoPartie, j: Dictionary, id: String, reflexion: float) -> void:
	demo.attraction["options"] = options(demo, j, id)
	demo.attendus = [j["id"]]
	demo.publier_etat()
	await demo.attendre(reflexion)
	demo.attendus = []


## Halte complète : arrivée, choix (au hasard, ou `choix` pour les captures), effet.
static func halte(demo: DemoPartie, j: Dictionary, id: String, choix: Array = []) -> void:
	demo.etape = "attraction"
	var consignes: Dictionary = {"serre": "Achète une Graine à planter", "lunette": "Où envoyer le Blink\u00a0?", "pie": "Que veux-tu prendre\u00a0?",
		"cueillette": "%d\u00a0pommes, dont une véreuse" % EconomieDemo.CUEILLETTE_POMMES}
	demo.attraction = {"id": id, "joueurId": j["id"], "nom": NOMS[id], "consigne": consignes[id], "options": options(demo, j, id)}
	if id == "cueillette":
		demo.attraction["cueillette"] = {"panier": 0, "cueillies": 0, "pommes": EconomieDemo.CUEILLETTE_POMMES}
	demo.publier_etat()
	await demo.lot([demo.ev("attraction", {"joueurId": j["id"], "attraction": id, "caseId": j["position"]})])
	if id == "cueillette":
		await _cueillir(demo, j, choix)
	else:
		await _question(demo, j, id, REFLEXION)
		var libres: Array = (demo.attraction["options"] as Array).filter(func(o: Dictionary) -> bool: return bool(o["disponible"]))
		var prise: String = str(choix[0]) if not choix.is_empty() else (str(libres[demo._rng.randi_range(0, libres.size() - 1)]["id"]) if not libres.is_empty() and demo._rng.randf() < 0.7 else "passer")
		demo.publier_etat()
		await demo.lot(_effet(demo, j, prise))
	demo.attraction = {}


static func _effet(demo: DemoPartie, j: Dictionary, choix: String) -> Array:
	var cible: String = choix.get_slice(":", 1)
	if choix == "graine":
		j["nbObjets"] = int(j["nbObjets"]) + 1
		demo.graines[j["id"]] = int(demo.graines.get(j["id"], 0)) + 1
		return depenser(demo, j, EconomieDemo.PRIX_GRAINE, "Serre") + [demo.ev("objet_gagne", {"joueurId": j["id"], "source": "serre"})]
	if choix.begins_with("quartier:"):
		var places: Array = places_blink(demo, cible)
		var avant: String = demo.case_blink
		var evs: Array = depenser(demo, j, EconomieDemo.LUNETTE_PRIX, "Lunette")
		if places.is_empty():
			return evs
		demo.case_blink = str(places[demo._rng.randi_range(0, places.size() - 1)])
		return evs + [demo.ev("blink_deplace", {"de": avant, "vers": demo.case_blink})]
	if choix.begins_with("pieces:"):
		var v: Dictionary = demo.joueur(cible)
		var montant: int = mini(int(v["pieces"]), EconomieDemo.PIE_VOL)
		return [demo.ev("pie", {"voleurId": j["id"], "victimeId": v["id"], "montant": montant})] + demo._transferer(v, j, montant, "Pie")
	if choix.begins_with("blink:"):
		var paiement: Array = demo._perdre(j, demo.prix_pour(j) + EconomieDemo.PIE_SUPPLEMENT_BLINK, "Pie")
		return paiement + demo._chiper_blink(j, demo.joueur(cible))
	return []


## Pomme après pomme : `choix` dit si chacune est bonne (captures), sinon le hasard du serveur, une véreuse sur six.
static func _cueillir(demo: DemoPartie, j: Dictionary, choix: Array) -> void:
	var c: Dictionary = demo.attraction["cueillette"]
	var envie: Array = [1.0, 1.0, 0.75, 0.3, 0.1]
	while true:
		await _question(demo, j, "cueillette", REFLEXION_POMME)
		var n: int = int(c["cueillies"])
		var encore: bool = n < choix.size() if not choix.is_empty() else demo._rng.randf() < float(envie[mini(n, 4)])
		if not encore:
			await demo.lot(_garder(demo, j, c))
			return
		var bonne: bool = bool(choix[n]) if not choix.is_empty() else demo._rng.randi_range(1, EconomieDemo.CUEILLETTE_POMMES - n) > 1
		c["cueillies"] = n + 1 if bonne else n
		c["panier"] = int(c["panier"]) + EconomieDemo.CUEILLETTE_PAR_POMME if bonne else 0
		var evs: Array = [demo.ev("cueillette", {"joueurId": j["id"], "temps": "pomme", "bonne": bonne, "panier": c["panier"], "cueillies": c["cueillies"]})]
		demo.publier_etat()
		if bonne and int(c["cueillies"]) < EconomieDemo.CUEILLETTE_POMMES - 1:
			await demo.lot(evs)
			continue
		if bonne:
			evs += _garder(demo, j, c)
		else:
			evs.append(demo.ev("cueillette", {"joueurId": j["id"], "temps": "fin", "bonne": false, "panier": 0, "cueillies": c["cueillies"]}))
		await demo.lot(evs)
		return


static func _garder(demo: DemoPartie, j: Dictionary, c: Dictionary) -> Array:
	return [demo.ev("cueillette", {"joueurId": j["id"], "temps": "fin", "bonne": true, "panier": c["panier"], "cueillies": c["cueillies"]})] + demo._gagner(j, int(c["panier"]), "Cueillette")


# ---------------------------------------------------------------- captures

const MECANIQUE_DU_MOMENT: Dictionary = {
	"tournesol": "tournesol", "citerne": "citerne", "citerne_perte": "citerne", "lunette": "lunette", "cueillette": "cueillette",
	"cueillette_vereuse": "cueillette", "pousse": "pousses", "peage": "pousses",
}


## Un seul moment (`--moment=tournesol`, `citerne`, `serre`, `lunette`, `pie`, `pie_blink`, `cueillette`, `cueillette_vereuse`,
## `pousse`, `peage`, `duel`, `duel_egalite`, `crepuscule`, `manche`). Faux si ce n’en est pas un.
static func moment(demo: DemoPartie, lequel: String) -> bool:
	var mecanique: String = str(MECANIQUE_DU_MOMENT.get(lequel, ""))
	if mecanique != "" and not demo.d.a_mecanique(mecanique):
		push_warning("%s n’a pas « %s »" % [demo.d.nom, mecanique])
		return true
	var j: Dictionary = demo.joueur(demo.actif)
	var autre: Dictionary = demo.joueurs[0] if demo.joueurs[0] != j else demo.joueurs[1]
	j["pieces"] = maxi(int(j["pieces"]), 24)
	autre["pieces"] = maxi(int(autre["pieces"]), 17)
	match lequel:
		"depart":    # « Qui commence ? », puis l’ordre de passage
			demo.actif = ""
			await demo.debut_de_partie()
		"manche":
			await demo._annoncer_manche()
		"route":    # un embranchement, puis la Serre dépassée : sans pièce, personne ne s’y arrête
			j["position"] = "P01"
			j["pieces"] = 0
			await demo.tour_de(demo.actif, 5, ["B1a", "B1c"])
		"tournesol":    # deux cases avant la Citerne : le choix, puis on paie l’autre route
			j["position"] = "CS2"
			var fermee: String = "ouest" if demo.cote == "est" else "est"
			await demo.tour_de(demo.actif, 3, [demo.d.route_du_tournesol(fermee)[1]])
		"citerne":
			demo.citerne = 23
			j["position"] = "CS1"
			await demo.tour_de(demo.actif, 2)
		"citerne_perte":    # une case rouge : les pièces coulent
			for cid: String in demo.d.ordre_ids:
				if demo.d.type_case(cid) == "rouge" and demo.d.quartier(cid) == "potager":
					j["position"] = cid
			j["pieces"] = maxi(int(j["pieces"]), 9)
			demo.publier_etat()
			await demo.attendre(2.5)
			await demo._effet_case(j, str(j["position"]))
		"serre":
			await _venir(demo, j, "serre", ["graine"])
		"lunette":
			var libres: Array = options(demo, j, "lunette")
			await _venir(demo, j, "lunette", [libres[-1]["id"]])
		"pie":
			await _venir(demo, j, "pie", ["pieces:%s" % autre["id"]])
		"pie_blink":
			autre["blinks"] = 2
			j["pieces"] = demo.prix_pour(j) + EconomieDemo.PIE_SUPPLEMENT_BLINK + 3
			await _venir(demo, j, "pie", ["blink:%s" % autre["id"]])
		"cueillette":
			await _venir(demo, j, "cueillette", [true, true, true])
		"cueillette_vereuse":
			await _venir(demo, j, "cueillette", [true, true, false])
		"pousse":
			j["position"] = "P05" if peut_planter(demo, "P05") else _case_a_planter(demo)
			demo.publier_etat()
			await demo.attendre(2.5)
			await demo.lot(planter(demo, j, str(j["position"])))
		"peage":
			var cid: String = _case_a_planter(demo)
			demo.pousses.append({"caseId": cid, "joueurId": autre["id"], "tour": demo.tour - 2})    # deux tours plus tard : une citrouille
			j["position"] = str(demo._reculer(cid, 2)[-1])
			await demo.tour_de(demo.actif, 4)
		"duel", "duel_egalite":
			var ou: String = _case_a_planter(demo)
			autre["position"] = ou
			j["position"] = ou
			demo.publier_etat()
			await demo.attendre(2.5)
			await duel(demo, j, autre, [6, 2] if lequel == "duel" else [4, 4])
			demo.etape = "fin"
			demo.publier_etat()
		"crepuscule":
			demo.tour = EconomieDemo.debut_crepuscule(demo.tours_total, demo.d)
			demo.actif = ""
			demo.etape = ""
			demo.publier_etat()
			await demo._annoncer_manche()
		_:
			return false
	return true


## Une case bleue ou rouge de l’anneau, libre : celles des captures d’abord, sinon la première venue.
static func _case_a_planter(demo: DemoPartie) -> String:
	for cid: String in PackedStringArray(["P10", "P11", "P19", "P20", "P29", "P05"]) + demo.d.ordre_ids:
		var libre: bool = not demo.pousses.any(func(p: Dictionary) -> bool: return p["caseId"] == cid)
		if libre and cid != demo.case_blink and demo.d.a_case(cid) and demo.type_case(cid) in ["bleue", "rouge"]:
			return cid
	return "P10"


## Le pion arrive en marchant, fait halte, puis finit son lancer.
static func _venir(demo: DemoPartie, j: Dictionary, id: String, choix: Array) -> void:
	for cid: String in PackedStringArray([str(j["position"])]) + demo.d.ordre_ids:    # `--case=P12` : la seconde Serre
		if ATTRACTION_DE.get(demo.d.type_case(cid), "") == id:
			j["position"] = str(demo._reculer(cid, 1)[-1])
			demo.joueurs[2]["position"] = demo.d.suivants(cid)[0]    # un voisin sur la case d’après, comme en vraie partie
			demo.choix_prevu = choix
			await demo.tour_de(demo.actif, 2, [cid])
			return
