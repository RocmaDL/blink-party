class_name ModelesRoulette
extends RefCounted
## Les pièces de la roulette à tartes. Chaque pièce vient de `assets/modeles/roulette_<nom>.glb` dès qu’il existe ; sinon une
## forme simple aux mêmes mesures prend sa place. Rien ne reste en mémoire après le mini-jeu : `oublier` vide ce que
## `OutilsMesh` et `Astres` ont gardé pour ces pièces.

const CHEMIN: String = "res://assets/modeles/roulette_%s.glb"
const NUIT: Color = Color("0E1652")
const LAMPE: Color = Color("FFF3D6")
const BRUME: Color = Color("B9C2F0")
const CORAIL: Color = Color("FF6B4A")
const TURQUOISE: Color = Color("33D69F")
const ROSE: Color = Color("FF6FD8")
const TERRE: Color = Color("C96F45")
const BOIS: Color = Color("D98A55")
const AMBRE: Color = Color("E9A35C")
const ACIER: Color = Color("4A5BC4")
const CREME: Color = Color("FFF8EA")

## Épaisseur du contour, si ce n’est pas 3,5 : le contour dessine l’objet une deuxième fois, la barbe de crème s’en passe.
const CONTOURS: Dictionary = {"creme_2": 0.0, "guinguette": 3.0}
## Par où l’on tient chaque gadget : ce point de son modèle devient l’origine (le verre de la loupe, un peu plus bas).
const TENUS: Dictionary = {
	"loupe": Vector3(-0.15, 0.62, 0), "serviette": Vector3(0, 0.7, 0), "gouteur": Vector3(0, 0.75, 0),
	"double_creme": Vector3(0, 0.65, 0), "ficelle": Vector3(0, 0.55, 0),
}
const TAILLE_TENU: float = 0.72

static var _habilles: Array = []
static var _peints: Array = []


static func existe(nom: String) -> bool:
	return ResourceLoader.exists(CHEMIN % nom)


static func piece(nom: String) -> Node3D:
	if existe(nom):
		var inst: Node3D = (load(CHEMIN % nom) as PackedScene).instantiate() as Node3D
		habiller(inst, float(CONTOURS.get(nom, 3.5)))
		if not TENUS.has(nom):
			return inst
		var tenu: Node3D = Node3D.new()    # un gadget se tient par le milieu ; son modèle est posé sur son pied
		inst.scale = Vector3.ONE * TAILLE_TENU
		inst.position = -(TENUS[nom] as Vector3) * TAILLE_TENU
		tenu.add_child(inst)
		return tenu
	var n: Node3D = Node3D.new()
	n.name = nom.capitalize()
	match nom:
		"table": _table(n)
		"anneau": _anneau(n)
		"socle": _socle(n)
		"canon": _canon(n)
		"manivelle": _manivelle(n)
		"tarte": _tarte(n)
		"boite_confettis": _boule_confettis(n)
		"yeux": _yeux(n)
		"creme": _creme(n)
		"loupe": _loupe(n)
		"serviette": _serviette(n)
		"gouteur": _cuillere(n)
		"double_creme": _poche(n)
		"ficelle": _pelote(n)
	return n


## Un modèle que le plateau a déjà : sa copie reste au plateau.
static func du_plateau(nom: String) -> Node3D:
	return OutilsMesh.modele("res://assets/modeles/%s.glb" % nom)


## Pièce dont le liseré prend la couleur du joueur (`Astres.peindre`).
static func piece_peinte(nom: String, couleur: Color) -> Node3D:
	if existe(nom):
		var avant: int = Astres._peints.size()
		var habilles: int = OutilsMesh._cache_habille.size()
		var n: Node3D = Astres.modele_peint(CHEMIN % nom, couleur)
		_peints.append_array(Astres._peints.keys().slice(avant))
		_habilles.append_array(OutilsMesh._cache_habille.keys().slice(habilles))
		return n
	var place: Node3D = Node3D.new()
	poser(place, cylindre(0.72, 0.78, 0.06, 28), LAMPE, Vector3(0, 0.03, 0))
	poser(place, cylindre(0.60, 0.60, 0.03, 28), couleur, Vector3(0, 0.07, 0), Vector3.ZERO, 0.0)
	return place


## Place d’une ancre du modèle, ou `defaut` s’il ne l’a pas.
static func ancre(modele: Node3D, nom: String, defaut: Vector3 = Vector3.ZERO) -> Vector3:
	var a: Node3D = modele.find_child(nom, true, false) as Node3D
	return a.position if a != null else defaut


static func habiller(racine: Node, epaisseur: float = 3.5) -> void:
	var avant: int = OutilsMesh._cache_habille.size()
	OutilsMesh.habiller(racine, epaisseur > 0.0, maxf(epaisseur, 1.0))
	_habilles.append_array(OutilsMesh._cache_habille.keys().slice(avant))


static func oublier() -> void:
	for cle: Variant in _habilles:
		OutilsMesh._cache_habille.erase(cle)
	for cle: Variant in _peints:
		Astres._peints.erase(cle)
	_habilles.clear()
	_peints.clear()


