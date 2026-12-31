class_name QuartierCaisses
extends QuartierQuai
## Le quai des Caisses : la cargaison d’un navire échoué, empilée sur le ponton, éparpillée le long du chemin, flottant alentour.


func _decorer() -> void:
	await _pile()
	await _epave()
	await garnir_quai([])
	await lanterne_au_bord("P18", "P19", 0.42)
	for l: Array in [["P17", "P18", 0.5, -1.0], ["P18", "P19", 0.5, -1.0], ["P19", "P20", 0.5, -1.0], ["P20", "P21", 0.5, -1.0]]:
		await pieux(l[0], l[1], l[2], l[3])
	# autour de l’échoppe
	await objet("baril", baril(), pres("P19", 2.65, -3.1), 0.0, 0.46, 0.95)
	await objet("baril", baril(), pres("P19", 2.7, -4.1), 40.0, 0.46, 0.95)
	await objet("caisse", caisse(PALE), pres("P19", -2.7, -3.3), -14.0, 0.62, 0.9)
	# tombées du navire : autour des cadeaux et de l’épave
	caisse_perdue(pres("P20", 1.6, -5.6), 1.0, 32.0)
	caisse_perdue(pres("P20", -0.9, 3.6), 0.85, -20.0, PALE)
	caisse_perdue(pres("P14", 0.0, -6.8), 0.95, 18.0)


## Le repère du quartier : une pyramide de caisses et de ballots bâchés, un filet qui sèche devant.
func _pile() -> void:
	var c: Vector2 = pres("P16", -3.3, -4.5)
	var y: float = port.hauteur_sol(c.x, c.y)
	var n: Node3D = Node3D.new()
	# [maillage, x, étage (m), z, rotation, échelle] : x vers la droite de la caméra, z vers elle
	for q: Array in [
			[ballot(), -1.25, 0.0, -0.45, 6.0, 1.05], [caisse(PALE), 0.55, 0.0, -0.7, -8.0, 1.25], [caisse(TOILE), 1.85, 0.0, -0.55, 12.0, 1.1],
			[caisse(BOIS), 0.15, 0.0, 0.75, 16.0, 1.0], [caisse(TOILE), -0.35, 1.62, -0.6, 22.0, 1.0], [caisse(BOIS_CLAIR), 0.95, 1.12, -0.6, -10.0, 1.15],
			[caisse(PALE), 0.42, 2.18, -0.6, 8.0, 0.95], [baril(), 1.45, 0.0, 0.75, 0.0, 1.0], [baril(), -1.35, 0.0, 1.05, 0.0, 1.0]]:
		var m: MeshInstance3D = piece(q[0])
		m.position = Vector3(q[1], q[2], q[3])
		m.rotation_degrees.y = q[4]
		m.scale = Vector3.ONE * float(q[5])
		n.add_child(m)
	await poser("filet", port_modele("port_filet"), pres("P16", -7.7, -4.7), donnees.angle("P16") + 8.0, [Vector3(-1.1, 0.2, 0.8), Vector3(0, 0.3, 0.8), Vector3(1.1, 0.2, 0.8)], 2.3)
	await poser("pile de caisses", n, c, donnees.angle("P16"), [Vector3(-1.2, -0.1, 1.15), Vector3(0.3, -0.1, 1.2), Vector3(1.6, -0.1, 1.0)], 3.1, 1.0, y)


## La proue du navire échoué, plantée de biais dans les nuages, au large de la pile. Trois caisses flottent autour.
func _epave() -> void:
	var p: Vector2 = pres("P16", -3.6, -13.6)
	var n: MeshInstance3D = piece(_proue())
	n.name = "Epave"
	n.position = Vector3(p.x, TerrainPort.MER - 0.9, p.y)
	n.rotation_degrees = Vector3(-24.0, 62.0, 13.0)
	n.scale = Vector3.ONE * 1.2
	add_child(n)
	for q: Array in [[Vector2(-0.3, -11.9), 1.0, 25.0], [Vector2(-7.6, -9.6), 0.9, -40.0]]:
		caisse_perdue(pres("P16", (q[0] as Vector2).x, (q[0] as Vector2).y), q[1], q[2], PALE if float(q[1]) >= 1.0 else BOIS_CLAIR)


