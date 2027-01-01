extends GutTest
## L’ordre de passage montre des faces de dé, jamais la valeur en chiffres.

const LONGS: Array[String] = ["Maximilienne", "Bartholomé W", "Anne-Sophie M", "Christophe M", "Wolfgang MMM", "Marie-Hélène", "Jean-Baptiste", "Gwendolinette", "Marie-Sophie", "Commandant M"]

var _p: Plateau
var _demo: DemoPartie


func before_all() -> void:
	var vue: SubViewport = SubViewport.new()
	vue.size = Vector2i(ZoneEcran.TAILLE_REF)
	vue.own_world_3d = true
	add_child(vue)
	_p = Plateau.new()
	_p.id_plateau = "potager-saturne"
	vue.add_child(_p)
	if not _p.complet:
		await wait_for_signal(_p.construit, 120.0)
	if _p.demo != null:
		_p.demo.free()
		_p.demo = null


func after_all() -> void:
	_p.get_parent().free()
	Engine.time_scale = 1.0


func _jouer(n: int, valeurs_de: Callable, egalite: bool, noms: Array[String] = []) -> Array:
	_p.partie.animateur.interrompre()
	_demo = DemoPartie.new()
	autofree(_demo)
	_demo.partie = _p.partie
	_demo.preparer(_p.donnees, n)
	for i: int in range(noms.size()):
		_demo.joueurs[i]["pseudo"] = noms[i]
	_demo.phase = "ordre_passage"
	_demo.actif = ""
	_demo.etape = ""
	_p.partie.recevoir_etat(_demo.etat_public())
	await wait_seconds(0.5)
	var ids: Array = _demo.joueurs.map(func(j: Dictionary) -> String: return str(j["id"]))
	var valeurs: Dictionary = {}
	for i: int in range(ids.size()):
		valeurs[ids[i]] = valeurs_de.call(i)
	_p.partie.animateur.jouer([_demo.ev("ordre_passage", {"valeurs": valeurs, "ordre": [] if egalite else ids})])
	Engine.time_scale = 4.0
	await wait_seconds(Rythme.duree("de") + Rythme.duree("ordre_par_joueur") * float(n) + 0.6)
	Engine.time_scale = 1.0
	return ids


func _textes(n: Node) -> String:
	var res: String = ""
	for l: Node in n.find_children("*", "Label", true, false):
		if (l as Label).is_visible_in_tree():
			res += (l as Label).text + " | "
	return res


func _faces() -> Array:
	return _p.interface._scene.find_children("Face_*", "TextureRect", true, false).filter(
		func(f: Node) -> bool: return (f as Control).is_visible_in_tree())


func test_chaque_joueur_a_sa_face_de_de_et_aucun_chiffre_de_valeur() -> void:
	await _jouer(6, func(i: int) -> int: return 6 - i, false)
	var faces: Array = _faces()
	assert_eq(faces.size(), 6)
	for i: int in range(faces.size()):
		var f: TextureRect = faces[i]
		assert_eq(f.texture.resource_path, "res://assets/pictos/de-%d.svg" % (6 - i))
		assert_eq(f.tooltip_text, "Dé\u00A0: %d" % (6 - i), "l’équivalent en texte")
	var textes: String = _textes(_p.interface._scene)
	assert_string_contains(textes, "%s commence" % _demo.joueurs[0]["pseudo"])
	assert_eq(textes.find("("), -1, "plus de « (5) » : %s" % textes)


func test_une_egalite_montre_les_des_de_chacun() -> void:
	await _jouer(3, func(i: int) -> int: return 4 if i < 2 else 1, true)
	assert_eq(_faces().size(), 3)
	assert_string_contains(_textes(_p.interface._scene), "Égalité")


func test_dix_longs_pseudos_tiennent_dans_la_zone_sure() -> void:
	await _jouer(10, func(i: int) -> int: return 1 + i % 6, false, LONGS)
	assert_eq(_faces().size(), 10)
	var cadre: Rect2 = Rect2(_p.interface._scene.position, _p.interface._scene.size)
	assert_true(Rect2(Vector2.ZERO, _p.interface.taille()).grow(-50.0).encloses(cadre), "le bandeau : %s" % cadre)
	var places: Array[Rect2] = []
	for n: Node in _p.interface._scene.find_children("Entree_*", "Control", true, false):
		var r: Rect2 = (n as Control).get_global_rect()
		assert_true(cadre.grow(1.0).encloses(r), "l’entrée %s sort du cadre %s" % [r, cadre])
		for autre: Rect2 in places:
			assert_false(autre.intersects(r), "deux entrées se chevauchent")
		places.append(r)
	for l: Node in _p.interface._scene.find_children("*", "Label", true, false):
		assert_gte((l as Label).get_theme_font_size("font_size"), 36, "rien sous 36 px")


func test_le_bandeau_suivant_n_a_plus_de_des() -> void:
	await _jouer(4, func(_i: int) -> int: return 3, false)
	_p.interface.titre_scene("Ensuite", "Une autre annonce", Color.WHITE, 5.0)
	await wait_process_frames(2)
	assert_eq(_faces().size(), 0)
