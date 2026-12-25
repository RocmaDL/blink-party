class_name CoffrePomme
extends Node3D
## Le coffre de pièces en chocolat, cerclé de corail, une pomme pour serrure. Ses deux yeux suivent la cloche du moment. Il
## s’ouvre, tremble et rebondit ; la scène règle tout à chaque image, d’après l’heure.

const GRAND_OUVERT: float = -70.0
const COTE_MAX: float = 35.0      # jusqu’où tournent ses yeux, en degrés
const HAUT_MAX: float = 15.0

var ouverture: float = 0.0       # 0 fermé, 1 grand ouvert
var plein: int = 1               # quel tas de pièces : 0 (vide) à 3
var tremble: float = 0.0
var ecrase: float = 0.0          # 0 à 1 : il vient d’atterrir, ou de se faire cogner
var taille: float = 1.0
var regard: Vector3 = Vector3.INF    # où il regarde, dans le repère du monde ; INF : droit devant
var _corps: Node3D
var _couvercle: Node3D
var _tas: Array[Node3D] = []
var _yeux: Array[Node3D] = []
var _t: float = 0.0


func _init() -> void:
	_corps = Node3D.new()
	add_child(_corps)
	var caisse: Node3D = ModelesPomme.piece("coffre")
	_corps.add_child(caisse)
	_couvercle = ModelesPomme.piece("couvercle")
	_couvercle.position = ModelesRoulette.ancre(caisse, "Charniere", Vector3(0, 0.86, -0.7))
	_corps.add_child(_couvercle)
	for nom: String in ["OeilG", "OeilD"]:
		var oeil: Node3D = ModelesPomme.piece("oeil")
		oeil.position = ModelesRoulette.ancre(caisse, nom, Vector3(-0.23 if nom == "OeilG" else 0.23, 0.69, 0.76))
		_corps.add_child(oeil)
		_yeux.append(oeil)
	for k: int in range(3):
		var tas: Node3D = ModelesPomme.piece("tas_%d" % (k + 1))
		tas.position = ModelesRoulette.ancre(caisse, "Tas", Vector3(0, 0.32, 0))
		_corps.add_child(tas)
		_tas.append(tas)


## Quel tas montrer pour ce nombre de pièces, selon la taille du groupe.
static func tas_pour(pieces: int, membres: int) -> int:
	if pieces <= 0:
		return 0
	var chacun: float = float(pieces) / float(maxi(membres, 1))
	return 1 if chacun <= 11.0 else (2 if chacun <= 19.0 else 3)


## Milieu du coffre, dans le repère du monde : d’où partent les pièces, où visent les mains.
func milieu() -> Vector3:
	return global_position + Vector3(0, 0.75 * taille, 0)


## Où se posent les doigts d’une main venue de `depuis` (repère du monde) : sur le bord, du côté qu’on voit ; en duos la table est
## plus serrée, c’est sur le couvercle.
func prise(depuis: Vector3) -> Vector3:
	var d: Vector3 = global_basis.orthonormalized().inverse() * (depuis - global_position) / taille
	if taille < 1.0:
		return global_position + global_basis.orthonormalized() * Vector3(clampf(d.x, -0.5, 0.5), 1.42, clampf(d.z * 0.2, -0.35, 0.35)) * taille
	var x: float = clampf(d.x, -0.92, 0.92)
	return global_position + global_basis.orthonormalized() * Vector3(x, lerpf(1.55, 1.12, smoothstep(0.25, 0.75, absf(x))), clampf(d.z * 0.22, -0.40, 0.55))


func regler(delta: float) -> void:
	_t += delta
	for k: int in range(3):
		_tas[k].visible = plein == k + 1
		_tas[k].scale = Vector3(1.0, lerpf(0.5, 1.0, smoothstep(0.1, 0.75, ouverture)), 1.0)    # il gonfle en sortant : il ne perce jamais le couvercle
	_couvercle.rotation.x = deg_to_rad(GRAND_OUVERT) * ouverture - deg_to_rad(7.0) * tremble * absf(sin(_t * 27.0))
	_corps.rotation.z = deg_to_rad(4.0) * tremble * sin(_t * 33.0)
	_corps.position.y = 0.05 * tremble * absf(sin(_t * 24.0))
	_regarder(1.0 - exp(-12.0 * delta))
	var e: float = 1.0 - 0.28 * ecrase
	_corps.scale = Vector3(1.0 / sqrt(e), e, 1.0 / sqrt(e)) * taille


func _regarder(x: float) -> void:
	var cote: float = deg_to_rad(12.0) * sin(_t * 0.9)
	var haut: float = 0.0
	if regard.is_finite():
		var d: Vector3 = (global_basis.orthonormalized().inverse() * (regard - milieu())).normalized()
		cote = clampf(atan2(d.x, d.z), -deg_to_rad(COTE_MAX), deg_to_rad(COTE_MAX))
		haut = clampf(asin(d.y), -deg_to_rad(HAUT_MAX), deg_to_rad(HAUT_MAX))
	var clin: float = 0.12 if fmod(_t + taille, 3.9) < 0.12 else 1.0
	for oeil: Node3D in _yeux:
		oeil.rotation = Vector3(lerp_angle(oeil.rotation.x, -haut, x), lerp_angle(oeil.rotation.y, cote, x), 0.0)
		oeil.scale.y = lerpf(oeil.scale.y, clin, minf(x * 2.0, 1.0))
