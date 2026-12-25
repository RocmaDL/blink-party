class_name PastilleCiterne
extends Control
## « Citerne 14 », sous les scores : ce que gagnera le prochain qui s’arrête au centre du plateau. Quand des pièces y coulent, le
## nombre défile et la pastille grossit un instant : on le voit même si la Citerne est hors de l’image. Quand son ardoise se lit
## à l’écran, la pastille s’efface : un seul nombre à la fois.

const NUIT: Color = Color("0E1652")
const LAMPE: Color = Color("FFF3D6")
const ARGENT: Color = Color("DCE3FF")
const HAUTEUR: float = 54.0
const MARGE: float = 20.0
const COTE_PIECE: float = 36.0
const ECART: float = 12.0
const TAILLE_MOT: int = 36
const TAILLE_NOMBRE: int = 38
const DUREE: float = 0.8
## L’ardoise suffit quand ses chiffres font cette hauteur (px) ; un peu moins pour la garder, sinon la pastille clignoterait.
const LISIBLE: float = 36.0
const ENCORE_LISIBLE: float = 32.0
const FONDU_S: float = 0.25

## Le nombre écrit sur la Citerne : la pastille le recopie, les deux ne se contredisent jamais.
var ardoise: Label3D = null
var en_grand: bool = false
var total: int = -1
var _vu: float = 0.0
var _police: Font = Polices.texte(700)
var _police_chiffre: Font = Polices.titre(800)
var _piece: Texture2D = preload("res://assets/pictos/piece.svg")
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
	visible = nouveau >= 0
	if _tween != null and _tween.is_valid():
		_tween.kill()
	scale = Vector2.ONE
	if not anime or avant < 0 or not is_inside_tree():
		_vu = nouveau
	else:
		_tween = create_tween()
		_tween.tween_property(self, "scale", Vector2.ONE * 1.12, 0.15).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
		_tween.parallel().tween_property(self, "_vu", float(nouveau), DUREE)
		_tween.tween_property(self, "scale", Vector2.ONE, 0.25).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_IN_OUT)
	_mesurer()


## Largeur fixe pour deux chiffres : la pastille ne change pas de taille pendant que le nombre défile.
func _mesurer() -> void:
	size = Vector2(MARGE * 2.0 + _large("Citerne", _police, TAILLE_MOT) + ECART + COTE_PIECE + 8.0 + _large("00", _police_chiffre, TAILLE_NOMBRE), HAUTEUR)
	pivot_offset = Vector2(0.0, HAUTEUR * 0.5)


static func _large(t: String, police: Font, taille: int) -> float:
	return ceilf(police.get_string_size(t, HORIZONTAL_ALIGNMENT_LEFT, -1, taille).x)


func _process(delta: float) -> void:
	self_modulate.a = move_toward(self_modulate.a, 0.0 if en_grand else 1.0, delta / FONDU_S)
	if is_visible_in_tree():
		queue_redraw()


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
	var s: StyleBoxFlat = StyleBoxFlat.new()
	s.bg_color = NUIT
	s.set_corner_radius_all(24)
	draw_style_box(s, Rect2(Vector2.ZERO, size))
	var x: float = MARGE
	_ecrire("Citerne", x, _police, TAILLE_MOT, LAMPE)
	x += _large("Citerne", _police, TAILLE_MOT) + ECART
	draw_texture_rect(_piece, Rect2(x, (HAUTEUR - COTE_PIECE) * 0.5, COTE_PIECE, COTE_PIECE), false)
	x += COTE_PIECE + 8.0
	_ecrire(_nombre(), x, _police_chiffre, TAILLE_NOMBRE, ARGENT)


func _ecrire(t: String, x: float, police: Font, taille: int, couleur: Color) -> void:
	draw_string(police, Vector2(x, HAUTEUR * 0.5 + (police.get_ascent(taille) - police.get_descent(taille)) * 0.5), t, HORIZONTAL_ALIGNMENT_LEFT, -1, taille, couleur)
