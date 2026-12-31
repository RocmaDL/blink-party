class_name TerrainPort
extends Terrain
## Le sol de Port-Brume : des pontons de bois suivent le chemin, portés par des rochers de lune qui sortent d’une mer de nuages.
## Au milieu de la boucle, une place ronde reçoit la roue des mini-jeux. Tout se déduit de la carte : déplacer une case, un quai ou
## une boutique déplace ses planches et son rocher.
##
## Deux sols, donc deux mesures. `sdf`, `hauteur_sol` et `hauteur_maillage` donnent celui où l’on marche : le bois, sinon la roche.
## `sdf_roche` et `hauteur_roche` donnent les rochers seuls.

const Formes = preload("res://scripts/plateau/formes.gd")
const PONTON: String = "res://assets/modeles/port_ponton.glb"
## Mesures du modèle (m). En longueur, il s’étire un peu pour tomber juste d’une case à l’autre.
const DEMI_LARGEUR: float = 1.6
const LONGUEUR: float = 4.0
## Deux pontons qui se croisent : l’un se baisse d’autant (m), sinon leurs planches scintillent.
const MARCHE: float = 0.035
const ECART_TRAVEES: float = 0.018
const SOUS_CASE: float = 0.18
const SOUS_PLACE: float = 0.30
## Surface des nuages (m), et creux entre le dessus d’un ponton et sa roche.
const MER: float = -0.7
const CREUX: float = 1.05
const SOUS_POUTRES: float = 0.82
## Facettes de la roche : trois carreaux de la grille.
const FACETTE: int = 3
## Place de la roue des mini-jeux : recul depuis le milieu des cases, rayon (m). Le rayon laisse juste la place de ses deux pieds :
## `SceneRoue.trouver_place` ne trouve qu’ici, et le personnage retombe sur le parvis, loin des cases.
const RECUL_ROUE: float = 3.8
const RAYON_ROUE: float = 4.05
const DECALE_PARVIS: float = 0.95
## Pontons des repères de quai : case, milieu dans le repère de sa caméra (x à droite, z vers elle), travées côte à côte, longueur (m).
const PLACETTES: Array = [
	["P05", Vector2(0.4, -4.9), 2, 4.6],       # la grue
	["P08", Vector2(-0.4, -5.3), 2, 4.6],      # le mât aux lanternes
	["P16", Vector2(-4.9, -4.3), 3, 5.6],      # les caisses
]
## Les planches où l’on marche sont un peu plus sombres que les objets posés dessus : les cases s’en détachent mieux (`DESIGN.md`).
const SOL_ASSOMBRI: float = 0.82
const TRAIT: float = 3.0
const CARRE: float = 16.0

## Une travée de planches, de 3,2 m de large.
class Ponton:
	var milieu: Vector2
	var axe: Vector2          # sens de la longueur
	var demi: float           # demi-longueur (m)
	var haut: float           # dessus des planches, au milieu
	var pente: float          # montée le long de `axe` (m par m)

	func ecart(p: Vector2) -> float:
		var v: Vector2 = p - milieu
		var q: Vector2 = Vector2(absf(v.dot(axe)) - demi, absf(v.cross(axe)) - DEMI_LARGEUR)
		return Vector2(maxf(q.x, 0.0), maxf(q.y, 0.0)).length() + minf(maxf(q.x, q.y), 0.0)

	func hauteur(p: Vector2) -> float:
		return haut + pente * clampf((p - milieu).dot(axe), -demi, demi)

	func contour(retrait: float) -> PackedVector2Array:
		var l: Vector2 = axe * (demi - retrait)
		var t: Vector2 = axe.orthogonal() * (DEMI_LARGEUR - retrait)
		return PackedVector2Array([milieu + l + t, milieu + l - t, milieu - l - t, milieu - l + t])


## Des maillages mis bout à bout avant d’être fondus en un seul.
class Lot:
	var sommets: PackedVector3Array = PackedVector3Array()
	var normales: PackedVector3Array = PackedVector3Array()
	var lisses: PackedVector3Array = PackedVector3Array()
	var couleurs: PackedColorArray = PackedColorArray()
	var index: PackedInt32Array = PackedInt32Array()


