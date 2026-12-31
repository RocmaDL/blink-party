class_name LointainPort
extends DecorLointain
## Autour de Port-Brume : la mer de nuages, des volutes au pied des rochers, des aiguilles de lune et des bouées au large, et les
## halos des lanternes. Tout ce qui se répète est en MultiMesh, tout reste plus bas que les pontons ou loin d’eux.

const NUAGES: Texture2D = preload("res://assets/textures/nuages_port.png")
const MER_BRUME: Shader = preload("res://shaders/mer_brume.gdshader")
const LUEUR: Shader = preload("res://shaders/lueur_port.gdshader")
const BOUEE: String = "res://assets/modeles/port_bouee.glb"
## Demi-côté de la mer (m) : aucune caméra du plateau n’en voit le bord.
const DEMI_MER: float = 170.0
const PORTEE: float = 6.0              # distance (m) codée dans l’image des abords
const RAYON_HALO: float = 1.9
const LANTERNE: Color = Color("FFCD84")
const NB_VOLUTES: int = 64
const NB_AIGUILLES: int = 26

## Le terrain déjà construit ; sans lui, la mer reste nue.
var terrain: TerrainPort = null
## Ce qui se répète : nom -> [maillage, poses]. Les essais le relisent (sans affichage, un MultiMesh ne rend pas ses poses).
var repetes: Dictionary = {}


## Coroutine (voir `Tranches`).
func construire(centre: Vector3, rng: RandomNumberGenerator) -> void:
	var mer: MeshInstance3D = MeshInstance3D.new()
	mer.name = "Mer"
	var plan: PlaneMesh = PlaneMesh.new()
	plan.size = Vector2.ONE * DEMI_MER * 2.0
	mer.mesh = plan
	mer.position = Vector3(centre.x, TerrainPort.MER, centre.z)
	mer.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var mat: ShaderMaterial = ShaderMaterial.new()
	mat.shader = MER_BRUME
	mat.set_shader_parameter("nuages", NUAGES)
	mat.set_shader_parameter("portee", PORTEE)
	mat.set_shader_parameter("centre", Vector2(centre.x, centre.z))
	mer.material_override = mat
	add_child(mer)
	if terrain == null or not is_instance_valid(terrain):
		return
	await _volutes(rng)
	await _au_large(rng)
	await _abords(mat)    # après les bouées : leur lumière compte
	_halos()


## L’image des abords, une grille au pas du terrain, assez large pour finir en pleine mer : distance aux rochers, distance aux planches, lumière des lanternes.
func _abords(mat: ShaderMaterial) -> void:
	var zone: Rect2 = terrain.emprise().grow(PORTEE + 1.0)
	var large: int = ceili(zone.size.x / Terrain.PAS) + 1
	var haut: int = ceili(zone.size.y / Terrain.PAS) + 1
	var valeurs: PackedFloat32Array = PackedFloat32Array()    # sur huit bits, le bord de la brume dessinait un escalier
	valeurs.resize(large * haut * 3)
	for j: int in range(haut):
		await Tranches.ceder(self)
		for i: int in range(large):
			var p: Vector2 = zone.position + Vector2(i, j) * Terrain.PAS
			var lueur: float = 0.0
			for l: Vector3 in terrain.lumieres:
				lueur = maxf(lueur, 1.0 - p.distance_to(Vector2(l.x, l.z)) / 4.6)
			var k: int = (j * large + i) * 3
			valeurs[k] = clampf(terrain.sdf_roche(p) / PORTEE, 0.0, 1.0)
			valeurs[k + 1] = clampf(terrain.sdf_bois(p + Vector2(-0.35, -0.45)) / PORTEE, 0.0, 1.0)
			valeurs[k + 2] = clampf(lueur, 0.0, 1.0)
	var image: Image = Image.create_from_data(large, haut, false, Image.FORMAT_RGBF, valeurs.to_byte_array())
	image.convert(Image.FORMAT_RGBH)    # demi-précision : la seule que WebGL 2 sache lisser à coup sûr
	mat.set_shader_parameter("abords", ImageTexture.create_from_image(image))
	# le centre d’un pixel tombe sur un point de la grille
	var coin: Vector2 = zone.position - Vector2.ONE * Terrain.PAS * 0.5
	mat.set_shader_parameter("cadre", Vector4(coin.x, coin.y, 1.0 / (large * Terrain.PAS), 1.0 / (haut * Terrain.PAS)))


