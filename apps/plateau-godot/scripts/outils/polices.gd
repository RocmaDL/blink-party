class_name Polices
extends RefCounted
## Polices de la DA : Unbounded (titres, chiffres) et Atkinson Hyperlegible Next (texte).

## Axe de graisse des polices variables : « wght » en code OpenType (0x77676874). Godot range les axes sous ce nombre ;
## écrit en toutes lettres, il est ignoré sans erreur et tout sort en graisse 400 (défaut vu le 22/12/2026).
const AXE_GRAISSE: int = 0x77676874

static var _titre: Dictionary = {}
static var _texte: Dictionary = {}


static func titre(graisse: int = 800) -> FontVariation:
	return _variante(_titre, "res://assets/polices/Unbounded-wght.woff2", graisse)


static func texte(graisse: int = 700) -> FontVariation:
	return _variante(_texte, "res://assets/polices/AtkinsonHyperlegibleNext-Roman.woff2", graisse)


static func _variante(deja: Dictionary, chemin: String, graisse: int) -> FontVariation:
	if not deja.has(graisse):
		var f: FontVariation = FontVariation.new()
		f.base_font = load(chemin)
		f.variation_opentype = {AXE_GRAISSE: graisse}
		deja[graisse] = f
	return deja[graisse]
