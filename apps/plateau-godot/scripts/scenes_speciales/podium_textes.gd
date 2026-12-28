class_name PodiumTextes
extends Control
## Les textes du podium, écrits par-dessus la 3D aux ancres du modèle : le titre, le pseudo et le score de chacun.
## Un nom n’apparaît qu’une fois son pion arrivé : la télé ne vend jamais la mèche.

const LAMPE: Color = Color("FFF3D6")
const BRUME: Color = Color("B9C2F0")
const ARGENT: Color = Color("DCE3FF")
const PIECE: Texture2D = preload("res://assets/pictos/piece.svg")
const OEIL: Texture2D = preload("res://assets/pictos/blink-ouvert.svg")
const LARGEUR_PLAQUE: float = 228.0
const LARGEUR_AUTRES: float = 236.0
const AIR_PLAQUE: float = 10.0

var scene: ScenePodium
var ancres: Dictionary = {}    # rang -> point du monde
var _titre: CadreTexte
var _annonce_ecrite: bool = false
var _police: Font = Polices.texte(700)
var _chiffres: Font = Polices.titre(700)


func _init() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	set_anchors_preset(Control.PRESET_FULL_RECT)
	_titre = CadreTexte.new()
	_titre.taille_titre = 60
	_titre.taille_corps = 40
	_titre.lignes_titre = 1
	_titre.lignes_corps = 1
	_titre.marge = Vector2(44, 16)
	_titre.modulate.a = 0.0
	add_child(_titre)


func _process(_delta: float) -> void:
	if scene == null or not scene.annonce or _annonce_ecrite or scene.places.is_empty():
		return
	_annonce_ecrite = true
	_titre.habiller(Color("0E1652"), Color("FFF3D6"), 4, 36)
	_titre.ecrire(titre(str(scene.gagnant()["pseudo"])), "Égalité parfaite, le ciel tranche" if scene.tirage else "")
	_titre.position = Vector2((get_viewport_rect().size.x - _titre.size.x) * 0.5, ZoneEcran.MARGE_HAUT)
	_titre.scale = Vector2.ONE * 0.8
	var t: Tween = create_tween().set_parallel(true)
	t.tween_property(_titre, "modulate:a", 1.0, 0.2)
	t.tween_property(_titre, "scale", Vector2.ONE, 0.4).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)


static func titre(pseudo: String) -> String:
	return "L’Étoile de la soirée, c’est %s" % pseudo


func _draw() -> void:
	var camera: Camera3D = get_viewport().get_camera_3d()
	if scene == null or camera == null or not camera.is_in_group(Pion.CAMERA_A_PART):
		return
	for l: Dictionary in scene.places:
		if not bool(l["vu"]) or not ancres.has(l["rang"]):
			continue
		var p: Vector2 = camera.unproject_position(ancres[l["rang"]])
		if int(l["rang"]) <= 3:
			_nom(str(l["pseudo"]), p + Vector2(0, -26), 46, LARGEUR_PLAQUE, LAMPE)
			_score(l, p + Vector2(0, 28))
		else:
			_nom("%d. %s" % [l["rang"], l["pseudo"]], p, 36, LARGEUR_AUTRES, LAMPE)


## Un nom centré : police réduite jusqu’à 36 px, puis coupé avec « … » s’il ne tient toujours pas.
func _nom(nom: String, centre: Vector2, voulue: int, largeur: float, couleur: Color) -> void:
	var taille: int = voulue
	while taille > CadreTexte.TAILLE_MIN and _large(nom, _police, taille) > largeur:
		taille -= 2
	var texte: String = nom
	while texte.length() > 3 and _large(texte, _police, taille) > largeur:
		texte = texte.substr(0, texte.length() - 2).strip_edges() + "…"
	_ecrire(texte, centre - Vector2(_large(texte, _police, taille) * 0.5, 0), _police, taille, couleur)


func _score(l: Dictionary, centre: Vector2) -> void:
	var blinks: String = str(l["blinks"])
	var pieces: String = str(l["pieces"])
	var m: Dictionary = mise_en_ligne(blinks, pieces, _chiffres)
	var oeil: Vector2 = Vector2(m["oeil"], float(m["oeil"]) * OEIL.get_height() / OEIL.get_width())
	var x: float = centre.x - float(m["large"]) * 0.5
	draw_texture_rect(OEIL, Rect2(Vector2(x, centre.y - oeil.y * 0.5), oeil), false)
	x += oeil.x + float(m["ecart"])
	_ecrire(blinks, Vector2(x, centre.y), _chiffres, m["taille"], LAMPE)
	x += _large(blinks, _chiffres, m["taille"]) + float(m["milieu"])
	draw_texture_rect(PIECE, Rect2(x, centre.y - float(m["piece"]) * 0.5, m["piece"], m["piece"]), false)
	_ecrire(pieces, Vector2(x + float(m["piece"]) + float(m["ecart"]), centre.y), _chiffres, m["taille"], ARGENT)


## Tailles du score, pour qu’il tienne sur la plaque avec un peu d’air de chaque côté : avec « 124 » pièces, les dessins et les
## écarts se resserrent, les chiffres restent lisibles (36 px au moins).
static func mise_en_ligne(blinks: String, pieces: String, police: Font) -> Dictionary:
	var m: Dictionary = {}
	for pas: int in range(11):
		var k: float = pas / 10.0
		m = {"taille": 38 if pas < 3 else CadreTexte.TAILLE_MIN, "oeil": lerpf(54.0, 34.0, k), "piece": lerpf(36.0, 24.0, k), "ecart": lerpf(8.0, 3.0, k), "milieu": lerpf(22.0, 8.0, k)}
		m["large"] = float(m["oeil"]) + float(m["piece"]) + 2.0 * float(m["ecart"]) + float(m["milieu"]) + _large(blinks, police, m["taille"]) + _large(pieces, police, m["taille"])
		if float(m["large"]) <= LARGEUR_PLAQUE - 2.0 * AIR_PLAQUE:
			break
	return m


static func _large(texte: String, police: Font, taille: int) -> float:
	return police.get_string_size(texte, HORIZONTAL_ALIGNMENT_LEFT, -1, taille).x


func _ecrire(texte: String, p: Vector2, police: Font, taille: int, couleur: Color) -> void:
	draw_string(police, Vector2(p.x, p.y + (police.get_ascent(taille) - police.get_descent(taille)) * 0.5), texte, HORIZONTAL_ALIGNMENT_LEFT, -1, taille, couleur)
