class_name NomsQuai
extends Control
## Les noms des joueurs au lobby, dessinés à l’écran comme ceux du plateau (`EtiquettesPions`) : même pastille, même corps
## de 36 px, nets à tous les niveaux de qualité. Un joueur en orbite a une seconde ligne.

const NUIT: Color = Color("0E1652")
const TAILLE: int = 36
const MARGE_TEXTE: float = 18.0
const HAUTEUR_LIGNE: float = 50.0
const HAUTEUR_DEUX_LIGNES: float = 90.0
const INTERLIGNE: float = 38.0
const RAYON: int = 25
const BORD: int = 3
const POINTE: Vector2 = Vector2(11.0, 11.0)    # demi-largeur et hauteur de la pointe vers la tête
const ECART: float = 4.0                       # de la pointe à la tête
const ORBITE: String = "en orbite"
## Les places sont à 247 px l’une de l’autre au plus serré : un nom plus large (douze « M ») rapetisse au lieu de
## déborder sur son voisin.
const LARGEUR_MAX: float = 244.0
## Entre la carte du QR code et la marge de sécurité de la télé ; la pastille glisse, sa pointe reste sur la tête.
const ZONE_X: Vector2 = Vector2(746.0, 1824.0)

var camera: Camera3D
## id -> { point (repère du monde), texte, couleur, orbite, echelle } : tenu à jour par `Quai`.
var noms: Dictionary = {}
## Dernier dessin, pour les tests : id -> Rect2 de la pastille, sans sa pointe.
var rects: Dictionary = {}
var _police: Font


func _ready() -> void:
	set_anchors_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	_police = Polices.texte(700)
	get_viewport().size_changed.connect(ranger)


func poser(id: String, point: Vector3, texte: String, couleur: Color, orbite: bool) -> void:
	var echelle: float = float((noms[id] as Dictionary)["echelle"]) if noms.has(id) else 1.0
	noms[id] = {"point": point, "texte": texte, "couleur": couleur, "orbite": orbite, "echelle": echelle}
	ranger()


func retirer(id: String) -> void:
	noms.erase(id)
	ranger()


## Le nom éclot quand le pion touche le sol.
func eclore(id: String) -> void:
	if not noms.has(id):
		return
	_regler_echelle(0.0, id)    # tout de suite : sans cela, le nom se montre entier le temps d’une image
	var t: Tween = create_tween()
	t.tween_method(_regler_echelle.bind(id), 0.0, 1.0, 0.32).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)


func _regler_echelle(e: float, id: String) -> void:
	if noms.has(id):
		(noms[id] as Dictionary)["echelle"] = maxf(e, 0.001)
		queue_redraw()


## Taille des lettres : 36 px, moins si le nom ne tient pas.
static func corps(texte: String, police: Font) -> int:
	var l: float = police.get_string_size(texte, HORIZONTAL_ALIGNMENT_LEFT, -1, TAILLE).x
	return mini(TAILLE, floori(float(TAILLE) * (LARGEUR_MAX - 2.0 * MARGE_TEXTE) / maxf(l, 1.0)))


static func largeur(texte: String, orbite: bool, police: Font) -> float:
	var l: float = police.get_string_size(texte, HORIZONTAL_ALIGNMENT_LEFT, -1, corps(texte, police)).x
	if orbite:
		l = maxf(l, police.get_string_size(ORBITE, HORIZONTAL_ALIGNMENT_LEFT, -1, TAILLE).x)
	return ceilf(l) + 2.0 * MARGE_TEXTE


func ranger() -> void:
	rects.clear()
	if camera == null or not camera.is_inside_tree() or _police == null:
		return
	for id: String in noms:
		var n: Dictionary = noms[id]
		var tete: Vector2 = camera.unproject_position(n["point"])
		var t: Vector2 = Vector2(largeur(str(n["texte"]), bool(n["orbite"]), _police), HAUTEUR_DEUX_LIGNES if bool(n["orbite"]) else HAUTEUR_LIGNE)
		n["tete"] = tete.x
		rects[id] = Rect2(clampf(tete.x - t.x * 0.5, ZONE_X.x, ZONE_X.y - t.x), tete.y - ECART - POINTE.y - t.y, t.x, t.y)
	queue_redraw()


func _draw() -> void:
	for id: String in rects:
		if not noms.has(id):
			continue
		var n: Dictionary = noms[id]
		var r: Rect2 = rects[id]
		var pied: Vector2 = Vector2(clampf(float(n["tete"]), r.position.x + RAYON, r.end.x - RAYON), r.end.y)
		var e: float = float(n["echelle"])
		draw_set_transform(pied * (1.0 - e), 0.0, Vector2.ONE * e)
		var couleur: Color = n["couleur"]
		draw_colored_polygon(PackedVector2Array([pied + Vector2(-POINTE.x - 4.0, -2.0), pied + Vector2(POINTE.x + 4.0, -2.0), pied + Vector2(0.0, POINTE.y + 3.0)]), NUIT)
		draw_style_box(_style(couleur), r)
		draw_colored_polygon(PackedVector2Array([pied + Vector2(-POINTE.x, -BORD - 1.0), pied + Vector2(POINTE.x, -BORD - 1.0), pied + Vector2(0.0, POINTE.y - 2.0)]), couleur)
		var milieu: Vector2 = r.get_center()
		var taille: int = corps(str(n["texte"]), _police)
		if bool(n["orbite"]):
			_ecrire(str(n["texte"]), milieu - Vector2(0.0, INTERLIGNE * 0.5), taille)
			_ecrire(ORBITE, milieu + Vector2(0.0, INTERLIGNE * 0.5), TAILLE)
		else:
			_ecrire(str(n["texte"]), milieu, taille)
	draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)


func _ecrire(texte: String, milieu: Vector2, taille: int) -> void:
	var l: float = _police.get_string_size(texte, HORIZONTAL_ALIGNMENT_LEFT, -1, taille).x
	var y: float = milieu.y + (_police.get_ascent(taille) - _police.get_descent(taille)) * 0.5
	draw_string(_police, Vector2(milieu.x - l * 0.5, y), texte, HORIZONTAL_ALIGNMENT_LEFT, -1, taille, NUIT)


func _style(fond: Color) -> StyleBoxFlat:
	var s: StyleBoxFlat = StyleBoxFlat.new()
	s.bg_color = fond
	s.border_color = NUIT
	s.set_border_width_all(BORD)
	s.set_corner_radius_all(RAYON)
	return s
