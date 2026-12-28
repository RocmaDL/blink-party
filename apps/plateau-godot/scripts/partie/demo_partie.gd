class_name DemoPartie
extends Node
## Mini-serveur de démonstration : produit les mêmes `etat` et `evenements` que le serveur
## de jeu (protocole.ts) et les confie à `Partie`, puis attend l’acquittement de chaque lot.
## Sert aux captures, à la vidéo et au mode autonome (aucune page Next).
##
## Mêmes règles d’argent que le vrai jeu (`EconomieDemo`) : départ à 0 pièce et 0 Blink, un achat seulement avec
## l’argent, jamais de solde négatif. Les mini-jeux ne se jouent pas ici : leur classement est tiré au sort et les
## gains sont ceux du barème. `--avance=N` joue les N premières manches sans les montrer, avec les mêmes règles,
## pour voir un milieu de partie dont les bourses ont vraiment été gagnées ; `--graine=N` (à placer avant) change
## le tirage.

const JOUEURS: Array = [
	["j1", "Léa", "anneau", "tomate"], ["j2", "Samir", "croissant", "ciel"], ["j3", "Jo", "comete", "pomme"],
	["j4", "Nadia", "caillou", "lilas"], ["j5", "Tom", "soleil", "mandarine"], ["j6", "Inès", "nuage", "lagon"],
	["j7", "Maxime", "satellite", "rose"], ["j8", "Zoé", "fusee", "lune"],
]
## Pseudos les plus longs acceptés par le jeu (12 caractères), option `--noms-longs`.
const NOMS_LONGS: Array = [
	"Maximilienne", "Marie-Hélène", "Christophine", "Guillaumette", "Jean-Charles", "Pierre-Alain", "Marie-Louise", "Marie-Claire",
]
const CHAOS: Array = [
	["pluie", "Pluie de pièces"], ["facture", "Facture surprise"], ["pot_commun", "Pot commun"], ["taxe_premier", "Taxe du premier"],
	["tournee", "Tournée générale"], ["recul", "Recul"], ["echange_places", "Échange de places"], ["cadeau_mystere", "Colis mystère"],
]
## Temps de réflexion d’un joueur (s) : lancer le dé, puis choisir une route, un achat ou une réponse pour le Blink.
const REFLEXION_DE: float = 1.8
const REFLEXION_CHOIX: float = 3.4
## À la Station, il y a neuf objets à regarder.
const REFLEXION_STATION: float = 8.0

## Captures : le joueur arrêté à la Station achète toujours.
var achat_certain: bool = false
const PAUSE_FIN_DE_PARTIE: float = 6.0
const PODIUM: float = 18.0

var partie: Partie
var d: DonneesPlateau
var joueurs: Array = []
var tour: int = 1
var tours_total: int = 8
var navette: int = 1
var case_blink: String = EconomieDemo.CASE_BLINK_INITIALE
var actif: String = ""
var etape: String = ""
var pas_restants: int = -1
var phase: String = "tour_joueur"
## Vrai pendant `avance_rapide` : mêmes calculs, rien à l’écran.
var muet: bool = false
## Blinks achetés et chipés depuis le début (mesures et tests).
var nb_achats: int = 0
var nb_vols: int = 0
## Événement du plateau en cours (voir `DemoEvenement`), vide sinon.
var evenement: Dictionary = {}
## La Clairière et les attractions (voir `DemoAttractions`).
var cote: String = "est"
var citerne: int = EconomieDemo.CITERNE_DEPART
var pousses: Array = []
var attraction: Dictionary = {}
var duel: Dictionary = {}
## La fin de partie (voir `DemoFilants`) : ce que chacun a fait, les prix remis, l’heure de fin de la phase.
var stats: Dictionary = {}
var prix_filants: Array = []
var tirage: bool = false
var phase_fin_a: float = -1.0
## Joueur -> Graines dans son sac.
var graines: Dictionary = {}
## Captures : réponses déjà décidées à la prochaine attraction.
var choix_prevu: Array = []
var _soir_annonce: bool = false
var _noms_longs: bool = false
var _n_ev: int = 0
var _rng: RandomNumberGenerator = RandomNumberGenerator.new()


