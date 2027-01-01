class_name DemoRoulette
extends Node
## La roulette à tartes sans serveur : des vues inventées, conformes au contrat, passées par le pont comme le ferait la page.
##   `--demo-roulette=10`          joue la partie d’exemple en boucle, à dix (3 par défaut) ;
##   `--photos=<dossier>`          photographie les instants marqués `photos`, puis quitte. À lancer avec `--fixed-fps 30` :
##                                 entre deux photos rien n’est dessiné, le temps passe donc très vite ;
##   `--seulement=verdict,charge`  ne joue que ces étapes ; `--vues=<fichier>` rejoue de vraies vues, une par ligne ;
##   `--jeu=tout-pour-ma-pomme`    avec `--vues`, l’autre jeu de la même table ;
##   `--serre=0.6`                 pour un film : chaque vue de choix dure 0,6 s au plus ;
##   `--lignes=97-104,207-210`     seulement celles-ci ; `--joueurs=<fichier>` : leurs joueurs.

## Pas la liste de `Demo` : la maquette n’est pas dans la version web, et ce script y empêcherait le plateau de se charger.
const ASTRES: PackedStringArray = ["anneau", "croissant", "comete", "caillou", "soleil", "nuage", "satellite", "fusee", "soucoupe", "ballon"]
const COULEURS: PackedStringArray = ["tomate", "ciel", "pomme", "lilas", "mandarine", "lagon", "rose", "lune", "canard", "caramel"]
const NOMS: PackedStringArray = ["Léa", "Samir", "Maximilienne", "Nadia", "Tom", "Inès", "Bartholomé", "Zoé", "Hugo", "Marie-Pierre"]

var plateau: Plateau
var nombre: int = 3
var _heure: float = 1000000.0
var _coup: int = 0
var _etats: Array[Dictionary] = []
var _photos: String = ""
var _seulement: PackedStringArray = PackedStringArray()
var _restants: int = 0
var _lignes: PackedStringArray = PackedStringArray()
var _jeu: String = SceneRoulette.ID
var _serre: float = INF       # durée la plus longue laissée à chaque vue de choix, pour un film court


static func demandee() -> bool:
	for a: String in OS.get_cmdline_user_args():
		if a.begins_with("--demo-roulette"):
			return true
	return false


func lancer(p: Plateau) -> void:
	plateau = p
	var fichier: String = ""
	var vrais: Variant = null
	for a: String in OS.get_cmdline_user_args():
		if a.begins_with("--demo-roulette="):
			nombre = clampi(int(a.get_slice("=", 1)), 2, NOMS.size())
		elif a.begins_with("--photos="):
			_photos = a.get_slice("=", 1)
		elif a.begins_with("--seulement="):
			_seulement = a.get_slice("=", 1).split(",")
		elif a.begins_with("--serre="):
			_serre = float(a.get_slice("=", 1))
		elif a.begins_with("--jeu="):
			_jeu = a.get_slice("=", 1)
		elif a.begins_with("--vues="):
			fichier = a.get_slice("=", 1)
		elif a.begins_with("--lignes="):
			_lignes = a.get_slice("=", 1).split(",")
		elif a.begins_with("--joueurs="):
			vrais = JSON.parse_string(FileAccess.get_file_as_string(a.get_slice("=", 1)))
	var js: Array = []
	for i: int in range(nombre):
		js.append({"id": "j%d" % (i + 1), "pseudo": NOMS[i], "astre": ASTRES[i], "couleur_nom": COULEURS[i], "blinks": 0, "pieces": 10})
	if typeof(vrais) == TYPE_ARRAY:
		js = (vrais as Array).map(func(j: Dictionary) -> Dictionary: return {"id": j["id"], "pseudo": j["pseudo"], "astre": j["astre"], "couleur_nom": j["couleur"], "pieces": 10, "blinks": 0})
		nombre = js.size()
	plateau.creer_joueurs(js)
	Pont.mini_jeu_recu.connect(func(d: Dictionary) -> void:
		SceneRoulette.recevoir(plateau, d)
		ScenePomme.recevoir(plateau, d))
	if fichier != "":
		await _rejouer(fichier)
	else:
		await _partie()
	if _photos != "" or Engine.get_write_movie_path() != "":
		get_tree().quit()


func _partie() -> void:
	_envoyer({"etape": "intro", "regle": "Vise la personne de ton choix, ou toi."})
	await _attendre(1.4)
	while true:
		await _manche()
		if _photos != "":
			return


