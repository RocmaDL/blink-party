extends GutTest
## Autoload Sons : variantes, volume du manifeste, boucles.

func test_variantes_saut_case() -> void:
	Sons.journal.clear()
	Sons.jouer("saut_case", 0)
	Sons.jouer("saut_case", 5)
	assert_eq(Sons.journal[0], "saut_case_1")
	assert_eq(Sons.journal[1], "saut_case_2")


func test_variantes_compteur() -> void:
	Sons.journal.clear()
	Sons.jouer("compteur_tic", 2)
	assert_eq(Sons.journal[0], "compteur_tic_3")


func test_cle_sans_variante_inchangee() -> void:
	Sons.journal.clear()
	Sons.jouer("clic", 3)
	assert_eq(Sons.journal[0], "clic")


func test_volume_du_manifeste() -> void:
	assert_almost_eq(Sons._volume_db("clic_retour", 1.0), linear_to_db(0.9), 0.01)
	assert_almost_eq(Sons._volume_db("musique_plateau", 1.0), linear_to_db(0.4), 0.01)


func test_boucles_actives() -> void:
	for cle: String in ["musique_plateau", "musique_lobby", "ambiance_plateau"]:
		var flux: AudioStream = Sons._flux_de(cle)
		assert_not_null(flux, cle)
		assert_true((flux as AudioStreamOggVorbis).loop, cle + " doit boucler")
