class_name EffetEtincelles
extends CPUParticles3D
## Gerbe d’étincelles, une seule fois : petits losanges qui jaillissent et retombent. Le doré est réservé au Blink.

const NOMBRE: int = 26

static var _forme: Mesh


static func jaillir(parent: Node3D, point: Vector3, couleur: Color = Color("FFD23F"), nombre: int = NOMBRE) -> EffetEtincelles:
	var e: EffetEtincelles = EffetEtincelles.new()
	e.amount = nombre
	(e.material_override as StandardMaterial3D).albedo_color = couleur
	e.position = point
	parent.add_child(e)
	e.emitting = true
	return e


func _init() -> void:
	emitting = false
	one_shot = true
	explosiveness = 0.95
	lifetime = 1.0
	local_coords = false
	cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	if _forme == null:
		var losange: SphereMesh = SphereMesh.new()    # 4 côtés, 1 anneau : un octaèdre étiré
		losange.radial_segments = 4
		losange.rings = 1
		losange.radius = 0.075
		losange.height = 0.24
		_forme = losange
	mesh = _forme
	var m: StandardMaterial3D = StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	material_override = m
	direction = Vector3.UP
	spread = 78.0
	initial_velocity_min = 3.2
	initial_velocity_max = 6.4
	gravity = Vector3(0, -8.5, 0)
	angular_velocity_min = -320.0
	angular_velocity_max = 320.0
	scale_amount_min = 0.7
	scale_amount_max = 1.5
	var taille: Curve = Curve.new()
	taille.add_point(Vector2(0.0, 0.4))
	taille.add_point(Vector2(0.15, 1.0))
	taille.add_point(Vector2(0.65, 0.9))
	taille.add_point(Vector2(1.0, 0.0))
	scale_amount_curve = taille
	finished.connect(queue_free)
