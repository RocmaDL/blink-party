class_name Budget
extends RefCounted
## Ce que le plateau a le droit de coûter à une télé. Les limites sont vérifiées par `tests/test_budget.gd` et
## expliquées dans CLAUDE.md, « Budget ». Dépasser une limite n’est pas interdit : il faut alors reprendre la place
## ailleurs, ou relever la limite en écrivant dans CLAUDE.md la mesure qui le permet.

## Triangles d’un modèle, contour non compté (le contour redessine l’objet : compter double à l’image).
const TRIANGLES_MODELE: Dictionary = {
	"pion_": 4500, "case_": 3000, "objet_": 4500, "arche": 7000, "etal": 6000, "podium": 10000, "station": 4500,
	"lobby": 20000,    # une scène entière, seule à l’écran : 16 204 mesurés le 22/12/2026
	"roulette_guinguette": 8000,    # tout le décor de la roulette à tartes, en une pièce : 5 755 mesurés le 22/12/2026
	"": 4500,
}
## Plateau entier, décor fondu, sans pions ni scène spéciale.
const TRIANGLES_PLATEAU: int = 420000        # ombrage et contours, tout le plateau dans l’image
const DESSINS_PLATEAU: int = 420             # appels de dessin, tout le plateau dans l’image, sans les ombres
const MATIERES_PLATEAU: int = 130             # matériaux différents
## Lobby plein, dix joueurs posés, contours compris, sans les ombres. Mesuré le 01/01/2027 : 100 575 triangles, 133 appels
## de dessin, 132 matériaux ; vide, 37 947, 21 et 20. La limite sert aussi aux mini-jeux en 3D : 115 996 triangles pour la
## Roulette à dix, 110 968 pour la Pomme. Le plateau, que la même télé affiche, en montre trois fois plus.
const TRIANGLES_LOBBY: int = 120000
const DESSINS_LOBBY: int = 140
const MATIERES_LOBBY: int = 140
const PARTICULES: int = 80                   # par effet
const LUMIERES_AVEC_OMBRE: int = 1
## Poids des fichiers sources, en octets.
const POIDS_MODELES: int = 6700000
const POIDS_SONS: int = 4500000


## Compte ce qui est visible sous `racine` : `dessins`, `triangles` (contours compris) et `matieres`.
static func compter(racine: Node) -> Dictionary:
	var dessins: int = 0
	var triangles: int = 0
	var matieres: Dictionary = {}
	for n: Node in racine.find_children("*", "MeshInstance3D", true, false):
		var mi: MeshInstance3D = n as MeshInstance3D
		if mi.mesh == null or not mi.is_visible_in_tree():
			continue
		for s: int in range(mi.mesh.get_surface_count()):
			var t: int = triangles_surface(mi.mesh, s)
			var mat: Material = mi.get_active_material(s)
			dessins += 1
			triangles += t
			while mat != null:
				matieres[mat.get_instance_id()] = true
				mat = mat.next_pass
				if mat != null:
					dessins += 1
					triangles += t
	return {"dessins": dessins, "triangles": triangles, "matieres": matieres.size()}


static func triangles_surface(m: Mesh, s: int) -> int:
	if m is ArrayMesh:
		var index: int = (m as ArrayMesh).surface_get_array_index_len(s)
		return (index if index > 0 else (m as ArrayMesh).surface_get_array_len(s)) / 3
	var arr: Array = m.surface_get_arrays(s)
	var idx: Variant = arr[Mesh.ARRAY_INDEX]
	return ((idx as PackedInt32Array).size() if idx != null else (arr[Mesh.ARRAY_VERTEX] as PackedVector3Array).size()) / 3


static func triangles_modele(chemin: String) -> int:
	var inst: Node = (load(chemin) as PackedScene).instantiate()
	var total: int = 0
	for n: Node in inst.find_children("*", "MeshInstance3D", true, false):
		var m: Mesh = (n as MeshInstance3D).mesh
		for s: int in range(m.get_surface_count()):
			total += triangles_surface(m, s)
	inst.free()
	return total


static func limite_modele(nom: String) -> int:
	for debut: String in TRIANGLES_MODELE:
		if debut != "" and nom.begins_with(debut):
			return TRIANGLES_MODELE[debut]
	return TRIANGLES_MODELE[""]
