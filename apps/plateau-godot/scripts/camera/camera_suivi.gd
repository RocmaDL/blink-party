class_name CameraSuivi
extends Camera3D
## Caméra de trois quarts qui suit le joueur actif, amortie. Elle se place toujours à
## l’intérieur de la boucle et regarde vers l’extérieur (`yaw_deg` suit le quartier),
## si bien que le pion avance de gauche à droite sur tout le plateau.
## Une case de 2 m mesure environ 185 px à 1080p à la distance de suivi.
##
## Cadrage (22/12/2026) : le pion se tient sous le milieu de l’image, ce qui laisse au-dessus de lui la place
## du dé et du compteur. Devant un obstacle, la caméra tourne ou monte (`ECARTS`) au lieu de se coller au pion :
## l’ancien bras à ressort descendait à 3 m, et tout ce qui flottait au-dessus de la tête sortait de l’écran.

signal survol_fini

@export var distance_suivi: float = 16.0
@export var elevation_suivi_deg: float = 50.0
## Vue d’ensemble : tout le plateau tient dans l’image, du bas du Port à l’arche du départ (testé).
@export var distance_ensemble: float = 72.0
@export var elevation_ensemble_deg: float = 58.0
@export var yaw_deg: float = 0.0
@export var decalage_regard: Vector3 = Vector3(0.0, 1.2, 0.35)
## Pulsation du ressort (rad/s) qui accompagne le pion une fois rejoint.
@export var raideur: float = 5.5

## La perspective agrandit ce qui est près : on vise un peu plus bas que le milieu du plateau, vers la caméra (m). Comme la distance,
## chaque plateau donne la sienne (`ThemePlateau.vue_ensemble`).
var decalage_ensemble: Vector3 = Vector3(-8.2, 0.0, 2.0)
## Pulsation pendant les voyages (changement de joueur, survol) : départ et arrivée doux, environ 1,6 s.
const RAIDEUR_VOYAGE: float = 3.0
## Pulsation de la rotation : un changement de quartier dure environ 2 s, sans à-coup au départ.
const RAIDEUR_YAW: float = 2.4
## En suivi, le regard ne s’écarte jamais de plus que cela (m) du point voulu : un pion rapide reste à l’image.
const RETARD_MAX: float = 2.4
## Pendant un voyage, la caméra prend du recul selon le chemin restant : on voit d’où l’on part et où l’on va.
const RECUL_VOYAGE: float = 0.3
const RECUL_VOYAGE_MAX: float = 12.0
## Écarts essayés dans l’ordre (rotation, élévation en degrés) pour garder le pion en vue à la distance de suivi.
const ECARTS: Array[Vector2] = [
	Vector2(0, 0), Vector2(0, 8), Vector2(12, 0), Vector2(-12, 0), Vector2(0, 14), Vector2(12, 8), Vector2(-12, 8),
	Vector2(24, 0), Vector2(-24, 0), Vector2(24, 10), Vector2(-24, 10), Vector2(0, -10), Vector2(0, 22),
	Vector2(38, 0), Vector2(-38, 0), Vector2(38, 12), Vector2(-38, 12), Vector2(24, -10), Vector2(-24, -10),
	Vector2(0, 30), Vector2(50, 6), Vector2(-50, 6),
]
## Un volume rencontré à moins de cela du regard (m) borde le pion (quai d’une navette, à côté de sa case) :
## il ne gêne pas la caméra, qui est bien plus loin.
const VOISINAGE_PION: float = 4.5
## Sous cette distance (m), le dé et le compteur n’ont plus leur place au-dessus du pion.
const DISTANCE_CADRE: float = 11.0

