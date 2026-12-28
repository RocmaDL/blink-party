class_name Pousses
extends Node3D
## Les Pousses plantées par les joueurs : une petite plante de leur couleur au bord de la case, hors du chemin, du côté
## opposé à la caméra pour ne cacher ni le symbole ni les pions.

const MODELE: String = "res://assets/modeles/pousse.glb"
const DISTANCE: float = 1.5
## Places essayées autour de la case (degrés, depuis l’arrière vu de la caméra).
const ANGLES: Array[float] = [48.0, -48.0, 30.0, -30.0, 66.0, -66.0, 125.0, -125.0]
const DUREE_POUSSE: float = 0.9
const DUREE_FANEE: float = 0.7

var donnees: DonneesPlateau
var terrain: Terrain
var plantees: Dictionary = {}      # id de case -> Node3D
var _angle_camera: Callable


func construire(d: DonneesPlateau, t: Terrain, angle_camera: Callable) -> void:
	donnees = d
	terrain = t
	_angle_camera = angle_camera


func planter(case_id: String, couleur: Color, anime: bool) -> void:
	if not donnees.a_case(case_id):
		return
	faner(case_id, false)
	var n: Node3D = Astres.modele_peint(MODELE, couleur)
	for m: Node in n.find_children("*", "MeshInstance3D", true, false):
		(m as MeshInstance3D).material_override = Quartier.matiere(true, 0.0)
	n.name = "Pousse_%s" % case_id
	n.add_to_group(Regroupeur.GROUPE_ANIME)
	n.rotation.y = deg_to_rad(float(_angle_camera.call(case_id)))
	n.position = place(case_id)
	add_child(n)
	plantees[case_id] = n
	if anime:
		n.scale = Vector3.ONE * 0.05
		var t: Tween = n.create_tween()
		t.tween_property(n, "scale", Vector3.ONE, DUREE_POUSSE).set_trans(Tween.TRANS_ELASTIC).set_ease(Tween.EASE_OUT)


func faner(case_id: String, anime: bool) -> void:
	var n: Node3D = plantees.get(case_id) as Node3D
	if n == null:
		return
	plantees.erase(case_id)
	if not anime:
		remove_child(n)
		n.queue_free()
		return
	var t: Tween = n.create_tween()
	t.tween_property(n, "scale", Vector3.ONE * 0.05, DUREE_FANEE).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_IN)
	t.tween_callback(n.queue_free)


## État complet, sans animation. `liste` : [{ caseId, couleur: Color }].
func poser(liste: Array) -> void:
	for cid: String in plantees.keys():
		faner(cid, false)
	for p: Dictionary in liste:
		planter(str(p.get("caseId", "")), p.get("couleur", Color.WHITE), false)


## Où pousse la plante : au bord de la case, là où ni le ruban ni le vide ne la gênent.
func place(case_id: String) -> Vector3:
	var c: Vector3 = donnees.position_case(case_id)
	var yaw: float = deg_to_rad(float(_angle_camera.call(case_id)))
	var mieux: Vector2 = Vector2.ZERO
	var note: float = -INF
	for i: int in range(ANGLES.size()):
		var a: float = deg_to_rad(ANGLES[i])
		var local: Vector2 = Vector2(sin(a), -cos(a)) * DISTANCE
		var p: Vector2 = Vector2(c.x, c.z) + Vector2(cos(yaw), -sin(yaw)) * local.x + Vector2(sin(yaw), cos(yaw)) * local.y
		var n: float = minf(terrain.distance_chemin(p), 0.95) - 0.02 * i
		if n > note:
			note = n
			mieux = p
	return Vector3(mieux.x, terrain.hauteur_maillage(mieux.x, mieux.y), mieux.y)