func demarrer(p: Partie, nb_joueurs: int = 6) -> void:
	partie = p
	var args: PackedStringArray = OS.get_cmdline_user_args()
	_noms_longs = args.has("--noms-longs")
	_rng.seed = 18122026
	preparer(p.plateau.donnees, nb_joueurs)
	for a: String in args:
		if a.begins_with("--avance="):
			avance_rapide(int(a.trim_prefix("--avance=")))
		elif a.begins_with("--graine="):
			_rng.seed = int(a.trim_prefix("--graine="))
		elif a.begins_with("--cote="):    # captures : route ouverte par le Tournesol, est ou ouest
			cote = a.trim_prefix("--cote=")
		elif a == "--telephone":    # captures : la place du téléphone montré par la page télé
			ZoneEcran.telephone = true


## Nouvelle partie : bourses vides, aucun Blink, tout le monde au départ.
func preparer(donnees: DonneesPlateau, nb_joueurs: int) -> void:
	d = donnees
	joueurs = []
	tour = 1
	navette = 1
	case_blink = EconomieDemo.CASE_BLINK_INITIALE
	cote = "est"
	citerne = EconomieDemo.CITERNE_DEPART
	pousses = []
	graines = {}
	for i: int in range(nb_joueurs):
		var j: Array = JOUEURS[i]
		joueurs.append({
			"id": j[0], "pseudo": NOMS_LONGS[i] if _noms_longs else j[1], "astre": j[2], "couleur": j[3], "position": "D0",
			"pieces": EconomieDemo.PIECES_DEPART, "blinks": 0, "nbObjets": 0, "estBot": false, "connecte": true, "immunite": 0,
		})


## Joue `manches` manches d’un trait, sans les montrer (aucune attente : tout est fait au retour).
func avance_rapide(manches: int) -> void:
	muet = true
	for i: int in range(manches):
		await _manche()
		_manche_suivante()
	muet = false


func etat_public() -> Dictionary:
	var liste: Array = joueurs.duplicate(true)
	for j: Dictionary in liste:
		j["prixBlink"] = prix_pour(j)
	return {
		"version": 1, "code": "DEMO", "phase": phase, "tour": tour, "reglages": {"toursTotal": tours_total},
		"ordre": joueurs.map(func(j: Dictionary) -> String: return str(j["id"])),
		"joueurActifId": actif if actif != "" else null, "etape": etape if etape != "" else null,
		"pasRestants": pas_restants if pas_restants >= 0 else null,
		"joueurs": liste,
		"plateau": {"id": "potager-saturne", "navetteOuverte": navette, "caseBlink": case_blink, "prixBlink": EconomieDemo.PRIX_BLINK,
			"tournesol": {"cote": cote, "prix": EconomieDemo.TOURNESOL_PRIX}, "citerne": citerne, "pousses": pousses.duplicate(true),
			"peage": EconomieDemo.PEAGE * facteur(), "crepuscule": DemoAttractions.du_soir(self)},
		"maintenantServeur": Time.get_ticks_msec(),
		"station": _offre_station() if etape == "station" else null,
		"attraction": attraction.duplicate(true) if etape == "attraction" and not attraction.is_empty() else null,
		"duel": duel.duplicate(true) if etape == "duel" and not duel.is_empty() else null,
		"evenement": evenement if not evenement.is_empty() else null,
		"phaseFinA": phase_fin_a if phase_fin_a >= 0.0 else null,
		"fin": _fin_publique() if phase in ["bonus_fin", "podium"] else null,
	}


## Le soir, cases bleues, cases rouges, péages et duels comptent double.
func facteur() -> int:
	return EconomieDemo.CREPUSCULE_FACTEUR if DemoAttractions.du_soir(self) else 1


## Même forme que `EtatPublic.station` : tous les objets, dans un ordre qui change à chaque tour.
func _offre_station() -> Dictionary:
	var noms: Array = EconomieDemo.PRIX_OBJETS.keys()
	var offres: Array = []
	for i: int in range(noms.size()):
		var o: String = noms[(i + tour * 4) % noms.size()]
		offres.append({"objet": o, "prix": EconomieDemo.PRIX_OBJETS[o], "stock": 2})
	return {"offres": offres, "presents": [actif], "fenetreFinA": Time.get_ticks_msec() + 1000.0 * REFLEXION_STATION}


