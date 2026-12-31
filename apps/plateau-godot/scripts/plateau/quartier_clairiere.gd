class_name QuartierClairiere
extends Quartier
## La Clairière, cœur du plateau : une pelouse ronde tondue en cercles autour de la Citerne (dessinée par l’ombrage du
## sol, voir `Terrain.dessiner_pelouse`), des massifs en couronne, et derrière la case C0, le Grand Tournesol et la Citerne.
## Tout le reste y est bas : c’est un carrefour, on doit voir les quatre routes.

## Places par rapport à la case C0, dans le repère de la caméra (x à droite, z vers elle).
## Place et taille du Tournesol trouvées par essais (`Regards`) : de tous les angles, tête tournée d’un côté ou de l’autre,
## il ne cache jamais plus de 22 % d’une case lointaine, et rien de la case suivie ni de ses voisines.
const PLACE_TOURNESOL: Vector2 = Vector2(5.5, -2.7)
const ECHELLE_TOURNESOL: float = 0.9
const PLACE_CITERNE: Vector2 = Vector2(-3.8, -4.1)
## Rayon et hauteur (m) de ce qui pourrait cacher une case. La fleur, elle, laisse passer le regard sous elle.
const EMPRISE_TIGE: Vector2 = Vector2(0.7, 3.4)
const EMPRISE_CITERNE: Vector2 = Vector2(1.45, 1.75)
const RAYON_MOTTE: float = 1.40
## La pelouse, et le cercle que les quartiers voisins laissent libre (m).
const RAYON_PELOUSE: float = 8.3
const RAYON_RESERVE: float = 10.5
const RAYON_MASSIFS: float = 5.3
const NB_HAIES: int = 32

var tournesol: Tournesol
var citerne: Citerne
var centre: Vector2 = Vector2.ZERO
var _haies: Array[Vector2] = []


func _attractions() -> void:
	var cid: String = donnees.case_de_type("citerne")
	if cid == "":
		return
	var c: Vector3 = donnees.position_case(cid)
	centre = Vector2(c.x, c.z)
	yaw_camera = donnees.angle(cid)
	terrain.dessiner_pelouse(centre, RAYON_PELOUSE)
	if donnees.a_mecanique("tournesol"):
		tournesol = Tournesol.new()
		tournesol.name = "Tournesol"
		_poser_fixe(tournesol, PLACE_TOURNESOL, EMPRISE_TIGE, RAYON_MOTTE)
		tournesol.construire()
		tournesol.scale = Vector3.ONE * ECHELLE_TOURNESOL
		attractions["tournesol"] = tournesol
	citerne = Citerne.new()
	citerne.name = "Citerne"
	_poser_fixe(citerne, PLACE_CITERNE, EMPRISE_CITERNE, EMPRISE_CITERNE.x)
	citerne.construire()
	attractions["citerne"] = citerne


func _poser_fixe(n: Node3D, place: Vector2, emprise: Vector2, au_sol: float) -> void:
	var p: Vector2 = centre + vers_plan(place)
	if occupation.masque(p, emprise.x, terrain.hauteur_sol(p.x, p.y) + emprise.y):
		push_warning("%s cache une case depuis la caméra de suivi" % n.name)
	n.position = Vector3(p.x, altitude(p, au_sol, 0.7), p.y)
	n.rotation_degrees.y = yaw_camera
	add_child(n)
	occupation.occuper(p, au_sol)
	_scenes.append(p)


func _decorer() -> void:
	if citerne == null:
		return
	await _massifs()
	await _haie()
	var fleurs: Array = [Formes.fleurs(Formes.LAMPE, Formes.AMBRE), Formes.touffe(), Formes.fleurs(Formes.LILAS, Formes.LAMPE)]
	for i: int in range(5):
		var p: Variant = await lieu([Vector3(0, 0, 0.8)], 0.6, 2.8, 1.3, 4.0)
		if p != null:
			await plantes(p, 0.9, 3, [fleurs[i % 3], fleurs[(i + 1) % 3]])