var _cible: Node3D = null
var _regard: Vector3 = Vector3.ZERO
var _regard_voulu: Vector3 = Vector3.ZERO
var _distance: float = 16.0
var _distance_voulue: float = 16.0
var _elevation: float = 50.0
var _elevation_voulue: float = 50.0
var _yaw: float = 0.0            # radians, lissé
var _yaw_voulu: float = 0.0
var _libre: bool = false
var _tween: Tween = null
var _survol_actif: bool = false
## Présentation (`presenter`) : part de chaque étape passée à bouger, et durée maximale d’un trajet (s). Le reste est immobile.
const PART_TRAJET: float = 0.5
const TRAJET_MAX_S: float = 2.6
## Au-delà de cet écart d’angle (degrés), une présentation commence par une coupe : se retrouver du bon côté se lit mieux
## qu’un demi-tour du plateau.
const COUPE_DEG: float = 25.0
## Volumes que la caméra ne doit pas traverser (quais et vaisseaux).
## Pendant le suivi, la caméra raccourcit son bras (distance) juste avant d’en toucher un, comme un bras à ressort :
## sans cela, elle passait dans les anciennes cases suspendues et un grand aplat vert cachait l’écran.
var volumes: Array[AABB] = []
## Distance de dégagement qui sépare la caméra d’un volume (m).
const MARGE_VOLUME: float = 1.2
## Le bras ne descend pas sous cette distance (m), pour que le pion reste cadré.
const DISTANCE_MIN: float = 3.0
## Distance de dernier recours, quand même le bras minimal toucherait un volume (m).
const DISTANCE_URGENCE: float = 1.2
var _distance_effective: float = 16.0
var _ecart: Vector2 = Vector2.ZERO        # écart retenu parmi `ECARTS` (degrés)
var _course: bool = false                 # trajet annoncé (`cadrer_course`) : l’écart ne change pas en route
var _accroche: bool = false               # le regard a rejoint le pion
var _v_regard: Vector3 = Vector3.ZERO
var _v_yaw: float = 0.0
var _reexamen: float = 0.0
var _secousse: float = 0.0                # force de départ (m), éteinte en `_secousse_s`
var _secousse_s: float = 0.0
var _secousse_t: float = 0.0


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
	if cible != _cible:
		_accroche = false
	_cible = cible
	_course = false
	_distance_voulue = distance_suivi
	_elevation_voulue = elevation_suivi_deg
	_reexaminer()


## Annonce le trajet du pion suivi : l’angle est choisi une fois pour tout le trajet, pour que la caméra ne
## se remette pas à tourner au milieu des sauts. `yaws` : angle du plateau à chaque point (degrés).
func cadrer_course(points: Array[Vector3], yaws: Array[float]) -> void:
	_course = true
	_ecart = choisir_ecart(points, yaws, decalage_regard, _distance_voulue, _elevation_voulue, volumes, _ecart)


## Fin du trajet : l’écart peut de nouveau être réexaminé.
func finir_course() -> void:
	_course = false


func _reexaminer() -> void:
	_reexamen = 0.0
	if _course or _cible == null or not is_instance_valid(_cible) or not _cible.is_inside_tree():
		return
	var points: Array[Vector3] = [_cible.global_position]
	var yaws: Array[float] = [rad_to_deg(_yaw_voulu)]
	_ecart = choisir_ecart(points, yaws, decalage_regard, _distance_voulue, _elevation_voulue, volumes, _ecart)


## Écart retenu (testé) : celui en cours s’il dégage tous les points, sinon le premier de `ECARTS` qui les
## dégage, sinon celui dont le pire point est le mieux dégagé.
static func choisir_ecart(points: Array[Vector3], yaws: Array[float], decalage: Vector3, distance: float, elevation: float, obstacles: Array[AABB], actuel: Vector2 = Vector2.ZERO) -> Vector2:
	if points.is_empty() or obstacles.is_empty():
		return Vector2.ZERO
	var proches: Array[AABB] = []
	for v: AABB in obstacles:
		for p: Vector3 in points:
			if v.get_center().distance_to(p) < distance + v.size.length() + 4.0:
				proches.append(v)
				break
	var candidats: Array[Vector2] = ECARTS.duplicate()
	if actuel != Vector2.ZERO and actuel != candidats[0]:
		candidats.insert(1, actuel)
	var meilleur: Vector2 = Vector2.ZERO
	var mieux: float = -1.0
	for e: Vector2 in candidats:
		var pire: float = distance
		for i: int in range(points.size()):
			var yaw: float = deg_to_rad((yaws[i] if i < yaws.size() else 0.0) + e.x)
			var regard: Vector3 = points[i] + decalage.rotated(Vector3.UP, yaw)
			pire = minf(pire, degagement(regard, direction_pour(yaw, elevation + e.y), distance, proches))
			if pire <= mieux:
				break
		if pire >= distance - 0.01:
			return e
		if pire > mieux:
			mieux = pire
			meilleur = e
	return meilleur


