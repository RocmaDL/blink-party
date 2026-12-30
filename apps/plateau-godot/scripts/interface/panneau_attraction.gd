class_name PanneauAttraction
extends Control
## Le choix proposé par une attraction, à droite de l’écran, pendant que le joueur décide sur son téléphone : toute la table lit
## les mêmes options, leur prix, et pourquoi l’une est impossible. La consigne reste sur le téléphone : la carte du bas dit déjà
## « choisit… ». Quand il a choisi, son option prend sa couleur et s’avance ; les autres pâlissent.
## La Pie a sa propre mise en page : une ligne par victime, une colonne par butin. Les victimes la regardent.

const LARGEUR: float = Cadrage.PANNEAU - ZoneEcran.ECART
const MARGE: float = 32.0
const TAILLE_NOM: int = 84
const TAILLE_OPTION: int = 46
const TAILLE_PRIX: int = 56
const TAILLE_DETAIL: int = 36
## Le serveur parle au joueur, sur son téléphone ; la télé parle de lui à toute la table.
const A_LA_TABLE: Dictionary = {"Il te manque": "Il manque", "sur ta Pousse te paie": "dessus paie", "Tes ": "Ses "}
const MILIEU_NOM: float = 94.0
const HAUT_OPTIONS: float = 158.0
const HAUTEUR_OPTION: float = 92.0
const COTE_PIECE: float = 50.0
## Ce que gagne l’option choisie, de chaque côté.
const AVANCE: float = 14.0
const COCHE: float = 40.0
## La bulle du panier, pendant la cueillette (`SceneAttraction`).
const ARGENT: Color = Charte.PAPIER

var nom: String = ""
var options: Array[Dictionary] = []
## Option retenue par le joueur, vide tant qu’il réfléchit.
var choisie: String = "":
	set(id):
		if id != choisie:
			choisie = id
			_choisi_depuis = 0.0
			var victime: PionVivant = _pions.get(id.get_slice(":", 1)) as PionVivant
			if victime != null:
				victime.sauter(2.0)
## Joueur -> { pseudo, couleur, image }, pour les options qui visent quelqu’un.
var joueurs: Dictionary = {}
var _couleur: Color = Charte.CREUX    # celle de qui choisit
var _police: Font = Polices.texte(700)
var _police_forte: Font = Polices.titre()
var _police_prix: Font = Polices.titre()
var _piece: Texture2D = Charte.image(Charte.PIECE)
var _oeil: Texture2D = Charte.image(Charte.OEIL)
var _pions: Dictionary = {}           # victime -> PionVivant
var _choisi_depuis: float = 0.0


func _init() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	size = Vector2(LARGEUR, 400.0)


func _ready() -> void:
	scale = Vector2(1.0, 0.08)
	create_tween().tween_property(self, "scale", Vector2.ONE, 0.5).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)


## `a` : `EtatPublic.attraction`.
func montrer(a: Dictionary) -> void:
	nom = str(a.get("nom", ""))
	options = lire_options(a.get("options", []))
	var moi: Dictionary = joueurs.get(str(a.get("joueurId", "")), {})
	if not moi.is_empty():
		_couleur = Charte.fond_joueur(moi["couleur"])
	size = Vector2(LARGEUR, hauteur())
	pivot_offset = size * 0.5    # il s’ouvre par le milieu
	_placer_les_victimes()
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

func hauteur() -> float:
	var y: float = HAUT_OPTIONS
	for r: Dictionary in rangees():
		y = maxf(y, (r["rect"] as Rect2).end.y)
	return y + 30.0 + Charte.TRANCHE


## Place de chaque option : [{ rect, option, titre, detail }], et les en-têtes de la Pie.
func rangees() -> Array[Dictionary]:
	var res: Array[Dictionary] = []
	var y: float = HAUT_OPTIONS
	var large: float = LARGEUR - 2.0 * MARGE
	if en_colonnes():
		var lignes: Array[Dictionary] = par_victime(options)
		var h: float = clampf((ZoneEcran.etiquettes().end.y - ZoneEcran.MARGE_HAUT - y - 96.0 - 62.0) / maxf(lignes.size(), 1) - 6.0, 44.0, 80.0)
		var x_pieces: float = MARGE + large - CELLULES[0] - CELLULES[1] - ECART_CELLULES
		res.append({"rect": Rect2(MARGE, y, large, 94.0), "entete": true, "x": x_pieces})
		y += 102.0
		for l: Dictionary in lignes:
			res.append({"rect": Rect2(MARGE, y, large, h), "victime": l, "x": x_pieces})
			y += h + 6.0
		return res
	for o: Dictionary in options:
		var detail: Dictionary = CadreTexte.mesurer(_detail(o), _police, TAILLE_DETAIL, large - 56.0, 2) if _detail(o) != "" else {}
		var haut: float = HAUTEUR_OPTION
		if not detail.is_empty():
			haut += (detail["boite"] as Vector2).y - 6.0
		res.append({"rect": Rect2(MARGE, y, large, haut), "option": o, "detail": detail})
		y += haut + 14.0
	return res


