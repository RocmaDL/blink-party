class_name FlechesEmbranchement
extends Node3D
## Une flèche par route possible, pendant que le joueur actif choisit sur son téléphone. Chacune flotte au-dessus du
## chemin, dans la couleur du joueur, et pointe vers la case où cette route mène. Le nom de la route s’écrit au bout
## (`EtiquettesPions` dessine les panneaux, avec les mêmes mots que le téléphone).

const MODELE: String = "res://assets/modeles/fleche.glb"
const HAUTEUR: float = 0.95
## La flèche se relève vers la caméra, qui regarde d’en haut.
const INCLINAISON: float = 10.0
const COURSE: float = 0.34
const PERIODE: float = 0.9
## Distance entre la case de départ et le milieu de la flèche : juste devant le pion.
const RECUL: float = 1.95

## Dès que le pion a fait ce chemin (m), le choix est fait : les flèches s’effacent.
const DEPART_PRIS: float = 0.7
## Demi-longueur de la flèche (m), pour réserver sa place à l’écran.
const DEMI_LONGUEUR: float = 0.95

## Panneaux à dessiner : [{ "point": centre de la flèche, "vers": sa direction (repère monde), "texte" }].
var panneaux: Array[Dictionary] = []
var _fleches: Array[Node3D] = []
var _temps: float = 0.0
var _pion: Pion = null
var _place: Vector3 = Vector3.ZERO


## `noms` : un nom par arrivée, dans le même ordre ; `pion` : le joueur qui choisit.
func montrer(pion: Pion, depart: Vector3, arrivees: Array[Vector3], noms: PackedStringArray) -> void:
	cacher()
	_pion = pion
	_place = pion.position
	for i: int in range(arrivees.size()):
		var vers: Vector3 = arrivees[i] - depart
		var plat: Vector3 = Vector3(vers.x, 0.0, vers.z)
		if plat.length() < 0.1:
			continue
		var pivot: Node3D = Node3D.new()
		pivot.position = depart.lerp(arrivees[i], minf(RECUL / plat.length(), 0.6)) + Vector3.UP * HAUTEUR
		pivot.rotation.y = atan2(plat.x, plat.z)
		var modele: Node3D = Astres.modele_peint(MODELE, pion.couleur)
		modele.rotation_degrees.x = -INCLINAISON
		pivot.add_child(modele)
		add_child(pivot)
		_fleches.append(modele)
		panneaux.append({"point": to_global(pivot.position), "vers": global_basis * plat.normalized(), "texte": noms[i] if i < noms.size() else ""})


func cacher() -> void:
	panneaux.clear()
	_fleches.clear()
	for c: Node in get_children():
		c.queue_free()


## Les flèches avancent et reviennent dans le sens de la marche.
func _process(delta: float) -> void:
	if _fleches.is_empty():
		return
	if not is_instance_valid(_pion) or Vector2(_pion.position.x - _place.x, _pion.position.z - _place.z).length() > DEPART_PRIS:
		cacher()
		return
	_temps += delta
	var elan: float = 0.5 - 0.5 * cos(_temps * TAU / PERIODE)
	for f: Node3D in _fleches:
		f.position = Vector3(0, 0, COURSE * elan)
