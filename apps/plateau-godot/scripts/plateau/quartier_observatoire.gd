class_name QuartierObservatoire
extends Quartier
## Observatoire : coupoles d’observation, antennes, armillaires et cadrans stellaires sur
## une terrasse plus haute, cristaux de ciel.


func _decorer() -> void:
	var cristal: Color = Color(0.55, 0.6, 1.0)
	# coupoles : hangars vitrés agrandis
	for _i: int in range(3):
		var p: Variant = point_libre(3.8, 4.4, 3.0, 2.4)
		if p != null:
			var n: Node3D = await poser(ESP + "hangar_roundGlass.glb", p, 1.5, rng.randf() * 360.0, -0.05, true, Color(0.8, 0.85, 1.0))
			_lanterne(n, 0.0, 0.0)
	await semer(ESP + "satelliteDish_large.glb", 6, 2.8, 4.2, 3.4, 0.2, true, Color.WHITE, 3.2)
	await semer(ESP + "satelliteDish_detailed.glb", 4, 2.8, 4.2, 3.6, 0.2, true, Color.WHITE, 3.0)
	await semer(ESP + "machine_wireless.glb", 6, 2.4, 4.2, 2.8, 0.2, true, Color.WHITE, 1.8)
	await semer(ESP + "rock_crystalsLargeA.glb", 5, 2.4, 4.4, 2.0, 0.3, true, cristal)
	await semer(ESP + "rock_crystals.glb", 4, 2.4, 4.4, 2.4, 0.3, true, cristal)
	await semer(ESP + "rocks_smallA.glb", 6, 2.2, 4.4, 2.6, 0.25, true, cristal)
	await semer(NAT + "statue_ring.glb", 3, 3.2, 4.2, 3.8, 0.1, true, Color(0.85, 0.85, 1.0), 3.2)
	await semer(NAT + "statue_obelisk.glb", 4, 3.0, 4.2, 4.2, 0.1, true, Color(0.85, 0.85, 1.0), 3.4)
	# cadrans stellaires posés au sol
	for _i: int in range(3):
		var c: Variant = point_libre(2.7, 3.6, 0.0, 1.8)
		if c != null:
			await _cadran(c)
	for cid: String in _cases_q:
		if donnees.type_case(cid) == "boutique":
			await station(cid)
	# antennes à balise
	for _i: int in range(5):
		var a: Variant = point_libre(2.8, 4.2, 3.0, 1.6)
		if a != null:
			await _antenne(a)


func _lanterne(_n: Node3D, _x: float, _y: float) -> void:
	pass


func _cadran(p: Vector2) -> void:
	await Tranches.ceder(self)
	var y: float = terrain.hauteur_sol(p.x, p.y) + 0.02
	var racine: Node3D = Node3D.new()
	racine.position = Vector3(p.x, y, p.y)
	add_child(racine)
	prim(cylindre(1.6, 0.12, 36), Color("2B3A9A"), Vector3(0, 0.0, 0), racine)
	prim(cylindre(1.25, 0.14, 36), Color("D8D4FF"), Vector3(0, 0.02, 0), racine, false)
	for i: int in range(12):
		var a: float = TAU * float(i) / 12.0
		var t: MeshInstance3D = prim(boite(Vector3(0.1, 0.06, 0.34 if i % 3 == 0 else 0.2)), Color("0E1652"), Vector3(sin(a) * 1.08, 0.1, cos(a) * 1.08), racine, false)
		t.rotation.y = a
	var g: MeshInstance3D = prim(boite(Vector3(0.1, 0.06, 1.0)), Color("FF6B4A"), Vector3(0.0, 0.12, 0.45), racine, false)
	g.rotation.y = rng.randf() * TAU


func _antenne(p: Vector2) -> void:
	await Tranches.ceder(self)
	var y: float = terrain.hauteur_sol(p.x, p.y)
	var racine: Node3D = Node3D.new()
	racine.position = Vector3(p.x, y, p.y)
	add_child(racine)
	prim(cylindre(0.1, 3.2, 8), Color("B8BFEA"), Vector3(0, 1.6, 0), racine)
	prim(sphere(0.26), Color("FF6FD8"), Vector3(0, 3.3, 0), racine, false)
	var t: MeshInstance3D = prim(boite(Vector3(1.2, 0.08, 0.08)), Color("B8BFEA"), Vector3(0, 2.6, 0), racine, false)
	t.rotation.y = rng.randf() * TAU
