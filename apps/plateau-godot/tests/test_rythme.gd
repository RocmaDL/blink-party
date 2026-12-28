extends GutTest
## Durées voulues (22/12/2026, « ça va toujours aussi très vite ») : la copie de Godot doit les donner.


func test_rythme_valeurs() -> void:
	assert_eq(Rythme.duree("annonce_joueur"), 2.5)
	assert_eq(Rythme.duree("de"), 3.0)
	assert_eq(Rythme.duree("saut_case"), 0.7)
	assert_eq(Rythme.duree("effet_case"), 3.0)


func test_copie_identique_a_la_source_partagee() -> void:
	var source: String = ProjectSettings.globalize_path("res://").path_join("../../packages/shared/src/rythme.json")
	if not FileAccess.file_exists(source):
		pass_test("source absente (projet copié seul)")
		return
	assert_eq(FileAccess.get_file_as_string(Rythme.CHEMIN), FileAccess.get_file_as_string(source), "copier rythme.json dans donnees/")


func test_valeurs_de_repli_a_jour() -> void:
	for cle: String in Rythme.PAR_DEFAUT.keys():
		assert_eq(float(Rythme.PAR_DEFAUT[cle]), Rythme.duree(cle), "repli périmé : %s" % cle)


func test_chaque_phrase_courte_a_le_temps_d_etre_lue() -> void:
	# Phrases les plus fréquentes, avec un pseudo long : lues avant que la suite arrive.
	assert_true(Rythme.lecture("Au tour de Maximilienne") <= Rythme.duree("annonce_joueur"))
	assert_true(Rythme.lecture("Case bleue : Maximilienne gagne 4 pièces.") <= Rythme.duree("effet_case") + Rythme.duree("pause_action"))
	assert_true(Rythme.lecture("Maximilienne lance le dé.") <= Rythme.duree("de"))
