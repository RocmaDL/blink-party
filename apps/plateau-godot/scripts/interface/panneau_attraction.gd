class_name PanneauAttraction
extends Control
## Le choix proposé par une attraction, à droite de l’écran, pendant que le joueur décide sur son téléphone : toute la table lit
## les mêmes options, leur prix, et pourquoi l’une est impossible. Quand il a choisi, son option reste seule en lumière.
## La Pie a sa propre mise en page : une ligne par victime, une colonne par butin.

const NUIT: Color = Color("0E1652")
const RELEVE: Color = Color("1C2A86")
const TRAIT: Color = Color("6D78C8")
const LAMPE: Color = Color("FFF3D6")
const BRUME: Color = Color("B9C2F0")
const ARGENT: Color = Color("DCE3FF")
const TURQUOISE: Color = Color("33D69F")
const LARGEUR: float = Cadrage.PANNEAU - ZoneEcran.ECART
const MARGE: float = 32.0
const TAILLE_NOM: int = 50
const TAILLE_CONSIGNE: int = 40
const TAILLE_OPTION: int = 42
const TAILLE_DETAIL: int = 36
const HAUTEUR_BARRE: float = 12.0
const IMAGE_PIECE: Texture2D = preload("res://assets/pictos/piece.svg")
const IMAGE_BLINK: Texture2D = preload("res://assets/pictos/blink-ouvert.svg")

var nom: String = ""
var consigne: String = ""
var options: Array[Dictionary] = []
## Option retenue par le joueur, vide tant qu’il réfléchit.
var choisie: String = ""
var reste: float = 0.0
## Joueur -> { pseudo, couleur, image }, pour les options qui visent quelqu’un.
var joueurs: Dictionary = {}
var _police: Font = Polices.texte(700)
var _police_titre: Font = Polices.titre(700)
var _pouls: float = 0.0


func _init() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	size = Vector2(LARGEUR, 400.0)


## `a` : `EtatPublic.attraction`.
func montrer(a: Dictionary) -> void:
	nom = str(a.get("nom", ""))
	consigne = Recit.typo(str(a.get("consigne", "")))
	options = lire_options(a.get("options", []))
	size = Vector2(LARGEUR, hauteur())
	queue_redraw()


static func lire_options(brutes: Variant) -> Array[Dictionary]:
	var res: Array[Dictionary] = []
	if typeof(brutes) != TYPE_ARRAY:
		return res
	for o: Variant in brutes:
		if typeof(o) == TYPE_DICTIONARY:
			res.append(o as Dictionary)
	return res


## Options de la Pie, rangées par victime : [{ id, pieces: option, blink: option }].
static func par_victime(liste: Array[Dictionary]) -> Array[Dictionary]:
	var res: Array[Dictionary] = []
	for o: Dictionary in liste:
		var id: String = str(o.get("joueurId", ""))
		if id == "":
			continue
		var ligne: Dictionary = {}
		for r: Dictionary in res:
			if r["id"] == id:
				ligne = r
		if ligne.is_empty():
			ligne = {"id": id}
			res.append(ligne)
		ligne["blink" if str(o["id"]).begins_with("blink:") else "pieces"] = o
	return res


## Une colonne par butin dès qu’il y a des victimes.
func en_colonnes() -> bool:
	return options.any(func(o: Dictionary) -> bool: return str(o.get("joueurId", "")) != "")


# ---------------------------------------------------------------- mise en page (testée)

func _lignes_consigne() -> Dictionary:
	return CadreTexte.mesurer(consigne, _police, TAILLE_CONSIGNE, LARGEUR - 2.0 * MARGE, 3)


func _haut_options() -> float:
	var c: Dictionary = _lignes_consigne()
	return 26.0 + 64.0 + ((c["boite"] as Vector2).y + 18.0 if consigne != "" else 0.0)


func hauteur() -> float:
	var y: float = _haut_options()
	for r: Dictionary in rangees():
		y = maxf(y, (r["rect"] as Rect2).end.y)
	return y + 24.0 + HAUTEUR_BARRE + 26.0


