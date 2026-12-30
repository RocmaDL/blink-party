class_name PionVivant
extends Control
## Le pion d’un joueur (ou un dessin du jeu) sur l’interface, vivant : il respire, cligne, regarde là où ça se passe, saute quand on
## parle de lui. C’est lui le visage de l’interface : grand, jamais dans une boîte. Il occupe le carré `size`, les pieds en bas.
## L’œil du Blink est tout entier un œil : quand il cligne, c’est le dessin qui se ferme.

## Regards, en unités du dessin (boîte de 120) : les mêmes que ceux du site (`styles/mouvement.css`).
const DROITE: Vector2 = Vector2(2.2, 0.0)
const GAUCHE: Vector2 = Vector2(-4.2, 0.0)
const HAUT: Vector2 = Vector2(0.0, -4.6)
const HAUT_DROITE: Vector2 = Vector2(1.8, -4.2)
const HAUT_GAUCHE: Vector2 = Vector2(-3.6, -4.0)
const BAS: Vector2 = Vector2(-1.0, 3.4)
const CLIN_S: float = 0.16
const SOUFFLE_S: float = 2.8

## Faux : il ne respire pas (une rangée de huit petits pions grouillerait).
var respire: bool = true
var dort: bool = false:
	set(oui):
		dort = oui
		queue_redraw()
var _image: Texture2D
var _yeux: PackedVector2Array = PackedVector2Array()
var _oeil: bool = false          # c’est l’œil du Blink
var _couleur: Color = Color.WHITE
var _regard: Vector2 = Vector2.ZERO
var _regard_voulu: Vector2 = Vector2.ZERO
var _ferme: float = 0.0          # paupière : 0 ouverte, 1 fermée
var _clin: float = 3.0           # temps avant le prochain clin d’œil
var _temps: float = 0.0
var _saut: float = 0.0           # hauteur du saut, en part de la taille
var _tasse: float = 0.0          # il s’écrase avant et après
var _tween: Tween


func _init() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	_temps = randf() * SOUFFLE_S    # jamais tous ensemble
	_clin = randf_range(0.8, 5.0)


## `picto` vient de `PictosPions.texture` ; `null` : personne.
func montrer(picto: Texture2D) -> void:
	visible = picto != null
	if picto == null:
		return
	if picto.has_meta(&"astre"):
		_couleur = picto.get_meta(&"couleur")
		_image = PictosPions.corps(picto.get_meta(&"astre"), _couleur)
		_yeux = PictosPions.yeux(picto.get_meta(&"astre"))
	else:
		_image = picto
		_yeux = PackedVector2Array()
	_oeil = picto == Charte.image(Charte.OEIL)
	queue_redraw()


func regarder(ou: Vector2) -> void:
	_regard_voulu = ou


## Il s’écrase, saute, retombe. `force` : 1 pour une petite joie, 2 pour une grande.
func sauter(force: float = 1.0, delai: float = 0.0) -> void:
	if not is_inside_tree():
		return
	if _tween != null and _tween.is_valid():
		_tween.kill()
	_tween = create_tween()
	if delai > 0.0:
		_tween.tween_interval(delai)
	_tween.tween_method(_ecraser, 0.0, 1.0, 0.09).set_ease(Tween.EASE_OUT)
	_tween.tween_method(_monter.bind(0.16 * force), 0.0, 1.0, 0.36)
	_tween.tween_method(_ecraser, 1.0, 0.0, 0.3).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)


func cligner() -> void:
	_clin = 0.0


func _ecraser(t: float) -> void:
	_tasse = t
	_saut = 0.0
	queue_redraw()


func _monter(t: float, haut: float) -> void:
	_saut = haut * 4.0 * t * (1.0 - t)
	_tasse = -0.6 * sin(t * PI)
	queue_redraw()


