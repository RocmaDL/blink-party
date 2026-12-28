class_name PlanFilm
extends Node3D
## Base d’un plan du film : tout se calcule à partir de `t` (s), t = 0 à la première image gardée.
## `preparer()` construit le décor, `image(t, dt)` règle caméra, lumières et personnages.

const Lumiere = preload("res://scripts/outils/lumiere.gd")
const COULEURS: Dictionary = {
	"anneau": Color("FF3D2E"), "croissant": Color("7AB4FF"), "comete": Color("C8F290"), "caillou": Color("9670FF"),
	"soleil": Color("FFA114"), "nuage": Color("3FE6E6"), "satellite": Color("F7699F"), "fusee": Color("F4F1E4"),
}
const OUTREMER: Color = Color("14206E")
const NUIT: Color = Color("0E1652")
const RUE: Color = Color("080D3A")
const LAMPE: Color = Color("FFF3D6")
const BRUME: Color = Color("B9C2F0")
const JAUNE: Color = Color("FFD23F")
## Images jouées avant t = 0 : le temps que les pions se posent et que les shaders se compilent.
var chauffe: float = 0.6
var t: float = 0.0
var pret: bool = false
var camera: Camera3D
var faits: Dictionary = {}
## Le plan s’ouvre, ou se ferme, par un clin d’œil.
var ouvre: bool = false
var ferme: bool = false


func preparer() -> void:
	pass


func image(_t: float, _dt: float) -> void:
	pass


func duree() -> float:
	return 5.0


## Exécute `f` une seule fois, dès que t atteint `quand`.
func une_fois(nom: String, quand: float, f: Callable) -> void:
	if t >= quand and not faits.has(nom):
		faits[nom] = true
		f.call()


func poser_camera(fov: float = 32.0) -> Camera3D:
	camera = Camera3D.new()
	camera.fov = fov
	camera.near = 0.05
	camera.far = 400.0
	add_child(camera)
	camera.make_current()
	return camera


func cadrer(oeil: Vector3, cible: Vector3, fov: float = -1.0, penche: float = 0.0) -> void:
	camera.look_at_from_position(oeil, cible, Vector3.UP)
	if penche != 0.0:
		camera.rotate_object_local(Vector3.BACK, deg_to_rad(penche))
	if fov > 0.0:
		camera.fov = fov


# --- temps -----------------------------------------------------------------------------------------
static func u(x: float, a: float, b: float) -> float:
	return clampf((x - a) / maxf(b - a, 0.0001), 0.0, 1.0)


static func doux(x: float) -> float:
	return x * x * x * (x * (x * 6.0 - 15.0) + 10.0)


static func sort(x: float) -> float:
	return 1.0 - pow(1.0 - x, 3.0)


static func entre(x: float) -> float:
	return x * x * x


## Ressort : dépasse un peu puis se pose.
static func ressort(x: float, force: float = 1.70158) -> float:
	var y: float = x - 1.0
	return 1.0 + (force + 1.0) * y * y * y + force * y * y


## Valeur à l’instant x d’une liste [[t, valeur], …], douce entre deux clés.
static func cles(x: float, liste: Array) -> Variant:
	if x <= float(liste[0][0]):
		return liste[0][1]
	for i: int in range(1, liste.size()):
		if x <= float(liste[i][0]):
			var k: float = doux(u(x, liste[i - 1][0], liste[i][0]))
			return lerp(liste[i - 1][1], liste[i][1], k)
	return liste[-1][1]


# --- objets ----------------------------------------------------------------------------------------
func pion(astre: String, ou: Vector3, parent: Node = null) -> Pion:
	var p: Pion = Pion.new()
	(parent if parent != null else self).add_child(p)
	p.configurer(astre, COULEURS[astre])
	p.position = ou
	p.fige = true
	return p


## Un point à regarder, relatif au pion : direction dans le repère de la caméra (x droite, y haut).
func yeux(p: Pion, vers: Vector2) -> void:
	vers *= 1.6
	var r: Node3D = p.get_meta("repere_yeux") as Node3D if p.has_meta("repere_yeux") else null
	if r == null:
		r = Node3D.new()
		add_child(r)
		p.set_meta("repere_yeux", r)
	p.regarder(r)
	var b: Basis = get_viewport().get_camera_3d().global_basis if get_viewport().get_camera_3d() != null else Basis()
	r.global_position = p.global_position + (b.x * vers.x + b.y * vers.y) * 12.0 + b.z * 0.001


