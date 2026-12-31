class_name CasePlateau
extends Node3D
## Une case du plateau : modèle fabriqué dans Blender (`outils/blender/modeles/case_*.py`),
## forme, couleur et symbole en relief propres à chaque type (DESIGN.md §7).
## Diamètre 2 m (case Blink 2,5 m, Citerne 2,4 m). Le pied descend assez bas pour rester planté dans les pentes.

const DOSSIER: String = "res://assets/modeles/case_"
const TYPES: Array[String] = ["bleue", "rouge", "blink", "boutique", "chaos", "cadeau", "vol_blink", "serre", "lunette", "cueillette", "citerne", "petite"]
## Rayon des cases qui n’ont pas la taille ordinaire (m).
const RAYONS: Dictionary = {"blink": 1.25, "citerne": 1.2, "chaos": 1.1, "petite": 0.86}
## Hauteur du plateau de la case ; les symboles dépassent de 9 cm, les pions se posent à `HAUT_CASE`.
const HAUT_PLATEAU: float = 0.2
## Vitesse (par seconde) à laquelle la case suit la caméra.
const VITESSE_REGARD: float = 6.0
## Retournement (`retourner`) : la case se soulève, fait un demi-tour sur elle-même, montre son nouveau visage et retombe.
const DUREE_RETOURNEMENT: float = 0.7
const HAUT_RETOURNEMENT: float = 1.0
## Angle (radians) où la case se présente par la tranche à la caméra de suivi, inclinée de 50° : c’est là qu’on change son visage.
const TRANCHE: float = deg_to_rad(50.0)
## Pendant le demi-tour, son pied de 1,2 m s’aplatit : on voit tourner un jeton, pas un tambour.
const EPAISSEUR_JETON: float = 0.22
## Lueur de la case Chaos : un carré posé au ras de la case, un seul maillage et un seul matériau pour toutes.
const COTE_LUEUR: float = 3.7
static var _forme_lueur: PlaneMesh = null
## Types dont le montant double au Crépuscule : ils ont un second modèle, `case_<type>_soir.glb`, au montant du soir.
## La petite case ne double pas (`cases/petite.ts`).
const TYPES_DU_SOIR: Array[String] = ["bleue", "rouge"]

## Ce que la case montre et fait : son type, ou `petite` tant qu’elle est fermée (voir `Evolution`).
var type_case: String = "bleue"
var rayon: float = 1.0
var _corps: Node3D
var _yaw_deg: float = 0.0
var _porte_blink: bool = false
var _soir: bool = false
var _mouvement: Tween
var _lueur: MeshInstance3D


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
	_porte_blink = present
	_habiller("blink" if present else type_case)


## La case change de visage d’un coup (état du serveur). Sous le Blink, elle garde sa robe dorée et prendra la bonne ensuite.
func rhabiller(type: String) -> void:
	if type == type_case:
		return
	type_case = type
	if not _porte_blink:
		_habiller(type)


## Le Crépuscule tombe (ou le jour revient) : les bleues et les rouges montrent le montant qu’elles valent. `anime` :
## la case se retourne devant tout le monde, après `delai`. Sous le Blink, elle le montrera quand il s’en ira.
func montrer_soir(oui: bool, anime: bool = false, delai: float = 0.0) -> void:
	if oui == _soir:
		return
	_soir = oui
	if not TYPES_DU_SOIR.has(type_case) or _porte_blink or _corps == null:
		return
	if anime:
		retourner(type_case, delai)
	else:
		_habiller(type_case)


## La case se retourne et change de visage devant tout le monde (annonce d’une nouveauté). `delai` : pour la cascade.
func retourner(type: String, delai: float = 0.0) -> void:
	if _porte_blink or _corps == null or not is_inside_tree():
		rhabiller(type)
		return
	if _mouvement != null and _mouvement.is_valid():
		_mouvement.kill()
	type_case = type
	_mouvement = create_tween()
	if delai > 0.0:
		_mouvement.tween_interval(delai)
	_mouvement.tween_method(_soulever, 0.0, 1.0, DUREE_RETOURNEMENT * 0.35).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN)
	_mouvement.tween_callback(_changer_de_visage)
	_mouvement.tween_method(_soulever, 1.0, 2.0, DUREE_RETOURNEMENT * 0.65).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_OUT)
	_mouvement.tween_callback(_retomber)


## `u` de 0 à 1 : elle monte et se met sur la tranche ; de 1 à 2 : elle redescend avec son nouveau visage.
func _soulever(u: float) -> void:
	if _corps == null:
		return
	var haut: float = sin(PI * u * 0.5)
	_corps.position.y = HAUT_PLATEAU + HAUT_RETOURNEMENT * haut
	_corps.rotation.x = -TRANCHE * u if u < 1.0 else (PI - TRANCHE) * (2.0 - u)
	_corps.scale.y = lerpf(1.0, EPAISSEUR_JETON, minf(haut * 1.6, 1.0))


func _changer_de_visage() -> void:
	_poser_corps(type_case)
	_soulever(1.0)


func _retomber() -> void:
	_corps.rotation.x = 0.0
	_corps.scale = Vector3.ONE
	_rebond(1.14, 0.3, 0.1)


func _habiller(type: String) -> void:
	if _mouvement != null and _mouvement.is_valid():
		_mouvement.kill()
	_poser_corps(type)


func _poser_corps(type: String) -> void:
	rayon = float(RAYONS.get(type, 1.0))
	if _corps != null:
		remove_child(_corps)
		_corps.queue_free()
	var fichier: String = type if TYPES.has(type) else "bleue"
	if _soir and TYPES_DU_SOIR.has(fichier):
		fichier += "_soir"
	_corps = OutilsMesh.modele(DOSSIER + fichier + ".glb", true, 2.5)
	_corps.name = "Corps"
	_corps.position.y = HAUT_PLATEAU
	_corps.rotation_degrees.y = _yaw_deg
	add_child(_corps)
	_luire(type == "chaos")


## Une lueur qui bat au pied de la case Chaos, rouge à gauche et verte à droite : on la repère de loin, même du coin de l’œil.
func _luire(oui: bool) -> void:
	if oui and _lueur == null:
		if _forme_lueur == null:
			_forme_lueur = PlaneMesh.new()
			_forme_lueur.size = Vector2(COTE_LUEUR, COTE_LUEUR)
			var m: ShaderMaterial = ShaderMaterial.new()
			m.shader = load("res://shaders/lueur_chaos.gdshader")
			_forme_lueur.material = m
		_lueur = MeshInstance3D.new()
		_lueur.name = "Lueur"
		_lueur.mesh = _forme_lueur
		_lueur.position.y = HAUT_PLATEAU + 0.03
		_lueur.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		add_child(_lueur)
	if _lueur != null:
		_lueur.visible = oui
		_lueur.rotation_degrees.y = _yaw_deg    # la couture de la lueur suit celle de la case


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
