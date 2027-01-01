class_name Interface
extends CanvasLayer
## Interface télé. Chaque question d’un spectateur a une seule place (1920 × 1080, zone sûre de DESIGN.md) :
## - où en est-on, qui gagne ? « Tour n sur N » (et « ×2 » au Crépuscule) en tête de la colonne des scores (`ColonneJoueurs`), puis
##   ce que coûte le Blink et, quand elle change, la Citerne (`PastilleBlink`, `PastilleCiterne`), à gauche ;
## - à qui est-ce ? un œil qui s’ouvre sur toute la largeur, le temps de le lire (`AnnonceTour`) ;
## - que se passe-t-il, pourquoi ? la carte vedette, en bas à gauche (`CarteVedette`), qui garde sa phrase jusqu’à la suivante :
##   on peut lever les yeux en cours de route et comprendre ;
## - un événement qui arrête tout : le titre de scène, en haut (la vedette s’efface pendant ce temps).
## Une seule voix à la fois. Le centre et la droite de l’écran restent au plateau : `ZoneEcran.action`.

## Couleur d’une phrase qui ne parle d’aucun joueur.
const TRAIT: Color = Charte.TRAIT
const TAILLE_TOUR: int = 38
const TAILLE_TITRE: int = 100
## Titre d’une nouveauté : il arrête la partie quelques secondes, il s’écrit plus grand que les autres.
const TAILLE_GRAND_TITRE: int = 130
const TAILLE_CORPS: int = 50
## Une astuce n’a pas de titre : sa phrase est tout le message.
const TAILLE_ASTUCE: int = 56
const COTE_PION_TITRE: float = 210.0
const LARGEUR_SCENE: float = 1400.0
const PLACE_GAIN: float = 180.0

var cartes: ColonneJoueurs
var vedette: CarteVedette
var etiquettes: EtiquettesPions
var _racine: Control
var citerne: PastilleCiterne
var prix_blink: PastilleBlink
## Places tenues par un panneau ou un texte ajouté (`ajouter`) : les étiquettes des pions les évitent.
var places_reservees: Array[Rect2] = []
var _tour: Label
var _double: Label
var _compte_double: bool = false
var _scores: bool = true
var _jeu_masque: bool = false
var _degagee: bool = false
var _mini_jeu: Control    # calque de la scène de mini-jeu, au-dessus de tout ce que montre le plateau
var _annonces_coupees: bool = false
var _annonce: AnnonceTour
var _scene: CadreTexte
var _des: RangeeDes = null    # sous le titre, les dés de l’ordre de passage
var _tween_scene: Tween
var _scene_visible: bool = false
var _premier_tour: bool = true
var _dernier_titre: String = ""
var _phrase_du_tour: String = ""    # « Léa joue, puis Tom. »
var _muette: bool = false           # un panneau (le Blink, un duel) dit déjà tout : la carte se tait
var _ordre: Array[String] = []      # l’ordre de passage en cours d’annonce


func _ready() -> void:
	layer = 10
	_racine = Control.new()
	_racine.set_anchors_preset(Control.PRESET_FULL_RECT)
	_racine.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_racine.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS    # pions et pictos sont dessinés en grand, montrés en petit
	add_child(_racine)
	etiquettes = EtiquettesPions.new()
	etiquettes.interface = self
	etiquettes.plateau = get_parent() as Plateau
	_racine.add_child(etiquettes)
	cartes = ColonneJoueurs.new()
	cartes.pion_visible = etiquettes.a_l_image
	_racine.add_child(cartes)
	_tour = _ligne(TAILLE_TOUR, Charte.ENCRE)
	_double = _ligne(TAILLE_TOUR + 8, Charte.PAPIER)
	_double.add_theme_stylebox_override("normal", _fond_du_double())
	_double.text = "×2"
	_double.size = _double.get_combined_minimum_size()
	_double.pivot_offset = _double.size * 0.5
	_double.visible = false
	prix_blink = PastilleBlink.new()
	_racine.add_child(prix_blink)
	citerne = PastilleCiterne.new()
	_racine.add_child(citerne)
	vedette = CarteVedette.new()
	_racine.add_child(vedette)
	_annonce = AnnonceTour.new()
	_annonce.refermee.connect(_rendre_la_parole)
	_racine.add_child(_annonce)
	_scene = CadreTexte.new()
	_racine.add_child(_scene)
	_scene.taille_corps = TAILLE_CORPS
	_scene.lignes_titre = 1
	_scene.lignes_corps = 4
	_scene.cote_image = COTE_PION_TITRE
	_scene.marge = Vector2(60, 20)
	_scene.ecart = 0.0
	_scene.modulate.a = 0.0
	_mini_jeu = Control.new()
	_mini_jeu.set_anchors_preset(Control.PRESET_FULL_RECT)
	_mini_jeu.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_mini_jeu)
	afficher_tour(1, 8)


