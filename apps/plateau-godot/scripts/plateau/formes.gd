extends RefCounted
## Petites formes du décor construites en code, dans le même esprit que les modèles Blender : rondeurs, arêtes
## cassées, couleur par sommet et bas un peu plus sombre. Tout un objet tient dans un seul maillage (un nœud),
## mis en cache par nom : dix buissons identiques ne coûtent qu’un calcul.
##
##   var m: ArrayMesh = Formes.fabriquer("baril", func(f): f.revolution(...))

const NUIT: Color = Color("0E1652")
const RELEVE: Color = Color("1C2A86")
const TRAIT: Color = Color("6D78C8")
const LAMPE: Color = Color("FFF3D6")
const BRUME: Color = Color("B9C2F0")
const ARGENT: Color = Color("DCE3FF")
const CORAIL: Color = Color("FF6B4A")
const LILAS: Color = Color("9670FF")
const CIEL: Color = Color("7AB4FF")
const FEUILLE: Color = Color("2FBF8C")
const FEUILLE_CLAIRE: Color = Color("8CEBC2")
const FEUILLE_SOMBRE: Color = Color("1F9E78")
const AMBRE: Color = Color("E9A35C")
const TERRE: Color = Color("C96F45")
const BRAISE: Color = Color("B8563A")

static var _cache: Dictionary = {}

var _sommets: PackedVector3Array = PackedVector3Array()
var _normales: PackedVector3Array = PackedVector3Array()
var _couleurs: PackedColorArray = PackedColorArray()


## Maillage en cache ; `dessin` reçoit une instance vierge et y ajoute ses pièces.
static func fabriquer(nom: String, dessin: Callable, bas: float = 0.80) -> ArrayMesh:
	if not _cache.has(nom):
		var f: RefCounted = new()
		dessin.call(f)
		_cache[nom] = f._maillage(bas)
	return _cache[nom]


## Le bas de l’objet est assombri (`bas` : facteur au pied) : il paraît posé, pas collé.
func _maillage(bas: float) -> ArrayMesh:
	var mini: float = 1e9
	var maxi: float = -1e9
	for v: Vector3 in _sommets:
		mini = minf(mini, v.y)
		maxi = maxf(maxi, v.y)
	var haut: float = maxf(maxi - mini, 0.01)
	for i: int in range(_couleurs.size()):
		var k: float = lerpf(bas, 1.0, smoothstep(0.0, 0.55, (_sommets[i].y - mini) / haut))
		var c: Color = _couleurs[i]
		_couleurs[i] = Color(c.r * k, c.g * k, c.b * lerpf(k, 1.0, 0.25))
	var arr: Array = []
	arr.resize(Mesh.ARRAY_MAX)
	arr[Mesh.ARRAY_VERTEX] = _sommets
	arr[Mesh.ARRAY_NORMAL] = _normales
	arr[Mesh.ARRAY_COLOR] = _couleurs
	var m: ArrayMesh = ArrayMesh.new()
	m.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
	return m


## Triangle tourné vers l’extérieur (face avant horaire chez Godot), d’après la somme de ses normales.
func _tri(a: Vector3, b: Vector3, c: Vector3, na: Vector3, nb: Vector3, nc: Vector3, teinte: Color) -> void:
	var n: Vector3 = (c - a).cross(b - a)
	if n.length_squared() < 1e-12:
		return
	if n.dot(na + nb + nc) < 0.0:
		_sommets.append_array(PackedVector3Array([a, c, b]))
		_normales.append_array(PackedVector3Array([na, nc, nb]))
	else:
		_sommets.append_array(PackedVector3Array([a, b, c]))
		_normales.append_array(PackedVector3Array([na, nb, nc]))
	_couleurs.append_array(PackedColorArray([teinte, teinte, teinte]))


func _facette(points: Array, centre: Vector3, teinte: Color) -> void:
	var n: Vector3 = ((points[2] as Vector3) - (points[0] as Vector3)).cross((points[1] as Vector3) - (points[0] as Vector3)).normalized()
	if n.dot((points[0] as Vector3) - centre) < 0.0:
		n = -n
	for i: int in range(1, points.size() - 1):
		_tri(points[0], points[i], points[i + 1], n, n, n, teinte)


