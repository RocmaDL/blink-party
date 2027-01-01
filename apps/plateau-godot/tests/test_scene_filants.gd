extends GutTest
## La remise des Blinks filants : mêmes instants que le serveur et la page télé, une télé rechargée retombe juste, le classement
## reste secret, et tout ce qui se lit tient à l’écran sans rien couvrir.

const ASTRES: Array = ["anneau", "croissant", "comete", "caillou", "soleil", "nuage", "satellite", "fusee", "soucoupe", "ballon"]
const COULEURS: Array = ["tomate", "ciel", "pomme", "lilas", "mandarine", "lagon", "rose", "lune", "canard", "caramel"]

var _vue: SubViewport
var _plateau: Plateau


## Fichier d’une autre application du dépôt.
func _depot(chemin: String) -> String:
	return ProjectSettings.globalize_path("res://").path_join("../" + chemin)


func _joueurs(n: int) -> Array:
	var res: Array = []
	for i: int in range(n):
		res.append({"id": "j%d" % (i + 1), "pseudo": DemoPartie.NOMS_LONGS[i], "astre": ASTRES[i], "couleur": COULEURS[i], "position": "P03", "pieces": 30 - i, "blinks": 1, "connecte": true})
	return res


func _un_prix(gagnants: Array, categorie: String = "tirelire", n: int = 3) -> Dictionary:
	var top: Array = []
	for i: int in range(n):
		top.append({"joueurId": gagnants[i] if i < gagnants.size() else "j%d" % (8 - i), "valeur": 34 if i < gagnants.size() else 20 - i})
	return {"categorie": categorie, "libelle": "Tirelire", "statistique": "Pièces en poche à la fin", "gagnants": gagnants, "top": top}


func _etat(n: int, prix: Array, ecoule: float, tirage: bool = false, phase: String = "bonus_fin", heure: float = 50000.0) -> Dictionary:
	var classement: Array = []
	for i: int in range(n):    # à l’envers de l’ordre des joueurs
		classement.append({"joueurId": "j%d" % (n - i), "rang": i + 1, "blinks": 3, "pieces": 40 - i})
	return {"phase": phase, "joueurs": _joueurs(n), "maintenantServeur": heure,
		"phaseFinA": heure + 1000.0 * (FilantsTemps.duree(prix.size(), tirage) - ecoule) if phase == "bonus_fin" else null,
		"fin": {"classement": classement, "blinksFilants": prix, "tirage": tirage}}


func _partie() -> Partie:
	if _plateau == null:
		_vue = SubViewport.new()
		_vue.size = Vector2i(ZoneEcran.TAILLE_REF)
		_vue.own_world_3d = true
		add_child(_vue)
		_plateau = Plateau.new()
		_plateau.id_plateau = "potager-saturne"
		_plateau.progressif = true
		_vue.add_child(_plateau)
		_plateau.terminer_construction()
		if not _plateau.complet:
			await wait_for_signal(_plateau.construit, 60.0)
		if _plateau.demo != null:
			_plateau.demo.free()    # sinon la démonstration joue sa partie pendant les tests
			_plateau.demo = null
		# elle a pu laisser un état en attente : appliqué plus tard, il fermerait la scène au milieu d’un test
		_plateau.partie._delai.timeout.disconnect(_plateau.partie._sur_delai)
	return _plateau.partie


func after_all() -> void:
	if _vue != null:
		_vue.free()


func _fermer(p: Partie) -> void:
	p.etat.appliquer({"phase": "tour_joueur", "joueurs": _joueurs(3), "joueurActifId": "j1"})
	await wait_physics_frames(2)


## Ouvre la scène, à l’arrêt : chaque test choisit l’instant avec `regler`.
func _ouvrir(p: Partie, n: int, prix: Array, ecoule: float = 0.0, tirage: bool = false) -> SceneFilants:
	p.etat.appliquer(_etat(n, prix, ecoule, tirage))
	p._filants.figee = true
	return p._filants


