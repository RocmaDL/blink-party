extends GutTest
## Ce qui se prépare après la construction disparaît, et ne casse rien si le plateau s’en va pendant l’attente.


func _racine() -> Node3D:
	var racine: Node3D = Node3D.new()
	var camera: Camera3D = Camera3D.new()
	racine.add_child(camera)
	add_child_autofree(racine)
	camera.make_current()
	return racine


func test_les_matieres_rares_ne_laissent_rien() -> void:
	var racine: Node3D = _racine()
	var avant: int = racine.get_child_count()
	await Prechauffage.matieres_rares(racine)
	await get_tree().process_frame
	assert_eq(racine.get_child_count(), avant, "les maillages d’essai sont retirés")


func test_le_plateau_peut_disparaitre_pendant_l_attente() -> void:
	var racine: Node3D = Node3D.new()
	add_child(racine)
	Prechauffage.matieres_rares(racine)
	racine.queue_free()
	await get_tree().create_timer(Prechauffage.PAUSE_S * 2.0).timeout
	assert_false(is_instance_valid(racine), "la préparation s’arrête sans erreur")
