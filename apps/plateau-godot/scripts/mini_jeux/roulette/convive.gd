class_name Convive
extends Node3D
## Un joueur à la table de la roulette à tartes : son pion, et tout ce qui le rend vivant ici. La scène lui donne une humeur à
## chaque image (peur, mains sur les yeux, dents serrées, surprise…) ; il y va en douceur. La crème, la ficelle et la serviette
## viennent de l’état du serveur : une télé rechargée les retrouve.

const PION: PackedScene = preload("res://scenes/pion/Pion.tscn")
const VITESSE: float = 13.0
const TOUT_PRES: float = 0.001
const HUMEURS: PackedStringArray = ["peur", "mains", "guette", "dents", "surprise", "fermes", "bouche", "recul", "grand_oeil"]

var id: String = ""
var pseudo: String = ""
var couleur: Color = Color.WHITE
var indice: int = 0
var nombre: int = 1
var pion: Pion
var au_banc: bool = false

## L’humeur voulue, de 0 à 1.
var peur: float = 0.0
var mains: float = 0.0          # devant les yeux
var guette: float = 0.0         # une main s’écarte : il regarde quand même
var dents: float = 0.0
var surprise: float = 0.0
var fermes: float = 0.0
var bouche: float = 0.0         # bouche ouverte : rire, cri
var recul: float = 0.0          # penché en arrière (négatif : penché vers le canon)
var grand_oeil: float = 0.0     # la loupe devant l’œil droit
var ecart: float = 0.0          # glissé le long de la table, loin de la cible (radians)
var regard: Node3D = null

var _vu: Dictionary = {}        # l’humeur affichée, qui rattrape la voulue
var _t: float = 0.0
var _visage: Node3D             # entre les deux yeux, tourné comme eux
var _oeil_place: Array[Vector3] = []
var _mains: Array[MeshInstance3D] = []
var _dents: Node3D
var _bouche: Node3D
var _creme: Node3D
var _traces: Node3D
var _turban: Node3D
var _liens: Node3D
var _choc: float = 0.0
var _ecarte: float = 0.0
var _tween: Tween
var _camera_yaw: float = 0.0


func asseoir(j: Dictionary, i: int, n: int) -> void:
	id = str(j["id"])
	pseudo = str(j["pseudo"])
	couleur = j["couleur"]
	indice = i
	nombre = n
	process_priority = 1    # après le pion : son souffle et ses pupilles d’abord, l’humeur ensuite
	pion = PION.instantiate() as Pion
	add_child(pion)
	pion.configurer(str(j["astre"]), couleur)
	pion.pseudo = pseudo
	pion.hauteur = 1.5
	pion.fige = true
	for h: String in HUMEURS:
		_vu[h] = 0.0
	_preparer_visage()
	installer(false)


## À sa place à table, ou sur le banc, sans trajet.
func installer(banc: bool) -> void:
	_arreter()
	au_banc = banc
	position = RegieRoulette.place_banc(indice, nombre) if banc else RegieRoulette.place(indice, nombre)
	pion.position = Vector3.ZERO
	pion.regler_echelle(RegieRoulette.ECHELLE_BANC if banc else RegieRoulette.echelle(nombre))
	_turban.visible = banc
	_turban.scale = Vector3.ONE
	_turban.position.y = 1.18


func tete() -> Vector3:
	return global_position + Vector3(0, 1.55 * pion._echelle_base, 0)


## De combien il a décollé de sa place (m) : la caméra d’un gros plan monte avec lui, sinon un bond de joie lui coupe la tête.
func bond() -> float:
	return maxf(pion._corps.global_position.y - pion.global_position.y, 0.0)


## Milieu du visage dans le monde : là où arrive la tarte.
func visage() -> Vector3:
	return _visage.global_position


## Vers où il fait face (repère du monde).
func face() -> Vector3:
	return _visage.global_basis.z.normalized()