## Direction (du regard vers la caméra) pour un angle (radians) et une élévation (degrés).
static func direction_pour(yaw: float, elevation: float) -> Vector3:
	var el: float = deg_to_rad(elevation)
	return Vector3(0.0, sin(el), cos(el)).rotated(Vector3.UP, yaw)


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
	_liberer()
	_regard_voulu = point
	if distance > 0.0:
		_distance_voulue = distance
	# même règle qu’en suivi : si un volume se trouve là, la caméra tourne ou monte
	var points: Array[Vector3] = [point - decalage_regard.rotated(Vector3.UP, _yaw_voulu)]
	var yaws: Array[float] = [rad_to_deg(_yaw_voulu)]
	_ecart = choisir_ecart(points, yaws, decalage_regard, _distance_voulue, _elevation_voulue, volumes)


func ensemble(centre: Vector3) -> void:
	_arreter_tween()
	_liberer()
	_regard_voulu = centre + decalage_ensemble.rotated(Vector3.UP, _yaw_voulu)
	_distance_voulue = distance_ensemble
	_elevation_voulue = elevation_ensemble_deg


## La vue d’ensemble, de face, pour une étape de `presenter`.
func cadre_ensemble(centre: Vector3) -> Dictionary:
	return {"regard": centre + decalage_ensemble, "distance": distance_ensemble, "elevation": elevation_ensemble_deg}


## Survol : la caméra passe d’un point à l’autre pendant `duree` secondes
## (`yaws` : angle voulu à chaque point, en degrés).
func survoler(points: Array[Vector3], duree: float, yaws: Array[float] = [], distance: float = 40.0, elevation: float = 46.0) -> void:
	if points.is_empty():
		survol_fini.emit()
		return
	_arreter_tween()
	_liberer()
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


## Présentation posée : la caméra va d’un cadrage au suivant, lentement et sans jamais tourner, puis reste immobile le temps de
## lire. Une étape : {"regard": Vector3, "distance": float, "elevation": float, "s": secondes}. `survol_fini` à la fin.
func presenter(etapes: Array[Dictionary], yaw: float = 0.0) -> void:
	if etapes.is_empty():
		survol_fini.emit()
		return
	_arreter_tween()
	_liberer()
	_yaw_voulu = deg_to_rad(yaw)
	if absf(wrapf(_yaw_voulu - _yaw, -PI, PI)) > deg_to_rad(COUPE_DEG):
		_regard_voulu = etapes[0]["regard"]
		_distance_voulue = etapes[0]["distance"]
		_elevation_voulue = etapes[0]["elevation"]
		snap()
	else:
		_regard_voulu = _regard
		_distance_voulue = _distance
		_elevation_voulue = _elevation
	_survol_actif = true
	_tween = create_tween().set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN_OUT)
	for e: Dictionary in etapes:
		var trajet: float = minf(float(e["s"]) * PART_TRAJET, TRAJET_MAX_S)
		_tween.tween_property(self, "_regard_voulu", e["regard"] as Vector3, trajet)
		_tween.parallel().tween_property(self, "_distance_voulue", float(e["distance"]), trajet)
		_tween.parallel().tween_property(self, "_elevation_voulue", float(e["elevation"]), trajet)
		_tween.tween_interval(maxf(float(e["s"]) - trajet, 0.01))
	_tween.tween_callback(_terminer_survol)


## Vrai si la caméra suit ce nœud en ce moment (pas pendant un survol ni une scène ailleurs).
func suit(noeud: Node3D) -> bool:
	return _cible != null and _cible == noeud


