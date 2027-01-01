class_name Quai
extends Node3D
## Le lobby : dix places sur un quai à deux étages, devant la fusée. Les joueurs y tombent du ciel.
## Le lieu est dans `DecorQuai`, les noms dans `NomsQuai` ; ici, les joueurs : qui est là, où, et comment il arrive.

signal afficher_plateau

const Lumiere = preload("res://scripts/outils/lumiere.gd")
const SCENE_PION: PackedScene = preload("res://scenes/pion/Pion.tscn")
const PlacesQuaiScript = preload("res://scripts/lobby/places_quai.gd")
const DecorQuaiScript = preload("res://scripts/lobby/decor_quai.gd")
const NomsQuaiScript = preload("res://scripts/lobby/noms_quai.gd")
const CASQUETTE: String = "res://assets/modeles/casquette.glb"
const COULEURS: Dictionary = {
	"tomate": Color("FF3D2E"), "ciel": Color("7AB4FF"), "pomme": Color("C8F290"),
	"lilas": Color("9670FF"), "mandarine": Color("FFA114"), "lagon": Color("3FE6E6"),
	"rose": Color("F7699F"), "lune": Color("F4F1E4"),
	"canard": Color("1F998B"), "caramel": Color("B28668"),
}
const NUIT: Color = Color("0E1652")
const TRAIT: Color = Color("6D78C8")
const LAMPE: Color = Color("FFF3D6")
## Le plateau est construit autour de l’origine : le lobby est loin de lui, hors de ses ombres peintes.
const A_L_ECART: Vector3 = Vector3(600.0, 0.0, 0.0)
## Même taille que sur le plateau : les arbres et les légumes viennent des mêmes modèles.
const ECHELLE_PION: float = 1.0
const TAILLE_ASTRE: float = 1.5           # hauteur et largeur maximales d’un astre, sans l’étirer
# Caméra : la carte du QR code couvre la gauche de l’écran, la scène est cadrée dans ce qui reste.
const CIBLE_CAMERA: Vector3 = Vector3(-2.62, 2.08, -1.6)
const PLONGEE_CAMERA: float = 28.0        # degrés
const DISTANCE_CAMERA: float = 16.6
const CHAMP_CAMERA: float = 30.0
const PORTEE_OMBRES: float = 27.0
## Deux rangées de cinq, celle du fond plus haut (photo de famille). Les places se remplissent du centre vers les bords,
## rangée de devant d’abord. Relues sur les ancres `Place_n` de `lobby.glb` (voir tests/test_quai.gd).
const POSITIONS: Array[Vector3] = [
	Vector3(0.0, 0.475, 0.0),
	Vector3(-1.62, 0.475, 0.06), Vector3(1.62, 0.475, 0.06),
	Vector3(-3.24, 0.475, 0.24), Vector3(3.24, 0.475, 0.24),
	Vector3(0.0, 1.395, -2.75),
	Vector3(-1.75, 1.395, -2.70), Vector3(1.75, 1.395, -2.70),
	Vector3(-3.50, 1.395, -2.54), Vector3(3.50, 1.395, -2.54),
]
const PAR_RANG: int = 5
const RAYON_PLACE: float = 0.69
const HAUTEUR_CASQUETTE: float = 0.30     # place laissée à la casquette sous le nom du Capitaine
const HAUTEUR_CHUTE: float = 9.0
const DUREE_CHUTE: float = 0.52
const DUREE_REGARD: float = 1.6           # les autres regardent celui qui arrive
## `JOUEURS_MIN` de packages/shared : à partir de là, le Capitaine peut lancer la partie, et la fusée souffle.
const JOUEURS_POUR_DECOLLER: int = 3

var camera: Camera3D
var decor: DecorQuaiScript
var noms: NomsQuaiScript
var positions: Dictionary = {}       # id -> index d’emplacement, stable tant que le joueur reste
var pions: Dictionary = {}           # id -> Pion
var casquettes: Dictionary = {}      # id -> Node3D
var anneaux: Array[MeshInstance3D] = []    # le rond de chaque place, à la couleur de qui l’occupe
var premier_etat: bool = true
var _tetes: Dictionary = {}          # id -> hauteur de la tête, repère local du pion
var _calque: CanvasLayer
var _casquette: Node3D
var _ids_precedents: Array[String] = []
var _capitaine_id: String = ""
var _file_arrivees: Array[String] = []
var _sequence_arrivees_active: bool = false
var _arrivant_ids: Dictionary = {}
var _tweens_depart: Dictionary = {}
var _place_attendue: int = -1        # la prochaine place libre respire
var _generation_phase: int = 0
var _generation_regard: int = 0
var _rng: RandomNumberGenerator = RandomNumberGenerator.new()
var _timer_oeil: Timer
var _temps: float = 0.0


