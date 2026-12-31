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


func test_chaque_arret_trouve_sa_case() -> void:
	var d: DonneesPlateau = _plateau_reel()
	var quartiers: Array = []
	for partie: int in [1, 2, 3]:
		for a: Variant in VisitePlateau.arrets(partie):
			var cid: String = VisitePlateau.case_pour(d, str((a as Dictionary)["cible"]))
			assert_ne(cid, "", str((a as Dictionary)["cible"]))
			if not quartiers.has(d.quartier(cid)):
				quartiers.append(d.quartier(cid))
	assert_eq(quartiers[0], "clairiere", "la Clairière d’abord")
	assert_eq(quartiers.size(), 5, "puis une attraction par quartier")


func test_cible_inconnue() -> void:
	assert_eq(VisitePlateau.case_pour(_plateau_reel(), "licorne"), "")


func test_legendes_courtes() -> void:
	# lisibles pendant un arrêt de 4,5 s : 2 s + 0,35 s par mot (règle de lecture du plan)
	for partie: int in [1, 2, 3]:
		for a: Variant in VisitePlateau.arrets(partie):
			var mots: int = str((a as Dictionary)["texte"]).split(" ", false).size()
			assert_true(2.0 + 0.35 * mots <= 4.5, "légende trop longue : %s" % (a as Dictionary)["texte"])


## Retour de la première partie : la présentation était muette. L’étape se lit dans l’état ; la visite a la musique du plateau.
func test_l_etape_de_l_introduction_se_lit_dans_l_etat() -> void:
	var etat: EtatPlateau = EtatPlateau.new()
	etat.appliquer({"phase": "introduction", "introduction": {"etape": "visite", "prets": []}})
	assert_eq(etat.introduction_etape, "visite")
	etat.appliquer({"phase": "ordre_passage", "introduction": null})
	assert_eq(etat.introduction_etape, "")


## Sur l’ancien plateau, une Pousse garde son péage : la légende ne doit pas dire le contraire.
func test_la_legende_de_la_serre_suit_la_regle_du_plateau() -> void:
	var serre: Dictionary = VisitePlateau.arrets(2)[0]
	assert_string_contains(VisitePlateau.texte(DonneesPlateau.charger("res://donnees/potager.json"), serre), "grandit")
	assert_false(VisitePlateau.texte(_plateau_reel(), serre).contains("grandit"))


## Chaque plateau ne montre que ce qu’il a.
func test_la_visite_suit_le_plateau() -> void:
	var attendus: Dictionary = {
		"potager": ["tournesol", "citerne", "serre", "pie", "cueillette"],
		"port-brume": ["pie"],
		"potager-saturne": ["tournesol", "citerne", "serre", "lunette", "pie", "cueillette"],
	}
	for id: String in attendus:
		var d: DonneesPlateau = DonneesPlateau.charger(ThemePlateau.pour(id).fichier)
		var vus: Array = []
		for partie: int in [1, 2, 3]:
			for a: Dictionary in VisitePlateau.arrets(partie):
				if VisitePlateau.case_pour(d, a["cible"]) != "":
					vus.append(a["cible"])
		assert_eq(vus, attendus[id], id)
