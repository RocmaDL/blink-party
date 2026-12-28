extends GutTest
## La vie au repos : les pions respirent sans quitter le sol, et leur regard suit celui qui joue.

const PION: PackedScene = preload("res://scenes/pion/Pion.tscn")


func _pion(place: Vector3 = Vector3.ZERO) -> Pion:
	var p: Pion = PION.instantiate() as Pion
	add_child_autofree(p)
	p.configurer("anneau", Color.RED)
	p.position = place
	p.set_process(false)    # le test donne le temps lui-même
	return p


func _camera() -> Camera3D:
	var c: Camera3D = Camera3D.new()
	add_child_autofree(c)
	c.look_at_from_position(Vector3(0, 12, 12), Vector3.ZERO)
	c.make_current()
	return c


func _avancer(p: Pion, secondes: float) -> void:
	for i: int in range(int(secondes * 30.0)):
		p._process(1.0 / 30.0)


func test_il_respire_a_volume_constant_les_pieds_au_sol() -> void:
	_camera()
	var p: Pion = _pion()
	var hauteurs: Array[float] = []
	for i: int in range(90):
		p._process(1.0 / 30.0)
		var s: Vector3 = p._souffle.scale
		hauteurs.append(s.y)
		assert_almost_eq(s.x * s.y * s.z, 1.0, 0.0001)
	assert_eq(p._souffle.position, Vector3.ZERO)
	assert_gt(hauteurs.max() - hauteurs.min(), 0.02, "on doit voir le souffle")
	assert_lt(hauteurs.max(), 1.0 + Pion.SOUFFLE_ATTENTE, "sans gonfler comme un ballon")


func test_l_attente_se_voit_puis_s_arrete() -> void:
	_camera()
	var p: Pion = _pion()
	p.attente(true, 2.0)
	_avancer(p, 1.0)
	assert_almost_eq(p._attend, 1.0, 0.001)
	_avancer(p, 2.0)
	assert_almost_eq(p._attend, 0.0, 0.001)
	assert_almost_eq(p._souffle.rotation.z, 0.0, 0.001)
	p.attente(true)
	_avancer(p, 8.0)
	assert_almost_eq(p._attend, 1.0, 0.001, "sans durée, il attend aussi longtemps qu’il faut")
	p.parcourir([Vector3(1, 0, 0)] as Array[Vector3])
	_avancer(p, 1.0)
	assert_almost_eq(p._attend, 0.0, 0.001, "il ne se balance plus une fois parti")


func test_le_regard_va_vers_celui_qui_joue() -> void:
	_camera()
	var gauche: Pion = _pion(Vector3(-6, 0, 0))
	var droite: Pion = _pion(Vector3(6, 0, 0))
	gauche.regarder(droite)
	droite.regarder(droite)
	_avancer(gauche, 1.5)
	_avancer(droite, 1.5)
	assert_gt(gauche._pupilles[0].position.x, 0.02, "vers la droite")
	assert_almost_eq(droite._pupilles[0].position.length(), 0.0, 0.0001, "lui regarde le salon")
	for pupille: Node3D in gauche._pupilles:
		assert_between(pupille.position.x, 0.0, Pion.COURSE_REGARD.x, "la pupille reste dans l’œil")
	gauche.regarder(null)
	_avancer(gauche, 1.5)
	assert_almost_eq(gauche._pupilles[0].position.length(), 0.0, 0.001)


func test_une_cible_disparue_ne_casse_rien() -> void:
	_camera()
	var p: Pion = _pion()
	var cible: Node3D = Node3D.new()
	add_child(cible)
	p.regarder(cible)
	_avancer(p, 0.2)
	cible.free()
	_avancer(p, 1.0)
	assert_almost_eq(p._regard.length(), 0.0, 0.01)


func test_dans_un_lieu_a_part_il_garde_son_angle() -> void:
	_camera()
	var p: Pion = _pion()
	p.rotation.y = 2.0
	p.fige = true
	_avancer(p, 1.0)
	assert_almost_eq(p.rotation.y, 2.0, 0.0001)
	p.fige = false
	_avancer(p, 2.0)
	assert_almost_eq(p.rotation.y, 0.0, 0.01, "sur le plateau, il se tourne vers le salon")