func _preparer_visage() -> void:
	for oeil: Node3D in pion._yeux:
		_oeil_place.append(oeil.position)
	_visage = Node3D.new()
	_visage.position = (_oeil_place[0] + _oeil_place[1]) * 0.5
	_visage.rotation = pion._yeux[0].rotation
	pion._souffle.add_child(_visage)
	var claire: Color = couleur.lerp(Color.WHITE, 0.30)
	for c: int in range(2):
		var m: MeshInstance3D = ModelesRoulette.poser(_visage, ModelesRoulette.boule(0.19, 12), claire)
		m.scale = Vector3.ONE * TOUT_PRES
		m.visible = false
		_mains.append(m)
	_dents = Node3D.new()
	_dents.position = Vector3(0, -0.40, 0.10)
	_visage.add_child(_dents)
	ModelesRoulette.poser(_dents, ModelesRoulette.boite(Vector3(0.44, 0.20, 0.07)), ModelesRoulette.NUIT, Vector3.ZERO, Vector3.ZERO, 0.0)
	for k: int in range(8):
		var p: Vector3 = Vector3((float(k % 4) - 1.5) * 0.102, 0.042 if k < 4 else -0.042, 0.02)
		ModelesRoulette.poser(_dents, ModelesRoulette.boite(Vector3(0.086, 0.070, 0.06)), ModelesRoulette.LAMPE, p, Vector3.ZERO, 0.0)
	_dents.visible = false
	_bouche = Node3D.new()
	_bouche.position = Vector3(0, -0.36, 0.08)
	_visage.add_child(_bouche)
	ModelesRoulette.poser(_bouche, ModelesRoulette.boule(0.15, 14), ModelesRoulette.NUIT, Vector3.ZERO, Vector3.ZERO, 0.0).scale = Vector3(1.0, 1.0, 0.35)
	ModelesRoulette.poser(_bouche, ModelesRoulette.boule(0.09, 12), ModelesRoulette.CORAIL, Vector3(0, -0.055, 0.035), Vector3.ZERO, 0.0).scale = Vector3(1.0, 0.7, 0.35)
	_bouche.visible = false
	_creme = ModelesRoulette.piece("creme")
	_creme.position = Vector3(0, -0.04, 0.05)
	_creme.visible = false
	_visage.add_child(_creme)
	_traces = Node3D.new()
	_traces.position = _visage.position
	pion._souffle.add_child(_traces)
	for k: int in range(3):    # une par tarte reçue ; elles s’ajoutent et laissent les yeux libres
		var trace: Node3D
		if ModelesRoulette.existe("creme_%d" % (k + 1)):
			trace = ModelesRoulette.piece("creme_%d" % (k + 1))
		else:
			trace = ModelesRoulette.goutte([Vector3(-0.42, 0.34, -0.06), Vector3(0.44, -0.18, -0.04), Vector3(0.10, 0.52, -0.16)][k])
		trace.visible = false
		_traces.add_child(trace)
	_turban = ModelesRoulette.turban()
	_turban.position = Vector3(0, 1.18, -0.06)
	_turban.visible = false
	pion._souffle.add_child(_turban)
	_liens = Node3D.new()
	pion._souffle.add_child(_liens)
	if ModelesRoulette.existe("liens"):
		_liens.add_child(ModelesRoulette.piece("liens"))
	for k: int in range(0 if ModelesRoulette.existe("liens") else 3):
		ModelesRoulette.poser(_liens, ModelesRoulette.tore(0.60, 0.69, 24, 6), ModelesRoulette.AMBRE, Vector3(0, 0.34 + 0.15 * k, 0), Vector3(5.0 * (k - 1), 0, 7.0 * (1 - k)), 2.5)
	_liens.visible = false


# ---------------------------------------------------------------- ce que dit l’état

## `tartes` : reçues dans la manche. Une : une tache ; trois : il en reste partout. Le visage, lui, se dégage toujours.
func regler_creme(tartes: int) -> void:
	for k: int in range(_traces.get_child_count()):
		(_traces.get_child(k) as Node3D).visible = k < tartes


func regler_ficelle(oui: bool) -> void:
	_liens.visible = oui
	if oui and not en_trajet():
		_liens.scale = Vector3.ONE


