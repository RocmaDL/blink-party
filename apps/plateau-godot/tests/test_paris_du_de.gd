extends GutTest
## Le ralenti du dé et les paris des autres joueurs (docs/superpowers/specs/2026-12-23-paris-sur-le-de.md), côté télé : le dé hésite
## sans jamais mentir, la carte dit qui mise tout, la colonne dit qui gagne et qui perd, et rien de tout cela ne retient la file.

const PAS: float = 1.0 / 120.0
const VITESSE: float = 5.0

var _vue: SubViewport = null
var _p: Plateau = null
var _demo: DemoPartie = null


func before_all() -> void:
	_vue = SubViewport.new()
	_vue.size = Vector2i(ZoneEcran.TAILLE_REF)
	_vue.own_world_3d = true
	add_child(_vue)
	_p = Plateau.new()
	_p.id_plateau = "potager-saturne"
	_vue.add_child(_p)
	if not _p.complet:
		await wait_for_signal(_p.construit, 120.0)
	if _p.demo != null:
		_p.demo.free()
		_p.demo = null


func after_all() -> void:
	Engine.time_scale = 1.0
	_vue.free()


func before_each() -> void:
	Engine.time_scale = 1.0
	ZoneEcran.telephone = false
	_p.partie.animateur.interrompre()
	_demo = DemoPartie.new()
	autofree(_demo)
	_demo.partie = _p.partie
	_demo.preparer(_p.donnees, 8)
	for j: Dictionary in _demo.joueurs:
		j["pieces"] = 20
		j["position"] = "P10"
	_demo.actif = "j2"
	_demo.etape = "fin"
	_demo.citerne = 10
	await _etat()
	_cartes().effacer_paris()
	await wait_seconds(0.3)


func _etat() -> void:
	_p.partie.recevoir_etat(_demo.etat_public())
	await wait_seconds(0.4)


func _cartes() -> ColonneJoueurs:
	return _p.interface.cartes


func _ligne(id: String) -> ColonneJoueurs.Ligne:
	return _cartes()._lignes[id]


func _paris(resultats: Array, citerne: Variant = null) -> Dictionary:
	var extra: Dictionary = {"resultats": resultats}
	if citerne != null:
		extra["citerne"] = citerne
	return _demo.ev("paris", extra)


static func _res(id: String, delta: int, pieces: int, serie: int = 0, bonus: int = 0) -> Dictionary:
	return {"joueurId": id, "delta": delta, "pieces": pieces, "serie": serie, "bonus": bonus}


func _lancer_ev(valeurs: Array, extra: Dictionary = {}) -> Dictionary:
	var total: int = 0
	for v: int in valeurs:
		total += v
	var ev: Dictionary = _demo.ev("de", {"joueurId": "j2", "valeurs": valeurs, "total": total})
	ev.merge(extra)
	return ev


## La face que l’on voit le mieux, le dé vu de face.
static func _face(q: Quaternion) -> int:
	var meilleure: int = 1
	for v: int in De3D.FACES:
		if (q * (De3D.FACES[v] as Vector3)).z > (q * (De3D.FACES[meilleure] as Vector3)).z:
			meilleure = v
	return meilleure


# ---------- le ralenti du dé ----------

func test_partage_du_temps() -> void:
	var duree: float = Rythme.duree("de")
	assert_almost_eq(duree, 3.0, 0.001, "la durée du dé ne change pas : le serveur compte dessus")
	assert_true((De3D.DISPARITION - De3D.REBOND) * duree >= 1.0 - 0.001, "au moins une seconde immobile")
	assert_true(De3D.ARRET > 0.5, "il roule plus longtemps qu’avant")
	# le téléphone du lanceur montre son chiffre à 75 % : la télé doit l’avoir donné bien avant, rebond et second dé compris
	assert_true(De3D.REBOND <= 0.65, "tout est posé avant 65 %% : %.3f" % De3D.REBOND)
	assert_true(De3D.FACE_MONTREE < De3D.ARRET, "les autres dés sont déjà posés")


