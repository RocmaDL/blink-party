class_name Logo2D
extends Node2D
## Le logo empilé, dont le point du « i » est un vrai œil : il s’ouvre en grand, puis se pose sur le mot.
## `pose` : 0, l’œil est seul au centre, énorme ; 1, il est à sa place dans le logo.

const TAILLE: Vector2 = Vector2(475.88, 290.04)
const PLACE: Vector2 = Vector2(218.74, 62.56)
const ECHELLE_OEIL: float = 0.47
var oeil: Oeil2D
var lettres: Sprite2D
var grand: float = 3.6    # taille de l’œil seul, dans l’unité du logo


func _init() -> void:
	lettres = Sprite2D.new()
	lettres.texture = Oeil2D.svg("res://film/img/lettres.svg.txt", 4.0)
	lettres.scale = Vector2.ONE * 0.25
	lettres.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
	add_child(lettres)
	oeil = Oeil2D.new()
	add_child(oeil)
	regler(1.0, 1.0)


func regler(pose: float, texte: float) -> void:
	var chez_lui: Vector2 = PLACE - TAILLE * 0.5
	oeil.position = Vector2.ZERO.lerp(chez_lui, pose)
	oeil.scale = Vector2.ONE * lerpf(grand, ECHELLE_OEIL, pose)
	lettres.modulate.a = texte
	lettres.position.y = (1.0 - texte) * 26.0