# ---------------------------------------------------------------- petites formes

static func cylindre(bas: float, haut: float, h: float, cotes: int = 28) -> CylinderMesh:
	var m: CylinderMesh = CylinderMesh.new()
	m.bottom_radius = bas
	m.top_radius = haut
	m.height = h
	m.radial_segments = cotes
	m.rings = 1
	return m


static func boule(r: float, cotes: int = 14) -> SphereMesh:
	var m: SphereMesh = SphereMesh.new()
	m.radius = r
	m.height = r * 2.0
	m.radial_segments = cotes
	m.rings = maxi(cotes / 2, 3)
	return m


static func tore(interieur: float, exterieur: float, cotes: int = 28, tour: int = 8) -> TorusMesh:
	var m: TorusMesh = TorusMesh.new()
	m.inner_radius = interieur
	m.outer_radius = exterieur
	m.rings = cotes
	m.ring_segments = tour
	return m


static func boite(t: Vector3) -> BoxMesh:
	var m: BoxMesh = BoxMesh.new()
	m.size = t
	return m


static func poser(parent: Node3D, forme: Mesh, couleur: Color, p: Vector3 = Vector3.ZERO, r: Vector3 = Vector3.ZERO, contour: float = 3.5) -> MeshInstance3D:
	var mi: MeshInstance3D = OutilsMesh.primitive(forme, couleur, contour > 0.0, contour)
	mi.position = p
	mi.rotation_degrees = r
	parent.add_child(mi)
	return mi


## Plusieurs boules fondues en un seul maillage : crème, fumée. `points` : (x, y, z, rayon).
static func grappe(points: Array[Vector4], cotes: int = 10) -> ArrayMesh:
	var st: SurfaceTool = SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for p: Vector4 in points:
		st.append_from(boule(p.w, cotes), 0, Transform3D(Basis.IDENTITY, Vector3(p.x, p.y, p.z)))
	return st.commit()


static func _marque(n: Node3D, nom: String, p: Vector3) -> void:
	var a: Node3D = Node3D.new()
	a.name = nom
	a.position = p
	n.add_child(a)


# ---------------------------------------------------------------- formes de secours, tant que le modèle manque

static func _table(n: Node3D) -> void:
	poser(n, cylindre(4.3, 4.3, 0.16, 56), LAMPE, Vector3(0, 0.82, 0))
	poser(n, cylindre(4.32, 4.32, 0.10, 56), CORAIL, Vector3(0, 0.70, 0), Vector3.ZERO, 0.0)
	poser(n, cylindre(1.9, 1.4, 0.66, 24), BOIS, Vector3(0, 0.33, 0))


static func _anneau(n: Node3D) -> void:
	poser(n, cylindre(1.85, 1.75, 0.14, 40), CORAIL, Vector3(0, 0.07, 0))
	_marque(n, "Socle", Vector3(0, 0.14, 0))


static func _socle(n: Node3D) -> void:
	for c: float in [-0.66, 0.66]:
		poser(n, boite(Vector3(0.18, 1.15, 0.7)), BOIS, Vector3(c, 0.57, -0.05))
	var fleche: PrismMesh = PrismMesh.new()
	fleche.size = Vector3(0.6, 0.5, 0.10)
	poser(n, fleche, LAMPE, Vector3(0, 0.05, 1.45), Vector3(90, 0, 0))
	_marque(n, "Canon", Vector3(0, 1.0, 0))


static func _canon(n: Node3D) -> void:
	poser(n, cylindre(0.62, 0.46, 1.7), ACIER, Vector3(0, 0, 0.42), Vector3(90, 0, 0))
	poser(n, boule(0.62, 20), ACIER, Vector3(0, 0, -0.42))
	poser(n, tore(0.40, 0.62), CORAIL, Vector3(0, 0, 1.27), Vector3(90, 0, 0))
	poser(n, cylindre(0.38, 0.38, 0.05), NUIT, Vector3(0, 0, 1.30), Vector3(90, 0, 0), 0.0)
	poser(n, cylindre(0.20, 0.56, 0.56), LAMPE, Vector3(0, 0.80, -0.36))
	poser(n, cylindre(0.46, 0.46, 0.03), NUIT, Vector3(0, 1.09, -0.36), Vector3.ZERO, 0.0)
	_marque(n, "Bouche", Vector3(0, 0, 1.36))
	_marque(n, "Entonnoir", Vector3(0, 1.12, -0.36))
	_marque(n, "Manivelle", Vector3(0.78, 0, -0.3))


static func _manivelle(n: Node3D) -> void:
	poser(n, boite(Vector3(0.08, 0.5, 0.08)), BRUME, Vector3(0.06, 0.2, 0), Vector3.ZERO, 2.5)
	poser(n, boule(0.1, 10), CORAIL, Vector3(0.16, 0.45, 0), Vector3.ZERO, 2.5)


static func _yeux(n: Node3D) -> void:
	for c: float in [-0.24, 0.24]:
		poser(n, boule(0.22, 14), LAMPE, Vector3(c, 0.14, 0), Vector3.ZERO, 2.5)
		poser(n, boule(0.11, 10), NUIT, Vector3(c, 0.16, 0.15), Vector3.ZERO, 0.0)


