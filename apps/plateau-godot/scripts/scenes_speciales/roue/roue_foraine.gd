class_name RoueForaine
extends Node3D
## La roue des mini-jeux en volume : une roue de fête foraine sur ses deux pieds, un quartier peint par jeu avec son nom et son
## personnage en bois, un clou à chaque frontière, Mira au milieu, et la Pie perchée derrière, une languette dans le bec.
## L’origine est au sol, entre les pieds ; la roue regarde +Z. Aucun mouvement propre : `SceneRoue` règle tout d’après l’heure.

const Formes = preload("res://scripts/plateau/formes.gd")
const PIE: String = "res://assets/modeles/pie.glb"
const AILE: String = "res://assets/modeles/pie_aile.glb"
const NUIT: Color = Color("0E1652")
const RELEVE: Color = Color("1C2A86")
const LAMPE: Color = Color("FFF3D6")
const CORAIL: Color = Color("FF6B4A")
const AMBRE: Color = Color("E9A35C")
const TERRE: Color = Color("C96F45")

## Hauteur du moyeu, rayons du disque peint, du cercle de clous et du bord (m).
const MOYEU: float = 5.6
const PEINT: float = 3.36
const CLOUS: float = 3.60
const BORD: float = 3.84
## Écart de chaque pied au milieu, et leur recul derrière la roue.
const PIED: float = 2.9
const RECUL_PIEDS: float = -0.75
## Un peu renversée : le soleil l’éclaire de face.
const BASCULE_DEG: float = -7.0
## Ce qui est collé sur les quartiers : le nom vers le bord, le personnage dessous.
const RAYON_NOM: float = 2.78
const RAYON_PIECE: float = 1.62
const COTE_PIECE: float = 1.42
const DEVANT: float = 0.10
const METRES_PAR_PIXEL: float = 0.0055
const TAILLE_NOM: int = 58
## La Pie : ses pattes, sa taille, et la languette qui descend de son bec jusqu’aux clous.
const PATTES: Vector3 = Vector3(0, BORD - 0.72, -0.86)
const TAILLE_PIE: float = 1.5
const LANGUETTE_Z: float = 0.30

var choix: Array = []
## Tout ce qui se renverse un peu, puis ce qui tourne.
var bati: Node3D
var tour: Node3D
var pie: Node3D
var languette: Node3D
## Identifiant du jeu -> sa découpe sur la roue.
var pieces: Dictionary = {}
var _ailes: Array[Node3D] = []


## `jeux` : [{ id, nom }], dans l’ordre du serveur ; le premier est en haut quand la roue est à zéro.
func construire(jeux: Array) -> void:
	choix = jeux
	add_child(_fixe(Formes.fabriquer("roue_pieds", _pieds)))
	bati = Node3D.new()
	bati.position.y = MOYEU
	bati.rotation_degrees.x = BASCULE_DEG
	add_child(bati)
	tour = Node3D.new()
	bati.add_child(tour)
	var n: int = maxi(jeux.size(), 1)
	tour.add_child(_fixe(Formes.fabriquer("roue_jante%d" % n, _jante.bind(n), 1.0)))
	var teintes: Array[Color] = []
	for j: Dictionary in jeux:
		teintes.append(Decoupe.teinte(str(j["id"])))
	tour.add_child(_fixe(Formes.fabriquer("roue_quartiers%s" % str(teintes).md5_text(), _quartiers.bind(teintes), 1.0), 2.0))
	for i: int in range(jeux.size()):
		_coller(i, n)
	var mira: MeshInstance3D = Decoupe.piece(Decoupe.MIRA)
	mira.scale = Vector3.ONE * 1.75
	mira.position.z = 0.34
	bati.add_child(mira)
	_percher()


func regler_angle(degres: float) -> void:
	tour.rotation_degrees.z = -degres


## La languette plie sous un clou ; la Pie suit un peu.
func plier(degres: float) -> void:
	languette.rotation_degrees.z = degres
	pie.rotation_degrees.z = degres * 0.14