## Une ligne de l’en-tête des scores.
func _ligne(taille_police: int, couleur: Color) -> Label:
	var l: Label = Label.new()
	l.add_theme_font_override("font", Polices.titre())
	l.add_theme_font_size_override("font_size", taille_police)
	l.add_theme_color_override("font_color", couleur)
	l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_racine.add_child(l)
	return l


func _fond_du_double() -> StyleBoxFlat:
	var fond: StyleBoxFlat = StyleBoxFlat.new()
	fond.bg_color = Charte.ENCRE
	fond.set_corner_radius_all(32)
	fond.content_margin_left = 18.0
	fond.content_margin_right = 20.0
	return fond


## La colonne se plie et se déplie : le titre de scène reste toujours à sa droite, le prix du Blink puis la Citerne toujours dessous,
## l’un sous l’autre : à côté, elle s’étalait sur le plateau.
func _process(_delta: float) -> void:
	_placer_le_tour()
	var sous: Vector2 = Vector2(ZoneEcran.MARGE_X, cartes.rect().end.y + 14.0)
	if prix_blink.visible:
		prix_blink.position = sous
		sous.y += prix_blink.size.y + 8.0
	citerne.position = sous
	var occupes: Array[Rect2] = rects_occupes()
	occupes.erase(Rect2(citerne.position, citerne.size))
	citerne.en_grand = citerne.ardoise_lisible(occupes)
	citerne.retenir(_carrefour_de_la_citerne())
	if _scene_visible:
		_placer_titre()


## Une des routes au choix mène à la Citerne : ce qu’elle contient compte.
func _carrefour_de_la_citerne() -> bool:
	var fleches: FlechesEmbranchement = etiquettes.plateau.fleches if etiquettes.plateau != null else null
	return fleches != null and fleches.panneaux.any(func(f: Dictionary) -> bool: return str(f["texte"]) == Recit.LIEUX["clairiere"][1])


## Taille du canevas (1920 × 1080, un peu plus dans un sens si l’écran n’est pas en 16:9).
func taille() -> Vector2:
	return _racine.get_viewport_rect().size if _racine != null and _racine.is_inside_tree() else ZoneEcran.TAILLE_REF


func afficher_tour(n: int, total: int) -> void:
	_premier_tour = n <= 1
	_tour.text = "Tour %d sur %d" % [maxi(n, 1), total]
	_tour.size = _tour.get_combined_minimum_size()
	cartes.largeur_tour = _tour.size.x + 40.0
	_placer_le_tour()


## Au milieu de l’en-tête ; « ×2 » s’accroche au coin de la carte, à côté.
func _placer_le_tour() -> void:
	var tete: Rect2 = Rect2(ZoneEcran.MARGE_X, ColonneJoueurs.HAUT, cartes.largeur(), 0.0)
	_tour.position = Vector2(tete.get_center().x - _tour.size.x * 0.5, tete.position.y + ColonneJoueurs.MILIEU_TOUR - _tour.size.y * 0.5)
	_double.position = Vector2(tete.end.x + 10.0, tete.position.y + ColonneJoueurs.MILIEU_TOUR - _double.size.y * 0.5)


## Rappel du Crépuscule : « ×2 » à côté du tour, jusqu’à la fin de la partie.
func afficher_double(oui: bool) -> void:
	var nouveau: bool = oui and not _compte_double
	_compte_double = oui
	_double.visible = oui and cartes.visible
	if nouveau and _double.visible:
		_double.scale = Vector2.ZERO
		_double.create_tween().tween_property(_double, "scale", Vector2.ONE, 0.6).set_custom_interpolator(Charte.ressort)


## Avant le premier tour, tous les scores sont à zéro : la colonne n’apprend rien et cacherait un pion au départ dès huit joueurs.
func montrer_scores(oui: bool) -> void:
	_scores = oui
	_appliquer_scores()


