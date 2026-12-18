class_name DecorPotager
extends Node3D
## Décor du Potager de Saturne : île de terre labourée en relief, allée, pont,
## serres, légumes géants, arbres, Saturne au loin. Tout est posé par code
## avec des modèles Kenney (CC0) et des formes simples, en ombrage toon.

const K: String = "res://assets/tiers/kenney/"
const TERRE: Color = Color("C96F45")
const AMBRE: Color = Color("E9A35C")
const BRAISE: Color = Color("B8563A")
const ALLEE: Color = Color("3446B0")
const LAMPE: Color = Color("FFF3D6")
const BOIS: Color = Color("B77A4A")

var donnees: DonneesPlateau
var _pts: Array[Vector2] = []
var _zs: Array[float] = []
var _segments: Array = []   # [Vector2 a, Vector2 b]
var _rng: RandomNumberGenerator = RandomNumberGenerator.new()
var _sol_mat: ShaderMaterial
var _ravin_a: Vector2 = Vector2.ZERO
var _ravin_b: Vector2 = Vector2.ZERO


func construire(d: DonneesPlateau) -> void:
	donnees = d
	_rng.seed = 20261218
	for cid: String in d.ordre_ids:
		var c: Dictionary = d.cases[cid]
		_pts.append(Vector2(float(c["x"]), float(c["y"])))
		_zs.append(-1.3 if bool(c.get("pont", false)) else float(c.get("z", 0.0)) - 0.18)
	for cid: String in d.ordre_ids:
		for s: String in d.suivants(cid):
			var a: Vector3 = d.position_case(cid)
			var b: Vector3 = d.position_case(s)
			_segments.append([Vector2(a.x, a.z), Vector2(b.x, b.z)])
	_calculer_ravin()
	_construire_ile()
	_construire_allee()
	_construire_decor()
	_construire_lointain()


# ---------------------------------------------------------------- terrain

func _calculer_ravin() -> void:
	var a: Vector2 = Vector2.ZERO
	var b: Vector2 = Vector2.ZERO
	var n: int = 0
	for cid: String in donnees.ordre_ids:
		if bool((donnees.cases[cid] as Dictionary).get("pont", false)):
			var p: Vector3 = donnees.position_case(cid)
			if n == 0:
				a = Vector2(p.x, p.z)
			b = Vector2(p.x, p.z)
			n += 1
	if n >= 2:
		var dir: Vector2 = (b - a).normalized()
		_ravin_a = a - dir * 1.2
		_ravin_b = b + dir * 1.2


func hauteur_sol(x: float, y: float) -> float:
	var p: Vector2 = Vector2(x, y)
	var somme: float = 0.0
	var poids: float = 0.0
	for i: int in range(_pts.size()):
		var d2: float = p.distance_squared_to(_pts[i])
		var w: float = 1.0 / pow(d2 + 0.9, 2.0)
		somme += w * _zs[i]
		poids += w
	somme += 0.0004 * 0.0
	poids += 0.0006
	var h: float = somme / poids
	h += 0.18 * sin(x * 0.55) * cos(y * 0.47) + 0.1 * sin(x * 1.3 + y * 0.9)
	if _ravin_a != _ravin_b:
		var d: float = _dist_segment(p, _ravin_a, _ravin_b)
		var t: float = 1.0 - smoothstep(1.3, 3.6, d)
		h = lerpf(h, -2.2, t)
	return h


func _rayon_ile(theta: float) -> float:
	return 17.0 + 1.6 * sin(3.0 * theta + 0.5) + 1.1 * sin(5.0 * theta + 2.0)


