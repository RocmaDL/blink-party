class_name ArbreCueillette
extends Node3D
## Le pommier de la Cueillette : six pommes, dont une véreuse, qui tombent une à une dans le panier. Tout le monde compte celles
## qui restent. Les pommes et le panier sont ceux du modèle (`Pomme_0`… `Pomme_5`, `Panier`) ; ceux qui manquent sont fabriqués ici.

const NB_POMMES: int = 6
const POMME: Color = Color("FF6B4A")
const FEUILLE: Color = Color("33D69F")
const VER: Color = Color("C8F290")
const PAILLE: Color = Color("E2B07A")
const RAYON: float = 0.26
## Places des pommes, en tas, depuis le fond du panier ; elles y sont un peu plus petites, pour qu’on les compte toutes.
const TAS: Array[Vector3] = [Vector3(-0.16, 0.14, 0.10), Vector3(0.17, 0.16, 0.08), Vector3(0.0, 0.16, -0.17), Vector3(-0.05, 0.42, 0.06), Vector3(0.12, 0.62, -0.06), Vector3(0.0, 0.85, 0.0)]
const TAILLE_AU_PANIER: float = 0.78
const MODELE_VEREUSE: String = "res://assets/modeles/pomme_vereuse.glb"

var cueillies: int = 0
var _plateau: Plateau
var _pommes: Array[Node3D] = []
var _places: Array[Transform3D] = []    # dans l’arbre, repère monde
var _panier: Node3D
var _repos_panier: Transform3D
var _verte: Node3D = null
var _mobile: bool = false


func preparer(p: Plateau) -> void:
	_plateau = p
	var ancre: Node3D = p.ancre_attraction("cueillette")
	if ancre == null:
		return
	_panier = ancre.find_child("Panier", true, false) as Node3D    # le panier du modèle est fixe : seule sa place compte
	_mobile = _panier == null
	if _mobile:
		_panier = _fabriquer_panier()
		add_child(_panier)
		_panier.global_transform = ancre.global_transform.translated_local(Vector3(1.2, 0.0, 1.0))
	_repos_panier = _panier.global_transform
	for i: int in range(NB_POMMES):
		var n: Node3D = ancre.find_child("Pomme_%d" % i, true, false) as Node3D
		if n == null:
			n = pomme(POMME)
			add_child(n)
			n.global_position = ancre.global_transform * Vector3(-1.0 + 0.4 * i, 1.9 + 0.45 * float(i % 2), 0.95)
		_pommes.append(n)
		_places.append(n.global_transform)


## L’état tel que le serveur le donne, sans animation : `n` pommes dans le panier, les autres dans l’arbre.
func poser(n: int) -> void:
	cueillies = clampi(n, 0, _pommes.size())
	for i: int in range(_pommes.size()):
		_pommes[i].visible = true
		_pommes[i].global_transform = _places[i] if i >= cueillies else Transform3D(_places[i].basis.scaled(Vector3.ONE * TAILLE_AU_PANIER), _au_panier(i))
	if _mobile:
		_panier.global_transform = _repos_panier
	if _verte != null:
		_verte.queue_free()
		_verte = null


func _au_panier(i: int) -> Vector3:
	return _repos_panier * TAS[i % TAS.size()]


## Au-dessus du panier : là que « +3 » s’affiche.
func dessus_panier() -> Vector3:
	return _repos_panier.origin + Vector3(0, 1.2, 0)


## La pomme suivante tremble (`suspense` s), puis tombe dans le panier.
func tomber(suspense: float) -> void:
	var i: int = cueillies
	if i >= _pommes.size():
		return
	cueillies += 1
	await _trembler(i, suspense)
	var n: Node3D = _pommes[i]
	var a: Vector3 = n.global_position
	var b: Vector3 = _au_panier(i)
	var t: Tween = n.create_tween()
	t.tween_method(func(u: float) -> void: n.global_position = a.lerp(b, u) + Vector3(0, 1.2 * u * (1.0 - u), 0), 0.0, 1.0, 0.42).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)
	t.parallel().tween_property(n, "scale", _places[i].basis.get_scale() * TAILLE_AU_PANIER, 0.42)
	t.tween_property(n, "position:y", 0.10, 0.09).as_relative().set_ease(Tween.EASE_OUT)
	t.tween_property(n, "position:y", -0.10, 0.12).as_relative().set_ease(Tween.EASE_IN)
	if not _mobile:
		return
	await t.finished
	var p: Tween = _panier.create_tween()
	p.tween_property(_panier, "scale", _repos_panier.basis.get_scale() * Vector3(1.12, 0.86, 1.12), 0.08)
	p.tween_property(_panier, "scale", _repos_panier.basis.get_scale(), 0.28).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)


## La véreuse : elle grossit devant l’arbre, et un petit ver en sort, ravi.
func vereuse(suspense: float) -> void:
	var i: int = mini(cueillies, _pommes.size() - 1)
	if i < 0:
		return
	await _trembler(i, suspense)
	var n: Node3D = _pommes[i]
	_verte = Node3D.new()
	add_child(_verte)
	var ver: Node3D = Node3D.new()
	if ResourceLoader.exists(MODELE_VEREUSE):    # le ver est déjà dans la pomme
		_verte.add_child(OutilsMesh.modele(MODELE_VEREUSE, true, 3.0))
	else:
		_verte.add_child(pomme(POMME))
		ver.free()
		ver = _fabriquer_ver()
	_verte.add_child(ver)
	_verte.rotation.y = deg_to_rad(_plateau.camera.yaw_courant_deg())
	_verte.global_position = n.global_position
	n.visible = false
	var vers_camera: Vector3 = Vector3(sin(_verte.rotation.y), 0, cos(_verte.rotation.y))
	# devant le feuillage : ni le visage du joueur, ni le panier qu’il va perdre
	var feuillage: Vector3 = Vector3.ZERO
	for place: Transform3D in _places:
		feuillage += place.origin / _places.size()
	var t: Tween = _verte.create_tween().set_parallel(true)
	t.tween_property(_verte, "global_position", feuillage + vers_camera * 1.5 + Vector3(0, 0.9, 0), 0.3).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	t.tween_property(_verte, "scale", Vector3.ONE * 3.0, 0.3).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	ver.scale = Vector3.ONE * 0.01
	t.tween_property(ver, "scale", Vector3.ONE, 0.25).set_delay(0.32).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	var danse: Tween = _verte.create_tween().set_loops(8)    # toute contente d’elle
	danse.tween_property(_verte, "rotation:z", 0.24, 0.16)
	danse.tween_property(_verte, "rotation:z", -0.24, 0.16)


