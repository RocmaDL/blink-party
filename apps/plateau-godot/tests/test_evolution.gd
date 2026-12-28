extends GutTest
## La petite table d’évolution recopiée ici est celle de `packages/shared/src/evolution.ts`, et le plateau la suit.

const SOURCE: String = "../../packages/shared/src/evolution.ts"


func _source() -> String:
	return FileAccess.get_file_as_string(ProjectSettings.globalize_path("res://").path_join(SOURCE))


func _tableau(source: String, debut: String, fin: String) -> String:
	var i: int = source.find(debut)
	assert_true(i >= 0, "introuvable dans evolution.ts : %s" % debut)
	return source.substr(i + debut.length(), source.find(fin, i + debut.length()) - i - debut.length())


func test_les_listes_sont_celles_du_serveur() -> void:
	var s: String = _source()
	assert_ne(s, "", "evolution.ts introuvable")
	var ids: Array = []
	for m: RegExMatch in RegEx.create_from_string("\"(\\w+)\"").search_all(_tableau(s, "NOUVEAUTES = [", "]")):
		ids.append(m.get_string(1))
	assert_eq(Array(Evolution.NOUVEAUTES), ids)
	var places: Dictionary = {}
	for m: RegExMatch in RegEx.create_from_string("(\\w+): ([\\d.]+)").search_all(_tableau(s, "PLACE_NOUVEAUTE: Readonly<Record<IdNouveaute, number>> = {", "}")):
		places[m.get_string(1)] = float(m.get_string(2))
	assert_eq(Evolution.PLACE, places)
	var ouverture: Dictionary = {}
	for m: RegExMatch in RegEx.create_from_string("(\\w+): \"(\\w+)\"").search_all(_tableau(s, "OUVERTURE: Partial<Record<TypeCase, IdNouveaute>> = {", "}")):
		ouverture[m.get_string(1)] = m.get_string(2)
	assert_eq(Evolution.OUVERTURE, ouverture)


func test_objets_en_vente_dans_le_meme_ordre() -> void:
	var ids: Array = []
	for m: RegExMatch in RegEx.create_from_string("\"([a-z]+_\\w+|bouclier|ancre|echangeur)\"").search_all(_tableau(_source(), "export function objetsEnVente", "return o;")):
		ids.append(m.get_string(1))
	assert_eq(Evolution.objets_en_vente(null), ids)
	assert_eq(Evolution.objets_en_vente([]), [])
	assert_eq(Evolution.objets_en_vente(["boutique"]).size(), 3)
	assert_eq(Evolution.objets_en_vente(["boutique", "chaos"]).size(), 6)


func test_type_visible() -> void:
	assert_eq(Evolution.type_visible("rouge", []), "petite")
	assert_eq(Evolution.type_visible("rouge", ["rouges"]), "rouge")
	assert_eq(Evolution.type_visible("rouge", null), "rouge", "serveur plus ancien : tout est ouvert")
	assert_eq(Evolution.type_visible("vol_blink", ["rouges", "boutique"]), "petite")
	for type: String in ["bleue", "citerne", "depart"]:
		assert_eq(Evolution.type_visible(type, []), type)


## Une partie de douze tours, la durée par défaut : les paliers tombent un à un, le dernier avant la fin.
func test_les_paliers() -> void:
	var tours: Array = Evolution.NOUVEAUTES.map(func(id: String) -> int: return Evolution.tour_nouveaute(id, 12))
	assert_eq(tours, [3, 4, 4, 6, 8, 9, 11])
	assert_eq(Evolution.ouvertes_au(1, 12), [])
	assert_eq(Evolution.ouvertes_au(12, 12).size(), Evolution.NOUVEAUTES.size())
	assert_eq(Evolution.tour_nouveaute("rouges", 1), 1)
	for id: String in Evolution.NOUVEAUTES:
		assert_between(Evolution.tour_nouveaute(id, 5), 2, 5, id)


func test_les_noms_de_route_ne_parlent_pas_de_ce_qui_est_ferme() -> void:
	var d: DonneesPlateau = DonneesPlateau.charger(Plateau.CHEMIN_PLATEAU)
	assert_eq(Recit.route(d, "P02", "B1a"), "vers la Serre")
	d.nouveautes = []
	assert_eq(Recit.route(d, "P02", "B1a"), "autre chemin")
	assert_eq(Recit.repart("Léa", d, "P02", "B1a"), "Léa prend l’autre chemin.")
	assert_eq(Recit.route(d, "P02", "P03"), "route principale")
	d.nouveautes = ["attractions"]
	assert_eq(Recit.route(d, "P02", "B1a"), "vers la Serre")
