extends GutTest
## Phrases du récit : complètes, accordées, avec le nom et la cause.

const NOMS: Dictionary = {"a": "Léa", "b": "Inès", "c": "Tom"}


func _p(id: String, delta: int, raison: String) -> Dictionary:
	return {"id": "e", "type": "pieces", "joueurId": id, "delta": delta, "raison": raison}


func _dit(groupe: Array, attendu: String) -> void:
	assert_eq(Recit.pieces(groupe, NOMS).replace(Recit.NBSP, " "), attendu)


func test_gains_et_pertes() -> void:
	_dit([_p("a", 4, "case bleue")], "Case bleue : Léa gagne 4 pièces.")
	_dit([_p("a", -1, "case rouge")], "Case rouge : Léa perd 1 pièce.")
	_dit([_p("a", -5, "peau de banane")], "Léa glisse sur une peau de banane et perd 5 pièces.")
	_dit([_p("a", 3, "lot de consolation")], "Aucun Blink à chiper : Léa gagne 3 pièces.")
	_dit([_p("a", 3, "cadeau (inventaire plein)")], "Sac plein : Léa reçoit 3 pièces à la place.")


func test_transferts() -> void:
	_dit([_p("a", -4, "taxe du premier"), _p("b", 4, "taxe du premier")], "Taxe du premier : Léa donne 4 pièces à Inès.")
	_dit([_p("a", -6, "main baladeuse"), _p("b", 6, "main baladeuse")], "Main baladeuse : Inès chipe 6 pièces à Léa.")
	_dit([_p("b", -1, "pot commun"), _p("a", 1, "pot commun"), _p("c", -1, "pot commun"), _p("a", 1, "pot commun")], "Pot commun : Léa reçoit 2 pièces des autres joueurs.")
	_dit([_p("a", -1, "tournée générale"), _p("b", 1, "tournée générale"), _p("a", -1, "tournée générale"), _p("c", 1, "tournée générale")], "Tournée générale : Léa offre 1 pièce à 2 joueurs.")


func test_mini_jeu_et_primes() -> void:
	_dit([_p("a", 15, "mini-jeu, rang 1"), _p("b", 9, "mini-jeu, rang 2")], "Mini-jeu : chacun gagne des pièces, Léa en tête avec 15.")
	_dit([_p("a", 2, "prime de rattrapage")], "Rattrapage : Léa gagne 2 pièces de plus.")
	_dit([_p("a", 2, "prime de rattrapage"), _p("b", 2, "prime de rattrapage")], "Rattrapage : Léa et Inès gagnent 2 pièces de plus.")


func test_elision_et_accords() -> void:
	assert_eq(Recit.de("Inès"), "d’Inès")
	assert_eq(Recit.de("Léa"), "de Léa")
	assert_eq(Recit.n_cases(1), "1 case")
	assert_eq(Recit.resultat_de("Léa", [5], 5).replace(Recit.NBSP, " "), "Léa avance de 5 cases.")
	assert_eq(Recit.resultat_de("Léa", [1], 1, true).replace(Recit.NBSP, " "), "Léa recule de 1 case.", "Demi-tour")
	assert_eq(Recit.resultat_de("Léa", [5, 2], 7).replace(Recit.NBSP, " "), "Léa fait 5 et 2 : 7 cases à parcourir.")


func test_jamais_de_vide_pour_une_raison_inconnue() -> void:
	_dit([_p("a", 2, "raison nouvelle")], "Raison nouvelle : Léa gagne 2 pièces.")
	assert_eq(Recit.pieces([], NOMS), "")


func test_les_phrases_du_serveur_prennent_l_elision() -> void:
	assert_eq(Recit.typo("Léa fouille les poches de Inès."), "Léa fouille les poches d’Inès.")
	assert_eq(Recit.typo("Le bouclier de Élodie annule Main baladeuse."), "Le bouclier d’Élodie annule Main baladeuse.")
	assert_eq(Recit.typo("La bombe de Tom explose."), "La bombe de Tom explose.")