static func _tarte(n: Node3D) -> void:
	poser(n, cylindre(0.36, 0.475, 0.16, 20), AMBRE, Vector3(0, 0.08, 0))
	poser(n, grappe([Vector4(0, 0.16, 0, 0.30), Vector4(0.24, 0.18, 0, 0.17), Vector4(-0.24, 0.18, 0, 0.17), Vector4(0, 0.18, 0.24, 0.17), Vector4(0, 0.18, -0.24, 0.17)]), CREME)
	poser(n, boule(0.09, 10), CORAIL, Vector3(0, 0.50, 0))


static func _boule_confettis(n: Node3D) -> void:
	poser(n, boule(0.36, 14), ROSE, Vector3(0, 0.36, 0))
	for k: int in range(5):
		var a: float = TAU * k / 5.0
		var d: Vector3 = Vector3(cos(a) * 0.8, sin(a * 2.0 + 0.6) * 0.7, sin(a) * 0.8).normalized()
		poser(n, boite(Vector3(0.15, 0.15, 0.15)), [LAMPE, TURQUOISE, BRUME][k % 3], Vector3(0, 0.36, 0) + d * 0.33, Vector3(40.0 * k, 65.0 * k, 0), 2.5)


static func _creme(n: Node3D) -> void:
	var points: Array[Vector4] = [Vector4(0, 0, 0.02, 0.34)]
	for k: int in range(9):
		var a: float = TAU * k / 9.0
		var r: float = 0.36 + 0.10 * sin(k * 2.4)
		points.append(Vector4(cos(a) * r, sin(a) * r * 0.86, 0.0, 0.15 + 0.045 * sin(k * 1.7)))
	points.append(Vector4(0.20, -0.52, 0.02, 0.09))
	points.append(Vector4(-0.26, -0.46, 0.02, 0.07))
	var mi: MeshInstance3D = poser(n, grappe(points), CREME)
	mi.scale = Vector3(1, 1, 0.55)


static func _loupe(n: Node3D) -> void:
	poser(n, tore(0.30, 0.42), CORAIL, Vector3(0, 0.15, 0), Vector3(90, 0, 0))
	poser(n, cylindre(0.06, 0.06, 0.5, 12), BOIS, Vector3(0, -0.45, 0))


static func _serviette(n: Node3D) -> void:
	poser(n, boite(Vector3(0.74, 0.5, 0.10)), LAMPE)
	poser(n, boite(Vector3(0.75, 0.09, 0.115)), CORAIL, Vector3(0, -0.14, 0), Vector3.ZERO, 0.0)


static func _cuillere(n: Node3D) -> void:
	var c: MeshInstance3D = poser(n, boule(0.2, 16), BRUME, Vector3(0, 0.36, 0))
	c.scale = Vector3(1, 1.25, 0.45)
	poser(n, cylindre(0.045, 0.06, 0.7, 10), BRUME, Vector3(0, -0.2, 0))


static func _poche(n: Node3D) -> void:
	poser(n, cylindre(0.05, 0.32, 0.62, 18), LAMPE, Vector3(0, 0.05, 0))
	poser(n, cylindre(0.03, 0.08, 0.16, 12), BRUME, Vector3(0, -0.32, 0))
	poser(n, boule(0.2, 12), CORAIL, Vector3(0, 0.42, 0))


static func _pelote(n: Node3D) -> void:
	poser(n, boule(0.3, 16), AMBRE)
	poser(n, tore(0.26, 0.34, 20, 6), BOIS, Vector3.ZERO, Vector3(30, 0, 20), 2.5)
	poser(n, tore(0.26, 0.34, 20, 6), BOIS, Vector3.ZERO, Vector3(90, 30, 0), 2.5)


## Une tache de crème, en attendant son modèle.
static func goutte(p: Vector3) -> Node3D:
	var n: Node3D = Node3D.new()
	poser(n, grappe([Vector4(0, 0, 0, 0.13), Vector4(0.13, 0.03, 0, 0.09), Vector4(-0.10, 0.05, 0, 0.09), Vector4(0.02, -0.13, 0, 0.07)], 8), CREME, p, Vector3.ZERO, 2.5)
	return n


## La serviette nouée sur la tête d’un éliminé : une calotte et deux pans.
static func turban() -> Node3D:
	var n: Node3D = Node3D.new()
	var calotte: SphereMesh = boule(0.5, 18)
	calotte.is_hemisphere = true
	calotte.height = 0.42
	poser(n, calotte, LAMPE)
	poser(n, tore(0.42, 0.56, 22, 6), CORAIL, Vector3(0, 0.02, 0), Vector3.ZERO, 3.0)
	for c: float in [-1.0, 1.0]:
		poser(n, boite(Vector3(0.10, 0.56, 0.30)), LAMPE, Vector3(c * 0.53, -0.26, 0.0), Vector3(0, 0, c * 9.0), 3.0)
	return n
