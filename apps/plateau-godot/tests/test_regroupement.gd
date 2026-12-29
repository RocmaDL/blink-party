extends GutTest
## La cause avant l’effet, une action par groupe, aucun événement perdu.


func _e(id: String, type: String, extra: Dictionary = {}) -> Dictionary:
	var e: Dictionary = {"id": id, "type": type}
	e.merge(extra)
	return e


func _ids(groupes: Array) -> Array:
	return groupes.map(func(g: Array) -> String: return "+".join(PackedStringArray(g.map(func(e: Dictionary) -> String: return str(e["id"])))))


func test_chaos_avant_ses_pieces() -> void:
	var lot: Array = [_e("p1", "pieces", {"joueurId": "a", "delta": -4, "raison": "taxe du premier"}), _e("p2", "pieces", {"joueurId": "b", "delta": 4, "raison": "taxe du premier"}), _e("c", "chaos")]
	assert_eq(_ids(Regroupement.regrouper(lot)), ["c", "p1+p2"])


## Le serveur envoie maintenant le Chaos d’abord (il porte `bon`) : l’ordre reçu est gardé, et l’échange suit le verdict.
func test_chaos_nouveau_garde_l_ordre() -> void:
	var c: Dictionary = _e("c", "chaos", {"bon": false})
	var p1: Dictionary = _e("p1", "pieces", {"joueurId": "a", "delta": -4, "raison": "troc total"})
	var p2: Dictionary = _e("p2", "pieces", {"joueurId": "b", "delta": 4, "raison": "troc total"})
	assert_eq(_ids(Regroupement.regrouper([c, p1, p2])), ["c", "p1+p2"])
	assert_eq(_ids(Regroupement.regrouper([c, _e("s", "scene", {"nom": "echange_pieces"}), p1, p2])), ["c+s", "p1+p2"], "le verdict a déjà dit l’échange")
	# des pièces d’avant n’ont rien à voir avec lui
	assert_eq(_ids(Regroupement.regrouper([_e("b", "pieces", {"joueurId": "a", "delta": 4, "raison": "case bleue"}), c])), ["b", "c"])


## La nuit et la dernière nouveauté tombent le même tour : un seul moment, dans les deux ordres.
func test_la_nuit_ne_s_annonce_qu_une_fois() -> void:
	var n: Dictionary = _e("n", "nouveaute", {"nouveaute": "final"})
	var c: Dictionary = _e("c", "crepuscule")
	for lot: Array in [[n, c], [c, n]]:
		assert_eq(Regroupement.regrouper(lot).size(), 1)
	assert_eq(Regroupement.regrouper([_e("m", "nouveaute", {"nouveaute": "chaos"}), _e("k", "nouveaute", {"nouveaute": "rouges"})]).size(), 2, "une nouveauté à la fois")


func test_notion_du_chaos_puis_chaos_puis_deplacement() -> void:
	var lot: Array = [_e("n", "notion", {"notion": "chaos"}), _e("c", "chaos"), _e("d1", "deplacement", {"joueurId": "a"}), _e("d2", "deplacement", {"joueurId": "b"})]
	assert_eq(_ids(Regroupement.regrouper(lot)), ["n", "c", "d1+d2"])


## Serveur plus ancien : l’échange de pièces rejoint le Chaos qui l’a causé.
func test_l_echange_suit_le_chaos_d_un_ancien_serveur() -> void:
	var lot: Array = [_e("s", "scene", {"nom": "echange_pieces"}), _e("p", "pieces", {"joueurId": "a", "delta": 4, "raison": "échange de pièces"}), _e("c", "chaos")]
	assert_eq(_ids(Regroupement.regrouper(lot)), ["c+s", "p"])


func test_objet_avant_ses_effets() -> void:
	var lot: Array = [_e("p1", "pieces", {"joueurId": "a", "delta": -6, "raison": "main baladeuse"}), _e("p2", "pieces", {"joueurId": "b", "delta": 6, "raison": "main baladeuse"}), _e("o", "objet_utilise"), _e("de", "de")]
	assert_eq(_ids(Regroupement.regrouper(lot)), ["o", "p1+p2", "de"])


func test_achat_vol_station() -> void:
	assert_eq(_ids(Regroupement.regrouper([_e("b", "blink_achete"), _e("p", "pieces", {"raison": "Blink"}), _e("d", "blink_deplace")])), ["b+p", "d"])
	assert_eq(_ids(Regroupement.regrouper([_e("v", "blink_vole"), _e("s", "scene", {"nom": "vol_blink"})])), ["v+s"])
	assert_eq(_ids(Regroupement.regrouper([_e("p", "pieces", {"joueurId": "a", "raison": "Station"}), _e("o", "objet_gagne", {"source": "station"})])), ["p+o"])


func test_rien_n_est_perdu() -> void:
	var types: Array = ["message", "pieces", "chaos", "scene", "deplacement", "objet_utilise", "notion", "pas", "blink_achete", "rattrapage", "type_inconnu",
		"tournesol", "citerne", "citerne_videe", "attraction", "cueillette", "pie", "pousse", "peage", "duel", "duel_resultat", "crepuscule", "nouveaute", "pari_avance"]
	var rng: RandomNumberGenerator = RandomNumberGenerator.new()
	rng.seed = 7
	for essai: int in range(200):
		var lot: Array = []
		for i: int in range(rng.randi_range(1, 14)):
			lot.append(_e("e%d" % i, types[rng.randi_range(0, types.size() - 1)], {"joueurId": "a", "raison": ["pot commun", "Pousse", "Duel", "Pie"][i % 4], "nom": "echange_pieces", "texte": "Léa glisse sur une peau de banane."}))
		var vus: Array = []
		for g: Array in Regroupement.regrouper(lot):
			for e: Dictionary in g:
				vus.append(e["id"])
		var attendus: Array = lot.map(func(e: Dictionary) -> String: return str(e["id"]))
		vus.sort()
		attendus.sort()
		assert_eq(vus, attendus)


