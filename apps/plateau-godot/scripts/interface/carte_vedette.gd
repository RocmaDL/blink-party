class_name CarteVedette
extends Control
## La carte de celui dont on parle, en bas à gauche, à sa couleur : son pion qui dépasse, son nom, et ce qui lui arrive.
## « Qui joue, que se passe-t-il, pourquoi ? » se lit à un seul endroit. Quand la phrase ne parle de personne
## (« Le Blink s’envole vers le Port. »), la carte est de papier et n’a que son texte.
## Le bas de la carte est fixe ; elle s’élargit et monte selon la phrase, mesurée par `CadreTexte.mesurer`.

const HAUTEUR: float = 166.0
## Le pion dépasse de la carte : son côté, et l’air entre son dessin et le texte.
const COTE_PION: float = 204.0
const ECART_PION: float = 22.0
const MARGE: Vector2 = Vector2(40, 16)
const MARGE_DROITE: float = 48.0
const LARGEUR_TEXTE_MIN: float = 330.0
const LARGEUR_TEXTE_MAX: float = 980.0
const TAILLE_NOM: int = 66
const TAILLE_PHRASE: int = 46
const TAILLE_CONTEXTE: int = 38
const ECART_CONTEXTE: float = 24.0
## La ligne des titres est haute : la phrase remonte sous le nom.
const RESSERRE: float = 10.0
## Part de la largeur actuelle sous laquelle la carte se resserre.
const RETRECIR_SOUS: float = 0.85

## Ce qui est écrit en ce moment (tests).
var nom: Label
var contexte: Label
var phrase: Label
var _pion: PionVivant
var _fond: Color = Charte.PAPIER
var _joueur: String = ""
var _dit: String = ""
var _large: float = 0.0
var _visible_voulue: bool = false
var _tween: Tween


func _init() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	_pion = PionVivant.new()
	_pion.size = Vector2(COTE_PION, COTE_PION)
	_pion.regarder(PionVivant.HAUT_DROITE)    # vers le plateau
	add_child(_pion)
	nom = _label(Polices.titre(), TAILLE_NOM)
	contexte = _label(Polices.texte(500), TAILLE_CONTEXTE)
	phrase = _label(Polices.texte(700), TAILLE_PHRASE)
	modulate.a = 0.0


## Sépare une phrase du récit pour une carte qui porte déjà le nom : [contexte, reste].
## « Léa lance le dé. » : ["", "lance le dé"]. « Case bleue : Léa gagne 4 pièces. » : ["Case bleue", "gagne 4 pièces"].
## « Léa et Tom échangent tout : Léa passe de 4 à 9 pièces. » : ["et Tom échangent tout", "passe de 4 à 9 pièces"].
## Une phrase où le nom arrive plus loin reste entière.
static func decouper(texte: String, pseudo: String) -> PackedStringArray:
	var tete: String = ""
	var corps: String = texte
	var deux_points: int = texte.find("\u00A0: " + pseudo + " ")
	if pseudo == "":
		return PackedStringArray(["", texte])
	if deux_points > 0:
		tete = texte.left(deux_points).trim_prefix(pseudo + " ")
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
	if not change and texte == _dit and _visible_voulue:
		return    # la même phrase, redite par l’état du serveur : rien ne bouge
	_dit = texte
	if change:
		_joueur = pseudo
		_large = 0.0    # pendant le tour d’un joueur, elle ne se resserre qu’après une phrase bien plus longue
	_ecrire(pseudo, couleur, picto, decouper(texte, pseudo))
	if change or not _visible_voulue:
		_entrer()
	else:
		_tuer()
		modulate.a = 1.0
		scale = Vector2.ONE
		_tween = Charte.cligner(phrase)
		_pion.sauter(0.6)
	_visible_voulue = true


## Ce qu’elle dit de ce joueur, "" si elle parle d’un autre ou se tait.
func dit_de(pseudo: String) -> String:
	return _dit if _visible_voulue and pseudo == _joueur else ""


func parle() -> bool:
	return _visible_voulue


func cacher() -> void:
	_visible_voulue = false
	_partir()


## Un titre de scène parle : la carte se retire, `revenir` la remet.
func s_effacer() -> void:
	_partir()


func revenir() -> void:
	if _visible_voulue:
		_entrer()


func rect() -> Rect2:
	return Rect2(position, size) if modulate.a > 0.01 else Rect2()


func _entrer() -> void:
	_tuer()
	phrase.scale = Vector2.ONE
	_tween = Charte.ouvrir(self)
	_pion.sauter(1.0, 0.1)


func _partir() -> void:
	_tuer()
	if modulate.a > 0.01 and is_inside_tree():
		_tween = Charte.fermer(self, 0.16)
	else:
		modulate.a = 0.0


func _ecrire(pseudo: String, couleur: Color, picto: Texture2D, parts: PackedStringArray) -> void:
	var a_nom: bool = pseudo != ""
	_pion.montrer(picto if a_nom else null)
	var gauche: float = MARGE.x
	if _pion.visible:
		gauche = COTE_PION * (PictosPions.BORDS.get(picto.get_meta(&"astre", ""), Vector2.ONE) as Vector2).x + ECART_PION - 4.0
	nom.visible = a_nom
	contexte.visible = a_nom and parts[0] != ""
	phrase.visible = parts[1] != ""
	var haut_nom: float = 0.0
	var l_nom: float = 0.0
	if a_nom:
		nom.text = pseudo
		nom.size = _mesure(nom, TAILLE_NOM)
		haut_nom = nom.size.y - (RESSERRE if phrase.visible else 0.0)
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
	var haut: float = maxf(HAUTEUR if a_nom else 0.0, haut_nom + haut_phrase + 2.0 * MARGE.y + Charte.TRANCHE)
	size = Vector2(gauche + _large + MARGE_DROITE, haut)
	position = Vector2(ZoneEcran.MARGE_X, (get_viewport_rect().size.y if is_inside_tree() else ZoneEcran.TAILLE_REF.y) - ZoneEcran.MARGE_BAS - haut)
	var y: float = (haut - Charte.TRANCHE - haut_nom - haut_phrase) * 0.5
	nom.position = Vector2(gauche, y)
	# même ligne de base que le nom
	var police_nom: Font = nom.get_theme_font("font")
	var police_ctx: Font = contexte.get_theme_font("font")
	contexte.position = Vector2(gauche + nom.size.x + ECART_CONTEXTE, y + police_nom.get_ascent(TAILLE_NOM) - police_ctx.get_ascent(TAILLE_CONTEXTE))
	phrase.position = Vector2(gauche, y + haut_nom)
	_pion.position = Vector2(-4.0, haut - COTE_PION + 2.0)
	_fond = Charte.fond_joueur(couleur) if a_nom else Charte.PAPIER
	queue_redraw()


func _draw() -> void:
	Charte.carte(self, Rect2(Vector2.ZERO, size), _fond)


func _mesure(l: Label, taille: int) -> Vector2:
	var police: Font = l.get_theme_font("font")
	return Vector2(ceilf(Charte.large(l.text, police, taille)) + 2.0, ceilf(police.get_height(taille)))


func _label(police: Font, taille: int) -> Label:
	var l: Label = Label.new()
	l.add_theme_font_override("font", police)
	l.add_theme_font_size_override("font_size", taille)
	l.add_theme_color_override("font_color", Charte.ENCRE)
	l.add_theme_constant_override("line_spacing", 0)
	l.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(l)
	return l


func _tuer() -> void:
	if _tween != null and _tween.is_valid():
		_tween.kill()
