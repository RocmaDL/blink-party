class_name PastilleBlink
extends Control
## « Blink 20 », sous les scores : ce que coûte le prochain Blink, le même prix pour toute la table. Quand il monte, la pastille
## grossit un instant.

const NUIT: Color = Color("0E1652")
const ARGENT: Color = Color("DCE3FF")
const HAUTEUR: float = 54.0
const MARGE: float = 20.0
const COTE_PIECE: float = 36.0
const OEIL: Vector2 = Vector2(52.0, 37.0)
const ECART: float = 10.0
const TAILLE_NOMBRE: int = 38
const IMAGE_PIECE: Texture2D = preload("res://assets/pictos/piece.svg")
const IMAGE_BLINK: Texture2D = preload("res://assets/pictos/blink-ouvert.svg")

var prix: int = 0
var _police: Font = Polices.titre(800)
var _tween: Tween


func _init() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	visible = false


## Zéro : le serveur ne l’a pas dit, rien ne s’affiche.
func afficher(nouveau: int, anime: bool) -> void:
	if nouveau == prix:
		return
	var avant: int = prix
	prix = nouveau
	visible = prix > 0
	size = Vector2(MARGE * 2.0 + OEIL.x + ECART + COTE_PIECE + 6.0 + _large("00"), HAUTEUR)
	pivot_offset = Vector2(0.0, HAUTEUR * 0.5)
	queue_redraw()
	if _tween != null and _tween.is_valid():
		_tween.kill()
	scale = Vector2.ONE
	if anime and avant > 0 and is_inside_tree():
		_tween = create_tween()
		_tween.tween_property(self, "scale", Vector2.ONE * 1.18, 0.18).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
		_tween.tween_interval(0.5)
		_tween.tween_property(self, "scale", Vector2.ONE, 0.3).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_IN_OUT)


func _large(t: String) -> float:
	return ceilf(_police.get_string_size(t, HORIZONTAL_ALIGNMENT_LEFT, -1, TAILLE_NOMBRE).x)


func _draw() -> void:
	var s: StyleBoxFlat = StyleBoxFlat.new()
	s.bg_color = NUIT
	s.set_corner_radius_all(24)
	draw_style_box(s, Rect2(Vector2.ZERO, size))
	var x: float = MARGE
	draw_texture_rect(IMAGE_BLINK, Rect2(Vector2(x, (HAUTEUR - OEIL.y) * 0.5), OEIL), false)
	x += OEIL.x + ECART
	draw_texture_rect(IMAGE_PIECE, Rect2(x, (HAUTEUR - COTE_PIECE) * 0.5, COTE_PIECE, COTE_PIECE), false)
	x += COTE_PIECE + 6.0
	draw_string(_police, Vector2(x, HAUTEUR * 0.5 + (_police.get_ascent(TAILLE_NOMBRE) - _police.get_descent(TAILLE_NOMBRE)) * 0.5), str(prix), HORIZONTAL_ALIGNMENT_LEFT, -1, TAILLE_NOMBRE, ARGENT)
