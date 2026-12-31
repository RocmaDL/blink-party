class_name PastilleCiterne
extends Control
## « Citerne 14 », sous les scores : ce que gagnera le prochain qui s’arrête au centre du plateau. Elle ne s’ouvre que quand le nombre
## change, le temps de le lire, et au carrefour qui mène à la Citerne (`retenir`) : le reste du temps, l’ardoise de la Citerne suffit. Quand
## cette ardoise se lit à l’écran, la pastille s’efface : un seul nombre à la fois. Dans la boutique, elle se tait : elle toucherait l’étal.

const HAUTEUR: float = 58.0
const MARGE: float = 26.0
const COTE_PIECE: float = 40.0
const ECART: float = 14.0
const TAILLE_MOT: int = 40
const TAILLE_NOMBRE: int = 44
const DUREE: float = 0.8
## Temps de lecture quand le nombre change (s).
const LECTURE_S: float = 3.0
## L’ardoise suffit quand ses chiffres font cette hauteur (px) ; un peu moins pour la garder, sinon la pastille clignoterait.
const LISIBLE: float = 36.0
const ENCORE_LISIBLE: float = 32.0
const FONDU_S: float = 0.25

## Le nombre écrit sur la Citerne : la pastille le recopie, les deux ne se contredisent jamais.
var ardoise: Label3D = null
var en_grand: bool = false
var total: int = -1
var _retenue: bool = false
var _reste: float = 0.0    # temps de lecture restant
var _ouverte: float = 0.0  # 0 : fermée, 1 : ouverte
var _vu: float = 0.0
var _clin: float = 1.0
var _police: Font = Polices.titre()
var _police_chiffre: Font = Polices.nombre()
var _piece: Texture2D = Charte.image(Charte.PIECE)
var _tween: Tween


func _init() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	visible = false


## Négatif : le serveur ne connaît pas la Citerne, rien ne s’affiche.
func afficher(nouveau: int, anime: bool) -> void:
	var avant: int = total
	if nouveau == avant:
		return
	total = nouveau
	if _tween != null and _tween.is_valid():
		_tween.kill()
	_clin = 1.0
	if not anime or avant < 0 or not is_inside_tree():
		_vu = nouveau
	else:
		_reste = LECTURE_S
		_tween = create_tween().set_parallel(true)
		_tween.tween_property(self, "_vu", float(nouveau), DUREE)
		_tween.tween_property(self, "_clin", 1.0, 0.5).from(0.12).set_delay(0.25).set_custom_interpolator(Charte.ressort)
	_mesurer()


## Au carrefour qui mène à la Citerne, son contenu décide de la route : la pastille reste ouverte le temps du choix.
func retenir(oui: bool) -> void:
	_retenue = oui


## Largeur fixe pour deux chiffres : la pastille ne change pas de taille pendant que le nombre défile.
func _mesurer() -> void:
	size = Vector2(MARGE * 2.0 + _large("Citerne", _police, TAILLE_MOT) + ECART + _large("000" if total > 99 else "00", _police_chiffre, TAILLE_NOMBRE) + 8.0 + COTE_PIECE, HAUTEUR)
	pivot_offset = size * 0.5


static func _large(t: String, police: Font, taille: int) -> float:
	return ceilf(Charte.large(t, police, taille))


func _process(delta: float) -> void:
	_reste = maxf(_reste - delta, 0.0)
	if _ailleurs():
		_reste = 0.0
		_ouverte = 0.0
		visible = false
		return
	_ouverte = move_toward(_ouverte, 1.0 if total >= 0 and not en_grand and (_retenue or _reste > 0.0) else 0.0, delta / FONDU_S)
	visible = _ouverte > 0.0
	if visible:
		scale.y = 1.0 if _ouverte >= 1.0 else ease(_ouverte, 0.4)
		self_modulate.a = clampf(_ouverte * 3.0, 0.0, 1.0)
		queue_redraw()


## Vrai quand l’image montre un lieu à part (la boutique, les Blinks filants, le podium) et non le plateau.
func _ailleurs() -> bool:
	var camera: Camera3D = get_viewport().get_camera_3d()
	return camera != null and camera.is_in_group(Pion.CAMERA_A_PART)


## Vrai si l’ardoise se lit à l’écran sans rien par-dessus (`occupes` : le reste de l’interface).
func ardoise_lisible(occupes: Array[Rect2]) -> bool:
	if not is_instance_valid(ardoise) or not ardoise.is_visible_in_tree():
		return false
	var camera: Camera3D = get_viewport().get_camera_3d()
	if camera == null or camera.is_position_behind(ardoise.global_position):
		return false
	var ecran: Vector2 = get_viewport_rect().size
	var loin: float = camera.global_position.distance_to(ardoise.global_position)
	var haut: float = Citerne.HAUT_CHIFFRE * ecran.y / (2.0 * tan(deg_to_rad(camera.fov * 0.5)) * maxf(loin, 0.1))
	var place: Rect2 = Rect2(camera.unproject_position(ardoise.global_position) - Vector2(2.0, 0.7) * haut, Vector2(4.0, 1.4) * haut)
	return haut >= (ENCORE_LISIBLE if en_grand else LISIBLE) and Rect2(Vector2.ZERO, ecran).encloses(place) \
			and not occupes.any(func(r: Rect2) -> bool: return r.intersects(place))


func _nombre() -> String:
	return ardoise.text if is_instance_valid(ardoise) else str(roundi(_vu))


func _draw() -> void:
	Charte.pastille(self, Rect2(Vector2.ZERO, size), Charte.PAPIER)
	var milieu: float = HAUTEUR * 0.5
	Charte.ecrire(self, "Citerne", Vector2(MARGE, milieu), _police, TAILLE_MOT)
	draw_set_transform(Vector2(0.0, milieu * (1.0 - _clin)), 0.0, Vector2(1.0, _clin))
	Charte.ecrire(self, _nombre(), Vector2(size.x - MARGE - COTE_PIECE - 8.0, milieu), _police_chiffre, TAILLE_NOMBRE, Charte.ENCRE, 1.0)
	draw_set_transform(Vector2.ZERO)
	draw_texture_rect(_piece, Rect2(size.x - MARGE - COTE_PIECE, milieu - COTE_PIECE * 0.5, COTE_PIECE, COTE_PIECE), false)