func test_sujet_de_la_phrase() -> void:
	assert_eq(Recit.sujet(Recit.typo("Case bleue : Léa gagne 4 pièces."), NOMS), "a")
	assert_eq(Recit.sujet("Inès lance le dé.", NOMS), "b")
	assert_eq(Recit.sujet(Recit.typo("Taxe du premier : Léa donne 4 pièces à Inès."), NOMS), "a", "celui qui agit, pas celui qui reçoit")
	assert_eq(Recit.sujet("Léa et Tom changent de place.", NOMS), "")
	assert_eq(Recit.sujet("Un nouveau Blink apparaît au Port.", NOMS), "")


func test_blink_hors_de_prix() -> void:
	assert_eq(Recit.blink_trop_cher("Léa", 60, 12).replace(Recit.NBSP, " "), "Blink à 60 pièces : Léa n’en a que 48.")
	assert_eq(Recit.blink_trop_cher("Léa", 30, 30).replace(Recit.NBSP, " "), "Blink à 30 pièces : Léa n’a aucune pièce.")


func test_trajet_en_navette() -> void:
	var d: DonneesPlateau = DonneesPlateau.charger("res://donnees/potager-saturne.json")
	assert_eq(Recit.repart("Léa", d, "P03", "P24"), "Léa prend la navette vers le Port.")
	assert_eq(Recit.repart("Léa", d, "P23", "P04"), "Léa prend la navette vers le Potager.")


func _nu(t: String) -> String:
	return t.replace(Recit.NBSP, " ")


func test_routes_de_la_clairiere() -> void:
	var d: DonneesPlateau = DonneesPlateau.charger("res://donnees/potager-saturne.json")
	assert_eq(Recit.route(d, "C0", d.route_du_tournesol("est")[1]), "vers l’Observatoire")
	assert_eq(Recit.route(d, "C0", d.route_du_tournesol("ouest")[1]), "vers le Verger")
	assert_eq(_nu(Recit.repart("Léa", d, "C0", d.route_du_tournesol("ouest")[1])), "Léa part vers le Verger.")
	assert_true(Recit.au_bout(d, "vers le Verger", "P36"))
	assert_false(Recit.au_bout(d, "vers le Verger", "CO2"))
	assert_true(Recit.au_bout(d, "vers la Pie", "B3c"))
	assert_false(Recit.au_bout(d, "route principale", "P05"), "la route principale n’a pas de bout")
	assert_eq(Recit.tournesol("ouest"), "Le Tournesol ouvre la route du Verger.")
	assert_eq(Recit.tournesol_paye("Léa", "est").replace("\u00a0", " "), "Tournesol : Léa ouvre la route de l’Observatoire.")
	# chaque fourche du plateau a un nom différent par route : deux flèches ne disent jamais la même chose
	for cid: String in d.ordre_ids:
		var noms: Array = []
		for s: String in d.suivants(cid):
			var n: String = Recit.route(d, cid, s)
			assert_false(noms.has(n), "%s : deux routes « %s »" % [cid, n])
			assert_true(n != "", cid)
			noms.append(n)


