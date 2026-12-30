class_name StationTextes
extends Control
## Les textes de l’étal, écrits par-dessus la 3D aux ancres du modèle : le nom et l’étiquette de prix de chaque objet. L’objet présenté
## s’allume à la couleur de l’acheteur et l’ardoise dit ce qu’il fait ; sinon elle reste vide, l’enseigne et la carte du bas suffisent.
## Quand l’acheteur en regarde un sur son téléphone, tout s’efface sauf lui et sa fiche : son nom, sa phrase, son prix.

const NUIT: Color = Charte.ENCRE
const TAILLE_NOM: int = 36
const TAILLE_PRIX: int = 42
const TAILLE_ARDOISE: int = 46
const LARGEUR_NOM: float = 236.0
const PAS_NOM: float = 38.0
const ETIQUETTE: float = 50.0
const COTE_PIECE: float = 36.0
## La fiche de l’objet regardé, à droite de lui : bord gauche, milieu de la hauteur, largeur.
const FICHE: Rect2 = Rect2(980.0, 470.0, 844.0, 0.0)
const MARGE_FICHE: float = 52.0
const TAILLE_FICHE: int = 96
const TAILLE_PHRASE: int = 52
const TAILLE_PRIX_FICHE: int = 104
## Du bord gauche du texte à celui de la place d’un objet, et cette place : l’objet et son texte.
const CADRE: Rect2 = Rect2(-160.0, -78.0, 396.0, 156.0)

var scene: SceneStation
var ancres: Array[Vector3] = []
var ardoise: Vector3 = Vector3.ZERO
## Part du chemin de l’objet regardé vers le premier plan : les textes de l’étal s’effacent d’autant.
var devant: float = 0.0
## L’achat est fait : plus rien à présenter.
var merci: bool = false
var _fiche: Control
var _regarde: Dictionary = {}    # l’offre écrite sur la fiche
var _regarde_depuis: float = 0.0
var _presente: int = -1
var _presente_depuis: float = 0.0
var _police: Font = Polices.titre()
var _phrase: Font = Polices.texte(700)
var _prix: Font = Polices.titre()
var _titre: Font = Polices.titre()


func _init() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	set_anchors_preset(Control.PRESET_FULL_RECT)
	_fiche = Control.new()
	_fiche.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_fiche.visible = false
	_fiche.draw.connect(_dessiner_fiche)
	add_child(_fiche)


## Le nom sur une ou deux lignes, coupé aux espaces.
static func lignes_nom(nom: String, police: Font) -> PackedStringArray:
	return CadreTexte.couper(nom, police, TAILLE_NOM, LARGEUR_NOM)


func _process(delta: float) -> void:
	if not is_instance_valid(scene):
		return
	_presente_depuis += delta
	if scene.en_vue != _presente:
		_presente = scene.en_vue
		_presente_depuis = 0.0
	_regarde_depuis += delta
	if scene.regarde >= 0 and scene.regarde < scene.offres.size():
		if _regarde.get("objet", "") != scene.offres[scene.regarde]["objet"]:
			_regarde_depuis = 0.0
		_ouvrir_fiche(scene.offres[scene.regarde])
		Charte.ouvert_a(_fiche, _regarde_depuis)
	else:
		_regarde = {}
		_fiche.scale.y = devant
		_fiche.modulate.a = devant
		_fiche.visible = devant > 0.05


func _draw() -> void:
	if scene == null or not is_instance_valid(scene) or get_viewport().get_camera_3d() == null or devant > 0.35:
		return
	for i: int in range(mini(scene.offres.size(), ancres.size())):
		_offre(scene.offres[i], _ecran(ancres[i]), i == _presente and not merci)
	if merci or _presente < 0 or _presente >= scene.offres.size():
		return
	var o: Array = SceneStation.OBJETS.get(scene.offres[_presente]["objet"], ["", ""])
	var effet: String = str(o[1])
	var ou: Vector2 = _ecran(ardoise)
	_ouvrir(ou.y, _presente_depuis)
	Charte.ecrire(self, "%s\u00A0: %s" % [o[0], effet.left(1).to_lower() + effet.substr(1)], ou, _phrase, TAILLE_ARDOISE, Charte.LAMPE, 0.5)
	draw_set_transform(Vector2.ZERO)


## Ce qui vient de changer s’ouvre autour de la hauteur `y`.
func _ouvrir(y: float, depuis: float) -> void:
	var h: float = Charte.ressort(depuis / Charte.OUVRIR_S)
	draw_set_transform(Vector2(0.0, y * (1.0 - h)), 0.0, Vector2(1.0, h))


