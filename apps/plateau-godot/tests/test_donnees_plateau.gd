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


func test_position_case() -> void:
	var p: DonneesPlateau = DonneesPlateau.charger("res://donnees/maquette-potager.json")
	var c: Dictionary = p.cases["P0"]
	assert_eq(p.position_case("P0"), Vector3(float(c["x"]), float(c["z"]), float(c["y"])))
	assert_eq(p.cases.size(), 20)


func test_maquette_boucle_et_embranchement() -> void:
	var p: DonneesPlateau = DonneesPlateau.charger("res://donnees/maquette-potager.json")
	assert_eq(p.chemin("P15", 1), PackedStringArray(["P0"]))
	assert_eq(p.chemin("P4", 3, {"P5": "Q1"}), PackedStringArray(["P5", "Q1", "Q2"]))
