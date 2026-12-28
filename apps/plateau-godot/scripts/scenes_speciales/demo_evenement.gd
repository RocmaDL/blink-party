class_name DemoEvenement
extends RefCounted
## Joue un événement du plateau dans la démo, avec les textes du serveur, pour le regarder et le capturer :
## `--fixe --avance=2 --moment=evenement:floraison` ; `:effet` ou `:resultat` à la suite montre la conclusion.
## L’annonce, puis l’état avec la marque durable, puis le tour d’un joueur avec cette marque.

const QUARTIER: String = "port"
const LIEU: String = "au Port"


static func _cases(d: DonneesPlateau, q: String) -> Array:
	var res: Array = []
	for c: String in d.ordre_ids:
		if d.quartier(c) == q and d.navette_de_case(c) == 0 and c != d.depart:
			res.append(c)
	return res


## Contenu de `DonneesSceneEvenement`, plus `rappel`.
static func donnees(demo: DemoPartie, id: String) -> Dictionary:
	var d: DonneesPlateau = demo.d
	var tous: Array = demo.joueurs.map(func(j: Dictionary) -> String: return str(j["id"]))
	match id:
		"panier_garni":
			return {"nom": "Panier garni", "texte": "Chaque joueur reçoit un objet. Trois objets en main : 3 pièces à la place.", "rappel": "un objet pour chacun", "joueurs": tous}
		"grand_depart":
			return {"nom": "Grand départ", "texte": "Les trois navettes sont à quai pendant ce tour.", "rappel": "trois navettes ouvertes"}
		"blink_brade":
			return {"nom": "Blink en promotion", "texte": "Pendant ce tour, le Blink coûte 8 pièces de moins pour tout le monde.", "rappel": "8 pièces de moins", "valeur": 8}
		"jour_bleu":
			return {"nom": "Jour de trêve", "texte": "Pendant ce tour, les cases rouges deviennent bleues : elles donnent 4 pièces.", "rappel": "+4 sur les cases rouges"}
		"floraison":
			return {"nom": "Floraison", "texte": "Pendant ce tour, s’arrêter %s rapporte 4 pièces de plus." % LIEU, "rappel": "+4 %s" % LIEU, "quartier": QUARTIER, "cases": _cases(d, QUARTIER), "valeur": 4}
		"colis_perdu":
			return {"nom": "Colis perdu", "texte": "Un colis attend %s : 8 pièces pour qui passe dessus en premier." % LIEU, "rappel": "+8 sur le colis, %s" % LIEU, "quartier": QUARTIER, "cases": ["P21"], "valeur": 8}
		"grand_arrosage":
			return {"nom": "Grand arrosage", "texte": "Au prochain tour, l’eau monte %s. Sur place : 5 pièces de moins. Ailleurs : 2 de plus." % LIEU, "rappel": "l’eau monte %s au prochain tour" % LIEU, "quartier": QUARTIER, "cases": _cases(d, QUARTIER)}
		"vent_dans_le_dos":
			return {"nom": "Vent dans le dos", "texte": "Nadia et Inès lancent deux dés pendant ce tour.", "rappel": "deux dés pour les derniers", "joueurs": ["j4", "j6"]}
		"citrouille_geante":
			return {"nom": "La citrouille géante", "texte": "Partager : 3 pièces. Tout prendre : 8 pièces si personne d’autre n’ose, sinon rien.", "rappel": "partager ou tout prendre"}
		"vote_blink":
			return {"nom": "Le Blink déménage", "texte": "Dans quel quartier part le Blink ? Votez sur vos téléphones.", "rappel": "votez pour son quartier", "cases": ["P05", "P24", "P35"]}
		"un_de_pour_tous":
			return {"nom": "Un dé pour tous", "texte": "Un seul dé pour ce tour : tout le monde avance de 4 cases.", "rappel": "4 cases pour tout le monde", "valeur": 4}
	return {}


