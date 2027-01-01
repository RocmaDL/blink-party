class_name Astres
extends RefCounted
## Les 10 astres des joueurs : `assets/modeles/pion_<astre>.glb`, fabriqués par `outils/blender/pions.py`.
## Un modèle par astre ; la couleur du joueur est peinte ici, à la première demande (10 × 10 combinaisons possibles).
## Les pieds sont à y = 0, le visage regarde vers +Z.

const NUIT: Color = Color("0E1652")
const LAMPE: Color = Color("FFF3D6")

const ASTRES: PackedStringArray = ["anneau", "croissant", "comete", "caillou", "soleil", "nuage", "satellite", "fusee", "soucoupe", "ballon"]
const MODELE: String = "res://assets/modeles/pion_%s.glb"
const CONTOUR_PX: float = 3.5
## Le corps est penché en arrière dans le modèle (degrés, même valeur que `PENCHE` dans `pions.py`) : la caméra du jeu
## regarde les pions d’en haut. Les yeux suivent, plus la pente de la surface où ils sont posés.
const PENCHE: float = 14.0
const INCLINAISON: Dictionary = {"croissant": 14.0, "nuage": 24.0, "satellite": 8.0, "fusee": 10.0, "soucoupe": 16.0, "ballon": 12.0}
const INCLINAISON_SPHERE: float = 27.0

static var _peints: Dictionary = {}    # "modèle|pièce|couleur" -> ArrayMesh


## Construit l’astre ; renvoie {"noeud": Node3D, "yeux": Array[Vector3] (gauche, droite), "inclinaison": float}.
static func construire(astre: String, couleur: Color) -> Dictionary:
	var nom: String = astre if ASTRES.has(astre) else "anneau"
	var racine: Node3D = modele_peint(MODELE % nom, couleur)
	for n: Node in racine.find_children("*", "MeshInstance3D", true, false):
		var mi: MeshInstance3D = n as MeshInstance3D
		mi.material_override = mi.mesh.surface_get_material(0)    # le fondu d’un pion change son matériau, pas celui des autres
	var yeux: Array[Vector3] = []
	for ancre: String in ["OeilG", "OeilD"]:
		yeux.append((racine.find_child(ancre, true, false) as Node3D).position)
	return {"noeud": racine, "yeux": yeux, "inclinaison": PENCHE + float(INCLINAISON.get(nom, INCLINAISON_SPHERE))}


## Modèle Blender dont les pièces « joueur » prennent `couleur`, habillé en toon.
static func modele_peint(chemin: String, couleur: Color) -> Node3D:
	var racine: Node3D = (load(chemin) as PackedScene).instantiate() as Node3D
	for n: Node in racine.find_children("*", "MeshInstance3D", true, false):
		var mi: MeshInstance3D = n as MeshInstance3D
		var cle: String = "%s|%s|%s" % [chemin, n.name, couleur.to_html(false)]
		if not _peints.has(cle):
			_peints[cle] = peindre(mi.mesh, couleur)
		mi.mesh = _peints[cle]
	OutilsMesh.habiller(racine, true, CONTOUR_PX)
	return racine


## Copie du maillage où les pièces du joueur prennent sa couleur. Dans le modèle, elles sont blanches (avec leurs
## ombres peintes) et l’opacité du sommet dit la teinte : 0,25 claire, 0,5 normale, 0,75 foncée ; 1 ou 0 : pièce à garder.
static func peindre(source: Mesh, couleur: Color) -> ArrayMesh:
	var clair: Color = couleur.lerp(Color.WHITE, 0.30)
	var fonce: Color = couleur.lerp(NUIT, 0.30)
	var res: ArrayMesh = ArrayMesh.new()
	for s: int in range(source.get_surface_count()):
		var donnees: Array = source.surface_get_arrays(s)
		var couleurs: PackedColorArray = donnees[Mesh.ARRAY_COLOR]
		for i: int in range(couleurs.size()):
			var c: Color = couleurs[i]
			if c.a > 0.9 or c.a < 0.1:
				continue
			var teinte: Color = clair if c.a < 0.375 else (couleur if c.a < 0.625 else fonce)
			couleurs[i] = Color(c.r * teinte.r, c.g * teinte.g, c.b * teinte.b, 1.0)
		donnees[Mesh.ARRAY_COLOR] = couleurs
		res.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, donnees)
		res.surface_set_material(s, source.surface_get_material(s))
	return res