## Les deux petits plateaux : chaque route porte le nom de ses données, rien n’y parle d’un lieu qu’ils n’ont pas.
func test_routes_des_petits_plateaux() -> void:
	var potager: DonneesPlateau = DonneesPlateau.charger("res://donnees/potager.json")
	assert_eq(Recit.tournesol("est", potager), "Le Tournesol ouvre la route de la Serre.")
	assert_eq(_nu(Recit.tournesol_paye("Léa", "ouest", potager)), "Tournesol : Léa ouvre la route de la Cueillette.")
	assert_eq(_nu(Recit.tournesol_suivi("Léa", "ouest", potager)), "Tournesol : Léa suit la route de la Cueillette.")
	assert_eq(Recit.tournesol("", potager), "Le Tournesol ouvre une route.")
	potager.nouveautes = []
	assert_eq(Recit.tournesol("ouest", potager), "Le Tournesol ouvre une route.", "la Cueillette n’est pas encore ouverte")
	var port: DonneesPlateau = DonneesPlateau.charger("res://donnees/port-brume.json")
	assert_eq(Recit.route(port, "P12", "J1"), "vers la jetée de la Pie")
	assert_eq(Recit.repart("Léa", port, "P03", "P10"), "Léa prend la navette vers le quai des Lanternes.")
	assert_eq(_nu(Recit.choix_route("Léa", port, "P03", port.suivants("P03"))), "Léa suit la route principale, ou prend la navette vers les Lanternes ?")
	var pie: String = port.case_de_type("vol_blink")
	assert_true(Recit.au_bout(port, "vers la jetée de la Pie", pie))
	assert_false(Recit.au_bout(port, "vers la jetée de la Pie", "J1"))
	assert_true(Recit.au_bout(port, "navette vers les Lanternes", "P10"))
	assert_false(Recit.au_bout(port, "navette vers les Lanternes", "P03"))
	var saturne: DonneesPlateau = DonneesPlateau.charger("res://donnees/potager-saturne.json")
	for cote: String in ["est", "ouest"]:
		assert_eq(Recit.tournesol(cote, saturne), Recit.tournesol(cote), "Grand Saturne dit la même chose qu’avant")
	for d: DonneesPlateau in [potager, port]:
		for q: String in d.noms_quartiers():
			assert_true(Recit.LIEUX.has(q), "%s : %s" % [d.id, q])
			assert_true(MarquesEvenement.NOMS_QUARTIERS.has(q), "%s : %s" % [d.id, q])
			assert_true(DemoAttractions.QUARTIERS.has(q), "%s : %s" % [d.id, q])
		for cid: String in d.ordre_ids:
			var noms: Array = []
			for s: String in d.suivants(cid):
				var n: String = Recit.route(d, cid, s)
				assert_false(noms.has(n), "%s, %s : deux routes « %s »" % [d.id, cid, n])
				noms.append(n)


func test_attractions_et_pousses() -> void:
	assert_eq(Recit.attraction("Léa", "pie"), "Léa arrive chez la Pie.")
	assert_eq(_nu(Recit.pomme("Léa", true, 9)), "Cueillette : Léa cueille une bonne pomme, panier à 9 pièces.")
	assert_eq(_nu(Recit.pomme("Léa", false, 0)), "Cueillette : Léa tombe sur la pomme véreuse !")
	assert_eq(_nu(Recit.fin_cueillette("Léa", 9, true)), "Cueillette : Léa garde son panier et gagne 9 pièces.")
	assert_eq(_nu(Recit.fin_cueillette("Léa", 0, false)), "Cueillette : Léa perd tout son panier.")
	assert_eq(_nu(Recit.pie("Léa", "Samir", 5)), "Pie : Léa fait chiper 5 pièces à Samir.")
	assert_eq(_nu(Recit.pie("Léa", "Samir", 0)), "Pie : Samir n’a aucune pièce à chiper, Léa repart sans rien.")
	assert_eq(_nu(Recit.lunette("Léa", 10, "port")), "Lunette : Léa paie 10 pièces et envoie le Blink au Port.")
	assert_eq(_nu(Recit.peage("Léa", "Inès", 3)), "Pousse d’Inès : Léa donne 3 pièces.")
	assert_eq(_nu(Recit.pousse_plantee("Léa", 3)), "Léa plante une Pousse : passer dessus coûtera 3 pièces aux autres.")
	assert_eq(_nu(Recit.pousse_plantee("Léa", 3, true)), "Léa plante une Pousse : 3 pièces pour passer dessus, et elle va grandir.")


