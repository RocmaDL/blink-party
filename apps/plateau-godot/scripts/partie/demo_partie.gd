class_name DemoPartie
extends Node
## Mini-serveur de démonstration : produit les mêmes `etat` et `evenements` que le serveur
## de jeu (protocole.ts) et les confie à `Partie`, puis attend l’acquittement de chaque lot.
## Sert aux captures, à la vidéo et au mode autonome (aucune page Next).

const JOUEURS: Array = [
	["j1", "Léa", "anneau", "tomate"], ["j2", "Samir", "croissant", "ciel"], ["j3", "Jo", "comete", "pomme"],
	["j4", "Nadia", "caillou", "lilas"], ["j5", "Tom", "soleil", "mandarine"], ["j6", "Inès", "nuage", "lagon"],
	["j7", "Maxime", "satellite", "rose"], ["j8", "Zoé", "fusee", "lune"],
]

var partie: Partie
var d: DonneesPlateau
var joueurs: Array = []
var tour: int = 1
var tours_total: int = 8
var navette: int = 1
var case_blink: String = "P02"
var actif: String = ""
var etape: String = ""
var pas_restants: int = -1
var phase: String = "tour_joueur"
var _n_ev: int = 0
var _rng: RandomNumberGenerator = RandomNumberGenerator.new()


func demarrer(p: Partie, nb_joueurs: int = 6) -> void:
	partie = p
	d = p.plateau.donnees
	_rng.seed = 18122026
	for i: int in range(nb_joueurs):
		var j: Array = JOUEURS[i]
		joueurs.append({"id": j[0], "pseudo": j[1], "astre": j[2], "couleur": j[3], "position": "P00", "pieces": [14, 9, 21, 6, 17, 12, 8, 11][i], "blinks": [1, 0, 2, 0, 1, 0, 0, 1][i], "estBot": false, "connecte": true})


func etat_public() -> Dictionary:
	return {
		"version": 1, "code": "DEMO", "phase": phase, "tour": tour, "reglages": {"toursTotal": tours_total},
		"ordre": joueurs.map(func(j: Dictionary) -> String: return str(j["id"])),
		"joueurActifId": actif if actif != "" else null, "etape": etape if etape != "" else null,
		"pasRestants": pas_restants if pas_restants >= 0 else null,
		"joueurs": joueurs.duplicate(true),
		"plateau": {"id": "potager-saturne", "navetteOuverte": navette, "caseBlink": case_blink, "prixBlink": 15},
	}


func publier_etat() -> void:
	partie.recevoir_etat(etat_public())


func ev(type: String, extra: Dictionary = {}) -> Dictionary:
	_n_ev += 1
	var e: Dictionary = {"id": "e%d" % _n_ev, "tour": tour, "type": type}
	e.merge(extra)
	return e


## Envoie un lot et attend son acquittement.
func lot(evenements: Array) -> void:
	partie.recevoir_evenements(evenements)
	var ids: PackedStringArray = await partie.lecteur.lot_joue
	while ids.is_empty() and not evenements.is_empty():
		ids = await partie.lecteur.lot_joue


func joueur(id: String) -> Dictionary:
	for j: Dictionary in joueurs:
		if str(j["id"]) == id:
			return j
	return {}


func attendre(s: float) -> void:
	await get_tree().create_timer(s).timeout


# ---------------------------------------------------------------- scénarios

## Visite guidée de l’introduction (option `--visite`) : les trois parties à la suite, puis le dé d’ordre.
func scenario_visite() -> void:
	phase = "introduction"
	publier_etat()
	await attendre(1.0)
	var evs: Array = []
	for k: int in [1, 2, 3]:
		evs.append(ev("scene", {"nom": "visite_plateau", "dureeMs": int(Rythme.duree("visite_partie") * 1000), "donnees": {"partie": k, "total": 3}}))
	for e: Dictionary in evs:
		await lot([e])
	await debut_de_partie()


