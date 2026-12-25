class_name OiseauVol
extends Node3D
## La Pie en vol : l’oiseau du perchoir (`Oiseau`, `Aile_G`, `Aile_D`, `Bec` dans le modèle) s’envole, celui du perchoir disparaît
## pendant ce temps. Sans modèle, un oiseau simple prend sa place.

const BATTEMENT: float = 15.0
const AMPLITUDE: float = 0.85

var bec: Node3D
var _ailes: Array[Node3D] = []
var _repos: Array[float] = []
var _perche: Node3D = null
var _regard: Node3D = null    # repère que la caméra suit, voir `filmer`
var _temps: float = 0.0
var _force: float = 1.0
# le vol en cours, voir `voler`
var _de: Vector3
var _vers: Vector3
var _hauteur: float = 0.0
var _duree: float = 0.0
var _avance: float = 0.0
var _ecart: Vector3 = Vector3.ZERO    # ce que la caméra regardait au départ, par rapport à l’oiseau


static func decoller(p: Plateau) -> OiseauVol:
	var o: OiseauVol = OiseauVol.new()
	o.process_priority = -10
	p.add_child(o)
	var ancre: Node3D = p.ancre_attraction("pie")
	o._perche = ancre.find_child("Oiseau", true, false) as Node3D if ancre != null else null
	var corps: Node3D
	if o._perche != null:
		corps = o._perche.duplicate() as Node3D
		o.add_child(corps)
		corps.transform = Transform3D(Basis.from_scale(o._perche.global_basis.get_scale()), Vector3.ZERO)
		o.global_position = o._perche.global_position
		o.global_rotation.y = o._perche.global_rotation.y
		o._perche.visible = false
	else:
		corps = _fabriquer()
		o.add_child(corps)
		o.global_position = (ancre.global_position if ancre != null else Vector3.ZERO) + Vector3(0, 2.0, 0)
	for nom: String in ["Aile_G", "Aile_D"]:
		var aile: Node3D = corps.find_child(nom, true, false) as Node3D
		if aile != null:
			o._ailes.append(aile)
			o._repos.append(aile.rotation.z)
	o.bec = corps.find_child("Bec", true, false) as Node3D
	if o.bec == null:
		o.bec = Node3D.new()
		o.bec.position = Vector3(0, 0.45, 0.6)
		o.add_child(o.bec)
	return o


## D’ici à `vers`, en arc, le bec devant. Le vol avance dans `_process`, juste avant la caméra (`process_priority`) : mené par un
## `Tween`, il aurait toujours une image d’avance sur elle, et sur une télé lente l’oiseau sortait de l’écran.
func voler(vers: Vector3, duree: float, hauteur: float) -> void:
	_de = global_position
	_vers = vers
	_hauteur = hauteur
	_duree = duree
	_avance = 0.0
	_ecart = _regard.global_position - _de if _regard != null else Vector3.ZERO
	var plat: Vector3 = Vector3(vers.x - _de.x, 0, vers.z - _de.z)
	if plat.length() > 0.3:
		create_tween().tween_property(self, "rotation:y", rotation.y + wrapf(atan2(plat.x, plat.z) - rotation.y, -PI, PI), 0.25)


## La caméra l’accompagne. Elle suit déjà le repère `oeil` : c’est lui qui voyage avec l’oiseau. Viser l’oiseau lui-même ferait
## repartir la caméra de loin, et il sortait de l’image pendant tout le vol.
func filmer(p: Plateau, distance: float, elevation: float) -> void:
	_regard = p.oeil
	if not p.camera.suit(p.oeil):
		p.oeil.global_position = p.camera.regard_voulu()
		p.camera.suivre(p.oeil)
	p.camera.zoom(distance, elevation)


## Une pièce dans le bec.
func prendre() -> void:
	var piece: Node3D = OutilsMesh.modele(EffetTrajet.MODELE, true, 3.0)
	piece.name = "Butin"
	piece.scale = Vector3.ONE * 0.8
	bec.add_child(piece)


func lacher() -> void:
	var piece: Node = bec.get_node_or_null("Butin")
	if piece != null:
		piece.queue_free()


func _process(delta: float) -> void:
	_temps += delta
	if _avance < _duree:
		_avance = minf(_avance + delta, _duree)
		var u: float = 0.5 - 0.5 * cos(PI * _avance / _duree)
		global_position = Navettes.point_courbe(_de, _vers, _hauteur, u)
		if _regard != null:
			_regard.global_position = global_position + _ecart * (1.0 - u)
	for i: int in range(_ailes.size()):
		_ailes[i].rotation.z = _repos[i] + (1.0 if i == 0 else -1.0) * AMPLITUDE * _force * sin(_temps * BATTEMENT)


func _exit_tree() -> void:
	if is_instance_valid(_perche):
		_perche.visible = true


static func _fabriquer() -> Node3D:
	var n: Node3D = Node3D.new()
	_boule(n, Vector3(0.6, 0.55, 0.85), Color("1C2A86"), Vector3.ZERO)
	_boule(n, Vector3(0.46, 0.4, 0.5), Color("FFF3D6"), Vector3(0, -0.1, 0.18))
	_boule(n, Vector3(0.44, 0.42, 0.44), Color("1C2A86"), Vector3(0, 0.38, 0.32))
	_boule(n, Vector3(0.12, 0.1, 0.3), Color("DCE3FF"), Vector3(0, 0.36, 0.6))
	_boule(n, Vector3(0.18, 0.08, 0.8), Color("1C2A86"), Vector3(0, 0.05, -0.7))
	for cote: float in [-1.0, 1.0]:
		var aile: Node3D = Node3D.new()
		aile.name = "Aile_G" if cote < 0.0 else "Aile_D"
		aile.position = Vector3(0.24 * cote, 0.12, 0)
		n.add_child(aile)
		_boule(aile, Vector3(0.9, 0.08, 0.5), Color("3F86FF"), Vector3(0.42 * cote, 0, -0.05))
		_boule(n, Vector3(0.12, 0.12, 0.08), Color("FFF3D6"), Vector3(0.12 * cote, 0.46, 0.5))
	return n


static func _boule(parent: Node3D, taille: Vector3, couleur: Color, ou: Vector3) -> void:
	var s: SphereMesh = SphereMesh.new()
	s.radius = 0.5
	s.height = 1.0
	s.radial_segments = 16
	s.rings = 8
	var m: MeshInstance3D = OutilsMesh.primitive(s, couleur, true, 3.0)
	m.scale = taille
	m.position = ou
	parent.add_child(m)