func _offre(o: Dictionary, p: Vector2, presente: bool) -> void:
	var infos: Array = SceneStation.OBJETS.get(o["objet"], [str(o["objet"]), ""])
	var portee: bool = o["portee"]
	var noms: PackedStringArray = lignes_nom(str(infos[0]), _police)
	var haut: float = PAS_NOM * noms.size() + 8.0 + ETIQUETTE
	var y: float = p.y - haut * 0.5
	var encre: Color = Color(Charte.LAMPE, 1.0 if portee else 0.55)
	if presente:
		var large: float = 150.0
		for l: String in noms:
			large = maxf(large, Charte.large(l, _police, TAILLE_NOM))
		_ouvrir(p.y, _presente_depuis)
		Charte.carte(self, Rect2(p.x - 22.0, y - 16.0, large + 44.0, haut + 28.0 + Charte.TRANCHE), Charte.fond_joueur(scene._client.couleur), Charte.TOUCHE)
		encre = Charte.ENCRE
	for l: String in noms:
		Charte.ecrire(self, l, Vector2(p.x, y + PAS_NOM * 0.5), _police, TAILLE_NOM, encre)
		y += PAS_NOM
	y += 8.0 + ETIQUETTE * 0.5
	if int(o["stock"]) <= 0:
		Charte.ecrire(self, "Épuisé", Vector2(p.x, y), _police, TAILLE_NOM, encre)
	else:
		var x: float = p.x + _prix_colle(o["prix"], Vector2(p.x, y), portee, encre)
		if int(o["avant"]) > 0:    # une remise : l’ancien prix, barré
			var l_avant: float = Charte.large(str(o["avant"]), _prix, TAILLE_NOM)
			Charte.ecrire(self, str(o["avant"]), Vector2(x + 16.0, y), _prix, TAILLE_NOM, encre)
			draw_line(Vector2(x + 11.0, y + 1.0), Vector2(x + 21.0 + l_avant, y + 1.0), encre, 5.0, true)
	draw_set_transform(Vector2.ZERO)


## L’étiquette de prix, collée sur l’étagère ; éteinte quand l’acheteur ne peut pas la payer. Renvoie sa largeur.
func _prix_colle(prix: int, p: Vector2, portee: bool, encre: Color) -> float:
	var large: float = 9.0 + COTE_PIECE + 8.0 + Charte.large(str(prix), _prix, TAILLE_PRIX) + 16.0
	if portee:
		Charte.pastille(self, Rect2(p.x - 4.0, p.y - ETIQUETTE * 0.5, large, ETIQUETTE), Charte.PAPIER)
	draw_texture_rect(Charte.image(Charte.PIECE), Rect2(p.x + 5.0, p.y - COTE_PIECE * 0.5, COTE_PIECE, COTE_PIECE), false, Color(1, 1, 1, encre.a))
	Charte.ecrire(self, str(prix), Vector2(p.x + 5.0 + COTE_PIECE + 8.0, p.y), _prix, TAILLE_PRIX, Charte.ENCRE if portee else encre)
	return large


# ---------------------------------------------------------------- la fiche de l’objet regardé

func _ouvrir_fiche(o: Dictionary) -> void:
	if o == _regarde:
		return
	_regarde = o
	var infos: Array = SceneStation.OBJETS.get(o["objet"], [str(o["objet"]), "", ""])
	var place: float = FICHE.size.x - 2.0 * MARGE_FICHE
	var nom: Dictionary = CadreTexte.mesurer(str(infos[0]), _titre, TAILLE_FICHE, place, 2)
	var phrase: Dictionary = CadreTexte.mesurer(str(infos[2]), _phrase, TAILLE_PHRASE, place, 3)
	_fiche.set_meta(&"nom", nom)
	_fiche.set_meta(&"phrase", phrase)
	_fiche.size = Vector2(FICHE.size.x, 48.0 + (nom["boite"] as Vector2).y + 8.0 + (phrase["boite"] as Vector2).y + 26.0 + TAILLE_PRIX_FICHE + 34.0 + Charte.TRANCHE)
	_fiche.position = FICHE.position - Vector2(0.0, _fiche.size.y * 0.5)
	_fiche.queue_redraw()


func _dessiner_fiche() -> void:
	Charte.carte(_fiche, Rect2(Vector2.ZERO, _fiche.size), Charte.PAPIER, Charte.PANNEAU)
	var y: float = 48.0
	for bloc: Array in [[&"nom", _titre, 8.0], [&"phrase", _phrase, 26.0]]:
		var m: Dictionary = _fiche.get_meta(bloc[0])
		var lignes: PackedStringArray = m["lignes"]
		var pas: float = (m["boite"] as Vector2).y / lignes.size()
		for l: String in lignes:
			Charte.ecrire(_fiche, l, Vector2(MARGE_FICHE, y + pas * 0.5), bloc[1], int(m["taille"]))
			y += pas
		y += float(bloc[2])
	y += TAILLE_PRIX_FICHE * 0.5
	if int(_regarde.get("stock", 0)) <= 0:
		Charte.ecrire(_fiche, "Épuisé", Vector2(MARGE_FICHE, y), _titre, 72)
		return
	var cote: float = 88.0
	_fiche.draw_texture_rect(Charte.image(Charte.PIECE), Rect2(MARGE_FICHE, y - cote * 0.5, cote, cote), false)
	var x: float = MARGE_FICHE + cote + 18.0
	Charte.ecrire(_fiche, str(_regarde["prix"]), Vector2(x, y), _titre, TAILLE_PRIX_FICHE)
	if not bool(_regarde["portee"]):
		x += Charte.large(str(_regarde["prix"]), _titre, TAILLE_PRIX_FICHE) + 30.0
		Charte.ecrire(_fiche, "Trop cher", Vector2(x, y + 4.0), _police, TAILLE_PHRASE, Charte.PERTE)


func _ecran(monde: Vector3) -> Vector2:
	return get_viewport().get_camera_3d().unproject_position(monde)
