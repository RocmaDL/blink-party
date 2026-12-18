class_name Interface
extends CanvasLayer
## Interface télé discrète : « Tour n / N » en haut à gauche, bannière « Au tour de … »,
## cartes joueurs en bas. Un seul message à la fois, qui disparaît seul.

const NUIT: Color = Color("0E1652")
const LAMPE: Color = Color("FFF3D6")
const RELEVE: Color = Color("1C2A86")
const TRAIT: Color = Color("6D78C8")

var cartes: CartesJoueurs
var _tour: Label
var _banniere: Panel
var _banniere_texte: Label
var _banniere_pastille: Panel
var _tween_banniere: Tween
var _message: Label
var _tween_message: Tween


func _ready() -> void:
	layer = 10
	var racine: Control = Control.new()
	racine.set_anchors_preset(Control.PRESET_FULL_RECT)
	racine.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(racine)
	# Tour n / N
	var panneau: Panel = Panel.new()
	panneau.position = Vector2(96, 54)
	panneau.size = Vector2(330, 72)
	panneau.add_theme_stylebox_override("panel", _style(RELEVE, TRAIT, 3, 32))
	racine.add_child(panneau)
	_tour = Label.new()
	_tour.add_theme_font_override("font", Polices.titre(700))
	_tour.add_theme_font_size_override("font_size", 38)
	_tour.add_theme_color_override("font_color", LAMPE)
	_tour.set_anchors_preset(Control.PRESET_FULL_RECT)
	_tour.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_tour.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	panneau.add_child(_tour)
	# bannière
	_banniere = Panel.new()
	_banniere.size = Vector2(760, 110)
	_banniere.position = Vector2((1920 - 760) * 0.5, -140)
	_banniere.add_theme_stylebox_override("panel", _style(NUIT, LAMPE, 4, 55))
	racine.add_child(_banniere)
	_banniere_pastille = Panel.new()
	_banniere_pastille.position = Vector2(18, 18)
	_banniere_pastille.size = Vector2(74, 74)
	_banniere.add_child(_banniere_pastille)
	_banniere_texte = Label.new()
	_banniere_texte.position = Vector2(110, 0)
	_banniere_texte.size = Vector2(630, 110)
	_banniere_texte.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	_banniere_texte.add_theme_font_override("font", Polices.titre(700))
	_banniere_texte.add_theme_font_size_override("font_size", 52)
	_banniere_texte.add_theme_color_override("font_color", LAMPE)
	_banniere_texte.clip_text = true
	_banniere_texte.text_overrun_behavior = TextServer.OVERRUN_TRIM_ELLIPSIS
	_banniere.add_child(_banniere_texte)
	# message court (près de l’action, au-dessus des cartes)
	_message = Label.new()
	_message.anchor_left = 0.0
	_message.anchor_right = 1.0
	_message.offset_left = 0.0
	_message.offset_right = 0.0
	_message.offset_top = 740.0
	_message.offset_bottom = 820.0
	_message.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_message.add_theme_font_override("font", Polices.texte(700))
	_message.add_theme_font_size_override("font_size", 44)
	_message.add_theme_color_override("font_color", LAMPE)
	_message.add_theme_color_override("font_outline_color", NUIT)
	_message.add_theme_constant_override("outline_size", 14)
	_message.modulate.a = 0.0
	racine.add_child(_message)
	cartes = CartesJoueurs.new()
	racine.add_child(cartes)


func afficher_tour(n: int, total: int) -> void:
	_tour.text = "Tour %d / %d" % [n, total]


## Bannière « Au tour de Léa » : glisse depuis le haut, reste, repart.
func annoncer(pseudo: String, couleur: Color, duree: float) -> void:
	_banniere_texte.text = "Au tour de %s" % pseudo
	_banniere_pastille.add_theme_stylebox_override("panel", _style(couleur, NUIT, 0, 37))
	if _tween_banniere != null and _tween_banniere.is_valid():
		_tween_banniere.kill()
	_banniere.position.y = -140
	_tween_banniere = create_tween()
	_tween_banniere.tween_property(_banniere, "position:y", 54.0, 0.3).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	_tween_banniere.tween_interval(maxf(duree - 0.6, 0.1))
	_tween_banniere.tween_property(_banniere, "position:y", -140.0, 0.3).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)


func message(texte: String, duree: float = 1.5) -> void:
	_message.text = texte
	if _tween_message != null and _tween_message.is_valid():
		_tween_message.kill()
	_tween_message = create_tween()
	_tween_message.tween_property(_message, "modulate:a", 1.0, 0.15)
	_tween_message.tween_interval(maxf(duree - 0.4, 0.1))
	_tween_message.tween_property(_message, "modulate:a", 0.0, 0.25)


func _style(fond: Color, bord: Color, epaisseur: int, rayon: int) -> StyleBoxFlat:
	var s: StyleBoxFlat = StyleBoxFlat.new()
	s.bg_color = fond
	s.border_color = bord
	s.set_border_width_all(epaisseur)
	s.set_corner_radius_all(rayon)
	return s