var pontons: Array[Ponton] = []
## Centre (x, hauteur, z) de la place de la roue.
var place_roue: Vector3 = Vector3.ZERO
## Lanternes du plateau, dans l’ordre où les quartiers les posent : `LointainPort` y peint leurs halos.
var lumieres: Array[Vector3] = []
var _ilots: Array = []                 # rochers : [Vector2 a, Vector2 b, float rayon]
var _pontons_ici: Dictionary = {}      # Vector2i -> Array[Ponton]
var _ilots_ici: Dictionary = {}        # Vector2i -> Array
var _roche_seule: bool = false         # le temps de tailler les rochers
var _noeuds: Dictionary = {}           # Vector2i -> hauteur d’un coin de facette
var _bois: ShaderMaterial


# ---------------------------------------------------------------- tracé

## Coroutine (voir `Tranches`). Appelée une fois les cases connues.
func _indexer_segments() -> void:
	_tracer()
	await super._indexer_segments()
	for c: Vector2i in _cellules:
		await Tranches.ceder(self)
		var centre: Vector2 = (Vector2(c) + Vector2(0.5, 0.5)) * CELLULE
		_pontons_ici[c] = pontons.filter(func(t: Ponton) -> bool: return t.ecart(centre) < 6.0)
		_ilots_ici[c] = _ilots.filter(func(i: Array) -> bool: return _dist_segment(centre, i[0], i[1]) < float(i[2]) + 7.5)


func _tracer() -> void:
	_tracer_chemin()
	_tracer_depart()
	for q: Dictionary in donnees.quais:
		_tracer_quai(q)
	for cid: String in donnees.ordre_ids:
		match donnees.type_case(cid):
			"boutique":
				var p: Vector2 = devant(cid, Vector2(0.0, -4.45))
				plateforme(p, _axe(cid), 2, 5.2, donnees.position_case(cid).y - SOUS_CASE)
				_ilots.append([p, p, 3.1])
			"vol_blink":
				var p: Vector2 = devant(cid, Vector2(0.0, -4.1))
				plateforme(p, _axe(cid), 2, 5.0, donnees.position_case(cid).y - SOUS_CASE)
				var pied: Vector2 = devant(cid, Vector2(0.0, -3.3))    # la grille du sol s’arrête à 7 m des cases
				_ilots.append([pied, pied, 3.0])
	for l: Array in PLACETTES:
		if donnees.a_case(str(l[0])):
			var p: Vector2 = devant(l[0], l[1])
			plateforme(p, _axe(l[0]), l[2], l[3], donnees.position_case(l[0]).y - SOUS_CASE)
			var long: Vector2 = _axe(l[0]).orthogonal() * (float(l[2]) - 2.0) * DEMI_LARGEUR
			_ilots.append([p - long, p + long, 2.9])
	_tracer_place()
	_separer()


## Point du plan, dans le repère de la caméra d’une case (x à droite, z vers elle).
func devant(cid: String, local: Vector2) -> Vector2:
	var a: float = deg_to_rad(donnees.angle(cid))
	var c: Vector3 = donnees.position_case(cid)
	return Vector2(c.x, c.z) + Vector2(cos(a), -sin(a)) * local.x + Vector2(sin(a), cos(a)) * local.y


func _axe(cid: String) -> Vector2:
	var a: float = deg_to_rad(donnees.angle(cid))
	return Vector2(sin(a), cos(a))


## Une suite de travées d’un point à l’autre, le dessus allant de `ha` à `hb`.
func passerelle(a: Vector2, b: Vector2, ha: float, hb: float) -> void:
	var long: float = a.distance_to(b)
	var n: int = maxi(roundi(long / LONGUEUR), 1)
	for i: int in range(n):
		var t: Ponton = Ponton.new()
		t.axe = (b - a) / long
		t.demi = long / n * 0.5
		t.pente = (hb - ha) / long
		t.milieu = a.lerp(b, (i + 0.5) / n)
		t.haut = lerpf(ha, hb, (i + 0.5) / n)
		pontons.append(t)


