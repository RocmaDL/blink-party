class_name Chemins
extends Node3D
## Le chemin : un ruban continu entre deux cases posées au sol (les navettes ont leurs propres arcs, voir
## `Navettes`). Il épouse le terrain, s’arrête au bord des cases, passe toujours sous leur dessus, et porte des
## chevrons qui disent le sens de la marche. Tout tient dans un seul maillage : un nœud, un appel de dessin.
##
## Seules exceptions, les deux sorties de la Clairière que le Grand Tournesol ouvre et ferme (`eclairer_route`) : chacune
## est un maillage à part, qui s’éteint ou s’allume de bout en bout.

const ALLEE: Color = Color("3446B0")
const ALLEE_CLAIRE: Color = Color("4B60D2")
const NUIT: Color = Color("0E1652")
const LAMPE: Color = Color("FFF3D6")
const DEMI_LARGEUR: float = 0.50
const LISERE: float = 0.075
## Épaisseur au-dessus du sol, bombé au milieu, et hauteur maximale à l’approche d’une case (son dessus est à 0,20 m).
const EPAISSEUR: float = 0.07
const BOMBE: float = 0.045
const PLAFOND_CASE: float = 0.07
const PAS: float = 0.24
const ECART_CHEVRONS: float = 0.95
## Au-delà de cette longueur, le lien se courbe un peu ; en deçà, il est droit.
const LONGUEUR_COURBE: float = 4.0
## Route ouverte par le Tournesol : la même lumière que les navettes à quai. Route fermée : elle s’éteint.
const ALLUME: Color = Color("7BFFE8")
const ETEINT: Color = Color(0.42, 0.42, 0.60)

var donnees: DonneesPlateau
var terrain: Terrain

var _sommets: PackedVector3Array = PackedVector3Array()
var _normales: PackedVector3Array = PackedVector3Array()
var _couleurs: PackedColorArray = PackedColorArray()
var _indices: PackedInt32Array = PackedInt32Array()
var _traces: Dictionary = {}       # "de>vers" -> [ligne, côtés, hauteurs, abscisses, début visible, fin visible]
var _troncons: Dictionary = {}     # côté -> ShaderMaterial du ruban de cette route
var portillons: Dictionary = {}    # côté -> Portillon
var _lumieres: Dictionary = {}     # côté -> MeshInstance3D (route allumée, cachée quand elle est fermée)


## Coroutine (voir `Tranches`).
func construire(d: DonneesPlateau, t: Terrain) -> void:
	donnees = d
	terrain = t
	var routes: Dictionary = {}    # côté -> [[de, vers]…]
	for cote: String in Tournesol.ANGLES:
		var cases_: PackedStringArray = d.route_du_tournesol(cote)
		for i: int in range(cases_.size() - 1):
			(routes.get_or_add(cote, []) as Array).append([cases_[i], cases_[i + 1]])
	for l: Dictionary in d.liens:
		var de: String = str(l["de"])
		var vers: String = str(l["vers"])
		if l.has("navette") or d.navette_de_case(de) != 0 or d.navette_de_case(vers) != 0:
			continue
		if routes.values().any(func(r: Array) -> bool: return r.has([de, vers])):
			continue
		await Tranches.ceder(self)
		_ruban(de, vers)
	if not _sommets.is_empty():
		_poser_ruban("Ruban")
	for cote: String in routes:
		await Tranches.ceder(self)
		for t_: Array in routes[cote]:
			_ruban(t_[0], t_[1])
		_troncons[cote] = _poser_ruban("Route_%s" % cote).material_override
		_lumieres[cote] = _allumer(cote)
		portillons[cote] = _portillon(routes[cote][0])


## Le portillon d’une route, en travers de son premier tronçon, plus près de l’arrivée : la place du pion reste libre.
func _portillon(troncon: Array) -> Portillon:
	var trace: Array = _traces["%s>%s" % troncon]
	var ligne: PackedVector2Array = trace[0]
	var i: int = clampi(roundi((ligne.size() - 1) * 0.60), 1, ligne.size() - 2)
	var sens: Vector2 = ligne[i + 1] - ligne[i - 1]
	var n: Portillon = Portillon.new()
	n.name = "Portillon_%s" % str(troncon[1])
	n.position = Vector3(ligne[i].x, (trace[2] as PackedFloat32Array)[i], ligne[i].y)
	n.rotation.y = atan2(-sens.x, -sens.y)
	add_child(n)
	return n


## Pose ce qui vient d’être tracé dans un nœud, et vide la feuille.
func _poser_ruban(nom: String) -> MeshInstance3D:
	var mat: ShaderMaterial = OutilsMesh.toon(Color.WHITE, false)
	mat.set_shader_parameter("couleur_sommet", true)
	mat.set_shader_parameter("seuil_clair", 0.40)    # les pentes du chemin restent d’un seul ton
	return _poser(nom, mat)


