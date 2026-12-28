extends Ile
## 9. La crème coule : la nuit, tout le monde lève les yeux. Trois Blinks tombent du ciel ; le dernier hésite entre Samir et Léa.
## Puis les marches : Jo, Samir, un silence, Léa.

const VOIX: float = 0.55
const RANG: Array = ["fusee", "caillou", "comete", "croissant", "anneau", "soleil", "nuage", "satellite"]
const CHUTES: Array = [["comete", 2.35], ["satellite", 2.80]]
const HESITE: float = 3.15
const POSE: float = 4.62          # il choisit Léa, sur « basculer »
const MARCHE3: float = 5.75
const MARCHE2: float = 6.30
const MARCHE1: float = 7.55
const VOL: float = 0.62
const GROS: float = 1.12
var racine: Node3D
var modele: Node3D
var gens: Dictionary = {}          # astre -> {pion, depart, tete}
var astres: Array = []             # Blinks filants
var couronne: Node3D
var creme: Creme
var confettis: CPUParticles3D


func duree() -> float:
	return 10.9


func preparer() -> void:
	ferme = true
	await monter({"anneau": "P08"})
	racine = Node3D.new()
	racine.position = ScenePodium.LIEU
	add_child(racine)
	modele = OutilsMesh.modele(ScenePodium.MODELE)
	racine.add_child(modele)
	camera.add_to_group(Pion.CAMERA_A_PART)
	for i: int in range(RANG.size()):
		var a: String = RANG[i]
		var p: Pion = (load(ScenePodium.PION) as PackedScene).instantiate() as Pion
		racine.add_child(p)
		p.configurer(a, COULEURS[a])
		p.regler_echelle(GROS)
		var x: float = (i - 3.5) * 1.72
		p.position = Vector3(x, SceneFilants.PIEDS, SceneFilants.PROFONDEUR)
		p.rotation = Vector3(deg_to_rad(ScenePodium.PENCHE), deg_to_rad(-clampf(x * 2.0, -12.0, 12.0)), 0)
		p.fige = true
		yeux_ouverts(p)
		var haut: float = OutilsMesh.boite_modele("res://assets/modeles/pion_%s.glb" % a).end.y * GROS
		var e: float = deg_to_rad(ScenePodium.PENCHE)
		gens[a] = {"pion": p, "depart": p.position, "tete": Vector3(x, SceneFilants.PIEDS + haut * cos(e), SceneFilants.PROFONDEUR + haut * sin(e))}
	for i: int in range(3):
		astres.append(_filant())
	couronne = OutilsMesh.modele(ScenePodium.MODELE_OEIL)
	couronne.visible = false
	racine.add_child(couronne)
	confettis = _pluie()
	racine.add_child(confettis)
	creme = Creme.new()
	calque(80).add_child(creme)


## Un Blink et sa traîne de lumière.
func _filant() -> Dictionary:
	var oeil: Node3D = OutilsMesh.modele(ScenePodium.MODELE_OEIL)
	oeil.visible = false
	racine.add_child(oeil)
	var c: CylinderMesh = CylinderMesh.new()
	c.top_radius = 0.0
	c.bottom_radius = 0.30
	c.height = 1.0
	c.cap_bottom = false
	c.cap_top = false
	var m: MeshInstance3D = MeshInstance3D.new()
	m.mesh = c
	var s: Shader = Shader.new()
	s.code = "shader_type spatial; render_mode unshaded, cull_disabled, blend_mix, depth_draw_never; void fragment() { ALBEDO = vec3(1.0, 0.64, 0.05); ALPHA = 0.85 * pow(clamp(UV.y * 2.0, 0.0, 1.0), 1.4); }"
	var mat: ShaderMaterial = ShaderMaterial.new()
	mat.shader = s
	m.material_override = mat
	m.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	m.visible = false
	racine.add_child(m)
	return {"oeil": oeil, "traine": m, "avant": Vector3.ZERO}