## `nombre` travées côte à côte, à plat, centrées en `p`.
func plateforme(p: Vector2, axe: Vector2, nombre: int, long: float, haut: float) -> void:
	for i: int in range(nombre):
		var c: Vector2 = p + axe.orthogonal() * DEMI_LARGEUR * (2.0 * i - nombre + 1.0)
		passerelle(c - axe * long * 0.5, c + axe * long * 0.5, haut, haut)


## Une passerelle par lien. Au tournant, chacune dépasse la case pour fermer l’angle.
func _tracer_chemin() -> void:
	var voisines: Dictionary = {}    # case -> directions des chemins qui en partent
	var liens: Array = []
	for l: Dictionary in donnees.liens:
		var de: String = str(l["de"])
		var vers: String = str(l["vers"])
		if l.has("navette") or donnees.navette_de_case(de) != 0 or donnees.navette_de_case(vers) != 0:
			continue
		var a: Vector3 = donnees.position_case(de)
		var b: Vector3 = donnees.position_case(vers)
		var u: Vector2 = Vector2(b.x - a.x, b.z - a.z).normalized()
		liens.append([de, vers, a, b, u])
		(voisines.get_or_add(de, []) as Array).append(u)
		(voisines.get_or_add(vers, []) as Array).append(-u)
	for l: Array in liens:
		var a: Vector3 = l[2]
		var b: Vector3 = l[3]
		var u: Vector2 = l[4]
		var debut: Vector2 = Vector2(a.x, a.z)
		var ha: float = a.y - SOUS_CASE
		if l[0] == donnees.depart:    # l’estrade a déjà ses planches
			debut += u * 2.2
			ha = a.y - SOUS_PLACE
		else:
			debut -= u * _debord(u, voisines[l[0]])
		var fin: Vector2 = Vector2(b.x, b.z) + u * _debord(-u, voisines[l[1]])
		passerelle(debut, fin, ha, b.y - SOUS_CASE)
	# un rocher toutes les deux cases : entre eux, le bois passe au-dessus des nuages
	var rang: int = 0
	for cid: String in donnees.ordre_ids:
		if donnees.navette_de_case(cid) != 0 or cid == donnees.depart:
			continue
		var p: Vector3 = donnees.position_case(cid)
		if rang % 2 == 0 or (voisines[cid] as Array).size() > 2:
			_ilots.append([Vector2(p.x, p.z), Vector2(p.x, p.z), 2.35 + 0.35 * sin(rang * 2.7)])
		rang += 1


## De combien une passerelle dépasse la case où elle finit (m). `u` : vers son autre bout.
static func _debord(u: Vector2, toutes: Array) -> float:
	var res: float = 0.0
	for v: Vector2 in toutes:
		if v.dot(u) < 0.999:
			var tourne: float = absf(v.angle_to(-u))
			res = maxf(res, DEMI_LARGEUR * tan(minf(tourne, PI * 0.5) * 0.5))
	return res


## Le grand ponton du départ, sous l’estrade et l’arche.
func _tracer_depart() -> void:
	if donnees.places_depart.is_empty():
		return
	var mini: Vector3 = donnees.places_depart[0]
	var maxi_: Vector3 = mini
	for p: Vector3 in donnees.places_depart:
		mini = mini.min(p)
		maxi_ = maxi_.max(p)
	var milieu: Vector2 = Vector2(mini.x + maxi_.x, mini.z + maxi_.z) * 0.5
	var nombre: int = roundi((maxi_.x - mini.x + 3.6) / (2.0 * DEMI_LARGEUR))
	plateforme(milieu + Vector2(0, -0.75), Vector2(0, 1), nombre, 5.4, mini.y - SOUS_PLACE)
	for x: float in [-0.36, 0.05, 0.38]:
		var c: Vector2 = milieu + Vector2(x * (maxi_.x - mini.x), -1.0)
		_ilots.append([c, c + Vector2(1.0, 0.0), 2.6])


