extends GutTest
## La démonstration suit les règles du vrai jeu : départ à zéro, jamais de négatif, aucun achat sans l’argent, et les
## mêmes valeurs que `apps/server/src/moteur/reglages.json`.


func _demo(nb: int, graine: int) -> DemoPartie:
	var demo: DemoPartie = DemoPartie.new()
	autofree(demo)
	demo._rng.seed = graine
	demo.preparer(DonneesPlateau.charger(ThemePlateau.pour("potager-saturne").fichier), nb)
	return demo


func test_depart_a_zero() -> void:
	for j: Dictionary in _demo(10, 1).etat_public()["joueurs"]:
		assert_eq(int(j["pieces"]), 0)
		assert_eq(int(j["blinks"]), 0)
		assert_eq(int(j["prixBlink"]), EconomieDemo.prix_blink(0))


func test_parties_entieres_sans_dette() -> void:
	var achats: int = 0
	for graine: int in range(1, 41):
		var demo: DemoPartie = _demo([4, 6, 8, 10][graine % 4], graine)
		for manche: int in range(8):
			demo.avance_rapide(1)
			var blinks: int = 0
			for j: Dictionary in demo.joueurs:
				blinks += int(j["blinks"])
				if int(j["pieces"]) < 0:
					fail_test("solde négatif : graine %d, manche %d" % [graine, manche + 1])
				if int(j["nbObjets"]) < 0 or int(j["nbObjets"]) > EconomieDemo.INVENTAIRE_MAX:
					fail_test("sac impossible : %d objets" % int(j["nbObjets"]))
			assert_eq(blinks, demo.nb_achats + demo.nb_offerts - demo.nb_perdus, "un Blink en main a été acheté, ou donné par le Chaos (un vol ne fait que le déplacer)")
		achats += demo.nb_achats
	gut.p("Blinks achetés par partie, moyenne sur 40 : %.1f" % (achats / 40.0))


func test_achat_refuse_sans_argent() -> void:
	var demo: DemoPartie = _demo(4, 3)
	demo.muet = true
	var j: Dictionary = demo.joueurs[0]
	j["pieces"] = EconomieDemo.prix_blink(0) - 1
	demo._acheter_blink(j)
	assert_eq(int(j["blinks"]), 0)
	assert_eq(int(j["pieces"]), EconomieDemo.prix_blink(0) - 1)
	j["pieces"] = EconomieDemo.prix_blink(0)
	demo._acheter_blink(j)
	assert_eq(int(j["blinks"]), 1)
	assert_eq(int(j["pieces"]), 0)
	for o: Dictionary in demo.etat_public()["joueurs"]:
		assert_eq(int(o["prixBlink"]), EconomieDemo.prix_blink(1), "le suivant coûte plus cher, et autant pour tout le monde")


func test_le_blink_se_pose_loin_des_joueurs() -> void:
	for n: int in [3, 6, 8, 10]:
		var demo: DemoPartie = _demo(n, 5)
		demo.muet = true
		for i: int in range(150):
			for o: Dictionary in demo.joueurs:
				o["position"] = str(demo.d.cases.keys()[demo._rng.randi_range(0, demo.d.cases.size() - 1)])
			var avant: String = demo.case_blink
			demo.case_blink = demo._place_blink(demo.joueurs[0])
			assert_ne(demo.case_blink, avant)
			for o: Dictionary in demo.joueurs:
				if demo.d.distance(str(o["position"]), demo.case_blink) < EconomieDemo.DISTANCE_BLINK:
					fail_test("Blink en %s, à moins de cinq cases devant %s" % [demo.case_blink, o["position"]])