func _process(delta: float) -> void:
	if _image == null or not is_visible_in_tree():
		return
	_temps += delta
	if respire:
		var s: float = 0.5 - 0.5 * cos(_temps * TAU / SOUFFLE_S)
		pivot_offset = Vector2(size.x * 0.5, size.y)
		scale = Vector2(1.0 + 0.02 * s, 1.0 - 0.03 * s)
	if _regard.distance_to(_regard_voulu) > 0.05:
		_regard = _regard.lerp(_regard_voulu, 1.0 - exp(-14.0 * delta))
		queue_redraw()
	_clin -= delta
	if _clin < 0.0:
		_ferme = maxf(1.0 - absf(_clin + CLIN_S * 0.5) / (CLIN_S * 0.5), 0.0)
		if _clin < -CLIN_S:
			_ferme = 0.0
			_clin = randf_range(2.4, 6.5)
		queue_redraw()


func _draw() -> void:
	if _image == null:
		return
	var e: float = size.x / 120.0
	var large: float = 1.0 + 0.12 * _tasse
	var haut: float = 1.0 - 0.16 * _tasse
	draw_set_transform(Vector2(size.x * 0.5 * (1.0 - large), size.y * (1.0 - haut) - _saut * size.y), 0.0, Vector2(large, haut))
	var ferme: float = maxf(_ferme, 0.62 if dort else 0.0)    # pour l’œil du Blink, qui somnole : fermé, ce serait un trait
	var haut_image: float = size.x * _image.get_height() / _image.get_width()    # un autre dessin qu’un pion n’est pas carré
	if _oeil:
		haut_image *= lerpf(1.0, 0.1, ferme)
	draw_texture_rect(_image, Rect2(0.0, (size.y - haut_image) * 0.5, size.x, haut_image), false)
	for c: Vector2 in _yeux:
		var r: Vector2 = PictosPions.RAYONS_OEIL
		if dort:    # comme au téléphone (`.regard--dort`) : l’arc du bas, et c’est tout
			draw_ellipse_arc(c * e, r.x * 0.68 * e, r.y * 0.68 * e, 0.3, PI - 0.3, 12, Charte.ENCRE, 4.2 * e, true)
			for a: float in [0.3, PI - 0.3]:
				draw_circle((c + Vector2(cos(a) * r.x, sin(a) * r.y) * 0.68) * e, 2.1 * e, Charte.ENCRE, true, -1.0, true)
			continue
		var bord: float = PictosPions.TRAIT_OEIL * 0.5
		draw_ellipse(c * e, (r.x + bord) * e, (r.y + bord) * e, Charte.ENCRE, true, -1.0, true)
		draw_ellipse(c * e, (r.x - bord) * e, (r.y - bord) * e, Charte.LAMPE, true, -1.0, true)
		draw_circle((c + PictosPions.PUPILLE + _regard) * e, PictosPions.RAYON_PUPILLE * e, Charte.ENCRE, true, -1.0, true)
		if ferme > 0.02:
			_fermer_l_oeil(c * e, (r - Vector2(bord, bord)) * e, ferme, e)


## La paupière descend, à la couleur du pion ; son bord est un trait.
func _fermer_l_oeil(c: Vector2, r: Vector2, ferme: float, e: float) -> void:
	var bas: float = -1.0 + 2.0 * ferme              # de −1 (en haut) à 1 (en bas), en part du rayon
	var demi: float = asin(clampf(bas, -1.0, 1.0))
	var p: PackedVector2Array = PackedVector2Array()
	for i: int in range(17):
		var a: float = lerpf(PI - demi, TAU + demi, i / 16.0)
		p.append(c + Vector2(cos(a) * r.x, sin(a) * r.y))
	if ferme < 0.98:
		draw_colored_polygon(p, _couleur)
		draw_line(p[0], p[16], Charte.ENCRE, PictosPions.TRAIT_OEIL * e, true)
	else:
		draw_ellipse(c, r.x, r.y, _couleur, true, -1.0, true)
		draw_ellipse_arc(c, r.x, r.y * 0.4, 0.2, PI - 0.2, 12, Charte.ENCRE, PictosPions.TRAIT_OEIL * e, true)