func prix_pour(j: Dictionary) -> int:
	return EconomieDemo.prix_blink(int(j["blinks"]))


func publier_etat() -> void:
	if not muet:
		partie.recevoir_etat(etat_public())


func ev(type: String, extra: Dictionary = {}) -> Dictionary:
	_n_ev += 1
	var e: Dictionary = {"id": "e%d" % _n_ev, "tour": tour, "type": type}
	e.merge(extra)
	return e


## Envoie un lot et attend son acquittement.
func lot(evenements: Array) -> void:
	if muet or evenements.is_empty():
		return
	partie.recevoir_evenements(evenements)
	var ids: PackedStringArray = await partie.lecteur.lot_joue
	while ids.is_empty():
		ids = await partie.lecteur.lot_joue


func joueur(id: String) -> Dictionary:
	for j: Dictionary in joueurs:
		if str(j["id"]) == id:
			return j
	return {}


func attendre(s: float) -> void:
	if not muet:
		await get_tree().create_timer(s).timeout


# ---------------------------------------------------------------- argent (jamais négatif, comme le serveur)

func _gagner(j: Dictionary, montant: int, raison: String) -> Array:
	if montant <= 0:
		return []
	j["pieces"] = int(j["pieces"]) + montant
	return [ev("pieces", {"joueurId": j["id"], "delta": montant, "raison": raison})]


## On ne perd que ce qu’on a ; rien à perdre : aucun événement, comme `perdrePieces` côté serveur.
func _perdre(j: Dictionary, montant: int, raison: String) -> Array:
	var retire: int = mini(montant, int(j["pieces"]))
	if retire <= 0:
		return []
	j["pieces"] = int(j["pieces"]) - retire
	return [ev("pieces", {"joueurId": j["id"], "delta": -retire, "raison": raison})]


func _transferer(de: Dictionary, vers: Dictionary, montant: int, raison: String) -> Array:
	var retire: int = mini(montant, int(de["pieces"]))
	DemoFilants.noter(self, vers, "prises", retire)
	return _perdre(de, retire, raison) + _gagner(vers, retire, raison)


## Classement : Blinks, puis pièces.
func _classement() -> Array:
	var res: Array = joueurs.duplicate()
	res.sort_custom(func(a: Dictionary, b: Dictionary) -> bool:
		return int(a["blinks"]) > int(b["blinks"]) or (int(a["blinks"]) == int(b["blinks"]) and int(a["pieces"]) > int(b["pieces"])))
	return res


# ---------------------------------------------------------------- scénarios

## Visite guidée de l’introduction (option `--visite`) : les trois parties à la suite, puis le dé d’ordre.
func scenario_visite() -> void:
	phase = "introduction"
	publier_etat()
	await attendre(1.0)
	for k: int in [1, 2, 3]:
		await lot([ev("scene", {"nom": "visite_plateau", "dureeMs": int(Rythme.duree("visite_partie") * 1000), "donnees": {"partie": k, "total": 3}})])
	await debut_de_partie()


## Début de partie : tous sur la case de départ, dé d’ordre, annonce de la manche et survol.
func debut_de_partie() -> void:
	phase = "ordre_passage"
	actif = ""
	etape = ""
	publier_etat()
	await attendre(1.0)
	var valeurs: Dictionary = {}
	for j: Dictionary in joueurs:
		valeurs[j["id"]] = _rng.randi_range(1, 6)
	var rang: Array = joueurs.map(func(j: Dictionary) -> String: return str(j["id"]))
	rang.sort_custom(func(a: String, b: String) -> bool: return int(valeurs[a]) > int(valeurs[b]) or (int(valeurs[a]) == int(valeurs[b]) and a < b))
	joueurs = rang.map(func(r: String) -> Dictionary: return joueur(r))
	await lot([ev("ordre_passage", {"valeurs": valeurs, "ordre": rang})])
	await _annoncer_manche()


