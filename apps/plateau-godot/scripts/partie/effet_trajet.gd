class_name EffetTrajet
extends Node3D
## Pièces qui vont d’un endroit à un autre, en arc, l’une derrière l’autre : une perte qui coule dans la Citerne, un péage qui
## passe d’un pion à la Pousse, la Citerne qui se déverse. Le montant exact est écrit ailleurs (bulle, récit).

const MODELE: String = "res://assets/modeles/piece.glb"
const NB_MAX: int = 14

signal arrivee(rang: int)


## `loin` : la destination est hors de l’image, les pièces partent vers elle puis s’effacent en route.
static func lancer(plateau: Plateau, de: Vector3, vers: Vector3, nombre: int, duree: float, loin: bool = false, arc: float = 1.6) -> EffetTrajet:
	var e: EffetTrajet = EffetTrajet.new()
	plateau.add_child(e)
	e._jouer(de, vers, clampi(nombre, 1, NB_MAX), duree, loin, arc, deg_to_rad(plateau.camera.yaw_courant_deg()))
	return e


func _jouer(de: Vector3, vers: Vector3, n: int, duree: float, loin: bool, arc: float, yaw: float) -> void:
	var but: Vector3 = de + (vers - de).limit_length(4.5) + Vector3(0, 0.8, 0) if loin else vers
	var vol: float = duree * (0.75 if n > 1 else 1.0)
	var fin: Tween
	for i: int in range(n):
		var piece: Node3D = OutilsMesh.modele(MODELE, true, 3.0)
		add_child(piece)
		piece.position = de
		piece.rotation.y = yaw
		piece.scale = Vector3.ONE * 0.01
		var ecart: Vector3 = Vector3(0.35 * sin(i * 2.4), 0.0, 0.35 * cos(i * 2.4))
		var t: Tween = piece.create_tween()
		t.tween_interval((duree - vol) * float(i) / maxf(n - 1, 1))
		t.tween_property(piece, "scale", Vector3.ONE, 0.1)
		t.parallel().tween_method(func(u: float) -> void: piece.position = de.lerp(but + ecart, u) + Vector3(0, 4.0 * u * (1.0 - u) * arc, 0), 0.0, 1.0, vol).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN_OUT)
		t.parallel().tween_property(piece, "rotation:y", yaw + TAU, vol)
		if loin:
			t.parallel().tween_property(piece, "scale", Vector3.ONE * 0.01, vol * 0.4).set_delay(vol * 0.6)
		t.tween_callback(arrivee.emit.bind(i))
		t.tween_property(piece, "scale", Vector3.ONE * 0.01, 0.1)
		fin = t
	fin.tween_callback(queue_free)