## Le ponton d’une navette : large, du bord extérieur du quai jusqu’au chemin.
func _tracer_quai(q: Dictionary) -> void:
	var c: Vector2 = Vector2(float(q["x"]), float(q["y"]))
	var vise: Vector2 = Vector2.ZERO
	var nb: int = 0
	for role: String in ["depart", "arrivee"]:
		if q.has(role):
			var p: Vector3 = donnees.position_case(str((q[role] as Dictionary)["case"]))
			vise += Vector2(p.x, p.z)
			nb += 1
	var u: Vector2 = (vise / maxi(nb, 1) - c).normalized()
	plateforme(c + u * 0.6, u, 2, 6.4, float(q["z"]) - 0.25)
	_ilots.append([c - u * 0.4, c + u * 0.6, 3.0])


## La place ronde au milieu de la boucle, et le parvis qui la relie au chemin du fond, côté caméra. Le parvis est décalé d’un mètre
## à gauche : le mini-jeu tiré s’y pose au milieu d’une travée, et la caméra passe entre P15 et P16. À droite, la case Chaos
## couperait ses pieds ; il n’y trouve pas de planches, donc `SceneRoue.trouver_flanc` choisit la gauche.
func _tracer_place() -> void:
	var milieu: Vector3 = donnees.centre()
	var c: Vector2 = Vector2(milieu.x, milieu.z - RECUL_ROUE)
	var haut: float = super.hauteur_sol(c.x, c.y)
	place_roue = Vector3(c.x, haut, c.y)
	_ilots.append([c, c, RAYON_ROUE - 0.55])
	var bout: float = c.y + 4.0
	while distance_brute(Vector2(c.x, bout)) > DEMI_LARGEUR * 0.75 and bout < c.y + 14.0:
		bout += 0.1
	var fin: Vector2 = Vector2(c.x, bout)
	for cote: float in [-DEMI_LARGEUR - DECALE_PARVIS, DEMI_LARGEUR - DECALE_PARVIS]:
		passerelle(c + Vector2(cote, 3.35), fin + Vector2(cote, 0), haut - MARCHE, super.hauteur_sol(fin.x, fin.y))


## Distance au chemin, sans l’index des cellules (pas encore fait pendant le tracé).
func distance_brute(p: Vector2) -> float:
	var m: float = 99.0
	for sg: Array in _segments:
		m = minf(m, _dist_segment(p, sg[0], sg[1]) + float(sg[2]))
	return m


## Deux travées qui se recouvrent n’ont jamais la même hauteur : la seconde se baisse, cran par cran, jusqu’à passer partout
## dessous ou partout dessus.
func _separer() -> void:
	for i: int in range(pontons.size()):
		var t: Ponton = pontons[i]
		var croisees: Array = []    # [travée, zone commune]
		for j: int in range(i):
			if t.milieu.distance_to(pontons[j].milieu) < t.demi + pontons[j].demi + 2.3:
				for zone: PackedVector2Array in Geometry2D.intersect_polygons(t.contour(0.05), pontons[j].contour(0.05)):
					croisees.append([pontons[j], zone])
		var essais: int = 0
		while essais < 12 and croisees.any(func(c: Array) -> bool: return _frolent(t, c[0], c[1])):
			t.haut -= MARCHE * 0.5
			essais += 1


static func _frolent(a: Ponton, b: Ponton, zone: PackedVector2Array) -> bool:
	var mini: float = INF
	var maxi_: float = -INF
	for s: Vector2 in zone:
		var e: float = a.hauteur(s) - b.hauteur(s)
		mini = minf(mini, e)
		maxi_ = maxf(maxi_, e)
	return mini < ECART_TRAVEES and maxi_ > -ECART_TRAVEES


# ---------------------------------------------------------------- mesures

## Bruit à facettes, de −1 à 1, identique d’une partie à l’autre.
static func bruit(p: Vector2, pas: float, graine: float = 0.0) -> float:
	var g: Vector2 = p / pas
	var c: Vector2 = g.floor()
	var f: Vector2 = g - c
	var a: float = _alea(c, graine)
	var d: float = _alea(c + Vector2.ONE, graine)
	if f.x >= f.y:
		var b: float = _alea(c + Vector2(1, 0), graine)
		return a + f.x * (b - a) + f.y * (d - b)
	var e: float = _alea(c + Vector2(0, 1), graine)
	return a + f.y * (e - a) + f.x * (d - e)