func test_il_ralentit_puis_hesite() -> void:
	for hesite: bool in [true, false]:
		var avant: float = De3D.quarts_restants(0.0, hesite)
		var pas_max: float = INF
		for i: int in range(1, 361):
			var u: float = i / 360.0
			var q: float = De3D.quarts_restants(u, hesite)
			assert_true(q <= avant + 0.0001, "il ne revient jamais en arrière (%.3f)" % u)
			if u < De3D.FACE_MONTREE:
				assert_true(avant - q <= pas_max + 0.0001, "il ralentit sans à-coup (%.3f)" % u)
				pas_max = avant - q
			avant = q
		assert_almost_eq(De3D.quarts_restants(De3D.ARRET if hesite else De3D.FACE_MONTREE, hesite), 0.0, 0.0001)
	assert_almost_eq(De3D.quarts_restants(De3D.FACE_MONTREE), 1.0, 0.0001, "l’autre face, bien en vue")
	var bord: float = lerpf(De3D.FACE_MONTREE, De3D.ARRET, De3D.CHUTE)
	assert_almost_eq(De3D.quarts_restants(bord), 0.5, 0.001, "en équilibre sur l’arête")
	assert_true((bord - De3D.FACE_MONTREE) * 3.0 > 0.35, "l’hésitation se voit")


func test_le_de_reste_dans_sa_place() -> void:
	for hesite: bool in [true, false]:
		for i: int in range(361):
			var h: float = De3D.hauteur(i / 360.0, hesite)
			assert_between(h, -0.0001, De3D.HAUTEUR_ARC + 0.0001, "hauteur à %d / 360" % i)
	assert_almost_eq(De3D.hauteur(De3D.ARRET), 0.0, 0.0001)


## Chaque valeur, plusieurs fois (le sens et les voisines sont tirés au sort) : une autre face d’abord, la bonne à la fin.
func test_la_derniere_face_est_toujours_la_bonne() -> void:
	var de: De3D = _p.de
	de.ancrer(_p.camera, _p.pions["j2"])
	for valeur: int in range(1, 7):
		var autres: Dictionary = {}
		for essai: int in range(12):
			de._hesite = true
			de._orienter(valeur, 0.0)
			de._avancer(De3D.FACE_MONTREE)
			var montree: int = _face(de._cube.quaternion)
			assert_ne(montree, valeur, "il montre d’abord une autre face")
			assert_ne(montree, 7 - valeur, "une voisine, pas la face opposée")
			autres[montree] = true
			for u: float in [De3D.ARRET, De3D.REBOND, De3D.DISPARITION, 1.0]:
				de._avancer(u)
				assert_eq(_face(de._cube.quaternion), valeur, "posé sur sa valeur")
			de._hesite = false
			de._avancer(De3D.FACE_MONTREE)
			assert_eq(_face(de._cube.quaternion), valeur, "sans hésiter, il se pose droit dessus")
		assert_true(autres.size() >= 2, "l’autre face change d’un lancer à l’autre : %s" % [autres.keys()])
	de.interrompre()


## Un vrai lancer, image par image : les signaux à l’heure, puis plus rien ne bouge pendant une seconde.
func test_un_lancer_image_par_image() -> void:
	for hesite: bool in [true, false]:
		var de: De3D = _p.de
		de.ancrer(_p.camera, _p.pions["j2"])
		var instants: Dictionary = {}
		var t: Array[float] = [0.0]
		var noter: Callable = func(quoi: String) -> void: instants[quoi] = t[0]
		var branches: Array[Callable] = [noter.bind("roule"), noter.bind("frappe"), noter.bind("fini")]
		de.roule.connect(branches[0])
		de.frappe.connect(branches[1])
		de.fini.connect(branches[2])
		de.lancer(4, 0.0, hesite)
		de._tween.pause()
		var fige: float = 0.0
		var avant: Transform3D = Transform3D()
		while t[0] < 3.2 and not instants.has("fini"):
			t[0] += PAS
			de._tween.custom_step(PAS)
			if instants.has("frappe") and de._cube.scale.x > 0.99 and de._cube.transform.is_equal_approx(avant):
				fige += PAS
				assert_eq(_face(de._cube.quaternion), 4)
			avant = de._cube.transform
		de.roule.disconnect(branches[0])
		de.frappe.disconnect(branches[1])
		de.fini.disconnect(branches[2])
		assert_almost_eq(float(instants.get("roule", 0.0)), 0.25, 0.03, "le bruit du roulement finit avec le roulement")
		assert_almost_eq(float(instants.get("frappe", 0.0)), 1.75 if hesite else 1.15, 0.03)
		assert_almost_eq(float(instants.get("fini", 0.0)), 3.0, 0.03, "durée totale inchangée")
		assert_true(fige >= 0.95, "immobile %.2f s" % fige)
		assert_false(de.en_jeu)


