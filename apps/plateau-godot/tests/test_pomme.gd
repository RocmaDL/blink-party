extends GutTest
## « Tout pour ma pomme » jouée par Godot : le secret des cloches, le déroulé d’un coffre, la télé rechargée, les textes, le budget.

const SCENE_PLATEAU: String = "res://scenes/plateau/Plateau.tscn"
const NOMS: Array[String] = ["Maximilienne", "Bartholoméo", "Wolfgang-Wil", "Commandant M", "Marie-Hélène", "Mamadou-Wam", "Gwendolyne M", "Wwwwwwmmmmmm", "Marie-Sophie", "Mohammed-Wam"]
const PAS: float = 1.0 / 20.0
const MISE: int = 2

var plateau: Plateau
var _ecran: SubViewport
var heure: float = 1000000.0


func before_all() -> void:
	_ecran = SubViewport.new()
	_ecran.size = Vector2i(1920, 1080)
	add_child(_ecran)
	plateau = (load(SCENE_PLATEAU) as PackedScene).instantiate() as Plateau
	plateau.id_plateau = "potager-saturne"
	_ecran.add_child(plateau)
	if plateau.demo != null:
		plateau.demo.free()    # sinon la démonstration joue sa partie pendant les essais
		plateau.demo = null
	await wait_process_frames(2)


func after_all() -> void:
	_ecran.free()


func before_each() -> void:
	heure = 1000000.0


func after_each() -> void:
	_fermer()


func _fermer() -> void:
	var s: ScenePomme = ScenePomme.en_cours(get_tree())
	if s != null:
		s.free()


func _attabler(n: int) -> void:
	var js: Array = []
	for i: int in range(n):
		js.append({"id": "j%d" % (i + 1), "pseudo": NOMS[i], "astre": Astres.ASTRES[i], "couleur_nom": Plateau.COULEURS_JOUEUR.keys()[i]})
	plateau.creer_joueurs(js)


func _ids(n: int) -> Array:
	return range(n).map(func(i: int) -> String: return "j%d" % (i + 1))


## Écart entre deux cloches, le même que dans `tout-pour-ma-pomme.ts` (ms).
func _ecart(n: int) -> int:
	return 1200 if n <= 4 else (900 if n <= 6 else 700)


func _duree_revelation(n: int) -> float:
	return (1600.0 + _ecart(n) * (n - 1) + 1100.0) / 1000.0


func _levee(rang: int, n: int) -> float:
	return (1600.0 + _ecart(n) * rang) / 1000.0


## Le verdict du serveur, selon les règles : ceux qui partagent d’abord. `ordre` : le même ordre quels que soient les choix.
func _verdict(n: int, rafleurs: Array, muets: Array = [], ordre: Array = []) -> Dictionary:
	var coffre: int = n * 2
	var sages: Array = _ids(n).filter(func(id: String) -> bool: return not rafleurs.has(id))
	var issue: String = "partage" if rafleurs.is_empty() else ("rafle" if rafleurs.size() == 1 else ("personne" if sages.is_empty() else "voleurs"))
	var part: int = coffre / sages.size() if issue in ["partage", "voleurs"] else 0
	var suite: Array = ordre if not ordre.is_empty() else sages + rafleurs
	var titres: Dictionary = {"partage": "Tout le monde partage\u00A0!", "rafle": "%s rafle tout\u00A0!" % (NOMS[int(rafleurs[0].substr(1)) - 1] if not rafleurs.is_empty() else ""), "voleurs": "Trop de voleurs\u00A0!", "personne": "Tout le monde a raflé\u00A0!"}
	return {"issue": issue, "titre": titres[issue], "detail": "Voleurs\u00A0: −2\u00A0pièces. Les autres\u00A0: +9. 2\u00A0pièces pour le coffre suivant.", "reste": coffre - part * sages.size() if part > 0 else 0,
		"mains": range(n).map(func(k: int) -> Dictionary:
			var id: String = suite[k]
			var rafle: bool = rafleurs.has(id)
			return {"joueurId": id, "choix": "rafle" if rafle else "partage", "aChoisi": not muets.has(id), "leveeMs": 1600 + _ecart(n) * k,
				"gain": (coffre if issue == "rafle" else -MISE) if rafle else (0 if muets.has(id) else part)})}


