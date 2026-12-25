extends GutTest
## « Tout pour ma pomme » jouée par Godot : le secret des cloches, le déroulé, les duos, la télé rechargée, les textes, le budget.

const SCENE_PLATEAU: String = "res://scenes/plateau/Plateau.tscn"
const NOMS: Array[String] = ["Maximilienne", "Bartholoméo", "Wolfgang-Wil", "Commandant M", "Marie-Hélène", "Mamadou-Wam", "Gwendolyne M", "Wwwwwwmmmmmm"]
const PAS: float = 1.0 / 20.0

var plateau: Plateau
var _ecran: SubViewport
var heure: float = 1000000.0


func before_all() -> void:
	_ecran = SubViewport.new()
	_ecran.size = Vector2i(1920, 1080)
	add_child(_ecran)
	plateau = (load(SCENE_PLATEAU) as PackedScene).instantiate() as Plateau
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


## Les duos ne sont jamais voisins : 1 avec 5, 2 avec 6… Un compte impair finit par un trio.
func _groupes(n: int, duo: bool) -> Array:
	if not duo:
		return [{"membres": _ids(n), "coffre": n * 10}]
	var res: Array = []
	var moitie: int = n / 2
	for k: int in range(moitie):
		res.append({"membres": ["j%d" % (k + 1), "j%d" % (k + 1 + moitie)], "coffre": 20})
	if n % 2 == 1:
		(res[-1]["membres"] as Array).append("j%d" % n)
		res[-1]["coffre"] = 30
	return res


## `rafleurs` : ceux qui raflent. Les gains suivent les règles, sans les promesses.
func _verdicts(groupes: Array, rafleurs: Array, promesse: String = "partage") -> Array:
	return groupes.map(func(g: Dictionary) -> Dictionary:
		var r: Array = (g["membres"] as Array).filter(func(id: String) -> bool: return rafleurs.has(id))
		var issue: String = "partage" if r.is_empty() else ("rafle" if r.size() == 1 else "bagarre")
		var sages: int = (g["membres"] as Array).size() - r.size()
		return {"membres": g["membres"], "coffre": g["coffre"], "issue": issue, "reste": int(g["coffre"]) / 2 if issue == "bagarre" else 0,
			"devoiles": (g["membres"] as Array).map(func(id: String) -> Dictionary:
				var rafle: bool = r.has(id)
				var gain: int = (int(g["coffre"]) if issue == "rafle" else 0) if rafle else {"partage": int(g["coffre"]) / maxi(sages, 1), "rafle": 0, "bagarre": int(g["coffre"]) / 2 / maxi(sages, 1)}[issue]
				return {"joueurId": id, "choix": "rafle" if rafle else "partage", "promesse": promesse, "tenue": not rafle if promesse == "partage" else rafle, "gain": gain})})


func _vue(mode: String, coup: int, n: int, duo: bool = false, plus: Dictionary = {}, duree: float = 5.0) -> Dictionary:
	var gs: Array = _groupes(n, duo)
	var v: Dictionary = {"etape": "jeu", "mode": mode, "manche": {"numero": 2, "titre": "Dernier coffre", "format": "duo" if duo else "table", "coup": "double", "derniere": false}, "coup": coup,
		"joueurs": _ids(n).map(func(id: String) -> Dictionary: return {"joueurId": id, "pieces": 128, "rafles": 1, "mensonges": 0}),
		"groupes": gs, "cagnotte": 0, "promesses": _ids(n).map(func(id: String) -> Dictionary: return {"joueurId": id, "promesse": "partage"}), "fuite": null, "verdicts": [],
		"ontChoisi": [], "primes": {"partage": 31, "rafle": 2}, "phrase": "Les plus gentils sont peut-être les pires, regardez-les bien.", "finA": heure + duree * 1000.0, "dureeMs": duree * 1000.0}
	v.merge(plus, true)
	return v


func _duree_revelation(n: int) -> float:
	return RegiePomme.PREMIERE + RegiePomme.ECART * (n - 1) + RegiePomme.FIN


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
			if c.en_trajet():
				c._tween.custom_step(PAS)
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

