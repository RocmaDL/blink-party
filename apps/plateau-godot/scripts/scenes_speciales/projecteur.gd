class_name Projecteur
extends ColorRect
## Le projecteur des grands moments (Blink gagné, Blink chipé) : la scène s’assombrit autour de `cible`, que le cercle
## suit à l’écran ; `rayons` ajoute les rayons dorés, réservés au Blink. Posé sous le HUD, qui reste lisible.

const OMBRE: float = 0.72

var cible: Node3D
var hauteur: float = 1.0
var rayon_m: float = 2.6
var _camera: Camera3D
var _tween: Tween
var _shader: ShaderMaterial = ShaderMaterial.new()


static func poser(plateau: Plateau, sujet: Node3D, rayon_metres: float = 2.6, hauteur_m: float = 1.0, camera: Camera3D = null) -> Projecteur:
	var p: Projecteur = Projecteur.new()
	p._camera = camera if camera != null else plateau.camera
	p.cible = sujet
	p.rayon_m = rayon_metres
	p.hauteur = hauteur_m
	plateau.interface.ajouter(p)
	p.get_parent().move_child(p, 0)
	p._suivre()
	return p


func _init() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	set_anchors_preset(Control.PRESET_FULL_RECT)
	_shader.shader = load("res://shaders/projecteur.gdshader")
	material = _shader


func allumer(duree: float = 0.35) -> void:
	_vers("ombre", OMBRE, duree)


func rayonner(force: float = 1.0, duree: float = 0.4) -> void:
	_vers("rayons", force, duree)


## Garde le dessous du sujet sans rayons : sur le podium, c’est là qu’on lit les noms et les scores.
func rayons_au_dessus() -> void:
	_shader.set_shader_parameter("bas", 0.0)


## Pour une scène menée par l’heure (`SceneFilants`) : l’ombre et les rayons de cet instant, sans fondu.
func regler(ombre: float, rayons: float) -> void:
	_shader.set_shader_parameter("ombre", ombre)
	_shader.set_shader_parameter("rayons", rayons)


func eteindre(duree: float = 0.4) -> void:
	_vers("rayons", 0.0, duree)
	_vers("ombre", 0.0, duree)
	get_tree().create_timer(duree + 0.05).timeout.connect(queue_free)


func _vers(nom: String, valeur: float, duree: float) -> void:
	var depart: float = float(_shader.get_shader_parameter(nom)) if _shader.get_shader_parameter(nom) != null else 0.0
	create_tween().tween_method(func(v: float) -> void: _shader.set_shader_parameter(nom, v), depart, valeur, duree)


func _process(_delta: float) -> void:
	_suivre()


func _suivre() -> void:
	if not is_instance_valid(cible) or not is_instance_valid(_camera) or not _camera.is_inside_tree() or not cible.is_inside_tree():
		return
	var p: Vector3 = cible.global_position + Vector3(0, hauteur, 0)
	if _camera.is_position_behind(p):
		return
	var c: Vector2 = _camera.unproject_position(p)
	_shader.set_shader_parameter("taille", get_viewport_rect().size)
	_shader.set_shader_parameter("centre", c)
	_shader.set_shader_parameter("rayon", maxf(c.distance_to(_camera.unproject_position(p + _camera.global_basis.x * rayon_m)), 40.0))
