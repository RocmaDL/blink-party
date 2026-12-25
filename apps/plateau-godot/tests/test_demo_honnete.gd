extends GutTest
## La démonstration suit les règles du vrai jeu : départ à zéro, jamais de négatif, aucun achat sans l’argent, et les
## mêmes valeurs que `apps/server/src/moteur/reglages.json`.


func _demo(nb: int, graine: int) -> DemoPartie:
	var demo: DemoPartie = DemoPartie.new()
	autofree(demo)
	demo._rng.seed = graine
	demo.preparer(DonneesPlateau.charger(Plateau.CHEMIN_PLATEAU), nb)
	return demo


func test_depart_a_zero() -> void:
	for j: Dictionary in _demo(8, 1).etat_public()["joueurs"]:
		assert_eq(int(j["pieces"]), 0)
		assert_eq(int(j["blinks"]), 0)
		assert_eq(int(j["prixBlink"]), EconomieDemo.PRIX_BLINK)


func test_parties_entieres_sans_dette() -> void:
	var achats: int = 0
	for graine: int in range(1, 41):
		var demo: DemoPartie = _demo([4, 6, 8][graine % 3], graine)
		for manche: int in range(8):
			demo.avance_rapide(1)
			var blinks: int = 0
			for j: Dictionary in demo.joueurs:
				blinks += int(j["blinks"])
				if int(j["pieces"]) < 0:
					fail_test("solde négatif : graine %d, manche %d" % [graine, manche + 1])
				if int(j["nbObjets"]) < 0 or int(j["nbObjets"]) > EconomieDemo.INVENTAIRE_MAX:
					fail_test("sac impossible : %d objets" % int(j["nbObjets"]))
			assert_eq(blinks, demo.nb_achats, "chaque Blink en main a été acheté (un vol ne fait que le déplacer)")
			if manche == 0:
				assert_eq(blinks, 0, "aucun Blink possible au tour 1 : personne n’a encore de quoi payer")
		achats += demo.nb_achats
	gut.p("Blinks achetés par partie, moyenne sur 40 : %.1f" % (achats / 40.0))


func test_achat_refuse_sans_argent() -> void:
	var demo: DemoPartie = _demo(4, 3)
	demo.muet = true
	var j: Dictionary = demo.joueurs[0]
	j["pieces"] = EconomieDemo.PRIX_BLINK - 1
	demo._acheter_blink(j)
	assert_eq(int(j["blinks"]), 0)
	assert_eq(int(j["pieces"]), EconomieDemo.PRIX_BLINK - 1)
	j["pieces"] = EconomieDemo.PRIX_BLINK
	demo._acheter_blink(j)
	assert_eq(int(j["blinks"]), 1)
	assert_eq(int(j["pieces"]), 0)
	assert_eq(demo.prix_pour(j), roundi(EconomieDemo.PRIX_BLINK * (1.0 + EconomieDemo.PRIX_BLINK_HAUSSE)), "le suivant coûte plus cher")


func test_le_blink_se_pose_loin_des_joueurs() -> void:
	for n: int in [3, 6, 8]:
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
	var demo: DemoPartie = _demo(6, 1)
	var prix: int = int(r["prix_blink"])
	for l: Dictionary in r["prix_blink_par_tours"]:
		if demo.tours_total <= int(l["tours_max"]):
			prix = int(l["prix"])
			break
	assert_eq(EconomieDemo.PRIX_BLINK, prix, "prix_blink")
	assert_eq(EconomieDemo.PRIX_BLINK_HAUSSE, float(r["prix_blink_hausse"]), "prix_blink_hausse")
	assert_eq(EconomieDemo.PIECES_DEPART, int(r["pieces_depart"]), "pieces_depart")
	assert_eq(EconomieDemo.CASE_BLINK_INITIALE, str(r["blink"]["initial"]), "blink.initial")
	assert_eq(EconomieDemo.DISTANCE_BLINK, int(r["blink"]["distance_min"]), "blink.distance_min")
	assert_eq(EconomieDemo.CASE_BLEUE, int(r["cases"]["bleue"]), "cases.bleue")
	assert_eq(EconomieDemo.CASE_ROUGE, int(r["cases"]["rouge"]), "cases.rouge")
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
	assert_eq([EconomieDemo.PEAGE, EconomieDemo.POUSSES_PAR_JOUEUR], [int(at["pousses"]["peage"]), int(at["pousses"]["par_joueur"])], "Pousses")
	assert_eq([EconomieDemo.PIE_VOL, EconomieDemo.PIE_SUPPLEMENT_BLINK], [int(at["pie"]["vol"]), int(at["pie"]["supplement_blink"])], "Pie")
	assert_eq([EconomieDemo.CUEILLETTE_POMMES, EconomieDemo.CUEILLETTE_PAR_POMME], [int(at["cueillette"]["pommes"]), int(at["cueillette"]["par_pomme"])], "Cueillette")
	assert_eq([EconomieDemo.CREPUSCULE_PART, EconomieDemo.CREPUSCULE_TOURS_MIN, EconomieDemo.CREPUSCULE_FACTEUR], [float(at["crepuscule"]["part"]), int(at["crepuscule"]["tours_min"]), int(at["crepuscule"]["facteur"])], "Crépuscule")
	var chaos: Dictionary = {}
	for c: Dictionary in r["chaos"]:
		chaos[c["id"]] = c
	assert_eq(EconomieDemo.CHAOS_PLUIE, int(chaos["pluie"]["pieces"]))
	assert_eq(EconomieDemo.CHAOS_FACTURE, -int(chaos["facture"]["pieces"]))
	assert_eq(EconomieDemo.CHAOS_POT_COMMUN, int(chaos["pot_commun"]["mise"]))
	assert_eq(EconomieDemo.CHAOS_TAXE, int(chaos["taxe_premier"]["montant"]))
	assert_eq(EconomieDemo.CHAOS_TOURNEE, int(chaos["tournee"]["par_joueur"]))
	assert_eq(EconomieDemo.CHAOS_TOURNEE_MAX, int(chaos["tournee"]["max"]))
	assert_eq(EconomieDemo.CHAOS_RECUL, int(chaos["recul"]["cases"]))
	for n: String in (r["gains_mini_jeu_par_rang"] as Dictionary).keys():
		var attendus: Array = (r["gains_mini_jeu_par_rang"][n] as Array).map(func(x: Variant) -> int: return int(x))
		assert_eq(EconomieDemo.GAINS_MINI_JEU[int(n)], attendus, "gains à %s joueurs" % n)


## Sans option, `Plateau` lance cette partie entière : si elle manque, la télé de secours reste figée sur la visite.
func test_la_boucle_autonome_existe() -> void:
	assert_true(_demo(4, 1).has_method("boucle"))