## Les ailes de la Pie, de 0 (repliées) à 1 (grandes ouvertes).
func ouvrir_ailes(part: float) -> void:
	for i: int in range(_ailes.size()):
		_ailes[i].rotation.z = (1.0 if i == 0 else -1.0) * -1.15 * part


## Place, dans le repère de la roue qui tourne, du personnage du quartier `i`.
static func place_piece(i: int, n: int) -> Vector3:
	var a: float = TAU * i / n
	return Vector3(sin(a), cos(a), 0) * RAYON_PIECE + Vector3(0, 0, DEVANT + 0.08)


# ---------------------------------------------------------------- fabrication

static func _fixe(m: ArrayMesh, contour_px: float = 3.5) -> MeshInstance3D:
	var mi: MeshInstance3D = MeshInstance3D.new()
	mi.mesh = Decoupe.pour_contour(m)
	var mat: ShaderMaterial = OutilsMesh.toon(Color.WHITE, true, null, contour_px)
	mat.set_shader_parameter("couleur_sommet", true)
	mi.material_override = mat
	return mi


## Deux jambes en compas, leurs semelles, une traverse, et le mât qui monte jusqu’au perchoir.
static func _pieds(f: RefCounted) -> void:
	var haut: Vector2 = Vector2(0.22, MOYEU + 0.1)
	for cote: float in [-1.0, 1.0]:
		var bas: Vector2 = Vector2(PIED, 0.2)
		var long: float = haut.distance_to(bas)
		var penche: float = rad_to_deg(atan2(bas.x - haut.x, haut.y - bas.y))
		var milieu: Vector2 = (haut + bas) * 0.5
		f.boite(Vector3(0.46, long, 0.34), AMBRE, Formes.a(Vector3(milieu.x * cote, milieu.y, RECUL_PIEDS), Vector3(0, 0, penche * cote)), 0.06)
		f.boite(Vector3(1.5, 0.34, 1.5), RELEVE, Formes.a(Vector3(PIED * cote, 0.17, RECUL_PIEDS)), 0.08)
	f.boite(Vector3(PIED * 1.62, 0.26, 0.22), TERRE, Formes.a(Vector3(0, 1.12, RECUL_PIEDS - 0.1)), 0.05)
	f.boite(Vector3(0.42, BORD, 0.24), AMBRE, Formes.a(Vector3(0, MOYEU + BORD * 0.40, RECUL_PIEDS - 0.35), Vector3(BASCULE_DEG, 0, 0)), 0.05)


## Le bord bleu, le fond nuit et les clous crème.
static func _jante(f: RefCounted, n: int) -> void:
	var face: Transform3D = Transform3D(Basis(Vector3.RIGHT, PI * 0.5), Vector3.ZERO)
	f.revolution([Vector2(0, -0.20), Vector2(BORD - 0.08, -0.20), Vector2(BORD, -0.12), Vector2(BORD, 0.12), Vector2(BORD - 0.08, 0.20), Vector2(PEINT + 0.06, 0.20), Vector2(PEINT + 0.06, 0.02), Vector2(0, 0.02)], RELEVE, face, 56)
	f.revolution([Vector2(0, 0.0), Vector2(PEINT + 0.05, 0.0), Vector2(PEINT + 0.05, 0.04), Vector2(0, 0.04)], NUIT, face, 40)
	for i: int in range(n):
		var a: float = TAU * (i + 0.5) / n
		var ou: Vector3 = Vector3(sin(a), cos(a), 0) * CLOUS
		f.revolution([Vector2(0.10, 0.18), Vector2(0.10, 0.36), Vector2(0.17, 0.38), Vector2(0.15, 0.47), Vector2(0, 0.50)], LAMPE, Transform3D(face.basis, ou), 10)