func _vue(mode: String, coup: int, n: int, plus: Dictionary = {}, duree: float = 5.0) -> Dictionary:
	var v: Dictionary = {"etape": "jeu", "mode": mode, "manche": {"numero": 2, "titre": "Dernier coffre", "derniere": false}, "entrainement": false, "coup": coup,
		"joueurs": _ids(n).map(func(id: String) -> Dictionary: return {"joueurId": id, "pieces": 28, "rafles": 1}),
		"coffre": n * 2, "report": 0, "mise": MISE, "ontChoisi": [], "attendus": n, "verdict": null,
		"phrase": "Les plus gentils sont peut-être les pires, regardez-les bien.", "finA": heure + duree * 1000.0, "dureeMs": duree * 1000.0}
	v.merge(plus, true)
	return v


func _revelation(coup: int, n: int, verdict: Dictionary) -> Dictionary:
	return _vue("revelation", coup, n, {"verdict": verdict}, _duree_revelation(n))


func _envoyer(v: Dictionary, pause: bool = false) -> ScenePomme:
	ScenePomme.recevoir(plateau, {"id": ScenePomme.ID, "vue": v, "maintenant": heure, "pause": pause})
	var s: ScenePomme = ScenePomme.en_cours(get_tree())
	if not s._dedans:
		s._entrer()
	return s


func _avancer(s: ScenePomme, duree: float, a_chaque_pas: Callable = Callable()) -> void:
	s.set_process(false)
	var fait: float = 0.0
	while fait < duree - 0.001:
		s._process(PAS)
		for c: Convive in s.convives:
			c._process(PAS)
		for g: Node in s._racine.get_children():    # les fumées vieillissent avec la scène, sinon elles s’empilent
			if g is EffetsRoulette.Gerbe and (g as Node3D).visible:
				g._process(PAS)
				(g as Node3D).visible = not g.is_queued_for_deletion()
		fait += PAS
		heure += PAS * 1000.0
		if a_chaque_pas.is_valid():
			a_chaque_pas.call()
	s.set_process(true)


# ---------------------------------------------------------------- le secret

## Tout ce que la télé montre d’un joueur, du coffre, de la caméra et des textes, sous forme de nombres et de mots.
func _photo(s: ScenePomme) -> Array:
	var res: Array = [s._camera.transform, s._centre, s._rayon, s._ombre, s.focus, s.concernes.duplicate(), s._textes.consigne(), s.phrase()]
	for c: Convive in s.convives:
		var b: BrasPomme = s._bras[c.id]
		res.append([c.id, s._textes.dessous(c), s._textes._gain(c), b.visible, b._cloche.transform, b._cloche.visible, b._part.visible, b._bras.visible, c.position, s.rafles_de(c.id), s.pieces_de(c.id)])
		res.append(Array(Convive.HUMEURS).map(func(h: String) -> float: return c.get(h)))
		res.append((c.regard as Convive).id if c.regard is Convive else (s._bras.values().find(c.regard) if c.regard is BrasPomme else -1))
	var k: CoffrePomme = s.coffre
	res.append([k.ouverture, k.tremble, k.ecrase, k.plein, k.visible, k.position, k.rotation, k.regard])
	return res


## Deux révélations, mêmes cloches dans le même ordre, où un seul joueur a choisi autrement : jusqu’à ce que SA cloche se lève,
## la télé montre la même chose.
func test_aucun_choix_ne_se_devine_avant_sa_cloche() -> void:
	for n: int in [3, 5, 8, 10]:
		for rang: int in range(n):
			var id: String = "j%d" % (rang + 1)
			for cas: Array in [[[], [id], []], [["j%d" % n], ["j%d" % n], [id]]]:    # il rafle au lieu de partager ; il n’a rien choisi
				var suites: Array = []
				for autrement: bool in [false, true]:
					heure = 1000000.0
					_attabler(n)
					var s: ScenePomme = _envoyer(_vue("choix", 1, n))
					s._t_scene = 0.0
					_avancer(s, 0.5)
					s = _envoyer(_revelation(2, n, _verdict(n, cas[1] if autrement else cas[0], cas[2] if autrement else [], _ids(n))))
					var images: Array = []
					_avancer(s, _levee(rang, n) - PAS, func() -> void: images.append(_photo(s)))
					suites.append(images)
					_fermer()
				assert_eq(suites[0].hash(), suites[1].hash(), "%d joueurs, %s" % [n, id])


func test_pendant_le_choix_on_ne_voit_que_des_cloches() -> void:
	_attabler(4)
	var s: ScenePomme = _envoyer(_vue("choix", 1, 4))
	_avancer(s, 1.0)
	_envoyer(_vue("choix", 1, 4, {"ontChoisi": ["j1"], "finA": heure + 4000.0}))
	_avancer(s, 1.0)
	for c: Convive in s.convives:
		var b: BrasPomme = s._bras[c.id]
		assert_true(b._cloche.visible and not b._part.visible and not b._bras.visible, c.id)
	assert_true(s.a_choisi("j1"))
	assert_false(s.a_choisi("j2"))


