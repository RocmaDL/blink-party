class_name QuartierPort
extends Quartier
## Port spatial : fusées sur leur pas de tir, aires d’atterrissage, piles de marchandises.
## Seul mouvement propre au quartier : une soucoupe qui flotte au-dessus de son aire.


func _decorer() -> void:
	for i: int in range(2):
		await _fusee(i)
	for i: int in range(2):
		await _aire(i)
	for i: int in range(6):
		await _marchandises(i)
	for i: int in range(4):
		var p: Variant = await lieu([Vector3(0, 0, 0.8)], 0.9, 3.2, 1.4)
		if p != null:
			await forme(Formes.caillou(i % 3, Color("9FB4DC")), p, 0.75, 0.7, hasard(0.8, 1.2), hasard(0, 360))
			await plantes(p, 1.2, 2, [Formes.touffe(Color("4FB9B4"))])


func _fusee(i: int) -> void:
	# la plus grande taille qui tient sans cacher une case
	var e: float = 1.05
	var p: Variant = null
	while p == null and e > 0.6:
		p = await lieu([Vector3(0, 0, 1.45 * e)], 3.85 * e, 4.6, 1.5)
		if p == null:
			e -= 0.12
	if p == null:
		return
	var coque: Color = Formes.LAMPE if i == 0 else Formes.ARGENT
	var bande: Color = Formes.CORAIL if i == 0 else Formes.LILAS
	var m: ArrayMesh = Formes.fabriquer("fusee%d" % i, func(f: RefCounted) -> void:
		# pas de tir
		f.revolution([Vector2(1.45, -0.4), Vector2(1.45, 0.16), Vector2(1.36, 0.24), Vector2(0.95, 0.24), Vector2(0.90, 0.16), Vector2(0, 0.16)], Formes.TRAIT, Transform3D.IDENTITY, 24)
		for k: int in range(3):
			var b: Basis = Basis(Vector3.UP, TAU * k / 3.0 + 0.5)
			f.boite(Vector3(0.12, 0.70, 0.12), Formes.RELEVE, Transform3D(b, b * Vector3(0, 0.50, 1.10)), 0.02)
			f.boite(Vector3(0.10, 0.10, 0.62), Formes.RELEVE, Transform3D(b, b * Vector3(0, 0.80, 0.85)), 0.02)
			# ailerons
			var a: Basis = Basis(Vector3.UP, TAU * k / 3.0 + PI / 3.0 + 0.5)
			f.boite(Vector3(0.13, 0.95, 0.52), bande, Transform3D(a * Basis(Vector3(1, 0, 0), -0.30), a * Vector3(0, 0.98, 0.72)), 0.05)
		f.revolution([Vector2(0.30, 0.38), Vector2(0.44, 0.36), Vector2(0.34, 0.62)], Formes.RELEVE, Transform3D.IDENTITY, 16)
		# corps ventru, bande, ogive
		f.revolution([Vector2(0.44, 0.58), Vector2(0.58, 0.95), Vector2(0.66, 1.45), Vector2(0.67, 1.85)], coque, Transform3D.IDENTITY, 20)
		f.revolution([Vector2(0.67, 1.85), Vector2(0.70, 1.88), Vector2(0.69, 2.08), Vector2(0.655, 2.11)], bande, Transform3D.IDENTITY, 20)
		f.revolution([Vector2(0.655, 2.11), Vector2(0.60, 2.55), Vector2(0.46, 2.98)], coque, Transform3D.IDENTITY, 20)
		f.revolution([Vector2(0.46, 2.98), Vector2(0.28, 3.34), Vector2(0.09, 3.58), Vector2(0.05, 3.80), Vector2(0, 3.82)], bande, Transform3D.IDENTITY, 20)
		# hublot vers la caméra
		var h: Transform3D = Formes.a(Vector3(0, 2.52, 0.56), Vector3(78, 0, 0))
		f.revolution([Vector2(0.24, -0.06), Vector2(0.24, 0.07), Vector2(0.18, 0.09)], Formes.RELEVE, h, 16)
		f.revolution([Vector2(0.18, 0.06), Vector2(0, 0.10)], Formes.CIEL, h, 16), 0.85)
	await forme(m, p, 1.45, 3.8, e, hasard(-14, 14))


