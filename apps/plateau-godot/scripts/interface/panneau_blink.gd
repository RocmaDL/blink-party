class_name PanneauBlink
extends Control
## « 20. Léa achète ? », à droite du gros plan : l’œil du Blink qui s’ouvre, son prix en énorme, la question. En promotion, l’ancien prix
## est barré à côté du nouveau. Ce que le joueur a en poche se lit sur sa ligne allumée, dans la colonne.

const LARGEUR: float = 620.0
const HAUTEUR: float = 560.0
## L’œil dépasse de la carte, en haut.
const OEIL: Vector2 = Vector2(300.0, 212.0)
const TETE: float = 96.0
const MILIEU_PRIX: float = 306.0
const MILIEU_QUESTION: float = 466.0
const TAILLE_PRIX: int = 200
const TAILLE_PROMO: int = 168
const TAILLE_ANCIEN: int = 88
const ATTENTE: float = 0.25    # la caméra arrive d’abord

var prix: int = 0
## Prix de la table quand une promotion le baisse, sinon 0.
var plein: int = 0
var question: String = ""
var _chiffres: Font = Polices.titre()
var _piece: Texture2D = Charte.image(Charte.PIECE)
var _oeil: PionVivant = PionVivant.new()
var _jaillit: float = 0.0    # le prix


func _init() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	size = Vector2(LARGEUR, HAUTEUR)
	_oeil.size = OEIL
	_oeil.position = Vector2((LARGEUR - OEIL.x) * 0.5, 0.0)
	_oeil.montrer(Charte.image(Charte.OEIL))
	add_child(_oeil)


## La carte s’ouvre, l’œil saute dedans, le prix jaillit.
func _ready() -> void:
	pivot_offset = size * 0.5
	scale = Vector2(1.0, 0.08)
	var t: Tween = create_tween().set_parallel(true)
	t.tween_property(self, "scale", Vector2.ONE, 0.5).set_delay(ATTENTE).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	t.tween_property(self, "_jaillit", 1.0, 0.8).set_delay(ATTENTE + 0.3).set_custom_interpolator(Charte.ressort)
	_oeil.sauter(1.6, ATTENTE + 0.2)


func montrer(combien: int, pseudo: String, _pieces: int, prix_table: int = 0) -> void:
	prix = combien
	plein = prix_table if prix_table > combien else 0
	question = Recit.typo("%s achète ?" % pseudo)
	queue_redraw()


func _process(_delta: float) -> void:
	if _jaillit != 1.0:
		queue_redraw()


func _draw() -> void:
	Charte.carte(self, Rect2(0.0, TETE, size.x, size.y - TETE), Charte.PAPIER, Charte.PANNEAU)
	var taille: int = TAILLE_PROMO if plein > 0 else TAILLE_PRIX
	var cote: float = taille * 0.66
	var ancien: float = Charte.large(str(plein), _chiffres, TAILLE_ANCIEN) + 40.0 if plein > 0 else 0.0
	var x: float = (size.x - cote - 22.0 - Charte.large(str(prix), _chiffres, taille) - ancien) * 0.5
	draw_set_transform(Vector2(0.0, MILIEU_PRIX * (1.0 - _jaillit)), 0.0, Vector2(1.0, _jaillit))
	draw_texture_rect(_piece, Rect2(x, MILIEU_PRIX - cote * 0.5, cote, cote), false)
	Charte.ecrire(self, str(prix), Vector2(x + cote + 22.0, MILIEU_PRIX), _chiffres, taille)
	if plein > 0:
		var a: Vector2 = Vector2(size.x - x - ancien + 40.0, MILIEU_PRIX + 14.0)
		Charte.ecrire(self, str(plein), a, _chiffres, TAILLE_ANCIEN, Charte.ENCRE_DOUCE)
		draw_line(a + Vector2(-10.0, 26.0), a + Vector2(ancien - 30.0, -26.0), Charte.ENCRE, 9.0, true)
	draw_set_transform(Vector2.ZERO)
	var q: Array = Charte.titre_pour(question, 72, size.x - 72.0)
	Charte.ecrire(self, question, Vector2(size.x * 0.5, MILIEU_QUESTION), q[0], q[1], Charte.ENCRE, 0.5)