## Couronne de massifs bordés de pierres, ouverte sur les quatre routes.
func _massifs() -> void:
	for i: int in range(24):
		var a: float = TAU * i / 24.0
		var p: Vector2 = centre + Vector2.from_angle(a) * RAYON_MASSIFS
		if not tient(p, [Vector3(0, 0, 0.80)], 0.7):
			continue
		await Tranches.ceder(self)
		var n: MeshInstance3D = piece(_massif(i % 3), true)
		n.position = Vector3(p.x, altitude(p, 0.8), p.y)
		n.rotation.y = -a - PI / 2.0
		add_child(n)
		occupation.occuper(p, 0.55)


## Haricot de terre de 1,5 m, tourné vers le centre : rang de fleurs hautes derrière, basses devant.
static func _massif(variante: int) -> ArrayMesh:
	var teintes: Array = [[Formes.CORAIL, Formes.LAMPE], [Color("FF9FC4"), Formes.LAMPE], [Formes.LAMPE, Formes.CORAIL]]
	return Formes.fabriquer("massif%d" % variante, func(f: RefCounted) -> void:
		f.boule(1.0, Color("A5583F"), Vector3(0, -0.04, 0), Vector3(0.80, 0.20, 0.52), 0.0, 0.0, 14, 5)
		for i: int in range(5):
			var x: float = -0.56 + 0.28 * i
			var h: float = 0.32 + 0.10 * (1 - i % 2)
			var z: float = 0.12 * (1.0 if i % 2 else -1.0)
			f.brin(Vector3(x, 0.10, z), Vector3(0.2, 0, 1.0 if i % 2 else -1.0).normalized(), 0.36, 0.16, Formes.FEUILLE)
			f.boule(0.185, (teintes[variante] as Array)[0], Vector3(x, h, z), Vector3(1.0, 0.72, 1.0), 0.0, 0.0, 7, 4)
			f.boule(0.085, (teintes[variante] as Array)[1], Vector3(x, h + 0.12, z + 0.02), Vector3(1, 0.7, 1), 0.0, 0.0, 5, 3))


## Haie basse taillée au bord de la pelouse, coupée par les routes et les quais.
func _haie() -> void:
	var r: float = RAYON_PELOUSE + 0.50
	for i: int in range(NB_HAIES):
		var a: float = TAU * i / NB_HAIES
		var p: Vector2 = centre + Vector2.from_angle(a) * r
		var cote: Vector2 = Vector2.from_angle(a + PI / 2.0) * 0.5
		if not (tient(p - cote, [Vector3(0, 0, 0.42)], 0.6) and tient(p + cote, [Vector3(0, 0, 0.42)], 0.6)):
			continue
		await Tranches.ceder(self)
		var n: MeshInstance3D = piece(_troncon_de_haie(i % 2), true)
		n.position = Vector3(p.x, altitude(p, 0.7), p.y)
		n.rotation.y = -a - PI / 2.0
		add_child(n)
		_haies.append(p)
	for p: Vector2 in _haies:
		occupation.occuper(p, 0.8)


## 1,55 m de buis, ses fleurs sur le dessus.
static func _troncon_de_haie(variante: int) -> ArrayMesh:
	return Formes.fabriquer("haie%d" % variante, func(f: RefCounted) -> void:
		for k: int in range(3):
			f.boule(0.42, Formes.FEUILLE, Vector3(-0.50 + 0.50 * k, 0.22, 0), Vector3(1.0, 0.92, 0.88), 0.0, 0.0, 9, 5)
		for k: int in range(3):
			f.boule(0.115, Formes.LAMPE if variante == 0 else Color("FF9FC4"), Vector3(-0.50 + 0.50 * k, 0.56, 0.12 - 0.22 * (k % 2)), Vector3(1.0, 0.75, 1.0), 0.0, 0.0, 6, 3))