## Place de chaque option : [{ rect, option, titre, detail }], et les en-têtes de la Pie.
func rangees() -> Array[Dictionary]:
	var res: Array[Dictionary] = []
	var y: float = _haut_options()
	var large: float = LARGEUR - 2.0 * MARGE
	if en_colonnes():
		var lignes: Array[Dictionary] = par_victime(options)
		var h: float = clampf((ZoneEcran.etiquettes().end.y - ZoneEcran.MARGE_HAUT - y - 96.0 - 62.0) / maxf(lignes.size(), 1) - 6.0, 44.0, 72.0)
		var x_pieces: float = MARGE + large - CELLULES[0] - CELLULES[1] - ECART_CELLULES
		res.append({"rect": Rect2(MARGE, y, large, 88.0), "entete": true, "x": x_pieces})
		y += 96.0
		for l: Dictionary in lignes:
			res.append({"rect": Rect2(MARGE, y, large, h), "victime": l, "x": x_pieces})
			y += h + 6.0
		return res
	for o: Dictionary in options:
		var detail: Dictionary = CadreTexte.mesurer(_detail(o), _police, TAILLE_DETAIL, large - 48.0, 2) if _detail(o) != "" else {}
		var haut: float = 80.0
		if not detail.is_empty():
			haut = 122.0 if (detail["lignes"] as PackedStringArray).size() == 1 else 82.0 + (detail["boite"] as Vector2).y
		res.append({"rect": Rect2(MARGE, y, large, haut), "option": o, "detail": detail})
		y += haut + 12.0
	return res


## Largeurs des colonnes « pièces » et « Blink » : « gratuit » et « Protégé » y tiennent à 36 px, et il reste assez pour un nom de
## douze lettres.
const CELLULES: Array[float] = [126.0, 146.0]
const ECART_CELLULES: float = 8.0
const PICTO: float = 44.0


static func _cellule(k: int, x: float, y: float, h: float) -> Rect2:
	return Rect2(x + k * (CELLULES[0] + ECART_CELLULES), y, CELLULES[k], h)


## Place du nom d’une victime, à droite de son dessin (abscisse, largeur).
static func _place_nom(rect: Rect2, x: float) -> Vector2:
	var gauche: float = rect.position.x + PICTO + 10.0
	return Vector2(gauche, x - 8.0 - gauche)


## Sous le nom de l’option : pourquoi elle est impossible, ou ce qu’elle fait.
static func _detail(o: Dictionary) -> String:
	if not bool(o.get("disponible", true)):
		return Recit.typo(str(o.get("raison", "Impossible")))
	return Recit.typo(str(o.get("detail", "")))


# ---------------------------------------------------------------- dessin

func _process(delta: float) -> void:
	_pouls += delta
	queue_redraw()


func _draw() -> void:
	draw_style_box(_style(NUIT, TRAIT, 4, 32), Rect2(Vector2.ZERO, size))
	_ecrire(nom, Vector2(MARGE, 26.0 + 30.0), _police_titre, _taille_nom(), LAMPE)
	if consigne != "":
		var c: Dictionary = _lignes_consigne()
		var y: float = 26.0 + 64.0
		var pas: float = (c["boite"] as Vector2).y / maxf((c["lignes"] as PackedStringArray).size(), 1)
		for l: String in c["lignes"]:
			_ecrire(l, Vector2(MARGE, y + pas * 0.5), _police, int(c["taille"]), BRUME)
			y += pas
	for r: Dictionary in rangees():
		if r.has("entete"):
			_entetes(r)
		elif r.has("victime"):
			_victime(r)
		else:
			_option(r)
	if choisie == "" and reste > 0.0:
		var b: Rect2 = Rect2(MARGE, size.y - 26.0 - HAUTEUR_BARRE, size.x - 2.0 * MARGE, HAUTEUR_BARRE)
		draw_style_box(_style(RELEVE, RELEVE, 0, 6), b)
		draw_style_box(_style(TURQUOISE, TURQUOISE, 0, 6), Rect2(b.position, Vector2(maxf(b.size.x * reste, HAUTEUR_BARRE), HAUTEUR_BARRE)))