# ---------------------------------------------------------------- le déroulé

## Le compte à rebours ne paraît que dans les dix dernières secondes, et plus du tout quand tout le monde a choisi.
## Tout le monde passe l’essai pendant l’annonce : la vraie partie commence par la même étape et le même numéro.
func test_l_essai_passe_ne_laisse_pas_son_coffre() -> void:
	_attabler(5)
	var s: ScenePomme = _envoyer(_vue("annonce", 1, 5, {"entrainement": true, "coffre": 10}))
	_avancer(s, 1.5)
	s = _envoyer(_vue("annonce", 1, 5, {"entrainement": false, "coffre": 5}))
	assert_eq(s.coffre.plein, CoffrePomme.tas_pour(5), "le tas de pièces est celui de la vraie partie")
	assert_lt(s.t, 0.2, "l’annonce recommence du début")


func test_le_temps_ne_presse_qu_a_la_fin() -> void:
	_attabler(4)
	var s: ScenePomme = _envoyer(_vue("choix", 1, 4, {}, 60.0))
	assert_almost_eq(s.duree - s.t, 60.0, 0.01)
	heure += 52000.0
	_envoyer(_vue("choix", 1, 4, {"finA": heure + 8000.0}, 60.0))
	assert_almost_eq(s.duree - s.t, 8.0, 0.01)
	assert_false(s.choix_ferme())
	_envoyer(_vue("choix", 1, 4, {"ontChoisi": _ids(4), "finA": heure + 800.0, "dureeMs": 52800.0}, 60.0))
	assert_almost_eq(s.duree - s.t, 0.8, 0.01, "la fin s’est rapprochée")
	assert_true(s.choix_ferme())


func test_la_regle_defile_avec_les_vrais_nombres() -> void:
	_attabler(4)
	var s: ScenePomme = _envoyer(_vue("choix", 1, 4, {}, 60.0))
	var lues: Array = []
	for k: int in range(4):
		s.t = TextesPomme.REGLE_S * k + 0.5
		lues.append(s._textes.consigne())
		assert_lt(s._textes._large(s._textes.consigne(), s._textes._titre, TextesPomme.TAILLE_CONSIGNE), 1500.0)
	assert_eq(lues, ["Partager ou rafler\u00A0? Choisissez en secret", "Tout le monde partage\u00A0: 2\u00A0pièces chacun", "Une seule main rafle\u00A0: 8\u00A0pièces pour elle", "Plusieurs mains raflent\u00A0: elles perdent 2\u00A0pièces"])


func test_un_seul_rafle_et_prend_tout() -> void:
	_attabler(3)
	var verdict: Dictionary = _verdict(3, ["j3"])
	var s: ScenePomme = _envoyer(_revelation(1, 3, verdict))
	_avancer(s, 2.2)
	assert_true(s.est_leve("j1"))
	assert_true((s._bras["j1"] as BrasPomme)._part.visible, "il partage : une assiette")
	assert_eq(s._textes.dessous(s.convive("j1"))["texte"], "Partage")
	assert_false(s.est_leve("j3"))
	_avancer(s, 2.5)    # 4,7 s : la main est au coffre
	var b: BrasPomme = s._bras["j3"]
	assert_true(b._bras.visible and not b._part.visible)
	assert_eq(s._textes.dessous(s.convive("j3"))["texte"], "Rafle")
	var bout: Vector3 = b._main.global_position + b._main.global_basis.z.normalized() * BrasPomme.LONGUEUR_MAIN
	assert_lt(bout.distance_to(s.coffre.prise(b.global_position)), 0.2, "la main touche le coffre")
	assert_lt(bout.distance_to(s.coffre.milieu()), 1.35)
	assert_eq(s.coffre.ouverture, 0.0, "le coffre attend le verdict")
	assert_eq(s.pieces_de("j3"), 28, "les comptes aussi")
	s = _envoyer(_vue("bilan", 2, 3, {"verdict": verdict, "joueurs": [{"joueurId": "j1", "pieces": 28, "rafles": 1}, {"joueurId": "j2", "pieces": 28, "rafles": 1}, {"joueurId": "j3", "pieces": 34, "rafles": 2}]}))
	_avancer(s, 0.3)
	assert_eq(s.pieces_de("j3"), 28, "le compte monte du gain, pas avant que les pièces volent")
	assert_eq(s.rafles_de("j3"), 1)
	_avancer(s, 0.7)
	assert_gt(s.coffre.ouverture, 0.9)
	assert_eq(s.rafles_de("j3"), 2, "du chocolat en plus autour de la bouche")
	assert_true(s._pieces.any(func(p: Node3D) -> bool: return p.visible), "les pièces volent")
	_avancer(s, 2.0)
	assert_eq(s.pieces_de("j3"), 34)
	assert_eq(s._textes._gain(s.convive("j3")), "+6")
	assert_eq(s._textes._gain(s.convive("j1")), "")
	assert_eq(s.coffre.plein, 0)


