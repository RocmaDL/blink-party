class_name PastilleBlink
extends Control
## L’œil, puis « 20 » et une pièce, sous les scores : ce que coûte le prochain Blink, le même prix pour toute la table. L’œil cligne de temps
## en temps ; quand le prix change, il cligne et le nombre jaillit.

const HAUTEUR: float = 58.0
const MARGE: float = 22.0
const COTE_PIECE: float = 40.0
## L’œil dépasse de la pastille.
const OEIL: Vector2 = Vector2(86.0, 60.0)
const ECART: float = 10.0
const TAILLE_NOMBRE: int = 44
const CLIN_S: float = 0.18

var prix: int = 0
var _police: Font = Polices.titre()
var _piece: Texture2D = Charte.image(Charte.PIECE)
var _oeil: Texture2D = Charte.image(Charte.OEIL)
var _tween: Tween
var _jaillit: float = 1.0    # échelle du nombre qui vient de changer
var _clin: float = 4.0       # temps avant le prochain clin d’œil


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
	size = Vector2(OEIL.x + ECART + maxf(_large("00"), _large(str(prix))) + 8.0 + COTE_PIECE + MARGE, HAUTEUR)
	queue_redraw()
	if _tween != null and _tween.is_valid():
		_tween.kill()
	_jaillit = 1.0
	if anime and avant > 0 and is_inside_tree():
		_clin = 0.0
		_tween = create_tween()
		_tween.tween_property(self, "_jaillit", 1.0, 0.9).from(0.1).set_custom_interpolator(Charte.ressort)


func _large(t: String) -> float:
	return ceilf(Charte.large(t, _police, TAILLE_NOMBRE))


func _process(delta: float) -> void:
	_clin -= delta
	if _clin < 0.0 or _jaillit != 1.0:
		queue_redraw()
	if _clin < -CLIN_S:
		_clin = randf_range(3.0, 7.0)


func _draw() -> void:
	Charte.pastille(self, Rect2(Vector2(OEIL.x * 0.3, 0.0), Vector2(size.x - OEIL.x * 0.3, HAUTEUR)), Charte.PAPIER)
	var ouvert: float = 1.0 if _clin >= 0.0 else clampf(absf(_clin + CLIN_S * 0.5) / (CLIN_S * 0.5), 0.12, 1.0)
	var milieu: float = HAUTEUR * 0.5
	draw_texture_rect(_oeil, Rect2(0.0, milieu - OEIL.y * 0.52 * ouvert, OEIL.x, OEIL.y * ouvert), false)
	var x: float = OEIL.x + ECART
	draw_set_transform(Vector2(0.0, milieu * (1.0 - _jaillit)), 0.0, Vector2(1.0, _jaillit))
	Charte.ecrire(self, str(prix), Vector2(x, milieu), _police, TAILLE_NOMBRE)
	draw_set_transform(Vector2.ZERO)
	draw_texture_rect(_piece, Rect2(size.x - MARGE - COTE_PIECE, milieu - COTE_PIECE * 0.5, COTE_PIECE, COTE_PIECE), false)
