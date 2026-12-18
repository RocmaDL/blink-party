class_name SceneSpeciale
extends Node3D
## Base des scènes spéciales (achat du Blink, vol, Station) : 8 s au plus (`scene_max`).
## L’animateur appelle `jouer(plateau, params)` et attend la fin, puis libère la scène.

signal fini

var plateau: Plateau


func jouer(p: Plateau, _params: Dictionary) -> void:
	plateau = p


func _attendre(s: float) -> void:
	await get_tree().create_timer(s).timeout


func _pion_pos(id: String) -> Vector3:
	var pion: Pion = plateau.pions.get(id) as Pion
	return pion.position if pion != null else Vector3.ZERO


func _sprite(chemin: String, taille_m: float, pos: Vector3) -> Sprite3D:
	var s: Sprite3D = Sprite3D.new()
	s.texture = load(chemin)
	s.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	s.pixel_size = taille_m / maxf(float(s.texture.get_width()), 1.0)
	s.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
	s.shaded = false
	s.no_depth_test = true
	s.render_priority = 4
	s.position = pos
	add_child(s)
	return s


func _label(texte: String, taille: int, couleur: Color, pos: Vector3, contour: Color = Color("0E1652")) -> Label3D:
	var l: Label3D = Label3D.new()
	l.text = texte
	l.font = Polices.titre(800)
	l.font_size = taille
	l.pixel_size = 0.0056
	l.outline_size = 34
	l.outline_modulate = contour
	l.modulate = couleur
	l.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	l.no_depth_test = true
	l.render_priority = 7
	l.position = pos
	add_child(l)
	return l
