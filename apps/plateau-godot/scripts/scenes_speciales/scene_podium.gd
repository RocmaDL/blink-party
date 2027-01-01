class_name ScenePodium
extends SceneSpeciale
## La fin de la partie : le podium. Les rangs 4 et suivants sont déjà sur la terrasse ; le troisième saute sur sa marche, puis
## le deuxième ; la lumière se resserre sur la marche vide, et le gagnant y tombe dans les rayons de l’œil doré.
## La scène reste ensuite affichée, vivante, jusqu’à ce que le Capitaine relance une partie.
##
## Comme la Station, c’est un lieu à part, avec sa caméra : le plateau, hors champ, n’est plus dessiné.
## Modèle : `outils/blender/modeles/podium.py` ; ses ancres disent où se posent les pions et les textes.

const MODELE: String = "res://assets/modeles/podium.glb"
const MODELE_PASTILLE: String = "res://assets/modeles/podium_pastille.glb"
const MODELE_OEIL: String = "res://assets/modeles/blink.glb"
const PION: String = "res://scenes/pion/Pion.tscn"
const LIEU: Vector3 = Vector3(0, 800, 0)
const FOV: float = 40.0
const PLONGEE: float = 6.0
## Les pions sont modelés pour être vus d’en haut, la tête en arrière. Ici la caméra est à leur hauteur : ils se penchent
## vers le salon, sinon l’anneau de la planète lui cache le visage (degrés).
const PENCHE: float = 20.0
## Distance et point visé : sans la terrasse (trois joueurs ou moins), avec, puis à plus de huit, où les noms prennent deux lignes.
const CADRES: Array[Array] = [[16.6, Vector3(0, 3.95, 0)], [21.6, Vector3(0, 3.2, 0)], [23.1, Vector3(0, 2.84, 0)]]
## La carte de l’album (`.qr-souvenirs`, posée par Next à 8 s) occupe la droite de l’écran : la caméra glisse pour que le podium soit
## entier à côté d’elle, un écart par cadre.
const DECALAGES: Array[float] = [2.55, 1.2, 1.2]
const ECHELLES: Array[float] = [1.5, 1.3, 1.3]
const ECHELLE_AUTRES: float = 0.92
## Terrasse : écart entre deux joueurs, et longueur de la rangée. Au-delà de cinq, ils se serrent.
const PAS_AUTRES: float = 3.35
const RANGEE_AUTRES: float = 13.4
## Instants de la révélation (s) : troisième, deuxième, lumière sur la marche vide, gagnant, fin des rayons.
const T_TROISIEME: float = 1.2
const T_DEUXIEME: float = 2.8
const T_SUSPENSE: float = 4.4
const T_GAGNANT: float = 6.2
const T_ALBUM: float = 7.7
const T_FIN_RAYONS: float = 10.0
const DUREE_SAUT: float = 0.62

## Une entrée par joueur classé : {id, rang, pseudo, blinks, pieces, pion, vu}.
var places: Array[Dictionary] = []
var tirage: bool = false
var album: bool = false
var annonce: bool = false             # vrai une fois le gagnant révélé

var _racine: Node3D
var _modele: Node3D
var _camera: Camera3D
var _oeil: Node3D
var _marque: Node3D                    # la marche du gagnant, sujet du projecteur
var _projecteur: Projecteur
var _textes: PodiumTextes
var _confettis: CPUParticles3D
var _t: float = 0.0
var _prochaine_joie: float = 0.0


