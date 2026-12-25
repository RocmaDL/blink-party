class_name EffetPieces
extends Node3D
## Pièces en volume autour d’un pion : elles sautent de la case vers lui quand il gagne, elles s’échappent de lui
## et retombent quand il perd. Au plus `NB_MAX` pièces : le montant exact est dans la bulle et le récit.

const MODELE: String = "res://assets/modeles/piece.glb"
const NB_MAX: int = 5
const ECART_S: float = 0.09
const VOL_S: float = 0.7


## Lance l’effet et se libère tout seul. `yaw` : angle de la caméra (radians), pour que les pièces lui fassent face.
static func lancer(parent: Node3D, pion: Pion, delta: int, yaw: float) -> EffetPieces:
	var e: EffetPieces = EffetPieces.new()
	parent.add_child(e)
	e.position = pion.position
	e.rotation.y = yaw
	e._jouer(delta, pion.hauteur * pion.scale.y)
	return e


func _jouer(delta: int, hauteur: float) -> void:
	var n: int = mini(absi(delta), NB_MAX)
	if n == 0:
		queue_free()
		return
	var fin: Tween
	for i: int in range(n):
		var piece: Node3D = OutilsMesh.modele(MODELE, true, 3.0)
		add_child(piece)
		var part: float = 0.0 if n == 1 else float(i) / float(n - 1) * 2.0 - 1.0
		var sol: Vector3 = Vector3(part * 1.5 + (0.9 if n == 1 else 0.0), 0.05, 0.75 - 0.35 * absf(part))
		var corps: Vector3 = Vector3(part * 0.25, hauteur * 0.45, 0.55)
		piece.scale = Vector3.ONE * 0.01
		var t: Tween = piece.create_tween()
		t.tween_interval(ECART_S * i)
		t.tween_property(piece, "scale", Vector3.ONE, 0.12)
		t.parallel().tween_method(_arc.bind(piece, sol if delta > 0 else corps, corps if delta > 0 else sol), 0.0, 1.0, VOL_S).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN_OUT)
		t.parallel().tween_property(piece, "rotation:y", TAU, VOL_S)
		t.tween_property(piece, "scale", Vector3.ONE * 0.01, 0.16)
		fin = t
	fin.tween_callback(queue_free)


func _arc(u: float, piece: Node3D, a: Vector3, b: Vector3) -> void:
	piece.position = a.lerp(b, u) + Vector3(0, 4.0 * u * (1.0 - u) * 0.8, 0)