## Tourne un profil [Vector2(rayon, hauteur)…] autour de Y. Les angles vifs du profil restent vifs.
func revolution(profil: Array, teinte: Color, t: Transform3D = Transform3D.IDENTITY, cotes: int = 16) -> void:
	var nb: int = profil.size() - 1
	var seg: Array[Vector2] = []
	for k: int in range(nb):
		var d: Vector2 = (profil[k + 1] as Vector2) - (profil[k] as Vector2)
		seg.append(Vector2(d.y, -d.x).normalized())
	var base: Basis = t.basis.inverse().transposed()
	for k: int in range(nb):
		var n0: Vector2 = seg[k]
		var n1: Vector2 = seg[k]
		if k > 0 and seg[k].dot(seg[k - 1]) > 0.7:
			n0 = (seg[k] + seg[k - 1]).normalized()
		if k < nb - 1 and seg[k].dot(seg[k + 1]) > 0.7:
			n1 = (seg[k] + seg[k + 1]).normalized()
		var p0: Vector2 = profil[k]
		var p1: Vector2 = profil[k + 1]
		for i: int in range(cotes):
			var a: float = TAU * i / cotes
			var b: float = TAU * (i + 1) / cotes
			var ca: Vector3 = Vector3(cos(a), 0, sin(a))
			var cb: Vector3 = Vector3(cos(b), 0, sin(b))
			var v00: Vector3 = t * (ca * p0.x + Vector3(0, p0.y, 0))
			var v01: Vector3 = t * (cb * p0.x + Vector3(0, p0.y, 0))
			var v10: Vector3 = t * (ca * p1.x + Vector3(0, p1.y, 0))
			var v11: Vector3 = t * (cb * p1.x + Vector3(0, p1.y, 0))
			var n00: Vector3 = (base * (ca * n0.x + Vector3(0, n0.y, 0))).normalized()
			var n01: Vector3 = (base * (cb * n0.x + Vector3(0, n0.y, 0))).normalized()
			var n10: Vector3 = (base * (ca * n1.x + Vector3(0, n1.y, 0))).normalized()
			var n11: Vector3 = (base * (cb * n1.x + Vector3(0, n1.y, 0))).normalized()
			_tri(v00, v10, v11, n00, n10, n11, teinte)
			_tri(v00, v11, v01, n00, n11, n01, teinte)


## Boule un peu cabossée (`bosses`), aplatie par `echelle`.
func boule(r: float, teinte: Color, centre: Vector3, echelle: Vector3 = Vector3.ONE, bosses: float = 0.0, graine: float = 0.0, cotes: int = 12, etages: int = 7) -> void:
	var grille: Array = []
	for j: int in range(etages + 1):
		var th: float = PI * j / etages
		var ligne: Array = []
		for i: int in range(cotes):
			var ph: float = TAU * (i + 0.5 * (j % 2)) / cotes
			var d: Vector3 = Vector3(sin(th) * cos(ph), cos(th), sin(th) * sin(ph))
			var k: float = 1.0 + bosses * (sin(d.x * 4.1 + graine) * sin(d.y * 3.7 + graine * 1.7) + 0.6 * sin(d.z * 5.3 + graine * 2.3))
			ligne.append([centre + d * r * k * echelle, (d / echelle).normalized()])
		grille.append(ligne)
	for j: int in range(etages):
		for i: int in range(cotes):
			var i2: int = (i + 1) % cotes
			var a: Array = grille[j][i]
			var b: Array = grille[j][i2]
			var c: Array = grille[j + 1][i]
			var d: Array = grille[j + 1][i2]
			if j % 2 == 0:
				_tri(a[0], c[0], b[0], a[1], c[1], b[1], teinte)
				_tri(b[0], c[0], d[0], b[1], c[1], d[1], teinte)
			else:
				_tri(a[0], c[0], d[0], a[1], c[1], d[1], teinte)
				_tri(a[0], d[0], b[0], a[1], d[1], b[1], teinte)