func test_trop_de_voleurs_ils_perdent_et_les_autres_gagnent() -> void:
	_attabler(4)
	var verdict: Dictionary = _verdict(4, ["j1", "j4"])
	var s: ScenePomme = _envoyer(_vue("bilan", 1, 4, {"verdict": verdict}))
	_avancer(s, RegiePomme.REPONSE + 0.2)
	assert_gt(s.convives[0].dents, 0.5, "les mains se cognent")
	assert_eq(s.coffre.ouverture, 0.0, "le coffre s’ouvre après le choc")
	_avancer(s, 1.2)
	assert_gt(s.convives[1].bouche, 0.5, "qui partage en rit")
	_avancer(s, 1.5)
	assert_eq(s._textes._gain(s.convive("j1")), "−2")
	assert_eq(s._textes._gain(s.convive("j2")), "+4")


## Tout le monde rafle : le coffre reste fermé, chacun perd sa mise, et rien ne s’envole vers personne.
func test_tout_le_monde_rafle_personne_n_a_rien() -> void:
	_attabler(3)
	var s: ScenePomme = _envoyer(_vue("bilan", 1, 3, {"verdict": _verdict(3, _ids(3))}))
	var ouvert: Array = [0.0]
	_avancer(s, 4.0, func() -> void: ouvert[0] = maxf(ouvert[0], s.coffre.ouverture))
	assert_eq(ouvert[0], 0.0)
	for c: Convive in s.convives:
		assert_eq(s._textes._gain(c), "−2")


func test_qui_n_a_rien_choisi_a_une_cloche_vide() -> void:
	_attabler(3)
	var s: ScenePomme = _envoyer(_revelation(1, 3, _verdict(3, [], ["j2"])))
	_avancer(s, _duree_revelation(3) - 0.1)
	var b: BrasPomme = s._bras["j2"]
	assert_false(b._part.visible or b._bras.visible or b._cloche.visible)
	assert_true((s._bras["j1"] as BrasPomme)._part.visible)
	assert_eq(s._textes.dessous(s.convive("j2"))["texte"], "N’a rien choisi")


func test_tele_rechargee_au_milieu_d_une_revelation() -> void:
	_attabler(8)
	var v: Dictionary = _revelation(4, 8, _verdict(8, ["j2", "j3", "j7"]))
	heure += 4000.0    # quatre cloches levées : 1,6 ; 2,3 ; 3,0 ; 3,7 s
	var s: ScenePomme = _envoyer(v)
	assert_almost_eq(s.t, 4.0, 0.01)
	_avancer(s, 0.1)
	assert_true(s.est_leve("j6") and not s.est_leve("j8"), "les partageurs d’abord : j1, j4, j5, j6")
	var avant: float = s.t
	_envoyer(v)
	assert_almost_eq(s.t, avant, 0.01, "une vue répétée ne rejoue rien")


func test_en_pause_rien_ne_bouge() -> void:
	_attabler(3)
	var v: Dictionary = _vue("choix", 2, 3)
	var s: ScenePomme = _envoyer(v)
	_avancer(s, 1.0)
	_envoyer(v, true)
	var avant: float = s.t
	s._process(0.5)
	assert_eq(s.t, avant)


func test_fermer_rend_la_memoire() -> void:
	_attabler(8)
	var habilles: int = OutilsMesh._cache_habille.size()
	var peints: int = Astres._peints.size()
	var s: ScenePomme = _envoyer(_vue("choix", 1, 8))
	_avancer(s, 0.5)
	assert_gt(OutilsMesh._cache_habille.size(), habilles)
	ScenePomme.recevoir(plateau, {"id": null})
	await wait_seconds(1.2)
	assert_false(is_instance_valid(s), "la scène est libérée")
	assert_eq(OutilsMesh._cache_habille.size(), habilles, "aucun modèle gardé")
	assert_eq(Astres._peints.size(), peints)
	assert_eq(RegiePomme._plans.size(), 0)
	assert_true(plateau.camera.current)


