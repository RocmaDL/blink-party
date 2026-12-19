extends GutTest

func _ligne(n: int) -> DonneesPlateau:
	var cases: Array = []
	var liens: Array = []
	for i: int in range(n):
		cases.append({"id": "P%d" % i, "type": "bleue", "x": i * 3.0, "y": 0.0, "z": 0.0})
		if i < n - 1:
			liens.append({"de": "P%d" % i, "vers": "P%d" % (i + 1)})
	return DonneesPlateau.depuis_dictionnaire({"cases": cases, "liens": liens})


func test_chemin_lineaire() -> void:
	var p: DonneesPlateau = _ligne(20)
	assert_eq(p.chemin("P0", 3), PackedStringArray(["P1", "P2", "P3"]))


func test_chemin_embranchement() -> void:
	var cases: Array = []
	for id: String in ["P4", "P5", "P6", "P7", "Q1", "Q2", "Q3"]:
		cases.append({"id": id, "type": "bleue", "x": 0.0, "y": 0.0})
	var liens: Array = [
		{"de": "P4", "vers": "P5"}, {"de": "P5", "vers": "P6"}, {"de": "P5", "vers": "Q1"},
		{"de": "P6", "vers": "P7"}, {"de": "Q1", "vers": "Q2"}, {"de": "Q2", "vers": "Q3"},
	]
	var p: DonneesPlateau = DonneesPlateau.depuis_dictionnaire({"cases": cases, "liens": liens})
	assert_eq(p.chemin("P4", 3, {"P5": "Q1"}), PackedStringArray(["P5", "Q1", "Q2"]))
	assert_eq(p.chemin("P4", 3), PackedStringArray(["P5", "P6", "P7"]))
	assert_true(p.est_embranchement("P5"))


func test_plateau_complet() -> void:
	var p: DonneesPlateau = DonneesPlateau.charger("res://donnees/potager-saturne.json")
	assert_eq(p.cases.size(), 64)
	assert_eq(p.emplacements_blink.size(), 8)
	assert_eq(p.navettes.size(), 3)
	for l: Dictionary in p.liens:
		assert_true(p.a_case(str(l["de"])) and p.a_case(str(l["vers"])), "lien vers case connue")
	var c: Dictionary = p.cases["P00"]
	assert_eq(p.position_case("P00"), Vector3(float(c["x"]), float(c["z"]), float(c["y"])))


func test_navette_fermee_non_empruntable() -> void:
	var p: DonneesPlateau = DonneesPlateau.charger("res://donnees/potager-saturne.json")
	assert_eq(p.navette_du_lien("P03", "N1a"), 1)
	assert_true(p.suivants_ouverts("P03", 1).has("N1a"))
	assert_false(p.suivants_ouverts("P03", 2).has("N1a"))
	assert_true(p.est_embranchement_ouvert("P02", 1))


# --- caméra : l’angle ne change qu’aux frontières de quartier (19/12/2026)

func _deux_quartiers() -> DonneesPlateau:
	var cases: Array = []
	for id: String in ["A1", "A2", "B1", "B2", "N1"]:
		cases.append({"id": id, "type": "bleue", "x": 0.0, "y": 0.0, "z": 0.0, "quartier": "potager" if id.begins_with("A") else "port"})
	var liens: Array = [{"de": "A1", "vers": "A2"}, {"de": "A2", "vers": "B1"}, {"de": "B1", "vers": "B2"}]
	var d: DonneesPlateau = DonneesPlateau.depuis_dictionnaire({"cases": cases, "liens": liens})
	d._case_navette["N1"] = 1
	return d


func test_yaw_inchange_dans_un_quartier() -> void:
	var d: DonneesPlateau = _deux_quartiers()
	assert_false(d.quartier_change("A1", "A2"))
	assert_false(d.quartier_change("B1", "B2"))


func test_yaw_change_a_la_frontiere() -> void:
	var d: DonneesPlateau = _deux_quartiers()
	assert_true(d.quartier_change("A2", "B1"))


func test_yaw_navette() -> void:
	var d: DonneesPlateau = _deux_quartiers()
	assert_false(d.quartier_change("A2", "N1"), "arriver sur une navette garde l’angle")
	assert_true(d.quartier_change("N1", "B1"), "sortir d’une navette réoriente")
