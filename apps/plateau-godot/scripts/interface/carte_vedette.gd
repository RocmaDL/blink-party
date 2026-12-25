class_name CarteVedette
extends Control
## La carte de celui dont on parle, en bas à gauche : son astre sur sa couleur, son nom, et ce qui lui arrive.
## « Qui joue, que se passe-t-il, pourquoi ? » se lit à un seul endroit. Quand la phrase ne parle de personne
## (« Le Blink s’envole vers le Port. »), la carte n’a que son texte.
## Le bas de la carte est fixe ; elle s’élargit et monte selon la phrase, mesurée par `CadreTexte.mesurer`.

const NUIT: Color = Color("0E1652")
const LAMPE: Color = Color("FFF3D6")
const ARGENT: Color = Color("DCE3FF")
const HAUTEUR: float = 160.0
const COTE_BLOC: float = 160.0
const COTE_ASTRE: float = 136.0
const RAYON: int = 32
const LISERE: float = 5.0
const MARGE: Vector2 = Vector2(32, 18)
const MARGE_DROITE: float = 44.0
const LARGEUR_TEXTE_MIN: float = 380.0
const LARGEUR_TEXTE_MAX: float = 980.0
const TAILLE_NOM: int = 52
const TAILLE_PHRASE: int = 44
const TAILLE_CONTEXTE: int = 36
const ECART_CONTEXTE: float = 24.0
## Part de la largeur actuelle sous laquelle la carte se resserre.
const RETRECIR_SOUS: float = 0.85

## Ce qui est écrit en ce moment (tests).
var nom: Label
var contexte: Label
var phrase: Label
var _fond: Panel
var _bloc: Panel
var _astre: TextureRect
var _joueur: String = ""
var _large: float = 0.0
var _visible_voulue: bool = false
var _tween: Tween


func _init() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	_fond = _panneau()
	_bloc = _panneau()
	_astre = TextureRect.new()
	_astre.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_astre.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	_astre.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_astre)
	nom = _label(Polices.titre(700), TAILLE_NOM)
	contexte = _label(Polices.texte(700), TAILLE_CONTEXTE)
	contexte.add_theme_color_override("font_color", ARGENT)
	phrase = _label(Polices.texte(700), TAILLE_PHRASE)
	modulate.a = 0.0


## Sépare une phrase du récit pour une carte qui porte déjà le nom : [contexte, reste].
## « Léa lance le dé. » : ["", "lance le dé"]. « Case bleue : Léa gagne 4 pièces. » : ["Case bleue", "gagne 4 pièces"].
## Une phrase où le nom arrive plus loin reste entière.
static func decouper(texte: String, pseudo: String) -> PackedStringArray:
	var tete: String = ""
	var corps: String = texte
	var deux_points: int = texte.find("\u00A0: " + pseudo + " ")
	if pseudo == "":
		return PackedStringArray(["", texte])
	if deux_points > 0:
		tete = texte.left(deux_points)
		corps = texte.substr(deux_points + 3)
	if not corps.begins_with(pseudo + " "):
		return PackedStringArray(["", texte])
	corps = corps.substr(pseudo.length() + 1)
	if corps.ends_with(".") and not corps.ends_with("…"):
		corps = corps.left(-1)
	return PackedStringArray([tete, corps])


## `pseudo` vide : une phrase qui ne parle de personne.
func montrer(pseudo: String, couleur: Color, picto: Texture2D, texte: String) -> void:
	var change: bool = pseudo != _joueur
	var parts: PackedStringArray = decouper(texte, pseudo)
	if change:
		_joueur = pseudo
		_large = 0.0    # pendant le tour d’un joueur, elle ne se resserre qu’après une phrase bien plus longue
	_ecrire(pseudo, couleur, picto, parts)
	if change or not _visible_voulue:
		_entrer()
	else:
		_tuer()
		modulate.a = 1.0
		position.x = ZoneEcran.MARGE_X
		phrase.modulate.a = 0.0
		_tween = create_tween()
		_tween.tween_property(phrase, "modulate:a", 1.0, 0.18)
	_visible_voulue = true


func cacher() -> void:
	_visible_voulue = false
	_tuer()
	_tween = create_tween()
	_tween.tween_property(self, "modulate:a", 0.0, 0.18)


## Un titre de scène parle : la carte se retire tout de suite, `revenir` la remet.
func s_effacer() -> void:
	_tuer()
	modulate.a = 0.0


func revenir() -> void:
	if _visible_voulue:
		_entrer()


func rect() -> Rect2:
	return Rect2(position, size) if modulate.a > 0.01 else Rect2()