static func _quartiers(f: RefCounted, teintes: Array[Color]) -> void:
	var n: int = teintes.size()
	for i: int in range(n):
		var contour: PackedVector2Array = PackedVector2Array([Vector2.ZERO] if n > 1 else [])
		var pas: int = maxi(ceili(36.0 / n), 3)
		for k: int in range(pas + (1 if n > 1 else 0)):
			var a: float = TAU * (i - 0.5 + float(k) / pas) / n
			contour.append(Vector2(sin(a), cos(a)) * PEINT * 100.0)
		for reduit: PackedVector2Array in Geometry2D.offset_polygon(contour, -4.5, Geometry2D.JOIN_MITER):
			for k: int in range(reduit.size()):
				reduit[k] *= 0.01
			f.plaque(reduit, 0.02, DEVANT, teintes[i], teintes[i].darkened(0.35))


func _coller(i: int, n: int) -> void:
	var rayon: Node3D = Node3D.new()
	rayon.rotation.z = -TAU * i / n
	tour.add_child(rayon)
	var k: float = RoueCalcul.echelle_quartier(n)
	var nom: Label3D = Label3D.new()
	nom.font = Polices.titre(800)
	nom.modulate = NUIT
	nom.outline_size = 0
	nom.pixel_size = METRES_PAR_PIXEL * k
	nom.line_spacing = -14.0
	nom.shaded = false
	nom.double_sided = false
	nom.alpha_cut = Label3D.ALPHA_CUT_DISABLED
	nom.position = Vector3(0, RAYON_NOM, DEVANT + 0.012)
	# la ligne du bas a la place la plus étroite : c’est elle qui donne la largeur
	var large: float = (2.0 * (RAYON_NOM - 0.30) * tan(PI / maxi(n, 4)) - 0.22) / nom.pixel_size
	var m: Dictionary = CadreTexte.mesurer(str(choix[i]["nom"]), nom.font, TAILLE_NOM, large, 2)
	nom.text = "\n".join(m["lignes"] as PackedStringArray)
	nom.font_size = int(m["taille"])
	rayon.add_child(nom)
	var piece: MeshInstance3D = Decoupe.piece(str(choix[i]["id"]), 2.5)
	piece.scale = Vector3.ONE * COTE_PIECE * k
	piece.position = place_piece(i, n)
	piece.rotation.z = rayon.rotation.z
	tour.add_child(piece)
	pieces[str(choix[i]["id"])] = piece


func _percher() -> void:
	pie = Node3D.new()
	pie.position = PATTES
	bati.add_child(pie)
	var corps: Node3D = OutilsMesh.modele(PIE)
	corps.scale = Vector3.ONE * TAILLE_PIE
	corps.rotation_degrees.x = 16.0
	pie.add_child(corps)
	for nom: String in ["Aile_G", "Aile_D"]:
		var epaule: Node3D = corps.find_child(nom, true, false) as Node3D
		if epaule == null:
			continue
		var aile: Node3D = OutilsMesh.modele(AILE)
		if nom == "Aile_G":
			aile.scale.x = -1.0
		epaule.add_child(aile)
		_ailes.append(epaule)
	var planche: MeshInstance3D = _fixe(Formes.fabriquer("roue_perchoir", func(f: RefCounted) -> void:
		f.boite(Vector3(1.9, 0.16, 0.7), TERRE, Formes.a(Vector3(0, -0.32, 0)), 0.04), 1.0))
	planche.position = PATTES
	bati.add_child(planche)
	var bec: Node3D = corps.find_child("Bec", true, false) as Node3D
	var bout: Vector3 = Vector3(0, 1.4, 0.6) if bec == null else corps.transform * bec.position
	languette = Node3D.new()
	languette.position = PATTES + Vector3(0, bout.y, 0) + Vector3(0, 0, LANGUETTE_Z - PATTES.z)
	bati.add_child(languette)
	var longueur: float = languette.position.y - CLOUS + 0.10
	languette.add_child(_fixe(Formes.fabriquer("roue_languette", func(f: RefCounted) -> void:
		f.plaque(PackedVector2Array([Vector2(-0.10, 0.12), Vector2(0.10, 0.12), Vector2(0.19, -0.10), Vector2(0.15, -longueur * 0.55), Vector2(0.045, -longueur), Vector2(-0.045, -longueur), Vector2(-0.15, -longueur * 0.55), Vector2(-0.19, -0.10)]), 0.0, 0.14, CORAIL, CORAIL.darkened(0.3)), 1.0)))
