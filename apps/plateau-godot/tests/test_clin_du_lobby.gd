extends GutTest
## Le Blink du lobby cligne à chaque arrivée, puis rouvre l’œil : il ne reste jamais écrasé.

const DECOR = preload("res://scripts/lobby/decor_quai.gd")


func test_l_oeil_se_rouvre_apres_chaque_clin() -> void:
	var camera: Camera3D = Camera3D.new()
	camera.position = Vector3(0, 6, 15)
	add_child_autofree(camera)
	camera.make_current()
	var decor: Node3D = DECOR.new()
	add_child_autofree(decor)
	decor.construire(true)
	var oeil: Node3D = decor._oeil
	for tour: int in range(4):
		decor.cligner()
		var plus_bas: float = 1.0
		var debut: int = Time.get_ticks_msec()
		while Time.get_ticks_msec() - debut < 650:
			await wait_process_frames(1)
			plus_bas = minf(plus_bas, oeil.scale.y)
		assert_lt(plus_bas, 0.3, "l’œil se ferme")
		assert_almost_eq(oeil.scale.y, 1.0, 0.02, "clin %d : l’œil est rouvert" % (tour + 1))
	await wait_seconds(1.0)
	assert_almost_eq(oeil.scale.y, 1.0, 0.01, "l’œil est rouvert")
	assert_almost_eq(oeil.scale.x, 1.0, 0.01)
