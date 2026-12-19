class_name SceneStation
extends SceneSpeciale
## La Station est ouverte : enseigne flottante et objets qui tournent au-dessus de la case,
## tant que le joueur choisit (8 s au plus côté serveur). `fermer()` la range.

var _racine: Node3D
var _objets: Array[Node3D] = []
var _t: float = 0.0

# Dimensions réduites (19/12/2026) : l’ensemble tient à environ 35 % de la largeur de l’écran,
# le pion reste visible et l’enseigne ne touche ni le haut de l’écran ni le pseudo.
const ECHELLE_OBJETS: float = 0.9
const RAYON_ORBITE: float = 1.4
const HAUTEUR_ORBITE: float = 2.0
const HAUTEUR_ENSEIGNE: float = 3.8
const TAILLE_ENSEIGNE: int = 80
## Recul de la caméra pendant l’ouverture (distance en mètres, élévation en degrés).
const ZOOM_DISTANCE: float = 19.0
const ZOOM_ELEVATION: float = 52.0


func ouvrir(p: Plateau, case_id: String) -> void:
	plateau = p
	var pos: Vector3 = plateau.donnees.position_case(case_id)
	_racine = Node3D.new()
	_racine.position = pos + Vector3(0, 0.25, 0)
	add_child(_racine)
	Sons.jouer("station_ouvre")
	var enseigne: Label3D = _label("STATION", TAILLE_ENSEIGNE, Color("33D69F"), Vector3(0, HAUTEUR_ENSEIGNE, 0), Color("0E1652"))
	enseigne.reparent(_racine, false)
	enseigne.position = Vector3(0, HAUTEUR_ENSEIGNE, 0)
	var modeles: Array = ["star", "heart", "jewel", "chest", "coin-gold"]
	for i: int in range(modeles.size()):
		var m: Node3D = OutilsMesh.modele_centre("res://assets/tiers/kenney/platformer-kit/%s.glb" % modeles[i], true, 3.0)
		m.scale = Vector3.ONE * ECHELLE_OBJETS
		_racine.add_child(m)
		_objets.append(m)
	_racine.scale = Vector3.ZERO
	create_tween().tween_property(_racine, "scale", Vector3.ONE, 0.4).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	set_process(true)
	# recul de la caméra pendant que la Station est ouverte (le suivi reprend à la fermeture)
	plateau.camera.zoom(ZOOM_DISTANCE, ZOOM_ELEVATION)


## Position d’un objet en orbite à l’instant `t` (pure, testable sans rendu).
static func position_orbite(t: float, i: int, n: int) -> Vector3:
	var a: float = t * 1.2 + TAU * float(i) / float(n)
	return Vector3(cos(a) * RAYON_ORBITE, HAUTEUR_ORBITE + 0.25 * sin(t * 3.0 + i), sin(a) * RAYON_ORBITE)


func _process(delta: float) -> void:
	_t += delta
	for i: int in range(_objets.size()):
		_objets[i].position = position_orbite(_t, i, _objets.size())
		_objets[i].rotation.y = _t * 2.0 + i


func fermer() -> void:
	set_process(false)
	if plateau != null and plateau.camera != null:
		var actif: Variant = plateau.pions.get(plateau.actif_id)
		if actif != null:
			plateau.camera.suivre(actif as Node3D)    # rétablit distance et élévation de suivi
	if _racine == null:
		queue_free()
		return
	var t: Tween = create_tween()
	t.tween_property(_racine, "scale", Vector3.ZERO, 0.3).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_IN)
	t.tween_callback(queue_free)
