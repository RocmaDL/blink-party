class_name ColonneJoueurs
extends Control
## Scores de tout le monde, en colonne à gauche, du premier au dernier (Blinks, puis pièces, puis ordre de passage).
## Pliée pendant qu’un joueur joue : astre, Blinks, pièces. Dépliée avec les noms quand personne ne joue (début de
## tour, annonces) : c’est le moment où l’on relie chaque astre à un nom.
## Le joueur actif a sa ligne remplie de sa couleur. Un score qui change se voit même si le joueur est loin sur le
## plateau : le chiffre défile et « +4 » ou « −2 » s’affiche à côté de la ligne. Le classement se réordonne au joueur suivant.
## Les paris réglés d’un coup ont une pastille claire, « +8 3 d’affilée » (`montrer_paris`) : le jeu, lui, a la sienne, sombre.

const NUIT: Color = Color("0E1652")
const LAMPE: Color = Color("FFF3D6")
const ARGENT: Color = Color("DCE3FF")
const PERTE: Color = Color("FF6B4A")
const JAUNE: Color = Color("FFD23F")
const HAUT: float = 112.0
const HAUTEUR: float = 70.0
const ECART: float = 10.0
const COTE_ASTRE: float = 58.0
const COTE_OEIL: Vector2 = Vector2(43, 30)
const COTE_PIECE: float = 38.0
const MARGE_GAUCHE: float = 6.0
const MARGE_DROITE: float = 22.0
## Entre l’astre et la suite, entre une image et son chiffre, entre les Blinks et les pièces.
const ECART_ASTRE: float = 14.0
const ECART_IMAGE: float = 8.0
const ECART_SCORES: float = 18.0
const TAILLE_CHIFFRE: int = 40
const TAILLE_NOM: int = 38
const DUREE_COMPTE: float = 0.6
const DUREE_PLI: float = 0.4
## Le classement bouge après le défilement du chiffre : on voit d’abord le gain, ensuite ce qu’il change.
const ATTENTE_CLASSEMENT: float = 0.9
## Résultat d’un pari : le temps de lire huit pastilles pendant que le pion marche.
const DUREE_PARI: float = 2.5
const FONDU_PARI: float = 0.25
const TAILLE_SERIE: int = 36
const MARGE_PASTILLE: float = 20.0
const ECART_SERIE: float = 14.0
## Perte, écrite sur la pastille claire : `PERTE` y serait trop pâle (2,6:1) ; ce rouge a 5,2:1.
const PERTE_SUR_CLAIR: Color = Color("C62410")


## Une ligne. Les nombres à virgule sont animés ; `blinks` et `pieces` sont les vraies valeurs.
class Ligne:
	extends RefCounted
	var id: String
	var pseudo: String
	var couleur: Color
	var astre: Texture2D
	var blinks: int
	var pieces: int
	var blinks_vus: float
	var pieces_vues: float
	var y: float
	var actif: float = 0.0
	## Changements en cours d’affichage : { "blinks" | "pieces": valeur }, et leur opacité.
	var deltas: Dictionary = {}
	var opacite_delta: float = 0.0
	var tween_delta: Tween
	## Pari réglé en cours d’affichage : « +8 » ou « −14 », puis « 3 d’affilée » (ou rien).
	var pari: String = ""
	var pari_perdu: bool = false
	var pari_serie: String = ""
	var opacite_pari: float = 0.0
	var tween_pari: Tween


var _lignes: Dictionary = {}          # id -> Ligne
var _ordre: Array[String] = []        # du premier au dernier
var _passage: Array[String] = []
var _actif_id: String = ""
var _pli: float = 0.0                 # 0 : pliée, 1 : dépliée avec les noms
var _pli_voulu: float = -1.0
var _tween_pli: Tween
var _tween_ordre: Tween
var _police_nom: Font
var _police_chiffre: Font
var _oeil: Texture2D
var _piece: Texture2D


func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	set_anchors_preset(Control.PRESET_FULL_RECT)
	_police_nom = Polices.texte(700)
	_police_chiffre = Polices.titre(800)
	_oeil = load("res://assets/pictos/blink-ouvert.svg") as Texture2D
	_piece = load("res://assets/pictos/piece.svg") as Texture2D