func _entrer() -> void:
	_tuer()
	phrase.modulate.a = 1.0
	modulate.a = 0.0
	position.x = ZoneEcran.MARGE_X - 48.0
	_tween = create_tween().set_parallel(true)
	_tween.tween_property(self, "modulate:a", 1.0, 0.18)
	_tween.tween_property(self, "position:x", ZoneEcran.MARGE_X, 0.35).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)


func _ecrire(pseudo: String, couleur: Color, picto: Texture2D, parts: PackedStringArray) -> void:
	var a_nom: bool = pseudo != ""
	var gauche: float = (COTE_BLOC if a_nom else 0.0) + MARGE.x
	nom.visible = a_nom
	contexte.visible = a_nom and parts[0] != ""
	phrase.visible = parts[1] != ""
	var haut_nom: float = 0.0
	var l_nom: float = 0.0
	if a_nom:
		nom.text = pseudo
		nom.add_theme_color_override("font_color", couleur)
		nom.size = _mesure(nom, TAILLE_NOM)
		haut_nom = nom.size.y
		l_nom = nom.size.x
		if contexte.visible:
			contexte.text = parts[0]
			contexte.size = _mesure(contexte, TAILLE_CONTEXTE)
			l_nom += ECART_CONTEXTE + contexte.size.x
	var haut_phrase: float = 0.0
	if phrase.visible:
		var m: Dictionary = CadreTexte.mesurer(parts[1], phrase.get_theme_font("font"), TAILLE_PHRASE, LARGEUR_TEXTE_MAX, 2)
		phrase.add_theme_font_size_override("font_size", int(m["taille"]))
		phrase.text = "\n".join(m["lignes"] as PackedStringArray)
		phrase.size = m["boite"]
		haut_phrase = phrase.size.y
	# la carte ne respire pas à chaque phrase, mais elle ne reste pas grande ouverte après une longue
	var besoin: float = maxf(LARGEUR_TEXTE_MIN if a_nom else 0.0, maxf(l_nom, phrase.size.x if phrase.visible else 0.0))
	if besoin > _large or besoin < _large * RETRECIR_SOUS:
		_large = besoin
	var haut: float = maxf(HAUTEUR if a_nom else 0.0, haut_nom + haut_phrase + 2.0 * MARGE.y)
	size = Vector2(gauche + _large + MARGE_DROITE, haut)
	position.y = (get_viewport_rect().size.y if is_inside_tree() else ZoneEcran.TAILLE_REF.y) - ZoneEcran.MARGE_BAS - haut
	var y: float = (haut - haut_nom - haut_phrase) * 0.5
	nom.position = Vector2(gauche, y)
	# même ligne de base que le nom
	var police_nom: Font = nom.get_theme_font("font")
	var police_ctx: Font = contexte.get_theme_font("font")
	contexte.position = Vector2(gauche + nom.size.x + ECART_CONTEXTE, y + police_nom.get_ascent(TAILLE_NOM) - police_ctx.get_ascent(TAILLE_CONTEXTE))
	phrase.position = Vector2(gauche, y + haut_nom)
	_fond.size = size
	_fond.add_theme_stylebox_override("panel", _style(NUIT, RAYON + int(LISERE), LISERE, false))
	_bloc.visible = a_nom
	_astre.visible = a_nom
	_bloc.size = Vector2(COTE_BLOC, haut)
	_bloc.add_theme_stylebox_override("panel", _style(couleur, RAYON, 0.0, true))
	_astre.texture = picto
	_astre.size = Vector2(COTE_ASTRE, COTE_ASTRE)
	_astre.position = (_bloc.size - _astre.size) * 0.5


func _mesure(l: Label, taille: int) -> Vector2:
	var police: Font = l.get_theme_font("font")
	return Vector2(ceilf(police.get_string_size(l.text, HORIZONTAL_ALIGNMENT_LEFT, -1, taille).x) + 2.0, ceilf(police.get_height(taille)))


func _panneau() -> Panel:
	var p: Panel = Panel.new()
	p.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(p)
	return p


func _label(police: Font, taille: int) -> Label:
	var l: Label = Label.new()
	l.add_theme_font_override("font", police)
	l.add_theme_font_size_override("font_size", taille)
	l.add_theme_color_override("font_color", LAMPE)
	l.add_theme_constant_override("line_spacing", 0)
	l.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(l)
	return l


func _style(fond: Color, rayon: int, debord: float, a_gauche: bool) -> StyleBoxFlat:
	var s: StyleBoxFlat = StyleBoxFlat.new()
	s.bg_color = fond
	s.set_corner_radius_all(rayon)
	if a_gauche:
		s.corner_radius_top_right = 0
		s.corner_radius_bottom_right = 0
	s.set_expand_margin_all(debord)
	return s


func _tuer() -> void:
	if _tween != null and _tween.is_valid():
		_tween.kill()
