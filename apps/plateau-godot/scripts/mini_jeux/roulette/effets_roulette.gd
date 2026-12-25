class_name EffetsRoulette
extends RefCounted
## Les projectiles et ce qu’ils laissent : crème, confettis, fumée. Les confettis sont des particules sans texture, 70 au plus.
## La crème et la fumée sont de vraies boules, posées et animées à la main : en particules, on n’en voyait qu’une seule.

const CONFETTIS: Array[Color] = [Color("FF6B4A"), Color("33D69F"), Color("FFF3D6"), Color("FF6FD8"), Color("7AB4FF"), Color("9670FF")]

static var _formes: Dictionary = {}


static func oublier() -> void:
	_formes.clear()


## Gerbe de crème : de grosses gouttes rondes qui retombent vite.
static func creme(parent: Node3D, p: Vector3, vers: Vector3, nombre: int = 14) -> Gerbe:
	var g: Gerbe = Gerbe.new()
	g.preparer(_forme("creme"), [_matiere("creme", ModelesRoulette.CREME)], vers, nombre, 0.95)
	g.vitesse = Vector2(2.2, 5.4)
	g.ouverture = deg_to_rad(62.0)
	g.poids = 10.0
	g.taille = Vector2(0.55, 1.6)
	return _poser(parent, g, p)


## Une bouffée de confettis, qui volent, tournent et retombent lentement.
static func confettis(parent: Node3D, p: Vector3, vers: Vector3, nombre: int = 70) -> CPUParticles3D:
	var c: CPUParticles3D = _gerbe(parent, p, vers, nombre, 2.6)
	c.mesh = _forme("confetti")
	c.spread = 46.0
	c.initial_velocity_min = 3.0
	c.initial_velocity_max = 8.5
	c.damping_min = 2.2
	c.damping_max = 4.0
	c.gravity = Vector3(0, -2.6, 0)
	c.particle_flag_rotate_y = true
	c.angle_min = -180.0
	c.angle_max = 180.0
	c.angular_velocity_min = -420.0
	c.angular_velocity_max = 420.0
	var teintes: Gradient = Gradient.new()
	teintes.interpolation_mode = Gradient.GRADIENT_INTERPOLATE_CONSTANT
	teintes.offsets = PackedFloat32Array([0.0, 1.0 / 6.0, 2.0 / 6.0, 3.0 / 6.0, 4.0 / 6.0, 5.0 / 6.0])
	teintes.colors = PackedColorArray(CONFETTIS)
	c.color_initial_ramp = teintes
	(c.material_override as StandardMaterial3D).vertex_color_use_as_albedo = true
	(c.material_override as StandardMaterial3D).cull_mode = BaseMaterial3D.CULL_DISABLED
	return c


## De petits ronds de fumée claire à la bouche du canon.
static func fumee(parent: Node3D, p: Vector3, vers: Vector3, nombre: int = 12) -> Gerbe:
	var g: Gerbe = Gerbe.new()
	g.preparer(_forme("fumee"), [_matiere("fumee", ModelesRoulette.LAMPE), _matiere("fumee_brume", ModelesRoulette.BRUME)], vers, nombre, 0.8)
	g.vitesse = Vector2(1.6, 4.6)
	g.ouverture = deg_to_rad(58.0)
	g.poids = -0.9
	g.frein = 3.4
	g.taille = Vector2(0.45, 1.35)
	return _poser(parent, g, p)


static func _poser(parent: Node3D, g: Gerbe, p: Vector3) -> Gerbe:
	parent.add_child(g)
	g.global_position = p
	return g


static func _matiere(nom: String, teinte: Color) -> StandardMaterial3D:
	if not _formes.has("matiere_" + nom):
		var m: StandardMaterial3D = StandardMaterial3D.new()
		m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		m.albedo_color = teinte
		_formes["matiere_" + nom] = m
	return _formes["matiere_" + nom]