func _construire_ile() -> void:
	var seg: int = 96
	var anneaux: int = 34
	# --- dessus
	var st: SurfaceTool = SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var grille: Array = []
	for k: int in range(anneaux + 1):
		var ligne: Array = []
		for j: int in range(seg):
			var th: float = TAU * float(j) / seg
			var r: float = _rayon_ile(th) * float(k) / anneaux
			var x: float = cos(th) * r
			var y: float = sin(th) * r
			var h: float = hauteur_sol(x, y)
			# bord légèrement relevé en bourrelet
			if k >= anneaux - 1:
				h -= 0.1
			ligne.append([Vector3(x, h, y), _couleur_sol(x, y, h)])
		grille.append(ligne)
	_ajouter_bande(st, grille, seg)
	st.generate_normals()
	var dessus: ArrayMesh = st.commit()
	_sol_mat = OutilsMesh.toon(Color.WHITE, false)
	_sol_mat.set_shader_parameter("couleur_sommet", true)
	_sol_mat.set_shader_parameter("sillons", true)
	var mi: MeshInstance3D = MeshInstance3D.new()
	mi.mesh = dessus
	mi.material_override = _sol_mat
	add_child(mi)

	# --- falaise et dessous (rocher suspendu)
	var st2: SurfaceTool = SurfaceTool.new()
	st2.begin(Mesh.PRIMITIVE_TRIANGLES)
	var g2: Array = []
	var profils: Array = [[1.0, 0.0, 0.0], [0.99, -1.1, 0.0], [0.9, -3.2, 0.4], [0.7, -6.0, 0.7], [0.42, -8.6, 1.0], [0.16, -10.6, 1.3], [0.0, -11.6, 1.5]]
	for pf: Array in profils:
		var ligne2: Array = []
		for j: int in range(seg):
			var th: float = TAU * float(j) / seg
			var r: float = _rayon_ile(th) * float(pf[0])
			var bruit: float = float(pf[2]) * (sin(th * 7.0 + float(pf[1])) * 0.6 + sin(th * 13.0) * 0.4)
			var x: float = cos(th) * (r + bruit)
			var y: float = sin(th) * (r + bruit)
			var h0: float = hauteur_sol(cos(th) * _rayon_ile(th), sin(th) * _rayon_ile(th)) - 0.1
			var yy: float = (h0 if float(pf[1]) == 0.0 else float(pf[1]) + h0 * 0.3)
			var t: float = clampf(-float(pf[1]) / 11.0, 0.0, 1.0)
			var col: Color = BRAISE.lerp(Color("6A3A52"), t)
			if int(floor(th * 6.0 + float(pf[1]))) % 2 == 0:
				col = col.darkened(0.08)
			ligne2.append([Vector3(x, yy, y), col])
		g2.append(ligne2)
	_ajouter_bande(st2, g2, seg)
	st2.generate_normals()
	var mi2: MeshInstance3D = MeshInstance3D.new()
	mi2.mesh = st2.commit()
	var m2: ShaderMaterial = OutilsMesh.toon(Color.WHITE, false)
	m2.set_shader_parameter("couleur_sommet", true)
	mi2.material_override = m2
	add_child(mi2)


func _ajouter_bande(st: SurfaceTool, grille: Array, seg: int) -> void:
	for k: int in range(grille.size() - 1):
		for j: int in range(seg):
			var j2: int = (j + 1) % seg
			var a: Array = grille[k][j]
			var b: Array = grille[k][j2]
			var c: Array = grille[k + 1][j]
			var d: Array = grille[k + 1][j2]
			for tri: Array in [[a, c, b], [b, c, d]]:
				for v: Array in tri:
					st.set_color(v[1])
					st.add_vertex(v[0])


func _couleur_sol(x: float, y: float, h: float) -> Color:
	var base: Color = TERRE
	var v: float = sin(x * 0.8 + 1.3) * cos(y * 0.7) * 0.5 + 0.5
	base = base.lerp(AMBRE, 0.25 * v)
	if h > 1.0:
		base = base.lerp(AMBRE, 0.25)
	return base


# ---------------------------------------------------------------- allée et pont

func _dist_segment(p: Vector2, a: Vector2, b: Vector2) -> float:
	var ab: Vector2 = b - a
	var t: float = clampf((p - a).dot(ab) / maxf(ab.length_squared(), 0.0001), 0.0, 1.0)
	return p.distance_to(a + ab * t)


func dist_allee(p: Vector2) -> float:
	var m: float = 1e9
	for s: Array in _segments:
		m = minf(m, _dist_segment(p, s[0], s[1]))
	return m


func _construire_allee() -> void:
	for cid: String in donnees.ordre_ids:
		for s: String in donnees.suivants(cid):
			var a: Vector3 = donnees.position_case(cid)
			var b: Vector3 = donnees.position_case(s)
			var pont: bool = bool((donnees.cases[cid] as Dictionary).get("pont", false)) or bool((donnees.cases[s] as Dictionary).get("pont", false))
			if pont:
				_pont(a, b)
			else:
				_ruban(a, b)


func _oriente(n: Node3D, a: Vector3, b: Vector3) -> void:
	n.position = (a + b) * 0.5
	n.look_at_from_position(n.position, b, Vector3.UP)