static func _alea(c: Vector2, graine: float) -> float:
	return fposmod(sin(c.x * 127.1 + c.y * 311.7 + graine * 74.7) * 43758.5453, 1.0) * 2.0 - 1.0


static func _cellule(p: Vector2) -> Vector2i:
	return Vector2i(floori(p.x / CELLULE), floori(p.y / CELLULE))


## Distance signée au bord des rochers (négative dedans).
func sdf_roche(p: Vector2) -> float:
	var m: float = 99.0
	for i: Array in _ilots_ici.get(_cellule(p), []):
		m = minf(m, _dist_segment(p, i[0], i[1]) - float(i[2]))
	return m - 0.55 * bruit(p, 2.1, 3.0) if m < 98.0 else m


## Distance signée au bord des planches.
func sdf_bois(p: Vector2) -> float:
	var m: float = p.distance_to(Vector2(place_roue.x, place_roue.z)) - RAYON_ROUE
	for t: Ponton in _pontons_ici.get(_cellule(p), []):
		m = minf(m, t.ecart(p))
	return m


func sdf(p: Vector2) -> float:
	var r: float = sdf_roche(p)
	return r if _roche_seule else minf(r, sdf_bois(p))


## Dessus des planches en `p`, ou −INF s’il n’y en a pas.
func hauteur_bois(p: Vector2) -> float:
	var h: float = -INF
	if p.distance_squared_to(Vector2(place_roue.x, place_roue.z)) < RAYON_ROUE * RAYON_ROUE:
		h = place_roue.y
	for t: Ponton in _pontons_ici.get(_cellule(p), []):
		if t.ecart(p) <= 0.02:
			h = maxf(h, t.hauteur(p))
	return h


## La roche est faite de grandes facettes, accrochées à la grille du maillage : leurs coins sont calculés une fois.
func _noeud(c: Vector2i) -> float:
	if not _noeuds.has(c):
		var p: Vector2 = _origine + Vector2(c) * PAS * FACETTE
		var h: float = super.hauteur_sol(p.x, p.y) - CREUX + 0.24 * _alea(Vector2(c), 9.0)
		for t: Ponton in _pontons_ici.get(_cellule(p), []):    # jamais au travers des poutres
			if t.ecart(p) < PAS * FACETTE:
				h = minf(h, t.hauteur(p) - SOUS_POUTRES)
		if p.distance_to(Vector2(place_roue.x, place_roue.z)) < RAYON_ROUE + PAS * FACETTE:
			h = minf(h, place_roue.y - 0.5)
		_noeuds[c] = h
	return _noeuds[c]


func hauteur_roche(x: float, y: float) -> float:
	var g: Vector2 = (Vector2(x, y) - _origine) / (PAS * FACETTE)
	var c: Vector2i = Vector2i(floori(g.x), floori(g.y))
	var f: Vector2 = g - Vector2(c)
	var a: float = _noeud(c)
	var d: float = _noeud(c + Vector2i.ONE)
	if f.x >= f.y:
		var b: float = _noeud(c + Vector2i(1, 0))
		return a + f.x * (b - a) + f.y * (d - b)
	var e: float = _noeud(c + Vector2i(0, 1))
	return a + f.y * (e - a) + f.x * (d - e)


func hauteur_sol(x: float, y: float) -> float:
	var bois: float = hauteur_bois(Vector2(x, y))
	return bois if bois > -1e8 else hauteur_roche(x, y)


func hauteur_maillage(x: float, y: float) -> float:
	return hauteur_sol(x, y)


## Le champ du maillage ne connaît que la roche : les places libres se mesurent sur tout ce qui porte.
func places_libres(par_quartier: Dictionary) -> void:
	for idx: int in range(_champ.size()):
		if idx % 16 == 0:
			await Tranches.ceder(self)
		var p: Vector2 = _origine + Vector2(idx % _largeur, idx / _largeur) * PAS
		if _champ[idx] > 6.0 or sdf(p) > -0.4:
			continue
		var d: float = distance_chemin(p)
		var q: String = quartier_au_point(p)
		if d >= 1.0 and par_quartier.has(q):
			(par_quartier[q] as Array).append([p, d])