## Boîte aux arêtes cassées (`biseau`).
func boite(taille: Vector3, teinte: Color, t: Transform3D = Transform3D.IDENTITY, biseau: float = 0.05) -> void:
	var h: Vector3 = taille * 0.5
	var b: float = minf(biseau, minf(h.x, minf(h.y, h.z)) * 0.6)
	var centre: Vector3 = t.origin
	var px: Dictionary = {}
	var py: Dictionary = {}
	var pz: Dictionary = {}
	for sx: int in [-1, 1]:
		for sy: int in [-1, 1]:
			for sz: int in [-1, 1]:
				var s: Vector3i = Vector3i(sx, sy, sz)
				px[s] = t * Vector3(sx * h.x, sy * (h.y - b), sz * (h.z - b))
				py[s] = t * Vector3(sx * (h.x - b), sy * h.y, sz * (h.z - b))
				pz[s] = t * Vector3(sx * (h.x - b), sy * (h.y - b), sz * h.z)
	for s: int in [-1, 1]:
		_facette([px[Vector3i(s, -1, -1)], px[Vector3i(s, 1, -1)], px[Vector3i(s, 1, 1)], px[Vector3i(s, -1, 1)]], centre, teinte)
		_facette([py[Vector3i(-1, s, -1)], py[Vector3i(1, s, -1)], py[Vector3i(1, s, 1)], py[Vector3i(-1, s, 1)]], centre, teinte)
		_facette([pz[Vector3i(-1, -1, s)], pz[Vector3i(1, -1, s)], pz[Vector3i(1, 1, s)], pz[Vector3i(-1, 1, s)]], centre, teinte)
		for u: int in [-1, 1]:
			_facette([px[Vector3i(s, u, -1)], px[Vector3i(s, u, 1)], py[Vector3i(s, u, 1)], py[Vector3i(s, u, -1)]], centre, teinte)
			_facette([px[Vector3i(s, -1, u)], px[Vector3i(s, 1, u)], pz[Vector3i(s, 1, u)], pz[Vector3i(s, -1, u)]], centre, teinte)
			_facette([py[Vector3i(-1, s, u)], py[Vector3i(1, s, u)], pz[Vector3i(1, s, u)], pz[Vector3i(-1, s, u)]], centre, teinte)
			for v: int in [-1, 1]:
				_facette([px[Vector3i(s, u, v)], py[Vector3i(s, u, v)], pz[Vector3i(s, u, v)]], centre, teinte)


## Planche découpée selon `contour` (dans le plan x, y), de la profondeur `z0` à `z1`, tranche comprise.
func plaque(contour: PackedVector2Array, z0: float, z1: float, face: Color, tranche: Color) -> void:
	var c: PackedVector2Array = contour.duplicate()
	if Geometry2D.is_polygon_clockwise(c):
		c.reverse()
	var ids: PackedInt32Array = Geometry2D.triangulate_polygon(c)
	for k: int in range(0, ids.size(), 3):
		for cote: Array in [[z1, Vector3.BACK, face], [z0, Vector3.FORWARD, tranche]]:
			var p: Array[Vector3] = []
			for i: int in range(3):
				p.append(Vector3(c[ids[k + i]].x, c[ids[k + i]].y, cote[0]))
			_tri(p[0], p[1], p[2], cote[1], cote[1], cote[1], cote[2])
	for i: int in range(c.size()):
		var a2: Vector2 = c[i]
		var b2: Vector2 = c[(i + 1) % c.size()]
		var n: Vector3 = Vector3(b2.y - a2.y, a2.x - b2.x, 0).normalized()
		var a0: Vector3 = Vector3(a2.x, a2.y, z0)
		var b0: Vector3 = Vector3(b2.x, b2.y, z0)
		var a1: Vector3 = Vector3(a2.x, a2.y, z1)
		var b1: Vector3 = Vector3(b2.x, b2.y, z1)
		_tri(a0, b0, b1, n, n, n, tranche)
		_tri(a0, b1, a1, n, n, n, tranche)