func test_les_bruits_suivent_l_image() -> void:
	Sons.journal.clear()
	Engine.time_scale = 1.0
	_p.partie.animateur.jouer([_lancer_ev([3])])
	assert_does_not_have(Sons.journal, "de_roule", "il n’a encore rien touché")
	await wait_for_signal(_p.de.roule, 1.0)
	assert_has(Sons.journal, "de_roule")
	assert_does_not_have(Sons.journal, "de_stop")
	await wait_for_signal(_p.de.frappe, 2.5)
	assert_has(Sons.journal, "de_stop")
	assert_eq(Sons.journal.count("de_roule"), 1)
	_p.partie.animateur.interrompre()
	Sons.journal.clear()
	_p.de.roule.emit()
	_p.de.frappe.emit()
	assert_eq(Sons.journal.size(), 0, "un lancer coupé ne laisse aucun son branché")


## Un lancer coupé (délai dépassé, télé rattrapée) ne retient pas le suivant : son ancienne attente est encore branchée sur le dé.
func test_un_lancer_juste_apres_une_coupure_n_attend_pas_le_secours() -> void:
	var a: AnimateurPlateau = _p.partie.animateur
	a.jouer([_lancer_ev([3])])
	await wait_seconds(0.3)
	a.interrompre()
	var fini: Array[bool] = [false]
	var relancer: Callable = func() -> void:
		await a.jouer([_lancer_ev([5])])
		fini[0] = true
	relancer.call()
	await wait_seconds(Rythme.duree("de") + 1.0)
	assert_true(fini[0], "le second lancer finit avec son dé, pas %.0f s plus tard" % AnimateurPlateau.MARGE_ATTENTE_S)
	assert_engine_error_count(0, "aucun signal branché deux fois")


# ---------- qui mise tout ----------

func test_phrases_de_mise_tout() -> void:
	var noms: Dictionary = {"a": "Tom", "b": "Léa", "c": "Zoé"}
	var a: Dictionary = {"joueurId": "a", "mise": 14}
	var b: Dictionary = {"joueurId": "b", "mise": 9}
	var c: Dictionary = {"joueurId": "c", "mise": 30}
	assert_eq(Recit.mise_tout([], noms), "")
	assert_eq(Recit.mise_tout([a], noms), "Tom mise tout\u00A0: 14\u00A0pièces." if Recit.n_pieces(14).contains("\u00A0") else "Tom mise tout\u00A0: 14 pièces.")
	assert_eq(Recit.mise_tout([a, b], noms), "Tom et Léa misent tout.")
	assert_eq(Recit.mise_tout([a, b, c], noms), "3 joueurs misent tout.")


## Les pseudos les plus longs : deux lignes au plus, 36 px au moins.
func test_mise_tout_tient_dans_la_carte() -> void:
	var noms: Dictionary = {"a": "Maximilienne", "b": "Marie-Hélène"}
	var tous: Array[Dictionary] = [{"joueurId": "a", "mise": 188}, {"joueurId": "b", "mise": 104}]
	for n: int in [1, 2]:
		_p.interface.recit(Recit.mise_tout(tous.slice(0, n), noms), "Maximilienne" if n == 1 else "", Color.RED)
		await wait_seconds(0.5)
		var phrase: Label = _p.interface.vedette.phrase
		assert_true(phrase.get_line_count() <= 2, "%d lignes : %s" % [phrase.get_line_count(), phrase.text])
		assert_true(phrase.get_theme_font_size("font_size") >= 36)
		assert_true(phrase.get_minimum_size().x <= phrase.size.x + 0.5)


