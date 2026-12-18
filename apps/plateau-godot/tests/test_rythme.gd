extends GutTest

func test_rythme_valeurs() -> void:
	assert_eq(Rythme.duree("saut_case"), 0.45)
	assert_eq(Rythme.duree("de"), 1.5)
	assert_eq(Rythme.duree("annonce_joueur"), 1.5)
