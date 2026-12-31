class_name Quartier
extends Node3D
## Un quartier du plateau (Potager, Observatoire, Port spatial, Verger d’astéroïdes, Clairière).
## La classe de base cherche les lieux et pose les objets ; chaque quartier surcharge `_attractions()` et `_decorer()`.
##
## Le décor n’est pas semé au hasard : il est composé en petites scènes (une serre et ses cultures, une parabole et ses
## cristaux…), éloignées les unes des autres pour laisser des zones calmes. Chaque objet déclare sa place à
## l’`Occupation` partagée : rien ne se superpose, rien ne cache une case ni un pion depuis la caméra de suivi.

const Formes = preload("res://scripts/plateau/formes.gd")
const Occupation = preload("res://scripts/plateau/occupation.gd")
const MODELES: String = "res://assets/modeles/"
const EPAISSEUR_TRAIT: float = 3.0
## Rayon au sol et hauteur des modèles Blender, à l’échelle 1 (mètres).
const GABARITS: Dictionary = {
	"arbre": Vector2(1.35, 4.0), "pommier": Vector2(1.35, 3.6), "carotte": Vector2(0.92, 2.0), "navet": Vector2(0.92, 1.6),
	"chou": Vector2(0.88, 0.9), "citrouille": Vector2(0.90, 1.5), "rocher": Vector2(1.05, 1.1), "cristaux": Vector2(0.85, 1.6),
	"parabole": Vector2(1.10, 2.8),
}
## Amplitude du balancement par modèle (voir `shaders/vent.gdshaderinc`) ; absent : l’objet ne bouge pas.
const VENT: Dictionary = {"arbre": 0.018, "pommier": 0.018, "carotte": 0.045, "navet": 0.045, "chou": 0.02}
const VENT_PLANTE: float = 0.10
## Emprise de la Station : trois disques côte à côte (x vers la droite de la caméra, z vers elle, rayon).
const EMPRISE_STATION: Array = [Vector3(-0.85, 0.1, 0.95), Vector3(0.15, 0.1, 0.95), Vector3(1.15, 0.1, 0.80)]
const ECHELLE_STATION: float = 0.86
const HAUT_STATION: float = 3.4
## La Station sous sa bâche, enseigne comprise, à l’échelle du plateau (voir `Attractions.BACHES`).
const BACHE_STATION: Array = [Vector3(0, 0, 0.2), Vector2(1.99, 1.29), 3.0]
## Deux Stations voisines partagent une devanture : pas deux boutiques à moins de cela (m).
const ECART_STATIONS: float = 7.5

var nom: String = ""
var donnees: DonneesPlateau
var terrain: Terrain
var occupation: Occupation
var rng: RandomNumberGenerator = RandomNumberGenerator.new()
## Angle de la caméra de suivi là où l’on pose en ce moment (degrés) : les façades lui font face. Le même partout dans un quartier
## de l’ancien plateau ; sur les petites cartes, celui de la case voisine (`lieu` et `pres_de` le règlent).
var yaw_camera: float = 0.0
var stations: Array[Vector2] = []      # centres des Stations posées
var attractions: Dictionary = {}       # « serre », « pie »… -> Node3D au pied du modèle, avant (+Z) vers la caméra
## Ce qu’une bâche couvre tant que la nouveauté n’est pas arrivée (voir `Baches`) : { cle, repere, demi, haut }. `cle` : la nouveauté
## qui l’ouvre sur ce plateau, "" si c’est ouvert dès le premier tour.
var bachables: Array[Dictionary] = []
var _cases_q: Array[String] = []
var _angle_unique: bool = true         # toutes les cases du quartier se regardent sous le même angle
var _scenes: Array[Vector2] = []       # centres des petites scènes déjà posées


## Coroutine (voir `Tranches`). D’abord ce qui a une place imposée : l’attraction et les Stations, près de leur case.
## `decorer` vient ensuite, quand tous les quartiers ont pris ces places.
func preparer(q: String, d: DonneesPlateau, t: Terrain, o: Occupation) -> void:
	nom = q
	donnees = d
	terrain = t
	occupation = o
	rng.seed = 20261218 + hash(q)
	Attractions.toile = toile_bache()
	for cid: String in d.ordre_ids:
		if d.quartier(cid) == q and d.navette_de_case(cid) == 0:
			_cases_q.append(cid)
	if not _cases_q.is_empty():
		yaw_camera = d.angle(_cases_q[0])
	_angle_unique = _cases_q.all(func(c: String) -> bool: return d.angle(c) == yaw_camera)
	await _attractions()
	await _stations()