func _annoncer_manche() -> void:
	phase = "annonce_tour"
	actif = ""
	etape = ""
	publier_etat()
	if DemoAttractions.du_soir(self) and not _soir_annonce:
		_soir_annonce = true
		await lot([ev("crepuscule", {"toursRestants": tours_total - tour + 1})])
	await lot([ev("message", {"texte": "Tour %d sur %d : la navette %d est ouverte." % [tour, tours_total, navette]}), ev("tournesol", {"vers": cote, "joueurId": null})])
	phase = "tour_joueur"


## Joue le tour d’un joueur : `de`, choix de route aux embranchements (liste `routes`, au hasard ensuite),
## Blink et Station croisés en route, puis l’effet de la case d’arrivée.
func tour_de(id: String, valeur: int, routes: Array = []) -> void:
	var j: Dictionary = joueur(id)
	actif = id
	etape = "annonce"
	pas_restants = -1
	publier_etat()
	await lot([ev("tour_joueur", {"joueurId": id})])
	etape = "choix"
	publier_etat()
	await attendre(REFLEXION_DE)
	var valeurs: Array = [valeur]
	var avant_de: Array = []
	if int(graines.get(id, 0)) > 0 and DemoAttractions.peut_planter(self, str(j["position"])):
		graines[id] = int(graines[id]) - 1
		j["nbObjets"] = int(j["nbObjets"]) - 1
		avant_de = DemoAttractions.planter(self, j, str(j["position"]))
	if avant_de.is_empty() and int(j["nbObjets"]) > int(graines.get(id, 0)) and _rng.randf() < 0.3:
		j["nbObjets"] = int(j["nbObjets"]) - 1
		valeurs.append(_rng.randi_range(1, 6))
		avant_de.append(ev("objet_utilise", {"joueurId": id, "objet": "de_double", "effet": "%s lance un second dé." % j["pseudo"]}))
	var restants: int = 0
	for v: int in valeurs:
		restants += v
	etape = "de"
	pas_restants = restants
	publier_etat()
	await lot(avant_de + [ev("de", {"joueurId": id, "valeurs": valeurs, "total": restants})])
	var cur: String = str(j["position"])
	var course: Array = []
	var indice_route: int = 0
	var blink_pris: bool = false
	var achete_en: String = ""
	var station_visitee: bool = false
	var visitees: Array = []    # une halte par attraction et par tour
	while restants > 0:
		var suites: PackedStringArray = DemoAttractions.routes(self, j, cur, d.suivants_ouverts(cur, navette))
		if suites.is_empty():
			break
		var vers: String = suites[0]
		if suites.size() > 1:
			# le pion s’arrête sur l’embranchement : on joue la course, puis le choix de route
			await _jouer_course(j, cur, course, restants)
			course = []
			etape = "route"
			publier_etat()
			await attendre(REFLEXION_CHOIX)
			var choix: String = str(routes[indice_route]) if indice_route < routes.size() else suites[_rng.randi_range(0, suites.size() - 1)]
			indice_route += 1
			if suites.has(choix):
				vers = choix
			course = DemoAttractions.ouvrir_la_route(self, j, cur, vers)
		restants -= 1
		course.append(ev("pas", {"joueurId": id, "de": cur, "vers": vers, "restants": restants}))
		cur = vers
		# le Blink se prend d’office, une fois par tour (`prendreBlink` côté serveur)
		if cur == case_blink and not blink_pris and int(j["pieces"]) >= prix_pour(j):
			blink_pris = true
			await _jouer_course(j, cur, course, restants)
			course = []
			achete_en = cur
			await _acheter_blink(j)
		course += DemoAttractions.peage(self, j, cur)
		var attr: String = DemoAttractions.ici(self, j, cur)
		if attr != "" and not visitees.has(attr):
			visitees.append(attr)
			await _jouer_course(j, cur, course, restants)
			course = []
			await DemoAttractions.halte(self, j, attr, choix_prevu)
			choix_prevu = []
		# la Station vend aussi en passant, une fois par tour (`halteStation` côté serveur)
		if restants > 0 and not station_visitee and d.type_case(cur) == "boutique" and _peut_acheter_station(j):
			station_visitee = true
			await _jouer_course(j, cur, course, restants)
			course = []
			await lot(await _station(j))
	await _jouer_course(j, cur, course, 0)
	if cur != achete_en and not (station_visitee and d.type_case(cur) == "boutique"):
		await _effet_case(j, cur)
	if str(j["position"]) == cur:    # ni reculé ni échangé : qui est déjà là est défié
		var rival: Dictionary = DemoAttractions.adversaire(self, j)
		if not rival.is_empty():
			await DemoAttractions.duel(self, j, rival)
	etape = "fin"
	pas_restants = -1
	j["immunite"] = maxi(int(j["immunite"]) - 1, 0)
	publier_etat()
	await attendre(Rythme.duree("fin_joueur"))