func test_memes_instants_que_la_page_tele() -> void:
	assert_eq(FilantsTemps.duree(3, false), 49.0)
	assert_eq(FilantsTemps.duree(0, true), 12.0)
	for cas: Array in [[0.0, 2, false, "intro", 0], [3.9, 2, false, "intro", 0], [4.0, 2, false, "prix", 0], [18.9, 2, false, "prix", 0], [19.1, 2, false, "prix", 1],
			[60.0, 2, false, "prix", 1], [35.0, 2, true, "tirage", 1], [9.0, 0, false, "intro", 0], [5.0, 0, true, "tirage", 0], [-3.0, 1, false, "intro", 0]]:
		var e: Dictionary = FilantsTemps.etape(cas[0], cas[1], cas[2])
		assert_eq([e["moment"], e["index"]], [cas[3], cas[4]], "à %.1f s, %d prix" % [cas[0], cas[1]])
	var source: String = FileAccess.get_file_as_string(_depot("web/src/lib/filants.ts"))
	assert_ne(source, "")
	if source != "":
		assert_string_contains(source, "FILANTS_INTRO_MS = 4000")
		assert_string_contains(source, "FILANTS_PAR_CATEGORIE_MS = 15_000")
		assert_string_contains(source, "FILANTS_GAGNANT_MS = 11_000")
		assert_string_contains(source, "FILANTS_TIRAGE_MS = 8000")


## Un ou huit gagnants : tous les Blinks sont posés à 11 s, avant le panneau des trois premiers.
func test_huit_ex_aequo_tiennent_dans_le_temps() -> void:
	for n: int in range(1, 9):
		var a: Array[float] = FilantsTemps.arrivees(n)
		assert_eq(a.size(), n)
		assert_almost_eq(a[-1], FilantsTemps.GAGNANT, 0.001)
		assert_gte(a[0] - 1.4, FilantsTemps.VOL, "le premier Blink ne part pas avant la fin de la lecture (%d gagnants)" % n)
		for i: int in range(1, n):
			assert_gte(a[i] - a[i - 1], 0.3, "ils se posent l’un après l’autre")


func test_valeurs() -> void:
	assert_eq(RecitFilants.valeur("tirelire", 34.0), "34\u00A0pièces")
	assert_eq(RecitFilants.valeur("tirelire", 1.0), "1\u00A0pièce")
	assert_eq(RecitFilants.valeur("sans_faute", 0.0), "0\u00A0case rouge")
	assert_eq(RecitFilants.valeur("regulier", 1.67), "rang 1,7")
	assert_eq(RecitFilants.valeur("regulier", 2.0), "rang 2")
	assert_eq(RecitFilants.valeur("inconnue", 3.0), "3")


func test_chaque_categorie_du_serveur_a_son_unite() -> void:
	var dossier: DirAccess = DirAccess.open(_depot("server/src/bonus"))
	var vues: int = 0
	var motif: RegEx = RegEx.create_from_string("(?m)^  id: \"([a-z_]+)\"")
	for f: String in dossier.get_files():
		var m: RegExMatch = motif.search(FileAccess.get_file_as_string(_depot("server/src/bonus/" + f)))
		if m != null:
			vues += 1
			assert_true(RecitFilants.UNITES.has(m.get_string(1)) or m.get_string(1) == "regulier", m.get_string(1))
	assert_gt(vues, 8)


func test_resultat_illisible() -> void:
	var j: Array[Dictionary] = SceneFilants.lire_joueurs({"classement": "oups"}, _joueurs(3))
	assert_eq(j.size(), 3)
	assert_eq(SceneFilants.lire_prix({"blinksFilants": "oups"}, j).size(), 0)
	var x: Array[Dictionary] = SceneFilants.lire_prix({"blinksFilants": [{"categorie": "x", "gagnants": ["fantome", "j2"], "top": [3, {"joueurId": "fantome"}]}, 4]}, j)
	assert_eq(x.size(), 1)
	assert_eq(x[0]["gagnants"], [1])
	assert_eq((x[0]["top"] as Array).size(), 0)


## À égalité de valeur, même rang ; et la rangée suit l’ordre des joueurs, jamais celui du classement.
func test_rangs_et_secret_du_classement() -> void:
	var e: Dictionary = _etat(5, [_un_prix(["j1", "j2"])], 0.0)
	var j: Array[Dictionary] = SceneFilants.lire_joueurs(e["fin"], _joueurs(5))
	assert_eq(j.map(func(l: Dictionary) -> String: return l["id"]), ["j1", "j2", "j3", "j4", "j5"])
	e["fin"]["blinksFilants"][0]["top"] = [{"joueurId": "j1", "valeur": 9}, {"joueurId": "j2", "valeur": 9}, {"joueurId": "j3", "valeur": 4}]
	var top: Array = SceneFilants.lire_prix(e["fin"], j)[0]["top"]
	assert_eq(top.map(func(l: Dictionary) -> int: return l["rang"]), [1, 1, 3])
	assert_eq(top.map(func(l: Dictionary) -> bool: return l["gagne"]), [true, true, false])


