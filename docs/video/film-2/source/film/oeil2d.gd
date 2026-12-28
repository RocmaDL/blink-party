class_name Oeil2D
extends Node2D
## L’œil du logo, en 2D : `ouverture` de 0 (clin) à 1. Origine au centre de l’iris (60, 44 dans le dessin de 120 × 84).

var ouverture: float = 1.0:
	set(v):
		ouverture = v
		_ranger()
var _ouvert: Sprite2D
var _ferme: Sprite2D


func _init() -> void:
	_ouvert = _dessin("res://film/img/oeil.svg.txt", 44.0)
	_ferme = _dessin("res://film/img/oeil_ferme.svg.txt", 44.0)
	_ranger()


## Dessin vectoriel lu à l’échelle voulue, net même en très grand.
static func svg(chemin: String, echelle: float) -> ImageTexture:
	var im: Image = Image.new()
	im.load_svg_from_string(FileAccess.get_file_as_string(chemin), echelle)
	im.generate_mipmaps()
	return ImageTexture.create_from_image(im)


func _dessin(chemin: String, y: float) -> Sprite2D:
	var s: Sprite2D = Sprite2D.new()
	s.texture = svg(chemin, 15.0)
	s.centered = false
	s.offset = Vector2(-60.0, -y) * 15.0
	s.scale = Vector2.ONE / 15.0    # une unité = une unité du dessin d’origine
	s.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
	add_child(s)
	return s


func _ranger() -> void:
	_ouvert.visible = ouverture > 0.13
	_ferme.visible = not _ouvert.visible
	_ouvert.scale.y = maxf(ouverture, 0.13) / 15.0


## Ouverture d’un clin d’œil qui commence à `a` et dure `d`.
static func clin(x: float, a: float, d: float = 0.42) -> float:
	var k: float = (x - a) / d
	if k <= 0.0 or k >= 1.0:
		return 1.0
	if k < 0.3:
		return 1.0 - k / 0.3
	return 0.0 if k < 0.62 else (k - 0.62) / 0.38