func _jouer_course(j: Dictionary, cur: String, course: Array, restants: int) -> void:
	j["position"] = cur
	etape = "deplacement"
	pas_restants = restants
	publier_etat()
	await lot(course)


## Achat du Blink : refusé sans l’argent, comme `acheterBlink` côté serveur.
func _acheter_blink(j: Dictionary) -> void:
	var prix: int = prix_pour(j)
	if int(j["pieces"]) < prix:
		return
	var ancienne: String = case_blink
	var paiement: Array = _perdre(j, prix, "Blink")
	j["blinks"] = int(j["blinks"]) + 1
	nb_achats += 1
	DemoFilants.noter(self, j, "blinks")
	case_blink = _place_blink(j)
	etape = "blink"
	publier_etat()
	await lot([ev("blink_achete", {"joueurId": j["id"], "prix": prix})] + paiement + [ev("blink_deplace", {"de": ancienne, "vers": case_blink})])


## Même règle que le serveur (`replacerBlink`) : à cinq cases au moins devant chaque joueur, au plus près de ceux qui n’ont pas acheté.
func _place_blink(acheteur: Dictionary) -> String:
	var mieux: String = ""
	var mieux_score: float = INF
	for cid: String in d.emplacements_blink:
		if cid == case_blink:
			continue
		var ecart: int = 99
		var total: float = _rng.randf() * 0.5
		for o: Dictionary in joueurs:
			var n: int = d.distance(str(o["position"]), cid)
			ecart = mini(ecart, n)
			if o != acheteur:
				total += float(n) / joueurs.size()
		total += maxi(EconomieDemo.DISTANCE_BLINK - ecart, 0) * 1000.0    # trop près : seulement faute de mieux
		if total < mieux_score:
			mieux_score = total
			mieux = cid
	return mieux


func _effet_case(j: Dictionary, cid: String) -> void:
	var evs: Array = []
	etape = "case"
	if cid == case_blink:
		# l’effet de la case est suspendu tant que le Blink y est
		if int(j["pieces"]) < prix_pour(j):
			evs = [ev("message", {"texte": "%s n’a pas assez de pièces pour le Blink (%d)." % [j["pseudo"], prix_pour(j)]})]
	else:
		match d.type_case(cid):
			"bleue":
				evs = _gagner(j, EconomieDemo.CASE_BLEUE * facteur(), "case bleue")
			"rouge":
				evs = DemoAttractions.depenser(self, j, EconomieDemo.CASE_ROUGE * facteur(), "case rouge")
			"citerne":
				evs = DemoAttractions.vider(self, j)
			"chaos":
				evs = _chaos(j)
			"cadeau":
				evs = _donner_objet(j, "cadeau", "cadeau (inventaire plein)")
			"boutique":
				evs = await _station(j)
	etape = "case"
	publier_etat()
	await lot(evs)


func _donner_objet(j: Dictionary, source: String, raison_plein: String) -> Array:
	if int(j["nbObjets"]) >= EconomieDemo.INVENTAIRE_MAX:
		return _gagner(j, EconomieDemo.PIECES_SI_PLEIN, raison_plein)
	j["nbObjets"] = int(j["nbObjets"]) + 1
	return [ev("objet_gagne", {"joueurId": j["id"], "source": source})]


## Comme sur le serveur (`peutAcheterStation`), la Station ne s’ouvre que si on peut payer et porter un objet.
func _peut_acheter_station(j: Dictionary) -> bool:
	return int(j["pieces"]) >= EconomieDemo.PRIX_OBJET and int(j["nbObjets"]) < EconomieDemo.INVENTAIRE_MAX