## Le rectangle qui contient tous les pontons et tous les rochers.
func emprise() -> Rect2:
	var r: Rect2 = Rect2(place_roue.x, place_roue.z, 0.0, 0.0)
	for t: Ponton in pontons:
		for s: Vector2 in t.contour(0.0):
			r = r.expand(s)
	for i: Array in _ilots:
		for c: Vector2 in [i[0], i[1]]:
			r = r.expand(c - Vector2.ONE * float(i[2])).expand(c + Vector2.ONE * float(i[2]))
	return r


## Un halo de lanterne à cet endroit (voir `LointainPort`).
func eclairer(p: Vector3) -> void:
	lumieres.append(p)


# ---------------------------------------------------------------- rochers

func _construire_maillage() -> void:
	_roche_seule = true
	await super._construire_maillage()
	_roche_seule = false
	await _poser_bois()


## Un bras de nuages enfermé par le chemin reste un bras de nuages.
func _combler(_champ_: PackedFloat32Array, _nx: int, _ny: int) -> void:
	pass


func couleur_sol(p: Vector2) -> Color:
	var c: Color = super.couleur_sol(p)
	c.a = 0.0    # ni sillons ni terre labourée
	return c


func _sommet_haut(st: SurfaceTool, idx: int, p: Vector2) -> void:
	if not _cache_haut.has(idx):
		_cache_haut[idx] = [hauteur_roche(p.x, p.y), couleur_sol(p)]
	st.set_color(_cache_haut[idx][1])
	st.add_vertex(Vector3(p.x, _cache_haut[idx][0], p.y))


## Coroutine (voir `Tranches`). Les flancs descendent en s’évasant jusque sous les nuages.
func _falaise(aretes: Dictionary, finale: Dictionary, normale: Dictionary) -> void:
	_ciseler(get_node("Dessus") as MeshInstance3D, 1.5)
	var st: SurfaceTool = SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for e: Variant in aretes.values():
		if e == null:
			continue
		await Tranches.ceder(self)
		var pa: Vector2 = finale[(e as Array)[0]]
		var pb: Vector2 = finale[(e as Array)[1]]
		var a: Array = _flanc(pa, normale[(e as Array)[0]])
		var b: Array = _flanc(pb, normale[(e as Array)[1]])
		for k: int in range(a.size() - 1):
			_quad(st, a[k], b[k], b[k + 1], a[k + 1], Vector3(pb.y - pa.y, 0.0, pa.x - pb.x))
	var mi: MeshInstance3D = MeshInstance3D.new()
	mi.name = "Falaise"
	mi.mesh = st.commit()
	_ciseler(mi, 0.35)
	mi.material_override = OutilsMesh.toon(Color.WHITE, false)
	(mi.material_override as ShaderMaterial).set_shader_parameter("couleur_sommet", true)
	add_child(mi)


## Du bord d’un rocher à la mer : [point, couleur] à chaque cassure.
func _flanc(p: Vector2, n: Vector2) -> Array:
	var haut: float = hauteur_roche(p.x, p.y)
	var res: Array = []
	for pf: Array in [[0.0, 0.0, 0.0, 0.0], [0.30, 0.30, 0.42, 0.25], [0.45, 0.50, 0.85, 0.6], [1.0, 0.45, 1.5, 1.0]]:
		var avance: float = float(pf[0]) + float(pf[1]) * _alea((p * 3.0).round(), float(pf[2]))
		var q: Vector2 = p + n * maxf(avance, 0.0)
		res.append([Vector3(q.x, lerpf(haut, MER, float(pf[2])), q.y), couleur_roche(p, float(pf[3]))])
	return res