## Début de partie : tous sur la case de départ, dé d’ordre, annonce de la manche et survol.
func debut_de_partie() -> void:
	phase = "ordre_passage"
	actif = ""
	etape = ""
	publier_etat()
	await attendre(1.0)
	var valeurs: Dictionary = {}
	var rang: Array = []
	for j: Dictionary in joueurs:
		valeurs[j["id"]] = _rng.randi_range(1, 6)
	rang = joueurs.map(func(j: Dictionary) -> String: return str(j["id"]))
	rang.sort_custom(func(a: String, b: String) -> bool: return int(valeurs[a]) > int(valeurs[b]) or (int(valeurs[a]) == int(valeurs[b]) and a < b))
	var reordonnes: Array = []
	for r: String in rang:
		reordonnes.append(joueur(r))
	joueurs = reordonnes
	await lot([ev("ordre_passage", {"valeurs": valeurs, "ordre": rang})])
	phase = "annonce_tour"
	publier_etat()
	await lot([ev("message", {"texte": "Tour %d sur %d : la navette %d est ouverte." % [tour, tours_total, navette]})])
	phase = "tour_joueur"


## Joue le tour d’un joueur : `de`, choix de route aux embranchements (liste `routes`),
## `achat` (acheter le Blink au passage ?), puis l’effet de la case d’arrivée.
func tour_de(id: String, valeur: int, routes: Array = [], achat: bool = false) -> void:
	var j: Dictionary = joueur(id)
	actif = id
	etape = "annonce"
	pas_restants = -1
	publier_etat()
	await lot([ev("tour_joueur", {"joueurId": id})])
	etape = "choix"
	publier_etat()
	await attendre(0.8)
	etape = "de"
	pas_restants = valeur
	publier_etat()
	await lot([ev("de", {"joueurId": id, "valeurs": [valeur], "total": valeur})])
	var restants: int = valeur
	var cur: String = str(j["position"])
	var run: Array = []
	var indice_route: int = 0
	var blink_deja: bool = false
	while restants > 0:
		var suites: PackedStringArray = d.suivants_ouverts(cur, navette)
		if suites.is_empty():
			break
		if suites.size() > 1 and run.size() > 0 or (suites.size() > 1 and cur != str(j["position"]) and false):
			pass
		if suites.size() > 1 and not run.is_empty():
			# le pion s’arrête sur l’embranchement : on joue la course, puis le choix de route
			j["position"] = cur
			etape = "deplacement"
			pas_restants = restants
			publier_etat()
			await lot(run)
			run = []
			etape = "route"
			publier_etat()
			await attendre(2.4)
		var vers: String = suites[0]
		if suites.size() > 1:
			var choix: String = str(routes[indice_route]) if indice_route < routes.size() else suites[0]
			indice_route += 1
			if suites.has(choix):
				vers = choix
		restants -= 1
		run.append(ev("pas", {"joueurId": id, "de": cur, "vers": vers, "restants": restants}))
		cur = vers
		if cur == case_blink and not blink_deja and achat and restants > 0:
			blink_deja = true
			j["position"] = cur
			etape = "deplacement"
			pas_restants = restants
			publier_etat()
			await lot(run)
			run = []
			etape = "blink"
			publier_etat()
			await attendre(1.6)
			await _acheter_blink(j)
	j["position"] = cur
	etape = "deplacement"
	pas_restants = 0
	publier_etat()
	if not run.is_empty():
		await lot(run)
	await _effet_case(j, cur)
	etape = "fin"
	pas_restants = -1
	publier_etat()
	await attendre(Rythme.duree("fin_joueur"))


func _acheter_blink(j: Dictionary) -> void:
	var ancienne: String = case_blink
	var prix: int = 15
	j["pieces"] = int(j["pieces"]) - prix
	j["blinks"] = int(j["blinks"]) + 1
	var nouvelle: String = "P21" if ancienne != "P21" else "P32"
	case_blink = nouvelle
	etape = "case"
	publier_etat()
	await lot([ev("blink_achete", {"joueurId": j["id"], "prix": prix}), ev("pieces", {"joueurId": j["id"], "delta": -prix, "raison": "Blink"}), ev("blink_deplace", {"de": ancienne, "vers": nouvelle})])