## Une pièce par événement : `qui`, ce qu’il gagne ou perd, et pourquoi.
func _p(id: String, qui: String, delta: int, raison: String) -> Dictionary:
	return _e(id, "pieces", {"joueurId": qui, "delta": delta, "raison": raison})


func test_le_tournesol_du_tour_dans_l_annonce() -> void:
	var tour: Dictionary = _e("m", "message", {"texte": "Tour 3 sur 8 : la navette 1 est ouverte."})
	var fleur: Dictionary = _e("t", "tournesol", {"vers": "est", "joueurId": null})
	assert_eq(_ids(Regroupement.regrouper([tour, fleur])), ["m+t"])
	assert_eq(_ids(Regroupement.regrouper([fleur, tour])), ["m+t"], "le numéro du tour d’abord")
	assert_eq(_ids(Regroupement.regrouper([tour, _e("n", "notion"), fleur])), ["m", "n", "t"])


func test_tournesol_paye_avec_ses_pieces() -> void:
	var lot: Array = [_p("p", "a", -5, "Grand Tournesol"), _e("c", "citerne", {"delta": 5}), _e("t", "tournesol", {"joueurId": "a"}), _e("pas", "pas", {"joueurId": "a"})]
	assert_eq(_ids(Regroupement.regrouper(lot)), ["t+p+c", "pas"])


func test_les_pertes_coulent_dans_la_citerne() -> void:
	assert_eq(_ids(Regroupement.regrouper([_p("p", "a", -2, "case rouge"), _e("c", "citerne", {"delta": 2})])), ["p+c"])
	var arrosage: Array = [_p("p1", "a", -5, "grand arrosage"), _e("c1", "citerne"), _p("p2", "b", -5, "grand arrosage"), _e("c2", "citerne")]
	assert_eq(_ids(Regroupement.regrouper(arrosage)), ["p1+c1+p2+c2"])
	assert_eq(_ids(Regroupement.regrouper([_p("p", "a", -5, "facture surprise"), _e("c", "citerne"), _e("x", "chaos")])), ["x", "p+c"])


func test_attractions() -> void:
	assert_eq(_ids(Regroupement.regrouper([_p("p", "a", 28, "Citerne"), _e("v", "citerne_videe", {"joueurId": "a"})])), ["v+p"])
	assert_eq(_ids(Regroupement.regrouper([_p("p", "a", -5, "Serre"), _e("c", "citerne"), _e("o", "objet_gagne", {"joueurId": "a", "source": "serre"})])), ["p+c+o"])
	assert_eq(_ids(Regroupement.regrouper([_p("p", "a", -10, "Lunette"), _e("c", "citerne"), _e("b", "blink_deplace")])), ["p+c+b"])
	assert_eq(_ids(Regroupement.regrouper([_e("pie", "pie"), _p("p1", "b", -5, "Pie"), _p("p2", "a", 5, "Pie")])), ["pie+p1+p2"])
	assert_eq(_ids(Regroupement.regrouper([_p("p", "a", -40, "Pie"), _e("v", "blink_vole"), _e("s", "scene", {"nom": "vol_blink"})])), ["p+v+s"], "le prix, puis le vol")


## La pomme véreuse a deux temps : on croque, puis le panier se vide.
func test_cueillette() -> void:
	var lot: Array = [_e("k", "cueillette", {"temps": "pomme", "bonne": true}), _e("f", "cueillette", {"temps": "fin"}), _p("p", "a", 15, "Cueillette")]
	assert_eq(_ids(Regroupement.regrouper(lot)), ["k", "f+p"])


func test_pousses_et_peage() -> void:
	var plantee: Array = [_e("f", "pousse", {"joueurId": "a", "temps": "fanee"}), _e("p", "pousse", {"joueurId": "a", "temps": "plantee"}), _e("o", "objet_utilise", {"joueurId": "a", "objet": "graine"}), _e("de", "de")]
	assert_eq(_ids(Regroupement.regrouper(plantee)), ["p+f+o", "de"])
	var pas: Dictionary = {"joueurId": "a"}
	var course: Array = [_e("1", "pas", pas), _e("2", "pas", pas), _e("peage", "peage"), _p("p1", "a", -3, "Pousse"), _p("p2", "b", 3, "Pousse"), _e("3", "pas", pas)]
	assert_eq(_ids(Regroupement.regrouper(course)), ["1+2", "peage+p1+p2", "3"])
	var deux: Array = [_e("x", "peage"), _p("p1", "a", -3, "Pousse"), _e("y", "peage"), _p("p2", "a", -3, "Pousse")]
	assert_eq(_ids(Regroupement.regrouper(deux)), ["x+p1", "y+p2"])


func test_duel_et_crepuscule() -> void:
	assert_eq(_ids(Regroupement.regrouper([_e("r", "duel_resultat"), _p("p1", "a", -5, "Duel"), _p("p2", "b", 5, "Duel")])), ["r+p1+p2"])
	assert_eq(_ids(Regroupement.regrouper([_e("n", "notion", {"notion": "crepuscule"}), _e("c", "crepuscule")])), ["c+n"])