func test_rien_du_plateau_par_dessus() -> void:
	_attabler(3)
	var s: ScenePomme = _envoyer(_vue("choix", 2, 3))
	_avancer(s, 0.2)
	plateau.interface.titre_scene("Ordre de passage", "En retard", Color.WHITE, 30.0)
	assert_false(plateau.interface._scene_visible, "un titre en retard est perdu")
	assert_false(plateau.interface._racine.is_visible_in_tree())
	assert_true(s._textes.is_visible_in_tree())
	ScenePomme.recevoir(plateau, {"id": null})
	await wait_seconds(1.2)
	assert_true(plateau.interface._racine.is_visible_in_tree())
	assert_eq(plateau.interface._mini_jeu.get_child_count(), 0)


func test_un_autre_jeu_ferme_la_scene() -> void:
	_attabler(3)
	_envoyer(_vue("choix", 2, 3))
	ScenePomme.recevoir(plateau, {"id": "roulette-a-tartes", "vue": {}})
	assert_null(ScenePomme.en_cours(get_tree()))


## Plus de flèche sur le plateau tournant : elle désignerait quelqu’un.
func test_le_plateau_tournant_ne_designe_personne() -> void:
	_attabler(8)
	var s: ScenePomme = _envoyer(_vue("choix", 1, 8))
	var combien: int = 0
	for mi: MeshInstance3D in s._racine.find_children("roulette_anneau*", "MeshInstance3D", true, false):
		for k: int in range(mi.mesh.get_surface_count()):
			var tab: Array = mi.mesh.surface_get_arrays(k)
			for i: int in tab[Mesh.ARRAY_INDEX]:
				var p: Vector3 = tab[Mesh.ARRAY_VERTEX][i]
				combien += int(absf(p.x) < 0.3 and p.z > 1.2 and p.z < 1.55 and p.y > 0.165)
	assert_lt(combien, 1)


# ---------------------------------------------------------------- à l’image

## Chaque cloche qui se lève en dernier, son joueur et le coffre sont entiers à l’image, sans rien de gros devant.
func test_chaque_cloche_se_voit() -> void:
	var pire: Array = [0.0, ""]
	for n: int in range(3, 9):
		for i: int in range(n):
			var genes: Array[Vector4] = []
			for k: int in range(n):
				if k != i:
					genes.append(RegiePomme.boule_pion(k, n))
			var sujets: Array[Vector4] = [RegiePomme.boule_pion(i, n), RegiePomme.boule_cloche(i, n), RegiePomme.boule_coffre()]
			var note: float = RegiePomme.noter(RegiePomme.vue_cloche(i, n), sujets, genes)
			if note < pire[0]:
				pire = [note, "%d joueurs, place %d" % [n, i]]
			assert_gt(note, -1.3, "%d joueurs, place %d" % [n, i])
	gut.p("pire point de vue : %.2f, %s" % pire)
	RegiePomme.oublier()


func test_les_textes_restent_a_l_ecran_sans_se_toucher() -> void:
	var zone: Rect2 = Rect2(ZoneEcran.MARGE_X - 1.0, ZoneEcran.MARGE_HAUT - 1.0, 1920.0 - 2.0 * ZoneEcran.MARGE_X + 2.0, 1080.0 - ZoneEcran.MARGE_HAUT - ZoneEcran.MARGE_BAS + 2.0)
	for n: int in range(3, 9):
		_attabler(n)
		for mode: String in ["annonce", "choix", "revelation", "bilan"]:
			var plus: Dictionary = {"ontChoisi": _ids(n)} if mode == "choix" else ({"verdict": _verdict(n, ["j2", "j3"], ["j1"])} if mode in ["revelation", "bilan"] else {})
			var s: ScenePomme = _envoyer(_vue(mode, 5, n, plus, 20.0 if mode == "revelation" else 5.0))
			_avancer(s, _levee(n - 2, n) + 0.1 if mode == "revelation" else 2.0)
			var ps: Array[Dictionary] = s._textes.plaques()
			if mode == "revelation":    # une plaque qui passerait sur un visage s’efface, jamais celle de la cloche qui vient de se lever
				assert_gte(ps.size(), n - 1, "révélation à %d" % n)
				var leve: String = str((s.verdict()["mains"] as Array)[n - 2]["joueurId"])
				assert_true(ps.any(func(p: Dictionary) -> bool: return (p["convive"] as Convive).id == leve), "révélation à %d : la plaque de %s" % [n, leve])
			else:
				assert_eq(ps.size(), 0 if mode == "annonce" else n, mode)    # à l’annonce, on ne regarde que le coffre
			var haut: Rect2 = {"annonce": s._textes.cadre_montant(), "choix": s._textes.cadre_bande(), "bilan": s._textes.cadre_verdict()}.get(mode, Rect2())
			assert_true(haut.size == Vector2.ZERO or zone.encloses(haut), "%s à %d : %s" % [mode, n, haut])
			for a: int in range(ps.size()):
				assert_true(zone.encloses(ps[a]["rect"]), "%s à %d : %s" % [mode, n, ps[a]["rect"]])
				assert_false((ps[a]["rect"] as Rect2).intersects(haut), "%s à %d : une plaque sous le texte du haut" % [mode, n])
				if mode == "choix":
					assert_lt(s._textes.cadre_coffre().end.y, s._textes._haut_consigne(), "choix à %d : le montant sous la consigne" % n)
				if mode in ["choix", "revelation"]:
					assert_false((ps[a]["rect"] as Rect2).intersects(s._textes.cadre_coffre()), "%s à %d : %s sur le montant" % [mode, n, (ps[a]["convive"] as Convive).id])
				for b: int in range(a):
					var commun: Rect2 = (ps[a]["rect"] as Rect2).intersection(ps[b]["rect"])
					assert_lt(minf(commun.size.x, commun.size.y), 12.0, "%s à %d : %s et %s" % [mode, n, ps[a]["convive"].pseudo, ps[b]["convive"].pseudo])
			_fermer()


