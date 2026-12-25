class_name QuartierObservatoire
extends Quartier
## Observatoire : une coupole, des paraboles et leur pupitre, des grappes de cristaux.
## Seul mouvement propre au quartier : une parabole qui balaie lentement le ciel.


func _decorer() -> void:
	await _coupole()
	for i: int in range(4):
		await _parabole(i)
	for i: int in range(8):
		await _cristaux(i)
	for i: int in range(3):
		var p: Variant = await lieu([Vector3(0, 0, 0.8)], 0.9, 3.4, 1.4)
		if p != null:
			await forme(Formes.caillou(i, Color("8E87D6")), p, 0.75, 0.7, hasard(0.9, 1.3), hasard(0, 360))
			await plantes(p, 1.3, 2, [Formes.touffe(Color("7AB4FF"))])


func _coupole() -> void:
	var p: Variant = await lieu([Vector3(0, 0, 1.75)], 3.3, 8.0, 2.4)
	if p == null:
		return
	var m: ArrayMesh = Formes.fabriquer("coupole", func(f: RefCounted) -> void:
		f.revolution([Vector2(1.80, 0), Vector2(1.80, 0.16), Vector2(1.62, 0.22)], Formes.TRAIT, Transform3D.IDENTITY, 28)
		f.revolution([Vector2(1.55, 0.18), Vector2(1.50, 1.30)], Formes.LAMPE, Transform3D.IDENTITY, 28)
		f.revolution([Vector2(1.50, 1.30), Vector2(1.68, 1.34), Vector2(1.68, 1.50), Vector2(1.52, 1.54)], Formes.AMBRE, Transform3D.IDENTITY, 28)
		var dome: Array = []
		for i: int in range(9):
			var a: float = PI * 0.5 * i / 8.0
			dome.append(Vector2(1.52 * cos(a), 1.54 + 1.48 * sin(a)))
		f.revolution(dome, Formes.CIEL, Transform3D.IDENTITY, 28)
		# fente ouverte vers la caméra, et la lunette qui en sort
		for i: int in range(5):
			var a: float = deg_to_rad(16.0 + 17.0 * i)
			f.boite(Vector3(0.62, 0.50, 0.12), Formes.RELEVE, Transform3D(Basis(Vector3(1, 0, 0), -a), Vector3(0, 1.54 + 1.47 * sin(a), 1.50 * cos(a))), 0.02)
		var tube: Transform3D = Formes.a(Vector3(0, 2.05, 0.75), Vector3(48, 0, 0))
		f.revolution([Vector2(0.20, 0), Vector2(0.20, 1.05), Vector2(0.27, 1.07), Vector2(0.27, 1.32), Vector2(0.20, 1.33), Vector2(0.19, 1.26), Vector2(0, 1.26)], Formes.CORAIL, tube, 14)
		f.boite(Vector3(0.62, 0.92, 0.14), Formes.RELEVE, Formes.a(Vector3(0, 0.62, 1.53)), 0.05)
		for x: float in [-0.95, 0.95]:
			f.revolution([Vector2(0.20, 0), Vector2(0.20, 0.10), Vector2(0, 0.10)], Formes.RELEVE, Formes.a(Vector3(x, 0.86, sqrt(1.52 * 1.52 - x * x) - 0.03), Vector3(90, x * 40.0, 0)), 14))
	await forme(m, p, 1.78, 3.1, 1.0, hasard(-10, 10))
	await modele("cristaux", (p as Vector2) + vers_plan(Vector2(2.7, 0.5)), 0.6, hasard(0, 360))


func _parabole(i: int) -> void:
	var p: Variant = await lieu([Vector3(0, 0, 1.25)], 2.9, 5.2, 2.0)
	if p == null:
		return
	var pp: Vector2 = p
	var n: Node3D = await modele("parabole", pp, hasard(0.95, 1.12), hasard(-28, 28))
	if n == null:
		return
	if i == 0:
		var depart: float = n.rotation.y
		var t: Tween = create_tween().set_loops()
		t.tween_property(n, "rotation:y", depart + 0.55, 7.0).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN_OUT)
		t.tween_property(n, "rotation:y", depart - 0.55, 14.0).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN_OUT)
		t.tween_property(n, "rotation:y", depart, 7.0).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN_OUT)
	var pupitre: ArrayMesh = Formes.fabriquer("pupitre", func(f: RefCounted) -> void:
		f.boite(Vector3(0.80, 0.62, 0.50), Formes.RELEVE, Formes.a(Vector3(0, 0.31, 0)), 0.06)
		f.boite(Vector3(0.88, 0.10, 0.62), Formes.LAMPE, Formes.a(Vector3(0, 0.70, 0.02), Vector3(24, 0, 0)), 0.03)
		f.boite(Vector3(0.46, 0.04, 0.26), Formes.CIEL, Formes.a(Vector3(-0.10, 0.765, 0.03), Vector3(24, 0, 0)), 0.01)
		f.boule(0.05, Formes.CORAIL, Vector3(0.28, 0.76, 0.04), Vector3.ONE, 0.0, 0.0, 7, 4))
	await forme(pupitre, pp + vers_plan(Vector2(1.65 if i % 2 == 0 else -1.65, 0.75)), 0.5, 0.9, 1.0, hasard(-18, 18))
	if i % 2 == 1:
		await modele("cristaux", pp + vers_plan(Vector2(1.8, -0.4)), 0.62, hasard(0, 360))


func _cristaux(i: int) -> void:
	var p: Variant = await lieu([Vector3(0, 0, 0.85)], 1.7, 3.6, 1.5)
	if p == null:
		return
	var pp: Vector2 = p
	await modele("cristaux", pp, hasard(0.95, 1.25), hasard(0, 360))
	var s: float = 1.0 if i % 2 == 0 else -1.0
	if i % 3 != 2:
		await modele("cristaux", pp + vers_plan(Vector2(1.45 * s, 0.55)), hasard(0.45, 0.55), hasard(0, 360))
	await forme(Formes.caillou(i % 3, Color("8E87D6")), pp + vers_plan(Vector2(-1.3 * s, 0.5)), 0.7, 0.6, hasard(0.55, 0.8), hasard(0, 360))
