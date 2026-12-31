class_name Terrain
extends Node3D
## L’île flottante du plateau : une seule terre qui suit le chemin (boucle, embranchements, traverses) et comble les
## vides qu’il enferme, avec un relief doux, des couleurs propres à chaque quartier et une falaise rocheuse en dessous.
## Le maillage est construit sur une grille régulière : les sommets dehors sont ramenés sur le bord, puis la falaise
## part des bords.

## Couleurs de l’ancien plateau, et valeur par défaut de `palettes`.
const PALETTES: Dictionary = {
	# [sol, sol clair, roche, roche profonde]
	"potager": [Color("E8A87E"), Color("F2BD97"), Color("B8645A"), Color("5E3550")],
	"observatoire": [Color("A79AF3"), Color("BDB2FB"), Color("6C67B4"), Color("33316F")],
	"port": [Color("73C1DE"), Color("95D3E6"), Color("4A7A8C"), Color("26405A")],
	"verger": [Color("AAD284"), Color("C2E09C"), Color("8A7656"), Color("453A4A")],
	"clairiere": [Color("CDE9B8"), Color("DDF3C9"), Color("8FA07C"), Color("45504A")],
}
const PAS: float = 0.8
const RAYON_BASE: float = 4.4
## Autour d’un quai, l’île avance de cela en moins (m) : assez de terre sous le quai et la trappe, sans former un cap.
const RETRAIT_QUAI: float = 1.5

## Quartier -> couleurs du sol, à poser avant `construire` (voir `ThemePlateau.palettes`).
var palettes: Dictionary = PALETTES
var donnees: DonneesPlateau
var _segments: Array = []        # [Vector2 a, Vector2 b, float retrait du bord de l’île]
var _points: Array[Vector2] = []
var _hauteurs: Array[float] = []
var _quartiers: Array[String] = []
var _noms: Array[String] = []
var _sol_mat: ShaderMaterial
var _cache_haut: Dictionary = {}
var _origine: Vector2 = Vector2.ZERO    # coin de la grille du maillage
var _champ: PackedFloat32Array = PackedFloat32Array()    # distance signée au bord, par sommet de la grille
var _largeur: int = 0                   # nombre de sommets par ligne de la grille
var _cellules: Dictionary = {}     # Vector2i -> Array[int] (segments proches)
var _combles: Dictionary = {}      # Vector2i (sommet de la grille) -> true : vide enfermé par les chemins, comblé
const CELLULE: float = 4.0
## Distance au bord rendue dans un vide comblé (m).
const COMBLE: float = -2.0


## Coroutine : le maillage se calcule par tranches (voir `Tranches`).
func construire(d: DonneesPlateau) -> void:
	donnees = d
	for cid: String in d.ordre_ids:
		if d.navette_de_case(cid) != 0:
			continue
		var p: Vector3 = d.position_case(cid)
		_points.append(Vector2(p.x, p.z))
		_hauteurs.append(p.y - 0.18)
		_quartiers.append(d.quartier(cid))
		_noms.append(cid)
	# Place de départ : le sol s’aplanit et s’élargit sous toute la rangée des joueurs, sans former de bosse.
	for i: int in range(d.places_depart.size()):
		var pl: Vector3 = d.places_depart[i]
		_points.append(Vector2(pl.x, pl.z))
		_hauteurs.append(pl.y - 0.3)
		_quartiers.append(d.quartier(d.depart))
		_noms.append(d.depart)
		if i > 0:
			_segments.append([_points[-2], _points[-1], 0.0])
	# Quais : la terre avance dessous. Une navette plonge dans le sol, rien ne doit dépasser dans le vide.
	for q: Dictionary in d.quais:
		var role: Dictionary = q.get("depart", q.get("arrivee", {}))
		var desservie: Vector3 = d.position_case(str(role["case"]))
		_points.append(Vector2(float(q["x"]), float(q["y"])))
		_hauteurs.append(float(q["z"]) - 0.25)
		_quartiers.append(str(q["id"]))
		_noms.append(str(role["case"]))
		_segments.append([_points[-1], Vector2(desservie.x, desservie.z), RETRAIT_QUAI])
	for l: Dictionary in d.liens:
		if l.has("navette"):
			continue    # une navette passe sous la planète, elle ne trace pas de chemin
		var de: String = str(l["de"])
		var vers: String = str(l["vers"])
		if d.navette_de_case(de) != 0 or d.navette_de_case(vers) != 0:
			continue
		var a: Vector3 = d.position_case(de)
		var b: Vector3 = d.position_case(vers)
		_segments.append([Vector2(a.x, a.z), Vector2(b.x, b.z), 0.0])
	await _indexer_segments()
	await _construire_maillage()