## Largeurs des colonnes « pièces » et « Blink » : « gratuit » et « Protégé » y tiennent à 36 px, et il reste assez pour un nom de
## douze lettres.
const CELLULES: Array[float] = [126.0, 146.0]
const ECART_CELLULES: float = 8.0
const PICTO: float = 52.0


static func _cellule(k: int, x: float, y: float, h: float) -> Rect2:
	return Rect2(x + k * (CELLULES[0] + ECART_CELLULES), y, CELLULES[k], h)


## Place du nom d’une victime, à droite de son dessin (abscisse, largeur).
static func _place_nom(rect: Rect2, x: float) -> Vector2:
	var gauche: float = rect.position.x + PICTO + 8.0
	return Vector2(gauche, x - 6.0 - gauche)


## Sous le nom de l’option : pourquoi elle est impossible, ou ce qu’elle fait.
static func _detail(o: Dictionary) -> String:
	var dit: String = str(o.get("detail", "")) if bool(o.get("disponible", true)) else str(o.get("raison", "Impossible"))
	for tu: String in A_LA_TABLE:
		dit = dit.replace(tu, A_LA_TABLE[tu])
	return Recit.typo(dit)


## Les pions des victimes, tournés vers la Pie, à gauche du panneau.
func _placer_les_victimes() -> void:
	for r: Dictionary in rangees():
		if not r.has("victime"):
			continue
		var id: String = r["victime"]["id"]
		var pion: PionVivant = _pions.get(id) as PionVivant
		if pion == null:
			pion = PionVivant.new()
			pion.respire = false
			pion.size = Vector2(PICTO, PICTO)
			pion.montrer((joueurs.get(id, {}) as Dictionary).get("image") as Texture2D)
			pion.regarder(PionVivant.GAUCHE)
			add_child(pion)
			_pions[id] = pion
		var rect: Rect2 = r["rect"]
		pion.position = Vector2(rect.position.x, rect.get_center().y - PICTO * 0.5)


# ---------------------------------------------------------------- dessin

func _process(delta: float) -> void:
	_choisi_depuis += delta
	for id: String in _pions:
		(_pions[id] as PionVivant).modulate.a = _force_de(choisie == "" or choisie.ends_with(":" + id))
	queue_redraw()


func _draw() -> void:
	Charte.carte(self, Rect2(Vector2.ZERO, size), Charte.PAPIER, Charte.PANNEAU)
	var t: Array = Charte.titre_pour(nom, TAILLE_NOM, LARGEUR - 2.0 * MARGE)
	Charte.ecrire(self, nom, Vector2(LARGEUR * 0.5, MILIEU_NOM), t[0], t[1], Charte.ENCRE, 0.5)
	for r: Dictionary in rangees():
		if r.has("entete"):
			_entetes(r)
		elif r.has("victime"):
			_victime(r)
		else:
			_option(r)


## Ce que le choix écarte pâlit.
func _force_de(concerne: bool) -> float:
	return 1.0 if concerne else lerpf(1.0, 0.3, clampf(_choisi_depuis / 0.2, 0.0, 1.0))


## L’aplat d’une option : creux si elle est libre, rien si elle est impossible, la couleur du joueur si elle est choisie. Rend l’encre.
func _aplat(o: Dictionary, r: Rect2) -> Color:
	var libre: bool = bool(o.get("disponible", true))
	var moi: bool = choisie != "" and str(o.get("id", "")) == choisie
	var force: float = _force_de(choisie == "" or moi)
	if moi:
		var avance: float = AVANCE * Charte.ressort(_choisi_depuis / 0.45)
		Charte.carte(self, r.grow_individual(avance, 0.0, avance, 0.0), _couleur, Charte.TOUCHE, 5.0)
	elif libre:
		Charte.carte(self, r, Color(Charte.CREUX, force), Charte.TOUCHE, 0.0)
	return Color(Charte.ENCRE if libre else Charte.ENCRE_DOUCE, force)


func _option(r: Dictionary) -> void:
	var o: Dictionary = r["option"]
	var rect: Rect2 = r["rect"]
	var encre: Color = _aplat(o, rect)
	var moi: bool = choisie != "" and str(o.get("id", "")) == choisie
	var detail: Dictionary = r["detail"]
	var y: float = rect.position.y + HAUTEUR_OPTION * 0.5 + 2.0
	var gauche: float = rect.position.x + 28.0
	var droite: float = rect.end.x - 26.0
	var prix: int = int(o.get("prix", 0)) if o.get("prix") != null else 0
	if moi:
		_coche(Vector2(droite - COCHE * 0.5, y))
		droite -= COCHE + 20.0
	elif prix > 0:
		var l: float = _large(str(prix), _police_prix, TAILLE_PRIX)
		Charte.ecrire(self, str(prix), Vector2(droite, y), _police_prix, TAILLE_PRIX, encre, 1.0)
		draw_texture_rect(_piece, Rect2(droite - l - COTE_PIECE - 10.0, y - COTE_PIECE * 0.5, COTE_PIECE, COTE_PIECE), false, Color(1, 1, 1, encre.a))
		droite -= l + COTE_PIECE + 26.0
	var dit: Dictionary = ajuster(str(o.get("libelle", "")), _police_forte, TAILLE_OPTION, droite - gauche)
	Charte.ecrire(self, dit["texte"], Vector2(gauche, y), _police_forte, dit["taille"], encre)
	if not detail.is_empty():
		var lignes: PackedStringArray = detail["lignes"]
		var pas: float = (detail["boite"] as Vector2).y / lignes.size()
		for i: int in range(lignes.size()):
			var ou: Vector2 = Vector2(gauche, rect.position.y + HAUTEUR_OPTION - 18.0 + pas * (i + 0.5))
			Charte.ecrire(self, lignes[i], ou, _police, int(detail["taille"]), encre if moi else Color(Charte.ENCRE_DOUCE, encre.a))


