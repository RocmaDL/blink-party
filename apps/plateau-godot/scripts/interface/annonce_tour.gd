class_name AnnonceTour
extends Control
## « C’est à Léa » : un œil à la couleur du joueur s’ouvre d’un bord à l’autre de l’écran, son pion saute dedans, regarde son nom, puis tout
## se referme sur le plateau. Longue au premier tour, où l’on apprend qui est qui ; courte ensuite. C’est l’annonce « lentille » du site
## (`apps/web/src/composants/annonce`).

signal refermee

const HAUTEUR: float = 640.0
const BORD: float = 30.0
const COTE_PION: float = 480.0
const ECART: float = 60.0
const TAILLE_NOM: int = 300
const TAILLE_SURTITRE: int = 66
const LARGEUR_MAX: float = 1640.0
const LONGUE_S: float = 2.2
const COURTE_S: float = 1.3
const FERMER_S: float = 0.26


class Oeil:
	extends Control
	var couleur: Color = Charte.PAPIER

	func _draw() -> void:
		Charte.remplir(self, Charte.amande(Rect2(Vector2.ZERO, size)), couleur)


var _blanc: Oeil = Oeil.new()
var _iris: Oeil = Oeil.new()
var _contenu: Control = Control.new()
var _pion: PionVivant = PionVivant.new()
var _surtitre: Label
var _nom: Label
var _tween: Tween


func _init() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	visible = false
	for n: Control in [_blanc, _iris, _contenu]:
		n.mouse_filter = Control.MOUSE_FILTER_IGNORE
		add_child(n)
	_pion.respire = false    # il ne reste qu’un instant, et son échelle sert à son saut
	_contenu.add_child(_pion)
	_surtitre = _ligne(Polices.titre())
	_surtitre.text = "C’est à"
	_nom = _ligne(Polices.titre())


func _ligne(police: Font) -> Label:
	var l: Label = Label.new()
	l.add_theme_font_override("font", police)
	l.add_theme_color_override("font_color", Charte.ENCRE)
	l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_contenu.add_child(l)
	return l


func ouverte() -> bool:
	return visible


func ouvrir(pseudo: String, couleur: Color, picto: Texture2D, longue: bool) -> void:
	_disposer(pseudo, couleur, picto)
	if _tween != null and _tween.is_valid():
		_tween.kill()
	visible = true
	_contenu.modulate.a = 1.0
	var t: float = 1.0 if longue else 0.72    # la même entrée, plus vive
	_tween = create_tween().set_parallel(true)
	for o: Array in [[_blanc, 0.0], [_iris, 0.07]]:
		(o[0] as Oeil).scale = Vector2(1.0, 0.01)
		_tween.tween_property(o[0], "scale:y", 1.0, 0.62 * t).set_delay(float(o[1]) * t).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	for s: Array in [[_pion, 0.14, 0.56], [_nom, 0.22, 0.62]]:
		_sauter_dedans(s[0], float(s[1]) * t, float(s[2]) * t)
	_surtitre.modulate.a = 0.0
	_surtitre.position.y += 40.0
	_tween.tween_property(_surtitre, "modulate:a", 1.0, 0.2 * t).set_delay(0.26 * t)
	_tween.tween_property(_surtitre, "position:y", -40.0, 0.36 * t).as_relative().set_delay(0.26 * t).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	_pion.regarder(PionVivant.DROITE)
	var duree: float = LONGUE_S if longue else COURTE_S
	if longue:
		_tween.tween_callback(_pion.cligner).set_delay(1.1)
	_tween.tween_callback(_pion.regarder.bind(PionVivant.BAS)).set_delay(duree - FERMER_S - 0.25)    # il montre où la suite se passe
	_refermer(duree - FERMER_S)


## Un autre titre prend la parole.
func fermer() -> void:
	if not visible:
		return
	_tween.kill()
	_tween = create_tween().set_parallel(true)
	_refermer(0.0)


func couper() -> void:
	if _tween != null and _tween.is_valid():
		_tween.kill()
	_finir()


func _refermer(delai: float) -> void:
	_tween.tween_property(_contenu, "modulate:a", 0.0, 0.11).set_delay(delai)
	for o: Oeil in [_blanc, _iris]:
		_tween.tween_property(o, "scale:y", 0.0, FERMER_S).set_delay(delai).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_IN_OUT)
	_tween.chain().tween_callback(_finir)


