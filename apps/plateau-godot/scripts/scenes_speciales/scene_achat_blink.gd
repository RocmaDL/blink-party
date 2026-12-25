class_name SceneAchatBlink
extends SceneSpeciale
## Achat du Blink, en `achat_blink` secondes : le plus grand moment d’une partie (quatre au plus par joueur). La scène
## s’assombrit autour de l’acheteur, ses pièces partent, l’œil doré vole jusqu’à lui en tournant, s’arrête dans ses
## rayons, puis entre dans le pion, qui saute de joie : « +1 ». Le Blink suivant apparaît ailleurs (`blink_deplace`).
## La phrase (« Léa achète le Blink pour 30 pièces ! ») est posée par l’animateur dans le récit.

const OEIL: Texture2D = preload("res://assets/pictos/blink-ouvert.svg")
const JAUNE: Color = Color("FFD23F")
const PERTE: Color = Color("FF6B4A")
## Parts de la durée : il paie, l’œil arrive, l’œil se montre, il le prend et fête.
const PARTS: Array[float] = [0.27, 0.18, 0.25, 0.30]


func jouer(p: Plateau, params: Dictionary) -> void:
	plateau = p
	var jid: String = str(params.get("joueurId", ""))
	var pion: Pion = plateau.pions.get(jid) as Pion
	if pion == null:
		return
	var duree: float = Rythme.duree("achat_blink")
	var marque: MarqueurBlink = plateau.marqueur_blink() as MarqueurBlink
	pion.masquer_compteur()
	var pieds: Vector3 = pion.position
	var projecteur: Projecteur = Projecteur.poser(plateau, pion, 3.3, 1.7)
	projecteur.allumer()
	# 11 m et basse : on regarde le pion et l’œil presque de face, comme un portrait
	plateau.camera.zoom(11.0, 34.0)
	# 1. il paie : le prix s’affiche au-dessus de lui, ses pièces partent
	plateau.interface.etiquettes.bulle(jid, -int(params.get("prix", 0)), PERTE, duree * PARTS[0])
	plateau.interface.cartes.afficher(plateau.joueurs, plateau.actif_id)
	Sons.jouer("achat_objet")
	EffetPieces.lancer(plateau, pion, -int(params.get("prix", 0)), deg_to_rad(plateau.camera.yaw_courant_deg()))
	await _attendre(duree * PARTS[0])
	# 2. l’œil quitte sa case et vient au-dessus de lui en tournant sur lui-même
	Sons.jouer("blink_achat")
	marque.visible = true
	marque.prendre_en_main()
	var a: Vector3 = marque.position
	var haut: Vector3 = pieds + Vector3(0, 2.75, 0)
	var angle: float = marque.rotation.y
	var vol: float = duree * PARTS[1]
	var t: Tween = create_tween().set_parallel(true)
	t.tween_method(func(u: float) -> void: marque.position = a.lerp(haut, u) + Vector3(0, 1.1 * sin(PI * u), 0), 0.0, 1.0, vol).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN_OUT)
	t.tween_property(marque, "rotation:y", angle + TAU, vol).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN_OUT)
	t.tween_property(marque, "scale", Vector3.ONE * 1.5, vol)
	await _attendre(vol)
	# 3. il se montre : rayons et étincelles, on le voit seul, sans chiffre devant
	marque.rotation.y = angle
	projecteur.rayonner()
	EffetEtincelles.jaillir(plateau, haut)
	await _attendre(duree * PARTS[2])
	# 4. il le prend : l’œil entre dans le pion, éclat, « +1 » au-dessus de lui et sur sa ligne
	var t2: Tween = create_tween().set_parallel(true)
	t2.tween_property(marque, "position", pieds + Vector3(0, 0.9, 0), 0.25).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)
	t2.tween_property(marque, "scale", Vector3.ONE * 0.3, 0.25)
	await _attendre(0.25)
	marque.visible = false
	marque.scale = Vector3.ONE
	marque.rendre()
	_eclat(pieds)
	EffetEtincelles.jaillir(plateau, pieds + Vector3(0, 0.6, 0))
	var jd: Dictionary = plateau.joueur(jid)
	if not jd.is_empty():
		jd["blinks"] = int(jd["blinks"]) + 1
		plateau.interface.cartes.afficher(plateau.joueurs, plateau.actif_id)
	pion.feter()
	var reste: float = duree * PARTS[3] - 0.25
	plateau.interface.etiquettes.bulle(jid, 1, JAUNE, reste + Rythme.duree("pause_action"), OEIL)
	await _attendre(maxf(reste - 0.4, 0.05))
	projecteur.eteindre()
	await _attendre(0.4)
	plateau.suivre_joueur(plateau.actif_id)


func _eclat(pieds: Vector3) -> void:
	var tor: TorusMesh = TorusMesh.new()
	tor.inner_radius = 0.9
	tor.outer_radius = 1.1
	tor.rings = 40
	tor.ring_segments = 6
	var anneau: MeshInstance3D = MeshInstance3D.new()
	anneau.mesh = tor
	var m: StandardMaterial3D = StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.albedo_color = JAUNE
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	anneau.material_override = m
	anneau.position = pieds + Vector3(0, 0.1, 0)
	anneau.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(anneau)
	var te: Tween = create_tween().set_parallel(true)
	te.tween_property(anneau, "scale", Vector3.ONE * 3.0, 0.6).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
	te.tween_property(m, "albedo_color:a", 0.0, 0.6)
	te.chain().tween_callback(anneau.queue_free)