func _placer(f: Dictionary, ou: Vector3, taille: float, x: float) -> void:
	var oeil: Node3D = f["oeil"]
	var traine: MeshInstance3D = f["traine"]
	var v: Vector3 = ou - (f["avant"] as Vector3)
	var neuf: bool = not oeil.visible
	oeil.visible = taille > 0.01
	oeil.position = ou
	oeil.rotation.y = 0.25 * sin(x * 2.1)
	oeil.scale = Vector3.ONE * maxf(taille, 0.001)
	var vite: float = 0.0 if neuf else v.length() * 30.0
	traine.visible = oeil.visible and vite > 3.0
	if traine.visible:
		var long: float = minf(vite * 0.34, 6.5)
		var axe: Vector3 = -v.normalized()
		var centre: Vector3 = ou + Vector3(0, 0.62 * taille, 0)
		var base: Basis = Basis(Quaternion(Vector3.UP, axe))
		traine.transform = Transform3D(base.scaled_local(Vector3(1.0, long, 1.0)), centre + axe * long * 0.5)
	f["avant"] = ou


func _pluie() -> CPUParticles3D:
	var c: CPUParticles3D = CPUParticles3D.new()
	c.emitting = false
	c.amount = 150
	c.lifetime = 5.0
	c.explosiveness = 0.15
	c.emission_shape = CPUParticles3D.EMISSION_SHAPE_BOX
	c.emission_box_extents = Vector3(11.0, 1.4, 3.0)
	c.position = Vector3(0, 10.5, 0.5)
	c.direction = Vector3.DOWN
	c.spread = 25.0
	c.initial_velocity_min = 1.8
	c.initial_velocity_max = 3.4
	c.gravity = Vector3(0, -0.6, 0)
	c.angular_velocity_min = -160.0
	c.angular_velocity_max = 160.0
	c.particle_flag_rotate_y = true
	c.scale_amount_min = 0.9
	c.scale_amount_max = 1.6
	var forme: SphereMesh = SphereMesh.new()
	forme.radial_segments = 4
	forme.rings = 1
	forme.radius = 0.09
	forme.height = 0.26
	c.mesh = forme
	var m: StandardMaterial3D = StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.vertex_color_use_as_albedo = true
	c.material_override = m
	var g: Gradient = Gradient.new()
	g.interpolation_mode = Gradient.GRADIENT_INTERPOLATE_CONSTANT
	g.set_color(0, Color("FFF3D6"))
	g.set_offset(1, 0.999)
	g.set_color(1, Color("FFF3D6"))
	g.add_point(0.25, COULEURS["anneau"])
	g.add_point(0.5, COULEURS["croissant"])
	g.add_point(0.75, COULEURS["comete"])
	c.color_initial_ramp = g
	return c


func _ancre(nom: String) -> Vector3:
	return (modele.find_child(nom, true, false) as Node3D).position


## Saut de la rangée à la marche `rang`, qui se termine à `fin`.
func _monter_sur(a: String, rang: int, fin: float, x: float) -> void:
	var p: Pion = gens[a]["pion"]
	var de: Vector3 = gens[a]["depart"]
	var vers: Vector3 = _ancre("Marche_%d" % rang)
	var k: float = u(x, fin - VOL, fin)
	if k <= 0.0:
		return
	var haut: float = 3.4 if rang > 1 else 4.6
	p.position = de.lerp(vers, k) + Vector3(0, haut * sin(PI * k), 0)
	p.regler_echelle(lerpf(GROS, 1.5 if rang == 1 else 1.3, k))
	une_fois("arrive%d" % rang, fin, func() -> void:
		p.position = vers
		p.rebondir()
		EffetEtincelles.jaillir(racine, vers + Vector3(0, 0.3, 0), COULEURS[a], 34 if rang == 1 else 14))