func _manche() -> void:
	var max_vies: int = 2
	_etats.clear()
	for i: int in range(nombre):
		_etats.append({"joueurId": "j%d" % (i + 1), "vies": max_vies, "viesMax": max_vies, "points": 0, "gadgets": ["loupe"], "ficele": false, "tartes": 0, "serie": null})
	var dernier: String = "j%d" % nombre
	_restants = 7 if nombre > 3 else 5
	await _jouer("charge", {"actifId": "j1", "charge": {"tartes": 3, "confettis": _restants - 3}, "phrase": "Trois tartes à la crème. Bon appétit."}, 5.6, [0.7, 1.9, 4.3])
	await _jouer("choix", {"actifId": "j1", "parieurs": ["j2"], "phrase": "Léa fixe le canon. Le canon fixe Léa."}, 3.0, [1.5])
	await _tirer("j1", "j2", "tarte", {}, "Samir a de la crème jusque dans les oreilles.", [0.8, 2.0, 2.7, 3.6], [0.2, 0.45, 0.7, 1.3, 2.4, 3.5])
	await _gadget("j2", "loupe", null, null, "Samir a vu quelque chose. Motus.", [1.2, 2.0])
	await _tirer("j2", "j2", "confettis", {"rejoue": true, "gains": [{"joueurId": "j2", "gain": 40}, {"joueurId": "j1", "gain": 10}]}, "Rien que des confettis. Samir rejoue.", [2.9], [0.25, 0.5, 1.2, 3.3])
	await _gadget("j2", "double_creme", null, null, "Double dose. Quelqu’un va le regretter.", [1.0, 1.9])
	_etats[2]["vies"] = mini(2, max_vies)
	await _tirer("j2", "j3", "tarte", {"degats": 2, "elimine": true}, "Maximilienne file à la douche.", [2.8, 3.8], [0.5, 1.0, 1.7, 2.0, 2.4, 2.9, 4.0])
	await _jouer("choix", {"actifId": dernier if nombre > 3 else "j1", "parieurs": ["j3"], "phrase": "À qui le tour\u00A0? Personne ne lève la main."}, 11.0, [2.0, 9.0])
	await _gadget("j1", "ficelle", "j2", null, "Un joli nœud, et Samir passera son tour.", [0.9, 1.5, 2.2])
	await _gadget("j1", "gouteur", null, "tarte", "C’était bien une tarte. Léa confirme.", [0.9, 1.5, 2.0])
	_etats[0]["vies"] = mini(int(_etats[0]["vies"]) + 1, max_vies)
	await _gadget("j2", "serviette", null, null, "Coup de serviette pour Samir.", [0.9, 2.1])
	await _tirer("j1", "j2", "tarte", {"revenantId": "j3"}, "Trois bons paris\u00A0: Maximilienne revient.", [], [1.6, 2.0, 2.6, 3.8])
	if _voulu("manche"):
		var gains: Array = [{"joueurId": "j1", "gain": 100}]
		_coup += 1
		_envoyer({"etape": "manche", "manche": {"numero": 1, "titre": "Manche 1"}, "gagnantId": "j1", "joueurs": _etats, "gains": gains, "derniere": false}, 5.0)
		await _filmer("manche", 5.0, [0.9, 2.0, 4.8])


func _tirer(tireur: String, cible: String, projectile: String, plus: Dictionary, phrase: String, photos_tir: Array, photos: Array) -> void:
	await _jouer("tir", {"actifId": tireur, "cibleId": cible, "phrase": "Le canon cherche quelqu’un à aimer."}, 4.0, photos_tir)
	var c: Dictionary = _etat(cible)
	var v: Dictionary = {"projectile": projectile, "tireurId": tireur, "cibleId": cible, "degats": 1 if projectile == "tarte" else 0, "elimine": false, "rejoue": false, "gains": [{"joueurId": tireur, "gain": 20}], "paris": [], "revenantId": null}
	v.merge(plus, true)
	c["vies"] = maxi(int(c["vies"]) - int(v["degats"]), 0)
	c["tartes"] = int(c["tartes"]) + (1 if projectile == "tarte" else 0)
	if c["vies"] == 0:
		c["serie"] = 1
	if v["revenantId"] != null:
		_etat(v["revenantId"])["vies"] = 1
		_etat(v["revenantId"])["serie"] = null
	_restants = maxi(_restants - 1, 0)
	await _jouer("verdict", {"actifId": tireur, "cibleId": cible, "verdict": v, "phrase": phrase}, 4.4 if v["elimine"] or v["revenantId"] != null else 3.8, photos)


func _gadget(qui: String, type: String, victime: Variant, montre: Variant, phrase: String, photos: Array) -> void:
	if type == "ficelle":
		_etat(str(victime))["ficele"] = true
	elif type == "gouteur":
		_restants = maxi(_restants - 1, 0)
	elif type == "serviette":
		_etat(qui)["tartes"] = 0
		_etat(qui)["vies"] = mini(int(_etat(qui)["vies"]) + 1, int(_etat(qui)["viesMax"]))
	await _jouer("gadget", {"actifId": qui, "gadget": {"type": type, "victimeId": victime, "montre": montre}, "doubleCreme": type == "double_creme", "phrase": phrase}, 2.8, photos, type)


func _etat(id: String) -> Dictionary:
	return _etats[int(id.substr(1)) - 1]


