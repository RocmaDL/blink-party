class_name NomsQuai
extends Control
## Les noms des joueurs au lobby, dessinés à l’écran comme ceux du plateau (`EtiquettesPions`) : même pastille à la couleur du joueur,
## même corps, nets à tous les niveaux de qualité. Un joueur déconnecté a son téléphone barré au-dessus du nom : c’est lui qu’il faut reprendre.

const TAILLE: int = EtiquettesPions.TAILLE_PSEUDO
const MARGE_TEXTE: float = 18.0
const HAUTEUR_LIGNE: float = EtiquettesPions.HAUTEUR_PSEUDO
const HAUTEUR_DEUX_LIGNES: float = 100.0
## La bosse du téléphone, au-dessus du nom.
const COTE_BOSSE: float = 66.0
const RAYON: float = 26.0
const POINTE: Vector2 = Vector2(12.0, 11.0)    # demi-largeur et hauteur de la pointe vers la tête
const ECART: float = 4.0                       # de la pointe à la tête
## Un nom plus large (douze « M ») rapetisse.
const LARGEUR_MAX: float = 244.0
## À cinq par rang, deux longs noms voisins ne tiennent pas côte à côte : le second passe au-dessus, à cet écart.
const ECART_NOMS: float = 4.0
## Entre la carte du QR code et la marge de sécurité de la télé ; la pastille glisse, sa pointe reste sur la tête.
const ZONE_X: Vector2 = Vector2(746.0, 1824.0)

var camera: Camera3D
## id -> { point (repère du monde), rang (étage du quai), texte, couleur, orbite, echelle } : tenu à jour par `Quai`.
var noms: Dictionary = {}
## Les noms passés au-dessus de leurs voisins : la bosse du téléphone y glisse à droite, au milieu elle couvrirait un visage du rang de derrière.
var _releves: Array[String] = []
## Dernier dessin, pour les tests : id -> Rect2 de la pastille, sans sa pointe.
var rects: Dictionary = {}
var _police: Font


func _ready() -> void:
	set_anchors_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	_police = Polices.titre()
	get_viewport().size_changed.connect(ranger)


func poser(id: String, point: Vector3, rang: int, texte: String, couleur: Color, orbite: bool) -> void:
	var echelle: float = float((noms[id] as Dictionary)["echelle"]) if noms.has(id) else 1.0
	noms[id] = {"point": point, "rang": rang, "texte": texte, "couleur": couleur, "orbite": orbite, "echelle": echelle}
	ranger()


func retirer(id: String) -> void:
	noms.erase(id)
	ranger()


## Le nom éclot quand le pion touche le sol.
func eclore(id: String) -> void:
	if not noms.has(id):
		return
	_regler_echelle(0.0, id)    # tout de suite : sans cela, le nom se montre entier le temps d’une image
	create_tween().tween_method(func(k: float) -> void: _regler_echelle(Charte.ressort(k), id), 0.0, 1.0, 0.55)


func _regler_echelle(e: float, id: String) -> void:
	if noms.has(id):
		(noms[id] as Dictionary)["echelle"] = maxf(e, 0.001)
		queue_redraw()


## Taille des lettres : celle du plateau, moins si le nom ne tient pas.
static func corps(texte: String, police: Font) -> int:
	return mini(TAILLE, floori(float(TAILLE) * (LARGEUR_MAX - 2.0 * MARGE_TEXTE) / maxf(Charte.large(texte, police, TAILLE), 1.0)))


static func largeur(texte: String, orbite: bool, police: Font) -> float:
	return ceilf(maxf(Charte.large(texte, police, corps(texte, police)) + 2.0 * MARGE_TEXTE, COTE_BOSSE if orbite else 0.0))