func test_duel() -> void:
	assert_eq(_nu(Recit.duel("Léa", "Samir", 5)), "Duel : Léa défie Samir, le plus grand dé gagne 5 pièces.")
	assert_eq(_nu(Recit.duel_attente("Léa", "Samir", ["Léa"])), "Duel : on attend le dé de Samir.")
	assert_eq(_nu(Recit.duel_resultat("Samir", "Léa", 6, 2, 5)), "Duel : Samir gagne 6 à 2 et prend 5 pièces à Léa.")
	assert_eq(_nu(Recit.duel_resultat("", "", 4, 4, 0)), "Duel : égalité à 4, personne ne paie.")
	assert_eq(_nu(Recit.duel_resultat("Samir", "Léa", 6, 2, 0)), "Duel : Samir gagne 6 à 2, Léa n’a aucune pièce à donner.")


func test_prix_paye_et_crepuscule() -> void:
	_dit([_p("a", -5, "Grand Tournesol")], "Grand Tournesol : Léa paie 5 pièces.")
	_dit([_p("a", -5, "Duel"), _p("b", 5, "Duel")], "Duel : Léa donne 5 pièces à Inès.")
	assert_eq(_nu(Recit.pieces([_p("a", 8, "case bleue")], NOMS, true)), "Case bleue ×2 : Léa gagne 8 pièces.")
	assert_eq(_nu(Recit.crepuscule(2)), "Crépuscule : tout compte double pendant les 2 derniers tours.")
	assert_eq(_nu(Recit.crepuscule(1)), "Crépuscule : tout compte double pendant le dernier tour.")


## Le sort « Troc total » n’a plus de plafond : le texte n’en invente pas ; un serveur plus ancien qui en donne un le voit dit.
func test_l_echange_dit_ce_qui_change_de_main() -> void:
	assert_eq(_nu(Recit.echange("Léa", "Samir")), "Léa et Samir échangent toutes leurs pièces.")
	assert_eq(_nu(Recit.echange("Léa", "Samir", 8)), "Léa et Samir échangent leurs pièces, 8 au plus.")


## L’impôt et la bombe ne prennent pas la même somme à chacun : une part par montant, jamais « tous perdent 9 pièces ».
func test_des_pertes_inegales_se_disent_une_par_une() -> void:
	_dit([_p("a", -9, "impôt surprise"), _p("b", -4, "impôt surprise")], "Impôt surprise : Léa perd 9 pièces ; Inès perd 4 pièces.")
	_dit([_p("a", -10, "bombe"), _p("b", -10, "bombe")], "Bombe : Léa et Inès perdent 10 pièces.")


## La table attend quelqu’un : une ligne calme, sans compte à rebours.
func test_lignes_d_attente() -> void:
	assert_eq(_nu(Recit.choisit("Léa")), "Léa choisit…")
	assert_eq(_nu(Recit.halte("Léa", {"lieu": "boutique"})), "Léa peut entrer à la boutique.")
	for lieu: String in Recit.ATTRACTIONS:
		assert_true(_nu(Recit.halte("Léa", {"lieu": lieu})).begins_with("Léa peut entrer "), lieu)
	assert_eq(_nu(Recit.halte("Léa", {"lieu": "manège"})), "Léa choisit…", "un lieu inconnu ne casse pas la phrase")
	assert_eq(_nu(Recit.blink_propose("Léa", 30)), "Blink à 30 pièces : Léa achète ?")


## Un seul nom pour ce lieu, le même qu’au téléphone : « la boutique ».
func test_la_boutique_n_a_qu_un_nom() -> void:
	var achat: Array = [_p("a", -12, "Station"), {"id": "o", "type": "objet_gagne", "joueurId": "a", "source": "station"}]
	assert_eq(_nu(Recit.achats(achat, NOMS)), "La boutique : Léa achète un objet pour 12 pièces.")
	assert_eq(_nu(Recit.rien_a_portee("Léa", "boutique")), "La boutique : Léa n’a rien à sa portée.")
	assert_eq(_nu(Recit.objet_gagne("Léa", "station")), "La boutique : Léa reçoit un objet.")