## En haut, rien ne touche le titre de la manche, même le plus long, ni le compte à rebours.
func test_les_etiquettes_du_haut_ne_se_touchent_pas() -> void:
	for n: int in range(3, 9):
		_attabler(n)
		var s: ScenePomme = _envoyer(_vue("choix", 3, n))
		_avancer(s, 0.2)
		assert_gt(s._textes.cadre_bande().position.x - s._textes.bord_pastille(), 23.0, "la bande, à %d" % n)
		assert_lt(s._textes.cadre_bande().end.x, 1920.0 - ZoneEcran.MARGE_X - 150.0 - 16.0, "le compte à rebours, à %d" % n)
		s = _envoyer(_vue("annonce", 4, n))
		_avancer(s, 1.5)
		assert_gt(s._textes.visible_montant(), 0.9)
		assert_gt(s._textes.cadre_montant().position.x - s._textes.bord_pastille(), 27.0, "le grand nombre, à %d" % n)
		_fermer()


## Le verdict tient en entier, même avec le pseudo le plus large, et reste énorme.
func test_le_verdict_est_enorme() -> void:
	_attabler(8)
	for cas: Array in [["j1", 90], ["j8", 70]]:    # « Maximilienne », puis le pseudo le plus large qui existe
		var id: String = cas[0]
		var s: ScenePomme = _envoyer(_vue("bilan", 1, 8, {"verdict": _verdict(8, [id])}))
		_avancer(s, 1.0)
		assert_gt(s._textes.taille_verdict(), int(cas[1]), id)
		assert_lte(s._textes._large(str(s.verdict()["titre"]), s._textes._titre, s._textes.taille_verdict()), s._textes.cadre_verdict().size.x - 60.0)
		assert_eq(s._textes.cadre_verdict().size.y, TextesPomme.HAUT_VERDICT)
		s.verdict()["titre"] = "Élodie rafle tout\u00A0!"
		assert_gt(s._textes.cadre_verdict().size.y, TextesPomme.HAUT_VERDICT + 10.0, "l’accent a sa place")
		_fermer()


func test_a_dix_la_scene_tient_dans_le_budget() -> void:
	_attabler(10)
	var pire: Dictionary = {"triangles": 0}
	for mode: String in ["revelation", "bilan"]:
		var verdict: Dictionary = _verdict(10, _ids(10))
		var s: ScenePomme = _envoyer(_revelation(3, 10, verdict) if mode == "revelation" else _vue("bilan", 4, 10, {"verdict": verdict}))
		var pas: Array = [0]
		_avancer(s, _duree_revelation(10) - 0.1 if mode == "revelation" else 4.0, func() -> void:    # quatre fois par seconde : la pire image, où qu’elle soit
			pas[0] += 1
			if pas[0] % 5 != 0:
				return
			var m: Dictionary = Budget.compter(s._racine)
			if m["triangles"] > pire["triangles"]:
				pire.merge(m, true)
				pire["instant"] = "%s à %.2f s" % [mode, s.t])
	gut.p("Pomme à dix, pire image : %s" % [pire])
	assert_lte(int(pire["triangles"]), Budget.TRIANGLES_LOBBY, "contours compris, comme le lobby plein")
	assert_lt(int(pire["dessins"]), 420)


