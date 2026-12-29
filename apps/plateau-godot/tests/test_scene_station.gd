extends GutTest
## La Station à la télé : mêmes mots que sur le téléphone, prix justes, tout à sa place à l’écran.

func _offre(liste: Array) -> Dictionary:
	return {"offres": liste, "presents": ["a"], "fenetreFinA": null}


func test_memes_noms_et_effets_que_sur_le_telephone() -> void:
	var chemin: String = ProjectSettings.globalize_path("res://").path_join("../web/src/lib/libelles.ts")
	var source: String = FileAccess.get_file_as_string(chemin).replace("\\u00A0", "\u00A0")    # l’espace insécable y est écrite en toutes lettres
	assert_ne(source, "", "libelles.ts introuvable")
	var motif: RegEx = RegEx.create_from_string("(?m)^\\s*(\\w+): \\{ nom: \"([^\"]+)\", effet: \"([^\"]+)\",(?: quand: \"[^\"]+\",)? court: \"([^\"]+)\"")
	var vus: int = 0
	for m: RegExMatch in motif.search_all(source):
		vus += 1
		assert_eq(SceneStation.OBJETS.get(m.get_string(1)), [m.get_string(2), m.get_string(4), m.get_string(3)], m.get_string(1))
	assert_eq(vus, SceneStation.OBJETS.size(), "un objet du téléphone manque à la télé, ou l’inverse")


func test_chaque_objet_a_son_modele() -> void:
	for o: String in SceneStation.OBJETS.keys():
		assert_true(ResourceLoader.exists(SceneStation.MODELE_OBJET % o), o)
	var etal: Node = (load(SceneStation.MODELE_ETAL) as PackedScene).instantiate()
	for nom: String in ["Ardoise", "Client"]:
		assert_not_null(etal.find_child(nom, true, false), nom)
	for i: int in range(SceneStation.PLACES):
		assert_not_null(etal.find_child("Objet_%d" % i, true, false), "Objet_%d" % i)
		assert_not_null(etal.find_child("Texte_%d" % i, true, false), "Texte_%d" % i)
	etal.free()


func test_prix_remise_et_portee() -> void:
	var o: Array[Dictionary] = SceneStation.lire_offres(_offre([
		{"objet": "ancre", "prix": 13, "stock": 2},
		{"objet": "bouclier", "prix": 11, "stock": 2, "prixRemise": 8},
		{"objet": "de_double", "prix": 11, "stock": 0}]), 10)
	assert_false(o[0]["portee"], "13 pièces avec 10 en bourse")
	assert_true(o[1]["portee"], "la remise compte")
	assert_eq([o[1]["prix"], o[1]["avant"]], [8, 11])
	assert_eq(o[0]["avant"], 0)
	assert_false(o[2]["portee"], "épuisé")
	assert_eq(SceneStation.suivant(o, 1), 1, "un seul objet à sa portée : il reste présenté")
	assert_eq(SceneStation.suivant(SceneStation.lire_offres(_offre([{"objet": "ancre", "prix": 13, "stock": 2}]), 0), -1), 0, "rien à sa portée : on présente quand même")
	assert_eq(SceneStation.suivant([] as Array[Dictionary], -1), -1)


func test_offre_absente_ou_mal_formee() -> void:
	assert_eq(SceneStation.lire_offres({}, 5).size(), 0)
	assert_eq(SceneStation.lire_offres({"offres": ["x", 3]}, 5).size(), 0)


func test_noms_sur_deux_lignes_au_plus() -> void:
	var police: Font = Polices.texte(700)
	for o: String in SceneStation.OBJETS.keys():
		var lignes: PackedStringArray = StationTextes.lignes_nom(SceneStation.OBJETS[o][0], police)
		assert_lte(lignes.size(), 2, o)
		for l: String in lignes:
			assert_lte(police.get_string_size(l, HORIZONTAL_ALIGNMENT_LEFT, -1, StationTextes.TAILLE_NOM).x, StationTextes.LARGEUR_NOM, l)
	assert_gte(StationTextes.TAILLE_NOM, 36)


## Projette chaque ancre comme le fait la caméra : tout tient entre la colonne des scores et le bord sûr.
func test_l_etal_tient_dans_la_zone_d_action() -> void:
	var vue: Transform3D = SceneStation.cadrage(SceneStation.DISTANCE)
	var etal: Node3D = (load(SceneStation.MODELE_ETAL) as PackedScene).instantiate() as Node3D
	var zone: Rect2 = ZoneEcran.action()
	for i: int in range(SceneStation.PLACES):
		var a: Vector3 = (etal.find_child("Texte_%d" % i, true, false) as Node3D).position
		var p: Vector2 = _ecran(vue, a)
		assert_true(zone.encloses(Rect2(p + StationTextes.CADRE.position, StationTextes.CADRE.size)), "cadre %d : %s" % [i, p])
	etal.free()
	assert_almost_eq(_ecran(vue, SceneStation.VISEE).x, SceneStation.CENTRE.x, 1.0)
	assert_almost_eq(_ecran(vue, SceneStation.VISEE).y, SceneStation.CENTRE.y, 1.0)


func _ecran(vue: Transform3D, point: Vector3) -> Vector2:
	var v: Vector3 = vue.affine_inverse() * point
	var f: float = ZoneEcran.TAILLE_REF.y * 0.5 / tan(deg_to_rad(SceneStation.FOV * 0.5))
	return ZoneEcran.TAILLE_REF * 0.5 + Vector2(v.x, -v.y) * f / -v.z