## Aucune hésitation du Blink ne montre le gagnant d’avance, quel que soit le nombre de joueurs.
func test_les_escales_ne_sont_pas_le_gagnant() -> void:
	for n: int in range(3, 9):
		for index: int in range(5):
			for g: int in range(n):
				var e: Array[int] = SceneFilants.escales(n, index, g)
				assert_true(e[0] != g and e[1] != g and e[0] != e[1] and e[0] in range(n) and e[1] in range(n), "%d joueurs, prix %d, gagnant %d : %s" % [n, index, g, e])
	assert_eq(SceneFilants.escales(1, 0, 0), [0, 0] as Array[int])


func test_une_tele_rechargee_retombe_sur_le_bon_prix() -> void:
	var p: Partie = await _partie()
	p.etat.appliquer(_etat(5, [_un_prix(["j1"]), _un_prix(["j3"]), _un_prix(["j5"])], 4.0 + 15.0 + 12.5))
	var s: SceneFilants = p._filants
	assert_not_null(s)
	assert_almost_eq(s.temps, 31.5, 0.1)
	assert_eq(int(FilantsTemps.etape(s.temps, 3, false)["index"]), 1)
	assert_true(s._yeux[0].visible)
	assert_almost_eq(s._yeux[0].position.x, float(s.rangee[2]["x"]), 0.05, "le Blink est déjà sur la tête de j3")
	assert_false(_plateau.interface.cartes.visible, "les scores restent cachés")
	# un état un peu décalé ne fait pas d’à-coup ; un vrai écart recale
	s.figee = true
	var avant: float = s.temps
	s.actualiser(s.duree() - avant - 0.2, true)
	assert_eq(s.temps, avant)
	s.actualiser(s.duree() - 5.0, true)
	assert_almost_eq(s.temps, 5.0, 0.01)
	await _fermer(p)
	assert_null(p._filants)
	assert_true(_plateau.interface.cartes.visible, "le jeu revient")


## Un état gardé un moment (plateau en construction, file d’événements) vieillit ; pendant une pause, non.
func test_l_heure_d_un_etat_garde() -> void:
	var p: Partie = await _partie()
	p._recu_a = Time.get_ticks_msec() - 3000
	assert_almost_eq(float(p._a_l_heure({"maintenantServeur": 50000.0})["maintenantServeur"]), 53000.0, 60.0)
	assert_eq(float(p._a_l_heure({"maintenantServeur": 50000.0, "pause": {"message": null}})["maintenantServeur"]), 50000.0)


func test_la_pause_arrete_la_scene() -> void:
	var p: Partie = await _partie()
	var e: Dictionary = _etat(4, [_un_prix(["j2"])], 6.0)
	e["pause"] = {"message": null}
	p.etat.appliquer(e)
	var t: float = p._filants.temps
	await wait_seconds(0.4)
	assert_eq(p._filants.temps, t)
	await _fermer(p)


## Le gagnant saute et les étincelles partent une fois, au passage de l’instant ; jamais quand la télé arrive après coup.
func test_la_fete_part_une_seule_fois() -> void:
	var p: Partie = await _partie()
	p.etat.appliquer(_etat(4, [_un_prix(["j2"])], 4.0 + FilantsTemps.GAGNANT - 0.3))
	await wait_seconds(0.7)
	assert_eq(_gerbes(p._filants), 1)
	await _fermer(p)
	p.etat.appliquer(_etat(4, [_un_prix(["j2"])], 4.0 + FilantsTemps.GAGNANT + 0.3))
	await wait_seconds(0.4)
	assert_eq(_gerbes(p._filants), 0)
	await _fermer(p)


func _gerbes(s: SceneFilants) -> int:
	return s._racine.find_children("*", "CPUParticles3D", true, false).filter(func(n: Node) -> bool: return n is EffetEtincelles).size()