## Tout ce que la télé montre d’un joueur, des coffres, de la caméra et des textes, sous forme de nombres et de mots.
func _photo(s: ScenePomme) -> Array:
	var res: Array = [s._camera.transform, s.focus, s.concernes.duplicate(), s._textes.consigne(), s.phrase(), s._textes.parjure().size()]
	for c: Convive in s.convives:
		var b: BrasPomme = s._bras[c.id]
		res.append([c.id, s._textes.dessous(c), b.visible, b._cloche.transform, b._cloche.visible, b._part.visible, b._bras.visible, c.position, s.rafles_de(c.id), s.pieces_de(c.id)])
		res.append(Array(Convive.HUMEURS).map(func(h: String) -> float: return c.get(h)))
		res.append((c.regard as Convive).id if c.regard is Convive else (s._bras.values().find(c.regard) if c.regard is BrasPomme else s.coffres.find(c.regard)))
	for k: CoffrePomme in s.coffres:
		res.append([k.ouverture, k.tremble, k.ecrase, k.plein, k.visible, k.position, k.regard])
	return res


## Deux révélations où un seul joueur a choisi autrement : jusqu’à ce que SA cloche se lève, la télé montre la même chose.
func test_aucun_choix_ne_se_devine_avant_sa_cloche() -> void:
	for cas: Array in [[3, false], [8, false], [8, true], [5, true]]:
		var n: int = cas[0]
		var gs: Array = _groupes(n, cas[1])
		var duree: float = _duree_revelation(n)
		var rang: int = 0
		for g: Dictionary in gs:
			for id: String in g["membres"]:
				var suites: Array = []
				for rafleurs: Array in [["j2"], ["j2", id] if id != "j2" else []]:
					heure = 1000000.0
					_attabler(n)
					var s: ScenePomme = _envoyer(_vue("choix", 1, n, cas[1]))
					s._t_scene = 0.0
					_avancer(s, 0.5)
					s = _envoyer(_vue("revelation", 2, n, cas[1], {"verdicts": _verdicts(gs, rafleurs)}, duree))
					var images: Array = []
					_avancer(s, RegiePomme.levee(rang, n, duree) - PAS, func() -> void: images.append(_photo(s)))
					suites.append(images)
					_fermer()
				assert_eq(suites[0].hash(), suites[1].hash(), "%d joueurs, %s, %s" % [n, "duos" if cas[1] else "table", id])
				rang += 1


func test_les_vues_d_avant_ne_montrent_que_des_cloches() -> void:
	_attabler(4)
	var s: ScenePomme = _envoyer(_vue("choix", 1, 4, false, {"ontChoisi": ["j1"]}))
	_avancer(s, 2.0)
	for c: Convive in s.convives:
		var b: BrasPomme = s._bras[c.id]
		assert_true(b._cloche.visible and not b._part.visible and not b._bras.visible, c.id)
	assert_true(s.a_choisi("j1"))
	assert_false(s.a_choisi("j2"))


# ---------------------------------------------------------------- le déroulé

func test_la_revelation_suit_le_rythme_du_serveur() -> void:
	assert_almost_eq(RegiePomme.levee(0, 3, 5.9), 1.8, 0.001)
	assert_almost_eq(RegiePomme.levee(2, 3, 5.9), 4.2, 0.001)
	assert_almost_eq(RegiePomme.levee(7, 8, 11.9), 10.2, 0.001)


func test_un_seul_rafle_et_prend_tout() -> void:
	_attabler(3)
	var gs: Array = _groupes(3, false)
	var s: ScenePomme = _envoyer(_vue("revelation", 1, 3, false, {"verdicts": _verdicts(gs, ["j3"])}, 5.9))
	_avancer(s, 2.4)
	assert_true(s.est_leve("j1"))
	assert_true((s._bras["j1"] as BrasPomme)._part.visible, "il partage : une assiette")
	assert_false(s.est_leve("j3"))
	_avancer(s, 2.2)    # 4,6 s : la main est au coffre
	var b: BrasPomme = s._bras["j3"]
	assert_true(b._bras.visible and not b._part.visible)
	var bout: Vector3 = b._main.global_position + b._main.global_basis.z.normalized() * BrasPomme.LONGUEUR_MAIN
	assert_lt(bout.distance_to(s.coffres[0].prise(b.global_position)), 0.15, "la main touche le coffre")
	assert_lt(bout.distance_to(s.coffres[0].milieu()), 1.35)
	assert_eq(s.pieces_de("j3"), 128, "les comptes attendent le bilan")
	_avancer(s, 0.1)
	assert_eq(s._textes.parjure().get("id", ""), "j3", "il avait promis de partager")
	_avancer(s, 0.4)
	assert_gt(s.coffres[0].ouverture, 0.9)
	assert_eq(s.rafles_de("j3"), 2, "du chocolat en plus autour de la bouche")
	assert_string_contains(s._textes.consigne(), "rafle 30 pièces")
	s = _envoyer(_vue("bilan", 2, 3, false, {"verdicts": _verdicts(gs, ["j3"])}))
	_avancer(s, 0.2)
	assert_eq(s.pieces_de("j3"), 98, "le compte monte du gain")
	_avancer(s, 2.0)
	assert_eq(s.pieces_de("j3"), 128)
	assert_eq(s.coffres[0].plein, 0)


