class_name StationTextes
extends Control
## Les textes de l’étal, écrits par-dessus la 3D aux ancres du modèle : nom et prix de chaque objet, cadre sur l’objet
## présenté et son effet sur l’ardoise. Quand l’acheteur en regarde un, tout s’efface sauf lui : son nom, sa phrase, son prix.

const NUIT: Color = Color("0E1652")
const LAMPE: Color = Color("FFF3D6")
const BRUME: Color = Color("B9C2F0")
const ARGENT: Color = Color("DCE3FF")
const TAILLE_NOM: int = 36
const TAILLE_PRIX: int = 42
const TAILLE_ARDOISE: int = 44
const LARGEUR_NOM: float = 236.0
const COTE_PIECE: float = 36.0
## La fiche de l’objet regardé, à droite de lui.
const FICHE: Vector2 = Vector2(1000.0, 330.0)
const LARGEUR_FICHE: float = 800.0
const TAILLE_FICHE: int = 84
const TAILLE_PHRASE: int = 52
## Du bord gauche du cadre à celui du texte, et taille du cadre : l’objet et son texte.
const CADRE: Rect2 = Rect2(-160.0, -78.0, 396.0, 156.0)

var scene: SceneStation
var ancres: Array[Vector3] = []
var ardoise: Vector3 = Vector3.ZERO
## Part du chemin de l’objet regardé vers le premier plan : les textes de l’étal s’effacent d’autant.
var devant: float = 0.0
var merci: bool = false
var _cadre: Rect2 = Rect2()
var _police_nom: Font = Polices.texte(700)
var _police_prix: Font = Polices.titre(700)


func _init() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	set_anchors_preset(Control.PRESET_FULL_RECT)


## Le nom sur une ou deux lignes, coupé aux espaces.
static func lignes_nom(nom: String, police: Font) -> PackedStringArray:
	var res: PackedStringArray = PackedStringArray([""])
	for mot: String in nom.split(" "):
		var essai: String = mot if res[-1] == "" else res[-1] + " " + mot
		if res[-1] != "" and police.get_string_size(essai, HORIZONTAL_ALIGNMENT_LEFT, -1, TAILLE_NOM).x > LARGEUR_NOM:
			res.append(mot)
		else:
			res[-1] = essai
	return res


func _process(delta: float) -> void:
	if is_instance_valid(scene) and scene.en_vue >= 0 and scene.en_vue < ancres.size():
		var vise: Rect2 = Rect2(_ecran(ancres[scene.en_vue]) + CADRE.position, CADRE.size)
		_cadre = vise if not _cadre.has_area() else Rect2(_cadre.position.lerp(vise.position, 1.0 - exp(-14.0 * delta)), CADRE.size)


func _draw() -> void:
	if scene == null or not is_instance_valid(scene) or get_viewport().get_camera_3d() == null:
		return
	if scene.regarde >= 0 and scene.regarde < scene.offres.size():
		_fiche(scene.offres[scene.regarde], devant)
	if devant > 0.35:
		return
	for i: int in range(mini(scene.offres.size(), ancres.size())):
		_offre(scene.offres[i], _ecran(ancres[i]))
	if merci or scene.en_vue < 0:
		_centrer("Merci et à bientôt\u00A0!" if merci else "Que choisir\u00A0?", _ecran(ardoise))
		return
	if _cadre.has_area():
		var s: StyleBoxFlat = StyleBoxFlat.new()
		s.draw_center = false
		s.border_color = LAMPE
		s.set_border_width_all(5)
		s.set_corner_radius_all(24)
		draw_style_box(s, _cadre)
	var o: Array = SceneStation.OBJETS.get(scene.offres[scene.en_vue]["objet"], ["", ""])
	var effet: String = str(o[1])
	_centrer("%s\u00A0: %s" % [o[0], effet.left(1).to_lower() + effet.substr(1)], _ecran(ardoise))