func test_la_carte_annonce_puis_rend_sa_place() -> void:
	_p.partie.animateur.jouer([_lancer_ev([4], {"paris": {"tout": [{"joueurId": "j5", "mise": 14}]}})])
	await wait_seconds(0.5)
	assert_eq(_p.interface.vedette.nom.text, "Tom")
	assert_string_contains(_p.interface.vedette.phrase.text, "mise tout")
	await wait_for_signal(_p.de.frappe, 3.0)
	await wait_seconds(0.5)
	assert_eq(_p.interface.vedette.nom.text, "Samir")
	assert_string_contains(_p.interface.vedette.phrase.text, "joue", "le compteur dit déjà de combien il avance")
	_p.partie.animateur.interrompre()


## Un serveur plus ancien n’envoie pas `paris` ; un message abîmé ne doit rien changer non plus.
func test_vieux_message_sans_paris() -> void:
	for extra: Dictionary in [{}, {"paris": null}, {"paris": {}}, {"paris": {"tout": []}}, {"paris": {"tout": null}}, {"paris": {"tout": ["j1"]}}]:
		assert_eq(MomentsParis.mises_tout(_lancer_ev([4], extra)).size(), 0, str(extra))
		_p.partie.animateur.jouer([_lancer_ev([4, 2], extra)])
		await wait_seconds(0.5)
		assert_eq(_p.interface.vedette.nom.text, "Samir", str(extra))
		assert_string_contains(_p.interface.vedette.phrase.text, "joue", str(extra))
		assert_eq(_p.de.est_distingue(), typeof(extra.get("paris")) == TYPE_DICTIONARY, str(extra))
		_p.partie.animateur.interrompre()


func test_seul_le_de_des_paris_est_cerne() -> void:
	var a: AnimateurPlateau = _p.partie.animateur
	a.jouer([_lancer_ev([4, 2], {"paris": {"tout": []}})])
	await wait_seconds(0.3)
	assert_true(_p.de.est_distingue())
	assert_eq(_p.de._liseres.size(), 2, "un liseré clair, cerné de nuit")
	assert_false(a._des_en_plus[0].est_distingue())
	_p.partie.animateur.interrompre()
	a.jouer([_lancer_ev([4], {"paris": {"tout": []}})])
	await wait_seconds(0.3)
	assert_false(_p.de.est_distingue(), "un seul dé : aucun doute possible")
	_p.partie.animateur.interrompre()


# ---------- les pastilles ----------

func test_gain_perte_et_serie() -> void:
	await _p.partie.animateur.jouer([_paris([_res("j5", -14, 0), _res("j3", 8, 28, 3, 3), _res("j1", 5, 25, 1), _res("j4", 0, 20)], 24)])
	await wait_seconds(0.8)
	assert_eq(_ligne("j5").pari, "\u221214", "le signe moins se lit sans la couleur")
	assert_true(_ligne("j5").pari_perdu)
	assert_eq(_ligne("j5").pari_serie, "")
	assert_eq(_ligne("j3").pari, "+8")
	assert_eq(_ligne("j3").pari_serie, "3 d’affilée")
	assert_eq(_ligne("j1").pari, "+5")
	assert_eq(_ligne("j1").pari_serie, "", "une série trop courte ne rapporte rien : rien à dire")
	assert_eq(_cartes().rects_paris().size(), 3, "rien pour une mise rendue")
	assert_almost_eq(_ligne("j5").pieces_vues, 0.0, 0.01, "le chiffre a défilé")
	assert_almost_eq(_ligne("j3").pieces_vues, 28.0, 0.01)
	assert_eq(int(_p.joueur("j5")["pieces"]), 0)
	assert_eq(_p.interface.citerne.total, 24)


func test_elles_s_effacent_toutes_seules() -> void:
	_cartes().montrer_paris([{"id": "j1", "delta": 5, "pieces": 25, "serie": 1, "bonus": 0}])
	await wait_seconds(ColonneJoueurs.DUREE_PARI - 0.6)
	assert_eq(_cartes().rects_paris().size(), 1)
	await wait_seconds(0.9)
	assert_eq(_cartes().rects_paris().size(), 0)


