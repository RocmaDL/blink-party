class_name QuartierGrue
extends QuartierQuai
## Le quai de la Grue : le départ, sous un portique de bois, puis la grue du port, sa caisse suspendue, et la première échoppe.

const HAUT_CROCHET: float = 2.40


func _decorer() -> void:
	_portique()
	_un_seul_bois()
	await _grue()
	await garnir_quai()
	# le long du chemin
	for l: Array in [["P02", "P03", 0.62], ["P05", "P06", 0.42]]:
		await lanterne_au_bord(l[0], l[1], l[2])
	for l: Array in [["P00", "P01", 0.8, -1.0], ["P01", "P02", 0.5, -1.0], ["P02", "P03", 0.5, -1.0], ["P03", "P04", 0.5, -1.0], ["P04", "P05", 0.5, -1.0], ["P05", "P06", 0.24, -1.0]]:
		await pieux(l[0], l[1], l[2], l[3])
	# autour de l’échoppe
	await objet("baril", baril(), pres("P06", 2.6, -3.0), 0.0, 0.46, 0.95)
	await objet("caisse", caisse(), pres("P06", -2.7, -3.2), 14.0, 0.62, 0.9)


## La grue, entre le quai et l’échoppe. La charge pend plus haut que le crochet du modèle ne le voudrait : au-dessus des têtes.
func _grue() -> void:
	var p: Vector2 = pres("P05", 0.9, -4.9)
	var n: Node3D = await poser("grue", port_modele("port_grue"), p, 172.0, [Vector3(0, 0, 1.15), Vector3(-1.9, 0, 0.7)], 6.6)
	if n == null:
		return
	var charge: MeshInstance3D = piece(caisse(CUIVRE))
	charge.position = Vector3(3.96, HAUT_CROCHET - 1.12, 0)
	charge.rotation_degrees = Vector3(0, 24, 4)
	n.add_child(charge)
	var elingue: MeshInstance3D = piece(Formes.fabriquer("port_elingue", func(f: RefCounted) -> void:
		for s: Vector2 in [Vector2(-0.4, -0.4), Vector2(0.4, -0.4), Vector2(-0.4, 0.4), Vector2(0.4, 0.4)]:
			var bas: Vector3 = Vector3(s.x, 0.0, s.y)
			var haut: Vector3 = Vector3(0, 0.44, 0)
			var axe: Vector3 = (haut - bas).normalized()
			var cote: Vector3 = axe.cross(Vector3.UP).normalized()
			f.revolution([Vector2(0.035, 0), Vector2(0.035, bas.distance_to(haut))], CORDE, Transform3D(Basis(cote, axe, cote.cross(axe)), bas), 5)))
	elingue.position = Vector3(3.96, HAUT_CROCHET - 0.30, 0)
	n.add_child(elingue)


## Le départ de ce plateau : le portique du port prend la place de l’arche du jardin (pots de terre, tige et Saturne), au même endroit
## et sous le même nom. `PlaceDepart` ne connaît qu’un modèle d’arche, le même partout.
func _portique() -> void:
	var arche: Node3D = null
	if get_parent() != null:
		arche = get_parent().find_child("Arche", true, false) as Node3D
	if arche == null:
		return
	for enfant: Node in arche.find_children("*", "MeshInstance3D", true, false):
		(enfant as MeshInstance3D).mesh = null
	var n: Node3D = Node3D.new()
	n.name = "Portique"
	n.position = Vector3(arche.position.x, port.hauteur_sol(arche.position.x, arche.position.z), arche.position.z)
	add_child(n)
	n.add_child(piece(_bois_du_portique()))
	# `TextMesh` refuse notre police variable (contours qui se croisent) : un texte à plat, collé au panneau
	var texte: Label3D = Label3D.new()
	texte.name = "Lettres"
	texte.text = "DÉPART"
	texte.font = Polices.titre(800)
	texte.font_size = 96
	texte.pixel_size = 0.0074
	texte.modulate = LAMPE
	texte.outline_size = 0
	texte.shaded = false
	texte.double_sided = false
	texte.alpha_cut = Label3D.ALPHA_CUT_OPAQUE_PREPASS
	texte.transform = PENCHE * Transform3D(Basis.IDENTITY, Vector3(0, 0, 0.13))
	n.add_child(texte)
	for x: float in [-2.75, 2.75]:
		port.eclairer(n.position + Vector3(x, 3.05, 0.1))


