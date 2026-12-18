class_name Maquette
extends Node3D
## Maquette du plateau : assemble le Potager (20 cases), la lumière, le ciel et la caméra.
## Les pions, le dé et l’interface sont ajoutés par `demo.gd` (A2) et le pont (A3).

const CHEMIN_PLATEAU: String = "res://donnees/maquette-potager.json"
const SCENE_CASE: PackedScene = preload("res://scenes/plateau/CasePlateau.tscn")

var donnees: DonneesPlateau
var cases: Dictionary = {}          # id -> CasePlateau
var camera: CameraSuivi
var decor: DecorPotager
var soleil: DirectionalLight3D
var qualite_haute: bool = true
var demo: Demo


func _ready() -> void:
	for arg: String in OS.get_cmdline_user_args():
		if arg == "--basse":
			qualite_haute = false
	OutilsMesh.contours_actifs = qualite_haute
	donnees = DonneesPlateau.charger(CHEMIN_PLATEAU)
	_environnement()
	_construire_cases()
	decor = DecorPotager.new()
	decor.name = "Decor"
	add_child(decor)
	decor.construire(donnees)
	camera = CameraSuivi.new()
	camera.name = "Camera"
	add_child(camera)
	camera.current = true
	_vue_initiale()
	if OS.get_cmdline_user_args().has("--galerie"):
		_galerie()
		return
	if not OS.get_cmdline_user_args().has("--sans-demo"):
		demo = Demo.new()
		demo.name = "Demo"
		add_child(demo)
		demo.demarrer(self)
		if OS.has_feature("web") and Pont.actif:
			# piloté par la page Next ; boucle autonome seulement si rien n’arrive en 2,5 s
			demo.piloter_par_pont()
			await get_tree().create_timer(2.5).timeout
			if not Pont.a_recu_etat:
				demo.boucle()
		elif not OS.get_cmdline_user_args().has("--fixe"):
			if OS.get_cmdline_user_args().has("--pont"):
				demo.piloter_par_pont()
			else:
				demo.boucle()


func _vue_initiale() -> void:
	var vue: String = "suivi"
	var cible_id: String = "P3"
	for arg: String in OS.get_cmdline_user_args():
		if arg.begins_with("--vue="):
			vue = arg.trim_prefix("--vue=")
		elif arg.begins_with("--cible="):
			cible_id = arg.trim_prefix("--cible=")
		elif arg.begins_with("--yaw="):
			camera.yaw_deg = float(arg.trim_prefix("--yaw="))
	if vue == "ensemble":
		camera.ensemble(Vector3(0, 0, 0))
	else:
		var cible: Node3D = Node3D.new()
		cible.position = donnees.position_case(cible_id)
		add_child(cible)
		camera.suivre(cible)
	camera.snap()
	if OS.get_cmdline_user_args().has("--mesure"):
		call_deferred("_mesurer_cases")


## Diamètre apparent des cases (px) en 1080p, pour le critère de lisibilité (≥ 120 px).
func _mesurer_cases() -> void:
	await get_tree().process_frame
	var vp: Vector2 = Vector2(1920, 1080)
	for cid: String in ["P2", "P3", "P4", "P5", "P6", "P7", "P8"]:
		var pc: Vector3 = donnees.position_case(cid) + Vector3(0, 0.25, 0)
		var a: Vector2 = camera.unproject_position(pc - Vector3(1, 0, 0))
		var b: Vector2 = camera.unproject_position(pc + Vector3(1, 0, 0))
		print("[mesure] %s diametre horizontal = %.0f px (ecran %s)" % [cid, a.distance_to(b), str(camera.unproject_position(pc))])


func _environnement() -> void:
	var env: Environment = Environment.new()
	var ciel: Sky = Sky.new()
	var mat: ShaderMaterial = ShaderMaterial.new()
	mat.shader = load("res://shaders/ciel.gdshader")
	ciel.sky_material = mat
	env.background_mode = Environment.BG_SKY
	env.sky = ciel
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color("7C86E0")
	env.ambient_light_energy = 0.42
	env.tonemap_mode = Environment.TONE_MAPPER_LINEAR
	var we: WorldEnvironment = WorldEnvironment.new()
	we.environment = env
	add_child(we)

	soleil = DirectionalLight3D.new()
	soleil.name = "Soleil"
	soleil.light_color = Color("FFD9A0")
	soleil.light_energy = 0.5
	soleil.rotation_degrees = Vector3(-46.0, -38.0, 0.0)
	soleil.shadow_enabled = qualite_haute
	soleil.shadow_bias = 0.07
	soleil.shadow_normal_bias = 1.0
	soleil.directional_shadow_max_distance = 42.0
	soleil.directional_shadow_mode = DirectionalLight3D.SHADOW_ORTHOGONAL
	add_child(soleil)


func _construire_cases() -> void:
	var racine: Node3D = Node3D.new()
	racine.name = "Cases"
	add_child(racine)
	for cid: String in donnees.ordre_ids:
		var c: CasePlateau = SCENE_CASE.instantiate() as CasePlateau
		c.name = cid
		racine.add_child(c)
		var pont: bool = bool((donnees.cases[cid] as Dictionary).get("pont", false))
		c.configurer(donnees.type_case(cid), 0.35 if pont else 1.2)
		c.position = donnees.position_case(cid)
		cases[cid] = c


## Galerie des 8 astres alignés devant la caméra (contrôle des silhouettes).
func _galerie() -> void:
	var centre: Vector3 = donnees.position_case("P3")
	var i: int = 0
	for j: Dictionary in Demo.JOUEURS:
		var p: Pion = (load("res://scenes/pion/Pion.tscn") as PackedScene).instantiate() as Pion
		add_child(p)
		p.configurer(str(j["astre"]), j["couleur"])
		p.position = centre + Vector3((i - 3.5) * 1.75, 0.6, 3.2 + (i % 2) * 0.01)
		i += 1
	var cible: Node3D = Node3D.new()
	cible.position = centre + Vector3(0, 0.6, 3.2)
	add_child(cible)
	camera.decalage_regard = Vector3.ZERO
	camera.distance_suivi = 12.5
	camera.suivre(cible)
	camera.snap()