func test_a_plusieurs_ils_se_cognent() -> void:
	_attabler(4)
	var s: ScenePomme = _envoyer(_vue("revelation", 1, 4, false, {"verdicts": _verdicts(_groupes(4, false), ["j1", "j4"])}, _duree_revelation(4)))
	_avancer(s, RegiePomme.levee(3, 4, _duree_revelation(4)) + 0.9)
	assert_eq(s._textes.consigne(), "Les mains se cognent, l’assiette ramasse")
	assert_gt(s.convives[0].dents, 0.5)
	assert_gt(s.convives[1].bouche, 0.5, "qui partage en rit")


func test_en_duos_on_s_assoit_par_paires_puis_on_revient() -> void:
	_attabler(8)
	var s: ScenePomme = _envoyer(_vue("annonce", 1, 8, false))
	_avancer(s, 1.0)
	assert_eq(s._places(), _ids(8))
	s = _envoyer(_vue("annonce", 2, 8, true))
	assert_true(s.convives[4].en_trajet(), "tout le monde change de chaise d’un bond")
	_avancer(s, 2.0)
	assert_eq(s._places(), ["j1", "j5", "j2", "j6", "j3", "j7", "j4", "j8"])
	for k: int in range(8):
		var c: Convive = s.convives[k]
		assert_almost_eq(c.position, RegieRoulette.place(c.indice, 8), Vector3.ONE * 0.05, c.id)
		assert_almost_eq((s._lieu.assiettes[k] as Node3D).position.x, c.position.x, 0.05, "l’assiette de sa couleur suit")
	assert_eq(s.coffres.filter(func(c: CoffrePomme) -> bool: return c.visible).size(), 4)
	for a: int in range(4):
		for b: int in range(a):
			assert_gt(s.coffres[a].position.distance_to(s.coffres[b].position), 1.75, "deux coffres ne se touchent pas")
	s = _envoyer(_vue("annonce", 3, 8, false))
	_avancer(s, 2.0)
	assert_eq(s._places(), _ids(8))
	assert_eq(s.coffres.filter(func(c: CoffrePomme) -> bool: return c.visible).size(), 1)


func test_tele_rechargee_au_milieu_d_une_revelation() -> void:
	_attabler(8)
	var v: Dictionary = _vue("revelation", 4, 8, true, {"verdicts": _verdicts(_groupes(8, true), ["j2", "j3", "j7"])}, 11.9)
	heure += 6000.0
	var s: ScenePomme = _envoyer(v)
	assert_almost_eq(s.t, 6.0, 0.01)
	assert_eq(s._places(), ["j1", "j5", "j2", "j6", "j3", "j7", "j4", "j8"], "déjà assis par paires, sans sauter")
	assert_false(s.convives[4].en_trajet())
	_avancer(s, 0.1)
	assert_true(s.est_leve("j2") and not s.est_leve("j4"))
	var avant: float = s.t
	_envoyer(v)
	assert_almost_eq(s.t, avant, 0.01, "une vue répétée ne rejoue rien")


func test_en_pause_rien_ne_bouge() -> void:
	_attabler(3)
	var v: Dictionary = _vue("parole", 2, 3)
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
	var s: ScenePomme = _envoyer(_vue("parole", 1, 8, true))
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
	var s: ScenePomme = _envoyer(_vue("parole", 2, 3))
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
	_envoyer(_vue("parole", 2, 3))
	ScenePomme.recevoir(plateau, {"id": "roulette-a-tartes", "vue": {}})
	assert_null(ScenePomme.en_cours(get_tree()))