static func _gerbe(parent: Node3D, p: Vector3, vers: Vector3, nombre: int, duree: float) -> CPUParticles3D:
	var c: CPUParticles3D = CPUParticles3D.new()
	c.emitting = false
	c.one_shot = true
	c.explosiveness = 0.96
	c.amount = mini(nombre, Budget.PARTICULES) if Qualite.niveau() != Qualite.BASSE else maxi(nombre / 2, 6)
	c.lifetime = duree
	c.local_coords = false
	c.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	c.direction = vers if vers.length() > 0.01 else Vector3.UP
	var m: StandardMaterial3D = StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	c.material_override = m
	var taille: Curve = Curve.new()
	taille.add_point(Vector2(0.0, 0.5))
	taille.add_point(Vector2(0.12, 1.0))
	taille.add_point(Vector2(0.7, 0.85))
	taille.add_point(Vector2(1.0, 0.0))
	c.scale_amount_curve = taille
	parent.add_child(c)
	c.global_position = p
	c.emitting = true
	c.finished.connect(c.queue_free)
	return c


static func _forme(nom: String) -> Mesh:
	if not _formes.has(nom):
		match nom:
			"creme": _formes[nom] = ModelesRoulette.boule(0.085, 8)
			"fumee": _formes[nom] = ModelesRoulette.boule(0.13, 12)
			_:
				var carre: BoxMesh = ModelesRoulette.boite(Vector3(0.15, 0.10, 0.012))
				_formes[nom] = carre
	return _formes[nom]


## Quelques boules qui partent en gerbe, retombent ou montent, rétrécissent, puis disparaissent avec le nœud.
class Gerbe extends Node3D:
	const MAXIMUM: int = 16

	var vitesse: Vector2 = Vector2(2.0, 5.0)
	var taille: Vector2 = Vector2(0.5, 1.5)
	var ouverture: float = 1.0
	var poids: float = 10.0       # vers le bas ; négatif, la boule monte
	var frein: float = 0.0
	var duree: float = 1.0
	var age: float = 0.0
	var _axe: Vector3 = Vector3.UP


	func preparer(forme: Mesh, matieres: Array, vers: Vector3, nombre: int, secondes: float) -> void:
		duree = secondes
		_axe = vers.normalized() if vers.length() > 0.01 else Vector3.UP
		for k: int in range(clampi(nombre, 1, MAXIMUM)):
			var b: MeshInstance3D = MeshInstance3D.new()
			b.mesh = forme
			b.material_override = matieres[k % matieres.size()]
			b.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			b.scale = Vector3.ONE * 0.01
			add_child(b)


	func _process(delta: float) -> void:
		age += delta
		if age >= duree:
			queue_free()
			return
		placer(age)


	## Chaque boule a sa direction (angle d’or : jamais deux au même endroit), sa vitesse et sa taille, tirées de son rang.
	func placer(t: float) -> void:
		var cote: Vector3 = _axe.cross(Vector3.RIGHT if absf(_axe.x) < 0.8 else Vector3.UP).normalized()
		var haut: Vector3 = cote.cross(_axe)
		var n: int = get_child_count()
		for k: int in range(n):
			var b: MeshInstance3D = get_child(k)
			var tour: float = k * 2.39996
			var ecart: float = ouverture * sqrt((k + 0.5) / n)
			var vers: Vector3 = _axe * cos(ecart) + (cote * cos(tour) + haut * sin(tour)) * sin(ecart)
			var v: float = lerpf(vitesse.x, vitesse.y, fmod(k * 0.618, 1.0))
			var chemin: float = v * t if frein <= 0.0 else v * (1.0 - exp(-frein * t)) / frein
			b.position = vers * chemin + Vector3.DOWN * poids * t * t * 0.5
			var r: float = t / duree
			b.scale = Vector3.ONE * maxf(lerpf(taille.x, taille.y, fmod(k * 0.382 + 0.2, 1.0)) * minf(r / 0.12, 1.0) * (1.0 - smoothstep(0.55, 1.0, r)), 0.01)
