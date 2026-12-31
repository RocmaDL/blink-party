class_name QuartierPommeraie
extends QuartierJardin
## Le côté herbe du petit Potager (P11 à P21) : la seconde Serre, la Pie, une rangée de pommiers et le campement des cueilleurs. Trois
## îlots plantés flottent au large. Seul mouvement propre au quartier : le lent va-et-vient d’un îlot.

const POMME: Color = Color("FF6B4A")
## Îlots : [x, z (m, depuis C0), hauteur sous la case la plus proche, échelle du pommier].
const ILOTS: Array = [[19.6, -15.0, -1.2, 0.72], [-19.4, 13.4, -1.6, 0.78], [18.6, 14.8, -0.8, 0.66]]


## Entre la caméra du résultat de la roue des mini-jeux et son personnage (m, depuis C0) : rien n’y pousse.
const DEVANT_LA_ROUE: Array[Vector2] = [Vector2(3.2, 13.5), Vector2(3.4, 10.8), Vector2(2.6, 10.8), Vector2(3.1, 7.4)]


func _attractions() -> void:
	for p: Vector2 in DEVANT_LA_ROUE:
		occupation.reserver(p, 0.6)
	await super._attractions()


func _decorer() -> void:
	await carre_de_semis("P12")
	await planter_la("pommier", "P14", -0.6, 3.7, 0.76, 0.0)
	await planter_la("rocher", "P11", 2.6, 3.6, 0.80, 70.0)
	await _rangee()
	await _campement()
	await _fleurir(5)
	await _ilots()


## Trois pommiers à écart régulier derrière P16 et P17, et leurs cagettes : un verger se plante en ligne.
func _rangee() -> void:
	for place: Array in [["P16", -0.4, 4.0, 0.92], ["P17", -2.4, 4.0, 0.84], ["P17", 1.0, 4.1, 0.92]]:
		await planter_la("pommier", place[0], place[1], place[2], place[3], hasard(-60, 60))
	await forme_la(Formes.cagette(POMME), "P17", -0.7, 3.1, 0.62, 0.7, 1.0, -14.0)


## Le campement des cueilleurs : des rondins et deux cagettes pleines.
func _campement() -> void:
	await forme_la(_rondins(), "P19", 0.4, 3.6, 1.0, 1.0, 1.0, 8.0)
	await forme_la(Formes.cagette(Formes.FEUILLE_CLAIRE), "P19", 2.0, 3.2, 0.6, 0.7, 1.0, 18.0)


static func _rondins() -> ArrayMesh:
	return Formes.fabriquer("rondins_petits", func(f: RefCounted) -> void:
		for q: Array in [[Vector3(-0.9, 0.24, -0.26), 1.8], [Vector3(-0.8, 0.24, 0.26), 1.65], [Vector3(-0.85, 0.64, 0.0), 1.5]]:
			var l: float = q[1]
			var t: Transform3D = Transform3D(Basis(Vector3(0, 0, 1), -PI / 2.0), q[0] as Vector3)
			f.revolution([Vector2(0.25, 0), Vector2(0.26, l * 0.5), Vector2(0.25, l)], Formes.BRAISE, t, 11)
			f.revolution([Vector2(0.25, l), Vector2(0.21, l + 0.02), Vector2(0, l + 0.02)], Formes.AMBRE.lightened(0.25), t, 11)
			f.revolution([Vector2(0, -0.02), Vector2(0.21, -0.02), Vector2(0.25, 0)], Formes.AMBRE.lightened(0.25), t, 11))


## Îlots au large : un caillou coiffé d’herbe et son pommier. Placés à la main, pour encadrer l’île sans sortir de la vue d’ensemble.
func _ilots() -> void:
	var c0: Vector3 = donnees.position_case(donnees.case_de_type("citerne"))
	for i: int in range(ILOTS.size()):
		var place: Array = ILOTS[i]
		var p: Vector2 = Vector2(c0.x + float(place[0]), c0.z + float(place[1]))
		var y: float = donnees.position_case(terrain.case_proche(p)).y + float(place[2])
		if terrain.sdf(p) < 2.0 or occupation.masque(p, 1.5, y + 3.2):
			push_warning("Îlot %d mal placé" % i)
			continue
		await Tranches.ceder(self)
		var n: MeshInstance3D = piece(QuartierVerger.socle_ilot(), true)
		n.name = "Ilot_%d" % i
		n.position = Vector3(p.x, y, p.y)
		n.rotation_degrees.y = 110.0 * i
		add_child(n)
		var arbre: Node3D = OutilsMesh.modele(MODELES + "pommier.glb", true, EPAISSEUR_TRAIT, Color.WHITE, VENT["pommier"])
		arbre.scale = Vector3.ONE * float(place[3])
		arbre.position = Vector3(0.1, 0.16, 0)
		n.add_child(arbre)
		if i == 0:
			var t: Tween = create_tween().set_loops()
			t.tween_property(n, "position:y", y + 0.45, 4.5).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN_OUT)
			t.tween_property(n, "position:y", y, 4.5).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN_OUT)