## Ouverte comme on signe : le petit trait, puis le grand.
func _coche(c: Vector2) -> void:
	var e: float = COCHE * clampf(Charte.ressort(_choisi_depuis / 0.5), 0.0, 1.3)
	draw_polyline(PackedVector2Array([c + Vector2(-0.46, 0.04) * e, c + Vector2(-0.12, 0.36) * e, c + Vector2(0.48, -0.36) * e]), Charte.ENCRE, 10.0, true)


## Au-dessus des colonnes : ce que la Pie rapporte, et ce que cela coûte.
func _entetes(r: Dictionary) -> void:
	var haut: float = (r["rect"] as Rect2).position.y
	var x: float = r["x"]
	var pieces: Rect2 = _cellule(0, x, haut, 48.0)
	draw_texture_rect(_piece, Rect2(pieces.get_center() - Vector2(23, 23), Vector2(46, 46)), false)
	Charte.ecrire(self, "gratuit", pieces.get_center() + Vector2(0.0, 47.0), _police_forte, TAILLE_DETAIL, Charte.ENCRE_DOUCE, 0.5)
	var c: Vector2 = _cellule(1, x, haut, 48.0).get_center()
	draw_texture_rect(_oeil, Rect2(c - Vector2(35, 25), Vector2(70, 49)), false)
	var prix: int = prix_blink()
	if prix > 0:
		var g: float = c.x - (_large(str(prix), _police_forte, 38) + 42.0) * 0.5
		draw_texture_rect(_piece, Rect2(g, c.y + 29.0, 36, 36), false)
		Charte.ecrire(self, str(prix), Vector2(g + 42.0, c.y + 47.0), _police_forte, 38)


## Le Blink coûte le même prix chez tout le monde.
func prix_blink() -> int:
	for o: Dictionary in options:
		if str(o.get("id", "")).begins_with("blink:"):
			return int(o.get("prix", 0))
	return 0


func _victime(r: Dictionary) -> void:
	var rect: Rect2 = r["rect"]
	var v: Dictionary = r["victime"]
	var force: float = _force_de(choisie == "" or choisie.ends_with(":" + str(v["id"])))
	var ou: Vector2 = _place_nom(rect, r["x"])
	var dit: Dictionary = ajuster(str((joueurs.get(v["id"], {}) as Dictionary).get("pseudo", "")), _police_forte, 40, ou.y)
	Charte.ecrire(self, dit["texte"], Vector2(ou.x, rect.get_center().y), _police_forte, dit["taille"], Color(Charte.ENCRE, force))
	for k: int in range(2):
		var cle: String = ["pieces", "blink"][k]
		var c: Rect2 = _cellule(k, r["x"], rect.position.y, rect.size.y)
		var libre: bool = v.has(cle) and bool((v[cle] as Dictionary).get("disponible", true))
		var encre: Color = _aplat(v[cle], c) if v.has(cle) else Charte.ENCRE_DOUCE
		var mot: String = texte_cellule(v[cle]) if v.has(cle) else ""
		Charte.ecrire(self, mot, c.get_center(), _police_forte, 42 if libre else TAILLE_DETAIL, encre, 0.5)


## Dans la case d’une victime : ce qu’on lui prendrait, ou pourquoi c’est impossible, en un mot. Trop cher : rien, le prix est en tête de
## colonne.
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
	return "Absent" if raison.begins_with("En veille") else ""


## Trop long : la police baisse jusqu’à 36 px, puis le texte est coupé par « … ».
static func ajuster(t: String, police: Font, voulue: int, place: float) -> Dictionary:
	var taille: int = voulue
	while taille > CadreTexte.TAILLE_MIN and _large(t, police, taille) > place:
		taille -= 1
	var texte: String = t
	while texte.length() > 1 and _large(texte + ("" if texte == t else "…"), police, taille) > place:
		texte = texte.left(-1).strip_edges()
	return {"texte": texte if texte == t else texte + "…", "taille": taille}


static func _large(t: String, police: Font, taille: int) -> float:
	return Charte.large(t, police, taille)
