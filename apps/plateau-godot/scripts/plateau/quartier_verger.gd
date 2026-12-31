class_name QuartierVerger
extends Quartier
## Verger d’astéroïdes : pommiers et leurs cagettes, rochers moussus, et des îlots plantés qui flottent au large.
## Seul mouvement propre au quartier : le lent va-et-vient d’un îlot.

const POMME: Color = Color("FF6B4A")


func _decorer() -> void:
	for i: int in range(6):
		await _pommiers(i)
	await _campement()
	for i: int in range(5):
		await _rochers(i)
	var sortes: Array = [Formes.fleurs(Formes.LAMPE, Formes.AMBRE), Formes.touffe(), Formes.fleurs(Formes.LILAS, Formes.LAMPE)]
	for i: int in range(8):
		var p: Variant = await lieu([Vector3(0, 0, 0.8)], 0.6, 2.5, 1.3, 4.0)
		if p != null:
			await plantes(p, 0.9, 3, [sortes[i % 3], sortes[(i + 1) % 3]])
	await _ilots()


func _pommiers(i: int) -> void:
	var p: Variant = await lieu([Vector3(0, 0, 1.35)], 3.7, 4.6, 2.0)
	if p == null:
		return
	var pp: Vector2 = p
	var s: float = 1.0 if i % 2 == 0 else -1.0
	await modele("pommier", pp, hasard(0.95, 1.12), hasard(-60, 60))
	await modele("pommier", pp + vers_plan(Vector2(2.4 * s, -0.4)), hasard(0.60, 0.70), hasard(0, 360))
	if i % 2 == 0:
		await forme(Formes.cagette(POMME), pp + vers_plan(Vector2(-1.7 * s, 0.9)), 0.62, 0.7, 1.0, hasard(-25, 25))
	else:
		await forme(_pommes_tombees(), pp + vers_plan(Vector2(0.5 * s, 1.75)), 0.45, 0.3, 1.0, hasard(0, 360))
	await plantes(pp, 1.75, 3, [Formes.touffe()])


static func _pommes_tombees() -> ArrayMesh:
	return Formes.fabriquer("pommes", func(f: RefCounted) -> void:
		for q: Vector3 in [Vector3(0, 0.15, 0), Vector3(0.36, 0.14, 0.14), Vector3(-0.24, 0.14, 0.30)]:
			f.boule(0.17, POMME, q, Vector3(1, 0.92, 1), 0.0, 0.0, 10, 6)
			f.revolution([Vector2(0.022, 0.12), Vector2(0.018, 0.24)], Formes.BRAISE, Formes.a(q, Vector3(0, 0, 14)), 5))


## La cueillette : une échelle, des rondins, deux cagettes pleines.
func _campement() -> void:
	var p: Variant = await lieu([Vector3(0, 0, 1.2)], 1.3, 6.0, 1.8)
	if p == null:
		return
	var pp: Vector2 = p
	var rondins: ArrayMesh = Formes.fabriquer("rondins", func(f: RefCounted) -> void:
		for q: Array in [[Vector3(0, 0.26, -0.28), 1.9], [Vector3(0.08, 0.26, 0.28), 1.75], [Vector3(-0.03, 0.70, 0.0), 1.6]]:
			var l: float = q[1]
			var t: Transform3D = Transform3D(Basis(Vector3(0, 0, 1), PI / 2.0), (q[0] as Vector3) + Vector3(l * 0.5, 0, 0))
			f.revolution([Vector2(0.27, 0), Vector2(0.28, l * 0.5), Vector2(0.27, l)], Formes.BRAISE, t, 12)
			for bout: float in [0.0, l]:
				var sens: float = 1.0 if bout > 0.0 else -1.0
				f.revolution([Vector2(0.27, bout), Vector2(0.23, bout + 0.02 * sens), Vector2(0, bout + 0.02 * sens)], Formes.AMBRE.lightened(0.25), t, 12))
	await forme(rondins, pp, 1.0, 1.0, 1.0, hasard(-12, 12))
	await forme(Formes.cagette(POMME), pp + vers_plan(Vector2(1.75, 0.4)), 0.6, 0.7, 1.05, -14.0)
	await forme(Formes.cagette(Color("C8F290")), pp + vers_plan(Vector2(-1.7, 0.5)), 0.6, 0.7, 1.0, 18.0)


func _rochers(i: int) -> void:
	var p: Variant = await lieu([Vector3(0, 0, 1.1)], 1.2, 4.0, 1.7)
	if p == null:
		return
	var pp: Vector2 = p
	var s: float = 1.0 if i % 2 == 0 else -1.0
	await modele("rocher", pp, hasard(0.90, 1.15), hasard(0, 360))
	await forme(Formes.buisson(1 + i % 2), pp + vers_plan(Vector2(1.9 * s, 0.3)), 0.85, 0.95, hasard(0.75, 0.95), hasard(-30, 30), true, 0.04)
	await plantes(pp, 1.6, 2, [Formes.fleurs(Formes.LILAS, Formes.LAMPE), Formes.touffe()])


## Îlots au large du bord extérieur : un caillou coiffé d’herbe et son pommier. Ils ne cachent jamais une case.
func _ilots() -> void:
	var socle: ArrayMesh = socle_ilot()
	var poses: Array[Vector2] = []
	var cases: Array = _cases_q.duplicate()
	for cid: String in cases:
		if poses.size() >= 3:
			break
		yaw_camera = donnees.angle(cid)
		var pc: Vector3 = donnees.position_case(cid)
		var c: Vector2 = Vector2(pc.x, pc.z)
		for recul: float in [7.2, 8.6]:
			var p: Vector2 = c + vers_plan(Vector2(0, -recul))
			if terrain.sdf(p) < 2.3 or terrain.sdf(p) > 5.0:
				continue
			var trop_pres: bool = false
			for q: Vector2 in poses:
				trop_pres = trop_pres or q.distance_to(p) < 6.5
			var y: float = pc.y - hasard(0.2, 1.8)
			if trop_pres or occupation.masque(p, 1.5, y + 3.2):
				continue
			await Tranches.ceder(self)
			var n: MeshInstance3D = piece(socle, true)
			n.position = Vector3(p.x, y, p.y)
			n.rotation_degrees.y = hasard(0, 360)
			add_child(n)
			var arbre: Node3D = OutilsMesh.modele(MODELES + "pommier.glb", true, EPAISSEUR_TRAIT, Color.WHITE, VENT["pommier"])
			arbre.scale = Vector3.ONE * hasard(0.62, 0.78)
			arbre.position = Vector3(0.1, 0.16, 0)
			n.add_child(arbre)
			if poses.is_empty():
				var t: Tween = create_tween().set_loops()
				t.tween_property(n, "position:y", y + 0.45, 4.5).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN_OUT)
				t.tween_property(n, "position:y", y, 4.5).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN_OUT)
			poses.append(p)
			break


## Le caillou coiffé d’herbe, sans son pommier (sert aussi à `QuartierPommeraie`).
static func socle_ilot() -> ArrayMesh:
	return Formes.fabriquer("ilot", func(f: RefCounted) -> void:
		f.revolution([Vector2(0, -1.75), Vector2(0.42, -1.45), Vector2(0.72, -0.95), Vector2(1.22, -0.45), Vector2(1.42, -0.12)], Color("8A7656"), Transform3D.IDENTITY, 11)
		f.revolution([Vector2(1.42, -0.14), Vector2(1.52, -0.02), Vector2(1.40, 0.10), Vector2(0.80, 0.18), Vector2(0, 0.20)], Color("AAD284"), Transform3D.IDENTITY, 14), 0.72)
