extends "res://film/jeu.gd"
## 8d. La roulette à tartes, telle quelle ; puis une tarte vient vers nous et couvre l’objectif.

const LANCER: float = 10.45
const IMPACT: float = 10.86
var tarte: Node3D
var creme: Creme


func preparer() -> void:
	await super()
	tarte = OutilsMesh.modele("res://assets/modeles/roulette_tarte.glb")
	tarte.visible = false
	add_child(tarte)
	creme = Creme.new()
	calque(80).add_child(creme)


func image(x: float, dt: float) -> void:
	super(x, dt)
	var cam: Camera3D = get_viewport().get_camera_3d()
	var k: float = u(x, LANCER, IMPACT)
	tarte.visible = k > 0.0 and x < IMPACT + 0.1
	if tarte.visible and cam != null:
		var ou: Vector3 = Vector3(lerpf(0.35, 0.0, k), lerpf(-0.9, 0.0, k) + 1.5 * sin(PI * k) * (1.0 - k), lerpf(-11.0, -1.1, k * k * 0.35 + k * 0.65))
		# la crème vers nous, en vrille
		tarte.global_transform = cam.global_transform * Transform3D(Basis(Vector3.RIGHT, PI * 0.5) * Basis(Vector3.UP, x * 9.0), ou)
	creme.regler(sort(u(x, IMPACT - 0.03, IMPACT + 0.14)), 0.0)