func _ready() -> void:
	_rng.randomize()
	position = A_L_ECART
	_construire_camera()
	var contours: bool = OutilsMesh.contours_actifs
	decor = DecorQuaiScript.new()
	decor.name = "Decor"
	add_child(decor)
	decor.construire(contours)
	_casquette = DecorQuaiScript.poser(CASQUETTE, contours, 2.4)
	_construire_places()
	_calque = CanvasLayer.new()
	_calque.name = "Noms"
	_calque.layer = 0
	add_child(_calque)
	noms = NomsQuaiScript.new()
	noms.camera = camera
	_calque.add_child(noms)
	visibility_changed.connect(_sur_visibilite)
	_sur_visibilite()
	Qualite.change.connect(_sur_qualite)
	_sur_qualite(Qualite.niveau(), Qualite.finesse())
	_programmer_clin_oeil()


func _exit_tree() -> void:
	if _casquette != null and is_instance_valid(_casquette):
		_casquette.free()    # le modèle à copier n’est jamais dans l’arbre


func _process(delta: float) -> void:
	if not is_visible_in_tree():
		return
	# une seule chose en mouvement : la place attendue respire tant qu’on manque de monde, sauf pendant une arrivée ;
	# ensuite, c’est la fusée qui souffle
	if _place_attendue >= 0 and _arrivant_ids.is_empty() and not decor.fusee_prete():
		_temps += delta
		_colorer_place(_place_attendue, TRAIT.lerp(LAMPE, 0.22 - 0.22 * cos(_temps * TAU / 3.2)))


func _sur_visibilite() -> void:
	_calque.visible = is_visible_in_tree()


func _sur_qualite(niveau: StringName, _finesse: float) -> void:
	decor.montrer_contours(niveau != Qualite.BASSE)


func _construire_camera() -> void:
	camera = Camera3D.new()
	camera.name = "CameraQuai"
	camera.fov = CHAMP_CAMERA
	camera.near = 1.0
	camera.far = 70.0
	var plongee: float = deg_to_rad(PLONGEE_CAMERA)
	camera.position = CIBLE_CAMERA + Vector3(0.0, sin(plongee), cos(plongee)) * DISTANCE_CAMERA
	camera.rotation.x = -plongee
	camera.current = false
	add_child(camera)
	var soleil: DirectionalLight3D = Lumiere.soleil(true, PORTEE_OMBRES)
	soleil.name = "LumiereQuai"    # `Qualite` la retrouve par ce nom
	add_child(soleil)


func _construire_places() -> void:
	var disque: CylinderMesh = CylinderMesh.new()
	disque.top_radius = RAYON_PLACE
	disque.bottom_radius = RAYON_PLACE
	disque.height = 0.06
	disque.radial_segments = 28
	disque.rings = 1
	for i: int in range(PlacesQuaiScript.NB_PLACES):
		var rond: MeshInstance3D = MeshInstance3D.new()
		rond.name = "Place%d" % i
		rond.mesh = disque
		rond.material_override = OutilsMesh.toon(TRAIT, false)
		rond.position = POSITIONS[i] - Vector3(0.0, 0.03, 0.0)
		rond.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		add_child(rond)
		anneaux.append(rond)


func _colorer_place(place: int, couleur: Color) -> void:
	(anneaux[place].material_override as ShaderMaterial).set_shader_parameter("albedo", couleur)


func _position_place(index: int) -> Vector3:
	return POSITIONS[index]


