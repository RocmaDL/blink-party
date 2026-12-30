class_name ColonneJoueurs
extends Control
## Qui gagne ? Une carte de papier à gauche, du premier au dernier (Blinks, puis pièces, puis ordre de passage). L’œil et la pièce ne sont
## dessinés qu’une fois, en tête ; une ligne n’a que le pion et ses deux nombres.
## Pliée pendant qu’un joueur joue ; dépliée avec les noms quand personne ne joue (début de tour, annonces) : c’est le moment où l’on relie
## chaque pion à un nom.
## La ligne du joueur actif prend sa couleur et s’avance, et tous les autres pions le regardent. Un score qui change défile et cligne ;
## « +4 » ne s’affiche à côté que si le pion est hors de l’image, sinon le même gain se lirait à deux endroits. Le classement se réordonne
## au joueur suivant. Les paris réglés d’un coup ont leur pastille, « +8 3 d’affilée » (`montrer_paris`) : le parieur est loin de son pion.
## Devant l’étal de la Station, la carte se referme sur la ligne de l’acheteur : elle dit ce qu’il peut payer, le reste attend.

const HAUT: float = ZoneEcran.MARGE_HAUT
## « Tour n sur N » (écrit par `Interface`), puis l’œil et la pièce.
const TETE: float = 114.0
const MILIEU_TOUR: float = 40.0
const MILIEU_IMAGES: float = 88.0
const PIED: float = 20.0
## Hauteur d’une ligne, et à partir de sept joueurs.
const HAUTEUR: float = 70.0
const HAUTEUR_SERREE: float = 60.0
const COTE_PION: float = 62.0
const COTE_OEIL: Vector2 = Vector2(57, 40)
const COTE_PIECE: float = 40.0
const MARGE_GAUCHE: float = 16.0
const MARGE_DROITE: float = 22.0
const ECART_PION: float = 12.0
const ECART_IMAGE: float = 8.0
const ECART_SCORES: float = 18.0
## Ce que gagne la ligne active, à gauche et à droite, et son pion.
const AVANCE: Vector2 = Vector2(10, 20)
const PION_ACTIF: float = 1.3
const TAILLE_CHIFFRE: int = 42
const TAILLE_NOM: int = 38
const DUREE_COMPTE: float = 0.6
const DUREE_PLI: float = 0.4
const DUREE_REPLI: float = 0.35
## Le classement bouge après le défilement du chiffre : on voit d’abord le gain, ensuite ce qu’il change.
const ATTENTE_CLASSEMENT: float = 0.9
## Résultat d’un pari : le temps de lire huit pastilles pendant que le pion marche.
const DUREE_PARI: float = 2.5
const FONDU_PARI: float = 0.25
const TAILLE_SERIE: int = 36
const MARGE_PASTILLE: float = 22.0
const ECART_SERIE: float = 14.0


## Une ligne. Les nombres à virgule sont animés ; `blinks` et `pieces` sont les vraies valeurs.
class Ligne:
	extends RefCounted
	var id: String
	var pseudo: String
	var couleur: Color
	var pion: PionVivant
	var blinks: int
	var pieces: int
	var blinks_vus: float
	var pieces_vues: float
	var y: float
	var actif: float = 0.0
	## Derniers changements : { "blinks" | "pieces": valeur }, l’ouverture de leur pastille, et celle du nombre qui cligne.
	var deltas: Dictionary = {}
	var opacite_delta: float = 0.0
	var tween_delta: Tween
	var clin: float = 1.0
	## Pari réglé en cours d’affichage : « +8 » ou « −14 », puis « 3 d’affilée » (ou rien).
	var pari: String = ""
	var pari_perdu: bool = false
	var pari_serie: String = ""
	var opacite_pari: float = 0.0
	var tween_pari: Tween


## Rend vrai si le pion de ce joueur se voit à l’écran (`EtiquettesPions.a_l_image`).
var pion_visible: Callable = func(_id: String) -> bool: return false
## « Tour n sur N » est écrit dans l’en-tête : la carte n’est jamais plus étroite que lui.
var largeur_tour: float = 0.0
var _lignes: Dictionary = {}          # id -> Ligne
var _ordre: Array[String] = []        # du premier au dernier
var _passage: Array[String] = []
var _actif_id: String = ""
var _pli: float = 0.0                 # 0 : pliée, 1 : dépliée avec les noms
var _pli_voulu: float = -1.0
var _tween_pli: Tween
var _tween_ordre: Tween
var _seule: float = 0.0               # 1 : il ne reste que la ligne active
var _police_nom: Font
var _police_chiffre: Font
var _oeil: Texture2D
var _piece: Texture2D


