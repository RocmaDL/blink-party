class_name CanonTartes
extends Node3D
## Le canon à tartes, sur son plateau tournant au milieu de la table. Il se règle à chaque image (angle, bascule) ; le recul, la
## secousse et le gonflement s’amortissent tout seuls.

const REPOS: float = -14.0       # bascule au repos, degrés (négatif : la bouche se lève)
const VISE: float = 6.0          # la bouche est un peu plus haute que les visages

var angle: float = PI            # voir `RegieRoulette.angle_place` ; PI : vers le salon
var bascule: float = REPOS
var secousse: float = 0.0        # 0 à 1 : il se secoue pour tout mélanger
var gonfle: float = 0.0          # 0 à 1 : la double crème le remplit
var bouche: Node3D
var entonnoir: Node3D

var _tournant: Node3D
var _anneau: Node3D
var _axe: Node3D                 # l’axe de bascule
var _corps: Node3D               # recul et écrasement
var _manivelle: Node3D
var _yeux: Node3D                # il a des yeux : il cligne, et regarde de côté quand il hésite
var regard: float = 0.0          # −1 à 1
var ferme: float = 0.0           # 1 : il plisse les yeux (le tir, la secousse)
var _recul: float = 0.0
var _hoquet: float = 0.0
var _t: float = 0.0


func _init() -> void:
	_tournant = Node3D.new()
	add_child(_tournant)
	_anneau = ModelesRoulette.piece("anneau")
	_tournant.add_child(_anneau)
	var socle: Node3D = ModelesRoulette.piece("socle")
	socle.position = ModelesRoulette.ancre(_anneau, "Socle", Vector3(0, 0.14, 0))
	_tournant.add_child(socle)
	_axe = Node3D.new()
	_axe.position = socle.position + ModelesRoulette.ancre(socle, "Canon", Vector3(0, 1.0, 0))
	_tournant.add_child(_axe)
	_corps = Node3D.new()
	_axe.add_child(_corps)
	var tube: Node3D = ModelesRoulette.piece("canon")
	_corps.add_child(tube)
	bouche = _repere(ModelesRoulette.ancre(tube, "Bouche", Vector3(0, 0, 1.36)))
	entonnoir = _repere(ModelesRoulette.ancre(tube, "Entonnoir", Vector3(0, 1.12, -0.36)))
	_manivelle = ModelesRoulette.piece("manivelle")
	_manivelle.position = ModelesRoulette.ancre(tube, "Manivelle", Vector3(0.78, 0, -0.3))
	_corps.add_child(_manivelle)
	_yeux = ModelesRoulette.piece("yeux")
	_yeux.position = ModelesRoulette.ancre(tube, "Yeux", Vector3(0, 0.62, 0.7))
	_corps.add_child(_yeux)


func _repere(p: Vector3) -> Node3D:
	var n: Node3D = Node3D.new()
	n.position = p
	_corps.add_child(n)
	return n


## Le plateau tournant remplit le trou de la table, qui s’élargit avec le nombre de joueurs.
func elargir(k: float) -> void:
	_anneau.scale = Vector3(k, 1.0, k)


func tirer() -> void:
	_recul = 1.0


## Un petit sursaut : une tarte vient d’entrer, ou il tousse.
func hoqueter(force: float = 1.0) -> void:
	_hoquet = force


func _process(delta: float) -> void:
	_t += delta
	_recul = lerpf(_recul, 0.0, 1.0 - exp(-4.2 * delta))
	_hoquet = lerpf(_hoquet, 0.0, 1.0 - exp(-6.0 * delta))
	var avant: float = _tournant.rotation.y
	_tournant.rotation.y = RegieRoulette.lacet(angle) + 0.10 * secousse * sin(_t * 37.0)
	_manivelle.rotation.z += angle_difference(avant, _tournant.rotation.y) * 2.0 + secousse * delta * 16.0
	_axe.rotation.x = deg_to_rad(bascule - 13.0 * _recul + 7.0 * secousse * sin(_t * 29.0))
	_axe.rotation.z = deg_to_rad(8.0) * secousse * sin(_t * 23.0)
	_corps.position = Vector3(0, 0.05 * secousse * absf(sin(_t * 31.0)), -0.42 * _recul)
	var s: float = 1.0 + 0.10 * _hoquet * sin(_t * 26.0) + 0.05 * secousse * sin(_t * 41.0)
	var g: float = 1.0 + 0.16 * gonfle * (1.0 + 0.12 * sin(_t * 9.0))
	var clin: float = 1.0 if fmod(_t, 3.7) < 0.12 else 0.0
	_yeux.scale.y = lerpf(_yeux.scale.y, lerpf(1.0, 0.12, maxf(clin, ferme)), 1.0 - exp(-26.0 * delta))
	_yeux.rotation.y = lerpf(_yeux.rotation.y, deg_to_rad(20.0) * regard, 1.0 - exp(-10.0 * delta))
	_corps.scale = Vector3(g / sqrt(s), g / sqrt(s), s * (1.0 - 0.18 * _recul))