func actualiser(joueurs: Array, capitaine_id: String) -> void:
	_capitaine_id = capitaine_id    # avant les noms : celui du Capitaine laisse la place de sa casquette
	var liste_ids: Array[String] = []
	var par_id: Dictionary = {}
	var connectes: int = 0
	for entree: Variant in joueurs:
		if typeof(entree) != TYPE_DICTIONARY:
			continue
		var j: Dictionary = entree
		var id: String = str(j.get("id", ""))
		if id == "" or par_id.has(id):
			continue
		liste_ids.append(id)
		par_id[id] = j
		if bool(j.get("connecte", true)):
			connectes += 1

	var arrivees: Array[String] = PlacesQuaiScript.nouveaux_ids(_ids_precedents, liste_ids)
	var departis: Array[String] = PlacesQuaiScript.nouveaux_ids(liste_ids, _ids_precedents)
	var animer_arrivees: bool = not premier_etat
	for id: String in departis:
		_faire_partir(id)
	positions = PlacesQuaiScript.reconcilier(liste_ids, positions)
	for id: String in arrivees:
		_creer_pion(par_id[id], animer_arrivees)
	for id: String in liste_ids:
		if not pions.has(id):
			continue
		var pion: Pion = pions[id]
		var donnees: Dictionary = par_id[id]
		var connecte: bool = bool(donnees.get("connecte", true))
		if not arrivees.has(id):
			_suivre_profil(id, pion, donnees)
		pion.pseudo = str(donnees.get("pseudo", "?"))
		pion.afficher_orbite(not connecte)
		pion.regler_opacite(1.0 if connecte else 0.4)
		if not _arrivant_ids.has(id):
			pion.position = _position_place(int(positions[id]))
			_poser_nom(id)

	_ids_precedents = liste_ids
	_peindre_places()
	_mettre_a_jour_capitaine()
	decor.preparer_fusee(connectes >= JOUEURS_POUR_DECOLLER)
	premier_etat = false
	if animer_arrivees and not arrivees.is_empty():
		_animer_arrivees.call_deferred(arrivees)


## Chaque place prend la couleur de qui s’y tient ; un joueur encore en l’air l’allumera en touchant le sol.
func _peindre_places() -> void:
	var occupees: Dictionary = {}
	for id: String in positions:
		occupees[int(positions[id])] = id
	_place_attendue = -1
	_temps = 0.0
	for i: int in range(anneaux.size()):
		if not occupees.has(i):
			_colorer_place(i, TRAIT)
			if _place_attendue < 0:
				_place_attendue = i
		elif not _arrivant_ids.has(occupees[i]) and pions.has(occupees[i]):
			_colorer_place(i, (pions[occupees[i]] as Pion).couleur)


func _poser_nom(id: String) -> void:
	var pion: Pion = pions[id]
	var haut: float = float(_tetes.get(id, TAILLE_ASTRE)) + (HAUTEUR_CASQUETTE if id == _capitaine_id else 0.0)
	noms.poser(id, to_global(_position_place(int(positions[id])) + Vector3.UP * haut * ECHELLE_PION), int(positions[id]) / PAR_RANG, pion.pseudo, pion.couleur, pion.en_orbite)


## Le joueur a changé d’astre, de couleur ou de pseudo : le pion suit, avec un petit rebond.
func _suivre_profil(id: String, pion: Pion, donnees: Dictionary) -> void:
	var nom_astre: String = str(donnees.get("astre", "anneau"))
	var couleur: Color = _couleur_joueur(donnees)
	var corps_change: bool = nom_astre != pion.astre or not couleur.is_equal_approx(pion.couleur)
	if not corps_change and str(donnees.get("pseudo", "?")) == pion.pseudo:
		return
	if corps_change:
		pion.reconfigurer(nom_astre, couleur)
		_tetes[id] = _normaliser_corps(pion)
	if not _arrivant_ids.has(id):
		pion.rebondir()


func _couleur_joueur(donnees: Dictionary) -> Color:
	return COULEURS.get(str(donnees.get("couleur", "tomate")), Color("FF3D2E"))


func _creer_pion(donnees: Dictionary, animer: bool) -> void:
	var id: String = str(donnees["id"])
	if pions.has(id):
		if _tweens_depart.has(id):
			(_tweens_depart[id] as Tween).kill()
			_tweens_depart.erase(id)
			(pions[id] as Pion).regler_opacite(1.0)
		return
	var pion: Pion = SCENE_PION.instantiate() as Pion
	pion.name = "Pion_%s" % id
	pion.etiquette_externe = true
	add_child(pion)
	pion.configurer(str(donnees.get("astre", "anneau")), _couleur_joueur(donnees))
	pion.identifiant = id
	pion.hauteur = TAILLE_ASTRE
	pion.regler_echelle(ECHELLE_PION)
	_tetes[id] = _normaliser_corps(pion)
	pion.position = _position_place(int(positions[id])) + (Vector3.UP * HAUTEUR_CHUTE if animer else Vector3.ZERO)
	pions[id] = pion
	if animer:
		_arrivant_ids[id] = true
	var casquette: Node3D = _casquette.duplicate() as Node3D
	casquette.name = "Casquette"
	casquette.visible = false
	pion.add_child(casquette)
	casquettes[id] = casquette