func _ruban(a: Vector3, b: Vector3) -> void:
	var longueur: float = a.distance_to(b)
	var box: BoxMesh = BoxMesh.new()
	box.size = Vector3(0.95, 0.5, longueur)
	var r: MeshInstance3D = OutilsMesh.primitive(box, ALLEE, true, 3.0)
	_oriente(r, a + Vector3(0, -0.14, 0), b + Vector3(0, -0.14, 0))
	add_child(r)
	# pointillés lampe
	var n: int = int(longueur / 0.62)
	for i: int in range(1, n):
		var t: float = float(i) / n
		var p: Vector3 = a.lerp(b, t)
		var dot: MeshInstance3D = MeshInstance3D.new()
		var cyl: CylinderMesh = CylinderMesh.new()
		cyl.top_radius = 0.07
		cyl.bottom_radius = 0.07
		cyl.height = 0.03
		cyl.radial_segments = 8
		dot.mesh = cyl
		var mat: StandardMaterial3D = StandardMaterial3D.new()
		mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		mat.albedo_color = LAMPE.darkened(0.15)
		dot.material_override = mat
		dot.position = p + Vector3(0, 0.12, 0)
		dot.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		add_child(dot)


func _pont(a: Vector3, b: Vector3) -> void:
	var longueur: float = a.distance_to(b)
	var box: BoxMesh = BoxMesh.new()
	box.size = Vector3(1.9, 0.22, longueur)
	var tablier: MeshInstance3D = OutilsMesh.primitive(box, BOIS, true, 3.0)
	_oriente(tablier, a + Vector3(0, -0.12, 0), b + Vector3(0, -0.12, 0))
	add_child(tablier)
	var n: int = int(longueur / 0.85)
	var dir: Vector3 = (b - a).normalized()
	var lat: Vector3 = dir.cross(Vector3.UP).normalized()
	for i: int in range(n + 1):
		var p: Vector3 = a.lerp(b, float(i) / n)
		for cote: float in [-1.0, 1.0]:
			var pot: MeshInstance3D = OutilsMesh.primitive(_boite(Vector3(0.14, 0.7, 0.14)), BOIS.darkened(0.2), true, 2.5)
			pot.position = p + lat * cote * 0.92 + Vector3(0, 0.22, 0)
			add_child(pot)
	for cote: float in [-1.0, 1.0]:
		var rail: MeshInstance3D = OutilsMesh.primitive(_boite(Vector3(0.1, 0.1, longueur)), BOIS.lightened(0.1), true, 2.5)
		_oriente(rail, a + lat * cote * 0.92 + Vector3(0, 0.52, 0), b + lat * cote * 0.92 + Vector3(0, 0.52, 0))
		add_child(rail)
	# piles de pierre sous le tablier
	var milieu: Vector3 = (a + b) * 0.5
	var pile: MeshInstance3D = OutilsMesh.primitive(_boite(Vector3(0.7, 4.0, 0.7)), Color("8C97D6"), true, 3.0)
	pile.position = milieu + Vector3(0, -2.2, 0)
	add_child(pile)


func _boite(taille: Vector3) -> BoxMesh:
	var b: BoxMesh = BoxMesh.new()
	b.size = taille
	return b


# ---------------------------------------------------------------- décor

func _place_valide(p: Vector2, dmin: float, dmax: float) -> bool:
	var d: float = dist_allee(p)
	return d >= dmin and d <= dmax and p.length() < _rayon_ile(atan2(p.y, p.x)) - 1.6


## Vrai si un objet haut en `p` cacherait le chemin depuis la caméra (au sud, vers +Y du plan).
func _masque_camera(p: Vector2, haut: float) -> bool:
	var portee: float = haut * 0.95
	for q: Vector2 in _pts:
		if absf(q.x - p.x) < 2.8 and q.y < p.y and p.y - q.y < portee + 1.5:
			return true
	return false


func _semer(chemin: String, nombre: int, dmin: float, dmax: float, echelle: float, variation: float = 0.25, contour: bool = true, teinte: Color = Color.WHITE, essais: int = 500, rmin: float = 0.0, haut: float = 0.0) -> void:
	var places: int = 0
	var tent: int = 0
	while places < nombre and tent < essais:
		tent += 1
		var th: float = _rng.randf() * TAU
		var r: float = sqrt(_rng.randf()) * 16.5
		var p: Vector2 = Vector2(cos(th) * r, sin(th) * r)
		if r < rmin or not _place_valide(p, dmin, dmax) or (haut > 0.0 and _masque_camera(p, haut)) or (haut >= 4.0 and p.y > 1.0):
			continue
		var n: Node3D = OutilsMesh.modele(chemin, contour, 2.5, teinte)
		var e: float = echelle * (1.0 + _rng.randf_range(-variation, variation))
		n.scale = Vector3.ONE * e
		n.rotation.y = _rng.randf() * TAU
		n.position = Vector3(p.x, hauteur_sol(p.x, p.y) - 0.04, p.y)
		add_child(n)
		places += 1


