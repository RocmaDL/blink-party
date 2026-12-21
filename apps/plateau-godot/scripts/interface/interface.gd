class_name Interface
extends CanvasLayer
## Interface télé : « Tour n / N » en haut à gauche, bannière « Au tour de … », message
## court, titres de scène et cartes joueurs en bas. Tailles à 1920 × 1080 : texte courant
## 44 px au moins, bannières 72 px au moins. Un seul message à la fois, qui disparaît seul.

const NUIT: Color = Color("0E1652")
const LAMPE: Color = Color("FFF3D6")
const RELEVE: Color = Color("1C2A86")
const TRAIT: Color = Color("6D78C8")
const TAILLE_BANNIERE: int = 72
const TAILLE_TEXTE: int = 48

var cartes: CartesJoueurs
var _racine: Control
var _tour: Label
var _tour_panneau: Panel
var _banniere: Panel
var _banniere_texte: Label
var _banniere_pastille: Panel
var _tween_banniere: Tween
var _message: Label
var _tween_message: Tween
var _scene: Panel
var _scene_titre: Label
var _scene_sous: Label
var _tween_scene: Tween


func _ready() -> void:
	layer = 10
	_racine = Control.new()
	_racine.set_anchors_preset(Control.PRESET_FULL_RECT)
	_racine.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_racine)
	# Tour n / N
	_tour_panneau = Panel.new()
	_tour_panneau.position = Vector2(40, 36)
	_tour_panneau.size = Vector2(560, 112)
	_tour_panneau.add_theme_stylebox_override("panel", _style(RELEVE, TRAIT, 3, 40))
	_racine.add_child(_tour_panneau)
	_tour = Label.new()
	_tour.add_theme_font_override("font", Polices.titre(700))
	_tour.add_theme_font_size_override("font_size", TAILLE_BANNIERE)
	_tour.add_theme_color_override("font_color", LAMPE)
	_tour.set_anchors_preset(Control.PRESET_FULL_RECT)
	_tour.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_tour.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	_tour_panneau.add_child(_tour)
	# bannière « Au tour de … »
	_banniere = Panel.new()
	_banniere.size = Vector2(1000, 124)
	_banniere.position = Vector2(640, -170)
	_banniere.add_theme_stylebox_override("panel", _style(NUIT, LAMPE, 5, 62))
	_racine.add_child(_banniere)
	_banniere_pastille = Panel.new()
	_banniere_pastille.position = Vector2(20, 20)
	_banniere_pastille.size = Vector2(84, 84)
	_banniere.add_child(_banniere_pastille)
	_banniere_texte = Label.new()
	_banniere_texte.position = Vector2(124, 0)
	_banniere_texte.size = Vector2(860, 124)
	_banniere_texte.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	_banniere_texte.add_theme_font_override("font", Polices.titre(700))
	_banniere_texte.add_theme_font_size_override("font_size", TAILLE_BANNIERE)
	_banniere_texte.add_theme_color_override("font_color", LAMPE)
	_banniere.add_child(_banniere_texte)
	# message court (près de l’action, au-dessus des cartes)
	_message = Label.new()
	_message.anchor_left = 0.0
	_message.anchor_right = 1.0
	_message.offset_left = 0.0
	_message.offset_right = 0.0
	_message.offset_top = 700.0
	_message.offset_bottom = 790.0
	_message.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_message.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	_message.add_theme_font_override("font", Polices.texte(800))
	_message.add_theme_font_size_override("font_size", TAILLE_TEXTE)
	_message.add_theme_color_override("font_color", LAMPE)
	_message.add_theme_color_override("font_outline_color", NUIT)
	_message.add_theme_constant_override("outline_size", 16)
	_message.modulate.a = 0.0
	_racine.add_child(_message)
	# titre de scène : grand panneau au centre (chaos, ordre de passage, vol…)
	_scene = Panel.new()
	_scene.size = Vector2(1240, 250)
	_scene.position = Vector2(340, 150)
	_scene.modulate.a = 0.0
	_scene.pivot_offset = _scene.size * 0.5
	_scene.add_theme_stylebox_override("panel", _style(NUIT, LAMPE, 6, 60))
	_racine.add_child(_scene)
	_scene_titre = Label.new()
	_scene_titre.position = Vector2(30, 20)
	_scene_titre.size = Vector2(1180, 110)
	_scene_titre.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_scene_titre.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	_scene_titre.add_theme_font_override("font", Polices.titre(800))
	_scene_titre.add_theme_font_size_override("font_size", TAILLE_BANNIERE)
	_scene_titre.add_theme_color_override("font_color", LAMPE)
	_scene.add_child(_scene_titre)
	_scene_sous = Label.new()
	_scene_sous.position = Vector2(40, 132)
	_scene_sous.size = Vector2(1160, 100)
	_scene_sous.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_scene_sous.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	_scene_sous.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_scene_sous.add_theme_font_override("font", Polices.texte(700))
	_scene_sous.add_theme_font_size_override("font_size", TAILLE_TEXTE)
	_scene_sous.add_theme_color_override("font_color", LAMPE)
	_scene.add_child(_scene_sous)
	cartes = CartesJoueurs.new()
	_racine.add_child(cartes)


