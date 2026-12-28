class_name Portillon
extends Node3D
## Petit portillon posé en travers d’une route que le Grand Tournesol ouvre ou ferme : deux bornes à lanterne et un bras
## rayé. Bras levé, lanternes allumées : on passe. Bras baissé, lanternes éteintes : fermé. Bas et fin, il ne cache rien.

const Formes = preload("res://scripts/plateau/formes.gd")
const OUVERT: Color = Color("7BFFE8")
const ETEINT: Color = Color("5A5F9E")
const DEMI_LARGEUR: float = 0.66
const HAUT_BRAS: float = 0.46
## Angle du bras levé (degrés).
const LEVE: float = 78.0
const DUREE: float = 0.6

var ouvert: bool = false
var _bornes: MeshInstance3D
var _bras: MeshInstance3D
var _mouvement: Tween


func _init() -> void:
	_bornes = Quartier.piece(_maille_bornes(false), true)
	add_child(_bornes)
	_bras = Quartier.piece(_maille_bras(), true)
	_bras.position = Vector3(-DEMI_LARGEUR, HAUT_BRAS, 0)
	add_child(_bras)


func regler(oui: bool, anime: bool) -> void:
	ouvert = oui
	var maillage: ArrayMesh = _maille_bornes(oui)
	_bornes.mesh = OutilsMesh.avec_normales_lissees(maillage) if OutilsMesh.contours_actifs else maillage
	if _mouvement != null and _mouvement.is_valid():
		_mouvement.kill()
	var but: float = LEVE if oui else 0.0
	if not anime or not is_inside_tree():
		_bras.rotation_degrees.z = but
		return
	_mouvement = create_tween()
	_mouvement.tween_property(_bras, "rotation_degrees:z", but, DUREE).set_trans(Tween.TRANS_BACK if oui else Tween.TRANS_BOUNCE).set_ease(Tween.EASE_OUT)


static func _maille_bornes(allumees: bool) -> ArrayMesh:
	return Formes.fabriquer("bornes%d" % int(allumees), func(f: RefCounted) -> void:
		for s: float in [-1.0, 1.0]:
			var t: Transform3D = Formes.a(Vector3(s * DEMI_LARGEUR, 0, 0))
			f.revolution([Vector2(0.15, -0.4), Vector2(0.15, 0.06), Vector2(0.10, 0.12), Vector2(0.09, 0.52), Vector2(0.15, 0.55), Vector2(0.15, 0.61), Vector2(0, 0.61)], Formes.LAMPE, t, 10)
			f.revolution([Vector2(0.12, 0.60), Vector2(0.18, 0.72), Vector2(0.14, 0.85), Vector2(0, 0.90)], OUVERT if allumees else ETEINT, t, 10), 0.9)


## Bras rayé corail et crème, son axe au bord gauche.
static func _maille_bras() -> ArrayMesh:
	return Formes.fabriquer("bras_portillon", func(f: RefCounted) -> void:
		for i: int in range(5):
			f.boite(Vector3(0.25, 0.16, 0.10), Formes.CORAIL if i % 2 == 0 else Formes.LAMPE, Formes.a(Vector3(0.14 + 0.245 * i, 0, 0.13)), 0.02)
		f.revolution([Vector2(0.10, -0.06), Vector2(0.10, 0.06), Vector2(0, 0.07)], Formes.RELEVE, Formes.a(Vector3(0, 0, 0.12), Vector3(90, 0, 0)), 9), 1.0)
