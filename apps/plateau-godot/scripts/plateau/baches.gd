class_name Baches
extends Node3D
## Les boutiques et les attractions dont le palier n’est pas arrivé restent en décor, sous une bâche nouée d’une corde : on voit
## qu’il se prépare quelque chose, aucune étiquette n’en parle. À l’annonce, la bâche s’envole.
## Un seul modèle (`bache.glb`, 2 m de côté et 1 m de haut), mis aux mesures de chacun. Hors de leur palier, rien n’est dessiné.

const MODELE: String = "res://assets/modeles/bache.glb"
const ENVOL_M: float = 5.0

var _places: Array[Dictionary] = []      # voir `Quartier.bachables`
var _posees: Dictionary = {}             # cle -> Array[Node3D]


func preparer(quartiers: Array) -> void:
	for q: Quartier in quartiers:
		_places.append_array(q.bachables)


## Les nouveautés qui ont quelque chose sous une bâche, sur ce plateau.
func cles() -> PackedStringArray:
	var res: PackedStringArray = PackedStringArray()
	for p: Dictionary in _places:
		if str(p["cle"]) != "" and not res.has(str(p["cle"])):
			res.append(str(p["cle"]))
	return res


## Les huit coins de ce que ce palier découvre au plus près de `point`, et `air` mètres au-dessus. Vide s’il ne découvre rien.
func coins(cle: String, point: Vector3, air: float = 0.0) -> Array[Vector3]:
	var pres: Dictionary = {}
	for p: Dictionary in _places:
		if str(p["cle"]) == cle and (pres.is_empty() or (p["repere"] as Transform3D).origin.distance_to(point) < (pres["repere"] as Transform3D).origin.distance_to(point)):
			pres = p
	var res: Array[Vector3] = []
	if not pres.is_empty():
		var demi: Vector2 = pres["demi"]
		for x: float in [-demi.x, demi.x]:
			for z: float in [-demi.y, demi.y]:
				for y: float in [0.0, float(pres["haut"]) + air]:
					res.append((pres["repere"] as Transform3D).orthonormalized() * Vector3(x, y, z))
	return res


func montrer(cle: String, oui: bool) -> void:
	if oui == _posees.has(cle):
		return
	if not oui:
		for n: Node3D in _posees[cle]:
			if is_instance_valid(n):
				n.queue_free()
		_posees.erase(cle)
		return
	var liste: Array = []
	for p: Dictionary in _places:
		if str(p["cle"]) == cle:
			liste.append(_poser(p))
	_posees[cle] = liste


## Les bâches de ce palier s’envolent l’une après l’autre.
func decouvrir(cle: String, duree: float) -> void:
	var liste: Array = _posees.get(cle, [])
	_posees.erase(cle)
	for i: int in range(liste.size()):
		var n: Node3D = liste[i]
		var t: Tween = n.create_tween()
		t.tween_interval(duree * 0.5 * float(i) / maxf(liste.size(), 1))
		t.tween_property(n, "scale:y", n.scale.y * 0.8, 0.14).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
		t.tween_property(n, "position:y", n.position.y + ENVOL_M, duree * 0.5).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)
		t.parallel().tween_property(n, "rotation:y", n.rotation.y + 1.6, duree * 0.5)
		t.parallel().tween_property(n, "scale", Vector3.ONE * 0.05, duree * 0.5).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_IN)
		t.tween_callback(n.queue_free)


func _poser(p: Dictionary) -> Node3D:
	var n: Node3D = Attractions.modele(MODELE.get_file().get_basename(), self)
	n.transform = p["repere"]
	n.scale = Vector3(float((p["demi"] as Vector2).x), float(p["haut"]), float((p["demi"] as Vector2).y))
	for mi: Node in n.find_children("*", "MeshInstance3D", true, false):    # ce qu’elle couvre porte déjà la même ombre
		(mi as MeshInstance3D).cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	return n
