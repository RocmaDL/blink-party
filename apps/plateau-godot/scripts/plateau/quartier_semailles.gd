class_name QuartierSemailles
extends QuartierJardin
## Le côté terre du petit Potager (P00 à P10) : la Serre du départ et ses semis, un moulin de jardin, et un carré de légumes géants
## gardé par un épouvantail. Seul mouvement propre au quartier : le moulin, qui tourne lentement.

## Au bord de leur case (m : à droite, puis derrière).
const MOULIN: Vector2 = Vector2(-0.75, 3.4)
const EPOUVANTAIL: Vector2 = Vector2(2.5, 2.9)


func _decorer() -> void:
	await carre_de_semis("P02")
	await planter_la("arbre", "P05", -1.6, 4.0, 0.86, 30.0)
	await _moulin()
	await _legumes()
	await planter_la("arbre", "P06", 2.0, 4.1, 0.72, 100.0)
	await planter_la("arbre", "P10", 0.2, 4.0, 0.98, 200.0)
	await planter_la("arbre", "P10", 2.6, 3.4, 0.66, 20.0)
	await planter_la("arbre", "P00", -4.6, 1.6, 0.80, 320.0)
	await _fleurir(4)


## Des carottes et des choux géants derrière P08 et P09 ; l’épouvantail au milieu.
func _legumes() -> void:
	await _epouvantail()
	for place: Array in [["carotte", "P08", -1.5, 3.9, 0.86], ["carotte", "P08", 0.1, 4.1, 0.72], ["chou", "P09", 1.2, 3.4, 1.15], ["carotte", "P09", 3.0, 3.6, 0.74]]:
		await planter_la(place[0], place[1], place[2], place[3], place[4], hasard(0, 360))


## Un épouvantail de dos à la nuit : une croix, une veste lilas trop grande, un chapeau corail qui lui cache la figure.
func _epouvantail() -> void:
	var m: ArrayMesh = Formes.fabriquer("epouvantail", func(f: RefCounted) -> void:
		f.boule(0.62, TERRE_RICHE, Vector3(0, 0, 0), Vector3(1.0, 0.30, 1.0), 0.04, 1.0, 12, 5)
		f.revolution([Vector2(0.08, 0.05), Vector2(0.07, 1.0)], Formes.BRAISE, Transform3D.IDENTITY, 7)
		f.revolution([Vector2(0.06, -0.95), Vector2(0.06, 0.95)], Formes.BRAISE, Formes.a(Vector3(0, 1.42, 0), Vector3(0, 0, 86)), 7)
		f.revolution([Vector2(0.44, 0.72), Vector2(0.40, 0.80), Vector2(0.24, 1.56), Vector2(0, 1.62)], Formes.LILAS, Transform3D.IDENTITY, 10)
		for s: float in [-1.0, 1.0]:
			f.revolution([Vector2(0.21, 0), Vector2(0.14, 0.62), Vector2(0, 0.64)], Formes.LILAS, Formes.a(Vector3(s * 0.80, 1.42 - s * 0.055, 0), Vector3(0, 0, s * 90.0 - 4.0)), 8)
			for k: int in range(3):    # la paille dépasse des manches
				f.brin(Vector3(s * 0.80, 1.36, -0.08 + 0.08 * k), Vector3(s, 0, 0.2 * (k - 1)).normalized(), 0.30, 0.10, Formes.AMBRE)
		f.boule(0.27, Formes.LAMPE, Vector3(0, 1.86, 0.02), Vector3(1.0, 0.95, 1.0), 0.04, 2.0, 10, 7)
		f.revolution([Vector2(0.19, 1.60), Vector2(0.24, 1.68), Vector2(0.17, 1.74)], Formes.CORAIL, Transform3D.IDENTITY, 10)
		f.revolution([Vector2(0.62, 1.94), Vector2(0.58, 2.00), Vector2(0.30, 2.04), Vector2(0.24, 2.36), Vector2(0.10, 2.44), Vector2(0, 2.44)], Formes.AMBRE, Transform3D.IDENTITY, 12)
		f.revolution([Vector2(0.62, 1.94), Vector2(0, 1.99)], Formes.AMBRE.darkened(0.25), Transform3D.IDENTITY, 12)
		f.revolution([Vector2(0.305, 2.03), Vector2(0.285, 2.14)], Formes.CORAIL, Transform3D.IDENTITY, 12))
	await forme_la(m, "P08", EPOUVANTAIL.x, EPOUVANTAIL.y, 0.9, 2.5, 1.0, -12.0)


## Moulin de jardin : quatre pales crème et corail sur un mât. Une rotation toutes les 9 s.
func _moulin() -> void:
	var p: Variant = await coin(au_bord("P06", MOULIN.x, MOULIN.y), [Vector3(0, 0, 0.9)], 4.0)
	if p != null:
		await QuartierPotager.dresser_moulin(self, p, 1.25)