func afficher_tour(n: int, total: int) -> void:
	_tour.text = "Tour %d / %d" % [maxi(n, 1), total]
	var l: float = Polices.titre(700).get_string_size(_tour.text, HORIZONTAL_ALIGNMENT_LEFT, -1, TAILLE_BANNIERE).x
	_tour_panneau.size.x = l + 80.0


func _gauche_banniere() -> float:
	return _tour_panneau.position.x + _tour_panneau.size.x + 30.0


## Bannière « Au tour de Léa » : glisse depuis le haut, reste, repart.
func annoncer(pseudo: String, couleur: Color, duree: float) -> void:
	var nom: String = pseudo if pseudo.length() <= 14 else pseudo.substr(0, 13) + "…"
	_banniere_texte.text = "Au tour de %s" % nom
	_banniere_pastille.add_theme_stylebox_override("panel", _style(couleur, NUIT, 0, 42))
	var l: float = Polices.titre(700).get_string_size(_banniere_texte.text, HORIZONTAL_ALIGNMENT_LEFT, -1, TAILLE_BANNIERE).x
	_banniere.size.x = l + 124.0 + 44.0
	_banniere_texte.size.x = l + 30.0
	var x: float = maxf((1920.0 - _banniere.size.x) * 0.5, _gauche_banniere())
	_banniere.position.x = x
	if _tween_banniere != null and _tween_banniere.is_valid():
		_tween_banniere.kill()
	_banniere.position.y = -170
	_tween_banniere = create_tween()
	_tween_banniere.tween_property(_banniere, "position:y", 36.0, 0.3).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	_tween_banniere.tween_interval(maxf(duree - 0.6, 0.1))
	_tween_banniere.tween_property(_banniere, "position:y", -170.0, 0.3).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)


func message(texte: String, duree: float = 1.5) -> void:
	_message.text = texte
	if _tween_message != null and _tween_message.is_valid():
		_tween_message.kill()
	_tween_message = create_tween()
	_tween_message.tween_property(_message, "modulate:a", 1.0, 0.15)
	_tween_message.tween_interval(maxf(duree - 0.4, 0.1))
	_tween_message.tween_property(_message, "modulate:a", 0.0, 0.25)


## Grand titre au centre haut (chaos, ordre de passage…), avec un sous-titre facultatif.
func titre_scene(titre: String, sous: String, couleur: Color, duree: float) -> void:
	_scene_titre.text = titre
	_scene_sous.text = sous
	_scene.add_theme_stylebox_override("panel", _style(NUIT, couleur, 7, 60))
	_scene_titre.add_theme_color_override("font_color", couleur)
	_scene.size.y = 250.0 if sous != "" else 160.0
	_scene_titre.position.y = 20.0
	_scene_sous.visible = sous != ""
	_scene.pivot_offset = _scene.size * 0.5
	if _tween_scene != null and _tween_scene.is_valid():
		_tween_scene.kill()
	_scene.scale = Vector2(0.85, 0.85)
	_tween_scene = create_tween()
	_tween_scene.set_parallel(true)
	_tween_scene.tween_property(_scene, "modulate:a", 1.0, 0.2)
	_tween_scene.tween_property(_scene, "scale", Vector2.ONE, 0.3).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	_tween_scene.chain().tween_interval(maxf(duree - 0.5, 0.1))
	# chain() : sans lui, le fondu de sortie partait en même temps que la pause (titre visible une demi-seconde)
	_tween_scene.chain().tween_property(_scene, "modulate:a", 0.0, 0.3)


func cacher_titre_scene() -> void:
	if _tween_scene != null and _tween_scene.is_valid():
		_tween_scene.kill()
	_scene.modulate.a = 0.0


func ajouter(noeud: Control) -> void:
	_racine.add_child(noeud)


func _style(fond: Color, bord: Color, epaisseur: int, rayon: int) -> StyleBoxFlat:
	var s: StyleBoxFlat = StyleBoxFlat.new()
	s.bg_color = fond
	s.border_color = bord
	s.set_border_width_all(epaisseur)
	s.set_corner_radius_all(rayon)
	return s