## Rejoue de vraies vues, si on en donne : `POMME_VUES=<fichier>`.
func test_vraies_vues() -> void:
	var fichier: String = OS.get_environment("POMME_VUES")
	if fichier == "":
		pass_test("aucun fichier donné")
		return
	var vues: Array = Array(FileAccess.get_file_as_string(fichier).split("\n", false)).map(func(l: String) -> Variant: return JSON.parse_string(l))
	_attabler((vues[1]["vue"]["joueurs"] as Array).size())
	for k: int in range(vues.size()):
		var v: Dictionary = vues[k]["vue"]
		heure = float(vues[k]["a"])
		var s: ScenePomme = _envoyer(v)
		var suite: float = (float(vues[k + 1]["a"]) - heure) / 1000.0 if k + 1 < vues.size() else 0.5
		_avancer(s, clampf(suite, 0.0, 14.0))
		if str(v.get("mode", "")) == "revelation":
			for c: Convive in s.convives:
				assert_true(s.est_leve(c.id), "vue %d, %s" % [k, c.id])
		elif str(v.get("mode", "")) == "bilan":
			for j: Dictionary in v["joueurs"]:
				assert_eq(s.pieces_de(j["joueurId"]), int(j["pieces"]), "vue %d" % k)


## Toute la table à l’image : aucun pion, aucune cloche, aucun coffre ne cache un visage, et chaque cloche se voit.
func test_personne_n_est_cache_sur_la_vue_large() -> void:
	var pire: Array = [0.0, ""]
	for n: int in range(3, 9):
		_attabler(n)
		var s: ScenePomme = _envoyer(_vue("choix", 1, n))
		_avancer(s, 2.5)
		var c: Transform3D = s._camera.global_transform
		c.origin -= s._racine.global_position
		for i: int in range(n):
			var visage: Vector4 = RegiePomme._disque(c, RegiePomme.boule_pion(i, n))
			var cloche: Vector4 = RegiePomme._disque(c, RegiePomme.boule_cloche(i, n))
			var devant: Dictionary = {"le visage %d sous le coffre" % i: RegiePomme._cache(RegiePomme._disque(c, RegiePomme.boule_coffre()), visage)}
			for k: int in range(n):
				var pion: Vector4 = RegiePomme._disque(c, RegiePomme.boule_pion(k, n))
				devant["la cloche %d sous le pion %d" % [i, k]] = RegiePomme._cache(pion, cloche)
				devant["le visage %d sous la cloche %d" % [i, k]] = RegiePomme._cache(RegiePomme._disque(c, RegiePomme.boule_cloche(k, n)), visage)
				if k != i:
					devant["le visage %d sous le pion %d" % [i, k]] = RegiePomme._cache(pion, visage)
			for quoi: String in devant:
				if devant[quoi] > pire[0]:
					pire = [devant[quoi], "%d joueurs : %s" % [n, quoi]]
		_fermer()
	gut.p("le plus caché : %.2f, %s" % pire)
	assert_lt(pire[0], 0.2, pire[1])


## Une cloche qui part, une plaque ou le montant ne passe jamais sur un visage, de la première cloche au bilan.
func test_ni_cloche_ni_texte_sur_un_visage() -> void:
	for n: int in range(3, 9):
		_attabler(n)
		var verdict: Dictionary = _verdict(n, ["j2", "j3"], ["j1"])
		var pires: Dictionary = {"cloche": 0.0, "plaque": 0.0, "montant": 0.0}
		var ou: Dictionary = {}
		for mode: String in ["revelation", "bilan"]:
			var s: ScenePomme = _envoyer(_revelation(1, n, verdict) if mode == "revelation" else _vue("bilan", 2, n, {"verdict": verdict}))
			_avancer(s, _duree_revelation(n) - 0.05 if mode == "revelation" else 4.0, func() -> void:
				var plaques: Array = s._textes.plaques().filter(func(p: Dictionary) -> bool: return float(p["alpha"]) > 0.6)
				for c: Convive in s.convives:
					if s.focus > 0.15 and not s.concernes.has(c.id):
						continue
					var visage: Rect2 = _yeux(s, c)
					var gene: Dictionary = {}
					for p: Dictionary in plaques:
						gene["plaque"] = maxf(gene.get("plaque", 0.0), (p["rect"] as Rect2).intersection(visage).get_area())
					if mode == "revelation" and s.focus < 0.1:
						gene["montant"] = s._textes.cadre_coffre().intersection(visage).get_area()
					var b: BrasPomme = s._bras[c.id]
					if s.est_leve(c.id) and b._cloche.visible and b._cloche.scale.x > 0.3:
						var q: Vector2 = s._textes._vers_ecran(b._cloche.global_position + Vector3(0, 0.3, 0))
						var g: float = absf(s._textes._vers_ecran(b._cloche.global_position + Vector3(0, 0.3, 0) + s._camera.global_basis.x * 0.5 * b._cloche.scale.x).x - q.x)
						gene["cloche"] = Rect2(q - Vector2(g, g), Vector2(g, g) * 2.0).intersection(visage).get_area()
					for quoi: String in gene:
						if gene[quoi] / visage.get_area() > pires[quoi]:
							pires[quoi] = gene[quoi] / visage.get_area()
							ou[quoi] = "%s, %s à %.2f s" % [c.id, mode, s.t])
		gut.p("SUR UN VISAGE à %d : %s %s" % [n, pires, ou])
		for quoi: String in pires:
			assert_lt(pires[quoi], 0.35, "%d joueurs, %s : %s" % [n, quoi, ou.get(quoi, "")])
		_fermer()