func test_memes_valeurs_que_le_serveur() -> void:
	var chemin: String = ProjectSettings.globalize_path("res://").path_join("../server/src/moteur/reglages.json")
	if not FileAccess.file_exists(chemin):
		pass_test("serveur absent (projet copié seul)")
		return
	var r: Dictionary = JSON.parse_string(FileAccess.get_file_as_string(chemin))
	assert_eq(Array(EconomieDemo.PRIX_BLINK_PALIERS), (r["prix_blink_paliers"] as Array).map(func(x: Variant) -> int: return int(x)), "prix_blink_paliers")
	assert_eq(str(r["prix_blink_portee"]), "table", "prix_blink_portee")
	assert_eq(EconomieDemo.PIECES_DEPART, int(r["pieces_depart"]), "pieces_depart")
	assert_eq(DemoPartie.NAVETTES_PAR_TOUR, int(r["navettes_ouvertes"]), "navettes_ouvertes")
	assert_eq(EconomieDemo.DISTANCE_BLINK, int(r["blink"]["distance_min"]), "blink.distance_min")
	assert_eq(EconomieDemo.CASE_BLEUE, int(r["cases"]["bleue"]), "cases.bleue")
	assert_eq(EconomieDemo.CASE_ROUGE, int(r["cases"]["rouge"]), "cases.rouge")
	assert_eq(EconomieDemo.CASE_PETITE, int(r["cases"]["petite"]), "cases.petite")
	assert_eq(EconomieDemo.PIECES_SI_PLEIN, int(r["cases"]["cadeau_pieces_si_plein"]), "cadeau_pieces_si_plein")
	assert_eq(EconomieDemo.IMMUNITE_VOL_TOURS, int(r["cases"]["vol_blink"]["immunite_tours"]), "immunite_tours")
	assert_eq(EconomieDemo.INVENTAIRE_MAX, int(r["inventaire_max"]), "inventaire_max")
	var moins_cher: int = 999
	var a_l_etal: int = 0
	for o: Dictionary in (r["objets"] as Dictionary).values():
		if not bool(o.get("hors_station", false)):
			a_l_etal += 1
			moins_cher = mini(moins_cher, int(o["prix"]))
	assert_eq(EconomieDemo.PRIX_OBJET, moins_cher, "objet le moins cher")
	for o: String in EconomieDemo.PRIX_OBJETS.keys():
		assert_eq(EconomieDemo.PRIX_OBJETS[o], int(r["objets"][o]["prix"]), o)
	assert_eq(EconomieDemo.PRIX_OBJETS.size(), a_l_etal, "tous les objets de la Station sont à l’étal")
	assert_eq(EconomieDemo.PRIX_GRAINE, int(r["objets"]["graine"]["prix"]), "graine")
	var at: Dictionary = r["attractions"]
	assert_eq([EconomieDemo.TOURNESOL_PRIX, EconomieDemo.LUNETTE_PRIX, EconomieDemo.DUEL_MISE],
		[int(at["tournesol"]["prix"]), int(at["lunette"]["prix"]), int(at["duel"]["mise"])], "prix du Tournesol, de la Lunette, mise du duel")
	assert_eq([EconomieDemo.CITERNE_DEPART, EconomieDemo.CITERNE_RESTE, EconomieDemo.CITERNE_MAX],
		[int(at["citerne"]["depart"]), int(at["citerne"]["reste"]), int(at["citerne"]["max"])], "Citerne")
	assert_eq([EconomieDemo.PEAGE, EconomieDemo.POUSSES_PAR_JOUEUR, EconomieDemo.POUSSES_PAR_JOUEUR_DES_5],
		[int(at["pousses"]["peage"]), int(at["pousses"]["par_joueur"]), int(at["pousses"]["par_joueur_des_5"])], "Pousses")
	assert_eq(EconomieDemo.PEAGE_STADES as Array, (at["pousses"]["stades"] as Array).map(func(x: Variant) -> int: return int(x)), "péage de chaque stade")
	assert_eq([EconomieDemo.PIE_VOL, EconomieDemo.PIE_SUPPLEMENT_BLINK], [int(at["pie"]["vol"]), int(at["pie"]["supplement_blink"])], "Pie")
	assert_eq([EconomieDemo.CUEILLETTE_POMMES, EconomieDemo.CUEILLETTE_PAR_POMME], [int(at["cueillette"]["pommes"]), int(at["cueillette"]["par_pomme"])], "Cueillette")
	assert_eq(EconomieDemo.CREPUSCULE_FACTEUR, int(at["crepuscule"]["facteur"]), "Crépuscule")
	for c: Dictionary in r["chaos"]:
		for cle: String in (EconomieDemo.CHAOS.get(c["id"], {}) as Dictionary).keys():
			assert_eq(float(EconomieDemo.CHAOS[c["id"]][cle]), float(c[cle]), "chaos.%s.%s" % [c["id"], cle])
	for n: String in (r["gains_mini_jeu_par_rang"] as Dictionary).keys():
		var attendus: Array = (r["gains_mini_jeu_par_rang"][n] as Array).map(func(x: Variant) -> int: return int(x))
		assert_eq(EconomieDemo.GAINS_MINI_JEU[int(n)], attendus, "gains à %s joueurs" % n)