## Couleur des bâches du plateau de ce quartier.
func toile_bache() -> Color:
	return Attractions.TOILE


## Coroutine : le reste du décor.
func decorer() -> void:
	await _decorer()


## Coroutine : l’attraction du quartier, près de sa case.
func _attractions() -> void:
	for id: String in Attractions.CASES:
		for cid: String in _cases_q:
			if donnees.type_case(cid) == str(Attractions.CASES[id]):
				await _attraction(id, cid)


func _decorer() -> void:
	pass


# ---------------------------------------------------------------- repères et lieux

## Du repère de la caméra (x à droite, z vers elle) au plan du plateau.
func vers_plan(local: Vector2) -> Vector2:
	var a: float = deg_to_rad(yaw_camera)
	return Vector2(cos(a), -sin(a)) * local.x + Vector2(sin(a), cos(a)) * local.y


## Angle de la caméra pour un objet posé en `p` : celui de la case du quartier la plus proche.
func angle_ici(p: Vector2) -> float:
	var res: float = yaw_camera
	var mieux: float = 1e9
	for cid: String in _cases_q:
		var c: Vector3 = donnees.position_case(cid)
		var ecart: float = p.distance_squared_to(Vector2(c.x, c.z))
		if ecart < mieux:
			mieux = ecart
			res = donnees.angle(cid)
	return res


## Vrai si toute l’emprise tient autour de `p` : place libre, et aucune case cachée.
func tient(p: Vector2, emprise: Array, haut: float) -> bool:
	for e: Vector3 in emprise:
		var c: Vector2 = p + vers_plan(Vector2(e.x, e.y))
		if not occupation.libre(c, e.z):
			return false
		if haut > 0.5 and occupation.masque(c, e.z, terrain.hauteur_sol(c.x, c.y) + haut):
			return false
	return true


## Lieu d’une nouvelle scène : la place qui tient et qui s’éloigne le plus des autres scènes, à `repos` mètres au moins.
## `dmin`, `dmax` : distance au chemin. Renvoie null si le quartier est plein.
## `denivele` : pente tolérée sous un objet plat (m). `yaw_camera` prend l’angle du lieu trouvé.
func lieu(emprise: Array, haut: float, repos: float, dmin: float = 1.5, dmax: float = 6.0, denivele: float = 9.0) -> Variant:
	await Tranches.ceder(self)
	var choix: Variant = null
	var mieux: float = 0.0
	var angle: float = yaw_camera
	var liste: Array = occupation.places.get(nom, [])
	for place: Array in liste:
		var d: float = place[1]
		if d < dmin or d > dmax:
			continue
		var p: Vector2 = place[0]
		var ecart: float = 30.0
		for s: Vector2 in _scenes:
			ecart = minf(ecart, p.distance_to(s))
		if ecart < repos:
			continue
		var note: float = minf(ecart, repos * 1.7) + rng.randf() * repos * 0.5
		if note <= mieux:
			continue
		if not _angle_unique:
			yaw_camera = angle_ici(p)
		if tient(p, emprise, haut) and (denivele > 5.0 or terrain_penche(p) < denivele):
			mieux = note
			choix = p
			angle = yaw_camera
	yaw_camera = angle
	if choix != null:
		_scenes.append(choix)
	return choix


## Altitude où poser un objet de rayon `r` : presque au point le plus bas de son emprise, pour qu’il ne flotte pas. Un
## objet dont le socle descend profond se pose plus haut (`part` proche de 1), pour que la pente n’en couvre rien.
func altitude(p: Vector2, r: float, part: float = 0.2) -> float:
	var bas: float = terrain.hauteur_maillage(p.x, p.y)
	var haut: float = bas
	for i: int in range(6):
		var q: Vector2 = p + Vector2.from_angle(TAU * i / 6.0) * r * 0.8
		var h: float = terrain.hauteur_maillage(q.x, q.y)
		bas = minf(bas, h)
		haut = maxf(haut, h)
	return lerpf(bas, haut, part)


func hasard(mini: float, maxi: float) -> float:
	return rng.randf_range(mini, maxi)


# ---------------------------------------------------------------- pose

## Pose un modèle Blender (`assets/modeles/`) si sa place est libre ; `rot` : degrés, par rapport à la caméra.
func modele(fichier: String, p: Vector2, echelle: float = 1.0, rot: float = 0.0) -> Node3D:
	var g: Vector2 = GABARITS.get(fichier, Vector2(0.8, 1.0)) * echelle
	if not tient(p, [Vector3(0, 0, g.x)], g.y):
		return null
	await Tranches.ceder(self)
	var n: Node3D = OutilsMesh.modele(MODELES + fichier + ".glb", true, EPAISSEUR_TRAIT, Color.WHITE, float(VENT.get(fichier, 0.0)))
	n.scale = Vector3.ONE * echelle
	_installer(n, p, g.x, rot)
	return n