## Le temps d’un plan qui a besoin de toute la largeur (l’annonce du tour), la colonne s’écarte, puis revient en fondu.
func degager(oui: bool) -> void:
	if oui == _degagee:
		return
	_degagee = oui
	_appliquer_scores()
	etiquettes.visible = not _degagee and not _jeu_masque    # des noms lointains, dans un coin, distrairaient de l’explication
	_annonce.fermer()
	if not oui and cartes.visible:
		for n: CanvasItem in [cartes, _tour, _double]:
			n.modulate.a = 0.0
			n.create_tween().tween_property(n, "modulate:a", 1.0, 0.3)


## Les scores se voient quand la partie les veut ET que ni un lieu à part (le podium) ni un grand plan ne tient l’écran.
func _appliquer_scores() -> void:
	cartes.visible = _scores and not _jeu_masque and not _degagee
	_tour.visible = cartes.visible
	_double.visible = cartes.visible and _compte_double
	citerne.modulate.a = 1.0 if cartes.visible else 0.0
	prix_blink.modulate.a = citerne.modulate.a


## Un nouveau joueur commence son tour : l’œil s’ouvre sur lui ; quand il se referme, sa carte entre avec la phrase de `recit`.
func annoncer(pseudo: String, couleur: Color, picto: Texture2D = null) -> void:
	if not _annonces_coupees and not _scene_visible:
		_annonce.ouvrir(pseudo, couleur, picto, _premier_tour)
	recit("%s joue." % pseudo, pseudo, couleur, picto)


## Phrase du récit : elle reste affichée jusqu’à la suivante. `pseudo`, `couleur` et `picto` : ceux du joueur dont on
## parle ; sans pseudo, la phrase ne parle de personne en particulier. `TriRecit` tait celles que l’image montre déjà.
func recit(texte: String, pseudo: String = "", couleur: Color = TRAIT, picto: Texture2D = null) -> void:
	if pseudo != "" and texte.begins_with(pseudo + " joue"):
		_phrase_du_tour = texte
	var a_dire: String = TriRecit.phrase(texte, pseudo, vedette.dit_de(pseudo), _phrase_du_tour if _phrase_du_tour.begins_with(pseudo + " joue") else "")
	if a_dire == "":
		vedette.cacher()
		return
	vedette.montrer(pseudo, couleur, picto, a_dire)
	if _une_autre_voix():
		vedette.modulate.a = 0.0    # une seule voix à la fois : la carte revient quand l’autre s’est tue
		vedette.s_effacer()


func _une_autre_voix() -> bool:
	return _scene_visible or _annonce.ouverte() or _muette


func _rendre_la_parole() -> void:
	if not _une_autre_voix():
		vedette.revenir()


func _taire(oui: bool) -> void:
	_muette = oui
	if oui:
		vedette.s_effacer()
	else:
		_rendre_la_parole()


## Grand titre en haut (Chaos, ordre de passage…), avec un texte facultatif dessous. S’il parle d’un joueur, par sa couleur ou parce que le
## texte commence par son nom, la carte prend sa couleur et son pion s’y tient ; sinon elle est de papier. Demandé pendant un mini-jeu, il
## est en retard : il est perdu, pas gardé pour après. L’événement, lui, se termine et s’acquitte comme d’habitude.
func titre_scene(titre: String, sous: String, couleur: Color, duree: float, taille_titre: int = TAILLE_TITRE) -> void:
	if _annonces_coupees:
		return
	var deja_dit: bool = titre == _tour.text and titre == _dernier_titre    # le tour a deux plans : le second (les navettes) n’a pas de titre
	if titre == TriRecit.RAPPEL or deja_dit:
		if not deja_dit or not vedette.parle():
			recit(sous)
		return
	_dernier_titre = titre
	etiquettes.fermer_les_rangs()
	_ordre.clear()
	var dessin: Texture2D = TriRecit.dessin(titre)
	_scene.taille_corps = TAILLE_CORPS
	if titre == TriRecit.ASTUCE:
		titre = ""
		dessin = TriRecit.dessin(sous)
		_scene.taille_corps = TAILLE_ASTUCE
	elif titre == _tour.text:
		titre = TriRecit.titre_du_tour(titre)
		taille_titre = TAILLE_GRAND_TITRE
	var joueur: Dictionary = _joueur_de(couleur, sous)
	if not joueur.is_empty():
		dessin = PictosPions.texture(str(joueur["astre"]), joueur["couleur"])
	_scene.taille_titre = taille_titre
	_scene.largeur_max = minf(LARGEUR_SCENE, taille().x - ZoneEcran.MARGE_X - _fin_colonne(1.0))
	_retirer_des()
	_scene.ecrire(titre, sous, dessin)
	_scene.corps.visible_characters = -1
	_scene.habiller(Charte.PAPIER if joueur.is_empty() else Charte.fond_joueur(joueur["couleur"]))
	_scene_visible = true
	_placer_titre()
	vedette.s_effacer()
	_annonce.fermer()
	_tuer(_tween_scene)
	_tween_scene = Charte.ouvrir(_scene)
	_scene.image.sauter(1.4, 0.2)
	_tween_scene.chain().tween_interval(maxf(duree - Charte.OUVRIR_S - Charte.FERMER_S, 0.1))
	Charte.fermer(_scene, Charte.FERMER_S, _tween_scene).chain().tween_callback(_fin_titre)