## Clin d’œil au moment voulu, sans attendre le hasard.
func cligner(p: Pion) -> void:
	p._cligner()


## Empêche les clignements au hasard pendant un plan posé.
func yeux_ouverts(p: Pion) -> void:
	p._clignement.stop()


## Boîte aux bords ronds : le canapé, la télé, les téléphones.
static func boite_ronde(taille: Vector3, rayon: float, pas: int = 5) -> ArrayMesh:
	var demi: Vector3 = taille * 0.5
	var r: float = minf(rayon, minf(demi.x, minf(demi.y, demi.z)))
	var st: SurfaceTool = SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var n: int = 0
	for axe: int in range(3):
		var a1: int = (axe + 1) % 3
		var a2: int = (axe + 2) % 3
		var g1: PackedFloat32Array = _grille(demi[a1], r, pas)
		var g2: PackedFloat32Array = _grille(demi[a2], r, pas)
		for signe: float in [-1.0, 1.0]:
			var base: int = n
			for i: int in range(g1.size()):
				for j: int in range(g2.size()):
					var p: Vector3 = Vector3.ZERO
					p[axe] = demi[axe] * signe
					p[a1] = g1[i]
					p[a2] = g2[j]
					var dedans: Vector3 = p.clamp(-(demi - Vector3.ONE * r), demi - Vector3.ONE * r)
					var d: Vector3 = (p - dedans).normalized() if r > 0.0001 else Vector3.ZERO
					if r <= 0.0001:
						d[axe] = signe
					st.set_normal(d)
					st.set_uv(Vector2(g1[i] / (2.0 * demi[a1]) + 0.5, g2[j] / (2.0 * demi[a2]) + 0.5))
					st.add_vertex(dedans + d * r)
					n += 1
			for i: int in range(g1.size() - 1):
				for j: int in range(g2.size() - 1):
					var q: int = base + i * g2.size() + j
					var ordre: Array = [q, q + g2.size(), q + 1, q + 1, q + g2.size(), q + g2.size() + 1]
					if signe > 0.0:
						ordre = [q, q + 1, q + g2.size(), q + 1, q + g2.size() + 1, q + g2.size()]
					for o: int in ordre:
						st.add_index(o)
	return st.commit()


static func _grille(demi: float, r: float, pas: int) -> PackedFloat32Array:
	var g: PackedFloat32Array = PackedFloat32Array()
	for i: int in range(pas + 1):
		g.append(-demi + r * (1.0 - cos(PI * 0.5 * float(i) / pas)) if r > 0.0 else -demi)
	for i: int in range(pas + 1):
		g.append(demi - r * (1.0 - cos(PI * 0.5 * float(pas - i) / pas)) if r > 0.0 else demi)
	return g


func bloc(taille: Vector3, rayon: float, couleur: Color, ou: Vector3, parent: Node = null, contour: bool = true, px: float = 3.5) -> MeshInstance3D:
	var m: MeshInstance3D = OutilsMesh.primitive(boite_ronde(taille, rayon), couleur, contour, px)
	m.position = ou
	(parent if parent != null else self).add_child(m)
	return m


## Matière qui n’a pas besoin de lumière : écrans, fonds.
static func lumineux(couleur: Color, tex: Texture2D = null) -> StandardMaterial3D:
	var m: StandardMaterial3D = StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.albedo_color = couleur
	m.albedo_texture = tex
	m.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
	return m


func lampe(couleur: Color, energie: float, portee: float, ou: Vector3, parent: Node = null) -> OmniLight3D:
	var l: OmniLight3D = OmniLight3D.new()
	l.light_color = couleur
	l.light_energy = energie
	l.omni_range = portee
	l.omni_attenuation = 1.0
	l.position = ou
	(parent if parent != null else self).add_child(l)
	return l


## Calque 2D par-dessus l’image.
func calque(niveau: int = 5) -> CanvasLayer:
	var c: CanvasLayer = CanvasLayer.new()
	c.layer = niveau
	c.set_meta("film", true)
	add_child(c)
	return c
