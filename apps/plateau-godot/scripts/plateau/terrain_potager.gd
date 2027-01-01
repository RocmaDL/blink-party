class_name TerrainPotager
extends Terrain
## L’île du petit Potager : la terre avance derrière chaque Serre pour lui faire une terrasse bien à plat, et une parcelle labourée
## l’entoure, même du côté de l’herbe.
## Au milieu de la boucle, la terre est pleine : sans cela, `Occupation` y voit un bord d’île et n’y laisse rien poser.

## Chaque Serre par rapport à sa case, dans le repère de la caméra (x à droite, z vers elle). Celle du départ s’écarte des socles où
## attendent les pions ; l’autre s’écarte de la caméra du résultat de la roue des mini-jeux, qui se pose derrière P13 (`SceneRoue`).
const PLACES_SERRES: Dictionary = {"P02": Vector2(3.9, -4.1), "P12": Vector2(-1.7, -4.1)}
const PLACE_SERRE: Vector2 = Vector2(0.8, -4.1)
const DEMI_TERRASSE: Vector2 = Vector2(2.75, 2.0)
## Le creux entre le départ et la Cueillette (depuis D0) : comblé, sinon la falaise y fait une entaille au milieu de l’image.
const CREUX: Vector2 = Vector2(-3.4, 4.9)
const RAYON_CREUX: float = 4.0
## Terre autour de chaque terrasse et de ses semis (m). Au-delà de 1,3, l’île sort de la grille du maillage derrière P12.
const MARGE: float = 1.3
## Arrondi du raccord entre ces terres et l’île qui suit le chemin (m).
const RACCORD: float = 1.6
## La parcelle labourée : ce qu’elle ajoute à la terrasse de chaque côté, et vers la droite, où poussent les semis (m).
const PARCELLE: float = 1.3
const PARCELLE_SEMIS: float = 3.8

## Terre pleine jusqu’à cette distance de la Citerne (m) ; la boucle passe à 12,5 m au moins.
const RAYON_COEUR: float = 11.0
const RAYON_LARGE: float = 8.0

var _coeur: Vector2 = Vector2.INF
var _creux: Vector2 = Vector2.INF
var _serres: Array[Transform2D] = []    # x : vers la droite de la caméra ; y : vers elle ; origine : milieu de la terrasse


## Coroutine (voir `Tranches`).
func construire(d: DonneesPlateau) -> void:
	var citerne: Vector3 = d.position_case(d.case_de_type("citerne"))
	_coeur = Vector2(citerne.x, citerne.z)
	var depart: Vector3 = d.position_case(d.depart)
	_creux = Vector2(depart.x, depart.z) + CREUX
	for cid: String in d.ordre_ids:
		if d.type_case(cid) == "serre":
			var a: float = deg_to_rad(d.angle(cid))
			_serres.append(Transform2D(Vector2(cos(a), -sin(a)), Vector2(sin(a), cos(a)), place_serre(d, cid)))
	await super.construire(d)


## Milieu de la Serre de la case `cid`, dans le plan du plateau.
static func place_serre(d: DonneesPlateau, cid: String) -> Vector2:
	var a: float = deg_to_rad(d.angle(cid))
	var droite: Vector2 = Vector2(cos(a), -sin(a))
	var c: Vector3 = d.position_case(cid)
	var ecart: Vector2 = PLACES_SERRES.get(cid, PLACE_SERRE)
	return Vector2(c.x, c.z) + droite * ecart.x + Vector2(sin(a), cos(a)) * ecart.y


## De `p` au bord de la terrasse (m, 0 dedans), agrandie de `a_droite` du côté des semis.
static func _hors_terrasse(serre: Transform2D, p: Vector2, a_droite: float = 0.0) -> float:
	var v: Vector2 = serre.affine_inverse() * p - Vector2(a_droite * 0.5, 0)
	return (v.abs() - DEMI_TERRASSE - Vector2(a_droite * 0.5, 0)).max(Vector2.ZERO).length()


func rayon_ile(p: Vector2) -> float:
	return maxf(super.rayon_ile(p), RAYON_LARGE) if p.distance_to(_coeur) < RAYON_COEUR else super.rayon_ile(p)


## L’île du chemin, plus la terre des Serres et du creux. Ce sont de vraies distances : le bord y reste lisse. Le creux ne descend pas
## sous `COMBLE`, sinon `places_libres` y verrait le chemin et n’y laisserait rien planter.
func sdf(p: Vector2) -> float:
	var d: float = _unir(super.sdf(p), maxf(p.distance_to(_creux) - RAYON_CREUX, COMBLE))
	for s: Transform2D in _serres:
		d = _unir(d, _hors_terrasse(s, p, PARCELLE_SEMIS) - MARGE)
	return d


## Union de deux formes, raccordée en arrondi.
static func _unir(a: float, b: float) -> float:
	var part: float = maxf(RACCORD - absf(a - b), 0.0) / RACCORD
	return minf(a, b) - part * part * RACCORD * 0.25


## Falaise plus rentrante et moins accidentée : vue d’en haut, une pointe de roche dépassait sous la Serre de P12.
func _pt_falaise(p: Vector2, n: Vector2, pf: Array) -> Array:
	return super._pt_falaise(p, n, [float(pf[0]) * 1.2, pf[1], float(pf[2]) * 0.5, pf[3]])


## La terrasse est à plat ; le sol la rejoint en pente douce.
func hauteur_sol(x: float, y: float) -> float:
	var h: float = super.hauteur_sol(x, y)
	for s: Transform2D in _serres:
		var part: float = 1.0 - smoothstep(0.6, 1.7, _hors_terrasse(s, Vector2(x, y)))
		if part > 0.0:
			h = lerpf(h, super.hauteur_sol(s.origin.x, s.origin.y), part)
	return h


## La parcelle de chaque Serre a la terre labourée du Potager : on voit de loin où l’on trouve les Graines.
func _poids_quartiers(p: Vector2) -> Dictionary:
	var w: Dictionary = super._poids_quartiers(p)
	for s: Transform2D in _serres:
		var part: float = 1.0 - smoothstep(PARCELLE - 0.3, PARCELLE + 0.3, _hors_terrasse(s, p, PARCELLE_SEMIS))
		if part > 0.0:
			for q: String in w:
				w[q] = float(w[q]) * (1.0 - part)
			w["potager"] = float(w.get("potager", 0.0)) + part
	return w