## Coque à bouchains vifs, étrave de cuivre, pont ouvert et mât brisé. Avant vers +Z.
static func _proue() -> ArrayMesh:
	return Formes.fabriquer("port_epave", func(f: RefCounted) -> void:
		# couples de la coque, de l’arrière à l’étrave : [z, demi-largeur au pont, au bouchain, hauteur du pont, du bouchain, de la quille]
		var couples: Array = [[-2.6, 1.75, 1.45, 2.3, 1.1, 0.35], [-0.6, 1.80, 1.45, 2.35, 1.05, 0.2], [1.4, 1.45, 1.05, 2.6, 1.2, 0.25], [3.0, 0.75, 0.45, 3.0, 1.6, 0.6], [4.1, 0.10, 0.08, 3.5, 2.3, 1.3]]
		var coeur: Vector3 = Vector3(0, 1.5, 0)
		for i: int in range(couples.size() - 1):
			var a: Array = couples[i]
			var b: Array = couples[i + 1]
			for s: float in [-1.0, 1.0]:
				var pa: Vector3 = Vector3(s * float(a[1]), a[3], a[0])
				var pb: Vector3 = Vector3(s * float(b[1]), b[3], b[0])
				var ba: Vector3 = Vector3(s * float(a[2]), a[4], a[0])
				var bb: Vector3 = Vector3(s * float(b[2]), b[4], b[0])
				var qa: Vector3 = Vector3(0, a[5], a[0])
				var qb: Vector3 = Vector3(0, b[5], b[0])
				var mi_a: Vector3 = pa.lerp(ba, 0.36)
				var mi_b: Vector3 = pb.lerp(bb, 0.36)
				f._facette([pa, pb, mi_b, mi_a], coeur, CUIVRE if i % 2 == 0 else CUIVRE.lightened(0.08))
				f._facette([mi_a, mi_b, bb, ba], coeur, BOIS if i % 2 == 0 else BOIS_CLAIR)
				f._facette([ba, bb, qb, qa], coeur, BOIS_SOMBRE)
			# le pont, en cinq bordages, entre deux lisses de cuivre
			for k: int in range(5):
				var u: float = -1.0 + 0.4 * k
				var v: float = u + 0.4
				f._facette([Vector3(u * float(a[1]), a[3] - 0.22, a[0]), Vector3(v * float(a[1]), a[3] - 0.22, a[0]), Vector3(v * float(b[1]), b[3] - 0.22, b[0]), Vector3(u * float(b[1]), b[3] - 0.22, b[0])],
						Vector3.ZERO, [BOIS, BOIS_SOMBRE, BOIS_CLAIR][(k + i) % 3])
			for s: float in [-1.0, 1.0]:
				var de: Vector3 = Vector3(s * float(a[1]), a[3], a[0])
				var vers: Vector3 = Vector3(s * float(b[1]), b[3], b[0])
				var sens: Vector3 = (vers - de).normalized()
				var travers: Vector3 = Vector3.UP.cross(sens).normalized()
				f.boite(Vector3(0.24, 0.20, de.distance_to(vers) + 0.1), CUIVRE.lightened(0.12), Transform3D(Basis(travers, sens.cross(travers), sens), (de + vers) * 0.5), 0.03)
		# la cassure : un couple sombre, des bordages arrachés
		var q0: Array = couples[0]
		f._facette([Vector3(-1.75, q0[3], -2.6), Vector3(1.75, q0[3], -2.6), Vector3(1.45, q0[4], -2.6), Vector3(0, q0[5], -2.6), Vector3(-1.45, q0[4], -2.6)], Vector3(0, 1.5, 0), Color("3A2630"))
		for k: Array in [[-1.6, 1.9, 0.9], [-1.35, 1.2, 0.5], [1.55, 1.7, 0.7], [1.3, 0.95, 1.0]]:
			f.boite(Vector3(0.16, 0.30, k[2]), BOIS_CLAIR, Formes.a(Vector3(k[0], k[1], -2.6 - float(k[2]) * 0.4)), 0.02)
		f.boite(Vector3(1.3, 0.24, 1.1), BOIS_SOMBRE, Formes.a(Vector3(0, 2.26, -0.9)), 0.05)
		f.boite(Vector3(0.95, 0.10, 0.75), Color("3A2630"), Formes.a(Vector3(0, 2.36, -0.9)), 0.02)
		f.revolution([Vector2(0.17, 0), Vector2(0.14, 2.1), Vector2(0, 2.3)], BOIS, Formes.a(Vector3(0, 2.3, 0.9), Vector3(12, 0, -8)), 7)
		f.boite(Vector3(0.14, 0.14, 2.2), CUIVRE, Formes.a(Vector3(0, 3.75, 4.6), Vector3(-22, 0, 0)), 0.03), 0.72)
