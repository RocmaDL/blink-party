class_name SceneVolBlink
extends SceneSpeciale
## Vol de Blink : la caméra passe de la victime au voleur, l’œil s’envole sur un grand arc
## violet. Environ 6 s.


func jouer(p: Plateau, params: Dictionary) -> void:
	plateau = p
	var voleur: Pion = plateau.pions.get(str(params.get("voleurId", ""))) as Pion
	var victime: Pion = plateau.pions.get(str(params.get("victimeId", ""))) as Pion
	if voleur == null or victime == null:
		return
	var nv: String = str(plateau.joueur(voleur.identifiant).get("pseudo", "?"))
	var nvic: String = str(plateau.joueur(victime.identifiant).get("pseudo", "?"))
	plateau.interface.titre_scene("Vol de Blink !", "%s prend un Blink à %s" % [nv, nvic], Color("B79BFF"), 5.6)
	Sons.jouer("blink_vol")
	var marque: Node3D = plateau.marqueur_blink()
	# 1. la victime : l’œil apparaît au-dessus d’elle
	plateau.camera.regler_yaw(plateau.yaw_pour_case(victime.case_id))
	plateau.camera.regarder(victime.position + Vector3(0, 0.5, 0), 11.0)
	marque.visible = true
	marque.position = victime.position + Vector3(0, 0.4, 0)
	marque.scale = Vector3.ZERO
	var t: Tween = create_tween()
	t.tween_property(marque, "scale", Vector3.ONE * 1.3, 0.4).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	var l1: Label3D = _label("−1", 150, Color("FF6B4A"), victime.position + Vector3(0, 3.8, 0.2))
	var jv: Dictionary = plateau.joueur(victime.identifiant)
	var jo: Dictionary = plateau.joueur(voleur.identifiant)
	if not jv.is_empty():
		jv["blinks"] = maxi(int(jv["blinks"]) - 1, 0)
		plateau.interface.cartes.afficher(plateau.joueurs, plateau.actif_id)
	await _attendre(1.5)
	l1.queue_free()
	# 2. vol : grand arc vers le voleur, la caméra suit
	var a: Vector3 = marque.position
	var b: Vector3 = voleur.position + Vector3(0, 0.6, 0)
	var dist: float = a.distance_to(b)
	plateau.camera.regler_yaw(plateau.yaw_pour_case(voleur.case_id))
	plateau.camera.regarder((a + b) * 0.5, clampf(11.0 + dist * 0.35, 11.0, 34.0))
	var tv: Tween = create_tween()
	tv.tween_method(func(u: float) -> void: marque.position = Navettes.point_courbe(a, b, 4.0 + dist * 0.12, u), 0.0, 1.0, 1.8).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN_OUT)
	await _attendre(1.5)
	plateau.camera.regarder(b, 11.0)
	await _attendre(0.5)
	# 3. le voleur : atterrissage
	var l2: Label3D = _label("+1", 150, Color("FFD23F"), voleur.position + Vector3(0, 3.8, 0.2))
	if not jo.is_empty():
		jo["blinks"] = int(jo["blinks"]) + 1
		plateau.interface.cartes.afficher(plateau.joueurs, plateau.actif_id)
	voleur.rebondir()
	await _attendre(1.6)
	l2.queue_free()
	marque.scale = Vector3.ONE
	plateau.suivre_joueur(plateau.actif_id)
