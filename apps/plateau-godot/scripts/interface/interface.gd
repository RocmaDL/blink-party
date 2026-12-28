class_name Interface
extends CanvasLayer
## Interface télé. Chaque question d’un spectateur a une seule place (1920 × 1080, zone sûre de DESIGN.md) :
## - où en est-on, qui gagne ? « Tour n sur N » (et « ×2 » au Crépuscule), la colonne des scores (`ColonneJoueurs`), puis ce
##   que coûte le Blink et ce que contient la Citerne (`PastilleBlink`, `PastilleCiterne`), à gauche ;
## - qui joue, que se passe-t-il, pourquoi ? la carte vedette, en bas à gauche (`CarteVedette`), qui garde sa phrase
##   jusqu’à la suivante : on peut lever les yeux en cours de route et comprendre ;
## - un événement qui arrête tout : le titre de scène, en haut (la vedette s’efface pendant ce temps).
## Le centre et la droite de l’écran restent au plateau : `ZoneEcran.action`.

const NUIT: Color = Color("0E1652")
const LAMPE: Color = Color("FFF3D6")
const TRAIT: Color = Color("6D78C8")
const TAILLE_TOUR: int = 36
const TAILLE_TITRE: int = 72
## Titre d’une nouveauté : il arrête la partie quelques secondes, il s’écrit plus grand que les autres.
const TAILLE_GRAND_TITRE: int = 96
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
var _scene: CadreTexte
var _tween_scene: Tween
var _scene_visible: bool = false


func _ready() -> void:
	layer = 10
	_racine = Control.new()
	_racine.set_anchors_preset(Control.PRESET_FULL_RECT)
	_racine.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_racine)
	etiquettes = EtiquettesPions.new()
	etiquettes.interface = self
	etiquettes.plateau = get_parent() as Plateau
	_racine.add_child(etiquettes)
	cartes = ColonneJoueurs.new()
	_racine.add_child(cartes)
	_tour = _pastille(LAMPE, NUIT)
	_tour.position = Vector2(ZoneEcran.MARGE_X, ZoneEcran.MARGE_HAUT)
	_double = _pastille(NUIT, LAMPE)
	_double.text = "×2"
	_double.visible = false
	prix_blink = PastilleBlink.new()
	_racine.add_child(prix_blink)
	citerne = PastilleCiterne.new()
	_racine.add_child(citerne)
	vedette = CarteVedette.new()
	_racine.add_child(vedette)
	_scene = CadreTexte.new()
	_racine.add_child(_scene)
	_scene.taille_titre = TAILLE_TITRE
	_scene.taille_corps = 44
	_scene.lignes_titre = 1
	_scene.lignes_corps = 4
	_scene.marge = Vector2(48, 24)
	_scene.modulate.a = 0.0
	_mini_jeu = Control.new()
	_mini_jeu.set_anchors_preset(Control.PRESET_FULL_RECT)
	_mini_jeu.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_mini_jeu)
	afficher_tour(1, 8)


## Pastille d’une ligne. Même fond nuit que la colonne : sans fond, le tour se mélangeait à l’enseigne « DÉPART ».
func _pastille(texte: Color, couleur_fond: Color) -> Label:
	var l: Label = Label.new()
	l.add_theme_font_override("font", Polices.titre(600))
	l.add_theme_font_size_override("font_size", TAILLE_TOUR)
	l.add_theme_color_override("font_color", texte)
	var fond: StyleBoxFlat = StyleBoxFlat.new()
	fond.bg_color = couleur_fond
	fond.set_corner_radius_all(24)
	fond.content_margin_left = 22.0
	fond.content_margin_right = 22.0
	fond.content_margin_top = 1.0
	fond.content_margin_bottom = 1.0
	l.add_theme_stylebox_override("normal", fond)
	l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_racine.add_child(l)
	return l


## La colonne se plie et se déplie : le titre de scène reste toujours à sa droite, le prix du Blink et la Citerne toujours dessous,
## côte à côte.
func _process(_delta: float) -> void:
	var sous: Vector2 = Vector2(ZoneEcran.MARGE_X, cartes.rect().end.y + 10.0)
	if prix_blink.visible:
		prix_blink.position = sous
		sous.x += prix_blink.size.x + 10.0
	if citerne.visible:
		citerne.position = sous
		var occupes: Array[Rect2] = rects_occupes()
		occupes.erase(Rect2(citerne.position, citerne.size))
		citerne.en_grand = citerne.ardoise_lisible(occupes)
	if _scene_visible:
		_placer_titre()