func _station(j: Dictionary) -> Array:
	if not _peut_acheter_station(j):
		return []
	etape = "station"
	publier_etat()
	await attendre(REFLEXION_STATION)
	if achat_certain or _rng.randf() < 0.5:
		return _perdre(j, EconomieDemo.PRIX_OBJET, "Station") + _donner_objet(j, "station", "")
	return []


## Un Blink change de mains ; la victime est protégée quelques tours.
func _chiper_blink(j: Dictionary, victime: Dictionary) -> Array:
	victime["blinks"] = int(victime["blinks"]) - 1
	victime["immunite"] = EconomieDemo.IMMUNITE_VOL_TOURS
	j["blinks"] = int(j["blinks"]) + 1
	nb_vols += 1
	var qui: Dictionary = {"voleurId": j["id"], "victimeId": victime["id"]}
	return [ev("blink_vole", qui), ev("scene", {"nom": "vol_blink", "dureeMs": 8000, "donnees": qui})]


## Un événement Chaos, dans l’ordre d’émission du serveur : les pièces d’abord, l’événement `chaos` ensuite,
## les déplacements à la fin.
func _chaos(j: Dictionary) -> Array:
	DemoFilants.noter(self, j, "chaos")
	var qui: String = str(j["pseudo"])
	var autres: Array = joueurs.filter(func(o: Dictionary) -> bool: return o["id"] != j["id"])
	var evs: Array = []
	var apres: Array = []
	var carte: Array = CHAOS[_rng.randi_range(0, CHAOS.size() - 1)]
	var regle: String = ""
	match str(carte[0]):
		"pluie":
			evs = _gagner(j, EconomieDemo.CHAOS_PLUIE, "pluie de pièces")
			regle = "Il pleut des pièces sur %s." % qui
		"facture":
			evs = DemoAttractions.depenser(self, j, EconomieDemo.CHAOS_FACTURE, "facture surprise")
			regle = "Une facture tombe sur %s." % qui
		"pot_commun":
			for o: Dictionary in autres:
				evs += _transferer(o, j, EconomieDemo.CHAOS_POT_COMMUN, "pot commun")
			regle = "Tout le monde cotise pour %s." % qui
		"taxe_premier":
			var premier: Dictionary = _classement()[0]
			if premier["id"] == j["id"]:
				evs = _gagner(j, floori(EconomieDemo.CHAOS_TAXE / 2.0), "taxe du premier")
			else:
				evs = _transferer(premier, j, EconomieDemo.CHAOS_TAXE, "taxe du premier")
			regle = "Le premier paie la taxe."
		"tournee":
			for i: int in range(mini(EconomieDemo.CHAOS_TOURNEE_MAX, autres.size())):
				evs += _transferer(j, autres[i], EconomieDemo.CHAOS_TOURNEE, "tournée générale")
			regle = "%s offre sa tournée." % qui
		"recul":
			var trajet: Array = _reculer(str(j["position"]), EconomieDemo.CHAOS_RECUL)
			j["position"] = trajet[-1]
			apres = [ev("deplacement", {"joueurId": j["id"], "chemin": trajet})]
			regle = "%s recule de %d cases." % [qui, EconomieDemo.CHAOS_RECUL]
		"echange_places":
			var o: Dictionary = autres[_rng.randi_range(0, autres.size() - 1)]
			var a: String = str(j["position"])
			var b: String = str(o["position"])
			j["position"] = b
			o["position"] = a
			apres = [ev("deplacement", {"joueurId": j["id"], "chemin": [a, b]}), ev("deplacement", {"joueurId": o["id"], "chemin": [b, a]})]
			regle = "%s et %s changent de place." % [qui, o["pseudo"]]
		"cadeau_mystere":
			evs = _donner_objet(j, "chaos", "colis (inventaire plein)")
			regle = "Un colis arrive pour %s." % qui
	return evs + [ev("chaos", {"joueurId": j["id"], "evenementChaos": carte[0], "libelle": carte[1], "description": regle})] + apres