func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	set_anchors_preset(Control.PRESET_FULL_RECT)
	_police_nom = Polices.titre()
	_police_chiffre = Polices.nombre()
	_oeil = Charte.image(Charte.OEIL)
	_piece = Charte.image(Charte.PIECE)


## Retire toutes les lignes (nouvelle liste de joueurs).
func vider() -> void:
	for l: Ligne in _lignes.values():
		l.pion.queue_free()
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
			var devant: bool = l.id == actif_id
			create_tween().tween_property(l, "actif", 1.0 if devant else 0.0, 0.42 if devant else 0.2).set_trans(Tween.TRANS_BACK if devant else Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
			if devant:
				l.pion.sauter()
		_diriger_les_regards()
	_plier(actif_id != "")
	if changement or actif_id == "":
		_classer()


## Ordre de passage : départage les ex æquo du classement (au départ, tout le monde l’est). Il arrive avec chaque état du
## serveur : le même ordre ne reclasse rien, sinon les lignes bougeraient pendant le tour d’un joueur.
func ordonner(ids: PackedStringArray) -> void:
	if ids == PackedStringArray(_passage):
		return
	_passage.assign(Array(ids))
	_classer()


## Les paris sur le dé qui vient de s’arrêter : [{ id, delta, pieces, serie, bonus }]. Le chiffre défile jusqu’à `pieces`, une pastille
## dit de combien pendant `DUREE_PARI`. Toutes ensemble : elles répondent à la même question, « et moi ? ».
func montrer_paris(resultats: Array[Dictionary]) -> void:
	for r: Dictionary in resultats:
		var l: Ligne = _lignes.get(str(r["id"])) as Ligne
		if l == null:
			continue
		var delta: int = int(r["delta"])
		l.pieces = int(r["pieces"])
		l.deltas = {"pieces": delta}
		_compter(l)
		_tuer(l.tween_delta)    # l’état du serveur a pu passer juste avant : une seule pastille par ligne
		l.opacite_delta = 0.0
		_tuer(l.tween_pari)
		l.opacite_pari = 0.0
		l.pari = signe(delta) if delta != 0 else ""    # mise offerte perdue, ou rendue : rien à dire ici
		l.pari_perdu = delta < 0
		l.pari_serie = "%d d’affilée" % int(r["serie"]) if int(r.get("bonus", 0)) > 0 else ""
		if l.pari == "" or _devant_l_etal():
			continue
		l.tween_pari = create_tween()
		l.tween_pari.tween_property(l, "opacite_pari", 1.0, 0.3).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
		l.tween_pari.tween_interval(DUREE_PARI - 0.3 - FONDU_PARI)
		l.tween_pari.tween_property(l, "opacite_pari", 0.0, FONDU_PARI)


## Joueur suivant, colonne qui se déplie ou se réordonne, titre qui a besoin de la place : les pastilles se ferment.
func effacer_paris() -> void:
	for l: Ligne in _lignes.values():
		if l.opacite_pari <= 0.0 and (l.tween_pari == null or not l.tween_pari.is_running()):
			continue
		_tuer(l.tween_pari)
		l.tween_pari = create_tween()
		l.tween_pari.tween_property(l, "opacite_pari", 0.0, FONDU_PARI * clampf(l.opacite_pari, 0.0, 1.0))


## Places des pastilles de paris affichées : le compteur du pion et les titres les évitent.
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
	return Rect2(ZoneEcran.MARGE_X, HAUT, largeur(), TETE + lerpf(_lignes.size(), 1.0, _repli()) * _pas() + PIED)


## Largeur de la carte, la même pour toutes les lignes : les scores restent alignés.
func largeur(pli: float = -1.0) -> float:
	var p: float = pli if pli >= 0.0 else _pli
	var c: Vector2 = _colonnes()
	return maxf(largeur_tour, MARGE_GAUCHE + COTE_PION + ECART_PION + p * (_largeur_noms() + ECART_PION) + c.x + ECART_SCORES + c.y + MARGE_DROITE)


## Largeur une fois le pliage en cours terminé (les titres se placent d’après elle).
func largeur_finale() -> float:
	return largeur(maxf(_pli_voulu, 0.0))


func _pas() -> float:
	return HAUTEUR_SERREE if _lignes.size() >= 7 else HAUTEUR


func _y(rang: int) -> float:
	return HAUT + TETE + rang * _pas()


## Devant l’étal, toutes les lignes se rangent derrière celle de l’acheteur.
func _haut(l: Ligne) -> float:
	return lerpf(l.y, _y(0), _repli())


func _repli() -> float:
	return smoothstep(0.0, 1.0, _seule)


func _ajouter(j: Dictionary) -> void:
	var l: Ligne = Ligne.new()
	l.id = str(j["id"])
	l.pseudo = str(j["pseudo"])
	l.couleur = Charte.fond_joueur(j["couleur"])
	l.pion = PionVivant.new()
	l.pion.respire = false
	l.pion.size = Vector2(COTE_PION, COTE_PION)
	l.pion.pivot_offset = Vector2(COTE_PION * 0.5, COTE_PION * 0.86)
	l.pion.montrer(PictosPions.texture(str(j["astre"]), j["couleur"], str(j.get("couleur_nom", ""))))
	l.pion.regarder(PionVivant.DROITE)
	add_child(l.pion)
	l.blinks = int(j.get("blinks", 0))
	l.pieces = int(j.get("pieces", 0))
	l.blinks_vus = l.blinks
	l.pieces_vues = l.pieces
	_lignes[l.id] = l
	_ordre.append(l.id)
	for i: int in range(_ordre.size()):    # la septième ligne resserre les autres
		(_lignes[_ordre[i]] as Ligne).y = _y(i)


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
	for i: int in range(ordre.size()):    # qui monte saute de joie en arrivant
		if _ordre.find(ordre[i]) > i:
			(_lignes[ordre[i]] as Ligne).pion.sauter(1.0, ATTENTE_CLASSEMENT + 0.35)
	_ordre = ordre
	effacer_paris()
	_tuer(_tween_ordre)
	_tween_ordre = create_tween()
	_tween_ordre.tween_interval(ATTENTE_CLASSEMENT)
	_tween_ordre.set_parallel(true)
	for i: int in range(_ordre.size()):
		var pas: PropertyTweener = _tween_ordre.tween_property(_lignes[_ordre[i]], "y", _y(i), 0.5)
		pas.set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_IN_OUT).set_delay(ATTENTE_CLASSEMENT)
	_diriger_les_regards()