# ---------------------------------------------------------------- à l’image

## Chaque cloche qui se lève, son joueur et le coffre sont entiers à l’image, sans rien de gros devant.
func test_chaque_cloche_se_voit() -> void:
	var pire: Array = [0.0, ""]
	for n: int in range(3, 9):
		for i: int in range(n):
			var genes: Array[Vector4] = []
			for k: int in range(n):
				if k != i:
					genes.append(RegiePomme.boule_pion(k, n))
			var sujets: Array[Vector4] = [RegiePomme.boule_pion(i, n), RegiePomme.boule_cloche(i, n), RegiePomme.boule_coffre(Vector3(0, RegiePomme.HAUT_PLATEAU, 0), 1.0)]
			var note: float = RegiePomme.noter(RegiePomme.vue_cloche(i, n), sujets, genes)
			if note < pire[0]:
				pire = [note, "table, %d joueurs, place %d" % [n, i]]
			assert_gt(note, -1.3, "table, %d joueurs, place %d" % [n, i])
		if n < 4:
			continue
		var debut: int = 0
		for g: Dictionary in _groupes(n, true):
			var nombre: int = (g["membres"] as Array).size()
			var genes: Array[Vector4] = []
			var sujets: Array[Vector4] = [RegiePomme.boule_coffre(RegiePomme.place_coffre(debut, nombre, n, false), RegiePomme.ECHELLE_DUO)]
			for k: int in range(n):
				if k >= debut and k < debut + nombre:
					sujets.append(RegiePomme.boule_pion(k, n))
					sujets.append(RegiePomme.boule_cloche(k, n))
				else:
					genes.append(RegiePomme.boule_pion(k, n))
			var note: float = RegiePomme.noter(RegiePomme.vue_groupe(debut, nombre, n), sujets, genes)
			if note < pire[0]:
				pire = [note, "duo, %d joueurs, place %d" % [n, debut]]
			assert_gt(note, -2.6, "duo, %d joueurs, places %d à %d" % [n, debut, debut + nombre - 1])
			debut += nombre
	gut.p("pire point de vue : %.2f, %s" % pire)
	RegiePomme.oublier()


func test_les_textes_restent_a_l_ecran_sans_se_toucher() -> void:
	var zone: Rect2 = Rect2(ZoneEcran.MARGE_X - 1.0, ZoneEcran.MARGE_HAUT - 1.0, 1920.0 - 2.0 * ZoneEcran.MARGE_X + 2.0, 1080.0 - ZoneEcran.MARGE_HAUT - ZoneEcran.MARGE_BAS + 2.0)
	for n: int in [3, 5, 8]:
		_attabler(n)
		for mode: String in ["parole", "choix", "bilan"]:
			var gs: Array = _groupes(n, false)
			var s: ScenePomme = _envoyer(_vue(mode, 5, n, false, {"ontChoisi": _ids(n), "verdicts": _verdicts(gs, ["j2"]) if mode == "bilan" else []}))
			_avancer(s, 2.0)
			var ps: Array[Dictionary] = s._textes.plaques()
			assert_eq(ps.size(), n, mode)
			for a: int in range(ps.size()):
				assert_true(zone.encloses(ps[a]["rect"]), "%s à %d : %s" % [mode, n, ps[a]["rect"]])
				for b: int in range(a):
					var commun: Rect2 = (ps[a]["rect"] as Rect2).intersection(ps[b]["rect"])
					assert_lt(minf(commun.size.x, commun.size.y), 12.0, "%s à %d : %s et %s" % [mode, n, ps[a]["convive"].pseudo, ps[b]["convive"].pseudo])
			assert_lt(s._textes._large(s._textes.consigne(), s._textes._titre, TextesPomme.TAILLE_CONSIGNE), 1500.0)
			if mode == "parole":
				s.t = 6.0
				assert_eq(s._textes.consigne(), "Partage promis et tenu\u00A0: 31 pièces de plus")
				assert_lt(s._textes._large(s._textes.consigne(), s._textes._titre, TextesPomme.TAILLE_CONSIGNE), 1500.0)
			_fermer()