## Pose un objet de `Formes` si sa place est libre (`r`, `haut` à l’échelle 1).
func forme(maillage: Mesh, p: Vector2, r: float, haut: float, echelle: float = 1.0, rot: float = 0.0, contour: bool = true, vent: float = 0.0) -> MeshInstance3D:
	if not tient(p, [Vector3(0, 0, r * echelle)], haut * echelle):
		return null
	await Tranches.ceder(self)
	var n: MeshInstance3D = piece(maillage, contour, vent)
	n.scale = Vector3.ONE * echelle
	_installer(n, p, r * echelle, rot)
	return n


## Pose un disque plat (aire, cadran) en suivant la pente du terrain, sans que le sol le recouvre.
func dalle(maillage: Mesh, p: Vector2, r: float, rot: float = 0.0) -> MeshInstance3D:
	if not tient(p, [Vector3(0, 0, r)], 0.0):
		return null
	await Tranches.ceder(self)
	var n: MeshInstance3D = piece(maillage, true)
	_installer(n, p, r, rot)
	var gx: float = (terrain.hauteur_maillage(p.x + r, p.y) - terrain.hauteur_maillage(p.x - r, p.y)) / (2.0 * r)
	var gz: float = (terrain.hauteur_maillage(p.x, p.y + r) - terrain.hauteur_maillage(p.x, p.y - r)) / (2.0 * r)
	var haut: Vector3 = Vector3(-gx, 1.0, -gz).normalized()
	n.quaternion = Quaternion(Vector3.UP, haut) * n.quaternion
	# le disque monte juste assez pour qu’aucune bosse ne dépasse
	var centre: float = terrain.hauteur_maillage(p.x, p.y)
	var bosse: float = 0.0
	for rayon: float in [0.5, 1.0]:
		for i: int in range(12):
			var q: Vector2 = Vector2.from_angle(TAU * i / 12.0) * r * rayon
			bosse = maxf(bosse, terrain.hauteur_maillage(p.x + q.x, p.y + q.y) - (centre + gx * q.x + gz * q.y))
	n.position.y = centre + maxf(bosse - 0.06, 0.0)
	return n


func _installer(n: Node3D, p: Vector2, r: float, rot: float) -> void:
	n.position = Vector3(p.x, altitude(p, r), p.y)
	n.rotation_degrees.y = yaw_camera + rot
	add_child(n)
	occupation.occuper(p, r)


static var _matieres: Dictionary = {}


## Maillage coloré par sommet, sans le poser (pièce d’un objet composé). Le matériau est partagé.
static func piece(maillage: Mesh, contour: bool = true, vent: float = 0.0) -> MeshInstance3D:
	var mi: MeshInstance3D = MeshInstance3D.new()
	mi.mesh = OutilsMesh.avec_normales_lissees(maillage) if contour and OutilsMesh.contours_actifs else maillage
	mi.material_override = matiere(contour, vent)
	return mi


## Le matériau de tout ce qui est coloré par sommet au même trait : un seul pour tout le plateau.
static func matiere(contour: bool = true, vent: float = 0.0) -> ShaderMaterial:
	var avec: bool = contour and OutilsMesh.contours_actifs
	var cle: String = "%s|%.3f" % [str(avec), vent]
	if not _matieres.has(cle):
		var mat: ShaderMaterial = OutilsMesh.toon(Color.WHITE, avec, null, EPAISSEUR_TRAIT)
		mat.set_shader_parameter("couleur_sommet", true)
		if vent > 0.0:
			OutilsMesh.balancer(mat, vent)
		_matieres[cle] = mat
	return _matieres[cle]


## Fond de scène : petites plantes basses, sans contour, qui adoucissent le pied des objets et le bord du chemin.
func plantes(centre: Vector2, etendue: float, nombre: int, sortes: Array) -> void:
	for i: int in range(nombre):
		var p: Vector2 = centre + Vector2.from_angle(TAU * (float(i) + hasard(-0.3, 0.3)) / nombre) * hasard(0.55, 1.0) * etendue
		await forme(sortes[i % sortes.size()], p, 0.38, 0.6, hasard(0.8, 1.2), hasard(0, 360), false, VENT_PLANTE)


