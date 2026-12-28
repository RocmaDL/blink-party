class_name EcranTele
extends SubViewport
## Ce que montre la télé du salon : une image 2D de 1920 × 1080, posée sur la dalle.

var fond: ColorRect
var logo: Logo2D
var image: TextureRect
var dessin: Node2D


func _init() -> void:
	size = Vector2i(1920, 1080)
	render_target_update_mode = SubViewport.UPDATE_ALWAYS
	disable_3d = true
	fond = ColorRect.new()
	fond.size = Vector2(1920, 1080)
	fond.color = Color("14206E")
	add_child(fond)
	image = TextureRect.new()
	image.size = Vector2(1920, 1080)
	image.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	image.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	image.visible = false
	add_child(image)
	logo = Logo2D.new()
	logo.position = Vector2(960, 540)
	logo.scale = Vector2.ONE * 2.95
	add_child(logo)
