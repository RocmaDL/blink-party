class_name Attractions
extends RefCounted
## Les attractions de quartier : la Serre, la Lunette, la Pie et la Cueillette. Chaque fonction garnit un nœud déjà posé
## près de sa case, avant (+Z) vers la caméra (voir `Quartier.attraction`).
##
## Le pied est du décor ordinaire, fondu avec le reste par le `Regroupeur`. Ce que les scènes font bouger est à part, dans
## le groupe `anime`, sous un nom fixe qui est aussi celui de l’ancre dans le modèle Blender (`outils/blender/attractions.py`).

const MODELES: String = "res://assets/modeles/"
## Attraction -> type de sa case.
const CASES: Dictionary = {"serre": "serre", "lunette": "lunette", "pie": "vol_blink", "cueillette": "cueillette"}
## Rayon au sol et hauteur (m), estrade comprise.
const RAYON: float = 1.45
## Celle qui n’est pas ronde : disques côte à côte (x vers la droite de la caméra, z vers elle, rayon).
const EMPRISES: Dictionary = {"serre": [Vector3(-0.95, 0, 1.1), Vector3(0, 0, 1.1), Vector3(0.95, 0, 1.1), Vector3(1.0, 1.45, 0.6)]}
const ECHELLE_SERRE: float = 0.84
const HAUTEURS: Dictionary = {"serre": 2.0, "lunette": 2.5, "pie": 3.1, "cueillette": 3.4}
## Bâche de chacune, depuis son pied : milieu, demi-largeur et demi-profondeur, hauteur (m). La plus petite qui tient tous les sommets
## du modèle, 5 cm de marge comprise : la toile se resserre vers le haut, la boîte de l’objet ne suffit pas (`tests/test_baches.gd`).
const BACHES: Dictionary = {
	"serre": [Vector3(0.2, 0, 0.1), Vector2(2.24, 2.02), 2.4],
	"lunette": [Vector3(0, 0, -0.05), Vector2(1.48, 1.55), 2.7],
	"pie": [Vector3(0.1, 0, -0.5), Vector2(1.62, 1.98), 3.5],
	"cueillette": [Vector3(0, 0, 0.05), Vector2(1.83, 1.56), 3.7],
}
const BACHE: String = "bache"
## Teinte de la toile dans le modèle (« trait » de `outils/blender/atelier.py`).
const TOILE: Color = Color("6D78C8")
const NB_POMMES: int = 6
## Au repos, la Lunette lève le nez vers la caméra (degrés).
const REPOS_TUBE: float = -24.0

## Teinte de la toile sur le plateau en cours : ses quartiers la règlent en se préparant (`Quartier.toile_bache`), les bâches viennent après.
static var toile: Color = TOILE
static var _toiles: Dictionary = {}    # maillage et teinte -> maillage repeint


static func garnir(id: String, n: Node3D) -> void:
	match id:
		"serre":
			_serre(n)
		"lunette":
			_lunette(n)
		"pie":
			_pie(n)
		"cueillette":
			_cueillette(n)


## Modèle Blender habillé du matériau commun à tout le décor : une pièce mobile de plus ne coûte pas un matériau de plus.
static func modele(fichier: String, parent: Node3D, vent: float = 0.0) -> Node3D:
	var m: Node3D = OutilsMesh.modele(MODELES + fichier + ".glb", true, Quartier.EPAISSEUR_TRAIT, Color.WHITE, vent)
	for mi: Node in m.find_children("*", "MeshInstance3D", true, false):
		(mi as MeshInstance3D).material_override = Quartier.matiere(true, vent)
		if fichier == BACHE and toile != TOILE:
			(mi as MeshInstance3D).mesh = _repeindre((mi as MeshInstance3D).mesh)
	parent.add_child(m)
	return m


## La bâche à la couleur du plateau. La teinte est dans les sommets : la matière reste celle de tout le décor. La corde ne change pas.
static func _repeindre(source: Mesh) -> ArrayMesh:
	var cle: String = "%d|%s" % [source.get_instance_id(), toile.to_html()]
	if not _toiles.has(cle):
		var rapport: Color = Color(toile.r / TOILE.r, toile.g / TOILE.g, toile.b / TOILE.b)    # garde les creux peints dans le modèle
		var res: ArrayMesh = ArrayMesh.new()
		for s: int in range(source.get_surface_count()):
			var arr: Array = OutilsMesh.tableaux(source, s).duplicate()
			var teintes: PackedColorArray = (arr[Mesh.ARRAY_COLOR] as PackedColorArray).duplicate()
			for i: int in range(teintes.size()):
				if teintes[i].b > teintes[i].r:    # la toile est bleue, la corde crème
					teintes[i] *= rapport
			arr[Mesh.ARRAY_COLOR] = teintes
			res.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr, [], {}, OutilsMesh.FORMAT_LISSE if arr[Mesh.ARRAY_CUSTOM0] != null else 0)
		_toiles[cle] = res
	return _toiles[cle]


## Ancre d’un modèle, mise à part du décor fondu, garnie de `fichier`.
static func mobile(dans: Node3D, ancre: String, fichier: String) -> Node3D:
	var a: Node3D = dans.find_child(ancre, true, false) as Node3D
	a.add_to_group(Regroupeur.GROUPE_ANIME)
	modele(fichier, a)
	return a


static func _serre(n: Node3D) -> void:
	modele("serre", n).scale = Vector3.ONE * ECHELLE_SERRE
	var table: Node3D = modele("semis", n)
	table.scale = Vector3.ONE * ECHELLE_SERRE
	table.position = Vector3(1.05, 0.0, 1.50)


static func _lunette(n: Node3D) -> void:
	mobile(modele("lunette", n), "Tube", "lunette_tube").rotation_degrees.x = REPOS_TUBE


static func _pie(n: Node3D) -> void:
	var oiseau: Node3D = mobile(modele("pie_nid", n), "Oiseau", "pie")
	oiseau.rotation_degrees.y = -14.0
	mobile(oiseau, "Aile_D", "pie_aile")
	(mobile(oiseau, "Aile_G", "pie_aile").get_child(0) as Node3D).scale.x = -1.0


static func _cueillette(n: Node3D) -> void:
	var arbre: Node3D = modele("cueillette", n)
	for i: int in range(NB_POMMES):
		mobile(arbre, "Pomme_%d" % i, "pomme")
