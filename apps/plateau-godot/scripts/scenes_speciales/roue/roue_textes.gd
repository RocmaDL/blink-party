class_name RoueTextes
extends Control
## Les textes de la roue : la question pendant qu’elle tourne, puis le jeu tiré sur une carte à sa couleur. Tout est à gauche, la
## roue et le personnage gardent la droite.

const CONSIGNE: String = "Tout le monde joue. Garde ton téléphone en main."
const LARGEUR: float = 940.0
## Le numéro du Clin d’œil : une pastille à cheval sur l’arc de la carte.
const TAILLE_NUMERO: int = 44
const HAUTEUR_NUMERO: float = 68.0
const CHEVAUCHE: float = 24.0

var _numero: Label
var _cadre: CadreTexte
var _question: String = Recit.typo("Quel mini-jeu ?")
var _nom: String = ""
var _teinte: Color = Charte.PAPIER
var _montre: String = ""


func _init() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	set_anchors_preset(Control.PRESET_FULL_RECT)
	_cadre = CadreTexte.new()
	_cadre.lignes_titre = 2
	_cadre.lignes_corps = 2
	_cadre.ecart = 10.0
	add_child(_cadre)
	_numero = Label.new()
	_numero.add_theme_font_override("font", Polices.titre())
	_numero.add_theme_font_size_override("font_size", TAILLE_NUMERO)
	_numero.add_theme_color_override("font_color", Charte.PAPIER)
	_numero.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_numero.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	_numero.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var fond: StyleBoxFlat = StyleBoxFlat.new()
	fond.bg_color = Charte.ENCRE
	fond.set_corner_radius_all(ceili(HAUTEUR_NUMERO * 0.5))
	_numero.add_theme_stylebox_override("normal", fond)
	add_child(_numero)


func preparer(numero: int, nom: String, teinte: Color) -> void:
	_teinte = teinte
	_nom = nom
	_numero.text = Recit.typo("Clin d’œil n° %d" % numero)
	_numero.size = Vector2(ceilf(Charte.large(_numero.text, Polices.titre(), TAILLE_NUMERO)) + 60.0, HAUTEUR_NUMERO)


## `question` et `reponse` : de 0 (absente) à 1 (posée). La carte s’ouvre comme une paupière.
func regler(question: float, reponse: float) -> void:
	var quoi: String = "reponse" if reponse > 0.0 else "question" if question > 0.0 else ""
	if quoi != _montre:
		_montre = quoi
		_ecrire(quoi == "reponse")
	var part: float = reponse if quoi == "reponse" else question
	visible = quoi != ""
	modulate.a = clampf(part * 2.5, 0.0, 1.0)
	var ouvert: float = Tween.interpolate_value(0.08, 0.92, clampf(part, 0.0, 1.0), 1.0, Tween.TRANS_BACK, Tween.EASE_OUT)
	scale.y = ouvert
	position.y = rect().get_center().y * (1.0 - ouvert)


func rect() -> Rect2:
	return _cadre.get_rect().merge(_numero.get_rect())


func _ecrire(reponse: bool) -> void:
	_cadre.marge = Vector2(56, 44) if reponse else Vector2(56, 36)
	_cadre.taille_titre = 148 if reponse else 100
	_cadre.taille_corps = 50
	_cadre.largeur_max = LARGEUR if reponse else 800.0
	_cadre.habiller(_teinte if reponse else Charte.PAPIER)
	_cadre.ecrire(_nom if reponse else _question, CONSIGNE if reponse else "")
	var haut: float = get_viewport_rect().size.y if is_inside_tree() else ZoneEcran.TAILLE_REF.y
	var total: float = _cadre.size.y + HAUTEUR_NUMERO - CHEVAUCHE
	var y: float = (haut - total) * 0.5 if reponse else ZoneEcran.MARGE_HAUT
	_cadre.position = Vector2(ZoneEcran.MARGE_X, y + HAUTEUR_NUMERO - CHEVAUCHE)
	_numero.position = Vector2(_cadre.position.x + (_cadre.size.x - _numero.size.x) * 0.5, y)