func _effet_case(j: Dictionary, cid: String) -> void:
	var type: String = d.type_case(cid)
	etape = "case"
	publier_etat()
	match type:
		"bleue":
			j["pieces"] = int(j["pieces"]) + 3
			await lot([ev("pieces", {"joueurId": j["id"], "delta": 3, "raison": "case bleue"})])
		"rouge":
			j["pieces"] = maxi(int(j["pieces"]) - 3, 0)
			await lot([ev("pieces", {"joueurId": j["id"], "delta": -3, "raison": "case rouge"})])
		"chaos":
			await lot([ev("chaos", {"joueurId": j["id"], "evenementChaos": "tourbillon", "libelle": "Tourbillon !", "description": "Les pièces tourbillonnent : chacun en gagne ou en perd"})])
		"cadeau":
			await lot([ev("objet_gagne", {"joueurId": j["id"], "source": "cadeau"})])
		"boutique":
			etape = "station"
			publier_etat()
			await attendre(3.6)
			etape = "case"
			publier_etat()
			j["pieces"] = maxi(int(j["pieces"]) - 6, 0)
			await lot([ev("pieces", {"joueurId": j["id"], "delta": -6, "raison": "Station"}), ev("objet_gagne", {"joueurId": j["id"], "source": "station"})])
		"vol_blink":
			var tete: Dictionary = {}
			for o: Dictionary in joueurs:
				if o["id"] != j["id"] and (tete.is_empty() or int(o["blinks"]) > int(tete["blinks"])):
					tete = o
			if not tete.is_empty() and int(tete["blinks"]) > 0:
				tete["blinks"] = int(tete["blinks"]) - 1
				j["blinks"] = int(j["blinks"]) + 1
				publier_etat()
				await lot([ev("blink_vole", {"voleurId": j["id"], "victimeId": tete["id"]}), ev("scene", {"nom": "vol_blink", "dureeMs": 8000, "donnees": {"voleurId": j["id"], "victimeId": tete["id"]}})])


## Scénario de la vidéo (environ 90 s) : manche complète pour 6 joueurs, avec embranchement,
## achat du Blink, navette, Station, case Chaos, vol de Blink.
func scenario_video() -> void:
	await debut_de_partie()
	var ordre: Array = joueurs.map(func(j: Dictionary) -> String: return str(j["id"]))
	# 1. départ à 6 sur la case 0 : le premier joueur avance
	await tour_de(ordre[0], 3, [], true)
	# 2. embranchement P02 : on prend le détour du potager
	await tour_de(ordre[1], 5, ["B1a"], false)
	# 3. le Blink est en P02 : achat au passage
	await tour_de(ordre[2], 4, ["P03"], true)
	# 4. navette 1 : P03 -> N1a ... -> Port
	joueur(ordre[3])["position"] = "P01"
	await tour_de(ordre[3], 6, ["P03", "N1a"], false)
	# 5. Station au Port, vol de Blink à l’Observatoire
	joueur(ordre[4])["position"] = "P18"
	await tour_de(ordre[4], 2, [], false)
	joueur(ordre[5])["position"] = "P10"
	await tour_de(ordre[5], 3, [], false)
	phase = "tour_joueur"
	actif = ""
	publier_etat()


## Scénario court pour la vidéo : directement la Station au Port puis le vol de Blink (tours 5 et 6 de scenario_video).
func scenario_station() -> void:
	await debut_de_partie()
	var ordre: Array = joueurs.map(func(j: Dictionary) -> String: return str(j["id"]))
	joueur(ordre[4])["position"] = "P18"
	await tour_de(ordre[4], 2, [], false)
	joueur(ordre[5])["position"] = "P10"
	await tour_de(ordre[5], 3, [], false)
	phase = "tour_joueur"
	actif = ""
	publier_etat()


func boucle() -> void:
	await debut_de_partie()
	while true:
		for j: Dictionary in joueurs.duplicate():
			await tour_de(str(j["id"]), _rng.randi_range(1, 6), [], _rng.randf() < 0.3)
		tour += 1
		navette = ((tour - 1) % 3) + 1
		phase = "annonce_tour"
		actif = ""
		etape = ""
		publier_etat()
		await lot([ev("message", {"texte": "Tour %d sur %d : la navette %d est ouverte." % [tour, tours_total, navette]})])
		phase = "tour_joueur"