## Aire d’atterrissage ton sur ton (pour ne pas passer pour une case) et sa soucoupe : l’une flotte, l’autre est posée.
func _aire(i: int) -> void:
	var p: Variant = await lieu([Vector3(0, 0, 1.55)], 2.0, 6.0, 2.1, 6.0, 0.7)
	if p == null:
		return
	var sol: ArrayMesh = Formes.fabriquer("aire", func(f: RefCounted) -> void:
		f.revolution([Vector2(1.55, -0.7), Vector2(1.55, 0.10), Vector2(1.49, 0.15), Vector2(1.38, 0.15)], Color("D6F0F7"), Transform3D.IDENTITY, 32)
		f.revolution([Vector2(1.38, 0.15), Vector2(0.86, 0.15)], Color("4E97BC"), Transform3D.IDENTITY, 32)
		f.revolution([Vector2(0.86, 0.15), Vector2(0.74, 0.15)], Color("D6F0F7"), Transform3D.IDENTITY, 32)
		f.revolution([Vector2(0.74, 0.15), Vector2(0, 0.15)], Color("4E97BC"), Transform3D.IDENTITY, 32)
		for k: int in range(4):
			var b: Basis = Basis(Vector3.UP, TAU * k / 4.0 + PI / 4.0)
			f.boite(Vector3(0.13, 0.04, 0.30), Color("D6F0F7"), Transform3D(b, b * Vector3(0, 0.16, 1.08)), 0.01), 1.0)
	var n: MeshInstance3D = await dalle(sol, p, 1.55)
	if n == null:
		return
	var verriere: Color = Formes.CIEL if i == 0 else Formes.CORAIL
	var soucoupe: ArrayMesh = Formes.fabriquer("soucoupe%d" % i, func(f: RefCounted) -> void:
		f.revolution([Vector2(0, -0.10), Vector2(0.34, -0.08), Vector2(0.42, 0.02), Vector2(0.98, 0.20), Vector2(1.04, 0.28), Vector2(0.98, 0.36)], Formes.TRAIT, Transform3D.IDENTITY, 24)
		f.revolution([Vector2(0.98, 0.36), Vector2(0.52, 0.52)], Formes.LAMPE, Transform3D.IDENTITY, 24)
		f.revolution([Vector2(0.52, 0.52), Vector2(0.48, 0.72), Vector2(0.32, 0.90), Vector2(0, 0.98)], verriere, Transform3D.IDENTITY, 24)
		for k: int in range(8):
			var a: float = TAU * k / 8.0
			f.boule(0.08, Formes.CORAIL if i == 0 else Formes.CIEL, Vector3(cos(a) * 0.92, 0.34, sin(a) * 0.92), Vector3.ONE, 0.0, 0.0, 7, 4), 0.9)
	var s: MeshInstance3D = piece(soucoupe, true)
	s.position = Vector3(0, 0.80 if i == 0 else 0.24, 0)
	n.add_child(s)
	if i > 0:
		return
	var t: Tween = create_tween().set_loops()
	t.tween_property(s, "position:y", 1.02, 2.4).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN_OUT)
	t.tween_property(s, "position:y", 0.80, 2.4).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN_OUT)


## Pile de marchandises : deux caisses, une posée dessus, des barils.
func _marchandises(i: int) -> void:
	var p: Variant = await lieu([Vector3(0, 0, 1.0)], 1.5, 3.8, 1.5)
	if p == null:
		return
	var pp: Vector2 = p
	var teintes: Array[Color] = [Formes.AMBRE, Formes.CIEL, Formes.CORAIL]
	var c: Color = teintes[i % 3]
	var bas: MeshInstance3D = await forme(Formes.caisse(c), pp, 0.62, 0.7, 1.15, hasard(-15, 15))
	if bas != null and i % 2 == 0:
		var haut: MeshInstance3D = piece(Formes.caisse(teintes[(i + 1) % 3]), true)
		haut.position = Vector3(-0.05, 0.61, 0.04)
		haut.scale = Vector3.ONE * 0.72
		haut.rotation_degrees.y = 24.0
		bas.add_child(haut)
	var s: float = 1.0 if i % 2 == 0 else -1.0
	await forme(Formes.baril(Formes.CORAIL if i % 3 != 2 else Formes.LILAS), pp + vers_plan(Vector2(1.12 * s, 0.35)), 0.42, 0.9, 1.0)
	await forme(Formes.baril(Formes.TRAIT), pp + vers_plan(Vector2(1.35 * s, -0.55)), 0.42, 0.9, 1.0)
	await forme(Formes.caisse(Formes.AMBRE), pp + vers_plan(Vector2(-1.15 * s, 0.30)), 0.5, 0.6, 0.8, hasard(-25, 25))
