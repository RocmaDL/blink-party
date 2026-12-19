class_name QuartierPort
extends Quartier
## Port spatial : quais de ravitaillement, hangars, fusées sur leur rampe, balises
## lumineuses, plateformes d’atterrissage au-dessus du vide.


func _decorer() -> void:
	# plateformes d’atterrissage avec leur vaisseau
	var vaisseaux: Array = ["craft_cargoA", "craft_racer", "craft_speederA", "craft_speederB"]
	for i: int in range(4):
		var p: Variant = point_libre(3.0, 4.2, 0.0, 2.2)
		if p != null:
			var plat: Node3D = await poser(ESP + "platform_large.glb", p, 2.0, 0.0, 0.05)
			plat.scale = Vector3(1.9, 1.0, 1.9)
			await poser(ESP + vaisseaux[i % vaisseaux.size()] + ".glb", p, 1.05, rng.randf() * 360.0, 0.1)
	# fusées sur leur rampe, derrière
	for _i: int in range(3):
		var p: Variant = point_libre(3.4, 4.2, 4.0, 2.2)
		if p != null:
			await _fusee(p, rng.randf_range(1.3, 1.7))
	for _i: int in range(2):
		var p: Variant = point_libre(3.6, 4.2, 3.0, 2.4)
		if p != null:
			await poser(ESP + "hangar_smallA.glb", p, 1.2, 180.0 + rng.randf_range(-20.0, 20.0), -0.05)
	for _i: int in range(2):
		var p: Variant = point_libre(3.6, 4.2, 3.0, 2.4)
		if p != null:
			await poser(ESP + "hangar_roundA.glb", p, 1.2, rng.randf() * 360.0, -0.05)
	await semer(ESP + "barrels.glb", 5, 2.4, 4.2, 1.4, 0.2, true, Color.WHITE, 0.0)
	await semer(ESP + "gate_simple.glb", 4, 2.6, 3.6, 3.0, 0.1, true, Color.WHITE, 2.0)
	await semer(ESP + "pipe_ringHigh.glb", 4, 3.0, 4.2, 3.0, 0.1, true, Color.WHITE, 3.0)
	await semer(ESP + "astronautA.glb", 4, 2.2, 3.4, 2.6, 0.1, true, Color.WHITE, 1.8)
	await semer(ESP + "craterLarge.glb", 4, 2.3, 4.2, 2.6, 0.2)
	for cid: String in _cases_q:
		if donnees.type_case(cid) == "boutique":
			await station(cid)
	# balises lumineuses le long des cases
	for cid: String in _cases_q:
		if rng.randf() < 0.34:
			var d: Vector2 = AXE_VUE["port"]
			var pc: Vector3 = donnees.position_case(cid)
			await _balise(Vector2(pc.x + d.x * 2.2 + 0.0, pc.z + d.y * 2.2))


func _fusee(p: Vector2, echelle: float) -> void:
	await Tranches.ceder(self)
	var racine: Node3D = Node3D.new()
	racine.position = Vector3(p.x, terrain.hauteur_sol(p.x, p.y) - 0.05, p.y)
	racine.scale = Vector3.ONE * echelle
	racine.rotation.y = rng.randf() * TAU
	add_child(racine)
	var y: float = 0.0
	var pieces: Array = [["rocket_baseA", 1.6, Color.WHITE], ["rocket_sidesA", 1.0, Color.WHITE], ["rocket_sidesA", 1.0, Color.WHITE], ["rocket_topA", 0.8, Color.WHITE]]
	for pc: Array in pieces:
		var n: Node3D = OutilsMesh.modele_centre(ESP + str(pc[0]) + ".glb", true, 3.0, pc[2])
		n.position.y = y
		racine.add_child(n)
		y += float(pc[1])
	var ailerons: Node3D = OutilsMesh.modele_centre(ESP + "rocket_finsA.glb", true, 3.0)
	ailerons.position.y = 0.0
	racine.add_child(ailerons)


func _balise(p: Vector2) -> void:
	await Tranches.ceder(self)
	if terrain.sdf(p) > -1.0:
		return
	var y: float = terrain.hauteur_sol(p.x, p.y)
	var racine: Node3D = Node3D.new()
	racine.position = Vector3(p.x, y, p.y)
	add_child(racine)
	prim(cylindre(0.12, 1.6, 8), Color("B8BFEA"), Vector3(0, 0.8, 0), racine)
	var lampe: MeshInstance3D = MeshInstance3D.new()
	lampe.mesh = sphere(0.3)
	var m: StandardMaterial3D = StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.albedo_color = Color("FFD23F")
	lampe.material_override = m
	lampe.position = Vector3(0, 1.75, 0)
	lampe.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	racine.add_child(lampe)
