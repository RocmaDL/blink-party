class_name CameraSuivi
extends Camera3D
## Caméra de trois quarts qui suit le joueur actif, amortie. Elle se place toujours à
## l’intérieur de la boucle et regarde vers l’extérieur (`yaw_deg` suit le quartier),
## si bien que le pion avance de gauche à droite sur tout le plateau.
## Une case de 2 m mesure plus de 200 px à 1080p à la distance de suivi.

signal survol_fini

@export var distance_suivi: float = 14.5
@export var elevation_suivi_deg: float = 50.0
@export var distance_ensemble: float = 64.0
@export var elevation_ensemble_deg: float = 58.0
@export var yaw_deg: float = 0.0
@export var decalage_regard: Vector3 = Vector3(0.0, 0.5, 1.4)
@export var raideur: float = 3.2

## Vitesse de rotation (amortie) vers l’angle voulu : douce, un changement de quartier dure environ 2 s.
const VITESSE_YAW: float = 1.6

var _cible: Node3D = null
var _regard: Vector3 = Vector3.ZERO
var _regard_voulu: Vector3 = Vector3.ZERO
var _distance: float = 14.5
var _distance_voulue: float = 14.5
var _elevation: float = 50.0
var _elevation_voulue: float = 50.0
var _yaw: float = 0.0            # radians, lissé
var _yaw_voulu: float = 0.0
var _libre: bool = false
var _tween: Tween = null
var _survol_actif: bool = false
## Volumes que la caméra ne doit pas traverser (cases suspendues des navettes, leurs supports et leurs arcs).
## Pendant le suivi, la caméra raccourcit son bras (distance) juste avant d’en toucher un, comme un bras à ressort :
## sans cela, elle passait dans une case suspendue et un grand aplat vert cachait l’écran.
var volumes: Array[AABB] = []
## Distance de dégagement qui sépare la caméra d’un volume (m).
const MARGE_VOLUME: float = 1.2
## Le bras ne descend pas sous cette distance (m), pour que le pion reste cadré.
const DISTANCE_MIN: float = 3.0
## Distance de dernier recours, quand même le bras minimal toucherait un volume (m).
const DISTANCE_URGENCE: float = 1.2
var _distance_effective: float = 14.5


func _ready() -> void:
	fov = 40.0
	near = 0.3
	far = 600.0
	_distance = distance_suivi
	_distance_voulue = distance_suivi
	_distance_effective = distance_suivi
	_elevation = elevation_suivi_deg
	_elevation_voulue = elevation_suivi_deg
	_yaw = deg_to_rad(yaw_deg)
	_yaw_voulu = _yaw
	_appliquer()


func yaw_courant_deg() -> float:
	return rad_to_deg(_yaw_voulu)


## Fixe l’angle voulu (degrés) ; la caméra tourne en douceur par le plus court chemin.
func regler_yaw(deg: float) -> void:
	_yaw_voulu = deg_to_rad(deg)


func suivre(cible: Node3D) -> void:
	_arreter_tween()
	_libre = false
	_cible = cible
	_distance_voulue = distance_suivi
	_elevation_voulue = elevation_suivi_deg


## Rapproche ou éloigne la caméra pendant le suivi (scènes spéciales).
func zoom(distance: float, elevation: float = -1.0) -> void:
	_distance_voulue = distance
	if elevation > 0.0:
		_elevation_voulue = elevation


## Point que la caméra cherche à regarder (cible du lissage).
func regard_voulu() -> Vector3:
	return _regard_voulu


## Place la caméra sur un point libre (sans suivre de pion).
func regarder(point: Vector3, distance: float = -1.0) -> void:
	_arreter_tween()
	_libre = true
	_cible = null
	_regard_voulu = point
	if distance > 0.0:
		_distance_voulue = distance


func ensemble(centre: Vector3) -> void:
	_arreter_tween()
	_libre = true
	_cible = null
	_regard_voulu = centre
	_distance_voulue = distance_ensemble
	_elevation_voulue = elevation_ensemble_deg


## Survol : la caméra passe d’un point à l’autre pendant `duree` secondes
## (`yaws` : angle voulu à chaque point, en degrés).
func survoler(points: Array[Vector3], duree: float, yaws: Array[float] = [], distance: float = 40.0, elevation: float = 46.0) -> void:
	if points.is_empty():
		survol_fini.emit()
		return
	_arreter_tween()
	_libre = true
	_cible = null
	_distance_voulue = distance
	_elevation_voulue = elevation
	_regard_voulu = points[0]
	if not yaws.is_empty():
		_yaw_voulu = deg_to_rad(yaws[0])
	_survol_actif = true
	_tween = create_tween()
	var par_point: float = duree / maxf(points.size(), 1)
	for i: int in range(points.size()):
		_tween.tween_property(self, "_regard_voulu", points[i], par_point).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN_OUT)
		if i < yaws.size():
			_tween.parallel().tween_callback(regler_yaw.bind(yaws[i]))
	_tween.tween_callback(_terminer_survol)