## Retire toutes les lignes (nouvelle liste de joueurs).
func vider() -> void:
	_lignes.clear()
	_ordre.clear()
	_passage.clear()
	_actif_id = ""
	_pli_voulu = -1.0
	queue_redraw()


## `joueurs` : tableau de {id, pseudo, astre, couleur: Color, couleur_nom, blinks, pieces}. `actif_id` vide : personne ne joue.
func afficher(joueurs: Array, actif_id: String) -> void:
	for j: Dictionary in joueurs:
		var id: String = str(j["id"])
		if not _lignes.has(id):
			_ajouter(j)
			continue
		var l: Ligne = _lignes[id]
		var changes: Dictionary = {}
		for cle: String in ["blinks", "pieces"]:
			var valeur: int = int(j.get(cle, 0))
			var delta: int = valeur - int(l.get(cle))
			if delta != 0:
				changes[cle] = delta
				l.set(cle, valeur)
		if not changes.is_empty():
			_montrer_changement(l, changes)
	# le classement ne bouge qu’entre deux joueurs : pendant un achat, une ligne descendrait (pièces dépensées) puis
	# remonterait (Blink gagné) sous les yeux de tout le monde
	var changement: bool = actif_id != _actif_id
	if changement:
		_actif_id = actif_id
		effacer_paris()
		for l: Ligne in _lignes.values():
			create_tween().tween_property(l, "actif", 1.0 if l.id == actif_id else 0.0, 0.25)
	_plier(actif_id != "")
	if changement or actif_id == "":
		_classer()


## Ordre de passage : départage les ex æquo du classement (au départ, tout le monde l’est). Il arrive avec chaque état du
## serveur : le même ordre ne reclasse rien, sinon les lignes bougeraient pendant le tour d’un joueur.
func ordonner(ids: PackedStringArray) -> void:
	if ids == PackedStringArray(_passage):
		return
	_passage.assign(Array(ids))
	_classer()


## Les paris sur le dé qui vient de s’arrêter : [{ id, delta, pieces, serie, bonus }]. Le chiffre défile jusqu’à `pieces`, une pastille
## claire dit de combien pendant `DUREE_PARI`. Toutes ensemble : elles répondent à la même question, « et moi ? ».
func montrer_paris(resultats: Array[Dictionary]) -> void:
	for r: Dictionary in resultats:
		var l: Ligne = _lignes.get(str(r["id"])) as Ligne
		if l == null:
			continue
		l.pieces = int(r["pieces"])
		_compter(l)
		_tuer(l.tween_delta)    # l’état du serveur a pu passer juste avant : une seule pastille par ligne
		l.opacite_delta = 0.0
		_tuer(l.tween_pari)
		l.opacite_pari = 0.0
		var delta: int = int(r["delta"])
		l.pari = signe(delta) if delta != 0 else ""    # mise offerte perdue, ou rendue : rien à dire ici
		l.pari_perdu = delta < 0
		l.pari_serie = "%d d’affilée" % int(r["serie"]) if int(r.get("bonus", 0)) > 0 else ""
		if l.pari == "" or _devant_l_etal():
			continue
		l.tween_pari = create_tween()
		l.tween_pari.tween_property(l, "opacite_pari", 1.0, 0.15)
		l.tween_pari.tween_interval(DUREE_PARI - 0.15 - FONDU_PARI)
		l.tween_pari.tween_property(l, "opacite_pari", 0.0, FONDU_PARI)


## Joueur suivant, colonne qui se déplie ou se réordonne, titre qui a besoin de la place : les pastilles s’en vont en fondu.
func effacer_paris() -> void:
	for l: Ligne in _lignes.values():
		if l.opacite_pari <= 0.0 and (l.tween_pari == null or not l.tween_pari.is_running()):
			continue
		_tuer(l.tween_pari)
		l.tween_pari = create_tween()
		l.tween_pari.tween_property(l, "opacite_pari", 0.0, FONDU_PARI * l.opacite_pari)


## Places des pastilles de paris affichées : le compteur du pion et les titres les évitent.
func rects_paris() -> Array[Rect2]:
	var res: Array[Rect2] = []
	var large: float = -1.0
	for l: Ligne in _lignes.values():
		if l.opacite_pari > 0.01:
			large = large if large >= 0.0 else largeur()
			res.append(_rect_pari(l, large))
	return res


