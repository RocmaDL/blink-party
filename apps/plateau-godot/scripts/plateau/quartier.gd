class_name Quartier
extends Node3D
## Un quartier du plateau (Potager, Observatoire, Port spatial, Verger d’astéroïdes).
## La classe de base fournit les outils de pose du décor ; chaque quartier surcharge
## `_decorer()`. Le décor haut reste derrière le chemin vu de la caméra (qui regarde
## toujours vers l’extérieur de la boucle) pour ne jamais cacher une case.

const K: String = "res://assets/tiers/kenney/"
const NAT: String = K + "nature-kit/"
const ESP: String = K + "space-kit/"
const PLA: String = K + "platformer-kit/"
const LAMPE: Color = Color("FFF3D6")
const BOIS: Color = Color("B77A4A")
## Direction (plan) qui s’éloigne de la caméra, par quartier : « derrière » le chemin.
const AXE_VUE: Dictionary = {
	"potager": Vector2(0, -1), "observatoire": Vector2(1, 0),
	"port": Vector2(0, 1), "verger": Vector2(-1, 0),
}

var nom: String = ""
var donnees: DonneesPlateau
var terrain: Terrain
var rng: RandomNumberGenerator = RandomNumberGenerator.new()
var _cases_q: Array[String] = []
var _centre_ring: Vector2 = Vector2(15, 15)


## Coroutine : le décor se pose par tranches (voir `Tranches`).
func construire(q: String, d: DonneesPlateau, t: Terrain) -> void:
	nom = q
	donnees = d
	terrain = t
	rng.seed = 20261218 + hash(q)
	for cid: String in d.ordre_ids:
		if d.quartier(cid) == q and d.navette_de_case(cid) == 0:
			_cases_q.append(cid)
	await _decorer()


func _decorer() -> void:
	pass


## Boîte englobante (plan) des cases du quartier, élargie de `marge`.
func zone(marge: float = 8.0) -> Rect2:
	var mini: Vector2 = Vector2(1e9, 1e9)
	var maxi: Vector2 = Vector2(-1e9, -1e9)
	for cid: String in _cases_q:
		var p: Vector3 = donnees.position_case(cid)
		mini = mini.min(Vector2(p.x, p.z))
		maxi = maxi.max(Vector2(p.x, p.z))
	return Rect2(mini - Vector2(marge, marge), (maxi - mini) + Vector2(marge, marge) * 2.0)


func _derriere(p: Vector2, haut: float) -> bool:
	if haut < 1.2:
		return true
	var q: String = terrain.case_proche(p)
	var pc: Vector3 = donnees.position_case(q)
	var axe: Vector2 = AXE_VUE.get(nom, Vector2(0, -1))
	return (p - Vector2(pc.x, pc.z)).dot(axe) > 0.6 + haut * 0.25


## Point libre dans le quartier : entre `dmin` et `dmax` du chemin, sur l’île.
func point_libre(dmin: float, dmax: float, haut: float = 0.0, marge_bord: float = 1.0, essais: int = 400) -> Variant:
	var z: Rect2 = zone()
	for _i: int in range(essais):
		var p: Vector2 = Vector2(rng.randf_range(z.position.x, z.end.x), rng.randf_range(z.position.y, z.end.y))
		if terrain.sdf(p) > -marge_bord:
			continue
		if terrain.quartier_au_point(p) != nom:
			continue
		var d: float = terrain.distance_chemin(p)
		if d < dmin or d > dmax:
			continue
		if not _derriere(p, haut):
			continue
		return p
	return null


func semer(chemin: String, nombre: int, dmin: float, dmax: float, echelle: float, variation: float = 0.25, contour: bool = true, teinte: Color = Color.WHITE, haut: float = 0.0, dy: float = -0.04) -> Array[Node3D]:
	var res: Array[Node3D] = []
	for _k: int in range(nombre):
		await Tranches.ceder(self)
		var p: Variant = point_libre(dmin, dmax, haut)
		if p == null:
			continue
		var pp: Vector2 = p
		var n: Node3D = _modele(chemin, contour, 2.5, teinte)
		n.scale = Vector3.ONE * echelle * (1.0 + rng.randf_range(-variation, variation))
		n.rotation.y = rng.randf() * TAU
		n.position = Vector3(pp.x, terrain.hauteur_sol(pp.x, pp.y) + dy, pp.y)
		add_child(n)
		res.append(n)
	return res