## Les pommes sautent du panier et roulent par terre.
func renverser(duree: float) -> void:
	if _panier == null:
		return
	Sons.jouer("piege")
	if _mobile:
		var t: Tween = _panier.create_tween()
		t.tween_property(_panier, "rotation:z", _panier.rotation.z - 1.45, duree * 0.3).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_IN)
	for i: int in range(mini(cueillies, _pommes.size())):
		var n: Node3D = _pommes[i]
		var a: Vector3 = n.global_position
		var b: Vector3 = _repos_panier * Vector3((0.75 + 0.30 * i) * (1.0 if i % 2 == 0 else -1.0), -0.05, 0.75 + 0.16 * float(i % 3))
		var r: Tween = n.create_tween()
		r.tween_interval(duree * 0.22 + 0.05 * i)
		r.tween_method(func(u: float) -> void:
			n.global_position = a.lerp(b, u) + Vector3(0, 3.0 * u * (1.0 - u), 0)
			n.rotation.z = -TAU * u * (1.0 if i % 2 == 0 else -1.0), 0.0, 1.0, duree * 0.4).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)


## Rien ne reste par terre : l’arbre est de nouveau plein pour le prochain.
func _exit_tree() -> void:
	for i: int in range(_pommes.size()):
		if is_instance_valid(_pommes[i]) and _pommes[i].is_inside_tree() and not is_ancestor_of(_pommes[i]):
			_pommes[i].visible = true
			_pommes[i].global_transform = _places[i]


func _trembler(i: int, duree: float) -> void:
	var n: Node3D = _pommes[i]
	var t: Tween = n.create_tween()
	var coups: int = maxi(int(duree / 0.12), 2)
	for k: int in range(coups):
		var force: float = 0.12 + 0.22 * float(k) / coups    # de plus en plus fort
		t.tween_property(n, "rotation:z", _places[i].basis.get_euler().z + force * (1.0 if k % 2 == 0 else -1.0), duree / coups)
		if k % 2 == 0:
			t.tween_callback(Sons.jouer.bind("compteur_tic", k / 2))
	await t.finished


static func pomme(couleur: Color) -> Node3D:
	var n: Node3D = Node3D.new()
	var s: SphereMesh = SphereMesh.new()
	s.radius = RAYON
	s.height = RAYON * 1.8
	s.radial_segments = 16
	s.rings = 8
	n.add_child(OutilsMesh.primitive(s, couleur, true, 3.0))
	var f: SphereMesh = SphereMesh.new()
	f.radius = 0.09
	f.height = 0.08
	f.radial_segments = 8
	f.rings = 4
	var feuille: MeshInstance3D = OutilsMesh.primitive(f, FEUILLE, true, 2.0)
	feuille.position = Vector3(0.08, RAYON * 0.98, 0)
	n.add_child(feuille)
	return n


func _fabriquer_panier() -> Node3D:
	var n: Node3D = Node3D.new()
	var c: CylinderMesh = CylinderMesh.new()
	c.top_radius = 0.62
	c.bottom_radius = 0.45
	c.height = 0.5
	c.radial_segments = 16
	c.cap_top = false
	var m: MeshInstance3D = OutilsMesh.primitive(c, PAILLE, true, 3.0)
	m.position.y = 0.25
	n.add_child(m)
	return n


## Un ver rond, deux gros yeux : il fait rire, pas peur.
func _fabriquer_ver() -> Node3D:
	var n: Node3D = Node3D.new()
	n.position = Vector3(0.05, 0.12, 0.2)
	for k: int in range(4):
		var s: SphereMesh = SphereMesh.new()
		s.radius = 0.075 + (0.02 if k == 3 else 0.0)
		s.height = s.radius * 2.0
		s.radial_segments = 12
		s.rings = 6
		var anneau: MeshInstance3D = OutilsMesh.primitive(s, VER, true, 2.0)
		anneau.position = Vector3(0.05 * sin(k * 1.3), 0.1 * k, 0.03 * k)
		n.add_child(anneau)
	for cote: float in [-1.0, 1.0]:
		var o: SphereMesh = SphereMesh.new()
		o.radius = 0.042
		o.height = 0.084
		o.radial_segments = 10
		o.rings = 5
		var oeil: MeshInstance3D = OutilsMesh.primitive(o, Color("FFF3D6"), true, 1.5)
		oeil.position = Vector3(0.05 * sin(3.9) + 0.045 * cote, 0.35, 0.165)
		n.add_child(oeil)
		var q: SphereMesh = SphereMesh.new()
		q.radius = 0.02
		q.height = 0.04
		var pupille: MeshInstance3D = OutilsMesh.primitive(q, Color("0E1652"), false)
		pupille.position = oeil.position + Vector3(0, 0, 0.036)
		n.add_child(pupille)
	return n