## Du noir au podium, au même endroit : l’affichage de jeu ne revient pas entre les deux.
func test_le_podium_enchaine() -> void:
	var p: Partie = await _partie()
	p.etat.appliquer(_etat(4, [_un_prix(["j2"])], 18.8))
	p._filants.regler(p._filants.duree())
	assert_almost_eq(p._filants._textes._noir.color.a, 1.0, 0.01, "le noir est fait à la fin de la phase")
	p.etat.appliquer(_etat(4, [_un_prix(["j2"])], 0.0, false, "podium"))
	await wait_physics_frames(3)
	assert_null(p._filants)
	assert_not_null(p._podium)
	assert_false(_plateau.interface.cartes.visible)
	assert_true(p._podium._camera.current)
	await _fermer(p)
	assert_true(_plateau.interface.cartes.visible)


## Les messages du serveur nomment les gagnants dès le début de la phase : ils ne s’affichent pas, même arrivés avant l’état qui l’annonce.
func test_les_messages_ne_vendent_pas_la_meche() -> void:
	var p: Partie = await _partie()
	for phase: String in ["bonus_fin", "recompenses", "tour_joueur"]:
		for texte: String in [RecitFilants.pourquoi("Jo", "Tirelire", []), RecitFilants.pourquoi("Lou", "Tirelire", ["Max"])]:    # celles du serveur, espaces insécables comprises
			p.etat.phase_recue = phase
			var debut: int = Time.get_ticks_msec()
			await p.animateur.jouer([{"id": "e1", "type": "message", "texte": texte}])
			assert_lt(Time.get_ticks_msec() - debut, 400, phase)
			assert_eq(_plateau.interface.vedette.rect().size.x, 0.0, "%s : rien à l’écran" % phase)
	await _fermer(p)


## Trois prix, quel que soit le nombre de joueurs, et la phrase de la partie est celle du serveur.
func test_la_raison_dit_les_mots_du_serveur() -> void:
	var tires: Dictionary = (JSON.parse_string(FileAccess.get_file_as_string(_depot("server/src/moteur/reglages.json"))) as Dictionary)["bonus_fin"]["categories_tirees"]
	for n: String in tires:
		assert_eq(int(tires[n]), DemoFilants.NOMBRE, "%s joueurs" % n)
	assert_eq(RecitFilants.pourquoi("Lou", "Tirelire", []), "Lou gagne un Blink filant\u00A0: Tirelire.")
	assert_eq(RecitFilants.pourquoi("Lou", "Tirelire", ["Max"]), "Lou, deuxième, gagne le Blink filant «\u00A0Tirelire\u00A0»\u00A0: Max en a déjà un.")
	assert_eq(RecitFilants.pourquoi("Lou", "Tirelire", ["Max", "Jo"]), "Lou, troisième, gagne le Blink filant «\u00A0Tirelire\u00A0»\u00A0: Max et Jo en ont déjà un.")
	var source: String = FileAccess.get_file_as_string(_depot("server/src/moteur/fin-moteur.ts"))
	assert_string_contains(source, "gagne un Blink filant : ${libelle}.")
	assert_string_contains(source, "${place}, gagne le Blink filant «\\u00a0${libelle}\\u00a0» : ${noms} en")


## Le deuxième gagne : la ligne de celui qui avait mieux fait dit pourquoi, et rien n’est dit avant que le Blink se pose.
func test_la_raison_du_gagnant() -> void:
	var p: Partie = await _partie()
	var x: Dictionary = _un_prix(["j2"])
	x["top"] = [{"joueurId": "j1", "valeur": 34}, {"joueurId": "j2", "valeur": 30}, {"joueurId": "j3", "valeur": 12}]
	p.etat.phase_recue = "bonus_fin"
	await p.animateur.jouer([{"id": "e1", "type": "scene", "nom": "blink_filant", "dureeMs": 15000, "donnees": {"categorie": "tirelire", "phrase": "Phrase du serveur."}}])
	var s: SceneFilants = _ouvrir(p, 3, [x])
	s.regler(4.0 + 9.0)
	assert_eq(s._textes._cadre.titre.text, "Tirelire")
	assert_false(s._textes._trio.visible or s._textes._carte.visible, "rien n’est dit avant que le Blink se pose")
	s.regler(4.0 + 13.0)
	assert_true(s._textes._trio.visible and s._textes._carte.visible)
	assert_eq(_lignes(s).map(func(l: Dictionary) -> String: return l["deja"]), ["en a déjà un", "", ""])
	assert_eq(s._textes.carte_gagnant(1)["valeur"], "30\u00A0pièces", "sa valeur, pas celle du premier")
	await _fermer(p)
	s = _ouvrir(p, 3, [_un_prix(["j1"])])
	s.regler(4.0 + 13.0)
	assert_true(_lignes(s).all(func(l: Dictionary) -> bool: return l["deja"] == ""), "le premier gagne : rien à expliquer")
	await _fermer(p)


