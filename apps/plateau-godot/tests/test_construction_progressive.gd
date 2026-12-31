extends GutTest
## Le plateau se construit en tâche de fond derrière le quai ; un lancement anticipé le termine
## avant que le moindre événement de partie ne soit joué.

const DELAI_MAX_S: float = 120.0


func _nouveau_plateau() -> Plateau:
	var plateau: Plateau = Plateau.new()
	plateau.id_plateau = "potager-saturne"
	plateau.progressif = true
	add_child_autofree(plateau)
	return plateau


func test_le_plateau_finit_par_etre_complet() -> void:
	var plateau: Plateau = _nouveau_plateau()
	assert_false(plateau.complet, "le quai est prêt avant le plateau")
	assert_true(plateau.quai.visible)
	assert_false(plateau._racine_decor.visible)
	await wait_for_signal(plateau.construit, DELAI_MAX_S)
	assert_true(plateau.complet)
	assert_eq(plateau.cases.size(), plateau.donnees.ordre_ids.size())
	assert_eq(plateau.quartiers.size(), 5)
	assert_false(plateau._racine_decor.visible, "le plateau reste invisible pendant le lobby")


## Le dé d’ordre s’annonce avant que l’état du premier tour ne soit appliqué : les cases doivent déjà être fermées.
func test_au_lobby_les_cases_sont_deja_fermees() -> void:
	var plateau: Plateau = _nouveau_plateau()
	await wait_frames(1)
	plateau.partie.recevoir_etat({"phase": "lobby", "joueurs": [], "plateau": {"nouveautes": []}})
	await wait_for_signal(plateau.construit, DELAI_MAX_S)
	assert_eq(plateau.donnees.nouveautes, [])
	var types: Dictionary = {}
	for cid: String in plateau.cases:
		types[(plateau.cases[cid] as CasePlateau).type_case] = true
	for ferme: String in ["rouge", "chaos", "boutique"]:
		assert_false(types.has(ferme), "case « %s » visible avant le premier tour" % ferme)


func test_lancement_anticipe_termine_avant_de_jouer() -> void:
	var plateau: Plateau = _nouveau_plateau()
	await wait_frames(1)
	assert_false(plateau.complet)
	var partie: Partie = plateau.partie
	partie.recevoir_evenements([{"id": "e1", "type": "inconnu"}])
	assert_eq(partie.lecteur.nb_lots_joues, 0, "rien n’est joué avant la fin du plateau")
	assert_eq(partie.lecteur.lots_en_attente(), 0)
	partie.recevoir_etat({"phase": "ordre_passage", "joueurs": []})
	await wait_for_signal(plateau.construit, DELAI_MAX_S)
	await wait_frames(5)
	assert_true(plateau.complet)
	assert_eq(partie.lecteur.nb_lots_joues, 1, "le lot retenu est joué une fois le plateau prêt")
	assert_false(plateau.quai.visible)
	assert_true(plateau._racine_decor.visible)
