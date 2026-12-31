class_name RangeeDes
extends Control
## Sous le titre de l’ordre de passage : pour chaque joueur, une étiquette avec son rang, son pseudo et la face du dé qu’il a fait. Jamais
## la valeur en chiffres. Les faces sont les dessins des téléphones (`apps/web/public/da/de-N.svg`).

const COTE_DE: float = 52.0
const HAUTEUR: float = 62.0
const TAILLE_NOM: int = 36
const ECART_DE: float = 12.0
const MARGE: float = 18.0
const ECART_X: float = 14.0
const ECART_Y: float = 10.0

var _entrees: Array[Control] = []


## `entrees` : { nom, valeur (0 : pas de dé) } ; `fonds` : la couleur de chaque étiquette. Les range en lignes centrées dans
## `largeur_max` et prend leur taille.
func remplir(entrees: Array[Dictionary], fonds: Array, largeur_max: float) -> void:
	name = "RangeeDes"
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	for i: int in range(entrees.size()):
		_entrees.append(_entree(i, str(entrees[i]["nom"]), int(entrees[i]["valeur"]), fonds[i]))
	var lignes: Array = _lignes(largeur_max)
	# des lignes de longueurs voisines : la plus petite largeur qui garde le même nombre de lignes
	var large: float = largeur_max
	while large > 300.0 and _lignes(large - 20.0).size() == lignes.size():
		large -= 20.0
		lignes = _lignes(large)
	var total: float = 0.0
	for ligne: Array in lignes:
		total = maxf(total, _large_ligne(ligne))
	var y: float = 0.0
	for ligne: Array in lignes:
		var x: float = (total - _large_ligne(ligne)) * 0.5
		for e: Control in ligne:
			e.position = Vector2(x, y)
			x += e.size.x + ECART_X
		y += HAUTEUR + ECART_Y
	size = Vector2(total, maxf(y - ECART_Y, 0.0))


## Montre les `n` premières entrées (les places des suivantes sont gardées) ; −1 : toutes.
func devoiler(n: int) -> void:
	for i: int in range(_entrees.size()):
		var voir: bool = n < 0 or i < n
		if voir and not _entrees[i].visible:
			_entrees[i].visible = true
			Charte.ouvrir(_entrees[i])
		_entrees[i].visible = voir


func _entree(i: int, nom: String, valeur: int, fond: Color) -> Control:
	var e: Control = Control.new()
	e.name = "Entree_%d" % i
	e.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(e)
	var police: Font = Polices.titre()
	var l: Label = Label.new()
	l.add_theme_font_override("font", police)
	l.add_theme_font_size_override("font_size", TAILLE_NOM)
	l.add_theme_color_override("font_color", Charte.ENCRE)
	l.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	l.text = nom
	e.add_child(l)
	var large: float = MARGE + ceilf(Charte.large(nom, police, TAILLE_NOM))
	l.position.x = MARGE
	l.size = Vector2(large - MARGE, HAUTEUR)
	if valeur >= 1 and valeur <= 6:
		var de: TextureRect = TextureRect.new()
		de.name = "Face_%d" % i
		de.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		de.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		de.texture = load("res://assets/pictos/de-%d.svg" % valeur) as Texture2D
		de.tooltip_text = "Dé\u00A0: %d" % valeur
		de.mouse_filter = Control.MOUSE_FILTER_IGNORE
		de.size = Vector2(COTE_DE, COTE_DE)
		de.position = Vector2(large + ECART_DE, (HAUTEUR - COTE_DE) * 0.5)
		e.add_child(de)
		large += ECART_DE + COTE_DE + (HAUTEUR - COTE_DE) * 0.5 - MARGE + 6.0
	e.size = Vector2(large + MARGE, HAUTEUR)
	e.draw.connect(func() -> void: Charte.pastille(e, Rect2(Vector2.ZERO, e.size), fond))
	return e


func _lignes(largeur: float) -> Array:
	var res: Array = []
	var ligne: Array = []
	for e: Control in _entrees:
		if not ligne.is_empty() and _large_ligne(ligne) + ECART_X + e.size.x > largeur:
			res.append(ligne)
			ligne = []
		ligne.append(e)
	if not ligne.is_empty():
		res.append(ligne)
	return res


func _large_ligne(ligne: Array) -> float:
	var l: float = ECART_X * float(maxi(ligne.size() - 1, 0))
	for e: Control in ligne:
		l += e.size.x
	return l
