class_name BrasPomme
extends Node3D
## Ce qu’un joueur cache sous sa cloche : une petite assiette (il partage), une main à ressort (il rafle), ou rien (il n’a pas
## choisi). Tant que la cloche est posée, rien ne les distingue : le contenu reste invisible, et `montrer` seul le décide.

const LONGUEUR_MAIN: float = 1.05
const HAUT_MAIN: float = 0.42

var echappe: Vector3 = Vector3.RIGHT    # de quel côté part la cloche : jamais devant le visage de son joueur
var taille_main: float = 1.0
var _cloche: Node3D
var _part: Node3D
var _bras: Node3D
var _tige: Node3D
var _main: Node3D


func preparer(couleur: Color) -> void:
	_cloche = ModelesPomme.piece_peinte("cloche", couleur)
	add_child(_cloche)
	_part = ModelesPomme.piece_peinte("part", couleur)
	add_child(_part)
	_bras = Node3D.new()
	_bras.position = Vector3(0, HAUT_MAIN, 0)
	add_child(_bras)
	_tige = ModelesPomme.piece("ressort")
	_bras.add_child(_tige)
	_main = ModelesPomme.piece_peinte("main", couleur)
	_bras.add_child(_main)
	fermer()


## Cloche posée, rien à voir dessous.
func fermer() -> void:
	visible = true
	_cloche.visible = true
	_cloche.position = Vector3.ZERO
	_cloche.rotation = Vector3.ZERO
	_cloche.scale = Vector3.ONE
	_part.visible = false
	_bras.visible = false


## `leve` : de 0 (posée) à 1 (partie). `quoi` : « partage », « rafle » ou "" (rien dessous). `tendu` : la main, de 0 à 1 (le bout
## des doigts est en `vers`).
func montrer(leve: float, quoi: String, tendu: float, vers: Vector3, tremble: float = 0.0) -> void:
	visible = true
	_cloche.visible = leve < 0.999
	_cloche.position = echappe * 0.95 * leve + Vector3(0, 0.75 * sin(PI * 0.62 * leve), 0)
	_cloche.rotation = Vector3(echappe.z, 0, -echappe.x) * 0.9 * leve    # elle bascule du côté où elle part
	_cloche.scale = Vector3.ONE * maxf(1.0 - smoothstep(0.45, 1.0, leve), 0.01)
	_part.visible = leve > 0.02 and quoi == "partage"
	_bras.visible = leve > 0.02 and quoi == "rafle" and tendu > 0.01
	if not _bras.visible:
		return
	var d: Vector3 = vers - _bras.global_position
	if absf(d.normalized().y) < 0.98:
		_bras.look_at(vers, Vector3.UP, true)
	var tige: float = maxf((d.length() - LONGUEUR_MAIN * taille_main) * tendu, 0.05)
	_tige.scale = Vector3(1, 1, tige)
	_main.position = Vector3(0.05 * tremble, 0, tige)
	_main.scale = Vector3.ONE * clampf(tendu * 2.5, 0.2, 1.0) * taille_main


func cacher() -> void:
	visible = false
