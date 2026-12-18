class_name CameraSuivi
extends Camera3D
## Caméra de trois quarts qui suit le joueur actif, amortie.
## Une case de 2 m mesure plus de 200 px à 1080p à la distance de suivi.

signal survol_fini

@export var distance_suivi: float = 13.0
@export var elevation_suivi_deg: float = 50.0
@export var distance_ensemble: float = 34.0
@export var elevation_ensemble_deg: float = 56.0
@export var yaw_deg: float = 0.0
@export var decalage_regard: Vector3 = Vector3(0.0, 0.5, -2.2)
@export var raideur: float = 3.2

var _cible: Node3D = null
var _regard: Vector3 = Vector3.ZERO
var _regard_voulu: Vector3 = Vector3.ZERO
var _distance: float = 13.0
var _distance_voulue: float = 13.0
var _elevation: float = 50.0
var _elevation_voulue: float = 50.0
var _libre: bool = false
var _tween: Tween = null


func _ready() -> void:
	fov = 40.0
	near = 0.3
	far = 400.0
	_distance = distance_suivi
	_distance_voulue = distance_suivi
	_elevation = elevation_suivi_deg
	_elevation_voulue = elevation_suivi_deg
	_appliquer()


func suivre(cible: Node3D) -> void:
	_arreter_tween()
	_libre = false
	_cible = cible
	_distance_voulue = distance_suivi
	_elevation_voulue = elevation_suivi_deg


func ensemble(centre: Vector3) -> void:
	_arreter_tween()
	_libre = true
	_cible = null
	_regard_voulu = centre
	_distance_voulue = distance_ensemble
	_elevation_voulue = elevation_ensemble_deg


## Survol : la caméra passe d’un point à l’autre pendant `duree` secondes.
func survoler(points: Array[Vector3], duree: float) -> void:
	if points.is_empty():
		survol_fini.emit()
		return
	_arreter_tween()
	_libre = true
	_cible = null
	_distance_voulue = distance_ensemble * 0.62
	_elevation_voulue = 46.0
	_regard_voulu = points[0]
	_tween = create_tween()
	var par_point: float = duree / maxf(points.size(), 1)
	for p: Vector3 in points:
		_tween.tween_property(self, "_regard_voulu", p, par_point).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN_OUT)
	_tween.tween_callback(survol_fini.emit)


## Place la caméra tout de suite (sans amortissement), utile aux captures.
func snap() -> void:
	if _cible != null:
		_regard = _cible.global_position + decalage_regard
		_regard_voulu = _regard
	else:
		_regard = _regard_voulu
	_distance = _distance_voulue
	_elevation = _elevation_voulue
	_appliquer()


func _arreter_tween() -> void:
	if _tween != null and _tween.is_valid():
		_tween.kill()
	_tween = null


func _process(delta: float) -> void:
	if _cible != null and is_instance_valid(_cible):
		_regard_voulu = _cible.global_position + decalage_regard
	var k: float = 1.0 - exp(-raideur * delta)
	_regard = _regard.lerp(_regard_voulu, k)
	_distance = lerpf(_distance, _distance_voulue, 1.0 - exp(-2.0 * delta))
	_elevation = lerpf(_elevation, _elevation_voulue, 1.0 - exp(-2.0 * delta))
	_appliquer()


func _appliquer() -> void:
	var el: float = deg_to_rad(_elevation)
	var dir: Vector3 = Vector3(0.0, sin(el), cos(el)).rotated(Vector3.UP, deg_to_rad(yaw_deg))
	look_at_from_position(_regard + dir * _distance, _regard, Vector3.UP)
