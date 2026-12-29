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
## Demi-largeur et demi-profondeur de la bâche, quand l’attraction n’est pas ronde (m).
const DEMIS_BACHE: Dictionary = {"serre": Vector2(2.05, 1.25)}
const NB_POMMES: int = 6
## Au repos, la Lunette lève le nez vers la caméra (degrés).
const REPOS_TUBE: float = -24.0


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
	parent.add_child(m)
	return m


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
