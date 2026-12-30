extends GutTest
## Ce que la télé n’écrit plus, parce que l’image le montre. Chaque phrase vient de `Recit` lui-même : s’il change ses mots, ce test le dit.

const TOUR: String = "Léa joue, puis Tom."

var _d: DonneesPlateau


func before_all() -> void:
	_d = DonneesPlateau.charger(Plateau.CHEMIN_PLATEAU)


func _dit(texte: String, dit: String = "", tour: String = TOUR) -> String:
	return TriRecit.phrase(texte, "Léa", dit, tour)


func test_le_de_et_la_marche_ne_changent_pas_la_carte() -> void:
	for t: String in [Recit.va_lancer("Léa"), Recit.lance("Léa"), Recit.lance("Léa", 2), Recit.lance("Léa", 3), Recit.resultat_de("Léa", [5], 5)]:
		assert_eq(_dit(t, "Léa part vers la Serre."), "Léa part vers la Serre.", t)
		assert_eq(_dit(t), TOUR, "%s, après la phrase d’un autre" % t)
		assert_eq(_dit(t, "", ""), "Léa joue.", "%s, télé rechargée" % t)


func test_le_total_d_avant_ne_reste_pas_pendant_un_autre_lancer() -> void:
	assert_eq(_dit(Recit.lance("Léa", 2), Recit.resultat_de("Léa", [5, 2], 7)), TOUR)


func test_une_route_passee_ne_se_lit_plus() -> void:
	for t: String in [Recit.poursuit("Léa"), Recit.reprend("Léa")]:
		assert_eq(_dit(t, "Léa part vers la Serre."), TOUR, t)


func test_les_faits_utiles_restent() -> void:
	for t: String in [
		Recit.resultat_de("Léa", [5, 2], 7), Recit.resultat_de("Léa", [5], 2), Recit.repart("Léa", _d, "P02", "B1a"), Recit.halte("Léa", {"lieu": "boutique"}),
		Recit.blink_trop_cher("Léa", 20, 4), Recit.achat_blink("Léa", 20), Recit.rien_a_portee("Léa", "station"), Recit.pousse_plantee("Léa", 0),
		Recit.peage("Léa", "Tom", 3), Recit.graine("Léa", 5), Recit.fin_cueillette("Léa", 6, true), Recit.tournesol_paye("Léa", "est"),
	]:
		assert_eq(_dit(t), t)


func test_la_regle_de_l_evenement_reste_seule() -> void:
	var rappel: String = Recit.rappel_evenement({"nom": "Vent dans le dos", "rappel": "un dé de plus"}, "j1")
	assert_eq(_dit(Recit.va_lancer("Léa") + rappel), "Vent dans le dos\u00A0: un dé de plus.")


func test_une_question_n_est_posee_qu_une_fois() -> void:
	assert_eq(_dit(Recit.choix_route("Léa", _d, "P02", PackedStringArray(["P03", "B1a"]))), "Léa choisit sa route.")
	assert_eq(_dit(Recit.choix_tournesol("Léa", 5)), "Léa choisit sa route.")
	assert_eq(_dit(Recit.blink_propose("Léa", 20)), Recit.choisit("Léa"))
	for id: String in Recit.ATTRACTIONS:
		for panier: int in [0, 6]:
			assert_eq(_dit(Recit.choix_attraction("Léa", id, panier)), Recit.choisit("Léa"), id)


func test_plus_court() -> void:
	assert_eq(_dit(Recit.pousse_plantee("Léa", 3)), "Léa plante une Pousse, péage 3 pièces.")
	var achat: Array = [{"type": "pieces", "joueurId": "j1", "delta": -12, "raison": "Station"}, {"type": "objet_gagne", "joueurId": "j1"}]
	assert_eq(_dit(Recit.achats(achat, {"j1": "Léa"})), "Léa achète un objet pour 12 pièces.")


func test_le_blink_ne_se_dit_que_s_il_y_a_du_neuf() -> void:
	assert_eq(TriRecit.phrase(Recit.blink_en_place(_d, "P25", 0), ""), "")
	for t: String in [Recit.blink_en_place(_d, "P25", 20), Recit.blink_deplace(_d, "P25"), Recit.blink_deplace(_d, "P25", true)]:
		assert_eq(TriRecit.phrase(t, ""), t)


func test_le_crepuscule_ne_se_dit_qu_en_grand() -> void:
	for tours: int in [0, 1, 2]:
		assert_eq(TriRecit.phrase(Recit.crepuscule(tours), ""), "")


func test_chaque_dessin_existe() -> void:
	for mot: String in TriRecit.DESSINS:
		assert_not_null(TriRecit.dessin(mot), mot)
	assert_null(TriRecit.dessin("Tour 3 sur 8"))


func test_titres_du_tour() -> void:
	assert_eq(TriRecit.titre_du_tour("Tour 3 sur 8"), "Tour 3")
	assert_eq(TriRecit.titre_du_tour("Tour 12 sur 12"), "Dernier tour")


func test_l_ordre_se_relit() -> void:
	var joueurs: Array = [{"id": "a", "pseudo": "Léa"}, {"id": "b", "pseudo": "Jean Paul"}, {"id": "c", "pseudo": "Léa B"}]
	assert_eq(TriRecit.ordre("1.\u00A0Jean\u00A0Paul\u00A0(6)\u00A0\u00A0 2.\u00A0Léa\u00A0B\u00A0(4)\u00A0\u00A0 3.\u00A0Léa\u00A0(4)", joueurs), ["b", "c", "a"] as Array[String])
	assert_eq(TriRecit.ordre("1.\u00A0Jean\u00A0Paul\u00A0\u00A0 2.\u00A0Léa", joueurs), [] as Array[String], "il manque quelqu’un : la liste s’affiche telle quelle")