func test_citerne_absente_reste_telle_quelle() -> void:
	await _p.partie.animateur.jouer([_paris([_res("j1", 5, 25, 1)])])
	assert_eq(_p.interface.citerne.total, 10)
	await _p.partie.animateur.jouer([_paris([_res("j1", 5, 30, 1)], null)])
	assert_eq(_p.interface.citerne.total, 10)


## Le serveur envoie aussi l’état, avec les mêmes pièces : avant ou après l’événement, rien n’est compté ni montré deux fois.
func test_rien_n_est_compte_deux_fois() -> void:
	# l’événement d’abord, puis l’état
	await _p.partie.animateur.jouer([_paris([_res("j1", 8, 28, 3, 3)])])
	_demo.joueur("j1")["pieces"] = 28
	await _etat()
	assert_eq(int(_p.joueur("j1")["pieces"]), 28)
	assert_almost_eq(_ligne("j1").opacite_delta, 0.0, 0.01, "pas de seconde pastille")
	assert_eq(_cartes().rects_paris().size(), 1)
	# l’état d’abord, puis l’événement ; son pion est hors de l’image, sinon la colonne laisserait parler la bulle au-dessus de lui
	var vrai: Callable = _cartes().pion_visible
	_cartes().pion_visible = func(_id: String) -> bool: return false
	_demo.joueur("j3")["pieces"] = 6
	await _etat()
	_cartes().pion_visible = vrai
	assert_true(_ligne("j3").opacite_delta > 0.5)
	await _p.partie.animateur.jouer([_paris([_res("j3", -14, 6)])])
	assert_eq(int(_p.joueur("j3")["pieces"]), 6)
	assert_almost_eq(_ligne("j3").opacite_delta, 0.0, 0.01, "la pastille du pari a pris la place de l’autre")
	assert_eq(_ligne("j3").pari, "\u221214")
	await wait_seconds(0.7)
	assert_almost_eq(_ligne("j3").pieces_vues, 6.0, 0.01)


func test_un_autre_gain_prend_la_place_du_pari() -> void:
	await _p.partie.animateur.jouer([_paris([_res("j1", 8, 28, 3, 3)])])
	await wait_seconds(0.3)
	_p.joueur("j1")["pieces"] = 32
	_cartes().afficher(_p.joueurs, _p.actif_id)
	assert_almost_eq(_ligne("j1").opacite_pari, 0.0, 0.01, "une seule pastille par ligne")
	assert_eq(_ligne("j1").deltas, {"pieces": 4})


func test_elles_partent_au_joueur_suivant() -> void:
	await _p.partie.animateur.jouer([_paris([_res("j1", 8, 28, 3, 3), _res("j5", -14, 6)])])
	await wait_seconds(0.3)
	assert_eq(_cartes().rects_paris().size(), 2)
	_cartes().afficher(_p.joueurs, "j3")
	await wait_seconds(0.4)
	assert_eq(_cartes().rects_paris().size(), 0, "bien avant leurs 2,5 s")


## Huit joueurs, huit pastilles, la plus longue série : lisibles, dans l’écran, chacune en face de sa ligne.
func test_huit_pastilles() -> void:
	var resultats: Array = []
	for k: int in range(8):
		resultats.append(_res("j%d" % (k + 1), 188 if k % 2 == 0 else -188, 208 if k % 2 == 0 else 0, 12, 3 if k % 2 == 0 else 0))
	await _p.partie.animateur.jouer([_paris(resultats, 40)])
	await wait_seconds(0.7)
	var rects: Array[Rect2] = _cartes().rects_paris()
	assert_eq(rects.size(), 8)
	var zone: Rect2 = Rect2(Vector2(ZoneEcran.MARGE_X, ZoneEcran.MARGE_HAUT), ZoneEcran.TAILLE_REF - Vector2(ZoneEcran.MARGE_X * 2.0, ZoneEcran.MARGE_HAUT + ZoneEcran.MARGE_BAS))
	for i: int in range(rects.size()):
		assert_true(zone.encloses(rects[i]), "dans la zone sûre : %s" % rects[i])
		assert_true(rects[i].position.x >= _cartes().rect().end.x, "à côté de la ligne, pas dessus")
		assert_true(rects[i].end.x < ZoneEcran.TAILLE_REF.x * 0.5 - 80.0, "le pion actif, au milieu, reste dégagé : %s" % rects[i])
		for k: int in range(i):
			assert_false(rects[i].intersects(rects[k]), "elles ne se touchent pas")
	assert_true(mini(ColonneJoueurs.TAILLE_CHIFFRE, ColonneJoueurs.TAILLE_SERIE) >= 36)
	for r: Rect2 in rects:
		assert_has(_p.interface.rects_occupes(), r, "le compteur du pion les évite")