## Feuille ou brin : lame épaisse qui part de `pied`, penche vers `dir` et finit en pointe.
func brin(pied: Vector3, dir: Vector3, longueur: float, largeur: float, teinte: Color) -> void:
	var cote: Vector3 = dir.cross(Vector3.UP).normalized() * largeur * 0.5
	var mil: Vector3 = pied + Vector3(0, longueur * 0.62, 0) + dir * longueur * 0.22
	var bout: Vector3 = pied + Vector3(0, longueur * 0.92, 0) + dir * longueur * 0.62
	var dos: Vector3 = -dir * largeur * 0.35
	for f: Array in [[pied - cote * 0.7, mil - cote, mil + dos], [pied - cote * 0.7, mil + dos, pied + dos * 0.7], [pied + cote * 0.7, mil + dos, mil + cote],
			[pied + cote * 0.7, pied + dos * 0.7, mil + dos], [pied - cote * 0.7, pied + cote * 0.7, mil + cote], [pied - cote * 0.7, mil + cote, mil - cote],
			[mil - cote, bout, mil + dos], [mil + cote, mil + dos, bout], [mil - cote, mil + cote, bout]]:
		_facette(f, pied + (mil - pied) * 0.6 + dir * largeur * 0.05, teinte)


static func a(pos: Vector3, rot_deg: Vector3 = Vector3.ZERO, echelle: float = 1.0) -> Transform3D:
	return Transform3D(Basis.from_euler(rot_deg * (PI / 180.0)).scaled(Vector3.ONE * echelle), pos)


# ---------------------------------------------------------------- objets communs aux quartiers

static func buisson(variante: int = 0) -> ArrayMesh:
	return fabriquer("buisson%d" % variante, func(f: RefCounted) -> void:
		f.boule(0.62, FEUILLE, Vector3(0, 0.40, 0), Vector3(1.1, 0.85, 1.0), 0.05, 1.0 + variante)
		f.boule(0.44, FEUILLE_SOMBRE, Vector3(-0.58, 0.28, 0.10), Vector3(1.0, 0.85, 1.0), 0.05, 2.0 + variante, 10, 6)
		f.boule(0.38, FEUILLE_CLAIRE, Vector3(0.52, 0.30, 0.22), Vector3(1.0, 0.85, 1.0), 0.05, 3.0 + variante, 10, 6)
		if variante > 0:
			for p: Vector3 in [Vector3(-0.15, 0.86, 0.30), Vector3(0.28, 0.72, 0.45), Vector3(-0.42, 0.62, 0.36), Vector3(0.10, 0.52, 0.62)]:
				f.boule(0.085, CORAIL if variante == 1 else LILAS, p, Vector3.ONE, 0.0, 0.0, 7, 4))


static func touffe(teinte: Color = FEUILLE) -> ArrayMesh:
	return fabriquer("touffe" + teinte.to_html(false), func(f: RefCounted) -> void:
		for i: int in range(6):
			var ang: float = TAU * i / 6.0 + 0.4
			var d: Vector3 = Vector3(cos(ang), 0, sin(ang))
			f.brin(d * 0.07, d, 0.50 + 0.12 * (i % 3), 0.15, teinte if i % 2 == 0 else teinte.lightened(0.22)))


## Trois ou cinq fleurs rondes sur leur tige, avec une rosette de feuilles au pied.
static func fleurs(teinte: Color, coeur: Color) -> ArrayMesh:
	return fabriquer("fleurs" + teinte.to_html(false), func(f: RefCounted) -> void:
		var pieds: Array = [[Vector3(0, 0, 0), 0.62, 0.17], [Vector3(0.34, 0, 0.16), 0.46, 0.14], [Vector3(-0.30, 0, 0.22), 0.50, 0.15], [Vector3(0.06, 0, -0.32), 0.48, 0.13]]
		for q: Array in pieds:
			var p: Vector3 = q[0]
			var h: float = q[1]
			var r: float = q[2]
			f.revolution([Vector2(0.035, 0), Vector2(0.03, h)], FEUILLE_SOMBRE, a(p), 5)
			for i: int in range(5):
				var ang: float = TAU * i / 5.0 + h * 9.0
				f.boule(r * 0.62, teinte, p + Vector3(cos(ang) * r * 0.72, h, sin(ang) * r * 0.72), Vector3(1.0, 0.5, 1.0), 0.0, 0.0, 5, 3)
			f.boule(r * 0.55, coeur, p + Vector3(0, h + r * 0.16, 0), Vector3(1, 0.7, 1), 0.0, 0.0, 6, 3)
			for i: int in range(3):
				var ang: float = TAU * i / 3.0 + h * 5.0
				f.brin(p, Vector3(cos(ang), 0, sin(ang)), 0.24, 0.11, FEUILLE))


