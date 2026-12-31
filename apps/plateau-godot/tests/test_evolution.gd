extends GutTest
## La règle d’évolution recopiée ici est celle de `packages/shared/src/evolution.ts`, et chaque plateau suit ses propres paliers.

const PARTAGE: String = "../../packages/shared/src/"
const PLATEAUX: PackedStringArray = ["potager", "port-brume", "potager-saturne"]


func _source() -> String:
	return FileAccess.get_file_as_string(ProjectSettings.globalize_path("res://").path_join(PARTAGE + "evolution.ts"))


func _tableau(source: String, debut: String, fin: String) -> String:
	var i: int = source.find(debut)
	assert_true(i >= 0, "introuvable dans evolution.ts : %s" % debut)
	var j: int = source.find(fin, i + debut.length())
	assert_true(j >= 0, "introuvable dans evolution.ts : %s" % fin)
	return source.substr(i + debut.length(), j - i - debut.length())


func _plateau(id: String) -> DonneesPlateau:
	return DonneesPlateau.charger(ThemePlateau.pour(id).fichier)


func test_les_listes_sont_celles_du_serveur() -> void:
	var s: String = _source()
	assert_ne(s, "", "evolution.ts introuvable")
	var ids: Array = []
	for m: RegExMatch in RegEx.create_from_string("\"(\\w+)\"").search_all(_tableau(s, "NOUVEAUTES = [", "]")):
		ids.append(m.get_string(1))
	assert_eq(Array(Evolution.NOUVEAUTES), ids)
	var mecaniques: Dictionary = {}
	for m: RegExMatch in RegEx.create_from_string("(\\w+): \"(\\w+)\"").search_all(_tableau(s, "MECANIQUE_DE_OBJET: Partial<Record<IdObjet, IdMecanique>> = {", "}")):
		mecaniques[m.get_string(1)] = m.get_string(2)
	assert_eq(Evolution.MECANIQUE_DE_OBJET, mecaniques)


## Les places dans la partie et les cases ouvertes par chaque palier sont celles que le serveur lit, sur les trois plateaux.
func test_chaque_plateau_a_les_paliers_du_serveur() -> void:
	for id: String in PLATEAUX:
		var texte: String = FileAccess.get_file_as_string(ProjectSettings.globalize_path("res://").path_join(PARTAGE + "plateaux/%s.json" % id))
		assert_ne(texte, "", "%s.json introuvable" % id)
		var source: Dictionary = JSON.parse_string(texte)
		var d: DonneesPlateau = _plateau(id)
		assert_gt(d.ouverture.size(), 0, id)
		assert_eq(d.ouverture, source["ouverture"], id)
		assert_gt(d.ouvre_cases.size(), 0, id)
		assert_eq(d.ouvre_cases, source["ouvreCases"], id)
		for n: String in d.ouverture:
			assert_has(Evolution.NOUVEAUTES, n, id)
		for type: String in d.ouvre_cases:
			assert_true(d.ouverture.has(d.ouvre_cases[type]), "%s : %s s’ouvre à un palier qui existe" % [id, type])


func test_objets_en_vente_dans_le_meme_ordre() -> void:
	var ids: Array = []
	var retour: String = "return o.filter((objet) => objetExiste(objet, plateau));"
	for m: RegExMatch in RegEx.create_from_string("\"([a-z]+_\\w+|bouclier|ancre|echangeur)\"").search_all(_tableau(_source(), "export function objetsEnVente", retour)):
		ids.append(m.get_string(1))
	assert_eq(ids.size(), 9)
	var saturne: DonneesPlateau = _plateau("potager-saturne")
	assert_eq(Evolution.objets_en_vente(null, saturne), ids)
	assert_eq(Evolution.objets_en_vente([], saturne), [])
	assert_eq(Evolution.objets_en_vente(["boutique"], saturne).size(), 3)
	assert_eq(Evolution.objets_en_vente(["boutique", "chaos"], saturne).size(), 6)
	assert_eq(Evolution.objets_en_vente(null, _plateau("port-brume")), ids)
	assert_eq(Evolution.objets_en_vente(null, _plateau("potager")), ids.filter(func(o: String) -> bool: return o != "cle_navette"), "pas de Clé sans navettes")
	assert_true(Evolution.objet_existe("graine", _plateau("potager")))
	assert_false(Evolution.objet_existe("graine", _plateau("port-brume")), "pas de Graine sans Pousses")


