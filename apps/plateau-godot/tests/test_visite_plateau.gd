extends GutTest
## Visite guidée de l’introduction : arrêts par partie et choix de la case montrée.

func _plateau_reel() -> DonneesPlateau:
	return DonneesPlateau.charger("res://donnees/potager-saturne.json")


func test_trois_parties_de_deux_arrets() -> void:
	for partie: int in [1, 2, 3]:
		assert_eq(VisitePlateau.arrets(partie).size(), 2, "partie %d" % partie)


func test_partie_hors_bornes_ramenee() -> void:
	assert_eq(VisitePlateau.arrets(0), VisitePlateau.arrets(1))
	assert_eq(VisitePlateau.arrets(9), VisitePlateau.arrets(3))


func test_chaque_arret_trouve_une_case_sur_le_vrai_plateau() -> void:
	var d: DonneesPlateau = _plateau_reel()
	var blink: String = d.ordre_ids[10]
	for partie: int in [1, 2, 3]:
		for a: Variant in VisitePlateau.arrets(partie):
			var cible: String = str((a as Dictionary)["cible"])
			var cid: String = VisitePlateau.case_pour(d, cible, blink)
			assert_ne(cid, "", "aucune case pour « %s »" % cible)
			if cible != "blink" and cible != "navette":
				assert_eq(d.type_case(cid), cible)
				assert_eq(d.navette_de_case(cid), 0, "une case de navette n’illustre pas « %s »" % cible)
			if cible == "navette":
				assert_ne(d.navette_de_case(cid), 0)


func test_blink_absent() -> void:
	assert_eq(VisitePlateau.case_pour(_plateau_reel(), "blink", ""), "")


func test_legendes_courtes() -> void:
	# lisibles pendant un arrêt de 4,5 s : 2 s + 0,35 s par mot (règle de lecture du plan)
	for partie: int in [1, 2, 3]:
		for a: Variant in VisitePlateau.arrets(partie):
			var mots: int = str((a as Dictionary)["texte"]).split(" ", false).size()
			assert_true(2.0 + 0.35 * mots <= 4.5, "légende trop longue : %s" % (a as Dictionary)["texte"])