## Cases remontées une à une depuis `depart`, hors navettes, de préférence sur l’anneau principal.
func _reculer(depart: String, n: int) -> Array:
	var res: Array = [depart]
	for i: int in range(n):
		var avant: String = ""
		for cid: String in d.ordre_ids:
			if d.navette_de_case(cid) == 0 and d.suivants(cid).has(res[-1]) and (avant == "" or cid.begins_with("P")):
				avant = cid
		if avant == "":
			break
		res.append(avant)
	return res


## Fin de manche : classement de mini-jeu tiré au sort, gains du barème.
func _mini_jeu() -> void:
	var rangs: Array = joueurs.duplicate()
	for i: int in range(rangs.size() - 1, 0, -1):
		var k: int = _rng.randi_range(0, i)
		var tmp: Dictionary = rangs[i]
		rangs[i] = rangs[k]
		rangs[k] = tmp
	var evs: Array = []
	for i: int in range(rangs.size()):
		evs += _gagner(rangs[i], EconomieDemo.gain_mini_jeu(rangs.size(), i + 1), "mini-jeu, rang %d" % (i + 1))
	actif = ""
	etape = ""
	pas_restants = -1
	publier_etat()
	await lot([ev("message", {"texte": "Démonstration : le classement du mini-jeu est tiré au sort."})])
	await lot(evs)


func _manche() -> void:
	for id: String in joueurs.map(func(x: Dictionary) -> String: return str(x["id"])):
		await tour_de(id, _rng.randi_range(1, 6))
	await _mini_jeu()


## Mode autonome (aucune option, ou page Next muette) : une partie entière, de la visite au podium.
func boucle() -> void:
	await debut_de_partie()
	while tour <= tours_total:
		await _manche()
		if tour >= tours_total:
			break
		_manche_suivante()
		await _annoncer_manche()
	await DemoFilants.remettre(self, DemoFilants.prix(self))
	await montrer_podium()


## Fin de partie : le podium, comme après les Blinks filants d’une vraie partie.
func montrer_podium() -> void:
	phase = "podium"
	actif = ""
	etape = ""
	publier_etat()
	await attendre(PODIUM)


## Même forme que `EtatPublic.fin`.
func _fin_publique() -> Dictionary:
	var classement: Array = _classement()
	var lignes: Array = []
	for i: int in range(classement.size()):
		lignes.append({"joueurId": classement[i]["id"], "rang": i + 1, "blinks": classement[i]["blinks"], "pieces": classement[i]["pieces"]})
	return {"classement": lignes, "blinksFilants": prix_filants, "tirage": tirage}


func _manche_suivante() -> void:
	tour += 1
	navette = ((tour - 1) % 3) + 1
	cote = "est" if tour % 2 == 1 else "ouest"


func _ouvrir_scenario() -> Array:
	if tour == 1:
		await debut_de_partie()
	else:
		await _annoncer_manche()
	return joueurs.map(func(j: Dictionary) -> String: return str(j["id"]))


## Scénario de la vidéo : embranchement, détour, navette, Station et case de vol, avec les bourses du moment
## (vides au tour 1 ; `--avance=N` pour un milieu de partie).
func scenario_video() -> void:
	if OS.get_cmdline_user_args().has("--blink"):
		await scenario_blink()
		return
	var ordre: Array = await _ouvrir_scenario()
	var n: int = ordre.size()
	await tour_de(ordre[0], 3, ["P03"])
	await tour_de(ordre[1 % n], 5, ["B1a"])
	joueur(ordre[2 % n])["position"] = "P01"
	await tour_de(ordre[2 % n], 6, ["P03", "P24"])
	joueur(ordre[3 % n])["position"] = "CS2"
	await tour_de(ordre[3 % n], 1)
	joueur(ordre[4 % n])["position"] = "P32"
	await tour_de(ordre[4 % n], 3, ["B4a"])
	actif = ""
	publier_etat()