func _indexer_segments() -> void:
	var mini: Vector2 = Vector2(1e9, 1e9)
	var maxi: Vector2 = Vector2(-1e9, -1e9)
	for p: Vector2 in _points:
		mini = mini.min(p)
		maxi = maxi.max(p)
	var c0: Vector2i = Vector2i(floori((mini.x - 14.0) / CELLULE), floori((mini.y - 14.0) / CELLULE))
	var c1: Vector2i = Vector2i(floori((maxi.x + 14.0) / CELLULE), floori((maxi.y + 14.0) / CELLULE))
	for cx: int in range(c0.x, c1.x + 1):
		await Tranches.ceder(self)
		for cy: int in range(c0.y, c1.y + 1):
			var centre: Vector2 = (Vector2(cx, cy) + Vector2(0.5, 0.5)) * CELLULE
			var liste: Array = []
			for i: int in range(_segments.size()):
				var sg: Array = _segments[i]
				if _dist_segment(centre, sg[0], sg[1]) < 9.5:
					liste.append(i)
			_cellules[Vector2i(cx, cy)] = liste


# ---------------------------------------------------------------- champs

func rayon_ile(p: Vector2) -> float:
	return RAYON_BASE + 0.5 * sin(p.x * 0.37 + 1.0) * cos(p.y * 0.31) + 0.3 * sin(p.x * 0.83 + p.y * 0.61)


func distance_chemin(p: Vector2) -> float:
	var m: float = 99.0
	var liste: Array = _cellules.get(Vector2i(floori(p.x / CELLULE), floori(p.y / CELLULE)), [])
	for i: int in liste:
		var sg: Array = _segments[i]
		m = minf(m, _dist_segment(p, sg[0], sg[1]) + float(sg[2]))
	return m


## Distance signée au bord de l’île (négative dedans).
func sdf(p: Vector2) -> float:
	var d: float = distance_chemin(p) - rayon_ile(p)
	if d > COMBLE and not _combles.is_empty():
		var g: Vector2 = (p - _origine) / PAS
		var c: Vector2i = Vector2i(floori(g.x), floori(g.y))
		for coin: Vector2i in [Vector2i.ZERO, Vector2i(1, 0), Vector2i(0, 1), Vector2i(1, 1)]:
			if _combles.has(c + coin):
				return COMBLE
	return d


func dans_ile(p: Vector2, marge: float = 0.0) -> bool:
	return sdf(p) < -marge


func _dist_segment(p: Vector2, a: Vector2, b: Vector2) -> float:
	var ab: Vector2 = b - a
	var t: float = clampf((p - a).dot(ab) / maxf(ab.length_squared(), 0.0001), 0.0, 1.0)
	return p.distance_to(a + ab * t)


func hauteur_sol(x: float, y: float) -> float:
	var p: Vector2 = Vector2(x, y)
	var somme: float = 0.0
	var poids: float = 0.0
	for i: int in range(_points.size()):
		var d2: float = p.distance_squared_to(_points[i])
		if d2 > 225.0:
			continue
		var w: float = 1.0 / ((d2 + 1.1) * (d2 + 1.1))
		somme += w * _hauteurs[i]
		poids += w
	var h: float = somme / maxf(poids, 0.000001)
	h += 0.16 * sin(x * 0.55) * cos(y * 0.47) + 0.08 * sin(x * 1.3 + y * 0.9)
	return h


## Hauteur du maillage affiché (facettes de `PAS` mètres), pour poser un objet ou un ruban sans jour ni enfouissement.
## Hors de la grille ou au bord, où les sommets sont ramenés sur le contour de l’île : champ continu.
func hauteur_maillage(x: float, y: float) -> float:
	var g: Vector2 = (Vector2(x, y) - _origine) / PAS
	var i: int = floori(g.x)
	var j: int = floori(g.y)
	var a: int = j * _largeur + i
	if _largeur == 0 or i < 0 or i >= _largeur - 1 or not (_cache_haut.has(a) and _cache_haut.has(a + 1) \
			and _cache_haut.has(a + _largeur) and _cache_haut.has(a + _largeur + 1)):
		return hauteur_sol(x, y)
	var u: float = g.x - i
	var v: float = g.y - j
	var ha: float = _cache_haut[a][0]
	var hd: float = _cache_haut[a + _largeur + 1][0]
	if u >= v:
		var hb: float = _cache_haut[a + 1][0]
		return ha + u * (hb - ha) + v * (hd - hb)
	var hc: float = _cache_haut[a + _largeur][0]
	return ha + v * (hc - ha) + u * (hd - hc)