func _poser(chemin: String, p: Vector2, echelle: float, rot_deg: float = 0.0, dy: float = 0.0, contour: bool = true) -> Node3D:
	var n: Node3D = OutilsMesh.modele(chemin, contour, 3.0)
	n.scale = Vector3.ONE * echelle
	n.rotation_degrees.y = rot_deg
	n.position = Vector3(p.x, hauteur_sol(p.x, p.y) + dy, p.y)
	add_child(n)
	return n


func _construire_decor() -> void:
	var nat: String = K + "nature-kit/"
	var esp: String = K + "space-kit/"
	var pla: String = K + "platformer-kit/"
	# légumes géants le long de l’allée
	_semer(nat + "crop_pumpkin.glb", 6, 2.1, 4.8, 5.2, 0.25, true, Color.WHITE, 500, 0.0, 2.0)
	_semer(nat + "crop_carrot.glb", 7, 2.1, 4.8, 5.0, 0.25, true, Color.WHITE, 500, 0.0, 2.2)
	_semer(nat + "crop_melon.glb", 5, 2.1, 5.0, 4.6, 0.25, true, Color.WHITE, 500, 0.0, 1.8)
	_semer(nat + "crop_turnip.glb", 6, 2.1, 5.0, 4.8, 0.25, true, Color.WHITE, 500, 0.0, 2.2)
	# buissons, fleurs, champignons
	_semer(nat + "plant_bushDetailed.glb", 22, 2.5, 5.0, 3.4, 0.25, false, Color(0.8, 0.92, 0.88))
	_semer(nat + "plant_bush.glb", 12, 2.6, 5.5, 3.2, 0.25, false, Color(0.8, 0.92, 0.88))
	_semer(nat + "flower_purpleA.glb", 14, 1.9, 4.2, 4.2, 0.3, false)
	_semer(nat + "flower_redA.glb", 14, 1.9, 4.2, 4.2, 0.3, false)
	_semer(nat + "flower_yellowA.glb", 14, 1.9, 4.2, 4.2, 0.3, false)
	_semer(nat + "mushroom_redGroup.glb", 6, 2.8, 6.0, 4.2)
	_semer(nat + "mushroom_tanGroup.glb", 4, 2.8, 6.0, 4.0)
	_semer(nat + "rock_largeA.glb", 7, 2.4, 7.0, 2.8)
	# arbres en retrait et sur le pourtour
	var arbre: Color = Color(0.72, 0.86, 0.8)
	_semer(nat + "tree_fat.glb", 6, 3.4, 12.0, 3.4, 0.2, true, arbre, 600, 10.5, 4.5)
	_semer(nat + "tree_oak.glb", 6, 3.4, 12.0, 3.3, 0.2, true, arbre, 600, 10.5, 4.5)
	_semer(nat + "tree_detailed.glb", 6, 3.4, 12.0, 3.1, 0.2, true, arbre, 600, 10.5, 4.5)
	# haies et clôtures
	_semer(pla + "hedge.glb", 10, 2.6, 5.0, 2.2)
	# rangs de culture (potagers cultivés)
	for centre: Vector2 in [Vector2(-1.0, -1.5), Vector2(-9.0, -9.5), Vector2(8.5, -8.0), Vector2(-14.0, 1.5), Vector2(13.5, 3.5)]:
		_potager(centre)
	# serres
	for infos: Array in [[Vector2(-1.0, -2.0), 8.0, 1.8], [Vector2(-6.0, -4.0), -20.0, 1.6], [Vector2(-1.5, -10.5), 5.0, 2.0], [Vector2(8.0, -10.0), -15.0, 1.8]]:
		var pos: Vector2 = infos[0]
		if dist_allee(pos) > 3.6 and not _masque_camera(pos, 3.2):
			_serre(pos, float(infos[1]), float(infos[2]))
	# la Station : une devanture à auvent près de la case boutique
	_station(donnees.position_case("P12"))
	# cristaux autour du Blink
	var pb: Vector3 = donnees.position_case("P8")
	for i: int in range(5):
		var a: float = TAU * float(i) / 5.0 + 0.4
		_poser(esp + "rock_crystalsLargeA.glb", Vector2(pb.x + cos(a) * 2.9, pb.z + sin(a) * 2.9), 1.5, _rng.randf() * 360.0)
	# départ : fanion et panneau d’embranchement
	var p0: Vector3 = donnees.position_case("P0")
	_poser(pla + "flag.glb", Vector2(p0.x + 1.9, p0.z + 0.2), 3.4)
	var p5: Vector3 = donnees.position_case("P5")
	_poser(pla + "sign.glb", Vector2(p5.x - 1.8, p5.z - 0.6), 3.4, 30.0)
	# épouvantail-satellite
	var pe: Vector2 = Vector2(-9.5, 4.5)
	if dist_allee(pe) > 2.5:
		_poser(esp + "satelliteDish_large.glb", pe, 4.2, 40.0, 1.6)
		var mat: Node3D = OutilsMesh.primitive(_boite(Vector3(0.14, 1.8, 0.14)), BOIS, true, 2.5)
		mat.position = Vector3(pe.x, hauteur_sol(pe.x, pe.y) + 0.8, pe.y)
		add_child(mat)