## Tous les yeux vers la ligne de celui qui joue ; lui regarde le plateau.
func _diriger_les_regards() -> void:
	var rang: int = _ordre.find(_actif_id)
	for i: int in range(_ordre.size()):
		var ou: Vector2 = PionVivant.DROITE
		if rang >= 0 and i != rang:
			ou = PionVivant.BAS if i < rang else PionVivant.HAUT
		(_lignes[_ordre[i]] as Ligne).pion.regarder(ou)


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


## Les chiffres défilent jusqu’aux vraies valeurs, puis celui qui a changé cligne.
func _compter(l: Ligne) -> void:
	var t: Tween = create_tween().set_parallel(true)
	t.tween_property(l, "blinks_vus", float(l.blinks), DUREE_COMPTE)
	t.tween_property(l, "pieces_vues", float(l.pieces), DUREE_COMPTE)
	l.clin = 0.12
	t.tween_property(l, "clin", 1.0, 0.42).set_custom_interpolator(Charte.ressort)


## Devant l’étal de la Station, une pastille mordrait sur les objets.
func _devant_l_etal() -> bool:
	return is_inside_tree() and get_tree().get_first_node_in_group(SceneStation.GROUPE) != null


static func _tuer(t: Tween) -> void:
	if t != null and t.is_valid():
		t.kill()


func _montrer_changement(l: Ligne, changes: Dictionary) -> void:
	l.deltas = changes
	_compter(l)
	_tuer(l.tween_pari)    # la nouvelle prend la place du pari
	l.opacite_pari = 0.0
	_tuer(l.tween_delta)
	l.opacite_delta = 0.0
	# le pion se voit : la bulle au-dessus de lui dit déjà le gain ; à la Station, la phrase dit le prix payé
	if _devant_l_etal() or bool(pion_visible.call(l.id)):
		return
	l.tween_delta = create_tween()
	l.tween_delta.tween_property(l, "opacite_delta", 1.0, 0.3).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	l.tween_delta.tween_interval(maxf(Rythme.duree("effet_case") - 0.5, 0.5))
	l.tween_delta.tween_property(l, "opacite_delta", 0.0, FONDU_PARI)