## Place la caméra tout de suite (sans amortissement), utile aux captures.
func snap() -> void:
	_yaw = _yaw_voulu
	if _cible != null:
		_regard = _cible.global_position + decalage_regard.rotated(Vector3.UP, _yaw)
		_regard_voulu = _regard
	else:
		_regard = _regard_voulu
	_distance = _distance_voulue
	_elevation = _elevation_voulue
	_distance_effective = _distance_degagee(_distance)
	_appliquer()


func _terminer_survol() -> void:
	_survol_actif = false
	survol_fini.emit()


## Un survol interrompu (autre commande de caméra) émet tout de même `survol_fini` : son attente reprend.
func _arreter_tween() -> void:
	if _tween != null and _tween.is_valid():
		_tween.kill()
	_tween = null
	if _survol_actif:
		_survol_actif = false
		survol_fini.emit()


func _process(delta: float) -> void:
	_yaw = lerp_angle(_yaw, _yaw_voulu, 1.0 - exp(-VITESSE_YAW * delta))
	if _cible != null and is_instance_valid(_cible):
		_regard_voulu = _cible.global_position + decalage_regard.rotated(Vector3.UP, _yaw)
	var k: float = 1.0 - exp(-raideur * delta)
	_regard = _regard.lerp(_regard_voulu, k)
	_distance = lerpf(_distance, _distance_voulue, 1.0 - exp(-2.0 * delta))
	_elevation = lerpf(_elevation, _elevation_voulue, 1.0 - exp(-2.0 * delta))
	# le bras se raccourcit vite devant un volume, et se rallonge doucement une fois dégagé
	var libre: float = _distance_degagee(_distance)
	var vitesse: float = 9.0 if libre < _distance_effective else 1.6
	_distance_effective = lerpf(_distance_effective, libre, 1.0 - exp(-vitesse * delta))
	_appliquer()


## Direction (du regard vers la caméra) pour l’angle et l’élévation courants.
func _direction() -> Vector3:
	var el: float = deg_to_rad(_elevation)
	return Vector3(0.0, sin(el), cos(el)).rotated(Vector3.UP, _yaw)


## Plus grande distance (≤ `voulue`) à laquelle la caméra reste à `MARGE_VOLUME` des volumes.
## Seulement pendant le suivi d’un pion : en caméra libre (survol, vue d’ensemble, visite guidée), les points
## regardés sont choisis, et le bras raccourci collait la caméra au décor.
func _distance_degagee(voulue: float) -> float:
	if volumes.is_empty() or _cible == null:
		return voulue
	return distance_degagee(_regard, _direction(), voulue, volumes)


## Fonction pure (testée) : distance libre le long de `dir` depuis `regard`, bornée à [DISTANCE_MIN, voulue].
## Un volume qui contient déjà le regard (le pion est sur la case suspendue) est ignoré.
static func distance_degagee(regard: Vector3, dir: Vector3, voulue: float, obstacles: Array[AABB]) -> float:
	var res: float = voulue
	var fin: Vector3 = regard + dir * voulue
	for v: AABB in obstacles:
		var g: AABB = v.grow(MARGE_VOLUME)
		if g.has_point(regard):
			continue
		var touche: Variant = g.intersects_segment(regard, fin)
		if touche != null:
			res = minf(res, regard.distance_to(touche as Vector3))
	var plancher: float = minf(DISTANCE_MIN, voulue)
	if res >= plancher:
		return res
	# le bras minimal finirait lui-même dans un volume (arc tout proche d’une case de navette) :
	# mieux vaut s’approcher du pion que voir l’écran rempli par le décor
	var point: Vector3 = regard + dir * plancher
	for v: AABB in obstacles:
		if v.grow(MARGE_VOLUME * 0.5).has_point(point) and not v.grow(MARGE_VOLUME).has_point(regard):
			return maxf(res, DISTANCE_URGENCE)
	return plancher


func _appliquer() -> void:
	look_at_from_position(_regard + _direction() * _distance_effective, _regard, Vector3.UP)
