class_name Polices
extends RefCounted
## Polices de la DA : Unbounded (titres, chiffres) et Atkinson Hyperlegible Next (texte).

static var _titre: Dictionary = {}
static var _texte: FontVariation = null


static func titre(graisse: int = 800) -> FontVariation:
	if not _titre.has(graisse):
		var f: FontVariation = FontVariation.new()
		f.base_font = load("res://assets/polices/Unbounded-wght.woff2")
		f.variation_opentype = {"wght": graisse}
		_titre[graisse] = f
	return _titre[graisse]


static func texte(graisse: int = 700) -> FontVariation:
	if _texte == null or true:
		var f: FontVariation = FontVariation.new()
		f.base_font = load("res://assets/polices/AtkinsonHyperlegibleNext-Roman.woff2")
		f.variation_opentype = {"wght": graisse}
		return f
	return _texte
