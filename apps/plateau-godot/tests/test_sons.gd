extends GutTest
## Autoload Sons : variantes, volume du manifeste, boucles, couches de musique, tension, muet et baisse sous les effets.

const CASE_POTAGER: String = "P00"


func before_each() -> void:
	Sons.regler_actif(true)
	Sons.musique("")
	Sons.quartier("")
	Sons.tension(false)
	Sons._departs.clear()


func after_all() -> void:
	before_each()
	Sons.ambiance("")


func _etat(tour: int, total: int, case_id: String, son: bool = true) -> Dictionary:
	return { "tour": tour, "reglages": { "toursTotal": total, "sonTele": son }, "joueurActifId": "a",
		"joueurs": [{ "id": "b", "position": "zzz" }, { "id": "a", "position": case_id }] }


func _case_du(quartier: String) -> String:
	Sons._quartier_de("potager-saturne", "")
	for c: String in Sons._quartiers["potager-saturne"]:
		if Sons._quartiers["potager-saturne"][c] == quartier:
			return c
	return ""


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
	var cles: Array = ["musique_plateau", "ambiance_plateau"]
	cles.append_array((Sons._info("musique_plateau")["couches"] as Dictionary).values())
	for cle: String in cles:
		var flux: AudioStream = Sons._flux_de(cle)
		assert_not_null(flux, cle)
		assert_true((flux as AudioStreamOggVorbis).loop, cle + " doit boucler")


func test_effet_ne_boucle_pas() -> void:
	assert_false((Sons._flux_de("case_chaos") as AudioStreamOggVorbis).loop)


func test_couches_multiples_exacts_de_la_musique() -> void:
	var info: Dictionary = Sons._info("musique_plateau")
	var mesure: float = float(info["mesure_s"])
	var total: float = Sons._flux_de("musique_plateau").get_length()
	assert_almost_eq(total, 32.0 * mesure, 0.0001)
	for cle: String in (info["couches"] as Dictionary).values():
		assert_almost_eq(Sons._flux_de(cle).get_length(), 8.0 * mesure, 0.0001, cle)
	for d: float in info["departs_s"]:
		assert_almost_eq(fposmod(d, 8.0 * mesure), 0.0, 0.0001, "départ au début d’un groupe de huit mesures")


func test_couche_du_quartier_du_joueur_actif() -> void:
	Sons.musique("musique_plateau")
	Sons._sur_etat(_etat(1, 8, _case_du("port")))
	assert_eq(str(Sons._couches["quartier"]["cle"]), "couche_port")
	assert_false(Sons._couches.has("tension"))
	Sons._sur_etat(_etat(1, 8, _case_du("verger")))
	assert_eq(str(Sons._couches["quartier"]["cle"]), "couche_verger")
	Sons.quartier("quartier inconnu")
	assert_false(Sons._couches.has("quartier"), "un quartier sans couche ne garde pas la précédente")


func test_tension_aux_deux_derniers_tours() -> void:
	Sons.musique("musique_plateau")
	for cas: Array in [[6, 8, false], [7, 8, true], [8, 8, true], [2, 3, false]]:
		Sons._sur_etat(_etat(cas[0], cas[1], _case_du("port")))
		assert_eq(Sons._couches.has("tension"), cas[2], "tour %d sur %d" % [cas[0], cas[1]])


## Le serveur dit quand le soir tombe : la musique se tend au même tour que l’image.
func test_tension_au_crepuscule() -> void:
	Sons.musique("musique_plateau")
	for soir: bool in [true, false]:
		var e: Dictionary = _etat(3, 8, _case_du("port"))
		e["plateau"] = {"crepuscule": soir}
		Sons._sur_etat(e)
		assert_eq(Sons._couches.has("tension"), soir)


func test_couches_se_taisent_avec_la_musique() -> void:
	Sons.musique("musique_plateau")
	Sons.quartier("port")
	Sons.musique("")
	assert_eq(Sons._couches.size(), 0)


func test_attente_mesure() -> void:
	assert_almost_eq(Sons.attente_mesure(0.5, 2.6), 2.1, 0.0001)
	assert_almost_eq(Sons.attente_mesure(5.3, 2.6), 2.5, 0.0001)
	assert_eq(Sons.attente_mesure(5.0, 0.0), 0.0)


func test_la_musique_repart_d_une_autre_partie() -> void:
	var vus: Array = []
	for i: int in range(4):
		vus.append(Sons._prochain_depart("musique_plateau"))
	assert_eq(vus[0], 0.0)
	assert_ne(vus[1], vus[0])
	assert_eq(vus[3], vus[0])


func test_muet_du_capitaine_puis_retabli() -> void:
	Sons.musique("musique_plateau")
	await wait_seconds(0.2)
	assert_true(Sons._musique.playing)
	Sons._sur_etat(_etat(1, 8, CASE_POTAGER, false))
	assert_false(Sons.actif)
	assert_false(Sons._musique.playing)
	Sons._sur_etat(_etat(1, 8, CASE_POTAGER, true))
	await wait_seconds(0.2)
	assert_true(Sons._musique.playing, "la musique reprend quand le Capitaine remet le son")


func test_baisse_sous_un_effet_important() -> void:
	var bus: int = AudioServer.get_bus_index(Sons.BUS_MUSIQUE)
	if Sons._tween_baisse != null:    # un grand effet joué par l’essai d’avant baisse peut-être encore la musique
		Sons._tween_baisse.kill()
	Sons._baisse_fin = 0
	Sons._regler_bus(0.0)
	Sons.jouer("saut_case", 0)
	await wait_seconds(0.2)
	assert_almost_eq(AudioServer.get_bus_volume_db(bus), 0.0, 0.05, "un pas ne baisse pas la musique")
	Sons.baisser(6.0, 0.4)
	await wait_seconds(0.25)
	assert_almost_eq(AudioServer.get_bus_volume_db(bus), -6.0, 0.05)
	Sons.baisser(3.0, 0.2)
	await wait_seconds(0.2)
	assert_almost_eq(AudioServer.get_bus_volume_db(bus), -6.0, 0.3, "la baisse la plus forte l’emporte")
	await wait_seconds(1.4)
	assert_almost_eq(AudioServer.get_bus_volume_db(bus), 0.0, 0.05, "la musique remonte")