func test_les_etiquettes_du_haut_ne_se_touchent_pas() -> void:
	for n: int in [3, 8]:
		_attabler(n)
		for mode: String in ["annonce", "parole", "choix"]:
			var s: ScenePomme = _envoyer(_vue(mode, 3, n, false, {}, 5.0))
			var pire: float = INF
			for i: int in range(24):
				_avancer(s, 0.2)
				if mode == "annonce" and s._textes.visible_montant() > 0.01:
					assert_eq(s._textes.special(), "", "le grand nombre est seul : la consigne dit déjà le coup")
					pire = minf(pire, s._textes.cadre_montant().position.x - s._textes.bord_pastilles())
					assert_lt(s._textes.cadre_montant().end.x, s._textes.ecran().x - ZoneEcran.MARGE_X)
			if mode == "annonce":
				assert_between(pire, 27.9, 900.0, "« Dernier coffre » ne touche pas le grand nombre, à %d" % n)
			else:
				assert_eq(s._textes.special(), "Coffre double", mode)
			_fermer()


func test_a_huit_la_scene_tient_dans_le_budget() -> void:
	_attabler(8)
	var pire: Dictionary = {"triangles": 0}
	for cas: Array in [[false, _ids(8)], [true, _ids(8)]]:
		var s: ScenePomme = _envoyer(_vue("revelation", 3, 8, cas[0], {"verdicts": _verdicts(_groupes(8, cas[0]), cas[1])}, 11.9))
		var pas: Array = [0]
		_avancer(s, 11.8, func() -> void:    # toute la révélation, quatre fois par seconde : la pire image, où qu’elle soit
			pas[0] += 1
			if pas[0] % 5 != 0:
				return
			var m: Dictionary = Budget.compter(s._racine)
			if m["triangles"] > pire["triangles"]:
				pire.merge(m, true)
				pire["instant"] = "%s à %.2f s" % ["duos" if cas[0] else "table", s.t])
		_fermer()
	gut.p("Pomme à huit, pire image : %s" % [pire])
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
		for duo: bool in [false, true]:
			if duo and n < 4:
				continue
			var s: ScenePomme = _envoyer(_vue("choix", 1, n, duo))
			_avancer(s, 2.5)
			var c: Transform3D = s._camera.global_transform
			c.origin -= s._racine.global_position
			for i: int in range(n):
				var visage: Vector4 = RegiePomme._disque(c, RegiePomme.boule_pion(i, n))
				var cloche: Vector4 = RegiePomme._disque(c, RegiePomme.boule_cloche(i, n))
				var devant: Dictionary = {}
				for k: int in range(n):
					var pion: Vector4 = RegiePomme._disque(c, RegiePomme.boule_pion(k, n))
					devant["la cloche %d sous le pion %d" % [i, k]] = RegiePomme._cache(pion, cloche)
					devant["le visage %d sous la cloche %d" % [i, k]] = RegiePomme._cache(RegiePomme._disque(c, RegiePomme.boule_cloche(k, n)), visage)
					if k != i:
						devant["le visage %d sous le pion %d" % [i, k]] = RegiePomme._cache(pion, visage)
				for q: CoffrePomme in s.coffres:
					if q.visible:
						devant["le visage %d sous un coffre" % i] = RegiePomme._cache(RegiePomme._disque(c, RegiePomme.boule_coffre(q.position, q.taille)), visage)
				for quoi: String in devant:
					if devant[quoi] > pire[0]:
						pire = [devant[quoi], "%d joueurs, %s : %s" % [n, "duos" if duo else "table", quoi]]
			_fermer()
	gut.p("le plus caché : %.2f, %s" % pire)
	assert_lt(pire[0], 0.2, pire[1])