static func jouer(demo: DemoPartie, demande: String) -> void:
	var id: String = demande.get_slice(":", 0)
	var donnees_: Dictionary = donnees(demo, id)
	if donnees_.is_empty():
		push_warning("Événement inconnu : %s" % id)
		return
	donnees_["id"] = id
	var choix: bool = id in ["citrouille_geante", "vote_blink"]
	var qui: String = demo.actif if demo.actif != "" else "j1"
	demo.actif = ""
	demo.etape = ""
	demo.phase = "annonce_tour"
	if not demande.contains(":"):
		_publier(demo, donnees_, "actif")
		await demo.lot([_scene(demo, donnees_, "annonce", str(donnees_["texte"]))] + _cadeaux(demo, id))
		if choix:
			for n: int in range(demo.joueurs.size() + 1):
				_publier(demo, donnees_, "choix", n)
				await demo.attendre(0.8)
			return
		if id == "panier_garni":
			demo.evenement = {}
	else:
		if id == "grand_arrosage":    # deux joueurs dans le quartier visé
			demo.joueurs[0]["position"] = "P21"
			demo.joueurs[2]["position"] = "P24"
		_publier(demo, donnees_, "actif")
		await demo.attendre(1.0)
		await _conclure(demo, id, donnees_)
		return
	demo.phase = "tour_joueur"
	await demo.tour_de(qui, int(donnees_.get("valeur", 3)) if id == "un_de_pour_tous" else 3)


static func _conclure(demo: DemoPartie, id: String, donnees_: Dictionary) -> void:
	demo.evenement = {}
	match id:
		"grand_arrosage":
			var dedans: Array = demo.joueurs.filter(func(j: Dictionary) -> bool: return demo.d.quartier(str(j["position"])) == QUARTIER)
			donnees_["joueurs"] = dedans.map(func(j: Dictionary) -> String: return str(j["id"]))
			var noms: Array = dedans.map(func(j: Dictionary) -> String: return str(j["pseudo"]))
			var evs: Array = [_scene(demo, donnees_, "effet", "L’eau monte %s : %s sur place." % [LIEU, Recit.liste(noms) + (" sont" if noms.size() > 1 else " est")])]
			for j: Dictionary in demo.joueurs:
				evs.append(demo.ev("pieces", {"joueurId": j["id"], "delta": -5 if dedans.has(j) else 2, "raison": "grand arrosage"}))
			await demo.lot(evs)
		"citrouille_geante":
			donnees_["reponses"] = {}
			for j: Dictionary in demo.joueurs:
				donnees_["reponses"][j["id"]] = "tout_prendre" if j["pseudo"] == "Tom" else "partager"
			var evs: Array = [_scene(demo, donnees_, "resultat", "Tom ose et prend 8 pièces.")]
			for j: Dictionary in demo.joueurs:
				evs.append(demo.ev("pieces", {"joueurId": j["id"], "delta": 8 if j["pseudo"] == "Tom" else 3, "raison": "citrouille géante"}))
			await demo.lot(evs)
		"vote_blink":
			donnees_["cases"] = ["P24"]
			var de: String = demo.case_blink
			demo.case_blink = "P24"
			await demo.lot([_scene(demo, donnees_, "resultat", "Le Blink s’installe au Port, avec 4 voix."), demo.ev("blink_deplace", {"de": de, "vers": "P24"})])
		"colis_perdu":
			var j: Dictionary = demo.joueurs[0]
			donnees_["joueurs"] = [j["id"]]
			await demo.lot([_scene(demo, donnees_, "effet", "%s trouve le colis." % j["pseudo"], 2500), demo.ev("pieces", {"joueurId": j["id"], "delta": 8, "raison": "colis perdu"})])


static func _scene(demo: DemoPartie, donnees_: Dictionary, temps: String, texte: String, duree_ms: int = 0) -> Dictionary:
	var dd: Dictionary = donnees_.duplicate(true)
	dd["temps"] = temps
	dd["texte"] = texte
	var lecture: int = 2000 + 350 * texte.split(" ", false).size()    # comme le serveur (evenements-moteur.ts)
	lecture = mini(maxi(lecture, 7000 if temps == "annonce" else 0), int(Rythme.duree("scene_max") * 1000.0))
	return demo.ev("scene", {"nom": "evenement", "dureeMs": duree_ms if duree_ms > 0 else lecture, "donnees": dd})


static func _cadeaux(demo: DemoPartie, id: String) -> Array:
	var evs: Array = []
	if id == "panier_garni":
		for j: Dictionary in demo.joueurs:
			evs.append(demo.ev("objet_gagne", {"joueurId": j["id"], "source": "evenement"}))
	return evs


static func _publier(demo: DemoPartie, donnees_: Dictionary, etape: String, reponses: int = 0) -> void:
	demo.evenement = donnees_.duplicate(true)
	demo.evenement["etape"] = etape
	if etape == "choix":
		demo.evenement["repondu"] = demo.joueurs.slice(0, reponses).map(func(j: Dictionary) -> String: return str(j["id"]))
		demo.evenement["attendus"] = demo.joueurs.size()
	demo.publier_etat()