## Taille un maillage en facettes : une normale et une clarté par triangle. L’ombrage toon n’a que trois tons ; sans cette nuance
## peinte, deux facettes voisines ne se distingueraient pas.
static func _ciseler(mi: MeshInstance3D, force: float) -> void:
	var arr: Array = mi.mesh.surface_get_arrays(0)
	var v: PackedVector3Array = arr[Mesh.ARRAY_VERTEX]
	var couleurs: PackedColorArray = arr[Mesh.ARRAY_COLOR]
	var normales: PackedVector3Array = PackedVector3Array()
	normales.resize(v.size())
	var vers_soleil: Vector3 = Basis.from_euler(Vector3(-54.0, -38.0, 0.0) * PI / 180.0).z
	vers_soleil.y = 0.0
	for i: int in range(0, v.size(), 3):
		var n: Vector3 = (v[i + 2] - v[i]).cross(v[i + 1] - v[i]).normalized()
		var k: float = clampf(1.0 + force * n.dot(vers_soleil), 0.72, 1.22)
		for j: int in range(i, i + 3):
			normales[j] = n
			couleurs[j] = Color(couleurs[j].r * k, couleurs[j].g * k, couleurs[j].b * k, couleurs[j].a)
	arr[Mesh.ARRAY_NORMAL] = normales
	arr[Mesh.ARRAY_COLOR] = couleurs
	var m: ArrayMesh = ArrayMesh.new()
	m.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
	mi.mesh = m


# ---------------------------------------------------------------- planches

## Coroutine. Toutes les travées en quelques maillages, un par carré de `CARRE` mètres : le navigateur ne dessine que ceux qu’il
## voit, et les contrôles des regards et du budget, qui ignorent les MultiMesh, comptent les vrais triangles.
func _poser_bois() -> void:
	_bois = OutilsMesh.toon(Color(SOL_ASSOMBRI, SOL_ASSOMBRI, SOL_ASSOMBRI), false)
	_bois.set_shader_parameter("couleur_sommet", true)
	var modele: Node3D = OutilsMesh.modele(PONTON, true, TRAIT)
	var travee: Mesh = (modele.find_children("*", "MeshInstance3D", true, false)[0] as MeshInstance3D).mesh
	var lots: Dictionary = {}
	for i: int in range(pontons.size()):
		await Tranches.ceder(self)
		var t: Ponton = pontons[i]
		var axe: Vector2 = t.axe if i % 2 == 0 else -t.axe    # d’un demi-tour, le modèle paraît différent
		var pente: float = t.pente if i % 2 == 0 else -t.pente
		var z: Vector3 = Vector3(axe.x, pente, axe.y).normalized()
		var x: Vector3 = Vector3(axe.y, 0.0, -axe.x)
		var base: Basis = Basis(x, z.cross(x), z * (t.demi * 2.0 / LONGUEUR))
		_ajouter(lots, travee, Transform3D(base, Vector3(t.milieu.x, t.haut, t.milieu.y)), 1.0 + 0.07 * _alea(Vector2(i, 1.0), 5.0))
	modele.free()
	_ajouter(lots, OutilsMesh.avec_normales_lissees(_rond()), Transform3D(Basis.IDENTITY, place_roue), 1.0)
	for c: Vector2i in lots:
		await Tranches.ceder(self)
		_poser_lot(lots[c], "Pontons_%d_%d" % [c.x, c.y])


## Ajoute un maillage au lot de son carré.
static func _ajouter(lots: Dictionary, m: Mesh, t: Transform3D, clarte: float) -> void:
	var lot: Lot = lots.get_or_add(Vector2i(floori(t.origin.x / CARRE), floori(t.origin.z / CARRE)), Lot.new())
	var tn: Basis = t.basis.inverse().transposed()
	for s: int in range(m.get_surface_count()):
		var arr: Array = OutilsMesh.tableaux(m, s)
		var debut: int = lot.sommets.size()
		var v: PackedVector3Array = arr[Mesh.ARRAY_VERTEX]
		lot.sommets.append_array(t * v)
		for n: Vector3 in (arr[Mesh.ARRAY_NORMAL] as PackedVector3Array):
			lot.normales.append((tn * n).normalized())
		for n: Vector3 in OutilsMesh.normales_lissees(m, s):
			lot.lisses.append((tn * n).normalized())
		for k: Color in (arr[Mesh.ARRAY_COLOR] as PackedColorArray):
			lot.couleurs.append(Color(k.r * clarte, k.g * clarte, k.b * clarte, k.a))
		var index: PackedInt32Array = arr[Mesh.ARRAY_INDEX] if arr[Mesh.ARRAY_INDEX] != null else PackedInt32Array(range(v.size()))
		for i: int in index:
			lot.index.append(debut + i)