func _poser(nom: String, mat: Material) -> MeshInstance3D:
	var arr: Array = []
	arr.resize(Mesh.ARRAY_MAX)
	arr[Mesh.ARRAY_VERTEX] = _sommets
	arr[Mesh.ARRAY_NORMAL] = _normales
	arr[Mesh.ARRAY_COLOR] = _couleurs
	arr[Mesh.ARRAY_INDEX] = _indices
	var maillage: ArrayMesh = ArrayMesh.new()
	maillage.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
	var mi: MeshInstance3D = MeshInstance3D.new()
	mi.name = nom
	mi.mesh = maillage
	mi.material_override = mat
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(mi)
	_sommets = PackedVector3Array()
	_normales = PackedVector3Array()
	_couleurs = PackedColorArray()
	_indices = PackedInt32Array()
	return mi


## La route ouverte par le Tournesol s’allume jusqu’à sa sortie, l’autre s’éteint. `cote` : « est », « ouest », ou ""
## (rien d’allumé, rien de fermé).
func eclairer_route(cote: String, duree: float = 0.0) -> void:
	for c: String in _lumieres:
		(_lumieres[c] as Node3D).visible = c == cote
		(portillons[c] as Portillon).regler(c == cote, duree > 0.0)
		(_troncons[c] as ShaderMaterial).set_shader_parameter("albedo", Color.WHITE if c == cote or cote == "" else ETEINT)


## Le long d’une route, deux lisérés et des chevrons lumineux, juste au-dessus du ruban.
func _allumer(cote: String) -> MeshInstance3D:
	var route: PackedStringArray = donnees.route_du_tournesol(cote)
	for i: int in range(route.size() - 1):
		var trace: Array = _traces.get("%s>%s" % [route[i], route[i + 1]], [])
		if trace.is_empty():
			continue
		for u: float in [-DEMI_LARGEUR + 0.045, DEMI_LARGEUR - 0.045]:
			_lisere(trace, u)
		_chevrons(trace[0], trace[1], trace[2], trace[3], trace[4], trace[5], ALLUME, 0.02)
	var mat: StandardMaterial3D = StandardMaterial3D.new()
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.albedo_color = ALLUME
	var mi: MeshInstance3D = _poser("Lumiere_%s" % cote, mat)
	mi.visible = false
	return mi


func _lisere(trace: Array, u: float) -> void:
	var ligne: PackedVector2Array = trace[0]
	var base: int = _sommets.size()
	for i: int in range(ligne.size()):
		for du: float in [-0.055, 0.055]:
			_sommet(_point(ligne[i], (trace[1] as PackedVector2Array)[i], u + du, (trace[2] as PackedFloat32Array)[i] + 0.035), Vector3.UP, ALLUME)
	for i: int in range(ligne.size() - 1):
		var q: int = base + i * 2
		_indices.append_array(PackedInt32Array([q, q + 2, q + 1, q + 1, q + 2, q + 3]))


## Distance du centre d’une case à son bord dans la direction `dir` (plan).
static func bord_de_case(type: String, dir: Vector2) -> float:
	var a: Vector2 = dir.normalized().abs()
	match type:
		"boutique":
			return 0.92 / maxf(a.x, a.y)
		"vol_blink":
			return 1.18 / (a.x + a.y)
		"cadeau", "lunette":
			return 0.92
		"serre", "cueillette":
			return 0.90
		"citerne":
			return 1.06
		"blink":
			return 1.25
		"depart":
			return PlaceDepart.MARGE_MARCHE    # le chemin naît au bord de l’estrade
	return 1.0


## Distance du centre où le ruban s’arrête : assez loin sous le bord pour que ses coins, plus larges que la courbe de
## la case, ne laissent pas de jour. Il y passe toujours sous le dessus de la case (voir `_hauteur`).
static func arret_du_ruban(type: String, dir: Vector2) -> float:
	return bord_de_case(type, dir) - float({"boutique": 0.08, "vol_blink": 0.55, "cadeau": 0.36, "serre": 0.30, "cueillette": 0.30, "citerne": 0.42, "lunette": 0.30}.get(type, 0.18))


func _direction(de: String, vers: String) -> Vector2:
	var a: Vector3 = donnees.position_case(de)
	var b: Vector3 = donnees.position_case(vers)
	return Vector2(b.x - a.x, b.z - a.z).normalized()


## Direction du ruban à l’entrée ou à la sortie d’une case : un compromis entre ses deux liens.
func _tangente(de: String, vers: String, au_depart: bool) -> Vector2:
	var ici: Vector2 = _direction(de, vers)
	for l: Dictionary in donnees.liens:
		var a: String = str(l["de"])
		var b: String = str(l["vers"])
		if l.has("navette") or donnees.navette_de_case(a) != 0 or donnees.navette_de_case(b) != 0:
			continue
		if (au_depart and b == de) or (not au_depart and a == vers):
			return (ici * 1.6 + _direction(a, b)).normalized()
	return ici