func montrer_creme(taille: float) -> void:
	_creme.visible = taille > 0.02
	_creme.scale = Vector3(taille, taille, maxf(taille, 0.3))


# ---------------------------------------------------------------- ce qui lui arrive

## Le choc de la tarte (ou des confettis) : il part en arrière et s’écrase, puis revient.
func choquer(force: float) -> void:
	_choc = force


func ligoter() -> void:
	_liens.visible = true
	_liens.scale = Vector3(2.4, 1.0, 2.4)
	_neuf().tween_property(_liens, "scale", Vector3.ONE, 0.45).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)


## Éliminé : il tourne sur lui-même, glisse hors de la table, et finit sur le banc, la serviette sur la tête.
func glisser_au_banc() -> void:
	au_banc = true
	var depart: Vector3 = position
	var a: float = RegieRoulette.angle_place(indice, nombre)
	var bord: Vector3 = RegieRoulette.direction(a) * (RegieRoulette.RAYON_TABLE * RegieRoulette.largeur(nombre) + 1.0) + Vector3(0, 1.5, 0)
	var banc: Vector3 = RegieRoulette.place_banc(indice, nombre)
	var haut: float = pion._echelle_base
	var t: Tween = _neuf()
	t.tween_method(func(x: float) -> void:
		position = depart.lerp(bord, x * x)
		pion.rotation.y = _camera_yaw + TAU * 1.5 * x * x, 0.0, 1.0, 0.5)
	t.tween_method(func(x: float) -> void:
		position = bord.lerp(banc, x) + Vector3(0, 3.0 * sin(PI * x), 0)
		pion.regler_echelle(lerpf(haut, RegieRoulette.ECHELLE_BANC, x))
		pion.rotation.y = _camera_yaw + TAU * (1.5 + 1.5 * x), 0.0, 1.0, 0.62)
	t.tween_callback(func() -> void:
		choquer(0.15)
		_turban.visible = true
		_turban.scale = Vector3.ONE * 0.05)
	t.tween_property(_turban, "scale", Vector3.ONE, 0.35).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)


## Le revenant : il jette sa serviette et retombe à sa place, debout.
func revenir() -> void:
	au_banc = false
	var depart: Vector3 = position
	var arrivee: Vector3 = RegieRoulette.place(indice, nombre)
	var taille: float = RegieRoulette.echelle(nombre)
	var t: Tween = _neuf()
	t.tween_property(_turban, "position:y", 3.4, 0.35).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
	t.parallel().tween_property(_turban, "scale", Vector3.ONE * 0.05, 0.35)
	t.tween_callback(func() -> void:
		_turban.visible = false
		_turban.position.y = 1.18)
	t.tween_method(func(x: float) -> void:
		position = depart.lerp(arrivee, x) + Vector3(0, 4.2 * sin(PI * x), 0)
		pion.regler_echelle(lerpf(RegieRoulette.ECHELLE_BANC, taille, x))
		pion.rotation.y = _camera_yaw + TAU * 2.0 * x, 0.0, 1.0, 0.8)
	t.tween_callback(func() -> void: pion.feter(2))


func en_trajet() -> bool:
	return _tween != null and _tween.is_valid()


func _neuf() -> Tween:
	_arreter()
	_tween = create_tween()
	return _tween


func _arreter() -> void:
	if _tween != null and _tween.is_valid():
		_tween.kill()
	_tween = null


# ---------------------------------------------------------------- à chaque image

func _process(delta: float) -> void:
	if pion == null:
		return
	_t += delta
	var x: float = 1.0 - exp(-VITESSE * delta)
	for h: String in HUMEURS:
		_vu[h] = lerpf(float(_vu[h]), float(get(h)), x)
	_choc = lerpf(_choc, 0.0, 1.0 - exp(-4.5 * delta))
	if regard != pion._cible_regard:
		pion.regarder(regard)
	_ecarte = lerpf(_ecarte, 0.0 if au_banc or en_trajet() else ecart, 1.0 - exp(-7.0 * delta))
	if not au_banc and not en_trajet():
		position = RegieRoulette.place(indice, nombre, _ecarte)
	_se_tourner(x)
	_grimacer()