## Place prise à l’écran : les étiquettes des pions et les titres l’évitent.
func rect() -> Rect2:
	if _lignes.is_empty():
		return Rect2()
	return Rect2(ZoneEcran.MARGE_X, HAUT, largeur(), _lignes.size() * (HAUTEUR + ECART) - ECART)


## Largeur des lignes, la même pour toutes : les scores restent alignés.
func largeur(pli: float = -1.0) -> float:
	var p: float = pli if pli >= 0.0 else _pli
	var c: Vector2 = _colonnes()
	return MARGE_GAUCHE + COTE_ASTRE + ECART_ASTRE + p * (_largeur_noms() + ECART_ASTRE) + COTE_OEIL.x + ECART_IMAGE + c.x + ECART_SCORES + COTE_PIECE + ECART_IMAGE + c.y + MARGE_DROITE


## Largeur une fois le pliage en cours terminé (les titres se placent d’après elle).
func largeur_finale() -> float:
	return largeur(maxf(_pli_voulu, 0.0))


func _ajouter(j: Dictionary) -> void:
	var l: Ligne = Ligne.new()
	l.id = str(j["id"])
	l.pseudo = str(j["pseudo"])
	l.couleur = j["couleur"]
	l.astre = PictosPions.texture(str(j["astre"]), j["couleur"], str(j.get("couleur_nom", "")))
	l.blinks = int(j.get("blinks", 0))
	l.pieces = int(j.get("pieces", 0))
	l.blinks_vus = l.blinks
	l.pieces_vues = l.pieces
	l.y = HAUT + _ordre.size() * (HAUTEUR + ECART)
	_lignes[l.id] = l
	_ordre.append(l.id)


func _plier(plier: bool) -> void:
	var voulu: float = 0.0 if plier else 1.0
	if voulu == _pli_voulu:
		return
	var premier: bool = _pli_voulu < 0.0
	_pli_voulu = voulu
	effacer_paris()
	_tuer(_tween_pli)
	if premier:
		_pli = voulu
		return
	_tween_pli = create_tween()
	_tween_pli.tween_property(self, "_pli", voulu, DUREE_PLI).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_IN_OUT)


func _classer() -> void:
	var ordre: Array[String] = _ordre.duplicate()
	ordre.sort_custom(func(a: String, b: String) -> bool: return passe_devant(_lignes[a] as Ligne, _lignes[b] as Ligne, _passage))
	if ordre == _ordre:
		return
	_ordre = ordre
	effacer_paris()
	_tuer(_tween_ordre)
	_tween_ordre = create_tween()
	_tween_ordre.tween_interval(ATTENTE_CLASSEMENT)
	_tween_ordre.set_parallel(true)
	for i: int in range(_ordre.size()):
		var pas: PropertyTweener = _tween_ordre.tween_property(_lignes[_ordre[i]], "y", HAUT + i * (HAUTEUR + ECART), 0.5)
		pas.set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_IN_OUT).set_delay(ATTENTE_CLASSEMENT)


static func passe_devant(a: Ligne, b: Ligne, passage: Array[String]) -> bool:
	if a.blinks != b.blinks:
		return a.blinks > b.blinks
	if a.pieces != b.pieces:
		return a.pieces > b.pieces
	var ia: int = passage.find(a.id)
	var ib: int = passage.find(b.id)
	return ia < ib if ia != ib else a.id < b.id


## « +4 », « −2 ».
static func signe(n: int) -> String:
	return "%s%d" % ["+" if n > 0 else "\u2212", absi(n)]


## Les chiffres défilent jusqu’aux vraies valeurs.
func _compter(l: Ligne) -> void:
	var t: Tween = create_tween().set_parallel(true)
	t.tween_property(l, "blinks_vus", float(l.blinks), DUREE_COMPTE)
	t.tween_property(l, "pieces_vues", float(l.pieces), DUREE_COMPTE)


## Devant l’étal de la Station, une pastille mordrait sur les objets.
func _devant_l_etal() -> bool:
	return is_inside_tree() and get_tree().get_first_node_in_group(SceneStation.GROUPE) != null


static func _tuer(t: Tween) -> void:
	if t != null and t.is_valid():
		t.kill()


