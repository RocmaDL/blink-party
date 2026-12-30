class_name Polices
extends RefCounted
## Les polices de « Clin d’œil », les mêmes que le site : Lilita One (« Blink Titre ») pour tout ce qui est court (titres,
## prénoms, nombres, étiquettes) ; Winky Sans pour les phrases.

const TITRE: String = "res://assets/polices/BlinkTitre.woff2"
const TEXTE: String = "res://assets/polices/WinkySans-jeu.woff2"
## Les deux polices n’ont ni « + », ni « − », ni « × » : Grandstander les dessine.
const SIGNES: String = "res://assets/polices/Grandstander-signes.woff2"
## Axe de graisse des polices variables : « wght » en code OpenType (0x77676874). Godot range les axes sous ce nombre ;
## écrit en toutes lettres, il est ignoré sans erreur et tout sort en graisse 400 (défaut vu le 22/12/2026).
const AXE_GRAISSE: int = 0x77676874
## Chiffres de même largeur (« tnum ») : un nombre qui défile ne fait pas danser ce qui le suit.
const MEME_LARGEUR: int = 0x746E756D

static var _deja: Dictionary = {}


## Lilita One n’a qu’une graisse : l’argument est là pour les appels qui en donnent encore une.
static func titre(_graisse: int = 800) -> FontVariation:
	return _variante(TITRE, 0, false)


static func texte(graisse: int = 700) -> FontVariation:
	return _variante(TEXTE, graisse, false)


## Un nombre qui défile sous les yeux : les scores, la citerne. Un prix, un rang : « titre() », le « 1 » y est mieux serré.
static func nombre() -> FontVariation:
	return _variante(TITRE, 0, true)


static func _variante(chemin: String, graisse: int, meme_largeur: bool) -> FontVariation:
	var cle: String = "%s %d %s" % [chemin, graisse, meme_largeur]
	if not _deja.has(cle):
		var f: FontVariation = FontVariation.new()
		f.base_font = load(chemin)
		if graisse > 0:
			f.variation_opentype = {AXE_GRAISSE: graisse}
		if meme_largeur:
			f.opentype_features = {MEME_LARGEUR: 1}
		if chemin != SIGNES:
			f.fallbacks = [_variante(SIGNES, graisse if graisse > 0 else 800, false)] as Array[Font]
		_deja[cle] = f
	return _deja[cle]