## Ramène chaque astre dans un même carré, sans le déformer. Renvoie la hauteur de sa tête.
func _normaliser_corps(pion: Pion) -> float:
	pion._corps.scale = Vector3.ONE
	var boite: AABB = _boite_astre(pion)
	var facteur: float = TAILLE_ASTRE / maxf(maxf(boite.end.y, boite.size.x), 0.1)
	pion._corps.scale = Vector3.ONE * facteur
	return boite.end.y * facteur


func _boite_astre(pion: Pion) -> AABB:
	var total: AABB = AABB()
	var vers_pion: Transform3D = pion.global_transform.affine_inverse()
	for noeud: Node in pion._corps.find_children("*", "MeshInstance3D", true, false):
		var maillage: MeshInstance3D = noeud as MeshInstance3D
		var boite: AABB = vers_pion * maillage.global_transform * maillage.get_aabb()
		total = boite if total.size == Vector3.ZERO else total.merge(boite)
	return total


func _mettre_a_jour_capitaine() -> void:
	for id: String in casquettes:
		var casquette: Node3D = casquettes[id]
		casquette.visible = id == _capitaine_id
		# posée sur l’arrière du crâne : vue d’en haut, elle ne cache pas les yeux
		casquette.position = Vector3(0.0, float(_tetes.get(id, TAILLE_ASTRE)) - 0.07, -0.21)
		casquette.rotation_degrees.x = -22.0
		casquette.scale = Vector3.ONE * 0.94


func _faire_partir(id: String) -> void:
	noms.retirer(id)
	if not pions.has(id):
		return
	var pion: Pion = pions[id]
	var tween: Tween = create_tween().set_parallel(true)
	tween.tween_property(pion, "position:y", pion.position.y + 4.0, 0.5).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)
	tween.tween_method(pion.regler_opacite, pion.opacite, 0.0, 0.5)
	tween.chain().tween_callback(_terminer_depart.bind(id))
	_tweens_depart[id] = tween


func _terminer_depart(id: String) -> void:
	_tweens_depart.erase(id)
	if pions.has(id):
		(pions[id] as Pion).queue_free()
		pions.erase(id)
	_arrivant_ids.erase(id)
	casquettes.erase(id)
	_tetes.erase(id)


func _animer_arrivees(ids: Array[String]) -> void:
	for id: String in ids:
		if not _file_arrivees.has(id):
			_file_arrivees.append(id)
	if _sequence_arrivees_active:
		return
	_sequence_arrivees_active = true
	var premiere: bool = true
	while not _file_arrivees.is_empty():
		var id: String = _file_arrivees.pop_front()
		if not pions.has(id):
			continue
		if not premiere:
			await get_tree().create_timer(_rng.randf_range(0.35, 0.6)).timeout
		if not pions.has(id) or not positions.has(id):
			continue
		var pion: Pion = pions[id]
		var cible: Vector3 = _position_place(int(positions[id]))
		_annoncer_chute(id, cible)
		_faire_regarder(id)
		pion.position = cible + Vector3.UP * HAUTEUR_CHUTE
		pion.scale = Vector3(0.90, 1.18, 0.90) * ECHELLE_PION    # étiré par la chute
		var tween: Tween = create_tween()
		tween.tween_property(pion, "position", cible, DUREE_CHUTE).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)
		tween.tween_callback(_terminer_arrivee.bind(id))
		decor.cligner()
		await tween.finished
		premiere = false
	_sequence_arrivees_active = false


func _terminer_arrivee(id: String) -> void:
	_arrivant_ids.erase(id)
	if not pions.has(id) or not positions.has(id):
		return
	var pion: Pion = pions[id]
	_poser_nom(id)
	noms.eclore(id)
	_allumer_place(int(positions[id]), pion.couleur)
	var ecrasement: Tween = create_tween()
	ecrasement.tween_property(pion, "scale", Vector3(1.20, 0.72, 1.20) * ECHELLE_PION, 0.07).set_ease(Tween.EASE_OUT)
	ecrasement.tween_property(pion, "scale", Vector3(0.94, 1.10, 0.94) * ECHELLE_PION, 0.11).set_trans(Tween.TRANS_SINE)
	ecrasement.tween_property(pion, "scale", Vector3.ONE * ECHELLE_PION, 0.24).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	_creer_poussiere(pion.position)
	pion.attente(true, 5.4)