func test_type_visible() -> void:
	var d: DonneesPlateau = _plateau("potager-saturne")
	assert_eq(Evolution.type_visible("rouge", [], d), "petite")
	assert_eq(Evolution.type_visible("rouge", ["rouges"], d), "rouge")
	assert_eq(Evolution.type_visible("rouge", null, d), "rouge", "serveur plus ancien : tout est ouvert")
	assert_eq(Evolution.type_visible("vol_blink", ["rouges", "boutique"], d), "petite")
	for type: String in ["bleue", "citerne", "depart"]:
		assert_eq(Evolution.type_visible(type, [], d), type)
	assert_eq(Evolution.type_visible("serre", [], d), "petite")
	assert_eq(Evolution.type_visible("serre", [], _plateau("potager")), "serre", "la Serre du Potager est ouverte dès le premier tour")


## Une partie de douze tours, la durée par défaut : les paliers tombent un à un, le dernier avant la fin.
func test_les_paliers() -> void:
	var saturne: DonneesPlateau = _plateau("potager-saturne")
	var siennes: Array = Evolution.NOUVEAUTES.filter(func(id: String) -> bool: return saturne.ouverture.has(id))
	var tours: Array = siennes.map(func(id: String) -> int: return Evolution.tour_nouveaute(id, 12, saturne))
	assert_eq(tours, [3, 4, 4, 6, 8, 9, 11])
	for plateau: String in PLATEAUX:
		var d: DonneesPlateau = _plateau(plateau)
		assert_eq(Evolution.ouvertes_au(1, 12, d), [], plateau)
		assert_eq(Evolution.ouvertes_au(12, 12, d).size(), d.ouverture.size(), plateau)
		assert_eq(Evolution.tour_nouveaute("rouges", 1, d), 1, plateau)
		var vues: Array = []
		for tour: int in range(1, 13):
			vues += Evolution.du_tour(tour, 12, d)
			assert_eq(Evolution.ouvertes_au(tour, 12, d).size(), vues.size(), "%s, tour %d" % [plateau, tour])
		for id: String in Evolution.NOUVEAUTES:
			if d.ouverture.has(id):
				assert_between(Evolution.tour_nouveaute(id, 5, d), 2, 5, "%s, %s" % [plateau, id])
			else:
				assert_eq(Evolution.tour_nouveaute(id, 12, d), Evolution.JAMAIS, "%s, %s" % [plateau, id])


## Ce qu’un plateau a sans l’annoncer est là dès le premier tour.
func test_active() -> void:
	var port: DonneesPlateau = _plateau("port-brume")
	var saturne: DonneesPlateau = _plateau("potager-saturne")
	assert_true(Evolution.active("navettes", [], port))
	assert_false(Evolution.active("navettes", [], saturne))
	assert_true(Evolution.active("navettes", ["navettes"], saturne))
	assert_true(Evolution.active("navettes", null, saturne))
	assert_eq([Evolution.palier_duels(port), Evolution.palier_duels(saturne)], ["pie", "attractions"])
	assert_eq([Evolution.palier_tournesol(_plateau("potager")), Evolution.palier_tournesol(saturne)], ["jardin", "attractions"])


func test_les_noms_de_route_ne_parlent_pas_de_ce_qui_est_ferme() -> void:
	var d: DonneesPlateau = _plateau("potager-saturne")
	assert_eq(Recit.route(d, "P02", "B1a"), "vers la Serre")
	d.nouveautes = []
	assert_eq(Recit.route(d, "P02", "B1a"), "autre chemin")
	assert_eq(Recit.repart("Léa", d, "P02", "B1a"), "Léa prend l’autre chemin.")
	assert_eq(Recit.route(d, "P02", "P03"), "route principale")
	d.nouveautes = ["attractions"]
	assert_eq(Recit.route(d, "P02", "B1a"), "vers la Serre")
	var potager: DonneesPlateau = _plateau("potager")
	potager.nouveautes = []
	assert_eq(Recit.route(potager, "C0", "CE1"), "vers la Serre", "ouverte dès le premier tour")
	assert_eq(Recit.route(potager, "C0", "CO1"), "autre chemin", "la Cueillette attend le jardin")
	potager.nouveautes = ["jardin"]
	assert_eq(Recit.route(potager, "C0", "CO1"), "vers la Cueillette")
