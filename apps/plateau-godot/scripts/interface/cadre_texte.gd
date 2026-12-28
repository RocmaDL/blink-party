class_name CadreTexte
extends Panel
## Panneau dont la taille suit le texte : il mesure la phrase, la coupe en lignes, réduit la police s’il le faut,
## puis prend exactement la place nécessaire. Un texte ne peut donc pas sortir de son cadre.
## Deux zones : un titre facultatif (Unbounded) et un corps facultatif (Atkinson), plus une image à gauche.

const NUIT: Color = Color("0E1652")
const LAMPE: Color = Color("FFF3D6")
## DESIGN.md : aucun texte de la télé sous 36 px.
const TAILLE_MIN: int = 36

## Largeur extérieure la plus grande et la plus petite.
var largeur_max: float = 1400.0
var largeur_min: float = 0.0
var hauteur_min: float = 0.0
var marge: Vector2 = Vector2(36, 18)
var ecart: float = 6.0
var cote_image: float = 0.0
var taille_titre: int = 72
var taille_corps: int = 44
var lignes_titre: int = 2
var lignes_corps: int = 3
var titre: Label
var corps: Label
var image: TextureRect


func _init() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	titre = _label(Polices.titre(700))
	corps = _label(Polices.texte(700))
	image = TextureRect.new()
	image.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	image.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	image.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(image)


func _label(police: Font) -> Label:
	var l: Label = Label.new()
	l.add_theme_font_override("font", police)
	l.add_theme_color_override("font_color", LAMPE)
	l.add_theme_constant_override("line_spacing", 0)
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	l.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	# pas de retour à la ligne automatique : un Label qui coupe lui-même calcule sa hauteur minimale avec son
	# ancienne largeur et déborde du panneau (défaut vu le 22/12/2026). Les lignes sont coupées par `couper`.
	l.autowrap_mode = TextServer.AUTOWRAP_OFF
	l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(l)
	return l


## Coupe un texte aux espaces (pas aux espaces insécables) pour tenir dans `largeur`. Un mot plus large que
## la ligne reste entier : c’est la taille de police qui doit baisser.
static func couper(texte: String, police: Font, taille: int, largeur: float) -> PackedStringArray:
	var lignes: PackedStringArray = PackedStringArray()
	for paragraphe: String in texte.split("\n"):
		var ligne: String = ""
		for mot: String in paragraphe.split(" ", false):
			var essai: String = mot if ligne == "" else ligne + " " + mot
			if ligne != "" and _large(essai, police, taille) > largeur:
				lignes.append(ligne)
				ligne = mot
			else:
				ligne = essai
		lignes.append(ligne)
	return lignes


static func _large(texte: String, police: Font, taille: int) -> float:
	return police.get_string_size(texte, HORIZONTAL_ALIGNMENT_LEFT, -1, taille).x


static func _boite(lignes: PackedStringArray, police: Font, taille: int) -> Vector2:
	var l: float = 0.0
	for ligne: String in lignes:
		l = maxf(l, _large(ligne, police, taille))
	return Vector2(ceilf(l) + 2.0, ceilf(police.get_height(taille)) * lignes.size())


## Mise en lignes d’un texte dans `largeur` px : la plus grande police (≤ `voulue`, ≥ `TAILLE_MIN`) qui tient en
## `max_lignes` lignes, puis des lignes de longueurs voisines (pas de mot seul à la fin).
static func mesurer(texte: String, police: Font, voulue: int, largeur: float, max_lignes: int) -> Dictionary:
	var taille: int = voulue
	var lignes: PackedStringArray = couper(texte, police, taille, largeur)
	while taille > TAILLE_MIN and (lignes.size() > max_lignes or _boite(lignes, police, taille).x > largeur + 2.0):
		taille -= 2
		lignes = couper(texte, police, taille, largeur)
	if lignes.size() > 1:
		var l: float = largeur
		while l > 200.0:
			l -= 20.0
			var essai: PackedStringArray = couper(texte, police, taille, l)
			if essai.size() > lignes.size() or _boite(essai, police, taille).x > l + 2.0:
				break
			lignes = essai
	return {"taille": taille, "lignes": lignes, "boite": _boite(lignes, police, taille)}


## Écrit le texte et prend la taille qu’il faut.
func ecrire(texte_titre: String, texte_corps: String, texture: Texture2D = null) -> void:
	image.visible = texture != null and cote_image > 0.0
	image.texture = texture
	var place_image: float = cote_image + 20.0 if image.visible else 0.0
	var dispo: float = largeur_max - 2.0 * marge.x - place_image
	var large: float = 0.0
	var haut: float = 0.0
	var zones: Array[Label] = []
	for z: Array in [[titre, texte_titre, taille_titre, lignes_titre], [corps, texte_corps, taille_corps, lignes_corps]]:
		var l: Label = z[0]
		l.visible = str(z[1]) != ""
		l.text = ""
		if not l.visible:
			continue
		var m: Dictionary = mesurer(str(z[1]), l.get_theme_font("font"), int(z[2]), dispo, int(z[3]))
		l.add_theme_font_size_override("font_size", int(m["taille"]))
		l.text = "\n".join(m["lignes"] as PackedStringArray)
		l.size = m["boite"]
		large = maxf(large, l.size.x)
		haut += l.size.y + (ecart if not zones.is_empty() else 0.0)
		zones.append(l)
	size = Vector2(
		maxf(largeur_min, large + 2.0 * marge.x + place_image),
		maxf(hauteur_min, maxf(haut, cote_image if image.visible else 0.0) + 2.0 * marge.y))
	var y: float = (size.y - haut) * 0.5
	for l: Label in zones:
		l.position = Vector2(marge.x + place_image + (size.x - 2.0 * marge.x - place_image - l.size.x) * 0.5, y)
		y += l.size.y + ecart
	image.size = Vector2(cote_image, cote_image)
	image.position = Vector2(marge.x - 8.0, (size.y - cote_image) * 0.5)
	pivot_offset = size * 0.5


func habiller(fond: Color, bord: Color, epaisseur: int, rayon: int) -> void:
	var s: StyleBoxFlat = StyleBoxFlat.new()
	s.bg_color = fond
	s.border_color = bord
	s.set_border_width_all(epaisseur)
	s.set_corner_radius_all(rayon)
	add_theme_stylebox_override("panel", s)
