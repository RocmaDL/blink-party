class_name MarqueurBlink
extends Node3D
## Le Blink à prendre : œil en volume (Blender) qui flotte au-dessus de sa case, fait face
## à la caméra et cligne de temps en temps, dans un faisceau qui le signale de loin.

const MODELE: String = "res://assets/modeles/blink.glb"
const HAUTEUR: float = 1.75
## Quand un pion est sur la case, l’œil monte : il ne cache personne et on voit toujours qui est là.
const HAUTEUR_OCCUPEE: float = 3.15
const FLOTTEMENT: float = 0.16
const PERIODE_CLIN: float = 4.2
const DUREE_CLIN: float = 0.24

## Y a-t-il quelqu’un sur la case ? (fonction fournie par le plateau)
var occupee: Callable
## Pendant la cérémonie d’achat, la scène déplace l’œil elle-même : `position` est alors le centre de l’œil.
var en_ceremonie: bool = false
var _oeil: Node3D
var _faisceau_lumiere: MeshInstance3D
var _hauteur: float = HAUTEUR
var _temps: float = 0.0


func _ready() -> void:
	_oeil = Node3D.new()
	_oeil.name = "Oeil"
	add_child(_oeil)
	var modele: Node3D = OutilsMesh.modele(MODELE, true, 3.5)
	var centre: Node3D = modele.find_child("Centre", true, false) as Node3D
	modele.position = -centre.position if centre != null else Vector3(0, -0.62, 0)
	_oeil.add_child(modele)
	_faisceau_lumiere = _faisceau()
	add_child(_faisceau_lumiere)


func _process(delta: float) -> void:
	if not is_visible_in_tree():
		return
	_temps += delta
	var voulue: float = HAUTEUR_OCCUPEE if occupee.is_valid() and bool(occupee.call()) else HAUTEUR
	_hauteur = lerpf(_hauteur, voulue, 1.0 - exp(-6.0 * delta))
	if en_ceremonie:
		_hauteur = 0.0
	# le faisceau signale une case libre de loin ; avec quelqu’un dessus, il le délaverait
	_faisceau_lumiere.visible = _hauteur > 0.5 and _hauteur < HAUTEUR + 0.25
	_faisceau_lumiere.scale.y = maxf(_hauteur, 0.1) / HAUTEUR
	_faisceau_lumiere.position.y = 0.8 * _faisceau_lumiere.scale.y
	_oeil.position.y = _hauteur + sin(_temps * TAU / 1.9) * FLOTTEMENT
	var camera: Camera3D = get_viewport().get_camera_3d()
	if camera != null:
		var vers: Vector3 = camera.global_position - _oeil.global_position
		if Vector2(vers.x, vers.z).length() > 0.05:
			# il suit la caméra, avec un léger balancement qui montre son épaisseur
			var angle: float = atan2(vers.x, vers.z) + sin(_temps * 1.1) * 0.22
			_oeil.rotation = Vector3(-atan2(vers.y, Vector2(vers.x, vers.z).length()) * 0.6, angle, 0.0)
	_oeil.scale.y = _ouverture(fmod(_temps, PERIODE_CLIN))


## La cérémonie prend l’œil là où il flotte, sans saut.
func prendre_en_main() -> void:
	position.y += _hauteur
	_hauteur = 0.0
	en_ceremonie = true


func rendre() -> void:
	en_ceremonie = false
	_hauteur = HAUTEUR


## 1 = ouvert, 0,08 = fermé ; un seul clin d’œil par période.
static func _ouverture(t: float) -> float:
	if t >= DUREE_CLIN:
		return 1.0
	return maxf(absf(t / DUREE_CLIN * 2.0 - 1.0), 0.08)


func _faisceau() -> MeshInstance3D:
	var cone: CylinderMesh = CylinderMesh.new()
	cone.top_radius = 0.25
	cone.bottom_radius = 1.05
	cone.height = 1.6
	cone.radial_segments = 24
	cone.cap_top = false
	cone.cap_bottom = false
	var matiere: StandardMaterial3D = StandardMaterial3D.new()
	matiere.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	matiere.albedo_color = Color(1.0, 0.82, 0.25, 0.28)
	matiere.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	var f: MeshInstance3D = MeshInstance3D.new()
	f.mesh = cone
	f.material_override = matiere
	f.position = Vector3(0, 0.8, 0)
	f.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	return f