func _station(p: Vector3) -> void:
	var racine: Node3D = Node3D.new()
	racine.position = Vector3(p.x - 0.4, p.y - 0.3, p.z - 3.6)
	racine.rotation_degrees.y = 0.0
	add_child(racine)
	var mur: MeshInstance3D = OutilsMesh.primitive(_boite(Vector3(3.6, 2.6, 2.0)), Color("A9B4E8"), true, 3.5)
	mur.position = Vector3(0, 1.3, 0)
	racine.add_child(mur)
	for i: int in range(6):
		var bande: MeshInstance3D = OutilsMesh.primitive(_boite(Vector3(0.62, 0.16, 1.5)), Color("33D69F") if i % 2 == 0 else LAMPE, false)
		bande.position = Vector3(-1.55 + 0.62 * i, 2.35 - 0.0, 1.55)
		bande.rotation_degrees.x = 18.0
		racine.add_child(bande)
	var vitrine: MeshInstance3D = OutilsMesh.primitive(_boite(Vector3(2.4, 1.1, 0.1)), Color("14206E"), false)
	vitrine.position = Vector3(0, 1.0, 1.02)
	racine.add_child(vitrine)
	var enseigne: MeshInstance3D = OutilsMesh.primitive(_boite(Vector3(2.0, 0.55, 0.14)), Color("33D69F"), true, 2.5)
	enseigne.position = Vector3(0, 3.0, 0.7)
	racine.add_child(enseigne)
	var cap: MeshInstance3D = OutilsMesh.primitive(_boite(Vector3(0.14, 0.6, 0.14)), BOIS, true, 2.0)
	cap.position = Vector3(0, 2.85, 0.0)
	racine.add_child(cap)


func _potager(centre: Vector2) -> void:
	if dist_allee(centre) < 3.2:
		return
	var nat: String = K + "nature-kit/"
	var legumes: Array = ["crops_leafsStageB.glb", "crops_cornStageD.glb", "crops_wheatStageB.glb", "crop_carrot.glb"]
	for rang: int in range(4):
		var legume: String = legumes[rang % legumes.size()]
		for i: int in range(5):
			var p: Vector2 = centre + Vector2(float(i) * 1.5 - 3.0, float(rang) * 1.7 - 2.5)
			if dist_allee(p) < 2.6 or p.length() > _rayon_ile(atan2(p.y, p.x)) - 2.2:
				continue
			var s: Node3D = OutilsMesh.modele(nat + "crops_dirtRow.glb", false, 2.0, Color(0.62, 0.38, 0.3))
			s.scale = Vector3(1.5, 1.5, 1.5)
			s.position = Vector3(p.x, hauteur_sol(p.x, p.y) + 0.0, p.y)
			add_child(s)
			var plant: Node3D = OutilsMesh.modele(nat + legume, false, 2.0, Color(0.8, 0.92, 0.88))
			plant.scale = Vector3.ONE * 2.6
			plant.position = Vector3(p.x, hauteur_sol(p.x, p.y) + 0.07, p.y)
			plant.rotation.y = _rng.randf() * TAU
			add_child(plant)


