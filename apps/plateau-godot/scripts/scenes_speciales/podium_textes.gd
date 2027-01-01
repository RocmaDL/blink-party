class_name PodiumTextes
extends Control
## Les textes du podium, écrits par-dessus la 3D aux ancres du modèle : le gagnant en très grand, puis chacun sur sa marche ou à ses
## pieds, le nom entier, à sa couleur. En bas, le rang tient dans une pupille à côté du nom : il ne lui prend pas de place.
## Un nom n’apparaît qu’une fois son pion arrivé : la télé ne vend jamais la mèche.

const LARGEUR_PLAQUE: float = 262.0
const LARGEUR_AUTRES: float = 272.0
const AIR_PLAQUE: float = 14.0
const MARGE_NOM: float = 16.0
const MARGE_SERREE: float = 8.0
const HAUTEUR_NOM: float = 52.0
const HAUTEUR_AUTRES: float = 48.0
const RAYON_RANG: float = 24.0
## Au-delà de cinq sur la terrasse, un nom sur deux descend d’une ligne.
const LIGNE_AUTRES: float = 56.0
## Leur rang se met alors devant le nom, pas dans le coin : il mordrait sur le nom du dessus.
const RETRAIT_RANG: float = 16.0
const TAILLE_GAGNANT: int = 92
## La carte du titre finit au-dessus de l’œil doré.
const HAUTEUR_TITRE: float = 134.0

var scene: ScenePodium
var ancres: Dictionary = {}    # rang -> point du monde
var _titre: Control
var _avant: PackedStringArray  # ce qui précède le nom du gagnant, sur une ou deux lignes
var _arrivees: Dictionary = {} # rang -> instant où son nom s’ouvre
var _temps: float = 0.0
var _police: Font = Polices.titre()
var _chiffres: Font = Polices.titre()


func _init() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	set_anchors_preset(Control.PRESET_FULL_RECT)
	_titre = Control.new()
	_titre.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_titre.visible = false
	_titre.draw.connect(_dessiner_titre)
	add_child(_titre)


func _process(delta: float) -> void:
	_temps += delta
	if scene == null:
		return
	for l: Dictionary in scene.places:
		var rang: int = l["rang"]
		if bool(l["vu"]) and not _arrivees.has(rang):
			_arrivees[rang] = _temps + 0.08 * maxi(rang - 4, 0)
	if scene.annonce and not _titre.visible and not scene.places.is_empty():
		_annoncer()
	if _titre.visible:    # au-dessus du gagnant, même quand la caméra glisse pour l’album
		_titre.position.x = maxf(ZoneEcran.MARGE_X, scene._camera.unproject_position(scene._marque.global_position).x - _titre.size.x * 0.5)


func _annoncer() -> void:
	_avant = PackedStringArray(["L’Étoile de la soirée, c’est"])
	if scene.tirage:
		_avant.insert(0, "Égalité parfaite, le ciel tranche")
	var nom: Array = _nom_du_gagnant()
	_titre.size = Vector2(66.0 + _large_avant() + 28.0 + Charte.large(str(scene.gagnant()["pseudo"]), nom[0], nom[1]) + 66.0, HAUTEUR_TITRE)
	_titre.position.y = ZoneEcran.MARGE_HAUT
	_titre.visible = true
	Charte.ouvrir(_titre, 0.5)


func _taille_avant() -> int:
	return 48 if _avant.size() == 1 else 40


func _large_avant() -> float:
	var l: float = 0.0
	for t: String in _avant:
		l = maxf(l, Charte.large(t, _police, _taille_avant()))
	return l


func _nom_du_gagnant() -> Array:
	var pseudo: String = str(scene.gagnant()["pseudo"])
	return Charte.titre_pour(pseudo, TAILLE_GAGNANT - int(_accent()), get_viewport_rect().size.x - 2.0 * ZoneEcran.MARGE_X - 160.0 - _large_avant())


## L’œil de l’arche touche cette carte : elle ne peut pas grandir pour une capitale accentuée. Le nom rapetisse d’autant, et descend.
func _accent() -> float:
	return Charte.accent(str(scene.gagnant()["pseudo"]), TAILLE_GAGNANT)


func _dessiner_titre() -> void:
	Charte.carte(_titre, Rect2(Vector2.ZERO, _titre.size), Charte.fond_joueur(scene.gagnant()["couleur"]), Charte.PANNEAU)
	var y: float = (_titre.size.y - Charte.TRANCHE) * 0.5 + 6.0
	var pas: float = 48.0
	for i: int in range(_avant.size()):
		Charte.ecrire(_titre, _avant[i], Vector2(66.0 + _large_avant(), y + (i - (_avant.size() - 1) * 0.5) * pas), _police, _taille_avant(), Charte.ENCRE, 1.0)
	var nom: Array = _nom_du_gagnant()
	Charte.ecrire(_titre, str(scene.gagnant()["pseudo"]), Vector2(_titre.size.x - 66.0, y - 2.0 + _accent() * 0.5), nom[0], nom[1], Charte.ENCRE, 1.0)


