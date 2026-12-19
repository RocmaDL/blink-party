class_name DecorLointain
extends Node3D
## Le ciel de poche : Saturne et son anneau sous le plateau, une petite lune, des rochers
## qui flottent autour de la couronne.

const K: String = "res://assets/tiers/kenney/"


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
	# rochers qui flottent autour de la couronne et sous elle
	var esp: String = K + "space-kit/"
	for i: int in range(22):
		await Tranches.ceder(self)
		var th: float = rng.randf() * TAU
		var r: float = rng.randf_range(34.0, 58.0)
		var n: Node3D = OutilsMesh.modele(esp + ("meteor_detailed.glb" if i % 2 == 0 else "rock_largeA.glb"), true, 3.0)
		n.scale = Vector3.ONE * rng.randf_range(3.0, 8.0)
		n.position = centre + Vector3(cos(th) * r, rng.randf_range(-16.0, 6.0), sin(th) * r)
		n.rotation = Vector3(rng.randf() * TAU, rng.randf() * TAU, rng.randf() * TAU)
		add_child(n)
	var lune: MeshInstance3D = MeshInstance3D.new()
	var sl: SphereMesh = SphereMesh.new()
	sl.radius = 7.0
	sl.height = 14.0
	lune.mesh = sl
	lune.material_override = OutilsMesh.toon(Color("7AB4FF"), false)
	lune.position = centre + Vector3(70, -40, -70)
	add_child(lune)
