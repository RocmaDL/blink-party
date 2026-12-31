extends GutTest
## File d’événements : ordre, acquittements, types inconnus, recalage sans animation.

class FauxAnimateur:
	extends RefCounted
	var appels: Array = []          # un élément par appel : liste d’événements reçus
	var duree: float = 0.08
	var arbre: SceneTree
	var nb_interruptions: int = 0

	func interrompre() -> void:
		nb_interruptions += 1

	func jouer(evs: Array) -> void:
		appels.append(evs.duplicate())
		if duree <= 0.0:
			return    # groupe sans animation : fini pendant l’appel, sans aucun await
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


## Le plateau change en pleine file : tout est acquitté tout de suite, sans être montré, et la suite se joue normalement.
func test_abandonner_acquitte_tout() -> void:
	_anim.duree = 5.0
	_lecteur.recevoir_lot([_ev("a1", "message"), _ev("a2", "tour_joueur", {"joueurId": "j1"})])
	_lecteur.recevoir_lot([_ev("b1", "message")])
	await get_tree().process_frame
	_lecteur.abandonner()
	assert_false(_lecteur.occupe())
	assert_eq(_anim.nb_interruptions, 1)
	assert_eq(_anim.appels.size(), 1, "ce qui attendait n’est pas joué")
	assert_eq(get_signal_parameters(_lecteur, "lot_joue", 0), [PackedStringArray(["a1", "a2"])])
	assert_eq(get_signal_parameters(_lecteur, "lot_joue", 1), [PackedStringArray(["b1"])])
	_lecteur.abandonner()
	assert_eq(_anim.nb_interruptions, 1, "rien à abandonner")
	_anim.duree = 0.05
	_lecteur.recevoir_lot([_ev("c1", "message")])
	await wait_for_signal(_lecteur.file_vide, 2.0)
	assert_eq(_anim.appels.size(), 2, "le lot d’après se joue")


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


func test_doublon_acquitte_sans_rejouer() -> void:
	_lecteur.recevoir_lot([_ev("d1", "message", {"texte": "a"})])
	_lecteur.recevoir_lot([_ev("d1", "message", {"texte": "a"}), _ev("d2", "message", {"texte": "b"})])
	await wait_for_signal(_lecteur.file_vide, 3.0)
	assert_eq(_anim.appels.size(), 2, "d1 n’est joué qu’une fois")
	assert_signal_emit_count(_lecteur, "lot_joue", 2)
	assert_eq(get_signal_parameters(_lecteur, "lot_joue", 1), [PackedStringArray(["d1", "d2"])], "le doublon est tout de même acquitté")
	assert_eq(_lecteur.nb_doublons, 1)


func test_ensemble_des_ids_borne() -> void:
	for i: int in range(LecteurEvenements.MAX_IDS_JOUES + 50):
		_lecteur._memoriser_id("x%d" % i)
	assert_eq(_lecteur._ids_joues.size(), LecteurEvenements.MAX_IDS_JOUES)
	assert_false(_lecteur.a_deja_joue("x0"), "les plus anciens sont oubliés")
	assert_true(_lecteur.a_deja_joue("x%d" % (LecteurEvenements.MAX_IDS_JOUES + 49)))


func test_delai_depasse_interrompt_et_passe_au_suivant() -> void:
	_anim.duree = 0.6
	_lecteur.delai_max_s = 0.1
	_lecteur.recevoir_lot([_ev("t1", "message", {"texte": "long"})])
	_lecteur.recevoir_lot([_ev("t2", "message", {"texte": "suivant"})])
	await wait_for_signal(_lecteur.file_vide, 3.0)
	assert_eq(_anim.nb_interruptions, 2, "chaque groupe abandonné est interrompu")
	assert_signal_emit_count(_lecteur, "lot_joue", 2)
	assert_eq(_lecteur.nb_delais_depasses, 2)
	assert_signal_emitted(_lecteur, "anomalie")
	# les anciens groupes, qui finissent après coup, ne concluent pas une seconde fois
	await wait_seconds(0.9)
	assert_signal_emit_count(_lecteur, "lot_joue", 2)


