class_name QuartierLanternes
extends QuartierQuai
## Le quai des Lanternes : un grand mât d’où descendent quatre cordes de lanternes, des guirlandes le long du chemin.

const HAUT_MAT: float = 6.2
const RAYON_MAT: float = 2.25


func _decorer() -> void:
	await _mat_aux_lanternes()
	await garnir_quai()
	await guirlande(bord("P10", "P12", 0.5, 1.46), bord("P10", "P12", 0.5, 0.0), 0.84)

	await lanterne_au_bord("P06", "P07", 0.62)
	for l: Array in [["P07", "P08", 0.5, -1.0], ["P08", "P09", 0.5, -1.0], ["P09", "P10", 0.5, -1.0], ["P10", "P11", 0.5, -1.0], ["P11", "P12", 0.5, -1.0]]:
		await pieux(l[0], l[1], l[2], l[3])
	await objet("baril", baril(), pres("P08", 1.9, -3.9), 0.0, 0.46, 0.95)
	caisse_perdue(pres("P08", 0.4, 3.9), 0.9, 25.0)


## Le repère du quartier : on le voit de partout, et de nuit c’est le point le plus clair du port.
func _mat_aux_lanternes() -> void:
	var emprise: Array = [Vector3(0, 0, 0.6)]
	for i: int in range(4):
		var d: Vector2 = Vector2.from_angle(TAU * (i + 0.5) / 4.0) * RAYON_MAT
		emprise.append(Vector3(d.x, d.y, 0.3))
	var p: Vector2 = pres("P08", -0.4, -5.6)
	var n: Node3D = await poser("mât aux lanternes", piece(_mat()), p, 0.0, emprise, HAUT_MAT)
	if n == null:
		return
	for i: int in range(4):
		for k: int in range(3):
			port.eclairer(n.transform * (_corde(i, _place(k)) + Vector3(0, -0.36, 0)))
	port.eclairer(n.transform * Vector3(0, HAUT_MAT - 0.3, 0))


static func _place(k: int) -> float:
	return 0.24 + 0.26 * k


## Point de la corde `i`, de la tête du mât (t = 0) à son poteau (t = 1) : elle pend un peu.
static func _corde(i: int, t: float) -> Vector3:
	var d: Vector2 = Vector2.from_angle(TAU * (i + 0.5) / 4.0) * RAYON_MAT
	var haut: Vector3 = Vector3(0, HAUT_MAT - 0.9, 0)
	var bas: Vector3 = Vector3(d.x, 1.75, d.y)
	return haut.lerp(bas, t) - Vector3(0, 0.55 * sin(PI * t), 0)


static func _mat() -> ArrayMesh:
	return Formes.fabriquer("port_mat_lanternes", func(f: RefCounted) -> void:
		f.boite(Vector3(1.1, 0.40, 1.1), BOIS_SOMBRE, Formes.a(Vector3(0, 0.2, 0), Vector3(0, 45, 0)), 0.06)
		f.revolution([Vector2(0.26, 0.35), Vector2(0.17, HAUT_MAT - 0.8), Vector2(0, HAUT_MAT - 0.8)], BOIS, Transform3D.IDENTITY, 8)
		for y: float in [1.1, 3.2]:
			f.revolution([Vector2(0.20, y), Vector2(0.30, y), Vector2(0.28, y + 0.22), Vector2(0.18, y + 0.22)], CUIVRE, Transform3D.IDENTITY, 8)
		# le fanal de tête
		f.revolution([Vector2(0.16, HAUT_MAT - 0.86), Vector2(0.46, HAUT_MAT - 0.80), Vector2(0.46, HAUT_MAT - 0.68), Vector2(0, HAUT_MAT - 0.68)], CUIVRE, Transform3D.IDENTITY, 8)
		f.revolution([Vector2(0.30, HAUT_MAT - 0.68), Vector2(0.40, HAUT_MAT - 0.35), Vector2(0.26, HAUT_MAT - 0.02), Vector2(0, HAUT_MAT - 0.02)], LAMPE, Transform3D.IDENTITY, 8)
		f.revolution([Vector2(0.44, HAUT_MAT - 0.04), Vector2(0.44, HAUT_MAT + 0.06), Vector2(0, HAUT_MAT + 0.42)], CUIVRE, Transform3D.IDENTITY, 8)
		for i: int in range(4):
			var d: Vector2 = Vector2.from_angle(TAU * (i + 0.5) / 4.0) * RAYON_MAT
			f.boite(Vector3(0.26, 1.85, 0.26), BOIS_CLAIR, Formes.a(Vector3(d.x, 0.92, d.y)), 0.04)
			f.boite(Vector3(0.36, 0.14, 0.36), CUIVRE, Formes.a(Vector3(d.x, 1.88, d.y)), 0.03)
			for k: int in range(8):
				var a: Vector3 = _corde(i, k / 8.0)
				var b: Vector3 = _corde(i, (k + 1) / 8.0)
				var axe: Vector3 = (b - a).normalized()
				var cote: Vector3 = axe.cross(Vector3.UP).normalized()
				f.revolution([Vector2(0.045, 0), Vector2(0.045, a.distance_to(b))], CORDE, Transform3D(Basis(cote, axe, cote.cross(axe)), a), 5)
			for k: int in range(3):
				var c: Vector3 = _corde(i, _place(k))
				f.revolution([Vector2(0, -0.66), Vector2(0.16, -0.66), Vector2(0.24, -0.38), Vector2(0.15, -0.12), Vector2(0, -0.12)], LAMPE, Formes.a(c), 6)
				f.revolution([Vector2(0.19, -0.14), Vector2(0.19, -0.06), Vector2(0, 0.02)], CUIVRE, Formes.a(c), 6), 0.85)
