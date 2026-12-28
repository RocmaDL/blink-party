class_name Regards
extends RefCounted
## Contrôle (hors production) : ce que le décor cache aux yeux de la caméra de suivi. La caméra se pose sur chaque case,
## sous tous les angles qu’elle prend en jeu ; des rayons partent de l’objectif vers chaque case à l’image et vers le pion
## suivi, et butent sur les vrais triangles du décor et du terrain. Marche sans rendu (`--headless`).

const POINTS: int = 8
const HAUT_PION: float = 0.95
## Part cachée tolérée pour une case lointaine, au bord de l’image.
const PART_LOINTAINE: float = 0.34

var plateau: Plateau
var _corps: StaticBody3D
var _noms: Dictionary = {}     # identifiant de forme -> chemin de l’objet


## Coroutine. Prépare les obstacles : tout ce qui a des triangles, sauf les cases, les rubans et le marqueur du Blink.
## `seulement` : pour essayer la place d’un seul objet.
func preparer(p: Plateau, seulement: Node = null) -> void:
	plateau = p
	_corps = StaticBody3D.new()
	p.add_child(_corps)
	var ecartes: Array[Node] = [p.chemins, p.fleches, p.marqueur_blink()]
	ecartes.append_array(p.cases.values())
	for racine: Node in [seulement if seulement != null else p.terrain.get_parent()]:
		for n: Node in racine.find_children("*", "MeshInstance3D", true, false):
			var m: MeshInstance3D = n as MeshInstance3D
			if m.mesh == null or not m.is_visible_in_tree() or ecartes.any(func(e: Node) -> bool: return e != null and (e == m or e.is_ancestor_of(m))):
				continue
			var forme: ConcavePolygonShape3D = m.mesh.create_trimesh_shape()
			if forme == null:
				continue
			forme.backface_collision = true
			# une forme par objet, triangles déjà en place : les échelles non uniformes ne passent pas la physique
			var points: PackedVector3Array = forme.get_faces()
			var place: Transform3D = p.global_transform.affine_inverse() * m.global_transform
			for i: int in range(points.size()):
				points[i] = place * points[i]
			forme.set_faces(points)
			var c: CollisionShape3D = CollisionShape3D.new()
			c.shape = forme
			_corps.add_child(c)
			_noms[c] = str(racine.get_path_to(m))
	await p.get_tree().physics_frame
	await p.get_tree().physics_frame


## Angles que la caméra prend sur une case : celui de son quartier et le passage vers ceux des cases voisines.
func angles(cid: String) -> Array[float]:
	var ici: float = float(Plateau.YAW_QUARTIER.get(plateau.donnees.quartier(cid), 0.0))
	var res: Array[float] = [ici]
	var voisines: Array = Array(plateau.donnees.suivants(cid))
	for l: Dictionary in plateau.donnees.liens:
		if str(l["vers"]) == cid and not l.has("navette"):
			voisines.append(str(l["de"]))
	for v: String in voisines:
		if plateau.donnees.navette_de_case(v) != 0:
			continue
		var ecart: float = rad_to_deg(angle_difference(deg_to_rad(ici), deg_to_rad(float(Plateau.YAW_QUARTIER.get(plateau.donnees.quartier(v), 0.0)))))
		for part: float in [0.25, 0.5]:
			var a: float = ici + ecart * part
			if absf(ecart) > 1.0 and not res.has(a):
				res.append(a)
	return res


## Toutes les gênes : { suivie, angle, vue, part cachée (0 à 1), ecran, par }. `vue` vaut « pion » pour le pion suivi.
func balayer(ids: PackedStringArray) -> Array[Dictionary]:
	var res: Array[Dictionary] = []
	var cible: Node3D = Node3D.new()
	plateau.add_child(cible)
	var espace: PhysicsDirectSpaceState3D = plateau.get_world_3d().direct_space_state
	var image: Rect2 = Rect2(Vector2.ZERO, ZoneEcran.TAILLE_REF)
	for cid: String in ids:
		cible.position = plateau.donnees.position_case(cid)
		for angle: float in angles(cid):
			plateau.camera.regler_yaw(angle)
			plateau.camera.suivre(cible)
			plateau.camera.snap()
			var oeil: Vector3 = plateau.camera.global_position
			var pion: Dictionary = _cache(espace, oeil, cible.global_position + Vector3.UP * (Plateau.HAUT_CASE + HAUT_PION), 0.35)
			if float(pion["part"]) > 0.0:
				res.append({"suivie": cid, "angle": angle, "vue": "pion", "part": pion["part"], "ecran": image.get_center(), "par": pion["par"]})
			for autre: String in plateau.donnees.ordre_ids:
				var centre: Vector3 = plateau.to_global(plateau.donnees.position_case(autre)) + Vector3.UP * (Plateau.HAUT_CASE + 0.12)
				if plateau.camera.is_position_behind(centre) or not image.has_point(plateau.camera.unproject_position(centre)):
					continue
				var c: Dictionary = _cache(espace, oeil, centre, 0.8)
				if float(c["part"]) > 0.0:
					res.append({"suivie": cid, "angle": angle, "vue": autre, "part": c["part"], "ecran": plateau.camera.unproject_position(centre), "par": c["par"]})
	cible.queue_free()
	return res


func _cache(espace: PhysicsDirectSpaceState3D, oeil: Vector3, centre: Vector3, rayon: float) -> Dictionary:
	var caches: int = 0
	var par: String = ""
	for i: int in range(POINTS + 1):
		var but: Vector3 = centre if i == POINTS else centre + Vector3(cos(TAU * i / POINTS), 0, sin(TAU * i / POINTS)) * rayon
		var r: PhysicsRayQueryParameters3D = PhysicsRayQueryParameters3D.create(oeil, but)
		r.hit_back_faces = true
		var touche: Dictionary = espace.intersect_ray(r)
		if not touche.is_empty():
			caches += 1
			par = _noms.get(_corps.shape_owner_get_owner(_corps.shape_find_owner(int(touche["shape"]))), "?")
	return {"part": float(caches) / (POINTS + 1), "par": par}


## Ce que le joueur regarde : son pion, sa case, la précédente et les suivantes.
static func est_proche(d: DonneesPlateau, gene: Dictionary) -> bool:
	var suivie: String = gene["suivie"]
	var vue: String = gene["vue"]
	return vue == "pion" or vue == suivie or d.suivants(suivie).has(vue) or d.suivants(vue).has(suivie)


func liberer() -> void:
	_corps.queue_free()
