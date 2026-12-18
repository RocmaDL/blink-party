class_name CartesJoueurs
extends Control
## Rangée de cartes joueurs au bas de l’écran : astre, pseudo, Blinks et pièces.
## La carte du joueur actif est mise en avant. Pseudos 40 px, chiffres 52 px (1920 × 1080).

const NUIT: Color = Color("0E1652")
const RELEVE: Color = Color("1C2A86")
const TRAIT: Color = Color("6D78C8")
const LAMPE: Color = Color("FFF3D6")
const MARGE_X: float = 28.0
const MARGE_BAS: float = 28.0
const HAUTEUR: float = 142.0
const TAILLE_PSEUDO: int = 40
const TAILLE_CHIFFRE: int = 52

var _cartes: Dictionary = {}     # id -> Dictionary(panneau, pieces, blinks, base_y)
var _ordre: Array[String] = []


func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	set_anchors_preset(Control.PRESET_FULL_RECT)


## Retire toutes les cartes (nouvelle liste de joueurs).
func vider() -> void:
	for c: Dictionary in _cartes.values():
		(c["carte"] as Control).queue_free()
	_cartes.clear()
	_ordre.clear()


## `joueurs` : tableau de {id, pseudo, astre, couleur: Color, blinks, pieces}.
func afficher(joueurs: Array, actif_id: String) -> void:
	if _cartes.is_empty():
		_construire(joueurs)
	for j: Dictionary in joueurs:
		var c: Dictionary = _cartes[str(j["id"])]
		(c["blinks"] as Label).text = str(j.get("blinks", 0))
		(c["pieces"] as Label).text = str(j.get("pieces", 0))
		_mettre_en_avant(c, str(j["id"]) == actif_id)


func _construire(joueurs: Array) -> void:
	var n: int = joueurs.size()
	var ecart: float = 10.0
	var largeur_dispo: float = 1920.0 - 2.0 * MARGE_X
	var largeur: float = minf((largeur_dispo - ecart * (n - 1)) / n, 320.0)
	var total: float = largeur * n + ecart * (n - 1)
	var x0: float = (1920.0 - total) * 0.5
	var y: float = 1080.0 - MARGE_BAS - HAUTEUR
	for i: int in range(n):
		var j: Dictionary = joueurs[i]
		var id: String = str(j["id"])
		_ordre.append(id)
		var carte: Control = Control.new()
		carte.position = Vector2(x0 + i * (largeur + ecart), y)
		carte.size = Vector2(largeur, HAUTEUR)
		carte.pivot_offset = Vector2(largeur * 0.5, HAUTEUR)
		add_child(carte)
		var fond: Panel = Panel.new()
		fond.set_anchors_preset(Control.PRESET_FULL_RECT)
		fond.add_theme_stylebox_override("panel", _style(RELEVE, TRAIT, 3, 22))
		carte.add_child(fond)
		# bandeau : astre et pseudo (40 px au moins)
		var bandeau: Panel = Panel.new()
		bandeau.position = Vector2(7, 7)
		bandeau.size = Vector2(largeur - 14, 62)
		bandeau.add_theme_stylebox_override("panel", _style(j["couleur"], NUIT, 0, 16))
		carte.add_child(bandeau)
		var icone: TextureRect = _picto("res://assets/pictos/pion-%s-%s.svg" % [j["astre"], j["couleur_nom"]], Vector2(4, 3), 56.0)
		bandeau.add_child(icone)
		var nom: Label = _texte(str(j["pseudo"]), TAILLE_PSEUDO, NUIT, 800)
		nom.position = Vector2(62, 4)
		nom.size = Vector2(largeur - 14 - 66, 54)
		nom.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
		nom.clip_text = true
		nom.text_overrun_behavior = TextServer.OVERRUN_TRIM_ELLIPSIS
		bandeau.add_child(nom)
		# Blinks et pièces : chiffres de 52 px dans une police où « 0 » n’est pas « O »
		var moitie: float = (largeur - 14.0) * 0.5
		var oeil: TextureRect = _picto("res://assets/pictos/blink-ouvert.svg", Vector2(10, 78), 48.0)
		carte.add_child(oeil)
		var l_blinks: Label = _texte("0", TAILLE_CHIFFRE, LAMPE, 800)
		l_blinks.position = Vector2(62, 70)
		l_blinks.size = Vector2(moitie - 58, 64)
		l_blinks.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
		carte.add_child(l_blinks)
		var piece: TextureRect = _picto("res://assets/pictos/piece.svg", Vector2(moitie + 8, 80), 44.0)
		carte.add_child(piece)
		var l_pieces: Label = _texte("0", TAILLE_CHIFFRE, LAMPE, 800)
		l_pieces.position = Vector2(moitie + 58, 70)
		l_pieces.size = Vector2(moitie - 50, 64)
		l_pieces.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
		carte.add_child(l_pieces)
		_cartes[id] = {"carte": carte, "fond": fond, "blinks": l_blinks, "pieces": l_pieces, "y": y, "couleur": j["couleur"]}


func _picto(chemin: String, pos: Vector2, cote: float = 36.0) -> TextureRect:
	var t: TextureRect = TextureRect.new()
	t.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	t.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	t.custom_minimum_size = Vector2(cote, cote)
	t.texture = load(chemin)
	t.position = pos
	t.size = Vector2(cote, cote)
	return t


func _texte(txt: String, taille: int, couleur: Color, graisse: int, titre: bool = false) -> Label:
	var l: Label = Label.new()
	l.text = txt
	l.add_theme_font_override("font", Polices.titre(graisse) if titre else Polices.texte(graisse))
	l.add_theme_font_size_override("font_size", taille)
	l.add_theme_color_override("font_color", couleur)
	l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return l


func _style(fond: Color, bord: Color, epaisseur: int, rayon: int) -> StyleBoxFlat:
	var s: StyleBoxFlat = StyleBoxFlat.new()
	s.bg_color = fond
	s.border_color = bord
	s.set_border_width_all(epaisseur)
	s.set_corner_radius_all(rayon)
	return s


func _mettre_en_avant(c: Dictionary, actif: bool) -> void:
	var carte: Control = c["carte"]
	var fond: Panel = c["fond"]
	var t: Tween = create_tween()
	t.set_parallel(true)
	t.tween_property(carte, "position:y", float(c["y"]) - (22.0 if actif else 0.0), 0.3).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	t.tween_property(carte, "scale", Vector2.ONE * (1.07 if actif else 1.0), 0.3).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	fond.add_theme_stylebox_override("panel", _style(Color("2A3794") if actif else RELEVE, LAMPE if actif else TRAIT, 6 if actif else 3, 22))
	carte.modulate = Color(1, 1, 1, 1) if actif else Color(1, 1, 1, 0.86)


## Position écran (centre haut) de la carte d’un joueur, pour les effets.
func position_carte(id: String) -> Vector2:
	var carte: Control = _cartes[id]["carte"]
	return carte.position + Vector2(carte.size.x * 0.5, 0)