func _serre(p: Vector2, rot: float, echelle: float) -> void:
	var racine: Node3D = Node3D.new()
	racine.position = Vector3(p.x, hauteur_sol(p.x, p.y) - 0.1, p.y)
	racine.rotation_degrees.y = rot
	racine.scale = Vector3.ONE * echelle * 0.4
	add_child(racine)
	var verre: Color = Color("6FCDAA")
	var murs: MeshInstance3D = OutilsMesh.primitive(_boite(Vector3(5.0, 2.0, 3.6)), verre, true, 3.0)
	murs.position = Vector3(0, 1.0, 0)
	racine.add_child(murs)
	for cote: float in [-1.0, 1.0]:
		var pan: MeshInstance3D = OutilsMesh.primitive(_boite(Vector3(5.2, 0.16, 2.3)), Color("33D69F"), true, 3.0)
		pan.position = Vector3(0, 2.75, cote * 0.95)
		pan.rotation_degrees.x = -cote * 32.0
		racine.add_child(pan)
	for i: int in range(5):
		var mont: MeshInstance3D = OutilsMesh.primitive(_boite(Vector3(0.12, 2.0, 0.12)), Color("0E1652"), false)
		mont.position = Vector3(-2.0 + i, 1.0, 1.84)
		racine.add_child(mont)
	var fronton: MeshInstance3D = OutilsMesh.primitive(_boite(Vector3(0.1, 0.9, 3.0)), verre, false)
	fronton.position = Vector3(2.52, 2.3, 0)
	racine.add_child(fronton)


# ---------------------------------------------------------------- lointain

func _construire_lointain() -> void:
	# Saturne : planète à bandes et anneau incliné
	var saturne: Node3D = Node3D.new()
	saturne.name = "Saturne"
	saturne.position = Vector3(-26, -92, -46)
	add_child(saturne)
	var sph: SphereMesh = SphereMesh.new()
	sph.radius = 40.0
	sph.height = 80.0
	sph.radial_segments = 48
	sph.rings = 24
	var corps: MeshInstance3D = MeshInstance3D.new()
	corps.mesh = sph
	var bandes: Shader = Shader.new()
	bandes.code = """shader_type spatial;
render_mode unshaded;
varying float h;
void vertex(){ h = VERTEX.y / 40.0; }
void fragment(){
	vec3 a = vec3(0.914,0.639,0.361); vec3 b = vec3(0.788,0.435,0.271); vec3 c = vec3(1.0,0.91,0.66);
	float s = sin(h*17.0)*0.5+0.5; float t = sin(h*7.0+1.0)*0.5+0.5;
	vec3 col = mix(a,b,s); col = mix(col,c,t*0.35);
	ALBEDO = col * (0.75 + 0.25*(NORMAL.y*0.5+0.5));
}"""
	var mb: ShaderMaterial = ShaderMaterial.new()
	mb.shader = bandes
	corps.material_override = mb
	saturne.add_child(corps)
	var tor: TorusMesh = TorusMesh.new()
	tor.inner_radius = 54.0
	tor.outer_radius = 76.0
	tor.rings = 64
	tor.ring_segments = 8
	var anneau: MeshInstance3D = MeshInstance3D.new()
	anneau.mesh = tor
	anneau.scale = Vector3(1, 0.04, 1)
	var ma: StandardMaterial3D = StandardMaterial3D.new()
	ma.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	ma.albedo_color = Color("6D78C8")
	anneau.material_override = ma
	anneau.rotation_degrees = Vector3(12, 0, -16)
	saturne.add_child(anneau)
	# petites planètes et rochers flottants autour de l’île
	var esp: String = K + "space-kit/"
	for i: int in range(14):
		var th: float = _rng.randf() * TAU
		var r: float = _rng.randf_range(22.0, 38.0)
		var n: Node3D = OutilsMesh.modele(esp + ("meteor_detailed.glb" if i % 2 == 0 else "rock_largeA.glb"), true, 3.0)
		n.scale = Vector3.ONE * _rng.randf_range(3.0, 7.0)
		n.position = Vector3(cos(th) * r, _rng.randf_range(-6.0, 9.0), sin(th) * r - 6.0)
		n.rotation = Vector3(_rng.randf() * TAU, _rng.randf() * TAU, _rng.randf() * TAU)
		add_child(n)
	var lune: MeshInstance3D = MeshInstance3D.new()
	var sl: SphereMesh = SphereMesh.new()
	sl.radius = 5.0
	sl.height = 10.0
	lune.mesh = sl
	lune.material_override = OutilsMesh.toon(Color("7AB4FF"), false)
	lune.position = Vector3(46, -30, -40)
	add_child(lune)
