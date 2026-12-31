class_name QuartierPotager
extends Quartier
## Potager de Saturne : la Serre et ses semis, carrés de légumes géants en rangs sur leurs buttes, bosquets au fond, un moulin de jardin.
## Seul mouvement propre au quartier : le moulin, qui tourne lentement.

const LEGUMES: Array[String] = ["citrouille", "carotte", "navet", "chou"]


func _decorer() -> void:
	var fleurs: Array = [Formes.fleurs(Formes.LAMPE, Formes.AMBRE), Formes.touffe(), Formes.fleurs(Formes.LILAS, Formes.LAMPE)]
	for i: int in range(3):
		await _carre(i)
	await _moulin()
	for i: int in range(5):
		await _bosquet(i)
	for i: int in range(7):
		await _geants(i)
	for i: int in range(6):
		var p: Variant = await lieu([Vector3(0, 0, 0.8)], 0.6, 2.6, 1.3, 4.0)
		if p != null:
			await plantes(p, 0.9, 3, [fleurs[i % 3], fleurs[(i + 1) % 3]])


## Carré de culture : deux ou trois rangs, une seule sorte de légume par rang.
func _carre(i: int) -> void:
	var emprise: Array = [Vector3(-1.1, -0.6, 1.0), Vector3(1.1, -0.6, 1.0), Vector3(-1.1, 0.6, 1.0), Vector3(1.1, 0.6, 1.0)]
	var p: Variant = await lieu(emprise, 1.1, 6.5, 1.8)
	if p == null:
		return
	var pp: Vector2 = p
	for rang: int in range(2):
		var sorte: String = LEGUMES[(i + rang * 2 + 1) % 4]
		var z: float = -0.70 + 1.40 * rang
		var centre: Vector2 = pp + vers_plan(Vector2(0, z))
		var b: MeshInstance3D = piece(Formes.butte(), true)
		b.position = Vector3(centre.x, altitude(centre, 1.6), centre.y)
		b.rotation_degrees.y = yaw_camera
		add_child(b)
		for k: int in range(3):
			var e: float = hasard(0.60, 0.70) * (1.15 if sorte == "chou" else 1.0)
			var q: Vector2 = pp + vers_plan(Vector2(-1.32 + 1.32 * k, z))
			var n: Node3D = OutilsMesh.modele(MODELES + sorte + ".glb", true, EPAISSEUR_TRAIT, Color.WHITE, float(VENT.get(sorte, 0.0)))
			n.scale = Vector3.ONE * e
			n.position = Vector3(q.x, terrain.hauteur_maillage(q.x, q.y) + 0.06, q.y)
			n.rotation_degrees.y = hasard(0, 360)
			add_child(n)
	for c: Vector3 in emprise:
		occupation.occuper(pp + vers_plan(Vector2(c.x, c.y)), c.z)


## Un légume géant et sa petite suite : le héros, un second plus petit, une touffe.
func _geants(i: int) -> void:
	var sorte: String = LEGUMES[i % 4]
	var p: Variant = await lieu([Vector3(0, 0, 0.95)], 1.7, 3.4, 1.6)
	if p == null:
		return
	var pp: Vector2 = p
	await modele(sorte, pp, hasard(0.95, 1.12), hasard(0, 360))
	var ang: float = hasard(-0.6, 0.6) + (0.0 if i % 2 == 0 else PI)
	await modele(LEGUMES[(i + 1) % 4] if i % 3 == 0 else sorte, pp + vers_plan(Vector2(cos(ang) * 1.72, sin(ang) * 1.2 + 0.35)), hasard(0.55, 0.66), hasard(0, 360))
	await plantes(pp, 1.5, 2, [Formes.touffe()])


func _bosquet(i: int) -> void:
	var p: Variant = await lieu([Vector3(0, 0, 1.3)], 4.0, 4.4, 2.2)
	if p == null:
		return
	var pp: Vector2 = p
	await modele("arbre", pp, hasard(0.90, 1.08), hasard(0, 360))
	var s: float = 1.0 if i % 2 == 0 else -1.0
	await modele("arbre", pp + vers_plan(Vector2(2.35 * s, hasard(-0.3, 0.4))), hasard(0.58, 0.68), hasard(0, 360))
	await forme(Formes.buisson(i % 2), pp + vers_plan(Vector2(-1.9 * s, 0.7)), 0.85, 0.95, hasard(0.85, 1.05), hasard(-30, 30), true, 0.04)


## Moulin de jardin : quatre pales crème et corail sur un mât. Une rotation toutes les 9 s.
func _moulin() -> void:
	var p: Variant = await lieu([Vector3(0, 0, 0.7)], 3.0, 4.0, 1.8)
	if p != null:
		await dresser_moulin(self, p, 1.1)


## Pose le moulin en `p` pour le quartier `q` (celui-ci, ou `QuartierSemailles`), à l’échelle voulue.
static func dresser_moulin(q: Quartier, p: Vector2, echelle: float) -> void:
	var mat: ArrayMesh = Formes.fabriquer("moulin_mat", func(f: RefCounted) -> void:
		f.revolution([Vector2(0, 0), Vector2(0.62, 0), Vector2(0.60, 0.20), Vector2(0.44, 0.30), Vector2(0.30, 1.75), Vector2(0.36, 1.80), Vector2(0.36, 1.92)], Formes.LAMPE, Transform3D.IDENTITY, 12)
		f.revolution([Vector2(0.44, 1.90), Vector2(0.30, 2.18), Vector2(0, 2.46)], Formes.CORAIL, Transform3D.IDENTITY, 12)
		f.boite(Vector3(0.34, 0.60, 0.10), Formes.RELEVE, Formes.a(Vector3(0, 0.52, 0.42), Vector3(-6, 0, 0)), 0.04)
		f.revolution([Vector2(0.09, 0), Vector2(0.09, 0.50)], Formes.RELEVE, Formes.a(Vector3(0, 1.90, 0.10), Vector3(62, 0, 0)), 8))
	var n: MeshInstance3D = await q.forme(mat, p, 0.65, 2.9, echelle)
	if n == null:
		return
	var pales: ArrayMesh = Formes.fabriquer("moulin_pales", func(f: RefCounted) -> void:
		f.boule(0.15, Formes.CORAIL, Vector3(0, 0, 0.05), Vector3(1, 1, 0.8), 0.0, 0.0, 10, 6)
		for i: int in range(4):
			var r: Basis = Basis(Vector3(0, 0, 1), TAU * i / 4.0)
			f.boite(Vector3(0.36, 0.92, 0.06), Formes.LAMPE if i % 2 == 0 else Formes.CORAIL, Transform3D(r, r * Vector3(0.14, 0.64, 0)) , 0.03)
			f.boite(Vector3(0.07, 1.10, 0.09), Formes.RELEVE, Transform3D(r, r * Vector3(-0.02, 0.60, 0.02)), 0.02), 1.0)
	var roue: MeshInstance3D = piece(pales, true)
	# l’axe se lève vers la caméra : les pales se voient de face
	var axe: Node3D = Node3D.new()
	axe.position = Vector3(0, 2.02, 0.56)
	axe.rotation_degrees.x = -28.0
	axe.scale = Vector3.ONE * 1.2
	n.add_child(axe)
	axe.add_child(roue)
	var t: Tween = q.create_tween().set_loops()
	t.tween_property(roue, "rotation:z", -TAU, 9.0).from(0.0)