func poser(chemin: String, p: Vector2, echelle: float, rot_deg: float = 0.0, dy: float = 0.0, contour: bool = true, teinte: Color = Color.WHITE) -> Node3D:
	await Tranches.ceder(self)
	var n: Node3D = _modele(chemin, contour, 3.0, teinte)
	n.scale = Vector3.ONE * echelle
	n.rotation_degrees.y = rot_deg
	n.position = Vector3(p.x, terrain.hauteur_sol(p.x, p.y) + dy, p.y)
	add_child(n)
	return n


func _modele(chemin: String, contour: bool, ep: float, teinte: Color) -> Node3D:
	if chemin.contains("space-kit"):
		return OutilsMesh.modele_centre(chemin, contour, ep, teinte)
	return OutilsMesh.modele(chemin, contour, ep, teinte)


func boite(taille: Vector3) -> BoxMesh:
	var b: BoxMesh = BoxMesh.new()
	b.size = taille
	return b


func prim(mesh: Mesh, couleur: Color, pos: Vector3, parent: Node3D = null, contour: bool = true) -> MeshInstance3D:
	var m: MeshInstance3D = OutilsMesh.primitive(mesh, couleur, contour, 2.8)
	m.position = pos
	(parent if parent != null else self).add_child(m)
	return m


func sphere(r: float) -> SphereMesh:
	var s: SphereMesh = SphereMesh.new()
	s.radius = r
	s.height = r * 2.0
	s.radial_segments = 14
	s.rings = 8
	return s


func cylindre(r: float, h: float, seg: int = 18) -> CylinderMesh:
	var c: CylinderMesh = CylinderMesh.new()
	c.top_radius = r
	c.bottom_radius = r
	c.height = h
	c.radial_segments = seg
	return c


## Direction (plan) du centre de la boucle vers la case : « dehors ».
func dehors(case_id: String) -> Vector2:
	var p: Vector3 = donnees.position_case(case_id)
	var v: Vector2 = Vector2(p.x, p.z) - _centre_ring
	return v.normalized() if v.length() > 0.01 else Vector2(0, -1)


## Devanture de la Station près d’une case « boutique » : auvent rayé, vitrine, enseigne.
## Elle se place derrière la case, hors du chemin, et regarde vers le centre de la boucle.
func station(case_id: String) -> void:
	await Tranches.ceder(self)
	var p: Vector3 = donnees.position_case(case_id)
	var base: Vector2 = AXE_VUE.get(nom, dehors(case_id))
	var centre: Vector2 = Vector2(p.x, p.z)
	var choisi: Variant = null
	for ang: float in [0.0, 35.0, -35.0, 70.0, -70.0]:
		var d: Vector2 = base.rotated(deg_to_rad(ang))
		var q: Vector2 = centre + d * 3.4
		if terrain.sdf(q) < -1.3 and terrain.distance_chemin(q) > 2.3 and _derriere(q, 2.5):
			choisi = d
			break
	if choisi == null:
		return
	var ext: Vector2 = choisi
	var racine: Node3D = Node3D.new()
	racine.position = Vector3(p.x + ext.x * 3.4, terrain.hauteur_sol(p.x + ext.x * 3.4, p.z + ext.y * 3.4) - 0.1, p.z + ext.y * 3.4)
	var vue: Vector2 = AXE_VUE.get(nom, base)
	racine.rotation.y = atan2(-vue.x, -vue.y)    # la façade (+Z local) fait face à la caméra
	racine.scale = Vector3.ONE * 0.66
	add_child(racine)
	var mur: MeshInstance3D = OutilsMesh.primitive(boite(Vector3(3.2, 2.4, 1.9)), Color("A9B4E8"), true, 3.0)
	mur.position = Vector3(0, 1.2, 0)
	racine.add_child(mur)
	for i: int in range(6):
		var b: MeshInstance3D = OutilsMesh.primitive(boite(Vector3(0.55, 0.14, 1.4)), Color("33D69F") if i % 2 == 0 else LAMPE, false)
		b.position = Vector3(-1.38 + 0.55 * i, 2.15, 1.4)
		b.rotation_degrees.x = 18.0
		racine.add_child(b)
	var vitrine: MeshInstance3D = OutilsMesh.primitive(boite(Vector3(2.2, 1.0, 0.1)), Color("14206E"), false)
	vitrine.position = Vector3(0, 0.95, 0.96)
	racine.add_child(vitrine)
	var enseigne: MeshInstance3D = OutilsMesh.primitive(boite(Vector3(1.8, 0.5, 0.14)), Color("33D69F"), true, 2.5)
	enseigne.position = Vector3(0, 2.75, 0.5)
	racine.add_child(enseigne)