## La place s’illumine sous le choc, puis prend la couleur du joueur.
func _allumer_place(place: int, couleur: Color) -> void:
	var t: Tween = create_tween()
	t.tween_method(func(c: Color) -> void: _colorer_place(place, c), LAMPE, couleur, 0.45).set_ease(Tween.EASE_IN)


## Tout le quai lève les yeux vers celui qui arrive, puis revient au salon.
func _faire_regarder(id: String) -> void:
	_generation_regard += 1
	var generation: int = _generation_regard
	for autre: String in pions:
		(pions[autre] as Pion).regarder(pions[id])
	await get_tree().create_timer(DUREE_REGARD).timeout
	if generation != _generation_regard:
		return
	for autre: String in pions:
		(pions[autre] as Pion).regarder(null)


## L’ombre grandit sous le pion qui tombe : on voit où il va atterrir.
func _annoncer_chute(id: String, cible: Vector3) -> void:
	var disque: CylinderMesh = CylinderMesh.new()
	disque.top_radius = 0.56
	disque.bottom_radius = 0.56
	disque.height = 0.01
	disque.radial_segments = 24
	disque.rings = 1
	var ombre: MeshInstance3D = MeshInstance3D.new()
	ombre.name = "OmbreArrivee_%s" % id
	ombre.mesh = disque
	var mat: StandardMaterial3D = StandardMaterial3D.new()
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.albedo_color = Color(NUIT, 0.0)
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	ombre.material_override = mat
	ombre.position = cible + Vector3(0.0, 0.03, 0.0)
	ombre.scale = Vector3(0.25, 1.0, 0.25)
	ombre.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(ombre)
	var t: Tween = create_tween().set_parallel(true)
	t.tween_property(ombre, "scale", Vector3.ONE, DUREE_CHUTE).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)
	t.tween_property(mat, "albedo_color:a", 0.5, DUREE_CHUTE)
	t.chain().tween_callback(ombre.queue_free)


## Couronne de poussière au ras du plancher, sous le choc.
func _creer_poussiere(ici: Vector3) -> void:
	var poussiere: CPUParticles3D = CPUParticles3D.new()
	poussiere.name = "PoussiereArrivee"
	poussiere.amount = 14
	poussiere.lifetime = 0.55
	poussiere.one_shot = true
	poussiere.explosiveness = 1.0
	poussiere.emission_shape = CPUParticles3D.EMISSION_SHAPE_RING
	poussiere.emission_ring_axis = Vector3.UP
	poussiere.emission_ring_radius = 0.55
	poussiere.emission_ring_inner_radius = 0.45
	poussiere.emission_ring_height = 0.02
	poussiere.direction = Vector3.UP
	poussiere.spread = 60.0
	poussiere.initial_velocity_min = 0.5
	poussiere.initial_velocity_max = 1.1
	poussiere.radial_accel_min = 2.0
	poussiere.radial_accel_max = 3.5
	poussiere.gravity = Vector3(0.0, -1.6, 0.0)
	poussiere.scale_amount_min = 0.6
	poussiere.scale_amount_max = 1.1
	var fonte: Curve = Curve.new()
	fonte.add_point(Vector2(0.0, 0.7))
	fonte.add_point(Vector2(0.25, 1.0))
	fonte.add_point(Vector2(1.0, 0.0))
	poussiere.scale_amount_curve = fonte
	var grain: SphereMesh = SphereMesh.new()
	grain.radius = 0.12
	grain.height = 0.24
	grain.radial_segments = 8
	grain.rings = 4
	grain.material = OutilsMesh.toon(LAMPE, false)
	poussiere.mesh = grain
	poussiere.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	poussiere.position = ici + Vector3(0.0, 0.10, 0.0)
	add_child(poussiere)
	poussiere.emitting = true
	get_tree().create_timer(1.0).timeout.connect(poussiere.queue_free)


func afficher_phase(phase: String) -> void:
	_generation_phase += 1
	var generation: int = _generation_phase
	if phase == "lobby":
		visible = true
		camera.current = true
		afficher_plateau.emit()
		return
	await get_tree().create_timer(0.22).timeout
	if generation != _generation_phase:
		return
	visible = false
	afficher_plateau.emit()


func _programmer_clin_oeil() -> void:
	if _timer_oeil == null:
		_timer_oeil = Timer.new()
		_timer_oeil.one_shot = true
		_timer_oeil.timeout.connect(_clin_oeil_repos)
		add_child(_timer_oeil)
	_timer_oeil.start(_rng.randf_range(4.0, 9.0))


func _clin_oeil_repos() -> void:
	if visible:
		decor.cligner()
	_programmer_clin_oeil()