func _liberer() -> void:
	_libre = true
	_cible = null
	_course = false
	_accroche = false
	_ecart = Vector2.ZERO


## Place la caméra tout de suite (sans amortissement), utile aux captures.
func snap() -> void:
	_reexaminer()
	_yaw = _yaw_voulu + deg_to_rad(_ecart.x)
	_v_yaw = 0.0
	_v_regard = Vector3.ZERO
	_accroche = _cible != null
	if _cible != null:
		_regard = _cible.global_position + decalage_regard.rotated(Vector3.UP, _yaw)
		_regard_voulu = _regard
	else:
		_regard = _regard_voulu
	_distance = _distance_voulue
	_elevation = _elevation_voulue + _ecart.y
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
	var suivi: bool = _cible != null and is_instance_valid(_cible)
	_reexamen += delta
	if suivi and _reexamen > 0.4:
		_reexaminer()
	# rotation : ressort amorti, par le plus court chemin
	var but_yaw: float = _yaw + wrapf(_yaw_voulu + deg_to_rad(_ecart.x) - _yaw, -PI, PI)
	var ry: Vector2 = ressort(_yaw - but_yaw, _v_yaw, RAIDEUR_YAW, delta)
	_yaw = but_yaw + ry.x
	_v_yaw = ry.y
	if suivi:
		_regard_voulu = _cible.global_position + decalage_regard.rotated(Vector3.UP, _yaw)
	var ecart_regard: Vector3 = _regard - _regard_voulu
	if suivi and not _accroche and ecart_regard.length() < 1.0:
		_accroche = true
	var w: float = raideur if _accroche else RAIDEUR_VOYAGE
	var amorti: float = exp(-w * delta)
	var tmp: Vector3 = (_v_regard + ecart_regard * w) * delta
	_v_regard = (_v_regard - tmp * w) * amorti
	ecart_regard = (ecart_regard + tmp) * amorti
	if _accroche:
		ecart_regard = ecart_regard.limit_length(RETARD_MAX)
	_regard = _regard_voulu + ecart_regard
	var recul: float = 0.0 if _accroche or not suivi else minf(ecart_regard.length() * RECUL_VOYAGE, RECUL_VOYAGE_MAX)
	_distance = lerpf(_distance, _distance_voulue + recul, 1.0 - exp(-2.0 * delta))
	_elevation = lerpf(_elevation, _elevation_voulue + _ecart.y, 1.0 - exp(-2.0 * delta))
	# le bras se raccourcit vite devant un volume, et se rallonge doucement une fois dégagé
	var libre: float = _distance_degagee(_distance)
	var vitesse: float = 9.0 if libre < _distance_effective or (_cible == null and libre > _distance) else 1.6
	_distance_effective = lerpf(_distance_effective, libre, 1.0 - exp(-vitesse * delta))
	_appliquer()
	_trembler(delta)


## L’image tremble de `force` mètres, de moins en moins, pendant `duree` secondes (Chaos). Une secousse plus faible que celle
## en cours ne la calme pas.
func secouer(force: float, duree: float) -> void:
	if force < _force_restante():
		return
	_secousse = force
	_secousse_s = duree
	_secousse_t = 0.0


func calmer() -> void:
	_secousse = 0.0
	h_offset = 0.0
	v_offset = 0.0


func _force_restante() -> float:
	return _secousse * pow(1.0 - clampf(_secousse_t / maxf(_secousse_s, 0.01), 0.0, 1.0), 1.5)


## Deux battements qui ne tombent jamais ensemble dans chaque sens : un vrai tremblement, sans tirage au sort.
func _trembler(delta: float) -> void:
	if _secousse <= 0.0:
		return
	_secousse_t += delta
	var force: float = _force_restante()
	if force <= 0.001:
		calmer()
		return
	h_offset = force * (0.65 * sin(_secousse_t * 71.0) + 0.35 * sin(_secousse_t * 113.0 + 1.3))
	v_offset = force * (0.65 * sin(_secousse_t * 83.0 + 0.7) + 0.35 * sin(_secousse_t * 127.0))


