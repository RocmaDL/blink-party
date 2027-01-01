extends GutTest
## Le budget de l’image (`scripts/outils/budget.gd`, expliqué dans CLAUDE.md) : un dépassement fait échouer ce test.

const MODELES: String = "res://assets/modeles/"
const PLATEAUX: Array[String] = ["potager-saturne", "potager"]


func test_chaque_modele_tient_dans_son_budget() -> void:
	var releve: PackedStringArray = []
	for f: String in DirAccess.get_files_at(MODELES):
		if not f.ends_with(".glb"):
			continue
		var t: int = Budget.triangles_modele(MODELES + f)
		releve.append("%s %d" % [f.get_basename(), t])
		assert_lte(t, Budget.limite_modele(f), "%s : trop de triangles" % f)
	gut.p("triangles : " + ", ".join(releve))


func test_le_plateau_entier_tient_dans_son_budget(id: String = use_parameters(PLATEAUX)) -> void:
	var p: Plateau = Plateau.new()
	p.id_plateau = id
	add_child_autofree(p)
	if not p.complet:
		await wait_for_signal(p.construit, 120.0)
	if p.demo != null:
		p.demo.free()    # sinon la démonstration ferme et ouvre des cases pendant la mesure
		p.demo = null
	p.montrer_nouveautes(null)
	var places: Dictionary = Regroupeur.relever(p.quartiers.values())
	await wait_process_frames(Regroupeur.IMAGES_DE_GUET)
	var mobiles: Dictionary = Regroupeur.mobiles(places)
	await wait_seconds(0.6)    # les vaisseaux arrivent à quai, sinon les deux comptes ne portent pas sur la même chose
	var avant: Dictionary = Budget.compter(p._racine_decor)
	var fondus: int = await Regroupeur.fondre(p.quartiers.values(), p._racine_decor, {}, mobiles)
	for m: MeshInstance3D in mobiles:
		assert_true(m.is_visible_in_tree() and m.mesh != null, "%s bouge : il doit rester à part" % m.get_path())
	var apres: Dictionary = Budget.compter(p._racine_decor)
	gut.p("%s : %s, puis %s une fois %d objets fondus, %d animés à part" % [id, avant, apres, fondus, mobiles.size()])
	assert_between(mobiles.size(), 1, 12, "le décor animé (pales du moulin, soucoupe, parabole) reste à part, et lui seul")
	assert_gt(fondus, 60, "le décor immobile doit se fondre : voir `Regroupeur`")
	assert_lt(int(apres["dessins"]), int(avant["dessins"]) - fondus, "fondre le décor doit retirer des appels de dessin")
	assert_almost_eq(int(apres["triangles"]), int(avant["triangles"]), 50, "fondre ne doit rien perdre ni rien ajouter à l’image")
	p.montrer_nouveautes([])
	var ferme: Dictionary = Budget.compter(p._racine_decor)
	gut.p("%s au premier tour, tout fermé : %s" % [id, ferme])
	for etat: Dictionary in [apres, ferme]:
		assert_lte(int(etat["triangles"]), Budget.TRIANGLES_PLATEAU, "triangles")
		assert_lte(int(etat["dessins"]), Budget.DESSINS_PLATEAU, "appels de dessin")
		assert_lte(int(etat["matieres"]), Budget.MATIERES_PLATEAU, "matériaux différents")
	var avec_ombre: int = 0
	for l: Node in p.find_children("*", "Light3D", true, false):
		avec_ombre += 1 if (l as Light3D).shadow_enabled and (l as Light3D).is_visible_in_tree() else 0
	assert_lte(avec_ombre, Budget.LUMIERES_AVEC_OMBRE, "lumières qui portent une ombre")


func test_le_lobby_plein_tient_dans_son_budget() -> void:
	var quai: Quai = (load("res://scenes/lobby/Quai.tscn") as PackedScene).instantiate() as Quai
	add_child_autofree(quai)
	var vide: Dictionary = Budget.compter(quai)
	var joueurs: Array = []
	for i: int in range(PlacesQuai.NB_PLACES):
		joueurs.append({"id": "j%d" % i, "pseudo": "Maximilienne", "astre": Astres.ASTRES[i], "couleur": Quai.COULEURS.keys()[i], "connecte": true})
	quai.actualiser(joueurs, "j0")
	var plein: Dictionary = Budget.compter(quai)
	gut.p("lobby : %s vide, %s à dix" % [vide, plein])
	assert_lte(int(plein["triangles"]), Budget.TRIANGLES_LOBBY, "triangles")
	assert_lte(int(plein["dessins"]), Budget.DESSINS_LOBBY, "appels de dessin")
	assert_lte(int(plein["matieres"]), Budget.MATIERES_LOBBY, "matériaux différents")


func test_particules_par_effet() -> void:
	var motif: RegEx = RegEx.create_from_string("\\.amount\\s*=\\s*(\\d+)")
	for f: String in _fichiers("res://scripts", ".gd"):
		for m: RegExMatch in motif.search_all(FileAccess.get_file_as_string(f)):
			assert_lte(int(m.get_string(1)), Budget.PARTICULES, "%s : trop de particules" % f)


func test_poids_des_fichiers() -> void:
	var modeles: int = _poids("res://assets/modeles", ".glb")
	var sons: int = _poids("res://assets/son", ".ogg")
	gut.p("poids : modèles %d o, sons %d o" % [modeles, sons])
	assert_lte(modeles, Budget.POIDS_MODELES, "modèles")
	assert_lte(sons, Budget.POIDS_SONS, "sons")


## Un modèle tiers part dans l’export seulement si le jeu s’en sert ; un modèle exclu ne doit plus être cité.
func test_l_export_ne_transporte_que_l_utile() -> void:
	var reglages: ConfigFile = ConfigFile.new()
	assert_eq(reglages.load("res://export_presets.cfg"), OK)
	var exclus: PackedStringArray = str(reglages.get_value("preset.0", "exclude_filter")).split(",", false)
	var est_exclu: Callable = func(chemin: String) -> bool:
		for motif: String in exclus:
			if chemin.trim_prefix("res://").matchn(motif.strip_edges()):
				return true
		return false
	var source: String = ""
	for f: String in _fichiers("res://scripts", ".gd") + _fichiers("res://scenes", ".tscn"):
		if not est_exclu.call(f):
			source += FileAccess.get_file_as_string(f)
	for f: String in _fichiers("res://assets/tiers", ".glb"):
		var nom: RegEx = RegEx.create_from_string("[\"/]%s(\\.glb)?\"" % f.get_file().get_basename())
		var cite: bool = nom.search(source) != null
		if cite:
			assert_false(est_exclu.call(f), "%s sert au jeu mais est exclu de l’export (export_presets.cfg)" % f)
		else:
			assert_true(est_exclu.call(f), "%s ne sert plus : à exclure dans export_presets.cfg" % f)


func _poids(dossier: String, fin: String) -> int:
	var total: int = 0
	for f: String in _fichiers(dossier, fin):
		total += FileAccess.open(f, FileAccess.READ).get_length()
	return total


func _fichiers(dossier: String, fin: String) -> PackedStringArray:
	var res: PackedStringArray = []
	for f: String in DirAccess.get_files_at(dossier):
		if f.ends_with(fin):
			res.append(dossier.path_join(f))
	for d: String in DirAccess.get_directories_at(dossier):
		res.append_array(_fichiers(dossier.path_join(d), fin))
	return res
