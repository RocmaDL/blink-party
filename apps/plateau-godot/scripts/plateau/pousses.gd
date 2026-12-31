class_name Pousses
extends Node3D
## Les Pousses plantées par les joueurs : une plante de leur couleur au bord de la case, hors du chemin, du côté opposé à la
## caméra pour ne cacher ni le symbole ni les pions. Elle grandit à chaque tour de table, et son péage avec elle : semis,
## pousse, citrouille (`stade` 1, 2 et 3, donné par le serveur).

const MODELES: Array[String] = ["res://assets/modeles/pousse_semis.glb", "res://assets/modeles/pousse_feuillue.glb", "res://assets/modeles/pousse_citrouille.glb"]
## Celle de l’ancien plateau, où elle ne grandit pas.
const MODELE_FIXE: String = "res://assets/modeles/pousse.glb"
const DISTANCE: float = 1.5
## Places essayées autour de la case (degrés, depuis l’arrière vu de la caméra).
const ANGLES: Array[float] = [48.0, -48.0, 30.0, -30.0, 66.0, -66.0, 125.0, -125.0]
const DUREE_POUSSE: float = 0.9
const DUREE_FANEE: float = 0.7
const DUREE_CROISSANCE: float = 0.6

var donnees: DonneesPlateau
var terrain: Terrain
var plantees: Dictionary = {}      # id de case -> Node3D
var _angle_camera: Callable


func construire(d: DonneesPlateau, t: Terrain, angle_camera: Callable) -> void:
	donnees = d
	terrain = t
	_angle_camera = angle_camera


## Les Pousses grandissent-elles sur ce plateau ? Pas sur l’ancien, de 78 cases (`poussesGrandissent`, `packages/shared`).
static func grandissent(d: DonneesPlateau) -> bool:
	return d.a_mecanique("pousses") and d.id != "potager-saturne"


## Stade d’une Pousse qui vient d’être plantée.
static func stade_neuf(d: DonneesPlateau) -> int:
	return 1 if grandissent(d) else 2


func planter(case_id: String, couleur: Color, anime: bool, stade: int = 2) -> void:
	if not donnees.a_case(case_id):
		return
	faner(case_id, false)
	var n: Node3D = Astres.modele_peint(MODELES[clampi(stade, 1, MODELES.size()) - 1] if grandissent(donnees) else MODELE_FIXE, couleur)
	for m: Node in n.find_children("*", "MeshInstance3D", true, false):
		(m as MeshInstance3D).material_override = Quartier.matiere(true, 0.0)
	n.name = "Pousse_%s" % case_id
	n.set_meta("stade", stade)
	n.set_meta("couleur", couleur)
	n.add_to_group(Regroupeur.GROUPE_ANIME)
	n.rotation.y = deg_to_rad(float(_angle_camera.call(case_id)))
	n.position = place(case_id)
	add_child(n)
	plantees[case_id] = n
	if anime:
		_gonfler(n, 0.05, DUREE_POUSSE, Tween.TRANS_ELASTIC)


func _gonfler(n: Node3D, depart: float, duree: float, courbe: Tween.TransitionType) -> void:
	n.scale = Vector3.ONE * depart
	n.create_tween().tween_property(n, "scale", Vector3.ONE, duree).set_trans(courbe).set_ease(Tween.EASE_OUT)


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


## État complet. `liste` : [{ caseId, couleur: Color, stade? }]. Une plante déjà en place et du même âge ne bouge pas. `anime` :
## celles qui ont grandi gonflent d’un coup.
func poser(liste: Array, anime: bool = false) -> void:
	var voulues: Dictionary = {}
	for p: Dictionary in liste:
		voulues[str(p.get("caseId", ""))] = p
	for cid: String in plantees.keys():
		if not voulues.has(cid):
			faner(cid, false)
	for cid: String in voulues:
		var couleur: Color = voulues[cid].get("couleur", Color.WHITE)
		var stade: int = int(voulues[cid].get("stade", 2))
		var la: Node3D = plantees.get(cid) as Node3D
		var meme: bool = la != null and la.get_meta("couleur") == couleur
		if meme and la.get_meta("stade") == stade:
			continue
		var grandit: bool = anime and meme and stade > int(la.get_meta("stade"))
		planter(cid, couleur, false, stade)
		if grandit and plantees.has(cid):
			_gonfler(plantees[cid] as Node3D, 0.55, DUREE_CROISSANCE, Tween.TRANS_BACK)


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