## Une cloche qui part, un tampon ou un bruit ne passe jamais sur le visage d’un joueur dont on parle.
func test_ni_cloche_ni_texte_sur_un_visage() -> void:
	for cas: Array in [[3, false], [5, false], [8, false], [8, true], [5, true]]:
		var n: int = cas[0]
		_attabler(n)
		var s: ScenePomme = _envoyer(_vue("revelation", 1, n, cas[1], {"verdicts": _verdicts(_groupes(n, cas[1]), ["j2", "j3", "j%d" % n])}, _duree_revelation(n)))
		var pires: Dictionary = {"cloche": 0.0, "tampon": 0.0, "bruit": 0.0, "plaque": 0.0}
		var ou: Dictionary = {}
		var bord: Array = [9999.0]
		_avancer(s, _duree_revelation(n), func() -> void:
			var visages: Array[Rect2] = []
			for id: String in s.concernes:
				var c: Convive = s.convive(id)
				var p: Vector2 = s._textes._vers_ecran(c.global_position + Vector3(0, 0.95 * c.pion._echelle_base, 0))    # les yeux
				var r: float = absf(s._textes._vers_ecran(c.global_position + Vector3(0, 0.95 * c.pion._echelle_base, 0) + s._camera.global_basis.x * 0.42 * c.pion._echelle_base).x - p.x)
				visages.append(Rect2(p - Vector2(r, r * 0.7), Vector2(r * 2.0, r * 1.4)))
				var b: BrasPomme = s._bras[id]
				if s.est_leve(id) and b._cloche.visible and b._cloche.scale.x > 0.3:
					var q: Vector2 = s._textes._vers_ecran(b._cloche.global_position + Vector3(0, 0.3, 0))
					var g: float = absf(s._textes._vers_ecran(b._cloche.global_position + Vector3(0, 0.3, 0) + s._camera.global_basis.x * 0.5 * b._cloche.scale.x).x - q.x)
					var part: float = Rect2(q - Vector2(g, g), Vector2(g, g) * 2.0).intersection(visages[-1]).get_area() / visages[-1].get_area()
					if part > pires["cloche"]:
						pires["cloche"] = part
						ou["cloche"] = "%s à %.2f s" % [id, s.t]
			var plaques: Array = s._textes.plaques().filter(func(p: Dictionary) -> bool: return float(p["alpha"]) > 0.6 and s.concernes.has((p["convive"] as Convive).id)).map(func(p: Dictionary) -> Array: return ["plaque", p["rect"]])
			var g: Dictionary = s._textes._groupe_montre()
			if not g.is_empty() and s.t - float(g["reponse"]) <= 1.0:    # les quatre coins du bruit tel qu’il est dessiné, penché, contour et rebond compris
				var age: float = s.t - float(g["reponse"])
				var echelle: float = maxf(1.0 + 1.1 * exp(-9.0 * age) * cos(age * 20.0) - exp(-26.0 * age), 0.05)
				var demi: Vector2 = Vector2(s._textes._large(TextesPomme.BRUITS[g["issue"]], s._textes._chiffre, TextesPomme.TAILLE_BRUIT) * 0.5 + 15.0, 58.0) * echelle
				for coin: Vector2 in [Vector2(-1, -1), Vector2(1, -1), Vector2(1, 1), Vector2(-1, 1)]:
					var x: float = s._textes._place_bruit().x + (coin * demi).rotated(deg_to_rad(-6.0)).x
					bord[0] = minf(bord[0], minf(x, s._textes.ecran().x - x))
			for quoi: Array in [["tampon", s._textes.cadre_tampon()], ["bruit", s._textes.cadre_bruit()]] + plaques:
				for v: Rect2 in visages:
					var part: float = (quoi[1] as Rect2).intersection(v).get_area() / v.get_area()
					if part > pires[quoi[0]]:
						pires[quoi[0]] = part
						ou[quoi[0]] = "%.2f s" % s.t)
		gut.p("SUR UN VISAGE %d %s : %s %s" % [n, "duos" if cas[1] else "table", pires, ou])
		gut.p("BRUIT au plus près du bord : %.0f px" % bord[0])
		assert_gte(bord[0], ZoneEcran.MARGE_X - 1.0, "le bruit reste dans la zone sûre, %d joueurs" % n)
		for quoi: String in pires:
			assert_lt(pires[quoi], 0.35, "%d joueurs, %s : %s, %s" % [n, "duos" if cas[1] else "table", quoi, ou.get(quoi, "")])
		_fermer()