static func caillou(graine: int, teinte: Color) -> ArrayMesh:
	return fabriquer("caillou%d%s" % [graine, teinte.to_html(false)], func(f: RefCounted) -> void:
		f.boule(0.5, teinte, Vector3(0, 0.24, 0), Vector3(1.15, 0.78, 0.95), 0.13, graine * 1.9, 9, 6)
		f.boule(0.26, teinte.darkened(0.14), Vector3(0.58, 0.10, 0.22), Vector3(1.1, 0.8, 1.0), 0.13, graine * 2.7, 8, 5))


static func caisse(teinte: Color = AMBRE) -> ArrayMesh:
	return fabriquer("caisse" + teinte.to_html(false), func(f: RefCounted) -> void:
		f.boite(Vector3(0.80, 0.62, 0.80), teinte.darkened(0.16), a(Vector3(0, 0.31, 0)), 0.03)
		for y: float in [0.08, 0.54]:
			f.boite(Vector3(0.88, 0.13, 0.88), teinte, a(Vector3(0, y, 0)), 0.03)
		for sx: float in [-0.39, 0.39]:
			for sz: float in [-0.39, 0.39]:
				f.boite(Vector3(0.12, 0.62, 0.12), teinte.lightened(0.12), a(Vector3(sx, 0.31, sz)), 0.02))


## Cagette débordant de fruits ronds.
static func cagette(fruit: Color) -> ArrayMesh:
	return fabriquer("cagette" + fruit.to_html(false), func(f: RefCounted) -> void:
		f.boite(Vector3(0.96, 0.10, 0.70), BRAISE, a(Vector3(0, 0.06, 0)), 0.02)
		for y: float in [0.16, 0.36]:
			for sz: float in [-0.35, 0.35]:
				f.boite(Vector3(1.0, 0.14, 0.06), AMBRE, a(Vector3(0, y, sz)), 0.02)
			for sx: float in [-0.48, 0.48]:
				f.boite(Vector3(0.06, 0.14, 0.72), AMBRE.darkened(0.1), a(Vector3(sx, y, 0)), 0.02)
		for i: int in range(3):
			for j: int in range(2):
				f.boule(0.18, fruit, Vector3(-0.29 + 0.29 * i, 0.40 + 0.04 * ((i + j) % 2), -0.16 + 0.32 * j), Vector3(1, 0.92, 1), 0.0, 0.0, 9, 6)
		f.boule(0.18, fruit.lightened(0.12), Vector3(-0.12, 0.62, 0.02), Vector3(1, 0.92, 1), 0.0, 0.0, 9, 6))


static func baril(teinte: Color) -> ArrayMesh:
	return fabriquer("baril" + teinte.to_html(false), func(f: RefCounted) -> void:
		f.revolution([Vector2(0, 0), Vector2(0.34, 0), Vector2(0.37, 0.05), Vector2(0.37, 0.30)], teinte, Transform3D.IDENTITY, 11)
		f.revolution([Vector2(0.37, 0.30), Vector2(0.41, 0.33), Vector2(0.41, 0.42), Vector2(0.37, 0.45)], LAMPE, Transform3D.IDENTITY, 11)
		f.revolution([Vector2(0.37, 0.45), Vector2(0.37, 0.80), Vector2(0.33, 0.86), Vector2(0.26, 0.86), Vector2(0.25, 0.82), Vector2(0, 0.82)], teinte, Transform3D.IDENTITY, 11))


## Butte de terre labourée, allongée sur x.
static func butte() -> ArrayMesh:
	return fabriquer("butte", func(f: RefCounted) -> void:
		f.boule(1.0, TERRE, Vector3(0, -0.02, 0), Vector3(2.0, 0.24, 0.42), 0.02, 1.3, 16, 6), 0.85)