## Le visage reste vers la caméra, un peu vers le canon ; la peur le fait trembler et reculer.
func _se_tourner(x: float) -> void:
	var camera: Camera3D = get_viewport().get_camera_3d() if is_inside_tree() else null
	if camera == null or not camera.is_in_group(Pion.CAMERA_A_PART):
		return
	var vers: Vector3 = camera.global_position - global_position
	var centre: Vector3 = (get_parent() as Node3D).global_position - global_position
	var voulu: float = lerp_angle(atan2(vers.x, vers.z), atan2(centre.x, centre.z), 0.0 if au_banc else 0.22)
	_camera_yaw = lerp_angle(_camera_yaw, voulu, x)
	if not en_trajet():
		pion.rotation.y = _camera_yaw
	var p: float = _vu["peur"]
	# les pions sont modelés pour être vus d’en haut : quand la caméra descend, ils se penchent vers elle
	var bas: float = clampf(1.0 - vers.normalized().y / 0.5, 0.0, 1.0)
	pion.rotation.x = deg_to_rad(16.0) * bas - deg_to_rad(17.0) * p - deg_to_rad(20.0) * float(_vu["recul"]) - deg_to_rad(40.0) * _choc
	pion.rotation.z = deg_to_rad(6.0) * _choc * sin(_t * 21.0)
	pion.position = Vector3(0.022 * p * sin(_t * 61.0), 0.0, 0.0)
	var e: float = 1.0 - 0.10 * p - 0.20 * _choc * absf(sin(_t * 9.0))
	if not en_trajet():
		pion.scale = Vector3(1.0 / sqrt(e), e, 1.0 / sqrt(e)) * pion._echelle_base


func _grimacer() -> void:
	var ferme: float = _vu["fermes"]
	var loupe: float = _vu["grand_oeil"]
	var s: float = float(_vu["surprise"]) + 0.5 * float(_vu["peur"])
	var pris: bool = ferme > 0.03 or s > 0.03 or loupe > 0.03
	if pion._clignement != null:
		pion._clignement.paused = pris
	for k: int in range(pion._yeux.size()):
		var oeil: Node3D = pion._yeux[k]
		if pris:
			var grand: float = 1.0 + 0.16 * s + loupe * (0.85 if k == 1 else -0.25)
			oeil.scale = Vector3(grand, grand * lerpf(1.0, 0.07, ferme), 1.0 + (1.4 * loupe if k == 1 else 0.0))    # derrière la loupe, l’œil déborde
		elif oeil.scale.x != 1.0:
			oeil.scale = Vector3.ONE
	var m: float = _vu["mains"]
	for k: int in range(2):
		var c: float = -1.0 if k == 0 else 1.0
		var main: MeshInstance3D = _mains[k]
		main.visible = m > 0.03
		var ouvert: float = float(_vu["guette"]) * (1.0 if k == 1 else 0.15)
		var devant: Vector3 = Vector3(c * absf(_oeil_place[1].x - _oeil_place[0].x) * 0.5, 0.0, 0.17) + Vector3(c * 0.20, -0.16, 0.0) * ouvert
		main.position = Vector3(c * 0.72, -0.52, 0.12).lerp(devant, m)
		main.scale = Vector3(1.0, 1.16, 0.62) * maxf(smoothstep(0.0, 0.35, m), TOUT_PRES)
		main.rotation.z = -c * 0.35
	var d: float = _vu["dents"]
	_dents.visible = d > 0.04
	_dents.scale = Vector3(d, d, 1.0) * (1.0 + 0.04 * sin(_t * 52.0)) if _dents.visible else Vector3.ONE
	var b: float = float(_vu["bouche"]) * (1.0 - d)
	_bouche.visible = b > 0.04
	_bouche.scale = Vector3(lerpf(0.6, 1.25, b), b * (1.0 + 0.16 * sin(_t * 17.0)), 1.0) if _bouche.visible else Vector3.ONE
