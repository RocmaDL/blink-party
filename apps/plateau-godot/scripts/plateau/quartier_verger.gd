class_name QuartierVerger
extends Quartier
## Verger d’astéroïdes : arbres fruitiers enracinés dans des rochers flottants, ponts
## étroits, plateformes à différentes altitudes.

const FRUITS: Array = [Color("FF4D4D"), Color("FFB02E"), Color("FFE45C"), Color("FF8AD8")]


func _decorer() -> void:
	var arbre: Color = Color(0.74, 0.9, 0.82)
	var fruitiers: Array = ["tree_fat", "tree_oak", "tree_default", "tree_tall"]
	for i: int in range(16):
		await Tranches.ceder(self)
		var p: Variant = point_libre(2.8, 4.3, 3.0, 1.8)
		if p == null:
			continue
		var pp: Vector2 = p
		var nom_modele: String = fruitiers[i % fruitiers.size()]
		var e: float = rng.randf_range(3.2, 4.0)
		var n: Node3D = await poser(NAT + nom_modele + ".glb", pp, e, rng.randf() * 360.0, -0.04, true, arbre)
		var haut: float = OutilsMesh.boite_modele(NAT + nom_modele + ".glb").size.y * e
		await _fruits(n.position, haut, rng.randi_range(5, 9))
	await semer(NAT + "rock_largeA.glb", 5, 2.5, 4.3, 2.8)
	await semer(NAT + "rock_tallA.glb", 3, 3.0, 4.3, 3.0, 0.2, true, Color.WHITE, 2.6)
	await semer(NAT + "stone_largeA.glb", 5, 2.2, 4.3, 3.0)
	await semer(NAT + "log_stack.glb", 3, 2.6, 4.0, 3.4)
	await semer(NAT + "stump_round.glb", 4, 2.4, 4.0, 3.6)
	await semer(NAT + "tent_detailedClosed.glb", 2, 3.0, 4.2, 3.8, 0.1, true, Color.WHITE, 2.0)
	var vert: Color = Color(0.8, 0.92, 0.88)
	await semer(NAT + "plant_bushDetailed.glb", 10, 2.4, 4.4, 3.2, 0.25, false, vert)
	await semer(NAT + "flower_purpleA.glb", 10, 1.9, 4.0, 4.0, 0.3, false)
	await semer(NAT + "flower_redA.glb", 10, 1.9, 4.0, 4.0, 0.3, false)
	await semer(NAT + "flower_yellowA.glb", 10, 1.9, 4.0, 4.0, 0.3, false)
	await semer(NAT + "mushroom_redGroup.glb", 4, 2.8, 4.4, 4.0)
	await semer(NAT + "grass_large.glb", 10, 1.8, 4.2, 4.0, 0.3, false, vert)
	for cid: String in _cases_q:
		if donnees.type_case(cid) == "boutique":
			await station(cid)
	# rochers flottants sous les bords : racines du verger
	for _i: int in range(6):
		await Tranches.ceder(self)
		var p: Variant = point_libre(4.0, 6.5, 0.0, -1.5)
		if p == null:
			continue
		var pp: Vector2 = p
		var r: Node3D = OutilsMesh.modele(NAT + "rock_largeA.glb", true, 3.0, Color(0.85, 0.8, 0.9))
		r.scale = Vector3.ONE * rng.randf_range(4.0, 7.0)
		r.position = Vector3(pp.x, terrain.hauteur_sol(pp.x, pp.y) - rng.randf_range(2.0, 5.0), pp.y)
		r.rotation = Vector3(rng.randf() * TAU, rng.randf() * TAU, 0.0)
		add_child(r)


## Fruits : petites sphères accrochées dans la couronne d’un arbre.
func _fruits(base: Vector3, haut: float, nombre: int) -> void:
	await Tranches.ceder(self)
	var couleur: Color = FRUITS[rng.randi() % FRUITS.size()]
	for _k: int in range(nombre):
		var a: float = rng.randf() * TAU
		var r: float = rng.randf_range(0.9, 1.5)
		var f: MeshInstance3D = OutilsMesh.primitive(sphere(0.24), couleur, false)
		f.position = base + Vector3(cos(a) * r, haut * rng.randf_range(0.5, 0.85), sin(a) * r)
		add_child(f)