func _process(delta: float) -> void:
	if _lignes.is_empty() or not is_visible_in_tree():
		return
	var etal: bool = _devant_l_etal()
	if etal:
		effacer_paris()
	_seule = move_toward(_seule, 1.0 if etal and _lignes.has(_actif_id) else 0.0, delta / DUREE_REPLI)
	for l: Ligne in _lignes.values():
		l.pion.modulate.a = 1.0 if l.id == _actif_id else 1.0 - _repli()
		l.pion.position = Vector2(ZoneEcran.MARGE_X + MARGE_GAUCHE, _haut(l) + (_pas() - COTE_PION) * 0.5)
		l.pion.scale = Vector2.ONE * lerpf(1.0, PION_ACTIF, l.actif)
	queue_redraw()


## Largeur des deux colonnes de chiffres : celle du plus grand nombre affiché, ou de l’image en tête.
func _colonnes() -> Vector2:
	var chiffres: Vector2i = Vector2i(1, 2)
	for l: Ligne in _lignes.values():
		chiffres.x = maxi(chiffres.x, str(maxi(l.blinks, roundi(l.blinks_vus))).length())
		chiffres.y = maxi(chiffres.y, str(maxi(l.pieces, roundi(l.pieces_vues))).length())
	return Vector2(maxf(_large("0".repeat(chiffres.x), _police_chiffre, TAILLE_CHIFFRE), COTE_OEIL.x), maxf(_large("0".repeat(chiffres.y), _police_chiffre, TAILLE_CHIFFRE), COTE_PIECE))


func _largeur_noms() -> float:
	var l_max: float = 0.0
	for l: Ligne in _lignes.values():
		l_max = maxf(l_max, _large(l.pseudo, _police_nom, TAILLE_NOM))
	return l_max


static func _large(texte: String, police: Font, taille: int) -> float:
	return ceilf(Charte.large(texte, police, taille))


func _draw() -> void:
	if _ordre.is_empty():
		return
	var r: Rect2 = rect()
	var colonnes: Vector2 = _colonnes()
	# milieux des deux colonnes de nombres, comptés depuis le bord droit : ils ne bougent pas quand les noms arrivent
	var x_pieces: float = r.end.x - MARGE_DROITE - colonnes.y * 0.5
	var x_blinks: float = x_pieces - (colonnes.y + colonnes.x) * 0.5 - ECART_SCORES
	Charte.carte(self, r, Charte.PAPIER)
	draw_texture_rect(_oeil, Rect2(Vector2(x_blinks, r.position.y + MILIEU_IMAGES) - COTE_OEIL * 0.5, COTE_OEIL), false)
	draw_texture_rect(_piece, Rect2(x_pieces - COTE_PIECE * 0.5, r.position.y + MILIEU_IMAGES - COTE_PIECE * 0.5, COTE_PIECE, COTE_PIECE), false)
	# la ligne active en dernier : elle passe devant quand le classement bouge
	var ids: Array[String] = _ordre.duplicate()
	if ids.has(_actif_id):
		ids.erase(_actif_id)
		ids.append(_actif_id)
	for id: String in ids:
		if id == _actif_id or _seule < 1.0:
			_dessiner(_lignes[id], r, x_blinks, x_pieces, 1.0 if id == _actif_id else 1.0 - _repli())


func _dessiner(l: Ligne, carte: Rect2, x_blinks: float, x_pieces: float, opacite: float) -> void:
	var milieu: float = _haut(l) + _pas() * 0.5
	if l.actif > 0.01:
		var place: Rect2 = Rect2(carte.position.x - AVANCE.x * l.actif, _haut(l) + 1.0, carte.size.x + (AVANCE.x + AVANCE.y) * l.actif, _pas() - 2.0)
		Charte.carte(self, place, Color(l.couleur, clampf(l.actif, 0.0, 1.0)), Charte.TOUCHE, 5.0)
		milieu += 1.0 * l.actif
	if _pli > 0.01:
		# le nom apparaît dans la seconde moitié du mouvement : jamais écrit par-dessus les scores
		Charte.ecrire(self, l.pseudo, Vector2(carte.position.x + MARGE_GAUCHE + COTE_PION + ECART_PION, milieu), _police_nom, TAILLE_NOM, Color(Charte.ENCRE, opacite * clampf(_pli * 2.0 - 1.0, 0.0, 1.0)))
	_nombre(l, "blinks", l.blinks_vus, Vector2(x_blinks, milieu), opacite)
	_nombre(l, "pieces", l.pieces_vues, Vector2(x_pieces, milieu), opacite)
	if l.opacite_delta > 0.01:
		_dessiner_delta(l, carte.end.x + AVANCE.y * l.actif)
	if l.opacite_pari > 0.01:
		_dessiner_pari(l, carte.size.x)