## En vue large, une plaque reste à côté du visage, même avec un nom très long et une coche.
func test_les_plaques_a_cote_des_visages() -> void:
	var pire: Array = [0.0, ""]
	for n: int in range(3, 9):
		_attabler(n)
		for cas: Array in [["choix", {"ontChoisi": _ids(n)}], ["parole", {}], ["bilan", {"verdicts": _verdicts(_groupes(n, false), ["j2"])}]]:
			var s: ScenePomme = _envoyer(_vue(cas[0], 1, n, false, cas[1]))
			_avancer(s, 2.0)
			for p: Dictionary in s._textes.plaques():
				for c: Convive in s.convives:
					var yeux: Rect2 = _boite(s, [Vector3(-0.42, 0.66, 0), Vector3(0.42, 1.24, 0)].map(func(v: Vector3) -> Vector3: return c.global_position + v * c.pion._echelle_base))
					var part: float = (p["rect"] as Rect2).intersection(yeux).get_area() / yeux.get_area()
					if part > pire[0]:
						pire = [part, "%d joueurs, %s : la plaque de %s sur %s" % [n, cas[0], (p["convive"] as Convive).id, c.id]]
		_fermer()
	gut.p("PLAQUE la plus gênante : %.2f, %s" % pire)
	assert_lt(pire[0], 0.35, pire[1])


func test_les_duos_ont_leur_part_de_table() -> void:
	_attabler(8)
	var s: ScenePomme = _envoyer(_vue("parole", 1, 8, true))
	_avancer(s, 0.5)
	assert_eq(s._secteurs.size(), 4)
	assert_gt((s._secteurs[3].get_surface_override_material(0) as StandardMaterial3D).albedo_color.a, 0.4)
	s = _envoyer(_vue("parole", 2, 8, false))
	_avancer(s, 0.2)
	assert_eq(s._secteurs.size(), 0, "à un seul coffre, toute la table joue ensemble")
	assert_lt(_corail(s._racine), 1, "plus de flèche sur le plateau tournant")


## Triangles corail du plateau tournant, là où la roulette pose sa flèche.
func _corail(racine: Node) -> int:
	var combien: int = 0
	for mi: MeshInstance3D in racine.find_children("roulette_anneau*", "MeshInstance3D", true, false):
		for k: int in range(mi.mesh.get_surface_count()):
			var tab: Array = mi.mesh.surface_get_arrays(k)
			for i: int in tab[Mesh.ARRAY_INDEX]:
				var p: Vector3 = tab[Mesh.ARRAY_VERTEX][i]
				combien += int(absf(p.x) < 0.3 and p.z > 1.2 and p.z < 1.55 and p.y > 0.165)
	return combien


## À l’annonce, les couvercles s’ouvrent : ils ne cachent aucun visage, et le nombre de pièces ne couvre aucune plaque.
func test_les_couvercles_ouverts_ne_cachent_personne() -> void:
	var pire: Array = [0.0, ""]
	for n: int in range(3, 9):
		for duo: bool in [false, true]:
			if duo and n < 4:
				continue
			_attabler(n)
			var s: ScenePomme = _envoyer(_vue("annonce", 1, n, duo, {}, 5.0))
			_avancer(s, 4.2, func() -> void:
				for c: Convive in s.convives:
					if c.en_trajet() or s.t < 1.4:
						continue
					var visage: Rect2 = _boite(s, [Vector3(-0.42, 0.42, 0), Vector3(0.42, 0.42, 0), Vector3(-0.42, 1.22, 0), Vector3(0.42, 1.22, 0)].map(func(v: Vector3) -> Vector3: return c.global_position + v * c.pion._echelle_base))
					for q: CoffrePomme in s.coffres:
						if not q.visible or q.position.z < c.position.z:
							continue
						var couvercle: Rect2 = _boite(s, [Vector3(-1.02, 0.1, 1.45), Vector3(1.02, 0.1, 1.45), Vector3(-0.95, 0.75, 1.0), Vector3(0.95, 0.75, 1.0), Vector3(-1.0, 0.1, 0.05), Vector3(1.0, 0.1, 0.05)].map(func(v: Vector3) -> Vector3: return q._couvercle.global_transform * v))
						var part: float = couvercle.intersection(visage).get_area() / visage.get_area()
						if part > pire[0]:
							pire = [part, "%d joueurs, %s, %s à %.2f s" % [n, "duos" if duo else "table", c.id, s.t]]
				if s.t > 1.4:
					for p: Dictionary in s._textes.plaques():
						if float(p["alpha"]) > 0.05 and (p["rect"] as Rect2).position.y < ZoneEcran.MARGE_HAUT + 134.0:
							fail_test("plaque sous le nombre de pièces, %d joueurs" % n))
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