func _lignes(s: SceneFilants) -> Array:
	return s._textes._trio.get_meta(&"lignes")


# ---------------------------------------------------------------- ce qui se lit

func _zone() -> Rect2:
	return Rect2(ZoneEcran.MARGE_X, ZoneEcran.MARGE_HAUT, 1920.0 - 2.0 * ZoneEcran.MARGE_X, 1080.0 - ZoneEcran.MARGE_HAUT - ZoneEcran.MARGE_BAS)


func _boite(noeud: Node3D, camera: Camera3D) -> Rect2:
	var r: Rect2 = Rect2()
	for m: MeshInstance3D in noeud.find_children("*", "MeshInstance3D", true, false):
		if not m.is_visible_in_tree():
			continue
		for s: Vector3 in m.mesh.get_faces():    # les vrais points : la boîte d’un modèle penché est bien plus grande que lui
			var q: Vector2 = camera.unproject_position(m.global_transform * s)
			r = Rect2(q, Vector2.ZERO) if r == Rect2() else r.expand(q)
	return r


func test_les_noms_tiennent_et_ne_se_touchent_pas() -> void:
	var p: Partie = await _partie()
	for n: int in range(2, 11):
		var s: SceneFilants = _ouvrir(p, n, [_un_prix(["j1"])], 6.0)
		var rects: Array[Rect2] = []
		for m: Dictionary in s._textes.noms_ranges():
			assert_gte(int(m["taille"]), 36)
			assert_false(str(m["texte"]).contains("…"), "%d joueurs : %s coupé" % [n, m["texte"]])
			var r: Rect2 = Rect2((m["centre"] as Vector2) - Vector2(float(m["large"]), m["taille"]) * 0.5, Vector2(m["large"], m["taille"]))
			assert_true(_zone().encloses(r), "%d joueurs : %s en %s" % [n, m["texte"], r])
			for autre: Rect2 in rects:
				assert_false(r.grow(6.0).intersects(autre), "%d joueurs : %s touche son voisin" % [n, m["texte"]])
			rects.append(r)
		# à neuf et dix, même un nom court se range sur deux lignes : les pions se touchent presque
		for j: Dictionary in s.rangee:
			j["pseudo"] = "Bot Lune"
		assert_true(n > 8 or s._textes.noms_ranges().all(func(m: Dictionary) -> bool: return (m["centre"] as Vector2).y == FilantsTextes.LIGNE_SEULE), "%d noms courts : une ligne" % n)
		await _fermer(p)


## La carte du prix, le trio, le Blink posé, le pion du gagnant et sa carte : chacun a sa place, du premier au dixième joueur.
func test_rien_ne_se_couvre() -> void:
	var p: Partie = await _partie()
	for n: int in range(2, 11):
		for g: int in ([0, n - 1] if n < 5 else [0, 2, n - 1]):
			var s: SceneFilants = _ouvrir(p, n, [_un_prix(["j%d" % (g + 1)])], 0.0)
			s.regler(4.0 + 13.0)
			await wait_process_frames(1)
			if not is_instance_valid(s):
				fail_test("%d joueurs, gagnant %d : la scène a disparu pendant une image" % [n, g + 1])
				continue
			s.regler(4.0 + 13.0)
			var t: FilantsTextes = s._textes
			var rangs: Rect2 = Rect2(t._trio.position, t._trio.size)
			var cadre: Rect2 = Rect2(t._cadre.position, t._cadre.size)
			var quoi: String = "%d joueurs, gagnant %d" % [n, g + 1]
			assert_true(_zone().encloses(cadre) and _zone().encloses(rangs), quoi)
			assert_false(cadre.intersects(rangs), "%s : le cadre %s touche le panneau %s" % [quoi, cadre, rangs])
			var oeil: Rect2 = _boite(s._yeux[0], s._camera)
			assert_false(oeil.intersects(rangs), "%s : le panneau %s couvre le Blink %s" % [quoi, rangs, oeil])
			var pion: Rect2 = _boite(s.rangee[g]["pion"] as Node3D, s._camera)
			assert_true(_zone().grow(30.0).encloses(pion), "%s : le pion %s sort de l’image" % [quoi, pion])
			assert_lt(pion.end.y, FilantsTextes.Y_GAGNANT - 20.0, "%s : le nom reste sous les pieds" % quoi)
			var carte: Rect2 = t.carte_gagnant(g)["rect"]
			assert_true(_zone().grow(1.0).encloses(carte), "%s : sa carte %s" % [quoi, carte])
			assert_true(t.colonne(g) > carte.position.x and t.colonne(g) < carte.end.x, "%s : la carte est sous lui" % quoi)
			s.rangee[g]["pseudo"] = "Élodie"
			assert_gt((t.carte_gagnant(g)["rect"] as Rect2).size.y, FilantsTextes.HAUTEUR_GAGNANT + 10.0, "%s : l’accent a sa place" % quoi)
			await _fermer(p)