## Taille du canevas (1920 × 1080, un peu plus dans un sens si l’écran n’est pas en 16:9).
func taille() -> Vector2:
	return _racine.get_viewport_rect().size if _racine != null and _racine.is_inside_tree() else ZoneEcran.TAILLE_REF


func afficher_tour(n: int, total: int) -> void:
	_tour.text = "Tour %d sur %d" % [maxi(n, 1), total]
	_tour.size = _tour.get_combined_minimum_size()
	_double.position = _tour.position + Vector2(_tour.size.x + 10.0, 0.0)


## Rappel du Crépuscule : « ×2 » à côté du tour, jusqu’à la fin de la partie.
func afficher_double(oui: bool) -> void:
	_compte_double = oui
	_double.visible = oui and cartes.visible


## Avant le premier tour, tous les scores sont à zéro : la colonne n’apprend rien et cacherait un pion au départ à huit.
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


## Un nouveau joueur commence son tour : sa carte entre en scène, la phrase suit avec `recit`.
func annoncer(pseudo: String, couleur: Color, picto: Texture2D = null) -> void:
	vedette.montrer(pseudo, couleur, picto, "%s joue." % pseudo)
	if _scene_visible:
		vedette.s_effacer()


## Phrase du récit : elle reste affichée jusqu’à la suivante. `pseudo`, `couleur` et `picto` : ceux du joueur dont on
## parle ; sans pseudo, la phrase ne parle de personne en particulier.
func recit(texte: String, pseudo: String = "", couleur: Color = TRAIT, picto: Texture2D = null) -> void:
	if texte == "":
		vedette.cacher()
		return
	vedette.montrer(pseudo, couleur, picto, texte)
	if _scene_visible:
		vedette.s_effacer()    # le titre de scène parle déjà : la carte revient quand il s’efface


## Grand titre en haut (Chaos, ordre de passage…), avec un texte facultatif dessous. Demandé pendant un mini-jeu, il est en
## retard : il est perdu, pas gardé pour après. L’événement, lui, se termine et s’acquitte comme d’habitude.
func titre_scene(titre: String, sous: String, couleur: Color, duree: float, taille_titre: int = TAILLE_TITRE) -> void:
	if _annonces_coupees:
		return
	_scene.taille_titre = taille_titre
	_scene.largeur_max = minf(LARGEUR_SCENE, taille().x - ZoneEcran.MARGE_X - _fin_colonne(1.0))
	_scene.largeur_min = minf(800.0, _scene.largeur_max)
	_scene.ecrire(titre, sous)
	_scene.corps.visible_characters = -1
	_scene.habiller(NUIT, couleur, 6, 32)
	_scene.titre.add_theme_color_override("font_color", couleur)
	_scene_visible = true
	_placer_titre()
	vedette.s_effacer()
	_tuer(_tween_scene)
	_scene.scale = Vector2(0.94, 0.94)
	_tween_scene = create_tween()
	_tween_scene.set_parallel(true)
	_tween_scene.tween_property(_scene, "modulate:a", 1.0, 0.2)
	_tween_scene.tween_property(_scene, "scale", Vector2.ONE, 0.3).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	_tween_scene.chain().tween_interval(maxf(duree - 0.5, 0.1))
	# chain() : sans lui, le fondu de sortie partait en même temps que la pause (titre visible une demi-seconde)
	_tween_scene.chain().tween_property(_scene, "modulate:a", 0.0, 0.2)
	_tween_scene.chain().tween_callback(_fin_titre)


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
	var tete: float = _double.position.x + _double.size.x - ZoneEcran.MARGE_X if _double.visible else _tour.size.x
	return ZoneEcran.MARGE_X + maxf(cartes.largeur(pli), tete) + ZoneEcran.ECART


## Dévoile le texte du titre de scène jusqu’à `caracteres` : le cadre a déjà sa taille finale, rien ne bouge.
func devoiler_titre(caracteres: int) -> void:
	_scene.corps.visible_characters = caracteres


func cacher_titre_scene() -> void:
	_tuer(_tween_scene)
	_scene.modulate.a = 0.0
	_fin_titre()


func _fin_titre() -> void:
	if _scene_visible:
		_scene_visible = false
		vedette.revenir()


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
		res.append(Rect2(_tour.position, _tour.size))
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
	_appliquer_scores()
	vedette.visible = not oui
	etiquettes.visible = not oui and not _degagee


func ajouter(noeud: Control) -> void:
	_racine.add_child(noeud)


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
		cacher_titre_scene()


func _tuer(t: Tween) -> void:
	if t != null and t.is_valid():
		t.kill()