## Le panneau penche vers le ciel : la caméra le lit d’en haut.
const PENCHE: Transform3D = Transform3D(Vector3(1, 0, 0), Vector3(0, 0.866, -0.5), Vector3(0, 0.5, 0.866), Vector3(0, 3.35, 0.15))


static func _bois_du_portique() -> ArrayMesh:
	return Formes.fabriquer("port_portique", func(f: RefCounted) -> void:
		for s: float in [-1.0, 1.0]:
			f.boite(Vector3(0.95, 0.36, 0.95), BOIS_SOMBRE, Formes.a(Vector3(s * 3.35, 0.18, 0)), 0.05)
			f.boite(Vector3(0.44, 4.5, 0.44), BOIS, Formes.a(Vector3(s * 3.35, 2.4, 0), Vector3(0, 0, s * 2.0)), 0.07)
			f.boite(Vector3(0.56, 0.20, 0.56), CUIVRE, Formes.a(Vector3(s * 3.27, 4.70, 0)), 0.04)
			f.boite(Vector3(0.52, 0.16, 0.52), CUIVRE, Formes.a(Vector3(s * 3.33, 1.15, 0)), 0.03)
			# jambe de force
			f.boite(Vector3(0.24, 1.7, 0.24), BOIS_CLAIR, Formes.a(Vector3(s * 2.72, 3.75, 0), Vector3(0, 0, s * 45.0)), 0.04)
			# lanterne pendue sous la traverse
			f.boite(Vector3(0.05, 0.55, 0.05), CORDE, Formes.a(Vector3(s * 2.75, 3.62, 0.1)), 0.01)
			f.revolution([Vector2(0, 2.78), Vector2(0.17, 2.78), Vector2(0.24, 3.10), Vector2(0.15, 3.34), Vector2(0, 3.34)], LAMPE, Formes.a(Vector3(s * 2.75, 0, 0.1)), 6)
			f.revolution([Vector2(0.26, 3.30), Vector2(0.26, 3.38), Vector2(0, 3.52)], CUIVRE, Formes.a(Vector3(s * 2.75, 0, 0.1)), 6)
		f.boite(Vector3(7.9, 0.40, 0.40), BOIS_CLAIR, Formes.a(Vector3(0, 4.35, 0)), 0.07)
		f.boite(Vector3(4.7, 1.12, 0.16), CUIVRE, PENCHE * Formes.a(Vector3(0, 0, -0.04)), 0.05)
		f.boite(Vector3(4.46, 0.88, 0.16), Color("0E1652"), PENCHE * Formes.a(Vector3(0, 0, 0.02)), 0.03)
		for x: float in [-1.9, 1.9]:
			f.boite(Vector3(0.08, 0.75, 0.08), CORDE, Formes.a(Vector3(x, 4.0, -0.02)), 0.01), 0.80)


## Les planches des passerelles ont toutes le même bois : elles partagent une matière au lieu d’en avoir une chacune, contour en
## plus (64 matières pour 32 planches, sur les 125 du budget). L’image ne change pas.
func _un_seul_bois() -> void:
	var navettes: Node = get_parent().find_child("Navettes", false, false)
	if navettes == null:
		return
	var bois: ShaderMaterial = null
	for enfant: Node in navettes.get_children():
		var planche: MeshInstance3D = enfant as MeshInstance3D
		var sien: ShaderMaterial = planche.material_override as ShaderMaterial if planche != null else null
		if sien == null or sien.get_shader_parameter("albedo") != Navettes.PLANCHE:
			continue
		if bois == null:
			bois = sien
		planche.material_override = bois