func _ruban(de: String, vers: String) -> void:
	var a: Vector3 = donnees.position_case(de)
	var b: Vector3 = donnees.position_case(vers)
	var pa: Vector2 = Vector2(a.x, a.z)
	var pb: Vector2 = Vector2(b.x, b.z)
	var corde: float = pa.distance_to(pb)
	var bras: float = corde * 0.3 if corde > LONGUEUR_COURBE else 0.0
	var c1: Vector2 = pa + _tangente(de, vers, true) * bras
	var c2: Vector2 = pb - _tangente(de, vers, false) * bras
	# ligne centrale, à pas réguliers, du bord d’une case au bord de l’autre
	var fin: PackedVector2Array = PackedVector2Array()
	for i: int in range(41):
		var t: float = float(i) / 40.0
		fin.append(pa.lerp(pb, t) if bras == 0.0 else pa.bezier_interpolate(c1, c2, pb, t))
	var bord_a: float = bord_de_case(donnees.type_case(de), fin[4] - pa)
	var bord_b: float = bord_de_case(donnees.type_case(vers), fin[36] - pb)
	var depart: float = arret_du_ruban(donnees.type_case(de), fin[4] - pa)
	var arrivee: float = arret_du_ruban(donnees.type_case(vers), fin[36] - pb)
	var ligne: PackedVector2Array = _reechantillonner(fin, depart, arrivee)
	var n: int = ligne.size()
	if n < 2:
		return
	var long: float = 0.0
	var abscisses: PackedFloat32Array = PackedFloat32Array([0.0])
	for i: int in range(1, n):
		long += ligne[i].distance_to(ligne[i - 1])
		abscisses.append(long)
	var cotes: PackedVector2Array = PackedVector2Array()
	var hauteurs: PackedFloat32Array = PackedFloat32Array()
	for i: int in range(n):
		var dir: Vector2 = (ligne[mini(i + 1, n - 1)] - ligne[maxi(i - 1, 0)]).normalized()
		cotes.append(Vector2(-dir.y, dir.x))
		hauteurs.append(_hauteur(ligne[i], cotes[i], ligne[i].distance_to(pa) - bord_a, ligne[i].distance_to(pb) - bord_b, a.y, b.y))
	_bande(ligne, cotes, hauteurs, abscisses)
	_chevrons(ligne, cotes, hauteurs, abscisses, bord_a - depart, long - (bord_b - arrivee))
	_traces["%s>%s" % [de, vers]] = [ligne, cotes, hauteurs, abscisses, bord_a - depart, long - (bord_b - arrivee)]


## Points à pas régulier le long de `fin`, sans les `debut` premiers mètres ni les `retrait` derniers.
static func _reechantillonner(fin: PackedVector2Array, debut: float, retrait: float) -> PackedVector2Array:
	var cumul: PackedFloat32Array = PackedFloat32Array([0.0])
	for i: int in range(1, fin.size()):
		cumul.append(cumul[i - 1] + fin[i].distance_to(fin[i - 1]))
	var total: float = cumul[cumul.size() - 1]
	var utile: float = total - debut - retrait
	var res: PackedVector2Array = PackedVector2Array()
	if utile < 0.1:
		return res
	var n: int = maxi(int(ceil(utile / PAS)), 2)
	var k: int = 1
	for i: int in range(n + 1):
		var s: float = debut + utile * float(i) / n
		while k < fin.size() - 1 and cumul[k] < s:
			k += 1
		res.append(fin[k - 1].lerp(fin[k], (s - cumul[k - 1]) / maxf(cumul[k] - cumul[k - 1], 0.0001)))
	return res


## Hauteur du ruban : au-dessus du sol sur toute sa largeur, et jamais plus haut que `PLAFOND_CASE` au bord d’une case.
## `da`, `db` : distance au bord de chacune des deux cases (négative dessous).
func _hauteur(p: Vector2, cote: Vector2, da: float, db: float, ya: float, yb: float) -> float:
	var g: Vector2 = p + cote * DEMI_LARGEUR
	var d: Vector2 = p - cote * DEMI_LARGEUR
	var h: float = terrain.hauteur_maillage(p.x, p.y) + EPAISSEUR
	h = maxf(h, maxf(terrain.hauteur_maillage(g.x, g.y), terrain.hauteur_maillage(d.x, d.y)) + EPAISSEUR * 0.5)
	# la contrainte de chaque case ne vaut qu’à son approche : elle se relâche vite en s’éloignant
	var plancher: float = h - EPAISSEUR * 0.55    # si le sol lui-même déborde sur la case, le ruban reste posé dessus
	var la: float = maxf(da, 0.0)
	var lb: float = maxf(db, 0.0)
	h = minf(h, minf(ya + PLAFOND_CASE + la * (1.0 + 3.0 * la), yb + PLAFOND_CASE + lb * (1.0 + 3.0 * lb)))
	return h if minf(da, db) < 0.02 else maxf(h, plancher)