## `resultat` : `EtatPublic.fin`. `immediat` : la télé vient d’être rechargée, tout est déjà en place. `depuis_le_noir` : on
## enchaîne sur la remise des Blinks filants, au même endroit ; le noir se lève.
func ouvrir(p: Plateau, resultat: Dictionary, immediat: bool = false, depuis_le_noir: bool = false) -> void:
	plateau = p
	tirage = bool(resultat.get("tirage", false))
	places = lire_classement(resultat, plateau.joueurs)
	_racine = Node3D.new()
	_racine.position = LIEU
	add_child(_racine)
	_modele = OutilsMesh.modele(MODELE)
	_racine.add_child(_modele)
	for l: Dictionary in places:
		_poser(l)
	_marque = Node3D.new()
	_marque.position = _ancre("Marche_1")
	_racine.add_child(_marque)
	_oeil = OutilsMesh.modele(MODELE_OEIL)
	_oeil.visible = false
	_racine.add_child(_oeil)
	_camera = Camera3D.new()
	_camera.fov = FOV
	_camera.add_to_group(Pion.CAMERA_A_PART)
	_racine.add_child(_camera)
	_camera.make_current()
	_textes = PodiumTextes.new()
	_textes.scene = self
	_textes.ancres = _ancres_textes()
	plateau.interface.masquer_jeu(true)
	plateau.interface.ajouter(_textes)
	_confettis = _pluie()
	_racine.add_child(_confettis)
	if depuis_le_noir:
		var noir: ColorRect = ColorRect.new()
		noir.color = FilantsTextes.NUIT
		noir.mouse_filter = Control.MOUSE_FILTER_IGNORE
		noir.set_anchors_preset(Control.PRESET_FULL_RECT)
		_textes.add_child(noir)
		var leve: Tween = noir.create_tween()
		leve.tween_property(noir, "color:a", 0.0, 0.6)
		leve.tween_callback(noir.queue_free)
	if immediat:
		_reculer(0.0)
		for l: Dictionary in places:
			_installer(l)
		_couronner(false)
		_camera.h_offset = decalage()
	else:
		_reculer(3.2)
		_reveler()


## Classement du serveur, complété par ce que la télé sait des joueurs. Un joueur inconnu est ignoré.
static func lire_classement(resultat: Dictionary, joueurs: Array) -> Array[Dictionary]:
	var res: Array[Dictionary] = []
	var liste: Variant = resultat.get("classement", [])
	if typeof(liste) != TYPE_ARRAY:
		return res
	for c: Variant in liste:
		if typeof(c) != TYPE_DICTIONARY:
			continue
		var cd: Dictionary = c
		for j: Dictionary in joueurs:
			if str(j["id"]) == str(cd.get("joueurId", "")):
				res.append({
					"id": str(j["id"]), "rang": int(cd.get("rang", res.size() + 1)), "pseudo": str(j["pseudo"]),
					"astre": str(j["astre"]), "couleur": j["couleur"], "blinks": int(cd.get("blinks", 0)),
					"pieces": int(cd.get("pieces", 0)), "vu": false})
				break
	res.sort_custom(func(a: Dictionary, b: Dictionary) -> bool: return int(a["rang"]) < int(b["rang"]))
	return res


func gagnant() -> Dictionary:
	return places[0] if not places.is_empty() else {}


func fermer() -> void:
	queue_free()


# ---------------------------------------------------------------- mise en place

func _poser(l: Dictionary) -> void:
	var pion: Pion = (load(PION) as PackedScene).instantiate() as Pion
	_racine.add_child(pion)
	pion.configurer(l["astre"], l["couleur"])
	pion.hauteur = 1.5
	l["pion"] = pion
	var rang: int = l["rang"]
	pion.regler_echelle(ECHELLES[rang - 1] if rang <= 3 else ECHELLE_AUTRES)
	pion.position = _place(l)
	# ceux des côtés se tournent un peu vers le gagnant, le visage toujours visible
	pion.rotation.y = deg_to_rad(-clampf(pion.position.x * 3.0, -16.0, 16.0))
	pion.rotation.x = deg_to_rad(PENCHE)
	pion.fige = true
	if rang <= 3:
		pion.visible = false
	else:
		l["vu"] = true


## Place d’un joueur : sa marche, ou sa pastille sur la terrasse.
func _place(l: Dictionary) -> Vector3:
	var rang: int = l["rang"]
	if rang <= 3:
		return _ancre("Marche_%d" % rang)
	var pastille: Node3D = OutilsMesh.modele(MODELE_PASTILLE)
	pastille.position = _ancre("Autres") + Vector3(x_terrasse(rang, places.size()), 0, 0)
	_racine.add_child(pastille)
	return pastille.position + (pastille.find_child("Pion", true, false) as Node3D).position


static func pas_terrasse(nombre: int) -> float:
	return minf(PAS_AUTRES, RANGEE_AUTRES / maxi(nombre - 4, 1))