func _nombre(l: Ligne, cle: String, vu: float, ou: Vector2, opacite: float) -> void:
	if l.deltas.has(cle) and l.clin != 1.0:
		draw_set_transform(Vector2(0.0, ou.y * (1.0 - l.clin)), 0.0, Vector2(1.0, l.clin))
	Charte.ecrire(self, str(roundi(vu)), ou, _police_chiffre, TAILLE_CHIFFRE, Color(Charte.ENCRE, opacite), 0.5)
	draw_set_transform(Vector2.ZERO)


## Une pastille à côté de la ligne s’ouvre et se ferme comme une paupière. Renvoie son encre.
func _pastille(r: Rect2, ouverte: float) -> Color:
	draw_set_transform(Vector2(0.0, r.get_center().y * (1.0 - ouverte)), 0.0, Vector2(1.0, ouverte))
	var opacite: float = clampf(ouverte * 3.0, 0.0, 1.0)
	Charte.pastille(self, r, Color(Charte.PAPIER, opacite))
	return Color(1, 1, 1, opacite)


## « +4 » et sa pièce, « +1 » et son œil, à droite de la ligne, le temps de les lire.
func _dessiner_delta(l: Ligne, bord: float) -> void:
	var x: float = bord + 12.0
	for cle: String in l.deltas.keys():
		var n: int = l.deltas[cle]
		var texte: String = signe(n)
		var image: Vector2 = COTE_OEIL if cle == "blinks" else Vector2(COTE_PIECE, COTE_PIECE)
		var l_texte: float = _large(texte, _police_chiffre, TAILLE_CHIFFRE)
		var boite: Rect2 = Rect2(x, l.y + 4.0, 20.0 + l_texte + ECART_IMAGE + image.x + 18.0, _pas() - 8.0)
		var voile: Color = _pastille(boite, l.opacite_delta)
		Charte.ecrire(self, texte, Vector2(x + 20.0, boite.get_center().y), _police_chiffre, TAILLE_CHIFFRE, voile * (Charte.PERTE if n < 0 else Charte.ENCRE))
		draw_texture_rect(_oeil if cle == "blinks" else _piece, Rect2(Vector2(x + 20.0 + l_texte + ECART_IMAGE, boite.get_center().y - image.y * 0.5), image), false, voile)
		draw_set_transform(Vector2.ZERO)
		x = boite.end.x + 8.0


## `colonne` : la largeur des lignes, la même pour toutes.
func _rect_pari(l: Ligne, colonne: float) -> Rect2:
	var large: float = 2.0 * MARGE_PASTILLE + _large(l.pari, _police_chiffre, TAILLE_CHIFFRE)
	if l.pari_serie != "":
		large += ECART_SERIE + _large(l.pari_serie, _police_nom, TAILLE_SERIE)
	return Rect2(ZoneEcran.MARGE_X + colonne + 12.0, l.y + 4.0, large, _pas() - 8.0)


## « −14 » ou « +8 3 d’affilée », à droite de la ligne. Le signe dit la perte, le rouge ne fait que l’appuyer.
func _dessiner_pari(l: Ligne, colonne: float) -> void:
	var boite: Rect2 = _rect_pari(l, colonne)
	var voile: Color = _pastille(boite, l.opacite_pari)
	var milieu: Vector2 = Vector2(boite.position.x + MARGE_PASTILLE, boite.get_center().y)
	Charte.ecrire(self, l.pari, milieu, _police_chiffre, TAILLE_CHIFFRE, voile * (Charte.PERTE if l.pari_perdu else Charte.ENCRE))
	if l.pari_serie != "":
		milieu.x += _large(l.pari, _police_chiffre, TAILLE_CHIFFRE) + ECART_SERIE
		Charte.ecrire(self, l.pari_serie, milieu, _police_nom, TAILLE_SERIE, voile * Charte.ENCRE_DOUCE)
	draw_set_transform(Vector2.ZERO)