func _point(p: Vector2, cote: Vector2, u: float, h: float) -> Vector3:
	return Vector3(p.x + cote.x * u, h, p.y + cote.y * u)


func _sommet(p: Vector3, n: Vector3, c: Color) -> void:
	_sommets.append(p)
	_normales.append(n)
	_couleurs.append(c)


## Coupe du ruban, de gauche à droite : talus, liseré nuit, tablier bombé, liseré, talus.
func _bande(ligne: PackedVector2Array, cotes: PackedVector2Array, hauteurs: PackedFloat32Array, abscisses: PackedFloat32Array) -> void:
	var bord: float = DEMI_LARGEUR - LISERE
	var coupe: Array = [
		[-DEMI_LARGEUR - 0.03, -0.45, NUIT], [-DEMI_LARGEUR, 0.0, NUIT], [-bord, 0.012, NUIT],
		[-bord, 0.012, ALLEE], [-bord * 0.45, BOMBE * 0.8, ALLEE_CLAIRE], [bord * 0.45, BOMBE * 0.8, ALLEE_CLAIRE], [bord, 0.012, ALLEE],
		[bord, 0.012, NUIT], [DEMI_LARGEUR, 0.0, NUIT], [DEMI_LARGEUR + 0.03, -0.45, NUIT],
	]
	var m: int = coupe.size()
	var base: int = _sommets.size()
	for i: int in range(ligne.size()):
		var i0: int = maxi(i - 1, 0)
		var i1: int = mini(i + 1, ligne.size() - 1)
		var pente: float = (hauteurs[i1] - hauteurs[i0]) / maxf(abscisses[i1] - abscisses[i0], 0.01)
		var dir: Vector2 = Vector2(cotes[i].y, -cotes[i].x)
		var normale: Vector3 = Vector3(-dir.x * pente, 1.0, -dir.y * pente).normalized()
		for c: Array in coupe:
			_sommet(_point(ligne[i], cotes[i], float(c[0]), hauteurs[i] + float(c[1])), normale, c[2])
	for i: int in range(ligne.size() - 1):
		for k: int in range(m - 1):
			if k == 2 or k == 6:
				continue    # même arête, deux couleurs
			var q: int = base + i * m + k
			_indices.append_array(PackedInt32Array([q, q + m, q + 1, q + 1, q + m, q + m + 1]))


## Chevrons lampe, posés sur la partie visible du tablier (de `debut` à `fin`), tournés vers la case suivante.
func _chevrons(ligne: PackedVector2Array, cotes: PackedVector2Array, hauteurs: PackedFloat32Array, abscisses: PackedFloat32Array, debut: float, fin: float, teinte: Color = LAMPE, releve: float = 0.0) -> void:
	var visible_: float = fin - debut
	var n: int = maxi(1, roundi(visible_ / ECART_CHEVRONS))
	for k: int in range(n):
		var s: float = debut + visible_ * (float(k) + 0.5) / n
		var base: int = _sommets.size()
		# [avance le long du ruban, écart latéral]
		for q: Array in [[0.17, 0.0], [0.03, 0.0], [-0.04, 0.23], [-0.18, 0.23], [-0.04, -0.23], [-0.18, -0.23]]:
			var p: Vector3 = _sur_ruban(ligne, cotes, hauteurs, abscisses, s + float(q[0]), float(q[1]))
			_sommet(p + Vector3.UP * releve, Vector3.UP, teinte)
		_indices.append_array(PackedInt32Array([base, base + 2, base + 1, base + 1, base + 2, base + 3,
				base, base + 1, base + 4, base + 1, base + 5, base + 4]))


func _sur_ruban(ligne: PackedVector2Array, cotes: PackedVector2Array, hauteurs: PackedFloat32Array, abscisses: PackedFloat32Array, s: float, u: float) -> Vector3:
	var i: int = 1
	while i < ligne.size() - 1 and abscisses[i] < s:
		i += 1
	var t: float = clampf((s - abscisses[i - 1]) / maxf(abscisses[i] - abscisses[i - 1], 0.0001), 0.0, 1.0)
	var h: float = lerpf(hauteurs[i - 1], hauteurs[i], t) + BOMBE + 0.012
	return _point(ligne[i - 1].lerp(ligne[i], t), cotes[i - 1].lerp(cotes[i], t), u, h)