## Un rang de la terrasse, de gauche à droite dans l’ordre du classement, groupe centré (m).
static func x_terrasse(rang: int, nombre: int) -> float:
	return (float(rang - 4) - float(nombre - 4) * 0.5) * pas_terrasse(nombre)


func _installer(l: Dictionary) -> void:
	(l["pion"] as Pion).visible = true
	l["vu"] = true


# ---------------------------------------------------------------- révélation

func _reveler() -> void:
	var t: Tween = create_tween()
	t.tween_method(_reculer, 3.2, 0.0, 2.4).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	_a(T_TROISIEME, _faire_sauter.bind(3))
	_a(T_DEUXIEME, _faire_sauter.bind(2))
	_a(T_SUSPENSE, _suspense)
	_a(T_GAGNANT - DUREE_SAUT, _faire_sauter.bind(1))
	_a(T_GAGNANT, _couronner.bind(true))
	_a(T_ALBUM, func() -> void:
		create_tween().tween_property(_camera, "h_offset", decalage(), 0.9).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_IN_OUT))
	_a(T_FIN_RAYONS, func() -> void:
		if _projecteur != null:
			_projecteur.eteindre(1.2)
			_projecteur = null)


## `create_tween` meurt avec la scène : aucune étape ne peut se jouer après `fermer`.
func _a(instant: float, action: Callable) -> void:
	var t: Tween = create_tween()
	t.tween_interval(instant)
	t.tween_callback(action)


func _faire_sauter(rang: int) -> void:
	for l: Dictionary in places:
		if int(l["rang"]) != rang:
			continue
		var pion: Pion = l["pion"]
		var arrivee: Vector3 = _place(l)
		var depart: Vector3 = arrivee + (Vector3(0, 7.5, 0) if rang == 1 else Vector3(0, -3.4, -2.6))
		var bosse: float = 0.0 if rang == 1 else 3.6
		pion.position = depart
		pion.visible = true
		var t: Tween = create_tween()
		t.tween_method(func(x: float) -> void:
			var chute: float = x * x if rang == 1 else x
			pion.position = depart.lerp(arrivee, chute) + Vector3(0, bosse * sin(PI * x), 0), 0.0, 1.0, DUREE_SAUT)
		t.tween_callback(func() -> void:
			l["vu"] = true
			pion.rebondir()
			if rang > 1:
				Sons.jouer("rejoindre_%d" % (5 - rang))
				EffetEtincelles.jaillir(_racine, arrivee + Vector3(0, 0.3, 0), l["couleur"], 14))


func _suspense() -> void:
	if places.is_empty():
		return
	_projecteur = Projecteur.poser(plateau, _marque, 3.0, 1.3, _camera)
	_projecteur.rayons_au_dessus()
	_projecteur.allumer(0.5)
	Sons.jouer("transition")


func _couronner(en_fete: bool) -> void:
	annonce = true
	if places.is_empty():
		return
	_confettis.emitting = true
	_oeil.visible = true
	_prochaine_joie = _t + 6.0
	if not en_fete:
		return
	Sons.jouer("podium_fanfare")
	if _projecteur != null:
		_projecteur.rayonner(0.9, 0.5)
	var pion: Pion = gagnant()["pion"]
	EffetEtincelles.jaillir(_racine, pion.position + Vector3(0, 1.2, 0), pion.couleur, 40)
	pion.feter(3)
	_oeil.scale = Vector3.ONE * 0.05
	var t: Tween = create_tween()
	t.tween_interval(0.9)
	t.tween_property(_oeil, "scale", Vector3.ONE * 1.35, 0.5).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	for l: Dictionary in places:
		if int(l["rang"]) > 1:
			_a(0.7 + 0.12 * int(l["rang"]), (l["pion"] as Pion).rebondir)


# ---------------------------------------------------------------- vie de la scène