## Un titre ne s’écrit jamais sur une pastille.
func test_un_titre_les_chasse() -> void:
	await _p.partie.animateur.jouer([_paris([_res("j1", 188, 208, 12, 3)])])
	await wait_seconds(0.3)
	var pastille: Rect2 = _cartes().rects_paris()[0]
	_p.interface.titre_scene("Un titre assez long pour toute la largeur", "Et une phrase qui prend elle aussi beaucoup de place sur l’écran de la télé.", Color.WHITE, 1.0)
	await wait_seconds(0.4)
	var titre: Rect2 = Rect2(_p.interface._scene.position, _p.interface._scene.size)
	assert_true(pastille.intersects(titre), "ce titre a besoin de la place")
	assert_eq(_cartes().rects_paris().size(), 0, "la pastille la lui laisse")
	await wait_seconds(1.0)


# ---------- la file ----------

func test_l_evenement_ne_retient_pas_la_file() -> void:
	assert_has(LecteurEvenements.TYPES_CONNUS, "paris")
	var evs: Array = [_paris([_res("j1", 8, 28, 3, 3)], 12), _demo.ev("pas", {"joueurId": "j2", "de": "P10", "vers": "P11", "restants": 0})]
	var groupes: Array = Regroupement.regrouper(evs)
	assert_eq(groupes.size(), 2, "les paris, puis les pas")
	assert_eq(Regroupement.type_de(groupes[0][0]), "paris")
	var fini: Array[bool] = [false]
	var jouer: Callable = func() -> void:
		await _p.partie.animateur.jouer(groupes[0])
		fini[0] = true
	jouer.call()
	assert_true(fini[0], "fini dans l’appel même : pas une image d’attente")


## Par le vrai chemin : le lot du serveur est acquitté sans attendre les pastilles, qui restent pendant que la suite se joue.
func test_le_lot_est_acquitte_tout_de_suite() -> void:
	var lecteur: LecteurEvenements = _p.partie.lecteur
	watch_signals(lecteur)
	lecteur.recevoir_lot([_paris([_res("j1", 8, 28, 3, 3)], 12)])
	await wait_seconds(0.3)
	assert_signal_emit_count(lecteur, "lot_joue", 1)
	assert_false(lecteur.occupe())
	assert_eq(_cartes().rects_paris().size(), 1)


## Un écran Next couvre le plateau : les comptes suivent, sans rien animer dessous.
func test_plateau_couvert() -> void:
	_p.partie.animateur._sans_animation([_paris([_res("j1", 8, 28, 3, 3)])])
	assert_eq(int(_p.joueur("j1")["pieces"]), 28)
	assert_eq(_cartes().rects_paris().size(), 0)


func test_message_abime() -> void:
	for ev: Dictionary in [_demo.ev("paris", {}), _demo.ev("paris", {"resultats": null}), _paris([{"joueurId": "inconnu", "delta": 4, "pieces": 4}, "x"])]:
		await _p.partie.animateur.jouer([ev])
	assert_eq(_cartes().rects_paris().size(), 0)
	for j: Dictionary in _p.joueurs:
		assert_eq(int(j["pieces"]), 20)


## Le classement attend le joueur suivant, même si les paris viennent de tout changer.
func test_le_classement_attend() -> void:
	var avant: Array[String] = _cartes()._ordre.duplicate()
	await _p.partie.animateur.jouer([_paris([_res("j8", 100, 120, 1)])])
	_demo.joueur("j8")["pieces"] = 120
	await _etat()
	assert_eq(_cartes()._ordre, avant, "l’état du serveur ne reclasse rien pendant le tour")
	_cartes().afficher(_p.joueurs, "j3")
	assert_eq(_cartes()._ordre[0], "j8", "au joueur suivant, la première place")