## Mêmes titres et mêmes phrases que l’annonce du serveur.
func test_memes_annonces_que_le_serveur() -> void:
	var source: String = FileAccess.get_file_as_string(ProjectSettings.globalize_path("res://").path_join("../server/src/moteur/evolution-moteur.ts"))
	assert_ne(source, "", "evolution-moteur.ts introuvable")
	assert_eq(DemoEvolution.TEXTES.keys(), Array(Evolution.NOUVEAUTES), "une annonce pour chaque nouveauté")
	for id: String in DemoEvolution.TEXTES:
		assert_true(source.contains(DemoEvolution.TEXTES[id][0]), "titre de « %s »" % id)
		assert_true(source.contains(DemoEvolution.TEXTES[id][1]), "phrase de « %s »" % id)
	var repliques: Dictionary = JSON.parse_string(FileAccess.get_file_as_string(ProjectSettings.globalize_path("res://").path_join("../../outils/voix/repliques.json")))
	assert_eq(DemoEvolution.SERRE, str(repliques["notion.pousse"]), "la Serre du premier tour")


## À la Serre, le prix de la Pousse suit le plateau : il monte sur les petits, il est fixe sur l’ancien.
func test_la_serre_dit_le_prix_de_la_pousse() -> void:
	for cas: Array in [["potager", "3 pièces, puis 5, puis 8"], ["potager-saturne", "5 pièces"]]:
		var demo: DemoPartie = DemoPartie.new()
		autofree(demo)
		demo.preparer(DonneesPlateau.charger("res://donnees/%s.json" % cas[0]), 4)
		var o: Dictionary = DemoAttractions.options(demo, demo.joueurs[0], "serre")[0]
		assert_eq(str(o["detail"]), "Qui passe sur ta Pousse te paie %s" % cas[1], cas[0])


## Un événement du jardin ne se joue pas sur un quai (`Plateau.evenements`).
func test_les_evenements_vont_au_plateau() -> void:
	var port: DonneesPlateau = DonneesPlateau.charger("res://donnees/port-brume.json")
	var potager: DonneesPlateau = DonneesPlateau.charger("res://donnees/potager.json")
	for id: String in ["floraison", "grand_arrosage", "citrouille_geante"]:
		assert_true(potager.a_evenement(id) and not port.a_evenement(id), id)
	assert_true(port.a_evenement("grand_depart") and not potager.a_evenement("grand_depart"))
	assert_true(DonneesPlateau.charger("res://donnees/potager-saturne.json").a_evenement("grand_depart"), "l’ancien plateau garde tout")


## Une partie qui évolue : au premier tour, rien d’autre que des gains ; à la fin, tout est ouvert.
func test_une_partie_qui_evolue() -> void:
	var demo: DemoPartie = _demo(6, 4)
	demo.evolue = true
	assert_eq(demo.etat_public()["plateau"]["nouveautes"], [])
	assert_eq((demo._offre_station()["offres"] as Array).size(), 0)
	demo.avance_rapide(1)
	for j: Dictionary in demo.joueurs:
		assert_gt(int(j["pieces"]), 0, "le premier tour ne prend rien à personne")
	demo.avance_rapide(demo.tours_total)
	assert_eq((demo.etat_public()["plateau"]["nouveautes"] as Array).size(), demo.d.ouverture.size())


## La table attend quelqu’un : l’état le dit, et aucun compte à rebours ne part.
func test_une_question_n_a_pas_de_fin() -> void:
	var demo: DemoPartie = _demo(4, 2)
	demo.muet = true
	demo.attendus = ["j1"]
	var e: Dictionary = demo.etat_public()
	assert_eq(e["attente"]["joueurs"], ["j1"])
	assert_null(demo._offre_station()["fenetreFinA"])


## Sans option, `Plateau` lance cette partie entière : si elle manque, la télé de secours reste vide.
func test_la_boucle_autonome_existe() -> void:
	assert_true(_demo(4, 1).has_method("boucle"))


## Arrêté pile devant la boutique sans pouvoir rien y prendre : un message, pas de halte. Fermée, elle n’est qu’une petite case.
func test_rien_a_portee() -> void:
	var demo: DemoPartie = _demo(4, 2)
	var j: Dictionary = demo.joueurs[0]
	var boutique: String = ""
	for cid: String in demo.d.ordre_ids:
		if demo.d.type_case(cid) == "boutique":
			boutique = cid
	j["pieces"] = 0
	assert_true(demo._rien_a_portee(j, boutique, [], false))
	assert_false(demo._rien_a_portee(j, boutique, [], true), "déjà vue pendant ce tour")
	j["pieces"] = 100
	j["nbObjets"] = 0
	assert_false(demo._rien_a_portee(j, boutique, [], false))
	demo.evolue = true
	j["pieces"] = 0
	assert_false(demo._rien_a_portee(j, boutique, [], false), "encore fermée")