# ---------------------------------------------------------------- Stations

## La meilleure place à `portee` mètres au plus de la case, de préférence derrière elle vue de la caméra, où toute
## l’`emprise` tient sans rien cacher. `loin` : points à tenir à distance (m). Renvoie null si rien ne va.
func pres_de(cid: String, emprise: Array, haut: float, portee: float, loin: Array[Vector2] = [], distance: float = 0.0) -> Variant:
	await Tranches.ceder(self)
	yaw_camera = donnees.angle(cid)
	var p3: Vector3 = donnees.position_case(cid)
	var c: Vector2 = Vector2(p3.x, p3.z)
	var derriere: Vector2 = vers_plan(Vector2(0, -1))
	var choix: Variant = null
	var mieux: float = 1e9
	for place: Array in occupation.places.get(nom, []):
		var p: Vector2 = place[0]
		var ecart: float = p.distance_to(c)
		if ecart > portee:
			continue
		var note: float = ecart - 1.4 * (p - c).normalized().dot(derriere) + terrain_penche(p) * 1.5
		if note >= mieux:
			continue
		var proche: bool = false
		for s: Vector2 in loin:
			proche = proche or s.distance_to(p) < distance
		if not proche and tient(p, emprise, haut):
			mieux = note
			choix = p
	return choix


## Ce que couvrira la bâche de la nouveauté `cle`. `mesures`, depuis le pied de `n` : voir `Attractions.BACHES`.
func bachable(cle: String, n: Node3D, mesures: Array) -> void:
	bachables.append({"cle": cle, "repere": n.transform.orthonormalized().translated_local(mesures[0]), "demi": mesures[1], "haut": float(mesures[2])})


## Pose l’attraction `id` derrière la case `cid`, son avant (+Z) vers la caméra.
func _attraction(id: String, cid: String) -> void:
	var emprise: Array = Attractions.EMPRISES.get(id, [Vector3(0, 0, Attractions.RAYON)])
	var p: Variant = await pres_de(cid, emprise, Attractions.HAUTEURS[id], 7.0)
	if p == null:
		push_warning("Pas de place pour l’attraction « %s » près de %s" % [id, cid])
		return
	var pp: Vector2 = p
	var n: Node3D = Node3D.new()
	n.name = id.capitalize()
	n.position = Vector3(pp.x, altitude(pp, 1.6, 0.9), pp.y)
	n.rotation_degrees.y = yaw_camera
	add_child(n)
	Attractions.garnir(id, n)
	attractions[id] = n
	bachable(Evolution.ouverture_de(str(Attractions.CASES[id]), donnees), n, Attractions.BACHES[id])
	_scenes.append(pp)
	for e: Vector3 in emprise:
		occupation.occuper(pp + vers_plan(Vector2(e.x, e.y)), e.z)


## Une Station par case « boutique », de préférence derrière elle, façade et enseigne vers la caméra.
func _stations() -> void:
	var emprise: Array = []
	for e: Vector3 in EMPRISE_STATION:
		emprise.append(e * ECHELLE_STATION)
	for cid: String in _cases_q:
		if donnees.type_case(cid) != "boutique":
			continue
		var choix: Variant = await pres_de(cid, emprise, HAUT_STATION * ECHELLE_STATION, 5.2, stations, ECART_STATIONS)
		if choix == null:
			continue
		var lieu_: Vector2 = choix
		stations.append(lieu_)
		_scenes.append(lieu_)
		var n: Node3D = OutilsMesh.modele(MODELES + "station.glb", true, EPAISSEUR_TRAIT)
		n.name = "Station_%s" % cid
		n.scale = Vector3.ONE * ECHELLE_STATION
		n.position = Vector3(lieu_.x, altitude(lieu_, 1.3), lieu_.y)
		n.rotation_degrees.y = yaw_camera + hasard(-5.0, 5.0)
		add_child(n)
		bachable("boutique", n, BACHE_STATION)
		for e: Vector3 in emprise:
			occupation.occuper(lieu_ + vers_plan(Vector2(e.x, e.y)), e.z)


## Dénivelé (m) sous un disque de 1,3 m : une bâtisse préfère le plat.
func terrain_penche(p: Vector2) -> float:
	var bas: float = 1e9
	var haut: float = -1e9
	for i: int in range(4):
		var q: Vector2 = p + Vector2.from_angle(TAU * i / 4.0) * 1.3
		var h: float = terrain.hauteur_maillage(q.x, q.y)
		bas = minf(bas, h)
		haut = maxf(haut, h)
	return haut - bas