func ranger() -> void:
	rects.clear()
	if camera == null or not camera.is_inside_tree() or _police == null:
		return
	for id: String in noms:
		var n: Dictionary = noms[id]
		var tete: Vector2 = camera.unproject_position(n["point"])
		var t: Vector2 = Vector2(largeur(str(n["texte"]), bool(n["orbite"]), _police), HAUTEUR_DEUX_LIGNES if bool(n["orbite"]) else HAUTEUR_LIGNE)
		n["tete"] = tete.x
		rects[id] = Rect2(clampf(tete.x - t.x * 0.5, ZONE_X.x, ZONE_X.y - t.x), tete.y - ECART - POINTE.y - t.y, t.x, t.y)
	_etager()
	queue_redraw()


## De gauche à droite, sur chaque rang : un nom qui touche son voisin resté en bas passe au-dessus de ses deux voisins.
func _etager() -> void:
	var ids: Array = rects.keys()
	ids.sort_custom(func(a: String, b: String) -> bool: return float(noms[a]["tete"]) < float(noms[b]["tete"]))
	var en_bas: Dictionary = {}    # rang -> les noms restés en bas, de gauche à droite
	var en_haut: Array[String] = []
	for id: String in ids:
		var voisins: Array = en_bas.get_or_add(int(noms[id]["rang"]), [])
		if not voisins.is_empty() and (rects[id] as Rect2).position.x < (rects[voisins.back()] as Rect2).end.x:
			en_haut.append(id)
		else:
			voisins.append(id)
	_releves = en_haut
	for id: String in en_haut:
		var r: Rect2 = rects[id]
		var pied: float = r.end.y
		for voisin: String in en_bas[int(noms[id]["rang"])]:
			var v: Rect2 = rects[voisin]
			if v.position.x < r.end.x and r.position.x < v.end.x:
				pied = minf(pied, v.end.y - HAUTEUR_LIGNE - POINTE.y - ECART_NOMS)
		rects[id] = Rect2(r.position.x, pied - r.size.y, r.size.x, r.size.y)


func _bosse(id: String) -> Rect2:
	var r: Rect2 = rects[id]
	var x: float = r.end.x - RAYON - COTE_BOSSE if _releves.has(id) else r.get_center().x - COTE_BOSSE * 0.5
	return Rect2(maxf(x, r.position.x), r.position.y, COTE_BOSSE, COTE_BOSSE)


## Ce qu’on voit d’un nom : sa pastille, et la bosse du téléphone d’un joueur déconnecté.
func morceaux(id: String) -> Array[Rect2]:
	var r: Rect2 = rects[id]
	var res: Array[Rect2] = [Rect2(r.position.x, r.end.y - HAUTEUR_LIGNE, r.size.x, HAUTEUR_LIGNE)]
	if bool(noms[id]["orbite"]):
		res.append(_bosse(id))
	return res


func _draw() -> void:
	for id: String in rects:
		if not noms.has(id):
			continue
		var n: Dictionary = noms[id]
		var r: Rect2 = rects[id]
		var pied: Vector2 = Vector2(clampf(float(n["tete"]), r.position.x + RAYON, r.end.x - RAYON), r.end.y)
		var e: float = float(n["echelle"])
		draw_set_transform(pied * (1.0 - e), 0.0, Vector2.ONE * e)
		var fond: Color = Charte.fond_joueur(n["couleur"])
		var nom: Rect2 = Rect2(r.position.x, r.end.y - HAUTEUR_LIGNE, r.size.x, HAUTEUR_LIGNE)
		Charte.remplir(self, PackedVector2Array([pied + Vector2(-POINTE.x, -2.0), pied + Vector2(POINTE.x, -2.0), pied + Vector2(0.0, POINTE.y)]), fond)
		if bool(n["orbite"]):
			var bosse: Rect2 = _bosse(id)
			Charte.pastille(self, bosse, fond)
			Charte.pastille(self, nom, fond)
			Charte.telephone_barre(self, Rect2(bosse.get_center() - Vector2(20, 22), Vector2(40, 40)), fond)
		else:
			Charte.pastille(self, nom, fond)
		Charte.ecrire(self, str(n["texte"]), nom.get_center(), _police, corps(str(n["texte"]), _police), Charte.ENCRE, 0.5)
	draw_set_transform(Vector2.ZERO)