func _draw() -> void:
	var camera: Camera3D = get_viewport().get_camera_3d()
	if scene == null or camera == null or not camera.is_in_group(Pion.CAMERA_A_PART):
		return
	for l: Dictionary in scene.places:
		var rang: int = l["rang"]
		if not _arrivees.has(rang) or not ancres.has(rang) or _temps < float(_arrivees[rang]):
			continue
		var p: Vector2 = camera.unproject_position(ancres[rang])
		var ouvert: float = Charte.ressort((_temps - float(_arrivees[rang])) / Charte.OUVRIR_S)
		draw_set_transform(Vector2(0.0, p.y * (1.0 - ouvert)), 0.0, Vector2(1.0, ouvert))
		if rang <= 3:
			_nom(l, p + Vector2(0, -27), 46, Vector2(LARGEUR_PLAQUE, HAUTEUR_NOM))
			_score(l, p + Vector2(0, 26))
		else:
			var n: int = scene.places.size()
			var r: Rect2 = _nom(l, p + Vector2(0, descente(rang, n)), 42, Vector2(LARGEUR_AUTRES, HAUTEUR_AUTRES))
			var c: Vector2 = r.position + Vector2(-2.0, -14.0) if n <= 8 else Vector2(r.position.x - RETRAIT_RANG, r.get_center().y)
			draw_circle(c, RAYON_RANG, Charte.PAPIER, true, -1.0, true)
			Charte.ecrire(self, str(rang), c, _chiffres, CadreTexte.TAILLE_MIN, Charte.ENCRE, 0.5)
	draw_set_transform(Vector2.ZERO)


static func descente(rang: int, joueurs: int) -> float:
	return LIGNE_AUTRES if joueurs > 8 and rang % 2 == 1 else 0.0


## Tout ce que peut prendre le nom d’un rang de la terrasse, `point` étant ses pieds à l’écran.
static func place_nom(point: Vector2, rang: int, joueurs: int) -> Rect2:
	var t: Vector2 = Vector2(LARGEUR_AUTRES, HAUTEUR_AUTRES)
	var avant: float = RETRAIT_RANG + RAYON_RANG if joueurs > 8 else 0.0
	return Rect2(point + Vector2(0, descente(rang, joueurs)) - t * 0.5, t).grow_individual(avant, 0, 0, 0)


## Un nom centré sur une pastille à la couleur du joueur, jamais plus large que `place`. Renvoie la pastille.
func _nom(l: Dictionary, centre: Vector2, voulue: int, place: Vector2) -> Rect2:
	var marge: float = MARGE_NOM
	var m: Dictionary = FilantsTextes.ajuster(str(l["pseudo"]), _police, voulue, place.x - 2.0 * marge)
	if m["texte"] != str(l["pseudo"]):    # la pastille se serre avant de couper le nom
		marge = MARGE_SERREE
		m = FilantsTextes.ajuster(str(l["pseudo"]), _police, voulue, place.x - 2.0 * marge)
	var r: Rect2 = Rect2(centre, Vector2.ZERO).grow_individual(float(m["large"]) * 0.5 + marge, place.y * 0.5, float(m["large"]) * 0.5 + marge, place.y * 0.5)
	Charte.pastille(self, r, Charte.fond_joueur(l["couleur"]))
	Charte.ecrire(self, m["texte"], centre, _police, m["taille"], Charte.ENCRE, 0.5)
	return r


func _score(l: Dictionary, centre: Vector2) -> void:
	var blinks: String = str(l["blinks"])
	var pieces: String = str(l["pieces"])
	var m: Dictionary = mise_en_ligne(blinks, pieces, _chiffres)
	var oeil: Vector2 = Vector2(m["oeil"], float(m["oeil"]) * 0.7)
	var x: float = centre.x - float(m["large"]) * 0.5
	draw_texture_rect(Charte.image(Charte.OEIL), Rect2(Vector2(x, centre.y - oeil.y * 0.5), oeil), false)
	x += oeil.x + float(m["ecart"])
	Charte.ecrire(self, blinks, Vector2(x, centre.y), _chiffres, m["taille"], Charte.LAMPE)
	x += Charte.large(blinks, _chiffres, m["taille"]) + float(m["milieu"])
	draw_texture_rect(Charte.image(Charte.PIECE), Rect2(x, centre.y - float(m["piece"]) * 0.5, m["piece"], m["piece"]), false)
	Charte.ecrire(self, pieces, Vector2(x + float(m["piece"]) + float(m["ecart"]), centre.y), _chiffres, m["taille"], Charte.LAMPE)


## Tailles du score, pour qu’il tienne sur la plaque avec un peu d’air de chaque côté : avec « 124 » pièces, les dessins et les
## écarts se resserrent, les chiffres restent lisibles (36 px au moins).
static func mise_en_ligne(blinks: String, pieces: String, police: Font) -> Dictionary:
	var m: Dictionary = {}
	for pas: int in range(11):
		var k: float = pas / 10.0
		m = {"taille": roundi(lerpf(44.0, CadreTexte.TAILLE_MIN, minf(k * 2.0, 1.0))), "oeil": lerpf(58.0, 34.0, k), "piece": lerpf(40.0, 24.0, k), "ecart": lerpf(8.0, 3.0, k), "milieu": lerpf(22.0, 8.0, k)}
		m["large"] = float(m["oeil"]) + float(m["piece"]) + 2.0 * float(m["ecart"]) + float(m["milieu"]) + Charte.large(blinks, police, m["taille"]) + Charte.large(pieces, police, m["taille"])
		if float(m["large"]) <= LARGEUR_PLAQUE - 2.0 * AIR_PLAQUE:
			break
	return m