## Remplit `par_quartier` (nom -> Array) des points de la grille posés sur l’île : [Vector2 point, distance au chemin].
## Coroutine (voir `Tranches`). Le champ de distance vient du maillage, il n’est pas recalculé.
func places_libres(par_quartier: Dictionary) -> void:
	for idx: int in range(_champ.size()):
		if _champ[idx] > -0.4:
			continue
		if idx % 16 == 0:
			await Tranches.ceder(self)
		var p: Vector2 = _origine + Vector2(idx % _largeur, idx / _largeur) * PAS
		var d: float = _champ[idx] + rayon_ile(p)
		if d < 1.0:
			continue
		var q: String = quartier_au_point(p)
		if par_quartier.has(q):
			(par_quartier[q] as Array).append([p, d])


## Pelouse ronde de la Clairière, peinte par l’ombrage du sol (`shaders/toon_commun.gdshaderinc`).
func dessiner_pelouse(centre: Vector2, rayon: float) -> void:
	_sol_mat.set_shader_parameter("pelouse", Vector3(centre.x, centre.y, rayon))


## Case la plus proche (hors navettes) d’un point du plan.
func case_proche(p: Vector2) -> String:
	var best: float = 1e9
	var res: String = ""
	for i: int in range(_points.size()):
		var d2: float = p.distance_squared_to(_points[i])
		if d2 < best:
			best = d2
			res = _noms[i]
	return res


func quartier_au_point(p: Vector2) -> String:
	var c: String = case_proche(p)
	return donnees.quartier(c) if c != "" else "potager"


## Poids de chaque quartier au point p (lissés), pour mélanger les couleurs.
func _poids_quartiers(p: Vector2) -> Dictionary:
	var w: Dictionary = {}
	for i: int in range(_points.size()):
		var d2: float = p.distance_squared_to(_points[i])
		if d2 > 225.0:
			continue
		var k: float = 1.0 / ((d2 + 2.0) * (d2 + 2.0))
		w[_quartiers[i]] = float(w.get(_quartiers[i], 0.0)) + k
	var total: float = 0.0
	for v: float in w.values():
		total += v
	for q: String in w.keys():
		w[q] = float(w[q]) / maxf(total, 0.000001)
	return w


func couleur_sol(p: Vector2) -> Color:
	var w: Dictionary = _poids_quartiers(p)
	var c: Color = Color(0, 0, 0, 1)
	var v: float = sin(p.x * 0.8 + 1.3) * cos(p.y * 0.7) * 0.5 + 0.5
	for q: String in w.keys():
		var pal: Array = palettes.get(q, PALETTES["potager"])
		var base: Color = (pal[0] as Color).lerp(pal[1], 0.3 * v)
		c += base * float(w[q])
	c.a = float(w.get("potager", 0.0))
	return c


func couleur_roche(p: Vector2, profondeur: float) -> Color:
	var w: Dictionary = _poids_quartiers(p)
	var c: Color = Color(0, 0, 0, 1)
	for q: String in w.keys():
		var pal: Array = palettes.get(q, PALETTES["potager"])
		c += (pal[2] as Color).lerp(pal[3], profondeur) * float(w[q])
	c.a = 0.0
	return c


# ---------------------------------------------------------------- maillage