func _voulu(nom: String) -> bool:
	return _seulement.is_empty() or _seulement.has(nom)


func _jouer(mode: String, plus: Dictionary, duree: float, photos: Array, nom: String = "") -> void:
	_coup += 1
	var v: Dictionary = {"etape": "jeu", "mode": mode, "manche": {"numero": 1, "titre": "Manche 1"}, "coup": _coup, "joueurs": _etats, "actifId": "j1", "charge": null, "restants": _restants, "cibleId": null, "gadget": null, "doubleCreme": false, "verdict": null, "parieurs": [], "cibleChoisie": false, "attendus": nombre - 1, "phrase": ""}
	v.merge(plus, true)
	if not _voulu(mode) and not _voulu(nom):
		return
	_envoyer(v, duree)
	await _filmer(mode if nom == "" else nom, duree, photos)


func _envoyer(v: Dictionary, duree: float = 0.0) -> void:
	if duree > 0.0:
		v["finA"] = _heure + duree * 1000.0
		v["dureeMs"] = duree * 1000.0
	Pont.simuler_message(JSON.stringify({"type": "miniJeu", "version": 1, "donnees": {"id": SceneRoulette.ID, "vue": v, "maintenant": _heure, "pause": false}}))


func _filmer(nom: String, duree: float, photos: Array) -> void:
	var fait: float = 0.0
	for p: float in photos:
		if _photos == "":
			break
		await _attendre(p - fait)
		fait = p
		await _photographier("%02d-%s-%02d" % [_coup, nom, int(round(p * 10.0))])
	await _attendre(duree - fait)


## `RenderingServer.render_loop_enabled` coupe le dessin : sans images à calculer, le temps fixe défile à toute vitesse.
func _attendre(s: float) -> void:
	RenderingServer.render_loop_enabled = _photos == ""
	var ecoule: float = 0.0
	while ecoule < s - 0.001:
		await get_tree().process_frame
		ecoule += get_process_delta_time()
	_heure += ecoule * 1000.0


func _photographier(nom: String) -> void:
	RenderingServer.render_loop_enabled = true
	var scene: SceneSpeciale = SceneRoulette.en_cours(get_tree())
	if scene == null:
		scene = ScenePomme.en_cours(get_tree())
	scene.set_process(false)
	for _i: int in range(2):
		await RenderingServer.frame_post_draw
	var img: Image = get_viewport().get_texture().get_image()
	img.save_jpg("%s/%d-%s.jpg" % [_photos, nombre, nom], 0.9)
	print("[photo] %s" % nom)
	scene.set_process(true)


func _rejouer(fichier: String) -> void:
	var toutes: Array = Array(FileAccess.get_file_as_string(fichier).split("\n", false)).map(func(l: String) -> Variant: return JSON.parse_string(l))
	var choix: Array = []
	for plage: String in (_lignes if not _lignes.is_empty() else PackedStringArray(["0-%d" % (toutes.size() - 1)])):
		choix.append_array(range(int(plage.get_slice("-", 0)), mini(int(plage.get_slice("-", 1)), toutes.size() - 1) + 1))
	for k: int in choix:
		var v: Dictionary = toutes[k]["vue"]
		_heure = float(toutes[k]["a"])
		Pont.simuler_message(JSON.stringify({"type": "miniJeu", "version": 1, "donnees": {"id": _jeu, "vue": v, "maintenant": _heure, "pause": false}}))
		var suite: float = (float(toutes[k + 1]["a"]) - _heure) / 1000.0 if k + 1 < toutes.size() else 5.0
		var duree: float = float(v.get("dureeMs", 1500.0)) / 1000.0
		var mode: String = str(v.get("mode", v.get("etape", "")))
		if mode == "choix":
			suite = minf(suite, _serre)
		if k == choix[0]:
			print("[film] première vue à l’image %d" % Engine.get_frames_drawn())
		var gadget: Variant = v.get("gadget")
		if mode == "gadget" and typeof(gadget) == TYPE_DICTIONARY:
			mode = str(gadget["type"])
		_coup = k
		var instants: Array = [1.2]
		match str(v.get("mode", "")):
			"charge": instants = [1.6, duree - 1.2]
			"tir": instants = [1.2, duree * 0.62, duree - 0.15]
			"verdict": instants = [0.3, 0.6, 1.0, 1.7, 2.6, duree - 0.3]
			"gadget": instants = [0.9, 1.5, 2.1]
			"annonce": instants = [0.87, 1.9]
			"bilan": instants = [0.35, 0.9, 1.4, 3.2]
			"revelation":    # « Tout pour ma pomme » : chaque cloche, une fois la main sortie
				instants = [1.0]
				for main: Dictionary in v["verdict"]["mains"]:
					instants.append(float(main["leveeMs"]) / 1000.0 + 0.5)
		if str(v.get("etape", "")) == "manche":
			instants = [0.9, 2.0, 4.6]
		await _filmer(mode, suite, instants.filter(func(x: float) -> bool: return x < suite))