## Ce que l’acheteur regarde sur son téléphone : le nom en grand, ce que l’objet fait en une phrase, et son prix.
func _fiche(o: Dictionary, force: float) -> void:
	var infos: Array = SceneStation.OBJETS.get(o["objet"], [str(o["objet"]), "", ""])
	var y: float = FICHE.y
	var nom: Dictionary = CadreTexte.mesurer(str(infos[0]), _police_prix, TAILLE_FICHE, LARGEUR_FICHE, 2)
	y = _bloc(nom, y, _police_prix, Color(LAMPE, force)) + 14.0
	y = _bloc(CadreTexte.mesurer(str(infos[2]), _police_nom, TAILLE_PHRASE, LARGEUR_FICHE, 3), y, _police_nom, Color(ARGENT, force)) + 44.0
	if int(o["stock"]) <= 0:
		_ecrire("Épuisé", Vector2(FICHE.x, y), _police_nom, TAILLE_PHRASE, Color(BRUME, force))
		return
	draw_texture_rect(IMAGE, Rect2(FICHE.x, y - 30.0, 60, 60), false, Color(1, 1, 1, force))
	var x: float = FICHE.x + 74.0
	x += _ecrire(str(o["prix"]), Vector2(x, y), _police_prix, 64, Color(ARGENT, force)) + 28.0
	if not bool(o["portee"]):
		_ecrire("Trop cher", Vector2(x, y), _police_nom, TAILLE_NOM, Color(BRUME, force))


func _bloc(m: Dictionary, y: float, police: Font, couleur: Color) -> float:
	var lignes: PackedStringArray = m["lignes"]
	var pas: float = (m["boite"] as Vector2).y / maxf(lignes.size(), 1)
	for l: String in lignes:
		_ecrire(l, Vector2(FICHE.x, y + pas * 0.5), police, int(m["taille"]), couleur)
		y += pas
	return y


func _offre(o: Dictionary, p: Vector2) -> void:
	var infos: Array = SceneStation.OBJETS.get(o["objet"], [str(o["objet"]), ""])
	var portee: bool = o["portee"]
	var noms: PackedStringArray = lignes_nom(str(infos[0]), _police_nom)
	var pas: float = 38.0
	var y: float = p.y - (pas * noms.size() + 48.0) * 0.5
	for l: String in noms:
		_ecrire(l, Vector2(p.x, y + pas * 0.5), _police_nom, TAILLE_NOM, LAMPE if portee else BRUME)
		y += pas
	y += 26.0
	if int(o["stock"]) <= 0:
		_ecrire("Épuisé", Vector2(p.x, y), _police_nom, TAILLE_NOM, BRUME)
		return
	draw_texture_rect(IMAGE, Rect2(p.x, y - COTE_PIECE * 0.5, COTE_PIECE, COTE_PIECE), false, Color(1, 1, 1, 1.0 if portee else 0.6))
	var x: float = p.x + COTE_PIECE + 10.0
	x += _ecrire(str(o["prix"]), Vector2(x, y), _police_prix, TAILLE_PRIX, ARGENT if portee else BRUME) + 16.0
	if int(o["avant"]) > 0:
		var l_avant: float = _ecrire(str(o["avant"]), Vector2(x, y), _police_prix, 36, BRUME)
		draw_line(Vector2(x - 4.0, y), Vector2(x + l_avant + 4.0, y), LAMPE, 5.0)


const IMAGE: Texture2D = SceneStation.IMAGE_PIECE


func _ecran(monde: Vector3) -> Vector2:
	return get_viewport().get_camera_3d().unproject_position(monde)


func _centrer(texte: String, centre: Vector2) -> void:
	var l: float = _police_nom.get_string_size(texte, HORIZONTAL_ALIGNMENT_LEFT, -1, TAILLE_ARDOISE).x
	_ecrire(texte, centre - Vector2(l * 0.5, 0), _police_nom, TAILLE_ARDOISE, LAMPE)


## Écrit à gauche de `p`, centré en hauteur ; renvoie la largeur du texte.
func _ecrire(texte: String, p: Vector2, police: Font, taille: int, couleur: Color) -> float:
	draw_string(police, Vector2(p.x, p.y + (police.get_ascent(taille) - police.get_descent(taille)) * 0.5), texte, HORIZONTAL_ALIGNMENT_LEFT, -1, taille, couleur)
	return police.get_string_size(texte, HORIZONTAL_ALIGNMENT_LEFT, -1, taille).x
