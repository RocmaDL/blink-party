class_name SceneAchatBlink
extends SceneSpeciale
## Achat du Blink : la caméra se rapproche, l’œil doré descend sur le joueur, des pièces
## jaillissent vers lui, éclat doré. Environ 3,4 s.


func jouer(p: Plateau, params: Dictionary) -> void:
	plateau = p
	var jid: String = str(params.get("joueurId", ""))
	var pion: Pion = plateau.pions.get(jid) as Pion
	if pion == null:
		return
	var marque: Node3D = plateau.marqueur_blink()
	var tete: Vector3 = pion.position + Vector3(0, 0.0, 0)
	plateau.camera.zoom(9.0, 44.0)
	Sons.jouer("blink_achat")
	# l’œil quitte sa case et vient au-dessus du joueur
	marque.visible = true
	var t: Tween = create_tween().set_parallel(true)
	t.tween_property(marque, "position", tete + Vector3(0, 0.6, 0), 0.9).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN_OUT)
	t.tween_property(marque, "scale", Vector3.ONE * 1.35, 0.9)
	await _attendre(0.95)
	# pièces qui jaillissent vers le Blink
	var pieces: Array[Sprite3D] = []
	for i: int in range(9):
		var a: float = TAU * float(i) / 9.0
		var s: Sprite3D = _sprite("res://assets/pictos/piece.svg", 0.7, tete + Vector3(cos(a) * 1.1, 0.3, sin(a) * 1.1))
		s.scale = Vector3.ZERO
		pieces.append(s)
		var tp: Tween = create_tween()
		tp.tween_interval(0.05 * i)
		tp.tween_property(s, "scale", Vector3.ONE, 0.12)
		tp.tween_property(s, "position", tete + Vector3(0, 3.3, 0), 0.5).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)
		tp.tween_callback(s.queue_free)
	await _attendre(1.05)
	# éclat doré
	var tor: TorusMesh = TorusMesh.new()
	tor.inner_radius = 0.9
	tor.outer_radius = 1.1
	tor.rings = 40
	tor.ring_segments = 6
	var anneau: MeshInstance3D = MeshInstance3D.new()
	anneau.mesh = tor
	var m: StandardMaterial3D = StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.albedo_color = Color("FFD23F")
	anneau.material_override = m
	anneau.position = tete + Vector3(0, 0.4, 0)
	anneau.rotation_degrees.x = 90.0
	anneau.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(anneau)
	var te: Tween = create_tween().set_parallel(true)
	te.tween_property(anneau, "scale", Vector3.ONE * 4.0, 0.6).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
	te.tween_property(m, "albedo_color:a", 0.0, 0.6)
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	var jd: Dictionary = plateau.joueur(jid)
	if not jd.is_empty():
		jd["blinks"] = int(jd["blinks"]) + 1
		plateau.interface.cartes.afficher(plateau.joueurs, plateau.actif_id)
	plateau.interface.message("Blink acheté !", 1.8)
	var lab: Label3D = _label("+1", 150, Color("FFD23F"), tete + Vector3(0, 3.6, 0.2))
	lab.scale = Vector3.ZERO
	var tl: Tween = create_tween()
	tl.tween_property(lab, "scale", Vector3.ONE, 0.25).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	tl.tween_interval(0.9)
	tl.tween_property(lab, "modulate:a", 0.0, 0.25)
	await _attendre(1.3)
	marque.scale = Vector3.ONE
	plateau.suivre_joueur(plateau.actif_id)
	anneau.queue_free()
	lab.queue_free()