func _montrer_changement(l: Ligne, changes: Dictionary) -> void:
	_compter(l)
	_tuer(l.tween_pari)    # la nouvelle prend la place du pari
	l.opacite_pari = 0.0
	_tuer(l.tween_delta)
	l.deltas = {} if _devant_l_etal() else changes    # à la Station, la phrase dit déjà le prix payé
	l.opacite_delta = 0.0
	l.tween_delta = create_tween()
	l.tween_delta.tween_property(l, "opacite_delta", 1.0, 0.15)
	l.tween_delta.tween_interval(maxf(Rythme.duree("effet_case") - 0.5, 0.5))
	l.tween_delta.tween_property(l, "opacite_delta", 0.0, 0.25)


func _process(_delta: float) -> void:
	if not _lignes.is_empty() and is_visible_in_tree():
		if _devant_l_etal():
			effacer_paris()
		queue_redraw()


## Largeur des deux colonnes de chiffres : celle du plus grand nombre affiché.
func _colonnes() -> Vector2:
	var chiffres: Vector2i = Vector2i(1, 2)
	for l: Ligne in _lignes.values():
		chiffres.x = maxi(chiffres.x, str(maxi(l.blinks, roundi(l.blinks_vus))).length())
		chiffres.y = maxi(chiffres.y, str(maxi(l.pieces, roundi(l.pieces_vues))).length())
	return Vector2(_large("0".repeat(chiffres.x), _police_chiffre, TAILLE_CHIFFRE), _large("0".repeat(chiffres.y), _police_chiffre, TAILLE_CHIFFRE))


func _largeur_noms() -> float:
	var l_max: float = 0.0
	for l: Ligne in _lignes.values():
		l_max = maxf(l_max, _large(l.pseudo, _police_nom, TAILLE_NOM))
	return l_max


static func _large(texte: String, police: Font, taille: int) -> float:
	return ceilf(police.get_string_size(texte, HORIZONTAL_ALIGNMENT_LEFT, -1, taille).x)


func _draw() -> void:
	var large: float = largeur()
	var colonnes: Vector2 = _colonnes()
	var noms: float = _largeur_noms()
	# un seul panneau derrière toutes les lignes : le décor ne scintille plus dans les interstices
	if not _ordre.is_empty():
		var haut: float = INF
		var bas: float = -INF
		for l: Ligne in _lignes.values():
			haut = minf(haut, l.y)
			bas = maxf(bas, l.y + HAUTEUR)
		draw_style_box(_pastille(NUIT), Rect2(ZoneEcran.MARGE_X, haut, large, bas - haut))
	# la ligne active en dernier : elle passe devant quand le classement bouge
	var ids: Array[String] = _ordre.duplicate()
	if ids.has(_actif_id):
		ids.erase(_actif_id)
		ids.append(_actif_id)
	for id: String in ids:
		_dessiner(_lignes[id], large, colonnes, noms)


func _dessiner(l: Ligne, large: float, colonnes: Vector2, noms: float) -> void:
	var r: Rect2 = Rect2(ZoneEcran.MARGE_X, l.y, large, HAUTEUR)
	var milieu: float = r.get_center().y
	draw_style_box(_pastille(NUIT.lerp(l.couleur, l.actif)), r)
	var x: float = r.position.x + MARGE_GAUCHE
	draw_texture_rect(l.astre, Rect2(x, milieu - COTE_ASTRE * 0.5, COTE_ASTRE, COTE_ASTRE), false)
	x += COTE_ASTRE + ECART_ASTRE
	if _pli > 0.01:
		var teinte: Color = l.couleur.lerp(NUIT, l.actif)
		# le nom apparaît dans la seconde moitié du mouvement : jamais écrit par-dessus les scores
		teinte.a = clampf(_pli * 2.0 - 1.0, 0.0, 1.0)
		_ecrire(l.pseudo, x, milieu, _police_nom, TAILLE_NOM, teinte)
		x += _pli * (noms + ECART_ASTRE)
	var encre: Color = LAMPE.lerp(NUIT, l.actif)
	draw_texture_rect(_oeil, Rect2(Vector2(x, milieu - COTE_OEIL.y * 0.5), COTE_OEIL), false)
	x += COTE_OEIL.x + ECART_IMAGE
	_ecrire(str(roundi(l.blinks_vus)), x, milieu, _police_chiffre, TAILLE_CHIFFRE, encre)
	x += colonnes.x + ECART_SCORES
	draw_texture_rect(_piece, Rect2(x, milieu - COTE_PIECE * 0.5, COTE_PIECE, COTE_PIECE), false)
	x += COTE_PIECE + ECART_IMAGE
	_ecrire(str(roundi(l.pieces_vues)), x, milieu, _police_chiffre, TAILLE_CHIFFRE, encre)
	if l.opacite_delta > 0.01:
		_dessiner_delta(l, r)
	if l.opacite_pari > 0.01:
		_dessiner_pari(l, large)