## Des paquets de brume accrochés aux rochers, toujours sous les planches.
func _volutes(rng: RandomNumberGenerator) -> void:
	var poses: Array[Transform3D] = []
	var essais: int = 0
	while poses.size() < NB_VOLUTES and essais < 4000:
		essais += 1
		if essais % 40 == 0:
			await Tranches.ceder(self)
		var idx: int = rng.randi_range(0, terrain._champ.size() - 1)
		var d: float = terrain._champ[idx]
		if d < 0.9 or d > 4.2:
			continue
		var p: Vector2 = terrain._origine + Vector2(idx % terrain._largeur, idx / terrain._largeur) * Terrain.PAS
		var taille: float = rng.randf_range(0.7, 1.5) * (1.25 if d > 2.4 else 0.85)
		if terrain.sdf_bois(p) < taille * 1.1 or poses.any(func(t: Transform3D) -> bool: return Vector2(t.origin.x, t.origin.z).distance_to(p) < 2.6):
			continue
		poses.append(Transform3D(Basis(Vector3.UP, rng.randf() * TAU).scaled(Vector3(taille, taille * 0.62, taille)), Vector3(p.x, TerrainPort.MER - 0.12, p.y)))
	_repeter("Volutes", _volute(), poses, false)


static func _volute() -> ArrayMesh:
	return Formes.fabriquer("port_volute", func(f: RefCounted) -> void:
		f.boule(0.80, Color("A9C9C0"), Vector3(0, 0.05, 0), Vector3(1.15, 0.9, 1.0), 0.0, 0.0, 12, 7)
		f.boule(0.55, Color("BFD8CF"), Vector3(0.78, 0.0, 0.22), Vector3(1.1, 0.85, 1.0), 0.0, 0.0, 10, 6)
		f.boule(0.48, Color("BFD8CF"), Vector3(-0.80, -0.02, 0.12), Vector3(1.1, 0.8, 1.0), 0.0, 0.0, 10, 6)
		f.boule(0.40, Color("A9C9C0"), Vector3(0.18, 0.0, -0.66), Vector3(1.2, 0.8, 1.0), 0.0, 0.0, 9, 5), 0.62)


## Aiguilles de roche et bouées, assez loin pour ne jamais passer devant le plateau.
func _au_large(rng: RandomNumberGenerator) -> void:
	var etendue: Rect2 = terrain.donnees.etendue()
	var roches: Array[Transform3D] = []
	for i: int in range(NB_AIGUILLES):
		await Tranches.ceder(self)
		var dir: Vector2 = Vector2.from_angle(TAU * (i + rng.randf_range(-0.3, 0.3)) / NB_AIGUILLES)
		# hors du rectangle des cases, sur une couronne qui en suit la forme
		var bord: Vector2 = etendue.get_center() + dir * (etendue.size * 0.5 + Vector2.ONE * rng.randf_range(19.0, 38.0))
		var taille: float = rng.randf_range(1.0, 2.1)
		roches.append(Transform3D(Basis(Vector3.UP, rng.randf() * TAU).scaled(Vector3.ONE * taille), Vector3(bord.x, TerrainPort.MER - 0.4, bord.y)))
	_repeter("Aiguilles", _aiguille(), roches, false)
	var bouees: Array[Transform3D] = []
	for c: Array in [[-9.5, 3.5], [34.5, 7.5], [32.5, 21.0], [22.0, 29.5], [5.0, 29.0], [-6.5, 21.5], [30.5, -8.0]]:
		var p: Vector2 = Vector2(c[0], c[1])
		if terrain.sdf(p) < 1.6:
			continue
		var penche: Basis = Basis(Vector3.UP, rng.randf() * TAU) * Basis(Vector3.RIGHT, deg_to_rad(rng.randf_range(6.0, 11.0)))
		bouees.append(Transform3D(penche, Vector3(p.x, TerrainPort.MER - 0.22, p.y)))
		terrain.eclairer(bouees[-1] * Vector3(0, 2.4, 0))
	var modele: Node3D = OutilsMesh.modele(BOUEE, true, Quartier.EPAISSEUR_TRAIT)
	_repeter("Bouees", (modele.find_children("*", "MeshInstance3D", true, false)[0] as MeshInstance3D).mesh, bouees, true)
	modele.free()