func _process(delta: float) -> void:
	if _racine == null:
		return
	_t += delta
	# le changement de phase rend la main à la caméra du plateau : la scène la reprend tant qu’elle est ouverte
	if not _camera.current and not plateau.quai.visible:
		_camera.make_current()
	_oeil.position = _ancre("Oeil") + Vector3(0, -0.62 * _oeil.scale.y + 0.13 * sin(_t * 1.9), 0)
	_oeil.rotation.y = 0.35 * sin(_t * 0.9)
	if annonce and _t >= _prochaine_joie and not places.is_empty():
		_prochaine_joie = _t + 5.0
		(gagnant()["pion"] as Pion).feter(1)
		var autres: Array[Dictionary] = places.filter(func(l: Dictionary) -> bool: return int(l["rang"]) > 1)
		if not autres.is_empty():
			(autres[randi() % autres.size()]["pion"] as Pion).rebondir()
	_textes.queue_redraw()


func _reculer(ecart: float) -> void:
	_camera.transform = cadrage(places.size(), ecart)


func decalage() -> float:
	return DECALAGES[cadre(places.size())] if album else 0.0


static func cadre(joueurs: int) -> int:
	return 0 if joueurs <= 3 else 1 if joueurs <= 8 else 2


static func cadrage(joueurs: int, ecart: float = 0.0) -> Transform3D:
	var vue: Array = CADRES[cadre(joueurs)]
	var base: Basis = Basis(Vector3.RIGHT, deg_to_rad(-PLONGEE))
	return Transform3D(base, (vue[1] as Vector3) + base.z * (float(vue[0]) + ecart))


## Pluie de losanges aux couleurs des trois premiers. Pas de jaune : il est à l’œil.
func _pluie() -> CPUParticles3D:
	var c: CPUParticles3D = CPUParticles3D.new()
	c.emitting = false
	c.amount = 28 if Qualite.niveau() == Qualite.BASSE else 70
	c.lifetime = 6.0
	c.preprocess = 0.0
	c.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	c.emission_shape = CPUParticles3D.EMISSION_SHAPE_BOX
	c.emission_box_extents = Vector3(11.0, 0.4, 3.0)
	c.position = Vector3(0, 11.5, 0.5)
	c.direction = Vector3.DOWN
	c.spread = 25.0
	c.initial_velocity_min = 0.8
	c.initial_velocity_max = 1.6
	c.gravity = Vector3(0, -0.45, 0)
	c.angular_velocity_min = -160.0
	c.angular_velocity_max = 160.0
	c.particle_flag_rotate_y = true
	c.scale_amount_min = 0.8
	c.scale_amount_max = 1.5
	var forme: SphereMesh = SphereMesh.new()
	forme.radial_segments = 4
	forme.rings = 1
	forme.radius = 0.09
	forme.height = 0.26
	c.mesh = forme
	var m: StandardMaterial3D = StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.vertex_color_use_as_albedo = true
	c.material_override = m
	var teintes: Gradient = Gradient.new()
	teintes.interpolation_mode = Gradient.GRADIENT_INTERPOLATE_CONSTANT
	teintes.set_color(0, Color("FFF3D6"))
	teintes.set_offset(1, 0.999)
	teintes.set_color(1, Color("FFF3D6"))
	var tete: Array[Dictionary] = places.slice(0, 3)
	for i: int in range(tete.size()):
		teintes.add_point(0.25 * (i + 1), tete[i]["couleur"])
	c.color_initial_ramp = teintes
	return c


func _ancres_textes() -> Dictionary:
	var res: Dictionary = {}
	for l: Dictionary in places:
		var rang: int = l["rang"]
		res[rang] = LIEU + (_ancre("Plaque_%d" % rang) if rang <= 3 else _ancre("Noms") + Vector3(x_terrasse(rang, places.size()), 0, 0))
	return res


func _ancre(nom: String) -> Vector3:
	var a: Node3D = _modele.find_child(nom, true, false) as Node3D
	return a.position if a != null else Vector3.ZERO


## Quoi qu’il arrive (nouvelle partie, plateau reconstruit), le jeu retrouve sa caméra et son affichage.
func _exit_tree() -> void:
	if is_instance_valid(_textes):
		_textes.queue_free()
	if _projecteur != null and is_instance_valid(_projecteur):
		_projecteur.queue_free()
	if plateau == null or not is_instance_valid(plateau) or not plateau.is_inside_tree():
		return
	if plateau.interface != null and is_instance_valid(plateau.interface):
		plateau.interface.masquer_jeu(false)
	if _camera != null and _camera.current and plateau.camera != null and plateau.camera.is_inside_tree():
		plateau.camera.make_current()