func _construire_maillage() -> void:
	var mini: Vector2 = Vector2(1e9, 1e9)
	var maxi: Vector2 = Vector2(-1e9, -1e9)
	for p: Vector2 in _points:
		mini = mini.min(p)
		maxi = maxi.max(p)
	mini -= Vector2(7.0, 7.0)
	maxi += Vector2(7.0, 7.0)
	var nx: int = int(ceil((maxi.x - mini.x) / PAS))
	var ny: int = int(ceil((maxi.y - mini.y) / PAS))
	var largeur: int = nx + 1
	_origine = mini
	_largeur = largeur
	var pos: PackedVector2Array = PackedVector2Array()
	var champ: PackedFloat32Array = PackedFloat32Array()
	pos.resize(largeur * (ny + 1))
	champ.resize(largeur * (ny + 1))
	for j: int in range(ny + 1):
		await Tranches.ceder(self)
		for i: int in range(nx + 1):
			var p: Vector2 = mini + Vector2(i, j) * PAS
			pos[j * largeur + i] = p
			champ[j * largeur + i] = sdf(p)
	await _combler(champ, nx, ny)
	_champ = champ
	# quads inclus (au moins un sommet dedans)
	var inclus: Dictionary = {}
	var utilises: Dictionary = {}
	for j: int in range(ny):
		await Tranches.ceder(self)
		for i: int in range(nx):
			var a: int = j * largeur + i
			var b: int = a + 1
			var c: int = a + largeur
			var dd: int = c + 1
			if champ[a] < 0.0 or champ[b] < 0.0 or champ[c] < 0.0 or champ[dd] < 0.0:
				inclus[a] = [a, b, c, dd]
				for v: int in [a, b, c, dd]:
					utilises[v] = true
	# sommets finaux (ramenés sur le bord) et normales sortantes
	var finale: Dictionary = {}     # idx -> Vector2
	var normale: Dictionary = {}    # idx -> Vector2 (sortante)
	for v: int in utilises.keys():
		await Tranches.ceder(self)
		var p: Vector2 = pos[v]
		var s: float = champ[v]
		var g: Vector2 = Vector2(
			sdf(p + Vector2(0.15, 0)) - sdf(p - Vector2(0.15, 0)),
			sdf(p + Vector2(0, 0.15)) - sdf(p - Vector2(0, 0.15))).normalized()
		normale[v] = g
		if s > 0.0:
			p -= g * s
		finale[v] = p
	var st: SurfaceTool = SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	_cache_haut.clear()
	var aretes: Dictionary = {}
	for k: int in inclus.keys():
		await Tranches.ceder(self)
		var q: Array = inclus[k]
		var a: int = q[0]
		var b: int = q[1]
		var c: int = q[2]
		var d: int = q[3]
		for tri: Array in [[a, b, d], [a, d, c]]:
			for v: int in tri:
				_sommet_haut(st, v, finale[v])
		for e: Array in [[a, b], [b, d], [d, c], [c, a]]:
			var cle: int = mini_cle(e[0], e[1])
			if aretes.has(cle):
				aretes[cle] = null
			else:
				aretes[cle] = e
	await Tranches.ceder(self)
	st.generate_normals()
	await Tranches.ceder(self)
	var mi: MeshInstance3D = MeshInstance3D.new()
	mi.name = "Dessus"
	mi.mesh = st.commit()
	_sol_mat = OutilsMesh.toon(Color.WHITE, false)
	_sol_mat.set_shader_parameter("couleur_sommet", true)
	_sol_mat.set_shader_parameter("sillons", true)
	_sol_mat.set_shader_parameter("sillons_par_alpha", true)
	mi.material_override = _sol_mat
	add_child(mi)
	await _falaise(aretes, finale, normale)


## Un vide que l’île entoure de partout n’a pas de sens au milieu du plateau : le sol s’y prolonge. On part du dehors et
## on avance de proche en proche ; ce qui n’est jamais atteint est enfermé.
func _combler(champ: PackedFloat32Array, nx: int, ny: int) -> void:
	var largeur: int = nx + 1
	var dehors: PackedByteArray = PackedByteArray()
	dehors.resize(champ.size())
	var pile: PackedInt32Array = PackedInt32Array([0])    # le coin de la grille est toujours dans le vide
	dehors[0] = 1
	while not pile.is_empty():
		var v: int = pile[pile.size() - 1]
		pile.resize(pile.size() - 1)
		var i: int = v % largeur
		var j: int = v / largeur
		for w: Vector2i in [Vector2i(i - 1, j), Vector2i(i + 1, j), Vector2i(i, j - 1), Vector2i(i, j + 1)]:
			if w.x < 0 or w.y < 0 or w.x > nx or w.y > ny:
				continue
			var k: int = w.y * largeur + w.x
			if dehors[k] == 0 and champ[k] >= 0.0:
				dehors[k] = 1
				pile.append(k)
	await Tranches.ceder(self)
	for k: int in range(champ.size()):
		if champ[k] >= 0.0 and dehors[k] == 0:
			_combles[Vector2i(k % largeur, k / largeur)] = true
			champ[k] = COMBLE


