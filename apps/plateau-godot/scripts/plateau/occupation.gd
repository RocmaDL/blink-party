extends RefCounted
## Qui occupe quoi sur l’île. Une seule instance est partagée par les cinq quartiers : un objet n’est posé que sur
## une place libre, sur l’île, loin des cases et du chemin, et là où il ne cache ni case ni pion depuis la caméra de
## suivi. `reserver` garde une place vide (départ, quai d’une navette) : à appeler avant de construire les quartiers.

## Place autour d’une case, pour les pions qui s’y retrouvent, et de part et d’autre du chemin (m).
const MARGE_CASE: float = 1.40
const MARGE_CHEMIN: float = 0.64
## Marge au bord de l’île, pour qu’un objet ne pende pas dans le vide.
const MARGE_BORD: float = 0.15
const CELLULE: float = 4.0

var donnees: DonneesPlateau
var terrain: Terrain
## Quartier -> places candidates [Vector2 position, float distance au chemin], sur la grille du terrain.
var places: Dictionary = {}
var nb_objets: int = 0
var _cases: Array[Vector2] = []
var _cercles: Dictionary = {}      # Vector2i -> Array[Vector3(x, y, rayon)]
var _regards: Dictionary = {}      # Vector2i -> Array de [caméra (plan), hauteur, cible (plan), hauteur]


## Coroutine (voir `Tranches`). `angle_camera` : id de case -> angle de la caméra de suivi (degrés).
func preparer(d: DonneesPlateau, t: Terrain, angle_camera: Callable, distance: float, elevation: float, regard: Vector3) -> void:
	donnees = d
	terrain = t
	var precedents: Dictionary = {}
	for cid: String in d.ordre_ids:
		if d.navette_de_case(cid) != 0:
			continue
		var p: Vector3 = d.position_case(cid)
		_cases.append(Vector2(p.x, p.z))
		for s: String in d.suivants(cid):
			precedents[s] = precedents.get(s, []) + [cid]
	for cid: String in d.ordre_ids:
		if d.navette_de_case(cid) != 0:
			continue
		var yaw: float = deg_to_rad(float(angle_camera.call(cid)))
		var ici: Vector3 = d.position_case(cid)
		var cam: Vector3 = ici + regard.rotated(Vector3.UP, yaw) + CameraSuivi.direction_pour(yaw, elevation) * distance
		var cibles: Array = [cid] + precedents.get(cid, [])
		for s: String in d.suivants(cid):
			cibles.append(s)
			cibles.append_array(Array(d.suivants(s)))
		for c: String in cibles:
			if d.navette_de_case(c) != 0:
				continue
			var q: Vector3 = d.position_case(c)
			_ranger_regard([Vector2(cam.x, cam.z), cam.y, Vector2(q.x, q.z), q.y])
	for q: String in d.noms_quartiers():
		places[q] = []
	await terrain.places_libres(places)


## Toutes les places à moins de `rayon` mètres de `centre` reviennent à `quartier` : les voisins n’y débordent pas.
func attribuer(quartier: String, centre: Vector2, rayon: float) -> void:
	for q: String in places:
		if q == quartier:
			continue
		var gardees: Array = []
		for place: Array in places[q]:
			if (place[0] as Vector2).distance_to(centre) < rayon:
				(places[quartier] as Array).append(place)
			else:
				gardees.append(place)
		places[q] = gardees


## Le regard est rangé dans les cellules qu’il survole assez bas pour qu’un objet de 6 m le coupe.
func _ranger_regard(r: Array) -> void:
	var cible: Vector2 = r[2]
	var dir: Vector2 = (r[0] as Vector2) - cible
	var pente: float = (float(r[1]) - float(r[3])) / maxf(dir.length(), 0.1)
	var utile: float = minf(dir.length(), 6.5 / maxf(pente, 0.1))
	dir = dir.normalized()
	var vues: Dictionary = {}
	var s: float = 0.0
	while s <= utile + 1.0:
		for dx: float in [-1.6, 1.6]:
			for dy: float in [-1.6, 1.6]:
				vues[_cellule(cible + dir * s + Vector2(dx, dy))] = true
		s += 1.5
	for c: Vector2i in vues.keys():
		if not _regards.has(c):
			_regards[c] = []
		(_regards[c] as Array).append(r)


static func _cellule(p: Vector2) -> Vector2i:
	return Vector2i(floori(p.x / CELLULE), floori(p.y / CELLULE))


## Vrai si un disque de rayon `r` posé en `p` ne touche ni case, ni chemin, ni objet, ni le bord de l’île.
func libre(p: Vector2, r: float) -> bool:
	if terrain.distance_chemin(p) < r + MARGE_CHEMIN or terrain.sdf(p) > -(r * 0.85 + MARGE_BORD):
		return false
	for c: Vector2 in _cases:
		if c.distance_squared_to(p) < (r + MARGE_CASE) * (r + MARGE_CASE):
			return false
	return not touche(p, r)


## Vrai si le disque recouvre un objet déjà posé ou une place réservée.
func touche(p: Vector2, r: float) -> bool:
	var c: Vector2i = _cellule(p)
	for dx: int in [-1, 0, 1]:
		for dy: int in [-1, 0, 1]:
			for o: Vector3 in _cercles.get(c + Vector2i(dx, dy), []):
				if Vector2(o.x, o.y).distance_squared_to(p) < (o.z + r) * (o.z + r):
					return true
	return false


func occuper(p: Vector2, r: float) -> void:
	nb_objets += 1
	reserver(p, r)


## Garde une place vide. Un grand rayon est découpé en petits disques : la recherche ne regarde que les cellules voisines.
func reserver(p: Vector2, r: float) -> void:
	if r > CELLULE * 0.5:
		var n: int = 8
		for i: int in range(n):
			reserver(p + Vector2.from_angle(TAU * i / n) * r * 0.55, r * 0.45)
		reserver(p, r * 0.45)
		return
	var c: Vector2i = _cellule(p)
	if not _cercles.has(c):
		_cercles[c] = []
	(_cercles[c] as Array).append(Vector3(p.x, p.y, r))


## Vrai si un objet (rayon `r`, sommet à l’altitude `sommet`) coupe le regard de la caméra de suivi vers une case :
## celle du joueur, la précédente ou les deux suivantes. Le disque de la case (1 m) doit rester entièrement visible.
func masque(p: Vector2, r: float, sommet: float) -> bool:
	for v: Array in _regards.get(_cellule(p), []):
		var cible: Vector2 = v[2]
		var vers_cam: Vector2 = (v[0] as Vector2) - cible
		var longueur: float = vers_cam.length()
		var dir: Vector2 = vers_cam / longueur
		var devant: float = (p - cible).dot(dir)
		if devant <= 0.0 or devant > longueur:
			continue
		if absf((p - cible).cross(dir)) > r + 0.95:
			continue
		var regard: float = float(v[3]) + 0.1 + maxf(devant - r - 0.9, 0.0) * (float(v[1]) - float(v[3])) / longueur
		if sommet > regard:
			return true
	return false