## Les yeux d’un joueur, en pixels.
func _yeux(s: ScenePomme, c: Convive) -> Rect2:
	return _boite(s, [Vector3(-0.42, 0.66, 0), Vector3(0.42, 1.24, 0)].map(func(v: Vector3) -> Vector3: return c.global_position + v * c.pion._echelle_base))


## En vue large, une plaque reste à côté du visage, même avec un nom très long et une coche.
func test_les_plaques_a_cote_des_visages() -> void:
	var pire: Array = [0.0, ""]
	for n: int in range(3, 9):
		_attabler(n)
		var s: ScenePomme = _envoyer(_vue("choix", 1, n, {"ontChoisi": _ids(n)}))
		_avancer(s, 2.0)
		for p: Dictionary in s._textes.plaques():
			for c: Convive in s.convives:
				var yeux: Rect2 = _yeux(s, c)
				var part: float = (p["rect"] as Rect2).intersection(yeux).get_area() / yeux.get_area()
				if part > pire[0]:
					pire = [part, "%d joueurs : la plaque de %s sur %s" % [n, (p["convive"] as Convive).id, c.id]]
		_fermer()
	gut.p("PLAQUE la plus gênante : %.2f, %s" % pire)
	assert_lt(pire[0], 0.35, pire[1])


## À l’annonce, le couvercle s’ouvre : il ne cache aucun visage, et tout le monde est à l’image.
func test_le_couvercle_ouvert_ne_cache_personne() -> void:
	var pire: Array = [0.0, ""]
	for n: int in range(3, 9):
		_attabler(n)
		var s: ScenePomme = _envoyer(_vue("annonce", 1, n, {}, 5.0))
		_avancer(s, 4.2, func() -> void:
			if s.t < 1.2:
				return
			for c: Convive in s.convives:
				var visage: Rect2 = _boite(s, [Vector3(-0.42, 0.42, 0), Vector3(0.42, 0.42, 0), Vector3(-0.42, 1.22, 0), Vector3(0.42, 1.22, 0)].map(func(v: Vector3) -> Vector3: return c.global_position + v * c.pion._echelle_base))
				if s.coffre.position.z < c.position.z:
					continue
				var couvercle: Rect2 = _boite(s, [Vector3(-1.02, 0.1, 1.45), Vector3(1.02, 0.1, 1.45), Vector3(-0.95, 0.75, 1.0), Vector3(0.95, 0.75, 1.0), Vector3(-1.0, 0.1, 0.05), Vector3(1.0, 0.1, 0.05)].map(func(v: Vector3) -> Vector3: return s.coffre._couvercle.global_transform * v))
				var part: float = couvercle.intersection(visage).get_area() / visage.get_area()
				if part > pire[0]:
					pire = [part, "%d joueurs, %s à %.2f s" % [n, c.id, s.t]])
		for c: Convive in s.convives:
			var tete: Vector2 = s._textes._vers_ecran(c.global_position + Vector3(0, 0.8 * c.pion._echelle_base, 0))
			assert_true(Rect2(60, 60, 1800, 960).has_point(tete), "%d joueurs, %s à l’image" % [n, c.id])
		_fermer()
	gut.p("COUVERCLE le plus gênant : %.2f, %s" % pire)
	assert_lt(pire[0], 0.12, pire[1])


func _boite(s: ScenePomme, points: Array) -> Rect2:
	var r: Rect2 = Rect2(s._textes._vers_ecran(points[0]), Vector2.ZERO)
	for p: Vector3 in points:
		r = r.expand(s._textes._vers_ecran(p))
	return r