static func mini_cle(a: int, b: int) -> int:
	return mini(a, b) * 1000003 + maxi(a, b)


func _sommet_haut(st: SurfaceTool, idx: int, p: Vector2) -> void:
	if not _cache_haut.has(idx):
		var h: float = hauteur_sol(p.x, p.y)
		if sdf(p) > -0.5:
			h -= 0.1      # léger bourrelet au bord
		_cache_haut[idx] = [h, couleur_sol(p)]
	var d: Array = _cache_haut[idx]
	st.set_color(d[1])
	st.add_vertex(Vector3(p.x, d[0], p.y))


## Coroutine (voir `Tranches`).
func _falaise(aretes: Dictionary, finale: Dictionary, normale: Dictionary) -> void:
	# profil : [retrait, profondeur, bruit, teinte]
	var profil: Array = [[0.0, 0.0, 0.0, 0.0], [0.05, -1.0, 0.0, 0.05], [0.9, -3.0, 0.4, 0.3],
		[1.9, -5.6, 0.7, 0.55], [2.7, -8.0, 0.9, 0.8], [3.4, -10.2, 1.0, 1.0]]
	var st: SurfaceTool = SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for e: Variant in aretes.values():
		if e == null:
			continue
		await Tranches.ceder(self)
		var ia: int = (e as Array)[0]
		var ib: int = (e as Array)[1]
		var pa: Vector2 = finale[ia]
		var pb: Vector2 = finale[ib]
		var na: Vector2 = normale[ia]
		var nb: Vector2 = normale[ib]
		var normale_arete: Vector2 = Vector2(pb.y - pa.y, -(pb.x - pa.x))
		var anneaux_a: Array = []
		var anneaux_b: Array = []
		for pf: Array in profil:
			anneaux_a.append(_pt_falaise(pa, na, pf))
			anneaux_b.append(_pt_falaise(pb, nb, pf))
		for k: int in range(profil.size() - 1):
			var v00: Array = anneaux_a[k]
			var v10: Array = anneaux_b[k]
			var v01: Array = anneaux_a[k + 1]
			var v11: Array = anneaux_b[k + 1]
			_quad(st, v00, v10, v11, v01, Vector3(normale_arete.x, 0.0, normale_arete.y))
	await Tranches.ceder(self)
	st.generate_normals()
	await Tranches.ceder(self)
	var mi: MeshInstance3D = MeshInstance3D.new()
	mi.name = "Falaise"
	mi.mesh = st.commit()
	var m: ShaderMaterial = OutilsMesh.toon(Color.WHITE, false)
	m.set_shader_parameter("couleur_sommet", true)
	mi.material_override = m
	add_child(mi)


func _pt_falaise(p: Vector2, n: Vector2, pf: Array) -> Array:
	var bruit: float = float(pf[2]) * (sin(p.x * 1.7 + p.y * 0.9 + float(pf[1])) * 0.6 + sin(p.x * 0.9 - p.y * 1.9) * 0.4)
	var q: Vector2 = p - n * (float(pf[0]) + bruit)
	var h: float = hauteur_sol(p.x, p.y) - 0.1 + float(pf[1])
	var col: Color = couleur_roche(p, float(pf[3]))
	if int(floor(p.x * 0.7 + p.y * 0.9 + float(pf[1]))) % 2 == 0:
		col = col.darkened(0.07)
	return [Vector3(q.x, h, q.y), col]


## Quadrilatère orienté pour que la face avant regarde vers `vers_dehors`.
func _quad(st: SurfaceTool, a: Array, b: Array, c: Array, d: Array, vers_dehors: Vector3) -> void:
	var n: Vector3 = ((b[0] as Vector3) - (a[0] as Vector3)).cross((d[0] as Vector3) - (a[0] as Vector3))
	var ordre: Array = [[a, b, c], [a, c, d]]
	if n.dot(vers_dehors) > 0.0:
		ordre = [[a, c, b], [a, d, c]]
	for tri: Array in ordre:
		for v: Array in tri:
			st.set_color(v[1])
			st.add_vertex(v[0])