func image(x: float, _dt: float) -> void:
	sans_interface()
	creme.regler(1.0, entre(u(x, 0.06, 0.95)) * 0.55 + 0.45 * u(x, 0.06, 0.95))
	# la caméra : face à la rangée, puis recul jusqu’au podium entier
	var recul: float = doux(u(x, MARCHE3 - 0.9, MARCHE3 + 0.35))
	var approche: float = doux(u(x, MARCHE2 + 0.1, MARCHE1 + 1.6))
	var base: Basis = Basis(Vector3.RIGHT, deg_to_rad(-6.0))
	var vise: Vector3 = Vector3(0.0, 0.95, SceneFilants.PROFONDEUR).lerp(Vector3(0, lerpf(3.2, 4.55, approche), 0), recul)
	var dist: float = lerpf(11.4 - 0.7 * doux(u(x, 0.4, POSE)), lerpf(20.4, 15.2, approche), recul)
	camera.fov = 40.0
	camera.global_transform = Transform3D(base, ScenePodium.LIEU + vise + base.z * dist)
	# les chutes
	for i: int in range(CHUTES.size()):
		var c: Array = CHUTES[i]
		var tete: Vector3 = gens[c[0]]["tete"]
		if x > c[1] - 0.62:
			var k: float = u(x, c[1] - 0.62, c[1])
			var ou: Vector3 = (tete + Vector3(-6.5, 8.0, -1.0)).lerp(tete + Vector3(0, 0.10, 0), k)
			ou.y += (gens[c[0]]["pion"] as Pion)._corps.position.y * GROS
			_placer(astres[i], ou, 0.75 * (1.0 - doux(u(x, MARCHE3 - 1.0, MARCHE3 - 0.62))), x)
			une_fois("pose%d" % i, c[1], func() -> void:
				EffetEtincelles.jaillir(racine, tete + Vector3(0, 0.2, 0.3), COULEURS[c[0]], 24)
				(gens[c[0]]["pion"] as Pion).feter(1))
	# le dernier : au-dessus de Samir, puis de Léa
	var ts: Vector3 = (gens["croissant"]["tete"] as Vector3) + Vector3(0, 0.95, 0)
	var tl: Vector3 = (gens["anneau"]["tete"] as Vector3) + Vector3(0, 0.95, 0)
	if x > HESITE - 0.7:
		var ici: Vector3 = (ts + Vector3(-7.0, 8.0, -1.0)).lerp(ts, sort(u(x, HESITE - 0.7, HESITE)))
		ici = ici.lerp(tl, doux(u(x, HESITE + 0.35, HESITE + 0.62)))
		ici = ici.lerp(ts, doux(u(x, HESITE + 0.75, HESITE + 1.0)) * 0.72)
		ici = ici.lerp(tl, doux(u(x, HESITE + 1.08, POSE - 0.16)))
		ici = ici.lerp(tl - Vector3(0, 0.85, 0), entre(u(x, POSE - 0.16, POSE)))
		ici.y += (gens["anneau"]["pion"] as Pion)._corps.position.y * GROS if x > POSE else 0.05 * sin(x * 6.0)
		_placer(astres[2], ici, 0.80 * (1.0 - doux(u(x, MARCHE3 - 0.75, MARCHE3 - 0.37))), x)
		une_fois("poseL", POSE, func() -> void:
			EffetEtincelles.jaillir(racine, tl - Vector3(0, 0.6, -0.3), JAUNE, 34)
			(gens["anneau"]["pion"] as Pion).feter(1))
	# les regards : le ciel, puis le Blink qui hésite, puis le podium
	for a: String in gens:
		var p: Pion = gens[a]["pion"]
		if x < HESITE - 0.3:
			yeux(p, Vector2(-0.35, 0.95))
		elif x < MARCHE3 - 0.8:
			p.regarder(astres[2]["oeil"])
		elif x < MARCHE1:
			yeux(p, Vector2(0.0, 0.1) if a in ["comete", "croissant", "anneau"] else Vector2(-signf(p.position.x) * 0.5, 0.6))
		else:
			yeux(p, Vector2(0.0, 0.05))
	_monter_sur("comete", 3, MARCHE3, x)
	_monter_sur("croissant", 2, MARCHE2, x)
	_monter_sur("anneau", 1, MARCHE1, x)
	# Léa gagne
	une_fois("victoire", MARCHE1 + 0.05, func() -> void:
		confettis.emitting = true
		(gens["anneau"]["pion"] as Pion).feter(3))
	for i: int in range(RANG.size()):
		var a: String = RANG[i]
		if a != "anneau":
			une_fois("joie" + a, MARCHE1 + 0.45 + 0.09 * i, func() -> void: (gens[a]["pion"] as Pion).feter(1))
			une_fois("joie2" + a, MARCHE1 + 1.75 + 0.07 * ((i * 3) % 8), func() -> void: (gens[a]["pion"] as Pion).feter(1))
	couronne.visible = x > MARCHE1 + 0.5
	couronne.scale = Vector3.ONE * maxf(1.35 * ressort(u(x, MARCHE1 + 0.5, MARCHE1 + 0.95), 1.8), 0.01)
	couronne.position = _ancre("Oeil") + Vector3(0, -0.62 * couronne.scale.y + 0.10 * sin(x * 1.9), 0)
	couronne.rotation.y = 0.30 * sin(x * 0.9)