func test_groupe_qui_finit_a_temps_n_est_pas_interrompu() -> void:
	_anim.duree = 0.05
	_lecteur.delai_max_s = 1.0
	_lecteur.recevoir_lot([_ev("o1", "message", {"texte": "ok"})])
	await wait_for_signal(_lecteur.file_vide, 2.0)
	assert_eq(_anim.nb_interruptions, 0)
	assert_eq(_lecteur.nb_delais_depasses, 0)
	assert_eq(_lecteur.get_child_count(), 0, "le minuteur de secours est retiré")


func test_scene_longue_suit_sa_duree_annoncee() -> void:
	# Une scène annonce sa durée (Blinks filants : 15 s) : le plafond fixe ne doit pas l’abandonner avant.
	_anim.duree = 0.3
	_lecteur.delai_max_s = 0.1
	_lecteur.recevoir_lot([_ev("s1", "scene", {"nom": "blink_filant", "dureeMs": 400})])
	await wait_for_signal(_lecteur.file_vide, 3.0)
	assert_eq(_lecteur.nb_delais_depasses, 0, "la durée annoncée prime sur le plafond fixe")
	assert_eq(_anim.nb_interruptions, 0)


func test_groupe_sans_animation_ne_tombe_pas_au_delai() -> void:
	# Les Blinks filants sont des écrans Next : l’animateur ne fait rien et rend la main tout de suite.
	_anim.duree = 0.0
	_lecteur.delai_max_s = 0.5
	_lecteur.recevoir_lot([_ev("n1", "scene", {"nom": "blink_filant", "dureeMs": 100})])
	await wait_for_signal(_lecteur.file_vide, 1.0)
	assert_eq(_lecteur.nb_delais_depasses, 0, "un groupe fini pendant l’appel n’attend pas le délai")
	assert_signal_emit_count(_lecteur, "lot_joue", 1)


func test_anomalies_comptees_sans_spam() -> void:
	var lot: Array = []
	for i: int in range(10):
		lot.append(42)    # pas un objet
	_lecteur.recevoir_lot(lot)
	await wait_for_signal(_lecteur.file_vide, 2.0)
	assert_eq(_lecteur.nb_anomalies, 10)
	assert_signal_emit_count(_lecteur, "anomalie", LecteurEvenements.MAX_ANOMALIES_SIGNALEES)
	assert_signal_emit_count(_lecteur, "lot_joue", 1)


class Emetteur:
	extends RefCounted
	signal jamais


func test_animateur_interrompu_n_est_pas_poursuivi() -> void:
	var a: AnimateurPlateau = AnimateurPlateau.new()
	add_child_autofree(a)
	var etat: Dictionary = {"fini": false}
	var f: Callable = func() -> void:
		await a._attendre(0.05)
		etat["fini"] = true
	f.call()
	a.interrompre()
	await wait_seconds(0.2)
	assert_false(etat["fini"], "la coroutine abandonnée ne reprend pas")


func test_attente_de_signal_plafonnee() -> void:
	var a: AnimateurPlateau = AnimateurPlateau.new()
	add_child_autofree(a)
	var e: Emetteur = Emetteur.new()
	var etat: Dictionary = {"fini": false}
	var f: Callable = func() -> void:
		await a._attendre_signal(e.jamais, 0.05)
		etat["fini"] = true
	f.call()
	await wait_seconds(0.25)
	assert_true(etat["fini"], "un signal qui ne vient jamais ne bloque pas")
	assert_false(e.jamais.has_connections(), "aucune connexion ne reste")


