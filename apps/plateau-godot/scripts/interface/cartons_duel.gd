class_name CartonsDuel
extends Control
## Sous chaque duelliste : son nom à sa couleur, puis où il en est (« lance ton dé », « prêt »), et enfin la valeur de son dé.
## Le gagnant garde sa lumière, l’autre pâlit.

const NUIT: Color = Color("0E1652")
const LAMPE: Color = Color("FFF3D6")
const BRUME: Color = Color("B9C2F0")
const TAILLE_NOM: int = 40
const TAILLE_ETAT: int = 36
const HAUTEUR_NOM: float = 56.0
const HAUTEUR_ETAT: float = 52.0
const MARGE: float = 22.0

var plateau: Plateau
## { pion, pseudo, couleur, etat, force } de gauche à droite.
var cartons: Array[Dictionary] = []
var _police: Font = Polices.texte(700)


func _init() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	set_anchors_preset(Control.PRESET_FULL_RECT)


func _process(_delta: float) -> void:
	queue_redraw()


## Rectangle du carton `i`, sous les pieds du pion, dans l’écran. Les deux ne se touchent jamais.
func rects() -> Array[Rect2]:
	var res: Array[Rect2] = []
	if plateau == null or plateau.camera == null:
		return res
	for c: Dictionary in cartons:
		var pion: Pion = c["pion"]
		if not is_instance_valid(pion):
			continue
		var pied: Vector2 = plateau.camera.unproject_position(pion.global_position)
		var l: float = maxf(_large(str(c["pseudo"]), TAILLE_NOM), _large(str(c["etat"]), TAILLE_ETAT)) + 2.0 * MARGE
		res.append(Rect2(pied + Vector2(-l * 0.5, 34.0), Vector2(l, HAUTEUR_NOM + HAUTEUR_ETAT)))
	if res.size() == 2 and res[0].end.x + 16.0 > res[1].position.x:
		var chevauche: float = (res[0].end.x + 16.0 - res[1].position.x) * 0.5
		res[0].position.x -= chevauche
		res[1].position.x += chevauche
	return res


func _large(t: String, taille: int) -> float:
	return _police.get_string_size(t, HORIZONTAL_ALIGNMENT_LEFT, -1, taille).x


func _draw() -> void:
	var places: Array[Rect2] = rects()
	for i: int in range(places.size()):
		var c: Dictionary = cartons[i]
		var r: Rect2 = places[i]
		var force: float = float(c["force"])
		var fond: StyleBoxFlat = PanneauAttraction._style(Color(NUIT, 0.96), Color(c["couleur"] as Color, force), 5, 24)
		draw_style_box(fond, r)
		var nom: StyleBoxFlat = PanneauAttraction._style(Color(c["couleur"] as Color, force), Color(c["couleur"] as Color, force), 0, 20)
		draw_style_box(nom, Rect2(r.position + Vector2(5, 5), Vector2(r.size.x - 10.0, HAUTEUR_NOM - 5.0)))
		_au_milieu(str(c["pseudo"]), Rect2(r.position, Vector2(r.size.x, HAUTEUR_NOM + 5.0)), TAILLE_NOM, NUIT)
		_au_milieu(str(c["etat"]), Rect2(r.position + Vector2(0, HAUTEUR_NOM), Vector2(r.size.x, HAUTEUR_ETAT)), TAILLE_ETAT, Color(LAMPE if force >= 1.0 else BRUME, 1.0))


func _au_milieu(t: String, r: Rect2, taille: int, couleur: Color) -> void:
	var y: float = r.get_center().y + (_police.get_ascent(taille) - _police.get_descent(taille)) * 0.5
	draw_string(_police, Vector2(r.get_center().x - _large(t, taille) * 0.5, y), t, HORIZONTAL_ALIGNMENT_LEFT, -1, taille, couleur)