## Le joueur qui porte cette couleur, sinon celui dont `phrase` parle : elle commence par son nom, et par lui seul (« Léa et Tom échangent »
## parle de deux). Vide : personne.
func _joueur_de(couleur: Color, phrase: String) -> Dictionary:
	var res: Dictionary = {}
	for j: Dictionary in (etiquettes.plateau.joueurs if etiquettes.plateau != null else []):
		var pseudo: String = str(j["pseudo"])
		if couleur.is_equal_approx(j["couleur"]):
			return j
		if phrase.begins_with(pseudo + " ") and not phrase.begins_with(pseudo + " et ") and pseudo.length() > str(res.get("pseudo", "")).length():
			res = j    # le plus long : « Léa B gagne » ne parle pas de Léa
	return res


## Un titre et, dessous, une face de dé par joueur (`entrees` : { id, nom, valeur }). `devoiler_des` les ouvre une à une. À l’ordre de
## passage (`ordre`), le premier est dans le titre, à sa couleur, et chaque pion reçoit son numéro.
func titre_des(titre: String, entrees: Array[Dictionary], couleur: Color, duree: float, ordre: bool = false) -> void:
	var joueurs: Array = entrees.map(func(e: Dictionary) -> Dictionary: return etiquettes.plateau.joueur(str(e["id"])))
	if ordre and not entrees.is_empty() and joueurs[0].has("couleur"):
		titre = "%s commence" % joueurs[0]["pseudo"]
		couleur = joueurs[0]["couleur"]
	titre_scene(titre, "", couleur, duree)
	if _annonces_coupees:
		return
	if ordre:
		_ordre.assign(entrees.map(func(e: Dictionary) -> String: return str(e["id"])))
	_des = RangeeDes.new()
	_scene.add_child(_des)
	var pion: float = _scene.cote_image + 12.0 if _scene.image.visible else 0.0
	# sur une carte de papier, chaque nom est à la couleur de son joueur ; sur celle du premier, de papier
	var fonds: Array = joueurs.map(func(j: Dictionary) -> Color: return Charte.PAPIER if ordre or not j.has("couleur") else Charte.fond_joueur(j["couleur"]))
	# toute la largeur : à huit noms longs ou plus, une ligne de plus pousserait la carte sur les noms des pions, et eux sur leurs yeux
	_des.remplir(entrees, fonds, taille().x - ZoneEcran.MARGE_X - _fin_colonne() - 2.0 * _scene.marge.x - pion)
	var haut: float = _scene.size.y
	_scene.size = Vector2(maxf(_scene.size.x, _des.size.x + 2.0 * _scene.marge.x + pion), haut + _des.size.y + 8.0)
	_scene.titre.position.x = (_scene.size.x + pion - _scene.titre.size.x) * 0.5
	_scene.image.position.y = _scene.size.y - Charte.TRANCHE - _scene.cote_image + 4.0
	_des.position = Vector2((_scene.size.x + pion - _des.size.x) * 0.5, haut - _scene.marge.y - Charte.TRANCHE)
	_scene.pivot_offset = _scene.size * 0.5
	_scene.queue_redraw()
	_placer_titre()


func devoiler_des(n: int) -> void:
	if _des == null:
		return
	_des.devoiler(n)
	for id: String in _ordre.slice(etiquettes.rangs.size(), _ordre.size() if n < 0 else n):
		etiquettes.donner_un_rang(id)


func _retirer_des() -> void:
	if _des != null:
		_scene.remove_child(_des)
		_des.queue_free()
		_des = null


