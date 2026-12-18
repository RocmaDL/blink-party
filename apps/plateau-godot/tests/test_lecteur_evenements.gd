extends GutTest
## File d’événements : ordre, acquittements, types inconnus, recalage sans animation.

class FauxAnimateur:
	extends RefCounted
	var appels: Array = []          # un élément par appel : liste d’événements reçus
	var duree: float = 0.08
	var arbre: SceneTree

	func jouer(evs: Array) -> void:
		appels.append(evs.duplicate())
		await arbre.create_timer(duree).timeout


var _lecteur: LecteurEvenements
var _anim: FauxAnimateur


func _ev(id: String, type: String, extra: Dictionary = {}) -> Dictionary:
	var d: Dictionary = {"id": id, "tour": 1, "type": type}
	d.merge(extra)
	return d


func before_each() -> void:
	_lecteur = LecteurEvenements.new()
	add_child_autofree(_lecteur)
	_anim = FauxAnimateur.new()
	_anim.arbre = get_tree()
	_lecteur.animateur = _anim
	watch_signals(_lecteur)


func test_lots_dans_l_ordre() -> void:
	# deux lots arrivent pendant que le premier se joue
	_lecteur.recevoir_lot([_ev("a1", "tour_joueur", {"joueurId": "j1"}), _ev("a2", "de", {"joueurId": "j1", "valeurs": [3], "total": 3})])
	await get_tree().process_frame
	assert_true(_lecteur.occupe())
	_lecteur.recevoir_lot([_ev("b1", "message", {"texte": "x"})])
	_lecteur.recevoir_lot([_ev("c1", "pieces", {"joueurId": "j1", "delta": 3, "raison": "bleue"})])
	assert_eq(_lecteur.lots_en_attente(), 2)
	await wait_for_signal(_lecteur.file_vide, 3.0)
	assert_signal_emit_count(_lecteur, "lot_joue", 3)
	assert_eq(get_signal_parameters(_lecteur, "lot_joue", 0), [PackedStringArray(["a1", "a2"])])
	assert_eq(get_signal_parameters(_lecteur, "lot_joue", 1), [PackedStringArray(["b1"])])
	assert_eq(get_signal_parameters(_lecteur, "lot_joue", 2), [PackedStringArray(["c1"])])
	assert_false(_lecteur.occupe())
	# jamais joué deux fois
	assert_eq(_anim.appels.size(), 4)


func test_type_inconnu_acquitte() -> void:
	_lecteur.recevoir_lot([_ev("u1", "hologramme_inconnu"), _ev("u2", "autre_truc")])
	await wait_for_signal(_lecteur.file_vide, 2.0)
	assert_signal_emit_count(_lecteur, "lot_joue", 1)
	assert_eq(get_signal_parameters(_lecteur, "lot_joue", 0), [PackedStringArray(["u1", "u2"])])
	assert_eq(_anim.appels.size(), 0, "aucune animation pour un type inconnu")


func test_pas_successifs() -> void:
	var lot: Array = []
	for i: int in range(5):
		lot.append(_ev("p%d" % i, "pas", {"joueurId": "j1", "de": "P0%d" % i, "vers": "P0%d" % (i + 1), "restants": 4 - i}))
	_lecteur.recevoir_lot(lot)
	await wait_for_signal(_lecteur.file_vide, 3.0)
	assert_signal_emit_count(_lecteur, "lot_joue", 1)
	assert_eq(_anim.appels.size(), 1, "les 5 pas sont remis d’un seul bloc")
	assert_eq((_anim.appels[0] as Array).size(), 5)
	assert_eq((get_signal_parameters(_lecteur, "lot_joue", 0)[0] as PackedStringArray).size(), 5)


func test_lot_vide_acquitte() -> void:
	_lecteur.recevoir_lot([])
	await wait_for_signal(_lecteur.file_vide, 2.0)
	assert_signal_emit_count(_lecteur, "lot_joue", 1)


func test_recalage_sans_rejouer() -> void:
	# un état reçu après rechargement place les pions sans émettre d’animation
	var etat: EtatPlateau = EtatPlateau.new()
	watch_signals(etat)
	etat.appliquer({
		"phase": "tour_joueur", "tour": 3, "reglages": {"toursTotal": 8}, "joueurActifId": "j2", "etape": "choix",
		"pasRestants": null, "ordre": ["j1", "j2"], "plateau": {"navetteOuverte": 3, "caseBlink": "P21"},
		"joueurs": [
			{"id": "j1", "pseudo": "Léa", "astre": "anneau", "couleur": "tomate", "position": "P12", "pieces": 14, "blinks": 1},
			{"id": "j2", "pseudo": "Samir", "astre": "croissant", "couleur": "ciel", "position": "P25", "pieces": 9, "blinks": 0},
		],
	})
	assert_eq(etat.position_de("j1"), "P12")
	assert_eq(etat.position_de("j2"), "P25")
	assert_eq(etat.actif_id, "j2")
	assert_eq(etat.navette_ouverte, 3)
	assert_eq(etat.case_blink, "P21")
	assert_eq(etat.tour, 3)
	assert_signal_emitted(etat, "recale")
	assert_false(_lecteur.occupe(), "aucun lot n’est joué par un recalage")
	assert_signal_not_emitted(_lecteur, "lot_joue")
	assert_eq(_anim.appels.size(), 0)


func test_groupe_trop_long_ne_bloque_pas() -> void:
	_anim.duree = 0.05
	_lecteur.recevoir_lot([_ev("m1", "message", {"texte": "a"})])
	await wait_for_signal(_lecteur.file_vide, 2.0)
	assert_signal_emit_count(_lecteur, "lot_joue", 1)