func test_survol_interrompu_emet_survol_fini() -> void:
	var cam: CameraSuivi = CameraSuivi.new()
	add_child_autofree(cam)
	watch_signals(cam)
	var points: Array[Vector3] = [Vector3.ZERO, Vector3(5, 0, 0)]
	cam.survoler(points, 5.0)
	assert_signal_not_emitted(cam, "survol_fini")
	cam.regarder(Vector3.ZERO, 20.0)    # autre commande : le survol est coupé
	assert_signal_emit_count(cam, "survol_fini", 1)
	cam.regler_yaw(10.0)
	assert_signal_emit_count(cam, "survol_fini", 1, "pas d’émission en dehors d’un survol")


## L’ouverture d’un tour ne donne pas le tournis : même angle du début à la fin.
func test_presentation_sans_rotation() -> void:
	var cam: CameraSuivi = CameraSuivi.new()
	add_child_autofree(cam)
	watch_signals(cam)
	var etapes: Array[Dictionary] = [
		{"regard": Vector3(8, 0, 18), "distance": 70.0, "elevation": 58.0, "s": 1.2},
		{"regard": Vector3(26, 0, 4), "distance": 30.0, "elevation": 54.0, "s": 1.2},
	]
	cam.presenter(etapes)
	var debut: int = Time.get_ticks_msec()
	while Time.get_ticks_msec() - debut < 1500:
		await wait_process_frames(1)
		assert_almost_eq(cam._yaw, 0.0, 0.001, "la caméra ne tourne pas")
	assert_signal_not_emitted(cam, "survol_fini", "la seconde étape a son temps")
	await wait_seconds(1.3)
	assert_signal_emit_count(cam, "survol_fini", 1)
	assert_almost_eq(cam._regard.x, 26.0, 2.0, "elle finit sur le second cadrage")


## Partie d’un autre côté du plateau, la présentation commence par une coupe, pas par un demi-tour.
func test_presentation_coupe_au_lieu_de_tourner() -> void:
	var cam: CameraSuivi = CameraSuivi.new()
	add_child_autofree(cam)
	cam.regler_yaw(180.0)
	cam.snap()
	var etapes: Array[Dictionary] = [{"regard": Vector3(8, 0, 18), "distance": 70.0, "elevation": 58.0, "s": 0.5}]
	cam.presenter(etapes)
	assert_almost_eq(cam._yaw, 0.0, 0.001)
	assert_eq(cam._regard, Vector3(8, 0, 18))


func test_second_parcours_emet_parcours_fini() -> void:
	var pion: Pion = Pion.new()
	add_child_autofree(pion)
	watch_signals(pion)
	var cibles: Array[Vector3] = [Vector3(1, 0, 0)]
	pion.parcourir(cibles)
	assert_signal_not_emitted(pion, "parcours_fini")
	pion.parcourir(cibles)
	assert_signal_emit_count(pion, "parcours_fini", 1, "le premier parcours, remplacé, est conclu")


## Les moments de la Clairière et des attractions : acquittés à leur durée, même si l’animation ne rend jamais la main.
func test_un_moment_bloque_est_acquitte_dans_sa_duree() -> void:
	for type: String in LecteurEvenements.DUREES.keys():
		assert_true(LecteurEvenements.TYPES_CONNUS.has(type), type)
		assert_gt(Rythme.duree(LecteurEvenements.DUREES[type]), 0.0, "durée absente du rythme : %s" % type)
	Engine.time_scale = 10.0
	_anim.duree = 60.0
	var debut: int = Time.get_ticks_msec()
	_lecteur.recevoir_lot([_ev("p", "peage")])
	await wait_for_signal(_lecteur.lot_joue, 5.0)
	Engine.time_scale = 1.0
	assert_signal_emitted_with_parameters(_lecteur, "lot_joue", [PackedStringArray(["p"])])
	assert_lt((Time.get_ticks_msec() - debut) / 100.0, Rythme.duree("pousse_peage") + LecteurEvenements.MARGE_MOMENT_S + 1.0)
	assert_eq(_anim.nb_interruptions, 1)