## Un piton de lune à pans coupés, et deux éclats à son pied.
static func _aiguille() -> ArrayMesh:
	return Formes.fabriquer("port_aiguille", func(f: RefCounted) -> void:
		piton(f, Vector3.ZERO, 1.25, 3.1, Vector2(0.30, -0.15), 6, Color("4C7472"))
		piton(f, Vector3(1.25, 0, 0.55), 0.75, 1.5, Vector2(-0.10, 0.10), 5, Color("3E6266"))
		piton(f, Vector3(-1.15, 0, 0.70), 0.60, 1.0, Vector2(-0.12, 0.05), 5, Color("3E6266")), 0.55)


## Roche taillée : un prisme qui se resserre, une épaule, un sommet de biais.
static func piton(f: RefCounted, pied: Vector3, rayon: float, haut: float, penche: Vector2, cotes: int, teinte: Color) -> void:
	var anneaux: Array = []
	for k: Array in [[1.0, 0.0], [0.86, 0.42], [0.52, 0.80]]:
		var ligne: Array[Vector3] = []
		for i: int in range(cotes):
			var a: float = TAU * (i + 0.25 * sin(i * 2.3)) / cotes
			var r: float = rayon * float(k[0]) * (1.0 + 0.16 * sin(i * 3.7 + haut))
			ligne.append(pied + Vector3(cos(a) * r + penche.x * float(k[1]) * haut * 0.4, float(k[1]) * haut + 0.10 * haut * sin(i * 1.9) * float(k[1]), sin(a) * r + penche.y * float(k[1]) * haut * 0.4))
		anneaux.append(ligne)
	var coeur: Vector3 = pied + Vector3(0, haut * 0.35, 0)
	var sommet: Vector3 = pied + Vector3(penche.x * haut * 0.55, haut, penche.y * haut * 0.55)
	for i: int in range(cotes):
		var j: int = (i + 1) % cotes
		var nuance: Color = teinte.lightened(0.10 * float((i * 2 + 1) % 3))
		for k: int in range(2):
			f._facette([anneaux[k][i], anneaux[k][j], anneaux[k + 1][j], anneaux[k + 1][i]], coeur, nuance)
		f._facette([anneaux[2][i], anneaux[2][j], sommet], coeur, nuance.lightened(0.08))


func _repeter(nom: String, maillage: Mesh, poses: Array[Transform3D], contour: bool) -> void:
	if poses.is_empty():
		return
	repetes[nom] = [maillage, poses]
	var mm: MultiMesh = MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.mesh = OutilsMesh.avec_normales_lissees(maillage) if contour and OutilsMesh.contours_actifs else maillage
	mm.instance_count = poses.size()
	for i: int in range(poses.size()):
		mm.set_instance_transform(i, poses[i])
	var mi: MultiMeshInstance3D = MultiMeshInstance3D.new()
	mi.name = nom
	mi.multimesh = mm
	mi.material_override = Quartier.matiere(contour)
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(mi)


## Chaque lanterne : un rond de lumière au sol et un halo autour d’elle. Deux appels de dessin pour tout le plateau.
func _halos() -> void:
	var plan: PlaneMesh = PlaneMesh.new()
	plan.size = Vector2.ONE * 2.0
	var mat: ShaderMaterial = ShaderMaterial.new()
	mat.shader = LUEUR
	for a_plat: bool in [true, false]:
		var mm: MultiMesh = MultiMesh.new()
		mm.transform_format = MultiMesh.TRANSFORM_3D
		mm.use_colors = true
		mm.mesh = plan
		mm.instance_count = terrain.lumieres.size()
		for i: int in range(terrain.lumieres.size()):
			var l: Vector3 = terrain.lumieres[i]
			var lieu: Vector3 = l
			var taille: float = 1.0
			if a_plat:
				lieu.y = maxf(terrain.hauteur_sol(l.x, l.z) if terrain.dans_ile(Vector2(l.x, l.z)) else TerrainPort.MER, TerrainPort.MER) + 0.13
				taille = RAYON_HALO
			mm.set_instance_transform(i, Transform3D(Basis.from_scale(Vector3.ONE * taille), lieu))
			var force: float = 0.20 if a_plat else 0.42
			mm.set_instance_color(i, Color(LANTERNE.r * force, LANTERNE.g * force, LANTERNE.b * force, 1.0 if a_plat else 0.0))
		var mi: MultiMeshInstance3D = MultiMeshInstance3D.new()
		mi.name = "Halos_sol" if a_plat else "Halos"
		mi.multimesh = mm
		mi.material_override = mat
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		add_child(mi)