func _taille_nom() -> int:
	return int(CadreTexte.mesurer(nom, _police_titre, TAILLE_NOM, LARGEUR - 2.0 * MARGE, 1)["taille"])


## Couleurs d’une option : libre, impossible, choisie, ou écartée par le choix.
func _habit(o: Dictionary) -> Dictionary:
	var libre: bool = bool(o.get("disponible", true))
	var moi: bool = choisie != "" and str(o.get("id", "")) == choisie
	var force: float = 1.0 if choisie == "" or moi else 0.3
	return {
		"fond": Color(RELEVE if libre else NUIT, force), "bord": LAMPE if moi else Color(RELEVE if libre else TRAIT, force), "epaisseur": 6 if moi else 2,
		"texte": Color(LAMPE if libre else BRUME, force), "second": Color(BRUME, force), "chiffre": Color(ARGENT if libre else BRUME, force), "force": force,
	}


func _option(r: Dictionary) -> void:
	var o: Dictionary = r["option"]
	var rect: Rect2 = r["rect"]
	var h: Dictionary = _habit(o)
	draw_style_box(_style(h["fond"], h["bord"], h["epaisseur"], 20), rect)
	var detail: Dictionary = r["detail"]
	var y: float = rect.position.y + (42.0 if not detail.is_empty() else rect.size.y * 0.5)
	var droite: float = rect.end.x - 22.0
	var prix: int = int(o.get("prix", 0)) if o.get("prix") != null else 0
	if prix > 0:
		var l: float = _large(str(prix), _police_titre, TAILLE_OPTION)
		_ecrire(str(prix), Vector2(droite - l, y), _police_titre, TAILLE_OPTION, h["chiffre"])
		draw_texture_rect(IMAGE_PIECE, Rect2(droite - l - 50.0, y - 20.0, 40, 40), false, Color(1, 1, 1, h["force"]))
		droite -= l + 64.0
	var place: float = droite - rect.position.x - 24.0
	_ecrire_dans(str(o.get("libelle", "")), Vector2(rect.position.x + 24.0, y), TAILLE_OPTION, h["texte"], place)
	if not detail.is_empty():
		var pas: float = (detail["boite"] as Vector2).y / (detail["lignes"] as PackedStringArray).size()
		var yd: float = rect.position.y + 66.0 + pas * 0.5
		for l: String in detail["lignes"]:
			_ecrire(l, Vector2(rect.position.x + 24.0, yd), _police, int(detail["taille"]), h["second"])
			yd += pas


## Au-dessus des colonnes : ce que la Pie rapporte, et ce que cela coûte.
func _entetes(r: Dictionary) -> void:
	var haut: float = (r["rect"] as Rect2).position.y
	var x: float = r["x"]
	draw_texture_rect(IMAGE_PIECE, Rect2(x + CELLULES[0] * 0.5 - 20.0, haut, 40, 40), false)
	_ecrire_au_milieu("gratuit", _cellule(0, x, haut + 42.0, 44.0), TAILLE_DETAIL, BRUME)
	var c: Rect2 = _cellule(1, x, haut, 44.0)
	draw_texture_rect(IMAGE_BLINK, Rect2(c.get_center().x - 30.0, haut - 1.0, 60, 42), false)
	var prix: int = prix_blink()
	if prix > 0:
		var l: float = _large(str(prix), _police_titre, TAILLE_DETAIL)
		var g: float = c.get_center().x - (l + 40.0) * 0.5
		draw_texture_rect(IMAGE_PIECE, Rect2(g, haut + 48.0, 32, 32), false)
		_ecrire(str(prix), Vector2(g + 40.0, haut + 64.0), _police_titre, TAILLE_DETAIL, ARGENT)


## Le Blink coûte le même prix chez tout le monde.
func prix_blink() -> int:
	for o: Dictionary in options:
		if str(o.get("id", "")).begins_with("blink:"):
			return int(o.get("prix", 0))
	return 0


