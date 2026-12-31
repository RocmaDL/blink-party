class_name StationTextes
extends Control
## Les textes de l’étal, écrits par-dessus la 3D aux ancres du modèle : le nom et l’étiquette de prix de chaque objet. L’objet présenté
## s’allume à la couleur de l’acheteur et l’ardoise dit ce qu’il fait ; sinon elle reste vide, l’enseigne et la carte du bas suffisent.

const NUIT: Color = Charte.ENCRE
const TAILLE_NOM: int = 36
const TAILLE_PRIX: int = 42
const TAILLE_ARDOISE: int = 46
const LARGEUR_NOM: float = 236.0
const PAS_NOM: float = 38.0
const ETIQUETTE: float = 50.0
const COTE_PIECE: float = 36.0
## Du bord gauche du texte à celui de la place d’un objet, et cette place : l’objet et son texte.
const CADRE: Rect2 = Rect2(-160.0, -78.0, 396.0, 156.0)

var scene: SceneStation
var ancres: Array[Vector3] = []
var ardoise: Vector3 = Vector3.ZERO
## L’achat est fait : plus rien à présenter.
var merci: bool = false
var _presente: int = -1
var _presente_depuis: float = 0.0
var _police: Font = Polices.titre()
var _phrase: Font = Polices.texte(700)
var _prix: Font = Polices.titre()


func _init() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	set_anchors_preset(Control.PRESET_FULL_RECT)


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


func _draw() -> void:
	if scene == null or not is_instance_valid(scene) or get_viewport().get_camera_3d() == null:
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


func _ecran(monde: Vector3) -> Vector2:
	return get_viewport().get_camera_3d().unproject_position(monde)
