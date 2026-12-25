class_name DemoFilants
extends RefCounted
## La remise des Blinks filants dans la démonstration : les prix viennent de ce qui s’est vraiment passé pendant la partie
## (`DemoPartie.stats`), avec les seuils et le nombre de prix du serveur (`apps/server/src/bonus`, `bonus_fin` de reglages.json).

const NOMBRE: Dictionary = {3: 2, 4: 3, 5: 3, 6: 4, 7: 4, 8: 5}
## Statistique -> [catégorie, nom, raison, seuil].
const PRIX: Dictionary = {
	"prises": ["pickpocket", "Pickpocket", "Pièces prises à d’autres joueurs", 6],
	"chaos": ["casse_cou", "Casse-cou", "Cases Chaos visitées", 2],
	"pieces": ["tirelire", "Tirelire", "Pièces en poche à la fin", 10],
	"blinks": ["chasseur_blink", "Chasse au Blink", "Blinks achetés", 2],
}


static func noter(demo: DemoPartie, j: Dictionary, quoi: String, combien: int = 1) -> void:
	var s: Dictionary = demo.stats.get_or_add(str(j["id"]), {})
	s[quoi] = int(s.get(quoi, 0)) + combien


static func _valeur(demo: DemoPartie, j: Dictionary, quoi: String) -> int:
	return int(j["pieces"]) if quoi == "pieces" else int((demo.stats.get(str(j["id"]), {}) as Dictionary).get(quoi, 0))


## Même forme que `EtatPublic.fin.blinksFilants` : un prix au plus par joueur, comme sur le serveur.
static func prix(demo: DemoPartie) -> Array:
	var res: Array = []
	var servis: Array[String] = []
	var maximum: int = int(NOMBRE.get(clampi(demo.joueurs.size(), 3, 8), 2))
	for quoi: String in PRIX:
		var p: Array = PRIX[quoi]
		var ordre: Array = demo.joueurs.filter(func(j: Dictionary) -> bool: return _valeur(demo, j, quoi) >= int(p[3]))
		ordre.sort_custom(func(a: Dictionary, b: Dictionary) -> bool: return _valeur(demo, a, quoi) > _valeur(demo, b, quoi))
		if ordre.is_empty() or str(ordre[0]["id"]) in servis or res.size() >= maximum:
			continue
		servis.append(str(ordre[0]["id"]))
		res.append(_un_prix(demo, quoi, ordre, [ordre[0]["id"]]))
	return res


static func _un_prix(demo: DemoPartie, quoi: String, ordre: Array, gagnants: Array) -> Dictionary:
	return {"categorie": PRIX[quoi][0], "libelle": PRIX[quoi][1], "statistique": PRIX[quoi][2], "gagnants": gagnants,
		"top": ordre.slice(0, 3).map(func(j: Dictionary) -> Dictionary: return {"joueurId": j["id"], "valeur": _valeur(demo, j, quoi)})}


## Toute la phase « bonus_fin ». `ecoule` : secondes déjà passées, comme une télé rechargée au milieu.
static func remettre(demo: DemoPartie, remis: Array, tirage: bool = false, ecoule: float = 0.0) -> void:
	demo.prix_filants = remis
	demo.tirage = tirage
	demo.phase = "bonus_fin"
	demo.actif = ""
	demo.etape = ""
	var duree: float = FilantsTemps.duree(remis.size(), tirage)
	demo.phase_fin_a = Time.get_ticks_msec() + 1000.0 * (duree - ecoule)
	demo.publier_etat()
	var t: float = ecoule
	for i: int in range(remis.size()):    # le serveur ajoute le Blink quand la télé le montre
		var instant: float = FilantsTemps.INTRO + i * FilantsTemps.PAR_PRIX + FilantsTemps.GAGNANT
		await demo.attendre(maxf(instant - t, 0.0))
		t = maxf(t, instant)
		for id: Variant in remis[i]["gagnants"]:
			demo.joueur(str(id))["blinks"] = int(demo.joueur(str(id))["blinks"]) + 1
		# les captures sous xvfb dessinent si lentement que le jeu ralentit, pas l’horloge : la fin se recompte d’après le temps du jeu
		demo.phase_fin_a = Time.get_ticks_msec() + 1000.0 * (duree - t)
		demo.publier_etat()
	await demo.attendre(maxf(duree - t, 0.0))
	demo.phase_fin_a = -1.0


## Captures : `filants` (trois prix), `filants_egalite` (tous ex æquo), `filants_zero`, `filants_tirage`, puis le podium. `--ecoule=N` ouvre la
## scène N secondes après son début.
static func moment(demo: DemoPartie, lequel: String) -> bool:
	if not lequel.begins_with("filants"):
		return false
	var ecoule: float = 0.0
	for a: String in OS.get_cmdline_user_args():
		if a.begins_with("--ecoule="):
			ecoule = float(a.trim_prefix("--ecoule="))
	var n: int = demo.joueurs.size()
	for i: int in range(n):    # des bourses et des statistiques toutes différentes, comme après une vraie partie
		var j: Dictionary = demo.joueurs[i]
		j["pieces"] = 11 + (i * 17) % 43
		demo.stats[str(j["id"])] = {"prises": 6 + (i * 13 + 9) % 31, "chaos": 1 + (i * 3 + 2) % 5}
	var remis: Array = prix(demo)
	match lequel:
		"filants_egalite":
			for j: Dictionary in demo.joueurs:
				j["pieces"] = 34
			remis = [_un_prix(demo, "pieces", demo.joueurs, demo.joueurs.map(func(j: Dictionary) -> String: return str(j["id"])))]
		"filants_zero":
			remis = []
	await remettre(demo, remis, lequel == "filants_tirage", ecoule)
	await demo.montrer_podium()
	return true
