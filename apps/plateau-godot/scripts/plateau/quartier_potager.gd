class_name QuartierPotager
extends Quartier
## Potager : serres en dôme, rangées de légumes géants, arbres au large.


func _decorer() -> void:
	# légumes géants le long de l’allée (bas : devant la caméra aussi)
	await semer(NAT + "crop_pumpkin.glb", 6, 2.1, 4.2, 4.8, 0.25, true, Color.WHITE, 1.9)
	await semer(NAT + "crop_carrot.glb", 7, 2.1, 4.2, 4.6, 0.25, true, Color.WHITE, 2.0)
	await semer(NAT + "crop_melon.glb", 5, 2.1, 4.3, 4.4, 0.25, true, Color.WHITE, 1.8)
	await semer(NAT + "crop_turnip.glb", 6, 2.1, 4.3, 4.6, 0.25, true, Color.WHITE, 2.0)
	var vert: Color = Color(0.8, 0.92, 0.88)
	await semer(NAT + "plant_bushDetailed.glb", 14, 2.4, 4.4, 3.2, 0.25, false, vert)
	await semer(NAT + "plant_bush.glb", 8, 2.6, 4.4, 3.0, 0.25, false, vert)
	await semer(NAT + "flower_purpleA.glb", 12, 1.9, 4.0, 4.0, 0.3, false)
	await semer(NAT + "flower_redA.glb", 12, 1.9, 4.0, 4.0, 0.3, false)
	await semer(NAT + "flower_yellowA.glb", 12, 1.9, 4.0, 4.0, 0.3, false)
	await semer(NAT + "mushroom_redGroup.glb", 5, 2.8, 4.4, 4.0)
	await semer(NAT + "mushroom_tanGroup.glb", 4, 2.8, 4.4, 3.8)
	await semer(NAT + "rock_largeA.glb", 4, 2.6, 4.4, 2.6)
	await semer(PLA + "hedge.glb", 8, 2.6, 4.2, 2.2)
	# arbres en retrait, derrière le chemin
	var arbre: Color = Color(0.72, 0.86, 0.8)
	await semer(NAT + "tree_fat.glb", 4, 3.4, 4.4, 3.4, 0.2, true, arbre, 4.5)
	await semer(NAT + "tree_oak.glb", 4, 3.4, 4.4, 3.3, 0.2, true, arbre, 4.5)
	await semer(NAT + "tree_detailed.glb", 4, 3.4, 4.4, 3.1, 0.2, true, arbre, 4.5)
	# rangs de culture
	for _i: int in range(5):
		var c: Variant = point_libre(3.4, 4.2, 0.0, 1.8)
		if c != null:
			await _rangs(c)
	# serres
	for _i: int in range(4):
		var c: Variant = point_libre(3.3, 4.1, 3.2, 2.2)
		if c != null:
			await _serre(c, rng.randf_range(-20.0, 20.0), rng.randf_range(1.6, 2.0))
	for cid: String in _cases_q:
		if donnees.type_case(cid) == "boutique":
			await station(cid)
	# fanion de départ
	var p0: Vector3 = donnees.position_case("P00")
	await poser(PLA + "flag.glb", Vector2(p0.x - 1.9, p0.z + 0.2), 3.4)


func _rangs(centre: Vector2) -> void:
	await Tranches.ceder(self)
	var legumes: Array = ["crops_leafsStageB.glb", "crops_cornStageD.glb", "crops_wheatStageB.glb", "crop_carrot.glb"]
	for rang: int in range(3):
		await Tranches.ceder(self)
		var legume: String = legumes[rang % legumes.size()]
		for i: int in range(4):
			var p: Vector2 = centre + Vector2(float(i) * 1.4 - 2.0, float(rang) * 1.6 - 1.6)
			if terrain.sdf(p) > -1.6 or terrain.distance_chemin(p) < 2.3 or terrain.quartier_au_point(p) != nom:
				continue
			var s: Node3D = OutilsMesh.modele(NAT + "crops_dirtRow.glb", false, 2.0, Color(0.62, 0.38, 0.3))
			s.scale = Vector3.ONE * 1.5
			s.position = Vector3(p.x, terrain.hauteur_sol(p.x, p.y), p.y)
			add_child(s)
			var plant: Node3D = OutilsMesh.modele(NAT + legume, false, 2.0, Color(0.8, 0.92, 0.88))
			plant.scale = Vector3.ONE * 2.4
			plant.position = Vector3(p.x, terrain.hauteur_sol(p.x, p.y) + 0.07, p.y)
			plant.rotation.y = rng.randf() * TAU
			add_child(plant)


func _serre(p: Vector2, rot: float, echelle: float) -> void:
	await Tranches.ceder(self)
	var racine: Node3D = Node3D.new()
	racine.position = Vector3(p.x, terrain.hauteur_sol(p.x, p.y) - 0.1, p.y)
	racine.rotation_degrees.y = rot
	racine.scale = Vector3.ONE * echelle * 0.4
	add_child(racine)
	var verre: Color = Color("6FCDAA")
	prim(boite(Vector3(5.0, 2.0, 3.6)), verre, Vector3(0, 1.0, 0), racine)
	for cote: float in [-1.0, 1.0]:
		var pan: MeshInstance3D = prim(boite(Vector3(5.2, 0.16, 2.3)), Color("33D69F"), Vector3(0, 2.75, cote * 0.95), racine)
		pan.rotation_degrees.x = -cote * 32.0
	for i: int in range(5):
		prim(boite(Vector3(0.12, 2.0, 0.12)), Color("0E1652"), Vector3(-2.0 + i, 1.0, 1.84), racine, false)