## Un seul grand moment, tout de suite (`--fixe --actif=j2 --case=P11 --moment=achat|vol|station|navette|des|podium`), pour les captures.
func moment(lequel: String) -> void:
	if actif == "":    # sans `--actif`
		actif = str(joueurs[1]["id"])
	var j: Dictionary = joueur(actif)
	await attendre(1.0)
	if lequel == "podium":
		await montrer_podium()
		return
	if lequel.begins_with("evenement:"):    # --moment=evenement:floraison
		await DemoEvenement.jouer(self, lequel.trim_prefix("evenement:"))
		return
	if await DemoFilants.moment(self, lequel) or await DemoAttractions.moment(self, lequel) or await DemoParis.moment(self, lequel):
		return
	if lequel == "des":    # le dé double, puis trois dés
		await lot([ev("de", {"joueurId": actif, "valeurs": [5, 3], "total": 8})])
		await attendre(1.5)
		await lot([ev("de", {"joueurId": actif, "valeurs": [2, 6, 4], "total": 12})])
		return
	if lequel == "halte":    # la Station en passant : le pion achète, puis finit ses pas
		j["position"] = "P05"    # Station en P07, puis deux cases de plus
		j["pieces"] = maxi(int(j["pieces"]), EconomieDemo.PRIX_OBJET)
		j["nbObjets"] = 0
		achat_certain = true
		await tour_de(actif, 4)
		return
	if lequel == "blink":    # le Blink pris en passant, sans question : deux cases avant, puis deux cases après
		var chemin: Array = _reculer(case_blink, 2)
		j["position"] = str(chemin[chemin.size() - 1])
		j["pieces"] = maxi(int(j["pieces"]), prix_pour(j) + 12)
		await tour_de(actif, 4, [case_blink])
		return
	if lequel == "navette":    # du Potager au Port, à travers la planète
		j["position"] = "P02"
		await tour_de(actif, 3, ["P24"])
		return
	if lequel == "station":    # l’étal, puis l’achat livré dans son paquet
		j["pieces"] = maxi(int(j["pieces"]), EconomieDemo.PRIX_OBJET)
		j["nbObjets"] = 0
		achat_certain = true
		var evs: Array = await _station(j)
		etape = "case"
		publier_etat()
		await lot(evs)
		return
	if lequel == "vol":
		var autre: Dictionary = joueurs[0] if joueurs[0] != j else joueurs[1]
		autre["blinks"] = maxi(int(autre["blinks"]), 1)
		publier_etat()
		autre["blinks"] = int(autre["blinks"]) - 1
		j["blinks"] = int(j["blinks"]) + 1
		await lot([ev("blink_vole", {"voleurId": j["id"], "victimeId": autre["id"]}), ev("scene", {"nom": "vol_blink", "donnees": {"voleurId": j["id"], "victimeId": autre["id"]}})])
		return
	j["blinks"] = int(j["blinks"]) + 1
	await lot([ev("blink_achete", {"joueurId": j["id"], "prix": 30, "caseId": j["position"]}), ev("pieces", {"joueurId": j["id"], "delta": -30, "raison": "Blink"})])


## Captures de l’achat et du vol (`--video --blink --avance=N`) : le premier joueur qui peut payer est placé juste
## avant le Blink, puis un joueur sans Blink tombe sur la case de vol. Mêmes règles d’argent que le reste.
func scenario_blink() -> void:
	var ordre: Array = await _ouvrir_scenario()
	var riches: Array = joueurs.filter(func(j: Dictionary) -> bool: return int(j["pieces"]) >= prix_pour(j))
	if not riches.is_empty():
		var acheteur: Dictionary = riches[0]
		var avant: Array = _reculer(case_blink, 1)
		acheteur["position"] = str(avant[avant.size() - 1])
		await tour_de(str(acheteur["id"]), 1, [case_blink])
	for id: String in ordre:    # puis quelqu’un va demander son Blink à la Pie
		var j: Dictionary = joueur(id)
		var proie: Array = joueurs.filter(func(v: Dictionary) -> bool: return v["id"] != id and int(v["blinks"]) > 0)
		if int(j["blinks"]) == 0 and not proie.is_empty():
			j["pieces"] = maxi(int(j["pieces"]), prix_pour(j) + EconomieDemo.PIE_SUPPLEMENT_BLINK)
			choix_prevu = ["blink:%s" % proie[0]["id"]]
			j["position"] = "B3b"
			await tour_de(id, 1)
			break
	actif = ""
	publier_etat()