func _poser_lot(lot: Lot, nom: String) -> void:
	var arr: Array = []
	arr.resize(Mesh.ARRAY_MAX)
	arr[Mesh.ARRAY_VERTEX] = lot.sommets
	arr[Mesh.ARRAY_NORMAL] = lot.normales
	arr[Mesh.ARRAY_COLOR] = lot.couleurs
	arr[Mesh.ARRAY_INDEX] = lot.index
	var avec_trait: bool = OutilsMesh.contours_actifs and lot.lisses.size() == lot.sommets.size()
	if avec_trait:
		arr[Mesh.ARRAY_CUSTOM0] = lot.lisses.to_byte_array().to_float32_array()
	var m: ArrayMesh = ArrayMesh.new()
	m.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr, [], {}, OutilsMesh.FORMAT_LISSE if avec_trait else 0)
	var mi: MeshInstance3D = MeshInstance3D.new()
	mi.name = nom
	mi.mesh = m
	mi.material_override = _bois
	add_child(mi)
	if not avec_trait:
		return
	# le trait est à part, comme celui du décor fondu : la qualité basse le cache
	var contour: MeshInstance3D = MeshInstance3D.new()
	contour.name = nom + "_trait"
	contour.mesh = m
	contour.material_override = Quartier.matiere(true).next_pass
	contour.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	contour.add_to_group(&"contours_decor")
	add_child(contour)


## Le plancher rond de la place : des planches coupées au cercle, un cerclage de cuivre, une rose des vents.
static func _rond() -> ArrayMesh:
	return Formes.fabriquer("port_place", func(f: RefCounted) -> void:
		var teintes: Array[Color] = [Color("8A5A3C"), Color("9C6A48"), Color("8A5A3C"), Color("7B4F35")]
		var n: int = 15
		var large: float = 2.0 * (RAYON_ROUE - 0.12) / n
		for i: int in range(n):
			var z: float = (i - (n - 1) * 0.5) * large
			var demi: float = sqrt(maxf(pow(RAYON_ROUE - 0.10, 2.0) - pow(absf(z) + large * 0.35, 2.0), 0.2))
			f.boite(Vector3(demi * 2.0, 0.14, large - 0.05), teintes[(i * 3 + i / 4) % 4], Formes.a(Vector3(0, -0.07, z)), 0.03)
		f.revolution([Vector2(RAYON_ROUE - 0.1, -0.12), Vector2(0, -0.12)], Color("6A4630"), Transform3D.IDENTITY, 28)
		f.revolution([Vector2(RAYON_ROUE - 0.16, -0.42), Vector2(RAYON_ROUE, -0.42), Vector2(RAYON_ROUE, 0.03), Vector2(RAYON_ROUE - 0.16, 0.03), Vector2(RAYON_ROUE - 0.16, -0.10)],
				Color("C9743A"), Transform3D.IDENTITY, 28)
		for i: int in range(8):    # huit branches, les quatre grandes aux points cardinaux
			var grande: bool = i % 2 == 0
			var d: Vector3 = Vector3.FORWARD.rotated(Vector3.UP, TAU * i / 8.0)
			var cote: Vector3 = d.cross(Vector3.UP)
			var h: Vector3 = Vector3(0, 0.02 if grande else 0.012, 0)
			var pointe: Vector3 = d * (2.5 if grande else 1.5) + h
			var creux: Vector3 = d * 0.55 + h
			f._tri(h, creux + cote * 0.42, pointe, Vector3.UP, Vector3.UP, Vector3.UP, Color("BFD8CF"))
			f._tri(h, creux - cote * 0.42, pointe, Vector3.UP, Vector3.UP, Vector3.UP, Color("2B7A75")), 1.0)