## Au milieu de l’écran, ou à droite de la colonne si elle est trop large pour cela ; les « +5 » qui s’affichent au bout des lignes
## gardent leur place, sauf si le titre a besoin de toute la largeur.
func _placer_titre() -> void:
	var libre: float = _fin_colonne()
	var x: float = maxf((taille().x - _scene.size.x) * 0.5, libre + (PLACE_GAIN if cartes.visible else 0.0))
	_scene.position = Vector2(maxf(minf(x, taille().x - ZoneEcran.MARGE_X - _scene.size.x), libre), ZoneEcran.MARGE_HAUT)
	var cadre: Rect2 = Rect2(_scene.position, _scene.size)
	if cartes.rects_paris().any(func(r: Rect2) -> bool: return r.intersects(cadre)):    # une série déborde de `PLACE_GAIN` : elle cède
		cartes.effacer_paris()


## Abscisse libre à droite de la colonne (`pli` 1 : dépliée ; sans argument : telle qu’elle est affichée).
func _fin_colonne(pli: float = -1.0) -> float:
	if not cartes.visible:
		return ZoneEcran.MARGE_X
	return ZoneEcran.MARGE_X + cartes.largeur(pli) + (10.0 + _double.size.x if _double.visible else 0.0) + ZoneEcran.ECART


func cacher_titre_scene() -> void:
	_tuer(_tween_scene)
	if _scene.modulate.a > 0.0:
		_tween_scene = Charte.fermer(_scene)
	_fin_titre()


func _fin_titre() -> void:
	if _scene_visible:
		_scene_visible = false
		etiquettes.fermer_les_rangs()
		_rendre_la_parole()


## Bas du titre de scène affiché, ou le haut de l’écran utile s’il n’y en a pas.
func bas_du_titre() -> float:
	return _scene.position.y + _scene.size.y if _scene_visible else ZoneEcran.MARGE_HAUT


## Où les étiquettes des pions ont le droit d’aller : la place des scores leur revient quand ils sont cachés.
func zone_etiquettes() -> Rect2:
	return ZoneEcran.etiquettes(taille(), cartes.visible)


## Ce qui est affiché en ce moment : les étiquettes des pions l’évitent. Seulement ce qui se voit : la colonne cachée au
## départ comptait quand même, et le joueur le plus à gauche n’avait pas de nom.
func rects_occupes() -> Array[Rect2]:
	var res: Array[Rect2] = []
	if cartes.visible:
		res.append(cartes.rect())
		if _double.visible:
			res.append(Rect2(_double.position, _double.size))
		if prix_blink.visible:
			res.append(Rect2(prix_blink.position, prix_blink.size))
		if citerne.visible and not citerne.en_grand:
			res.append(Rect2(citerne.position, citerne.size))
		res.append_array(cartes.rects_paris())
	res.append_array(places_reservees)
	if ZoneEcran.telephone:
		res.append(ZoneEcran.TELEPHONE)
	for r: Rect2 in [vedette.rect(), Rect2(_scene.position, _scene.size) if _scene_visible else Rect2()]:
		if r.has_area():
			res.append(r)
	return res


## Un lieu qui a ses propres textes (le podium) : scores, tour, vedette et étiquettes s’effacent.
func masquer_jeu(oui: bool) -> void:
	_jeu_masque = oui
	if oui:
		_annonce.couper()
	_appliquer_scores()
	vedette.visible = not oui
	etiquettes.visible = not oui and not _degagee


func ajouter(noeud: Control) -> void:
	_racine.add_child(noeud)
	if noeud is PanneauBlink or noeud is CartonsDuel:
		_taire(true)
		noeud.tree_exiting.connect(_taire.bind(false))


## Un texte, un volet ou un projecteur de la scène de mini-jeu : il reste visible quand le plateau s’efface.
func ajouter_au_mini_jeu(noeud: Control) -> void:
	if noeud.get_parent() == null:
		_mini_jeu.add_child(noeud)
	else:
		noeud.reparent(_mini_jeu, false)


## Une scène de mini-jeu tient l’écran : rien du plateau ne passe par-dessus, ni ce qui est affiché, ni ce qu’un événement en
## retard ajouterait.
func montrer_mini_jeu(oui: bool) -> void:
	couper_les_annonces(oui)
	_racine.visible = not oui


## La scène qui se referme rend la parole au plateau avant de lui rendre l’écran : un titre demandé sous le volet est pour maintenant.
func couper_les_annonces(oui: bool) -> void:
	_annonces_coupees = oui
	if oui:
		_annonce.couper()
		cacher_titre_scene()


func _tuer(t: Tween) -> void:
	if t != null and t.is_valid():
		t.kill()