## Ressort à amortissement critique (exact, stable quel que soit le pas) : (écart, vitesse) après `dt`.
static func ressort(ecart: float, vitesse: float, w: float, dt: float) -> Vector2:
	var tmp: float = (vitesse + w * ecart) * dt
	var e: float = exp(-w * dt)
	return Vector2((ecart + tmp) * e, (vitesse - w * tmp) * e)


## Direction (du regard vers la caméra) pour l’angle et l’élévation courants.
func _direction() -> Vector3:
	return direction_pour(_yaw, _elevation)


## Plus grande distance (≤ `voulue`) à laquelle la caméra reste à `MARGE_VOLUME` des volumes.
## Seulement pendant le suivi d’un pion : en caméra libre (survol, vue d’ensemble, visite guidée), les points
## regardés sont choisis, et le bras raccourci collait la caméra au décor ; elle évite seulement d’être DANS un volume.
func _distance_degagee(voulue: float) -> float:
	if volumes.is_empty():
		return voulue
	if _cible == null:
		return distance_hors_volume(_regard, _direction(), voulue, volumes)
	return distance_cadree(_regard, _direction(), voulue, volumes)


## Distance la plus proche de `voulue` où la caméra n’est dans aucun volume (testée) : un peu plus loin ou un peu plus
## près, sans se coller au point regardé. Dans un volume, l’écran devient noir.
static func distance_hors_volume(regard: Vector3, dir: Vector3, voulue: float, obstacles: Array[AABB]) -> float:
	for pas: int in range(13):
		for signe: float in [1.0, -1.0]:
			var d: float = voulue + signe * pas
			if d < minf(DISTANCE_CADRE, voulue):
				continue
			var point: Vector3 = regard + dir * d
			if not obstacles.any(func(v: AABB) -> bool: return v.grow(MARGE_VOLUME).has_point(point)):
				return d
	return voulue


## Distance (≤ `voulue`) à laquelle la caméra touche le premier volume qui la gêne vraiment, au-delà du voisinage
## du pion. Un volume qui contient déjà le regard, ou qui n’est franchi que tout près du pion, ne compte pas.
static func degagement(regard: Vector3, dir: Vector3, voulue: float, obstacles: Array[AABB]) -> float:
	var res: float = voulue
	var debut: Vector3 = regard + dir * minf(VOISINAGE_PION, voulue)
	var fin: Vector3 = regard + dir * voulue
	for v: AABB in obstacles:
		var g: AABB = v.grow(MARGE_VOLUME)
		if g.has_point(debut):
			# le volume borde le pion et déborde du voisinage : il ne gêne que si la caméra y est encore
			if g.has_point(fin):
				return minf(res, VOISINAGE_PION)
			continue
		var touche: Variant = g.intersects_segment(debut, fin)
		if touche != null:
			res = minf(res, regard.distance_to(touche as Vector3))
	return res


## Distance de cadrage (testée) : la distance libre si elle suffit. Sinon, la plus grande distance, jusqu’à
## `DISTANCE_CADRE`, où la caméra n’est pas DANS un volume : un obstacle peut passer un instant devant le pion
## pendant que la caméra tourne, mais le dé et le compteur restent à l’image.
static func distance_cadree(regard: Vector3, dir: Vector3, voulue: float, obstacles: Array[AABB]) -> float:
	var libre: float = degagement(regard, dir, voulue, obstacles)
	if libre >= minf(DISTANCE_CADRE, voulue):
		return libre
	var d: float = voulue
	while d >= DISTANCE_CADRE:
		var point: Vector3 = regard + dir * d
		var dedans: bool = false
		for v: AABB in obstacles:
			if v.grow(MARGE_VOLUME * 0.5).has_point(point):
				dedans = true
				break
		if not dedans:
			return d
		d -= 0.5
	return maxf(libre, DISTANCE_CADRE)


## Fonction pure (testée) : distance libre le long de `dir` depuis `regard`, bornée à [DISTANCE_MIN, voulue].
## Un volume qui contient déjà le regard (le pion est à bord d’un vaisseau) est ignoré.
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
