class_name Citerne
extends Node3D
## La Citerne de la Clairière : un bassin de pierre où coulent les pièces perdues. L’eau et les pièces qui flottent
## montent avec le total, écrit en grand sur l’ardoise, face à la caméra.

const Formes = preload("res://scripts/plateau/formes.gd")
## Total qui remplit la cuve à ras bord (réglage `citerne.max` du serveur).
const PLEINE: int = 40
## Une pièce flotte pour deux pièces du total.
const PIECES_VISIBLES: int = 20
const RAYON_EAU: float = 1.0
const HAUT_CHIFFRE: float = 0.48    # m : 41 px environ en vue de suivi
const LAMPE: Color = Color("FFF3D6")

var total: int = 0
var eau: Node3D
var _nombre: Label3D
var _pieces: MultiMeshInstance3D
var _bas: float
var _haut: float
var _mouvement: Tween


func construire() -> void:
	var bassin: Node3D = Attractions.modele("citerne", self)
	_bas = (bassin.find_child("EauBas", true, false) as Node3D).position.y
	_haut = (bassin.find_child("EauHaut", true, false) as Node3D).position.y
	eau = Node3D.new()
	eau.name = "Eau"
	eau.add_to_group(Regroupeur.GROUPE_ANIME)
	add_child(eau)
	eau.add_child(Quartier.piece(_surface(), false))
	_pieces = _flottantes()
	eau.add_child(_pieces)
	_ecrire_ardoise(bassin.find_child("Ardoise", true, false) as Node3D)
	afficher(total, false)


func afficher(vers: int, anime: bool) -> void:
	var avant: int = total
	total = maxi(vers, 0)
	if _mouvement != null and _mouvement.is_valid():
		_mouvement.kill()
	var y: float = lerpf(_bas, _haut, clampf(float(total) / PLEINE, 0.0, 1.0))
	if not anime or not is_inside_tree():
		_compter(total)
		eau.position.y = y
		_nombre.scale = Vector3.ONE
		return
	_mouvement = create_tween().set_parallel(true)
	_mouvement.tween_property(eau, "position:y", y, 0.8).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	_mouvement.tween_method(func(v: float) -> void: _compter(roundi(v)), float(avant), float(total), 0.6)
	_mouvement.tween_property(_nombre, "scale", Vector3.ONE, 0.5).from(Vector3.ONE * 1.35).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)


func _compter(n: int) -> void:
	_nombre.text = str(n)
	_pieces.multimesh.visible_instance_count = clampi(ceili(n * 0.5), 0, PIECES_VISIBLES)


## Une pièce dessinée et le nombre, couchés sur l’ardoise.
func _ecrire_ardoise(ancre: Node3D) -> void:
	ancre.rotation_degrees.x = -42.0
	var piece: Node3D = Attractions.modele("piece", ancre)
	piece.scale = Vector3.ONE * 0.78
	piece.position = Vector3(-0.64, -0.273, 0.0)
	_nombre = Label3D.new()
	_nombre.name = "Nombre"
	_nombre.font = Polices.titre(800)
	_nombre.font_size = 128
	_nombre.pixel_size = HAUT_CHIFFRE / (128.0 * 0.73)    # 0,73 : hauteur d’un chiffre d’Unbounded, en part du corps
	_nombre.modulate = LAMPE
	_nombre.outline_size = 0
	_nombre.position = Vector3(0.28, 0.03, 0.03)
	_nombre.add_to_group(Regroupeur.GROUPE_ANIME)
	ancre.add_child(_nombre)


static func _surface() -> ArrayMesh:
	return Formes.fabriquer("eau_citerne", func(f: RefCounted) -> void:
		var anneaux: Array = [[1.035, Color("C9FBF4")], [0.95, Color("3FD9DE")], [0.62, Color("7BF0EA")], [0.56, Color("3FD9DE")], [0.26, Color("7BF0EA")], [0.20, Color("3FD9DE")]]
		for i: int in range(anneaux.size()):
			var dedans: float = anneaux[i + 1][0] if i + 1 < anneaux.size() else 0.0
			f.revolution([Vector2(anneaux[i][0], 0), Vector2(dedans, 0)], anneaux[i][1], Transform3D.IDENTITY, 28), 1.0)


## Pièces à fleur d’eau, rangées en spirale : les premières au bord du jet, les suivantes de plus en plus au large.
static func _flottantes() -> MultiMeshInstance3D:
	var source: Node3D = OutilsMesh.modele(Attractions.MODELES + "piece.glb", true, Quartier.EPAISSEUR_TRAIT)
	var modele: MeshInstance3D = source.find_children("*", "MeshInstance3D", true, false)[0]
	var mm: MultiMesh = MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.mesh = modele.mesh
	mm.instance_count = PIECES_VISIBLES
	for i: int in range(PIECES_VISIBLES):
		var a: float = i * PI * (3.0 - sqrt(5.0)) + 0.9
		var r: float = 0.20 * sqrt(float(i) + 0.4)
		var b: Basis = Basis.from_euler(Vector3(-PI / 2.0 + 0.42 * sin(i * 2.1), 0.42 * cos(i * 1.7), 0)).rotated(Vector3.UP, i * 1.9).scaled(Vector3.ONE * 0.62)
		mm.set_instance_transform(i, Transform3D(b, Vector3(cos(a) * r, 0.03 + 0.015 * (i % 4), sin(a) * r) - b * Vector3(0, 0.35, 0)))
	var n: MultiMeshInstance3D = MultiMeshInstance3D.new()
	n.name = "Pieces"
	n.multimesh = mm
	n.material_override = Quartier.matiere()
	source.free()
	return n
