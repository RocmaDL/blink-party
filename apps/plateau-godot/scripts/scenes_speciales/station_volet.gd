class_name StationVolet
extends Control
## Changement de lieu : un volet turquoise en biais traverse l’écran de gauche à droite ; quand il couvre tout, on change
## de caméra. Bien moins brutal qu’une coupe, et plus rapide qu’un trajet de caméra.

const COULEUR: Color = Color("33D69F")
const LISERE: Color = Color("FFF3D6")
const DUREE: float = 0.34
const BIAIS: float = 260.0

var _avance: float = 0.0    # 0 : hors champ à gauche ; 1 : tout est couvert ; 2 : sorti à droite
var _tween: Tween


func _init() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	set_anchors_preset(Control.PRESET_FULL_RECT)


## Couvre l’écran, appelle `au_milieu`, découvre l’écran, puis appelle `a_la_fin`.
func passer(au_milieu: Callable, a_la_fin: Callable = Callable()) -> void:
	if _tween != null and _tween.is_valid():
		_tween.kill()
	_tween = create_tween()
	_tween.tween_method(_regler, 0.0, 1.0, DUREE).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	_tween.tween_callback(au_milieu)
	_tween.tween_interval(0.06)
	_tween.tween_method(_regler, 1.0, 2.0, DUREE).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_IN)
	if a_la_fin.is_valid():
		_tween.tween_callback(a_la_fin)


func _regler(v: float) -> void:
	_avance = v
	queue_redraw()


func _draw() -> void:
	if _avance <= 0.0 or _avance >= 2.0:
		return
	var t: Vector2 = get_viewport_rect().size
	var parcours: float = t.x + BIAIS + 60.0
	var droite: float = minf(_avance, 1.0) * parcours
	var gauche: float = maxf(_avance - 1.0, 0.0) * parcours - BIAIS - 60.0
	for bande: Array in [[LISERE, 30.0], [COULEUR, 0.0]]:
		var m: float = bande[1]
		draw_colored_polygon(PackedVector2Array([
			Vector2(gauche + BIAIS - m, 0), Vector2(droite + m, 0), Vector2(droite - BIAIS + m, t.y), Vector2(gauche - m, t.y)]), bande[0])