## Vu sur une capture le 22/12/2026 : le Blink volait dans l’ombre. Dès qu’il est arrivé dans l’image et jusqu’à ce qu’il soit rangé, il est
## entier dans le cercle, et les pieds du gagnant aussi quand il s’y pose.
func test_le_blink_vole_dans_la_lumiere() -> void:
	var p: Partie = await _partie()
	for n: int in [2, 5, 6, 8, 10]:
		for g: int in [0, n - 1]:
			var s: SceneFilants = _ouvrir(p, n, [_un_prix(["j%d" % (g + 1)])], 0.0)
			var dans: float = 7.2
			while dans < 14.2:
				s.regler(4.0 + dans)
				var centre: Vector2 = s._projecteur._shader.get_shader_parameter("centre")
				var rayon: float = s._projecteur._shader.get_shader_parameter("rayon")
				var quoi: String = "%d joueurs, gagnant %d, à %.1f s" % [n, g + 1, dans]
				assert_lt(s._camera.unproject_position(s._yeux[0].global_position + Vector3(0, 0.35, 0)).distance_to(centre), rayon, "%s : haut du Blink" % quoi)
				assert_lt(s._camera.unproject_position(s._yeux[0].global_position).distance_to(centre), rayon, "%s : milieu du Blink" % quoi)
				if dans > 11.5:
					var pion: Pion = s.rangee[g]["pion"]
					assert_lt(s._camera.unproject_position(pion.global_position + Vector3(0, 0.1, 0)).distance_to(centre), rayon, "%s : pieds du gagnant" % quoi)
				dans += 0.4
			await _fermer(p)


## Toutes les catégories du serveur, leurs raisons et des valeurs à trois chiffres, avec les pseudos les plus longs.
func test_chaque_prix_se_lit_en_entier() -> void:
	var p: Partie = await _partie()
	var raisons: Array = [["As des mini-jeux", "Mini-jeux gagnés", "roi_mini_jeux"], ["Sans faute", "Le moins de cases rouges visitées (au moins 4 tours joués)", "sans_faute"],
		["Dans le mille", "Objets utilisés contre un autre joueur", "cible_fidele"], ["Panier percé", "Pièces dépensées, quel que soit l’achat", "gros_depensier"], ["Chasse au Blink", "Blinks achetés", "chasseur_blink"]]
	var prix: Array = raisons.map(func(r: Array) -> Dictionary:
		return {"categorie": r[2], "libelle": r[0], "statistique": r[1], "gagnants": ["j1"], "top": [{"joueurId": "j1", "valeur": 188}, {"joueurId": "j2", "valeur": 124}, {"joueurId": "j3", "valeur": 101}]})
	for r: Dictionary in prix:    # la raison la plus longue : troisième, derrière deux pseudos longs
		r["gagnants"] = ["j3"]
	var s: SceneFilants = _ouvrir(p, 10, prix, 0.0)
	for i: int in range(prix.size()):
		s.regler(4.0 + 15.0 * i + 13.0)
		var numero: CadreTexte = s._textes._numero
		assert_eq(numero.corps.text, "%d/%d" % [i + 1, prix.size()])
		for l: Label in [s._textes._cadre.titre, s._textes._cadre.corps]:
			assert_false(Rect2(l.position, l.size).intersects(Rect2(numero.position, numero.size)), "%s sous le numéro" % l.text)
		for c: CadreTexte in [s._textes._cadre, numero]:
			for l: Label in [c.titre, c.corps]:
				if l.visible:
					assert_gte(l.get_theme_font_size("font_size"), 36)
					assert_true(Rect2(Vector2.ZERO, c.size).encloses(Rect2(l.position, l.size)), "%s dans son cadre" % l.text)
		var place: float = s._textes._trio.size.x - 2.0 * FilantsTextes.MARGES_TRIO.x
		assert_lte(s._textes._trio.size.x, _zone().size.x)
		for l: Dictionary in _lignes(s):
			var deja: float = Charte.large(l["deja"], s._textes._police, FilantsTextes.TAILLE_NOTE) + 90.0 if l["deja"] != "" else 0.0
			assert_lte(150.0 + float(l["l_pseudo"]) + deja + Charte.large(l["valeur"], s._textes._police, FilantsTextes.TAILLE_LIGNE) + 28.0, place, "%s : pseudo, raison et valeur entiers" % l["pseudo"])
	await _fermer(p)


