class_name PlaceDepart
extends Node3D
## La place de départ, avant la première case : une estrade en arc de cercle, un socle à la couleur de chaque joueur
## et l’arche « DÉPART » derrière eux. Chacun garde le même socle jusqu’à son premier lancer.
## Estrade et socles sont des formes simples construites ici, faute de modèle Blender.

const ARCHE: String = "res://assets/modeles/arche.glb"
const MARCHE: Color = Color("1C2A86")
const PLANCHER: Color = Color("3446B0")
const NEUTRE: Color = Color("6D78C8")
const RAYON_SOCLE: float = 0.72
## Demi-profondeur de l’estrade : la marche, puis le plancher (`Chemins.bord_de_case` arrête le ruban au bord).
const MARGE_MARCHE: float = 1.42
const MARGE_PLANCHER: float = 1.12
## `Geometry2D` arrondit à une tolérance fixe : on agrandit le tracé pour obtenir des bouts bien ronds.
const FINESSE: float = 24.0
## Dessus des socles : la hauteur où se posent les pions, au-dessus de la place (`Plateau.HAUT_CASE`).
const HAUT_SOCLE: float = 0.25
const HAUT_PLANCHER: float = 0.13
const HAUT_MARCHE: float = -0.05
const PROFONDEUR: float = 0.55
## Recul de l’arche derrière le milieu de la rangée (m).
const RECUL_ARCHE: float = 2.15

var donnees: DonneesPlateau
var _socles: Array[MeshInstance3D] = []


func construire(d: DonneesPlateau, terrain: Terrain) -> void:
	donnees = d
	if d.places_depart.is_empty():
		return
	add_child(_dalle(MARGE_MARCHE, HAUT_MARCHE, MARCHE))
	add_child(_dalle(MARGE_PLANCHER, HAUT_PLANCHER, PLANCHER))
	for p: Vector3 in d.places_depart:
		var c: CylinderMesh = CylinderMesh.new()
		c.top_radius = RAYON_SOCLE
		c.bottom_radius = RAYON_SOCLE + 0.06
		c.height = HAUT_SOCLE - HAUT_PLANCHER + 0.04
		c.radial_segments = 32
		var s: MeshInstance3D = OutilsMesh.primitive(c, NEUTRE, true, 2.5)
		s.position = p + Vector3(0, HAUT_SOCLE - c.height * 0.5, 0)
		add_child(s)
		_socles.append(s)
	var milieu: Vector3 = (d.places_depart[d.places_depart.size() / 2] + d.places_depart[(d.places_depart.size() - 1) / 2]) * 0.5
	var arche: Node3D = OutilsMesh.modele(ARCHE, true, 3.0)
	arche.name = "Arche"
	arche.position = Vector3(milieu.x, terrain.hauteur_sol(milieu.x, milieu.z - RECUL_ARCHE) - 0.05, milieu.z - RECUL_ARCHE)
	add_child(arche)


## Place du joueur de rang `rang` parmi `nombre` : le groupe reste au milieu de l’estrade.
static func place(d: DonneesPlateau, rang: int, nombre: int) -> int:
	var n: int = d.places_depart.size()
	var premiere: int = maxi((n - nombre) / 2, 0)
	return (premiere + maxi(rang, 0)) % n


## Socle à la couleur de chaque joueur, les autres restent neutres.
func colorer(couleurs: Array[Color]) -> void:
	for s: MeshInstance3D in _socles:
		(s.material_override as ShaderMaterial).set_shader_parameter("albedo", NEUTRE)
	for r: int in range(mini(couleurs.size(), _socles.size())):
		var socle: MeshInstance3D = _socles[place(donnees, r, couleurs.size())]
		(socle.material_override as ShaderMaterial).set_shader_parameter("albedo", couleurs[r])


## Bande arrondie qui suit la rangée des places, à `marge` mètres autour, de `PROFONDEUR` d’épaisseur.
func _dalle(marge: float, dessus: float, couleur: Color) -> MeshInstance3D:
	var axe: PackedVector2Array = PackedVector2Array()
	for p: Vector3 in donnees.places_depart:
		axe.append(Vector2(p.x, p.z) * FINESSE)
	var contour: PackedVector2Array = Geometry2D.offset_polyline(axe, marge * FINESSE, Geometry2D.JOIN_ROUND, Geometry2D.END_ROUND)[0]
	for i: int in range(contour.size()):
		contour[i] /= FINESSE
	var aire: float = 0.0
	for i: int in range(contour.size()):
		aire += contour[i].cross(contour[(i + 1) % contour.size()])
	if aire < 0.0:
		contour.reverse()    # sens horaire vu du dessus : les faces regardent vers l’extérieur
	var y: float = donnees.places_depart[0].y + dessus
	var st: SurfaceTool = SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var tri: PackedInt32Array = Geometry2D.triangulate_polygon(contour)
	st.set_normal(Vector3.UP)
	for i: int in range(0, tri.size(), 3):
		var a: Vector2 = contour[tri[i]]
		var b: Vector2 = contour[tri[i + 1]]
		var c: Vector2 = contour[tri[i + 2]]
		if (b - a).cross(c - a) < 0.0:
			var x: Vector2 = b
			b = c
			c = x
		for q: Vector2 in [a, b, c]:
			st.add_vertex(Vector3(q.x, y, q.y))
	for i: int in range(contour.size()):
		var a: Vector2 = contour[i]
		var b: Vector2 = contour[(i + 1) % contour.size()]
		var n: Vector2 = Vector2(b.y - a.y, a.x - b.x).normalized()
		st.set_normal(Vector3(n.x, 0, n.y))
		var ah: Vector3 = Vector3(a.x, y, a.y)
		var bh: Vector3 = Vector3(b.x, y, b.y)
		var bas: Vector3 = Vector3(0, -PROFONDEUR, 0)
		for v: Vector3 in [ah, ah + bas, bh, bh, ah + bas, bh + bas]:
			st.add_vertex(v)
	return OutilsMesh.primitive(st.commit(), couleur, true, 3.0)
