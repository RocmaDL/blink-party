class_name CasePlateau
extends Node3D
## Une case du plateau : modèle fabriqué dans Blender (`outils/blender/modeles/case_*.py`),
## forme, couleur et symbole en relief propres à chaque type (DESIGN.md §7).
## Diamètre 2 m (case Blink 2,5 m, Citerne 2,4 m). Le pied descend assez bas pour rester planté dans les pentes.

const DOSSIER: String = "res://assets/modeles/case_"
const TYPES: Array[String] = ["bleue", "rouge", "blink", "boutique", "chaos", "cadeau", "vol_blink", "serre", "lunette", "cueillette", "citerne"]
## Rayon des cases plus grandes que les autres (m).
const RAYONS: Dictionary = {"blink": 1.25, "citerne": 1.2}
## Hauteur du plateau de la case ; les symboles dépassent de 9 cm, les pions se posent à `HAUT_CASE`.
const HAUT_PLATEAU: float = 0.2
## Vitesse (par seconde) à laquelle la case suit la caméra.
const VITESSE_REGARD: float = 6.0

var type_case: String = "bleue"
var rayon: float = 1.0
var _corps: Node3D
var _yaw_deg: float = 0.0
var _mouvement: Tween


## Le symbole se lit toujours à l’endroit : la case tourne avec la caméra (toutes ont une forme qui le permet).
func _process(delta: float) -> void:
	var camera: Camera3D = get_viewport().get_camera_3d()
	if camera == null or _corps == null or camera.is_in_group(Pion.CAMERA_A_PART):
		return
	var vers: Vector3 = camera.global_basis.z
	if Vector2(vers.x, vers.z).length() < 0.05:
		return
	var voulu: float = atan2(vers.x, vers.z) - global_rotation.y
	if absf(angle_difference(_corps.rotation.y, voulu)) < 0.004:
		return
	_corps.rotation.y = lerp_angle(_corps.rotation.y, voulu, 1.0 - exp(-VITESSE_REGARD * delta))
	_yaw_deg = rad_to_deg(_corps.rotation.y)


## `yaw_deg` : angle de départ, celui de la caméra dans ce quartier.
func configurer(type: String, yaw_deg: float = 0.0) -> void:
	type_case = type
	_yaw_deg = yaw_deg
	_habiller(type)


## Le Blink se pose ici (ou s’en va) : la case prend l’aspect « case Blink », puis retrouve le sien.
func montrer_blink(present: bool) -> void:
	_habiller("blink" if present else type_case)


func _habiller(type: String) -> void:
	if _mouvement != null and _mouvement.is_valid():
		_mouvement.kill()
	rayon = float(RAYONS.get(type, 1.0))
	if _corps != null:
		remove_child(_corps)
		_corps.queue_free()
	_corps = OutilsMesh.modele(DOSSIER + (type if TYPES.has(type) else "bleue") + ".glb", true, 2.5)
	_corps.name = "Corps"
	_corps.position.y = HAUT_PLATEAU
	_corps.rotation_degrees.y = _yaw_deg
	add_child(_corps)


## Un pion passe dessus : la case grossit à 112 % puis revient (0,2 s).
func passage() -> void:
	_rebond(1.12, 0.2, 0.05)


## Un pion s’arrête dessus : 118 %, 0,36 s, et la case s’enfonce sous le poids.
func arret() -> void:
	_rebond(1.18, 0.36, 0.14)


func _rebond(facteur: float, duree: float, enfoncement: float) -> void:
	if _corps == null:
		return
	if _mouvement != null and _mouvement.is_valid():
		_mouvement.kill()
	_mouvement = create_tween().set_parallel(true)
	_mouvement.tween_property(_corps, "scale", Vector3(facteur, 1.0, facteur), duree * 0.4).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
	_mouvement.tween_property(_corps, "position:y", HAUT_PLATEAU - enfoncement, duree * 0.4).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
	_mouvement.chain().tween_property(_corps, "scale", Vector3.ONE, duree * 0.6).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	_mouvement.tween_property(_corps, "position:y", HAUT_PLATEAU, duree * 0.6).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