## « +4 » et sa pièce, « +1 » et son œil, à droite de la ligne, le temps de les lire.
func _dessiner_delta(l: Ligne, r: Rect2) -> void:
	var x: float = r.end.x + 12.0 - 16.0 * (1.0 - l.opacite_delta)
	var voile: Color = Color(1, 1, 1, l.opacite_delta)
	for cle: String in l.deltas.keys():
		var n: int = l.deltas[cle]
		var texte: String = signe(n)
		var image: Vector2 = COTE_OEIL if cle == "blinks" else Vector2(COTE_PIECE, COTE_PIECE)
		var l_texte: float = _large(texte, _police_chiffre, TAILLE_CHIFFRE)
		var boite: Rect2 = Rect2(x, r.position.y + 5.0, 20.0 + l_texte + ECART_IMAGE + image.x + 18.0, HAUTEUR - 10.0)
		draw_style_box(_pastille(Color(NUIT, l.opacite_delta)), boite)
		var teinte: Color = PERTE if n < 0 else (JAUNE if cle == "blinks" else ARGENT)
		_ecrire(texte, x + 20.0, r.get_center().y, _police_chiffre, TAILLE_CHIFFRE, Color(teinte, l.opacite_delta))
		draw_texture_rect(_oeil if cle == "blinks" else _piece, Rect2(Vector2(x + 20.0 + l_texte + ECART_IMAGE, r.get_center().y - image.y * 0.5), image), false, voile)
		x = boite.end.x + 8.0


## `colonne` : la largeur des lignes, la même pour toutes.
func _rect_pari(l: Ligne, colonne: float) -> Rect2:
	var large: float = 2.0 * MARGE_PASTILLE + _large(l.pari, _police_chiffre, TAILLE_CHIFFRE)
	if l.pari_serie != "":
		large += ECART_SERIE + _large(l.pari_serie, _police_nom, TAILLE_SERIE)
	return Rect2(ZoneEcran.MARGE_X + colonne + 12.0 - 16.0 * (1.0 - l.opacite_pari), l.y + 5.0, large, HAUTEUR - 10.0)


## « −14 » ou « +8 3 d’affilée », nuit sur clair, à droite de la ligne. Le signe dit la perte, le rouge ne fait que l’appuyer.
func _dessiner_pari(l: Ligne, colonne: float) -> void:
	var boite: Rect2 = _rect_pari(l, colonne)
	var milieu: float = boite.get_center().y
	draw_style_box(_pastille(Color(LAMPE, l.opacite_pari)), boite)
	var x: float = boite.position.x + MARGE_PASTILLE
	_ecrire(l.pari, x, milieu, _police_chiffre, TAILLE_CHIFFRE, Color(PERTE_SUR_CLAIR if l.pari_perdu else NUIT, l.opacite_pari))
	if l.pari_serie != "":
		x += _large(l.pari, _police_chiffre, TAILLE_CHIFFRE) + ECART_SERIE
		_ecrire(l.pari_serie, x, milieu, _police_nom, TAILLE_SERIE, Color(NUIT, l.opacite_pari))


func _ecrire(texte: String, x: float, milieu: float, police: Font, taille: int, couleur: Color) -> void:
	var y: float = milieu + (police.get_ascent(taille) - police.get_descent(taille)) * 0.5
	draw_string(police, Vector2(x, y), texte, HORIZONTAL_ALIGNMENT_LEFT, -1, taille, couleur)


func _pastille(fond: Color) -> StyleBoxFlat:
	var s: StyleBoxFlat = StyleBoxFlat.new()
	s.bg_color = fond
	s.set_corner_radius_all(int(HAUTEUR * 0.5))
	return s