func test_zero_prix_et_tirage() -> void:
	var p: Partie = await _partie()
	var s: SceneFilants = _ouvrir(p, 3, [], 1.0)
	assert_eq(s._textes._cadre.corps.text, "Aucun prix ce soir, place au podium")
	assert_eq(s._yeux.size(), 0)
	await _fermer(p)
	s = _ouvrir(p, 3, [_un_prix(["j1"])], 0.0, true)
	s.regler(4.0 + 15.0 + 3.0)
	assert_eq(s._textes._cadre.titre.text, "Égalité parfaite en tête")
	assert_false(s._yeux[0].visible)
	s = null
	await _fermer(p)
	# un prix sans gagnant : le Blink passe et repart
	s = _ouvrir(p, 4, [_un_prix([], "tirelire", 0)], 0.0)
	s.regler(4.0 + 9.0)
	assert_true(s._yeux[0].visible)
	s.regler(4.0 + 12.5)
	assert_false(s._yeux[0].visible)
	await _fermer(p)


## Dix gagnants à la fois : dix Blinks, une phrase, pas de panneau des trois premiers.
func test_dix_gagnants() -> void:
	var p: Partie = await _partie()
	var s: SceneFilants = _ouvrir(p, 10, [_un_prix(range(1, 11).map(func(i: int) -> String: return "j%d" % i))], 0.0)
	s.regler(4.0 + 12.5)
	assert_eq(s._yeux.filter(func(o: Node3D) -> bool: return o.visible).size(), 10)
	for i: int in range(10):
		assert_almost_eq(s._yeux[i].position.x, float(s.rangee[i]["x"]), 0.05)
	assert_eq(s._textes._cadre.corps.text, "10 ex æquo à 34\u00A0pièces\u00A0: un Blink chacun")
	await _fermer(p)


## La démonstration remet des prix que la partie explique, un par joueur au plus.
func test_la_demo_remet_des_prix_honnetes() -> void:
	var total: int = 0
	for graine: int in range(1, 13):
		var demo: DemoPartie = DemoPartie.new()
		autofree(demo)
		demo._rng.seed = graine
		demo.preparer(DonneesPlateau.charger(ThemePlateau.pour("potager-saturne").fichier), [3, 5, 8, 10][graine % 4])
		demo.avance_rapide(8)
		var servis: Array = []
		for x: Dictionary in DemoFilants.prix(demo):
			total += 1
			assert_false(x["gagnants"][0] in servis, "un joueur différent à chaque fois")
			var devant: Array = (x["top"] as Array).map(func(t: Dictionary) -> String: return t["joueurId"])
			devant = devant.slice(0, devant.find(x["gagnants"][0]))
			for id: String in devant:
				assert_true(id in servis, "ceux d’avant ont déjà le leur")
			servis.append(x["gagnants"][0])
			assert_string_contains(str(x["phrase"]), str(demo.joueur(x["gagnants"][0])["pseudo"]))
		assert_lte(servis.size(), DemoFilants.NOMBRE)
	assert_gt(total, 0)
	gut.p("Prix remis par partie, moyenne sur 12 : %.1f" % (total / 12.0))