func _victime(r: Dictionary) -> void:
	var rect: Rect2 = r["rect"]
	var v: Dictionary = r["victime"]
	var j: Dictionary = joueurs.get(v["id"], {})
	var concerne: bool = choisie == "" or choisie.ends_with(":" + str(v["id"]))
	var y: float = rect.get_center().y
	var cote: float = minf(rect.size.y, PICTO)
	var nom_: Vector2 = _place_nom(rect, r["x"])
	if j.get("image") is Texture2D:
		draw_texture_rect(j["image"] as Texture2D, Rect2(rect.position.x, y - cote * 0.5, cote, cote), false, Color(1, 1, 1, 1.0 if concerne else 0.3))
	_ecrire_dans(str(j.get("pseudo", "")), Vector2(nom_.x, y), TAILLE_DETAIL, Color(LAMPE, 1.0 if concerne else 0.3), nom_.y)
	for k: int in range(2):
		var cle: String = ["pieces", "blink"][k]
		var c: Rect2 = _cellule(k, r["x"], rect.position.y, rect.size.y)
		if not v.has(cle):
			_ecrire_au_milieu("–", c, TAILLE_DETAIL, Color(BRUME, 0.6))
			continue
		var o: Dictionary = v[cle]
		var h: Dictionary = _habit(o)
		draw_style_box(_style(h["fond"], h["bord"], h["epaisseur"], 16), c)
		_ecrire_au_milieu(texte_cellule(o), c, TAILLE_DETAIL, h["texte"])


## Dans la case d’une victime : ce qu’on lui prendrait, ou pourquoi c’est impossible, en un mot.
static func texte_cellule(o: Dictionary) -> String:
	if bool(o.get("disponible", true)):
		if str(o.get("id", "")).begins_with("blink:"):
			return "+1"
		var combien: RegExMatch = RegEx.create_from_string("\\d+").search(str(o.get("detail", "")))
		return "+%s" % combien.get_string() if combien != null else "+"
	var raison: String = str(o.get("raison", ""))
	if raison.begins_with("Aucun"):
		return "0"
	if raison.begins_with("Protégé"):
		return "Protégé"
	return "Absent" if raison.begins_with("En veille") else "–"


func _ecrire_au_milieu(t: String, r: Rect2, taille: int, couleur: Color) -> void:
	_ecrire(t, Vector2(r.get_center().x - _large(t, _police, taille) * 0.5, r.get_center().y), _police, taille, couleur)


## Écrit à gauche de `p`, centré en hauteur. Trop long : la police baisse jusqu’à 36 px, puis le texte est coupé par « … ».
func _ecrire_dans(t: String, p: Vector2, taille: int, couleur: Color, place: float) -> void:
	_ecrire(ajuster(t, _police, taille, place)["texte"], p, _police, int(ajuster(t, _police, taille, place)["taille"]), couleur)


static func ajuster(t: String, police: Font, voulue: int, place: float) -> Dictionary:
	var taille: int = voulue
	while taille > CadreTexte.TAILLE_MIN and _large(t, police, taille) > place:
		taille -= 1
	var texte: String = t
	while texte.length() > 1 and _large(texte + ("" if texte == t else "…"), police, taille) > place:
		texte = texte.left(-1).strip_edges()
	return {"texte": texte if texte == t else texte + "…", "taille": taille}


func _ecrire(t: String, p: Vector2, police: Font, taille: int, couleur: Color) -> void:
	draw_string(police, Vector2(p.x, p.y + (police.get_ascent(taille) - police.get_descent(taille)) * 0.5), t, HORIZONTAL_ALIGNMENT_LEFT, -1, taille, couleur)


static func _large(t: String, police: Font, taille: int) -> float:
	return police.get_string_size(t, HORIZONTAL_ALIGNMENT_LEFT, -1, taille).x


static func _style(fond: Color, bord: Color, epaisseur: int, rayon: int) -> StyleBoxFlat:
	var s: StyleBoxFlat = StyleBoxFlat.new()
	s.bg_color = fond
	s.border_color = bord
	s.set_border_width_all(epaisseur)
	s.set_corner_radius_all(rayon)
	return s
