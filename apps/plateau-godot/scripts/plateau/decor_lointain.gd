class_name DecorLointain
extends Node3D
## Le ciel de poche : Saturne et son anneau sous le plateau, une petite lune, des rochers
## qui flottent autour de la couronne.

const Formes = preload("res://scripts/plateau/formes.gd")


## Coroutine (voir `Tranches`).
func construire(centre: Vector3, rng: RandomNumberGenerator) -> void:
	var saturne: Node3D = Node3D.new()
	saturne.name = "Saturne"
	saturne.position = centre + Vector3(-18, -150, -26)
	add_child(saturne)
	var sph: SphereMesh = SphereMesh.new()
	sph.radius = 72.0
	sph.height = 144.0
	sph.radial_segments = 56
	sph.rings = 28
	var corps: MeshInstance3D = MeshInstance3D.new()
	corps.mesh = sph
	var bandes: Shader = Shader.new()
	bandes.code = """shader_type spatial;
render_mode unshaded;
varying float h;
void vertex(){ h = VERTEX.y / 72.0; }
void fragment(){
	vec3 a = vec3(0.80,0.62,0.50); vec3 b = vec3(0.70,0.45,0.42); vec3 c = vec3(0.95,0.84,0.66);
	float s = sin(h*17.0)*0.5+0.5; float t = sin(h*7.0+1.0)*0.5+0.5;
	vec3 col = mix(a,b,s); col = mix(col,c,t*0.35);
	ALBEDO = col * (0.72 + 0.28*(NORMAL.y*0.5+0.5));
}"""
	var mb: ShaderMaterial = ShaderMaterial.new()
	mb.shader = bandes
	corps.material_override = mb
	saturne.add_child(corps)
	var tor: TorusMesh = TorusMesh.new()
	tor.inner_radius = 98.0
	tor.outer_radius = 136.0
	tor.rings = 72
	tor.ring_segments = 8
	var anneau: MeshInstance3D = MeshInstance3D.new()
	anneau.mesh = tor
	anneau.scale = Vector3(1, 0.04, 1)
	var ma: StandardMaterial3D = StandardMaterial3D.new()
	ma.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	ma.albedo_color = Color("6D78C8")
	anneau.material_override = ma
	anneau.rotation_degrees = Vector3(14, 0, -16)
	saturne.add_child(anneau)
	# rochers qui flottent au large : peu nombreux, sans contour et tirés vers la nuit, pour rester au fond
	for i: int in range(12):
		await Tranches.ceder(self)
		var th: float = TAU * (float(i) + rng.randf_range(-0.35, 0.35)) / 12.0
		var r: float = rng.randf_range(42.0, 62.0)
		var n: MeshInstance3D = Quartier.piece(_rocher(i % 3), false)
		n.scale = Vector3.ONE * rng.randf_range(1.4, 3.6)
		n.position = centre + Vector3(cos(th) * r, rng.randf_range(-16.0, 4.0), sin(th) * r)
		n.rotation = Vector3(rng.randf() * TAU, rng.randf() * TAU, rng.randf() * TAU)
		n.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		add_child(n)
	var lune: MeshInstance3D = MeshInstance3D.new()
	var sl: SphereMesh = SphereMesh.new()
	sl.radius = 7.0
	sl.height = 14.0
	lune.mesh = sl
	lune.material_override = OutilsMesh.toon(Color("7AB4FF"), false)
	lune.position = centre + Vector3(70, -40, -70)
	add_child(lune)


static func _rocher(variante: int) -> ArrayMesh:
	return Formes.fabriquer("lointain%d" % variante, func(f: RefCounted) -> void:
		f.boule(1.0, Color("5F63B6"), Vector3.ZERO, Vector3(1.25, 0.9, 1.0), 0.16, 1.0 + variante * 2.3, 12, 8)
		f.boule(0.5, Color("5054A4"), Vector3(0.95, -0.25, 0.35), Vector3(1.1, 0.9, 1.0), 0.16, 4.0 + variante, 9, 6), 0.9)