func _finir() -> void:
	if visible:
		visible = false
		refermee.emit()


func _sauter_dedans(n: Control, delai: float, duree: float) -> void:
	n.scale = Vector2.ONE * 0.5
	n.modulate.a = 0.0
	_tween.tween_property(n, "modulate:a", 1.0, duree * 0.25).set_delay(delai)
	_tween.tween_property(n, "scale", Vector2.ONE, duree).set_delay(delai).set_custom_interpolator(Charte.ressort)


func _disposer(pseudo: String, couleur: Color, picto: Texture2D) -> void:
	var ecran: Vector2 = get_viewport_rect().size if is_inside_tree() else ZoneEcran.TAILLE_REF
	size = Vector2(ecran.x, HAUTEUR)
	position = Vector2(0.0, (ecran.y - HAUTEUR) * 0.5)
	for o: Array in [[_blanc, 0.0, Charte.PAPIER], [_iris, BORD, Charte.fond_joueur(couleur)]]:
		var oeil: Oeil = o[0]
		oeil.couleur = o[2]
		oeil.size = Vector2(ecran.x * 1.04, HAUTEUR - 2.0 * float(o[1]))
		oeil.position = Vector2(-ecran.x * 0.02, o[1])
		oeil.pivot_offset = oeil.size * 0.5
		oeil.queue_redraw()
	_pion.montrer(picto)
	var cote: float = COTE_PION if picto != null else 0.0
	var gauche: float = cote + (ECART if cote > 0.0 else 0.0)
	_pion.size = Vector2(cote, cote)
	_pion.pivot_offset = Vector2(cote * 0.5, cote)
	_ecrire(_surtitre, _surtitre.text, TAILLE_SURTITRE)
	var taille: int = Charte.taille_pour(pseudo, _nom.get_theme_font("font"), TAILLE_NOM, LARGEUR_MAX - gauche)
	while _poser(pseudo, taille, gauche) < 12.0 and taille > CadreTexte.TAILLE_MIN:
		taille -= 6


## Pose le pion, « C’est à » et le nom. Rend la place qui reste sous la dernière lettre, là où l’œil se referme.
func _poser(pseudo: String, taille: int, gauche: float) -> float:
	_ecrire(_nom, pseudo, taille)
	var accent: float = Charte.accent(pseudo, taille) * 0.7    # il touchait « C’est à »
	var bloc: float = _surtitre.size.y + accent + _nom.size.y * 0.86    # la ligne des titres est haute : on resserre les deux
	var x: float = (size.x - gauche - maxf(_nom.size.x, _surtitre.size.x)) * 0.5
	var y: float = (HAUTEUR - bloc) * 0.5 - 10.0
	_pion.position = Vector2(x, (HAUTEUR - _pion.size.y) * 0.5)
	_surtitre.position = Vector2(x + gauche, y)
	_nom.position = Vector2(x + gauche - taille * 0.03, y + _surtitre.size.y + accent - _nom.size.y * 0.1)
	_nom.pivot_offset = Vector2(0.0, _nom.size.y)
	var pied: Vector2 = Vector2(_nom.size.x, _nom.get_theme_font("font").get_ascent(taille))
	var jambe: Vector2 = Vector2(-0.25, 0.22) * taille if pseudo.right(1) in "gjpqy" else Vector2.ZERO    # « Jérémy » descend, un peu en retrait
	return minf(_place_sous(pied), _place_sous(pied + jambe))


## Entre un point du nom et le bas de l’œil.
func _place_sous(p: Vector2) -> float:
	var t: float = (_nom.position.x + p.x - _iris.position.x) / _iris.size.x
	return HAUTEUR * 0.5 + 1.96 * t * (1.0 - t) * _iris.size.y - _nom.position.y - p.y    # l’arc de `Charte.amande`


func _ecrire(l: Label, texte: String, taille: int) -> void:
	var police: Font = l.get_theme_font("font")
	l.add_theme_font_size_override("font_size", taille)
	l.text = texte
	l.size = Vector2(ceilf(Charte.large(texte, police, taille)) + 2.0, ceilf(police.get_height(taille)))
