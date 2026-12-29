class_name PanneauBlink
extends Control
## « Un Blink, 20 pièces. Achète ? », à droite du gros plan : le prix en très grand, puis la bourse du joueur.

const NUIT: Color = Color("0E1652")
const LAMPE: Color = Color("FFF3D6")
const BRUME: Color = Color("B9C2F0")
const ARGENT: Color = Color("DCE3FF")
const JAUNE: Color = Color("FFD23F")
const LARGEUR: float = 560.0
const HAUTEUR: float = 500.0
## Place de « au lieu de 20 », sous le prix.
const DECALAGE: float = 56.0
const IMAGE_PIECE: Texture2D = preload("res://assets/pictos/piece.svg")
const IMAGE_BLINK: Texture2D = preload("res://assets/pictos/blink-ouvert.svg")

var prix: int = 0
## Prix de la table quand une promotion le baisse, sinon 0.
var plein: int = 0
var question: String = ""
var bourse: String = ""
var _titre: Font = Polices.titre(800)
var _texte: Font = Polices.texte(700)


func _init() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	size = Vector2(LARGEUR, HAUTEUR)


func montrer(combien: int, pseudo: String, pieces: int, prix_table: int = 0) -> void:
	prix = combien
	plein = prix_table if prix_table > combien else 0
	size.y = HAUTEUR + (DECALAGE if plein > 0 else 0.0)
	question = Recit.typo("%s achète ?" % pseudo)
	bourse = "Dans sa bourse\u00A0: %d" % pieces
	queue_redraw()


func _draw() -> void:
	var s: StyleBoxFlat = StyleBoxFlat.new()
	s.bg_color = NUIT
	s.border_color = JAUNE
	s.set_border_width_all(6)
	s.set_corner_radius_all(36)
	draw_style_box(s, Rect2(Vector2.ZERO, size))
	draw_texture_rect(IMAGE_BLINK, Rect2(size.x * 0.5 - 84.0, 34.0, 168.0, 119.0), false)
	var l: float = _titre.get_string_size(str(prix), HORIZONTAL_ALIGNMENT_LEFT, -1, 136).x
	var x: float = (size.x - l - 118.0) * 0.5
	draw_texture_rect(IMAGE_PIECE, Rect2(x, 188.0, 100.0, 100.0), false)
	_ecrire(str(prix), Vector2(x + 118.0 + l * 0.5, 238.0), _titre, 136, ARGENT)
	var bas: float = DECALAGE if plein > 0 else 0.0
	if plein > 0:
		_ecrire("au lieu de %d" % plein, Vector2(size.x * 0.5, 330.0), _texte, 40, BRUME)
	_ecrire(question, Vector2(size.x * 0.5, 366.0 + bas), _titre, 64, LAMPE)
	_ecrire(bourse, Vector2(size.x * 0.5, 440.0 + bas), _texte, 40, BRUME)


## Centré sur `c` ; un pseudo trop long se fait plus petit.
func _ecrire(t: String, c: Vector2, police: Font, voulue: int, couleur: Color) -> void:
	var taille: int = voulue
	while taille > CadreTexte.TAILLE_MIN and police.get_string_size(t, HORIZONTAL_ALIGNMENT_LEFT, -1, taille).x > size.x - 48.0:
		taille -= 2
	var l: float = police.get_string_size(t, HORIZONTAL_ALIGNMENT_LEFT, -1, taille).x
	draw_string(police, Vector2(c.x - l * 0.5, c.y + (police.get_ascent(taille) - police.get_descent(taille)) * 0.5), t, HORIZONTAL_ALIGNMENT_LEFT, -1, taille, couleur)
