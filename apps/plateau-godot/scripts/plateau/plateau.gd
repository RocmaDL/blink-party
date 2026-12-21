class_name Plateau
extends Node3D
## Scène principale : le plateau de 64 cases (quatre quartiers, trois navettes), les pions,
## le dé, la caméra et l’interface. Cette classe construit et expose la vue ; les animations
## d’événements sont dans `AnimateurPlateau`, l’état dans `EtatPlateau`.

signal construit

const CHEMIN_PLATEAU: String = "res://donnees/potager-saturne.json"
const SCENE_CASE: PackedScene = preload("res://scenes/plateau/CasePlateau.tscn")
const SCENE_PION: PackedScene = preload("res://scenes/pion/Pion.tscn")
const SCENE_DE: PackedScene = preload("res://scenes/de/De3D.tscn")
const SCENE_INTERFACE: PackedScene = preload("res://scenes/interface/Interface.tscn")
const SCENE_QUAI: PackedScene = preload("res://scenes/lobby/Quai.tscn")
const QuaiSceneScript = preload("res://scripts/lobby/quai.gd")
const QUARTIERS: Dictionary = {
	"potager": preload("res://scenes/quartiers/Potager.tscn"),
	"observatoire": preload("res://scenes/quartiers/Observatoire.tscn"),
	"port": preload("res://scenes/quartiers/Port.tscn"),
	"verger": preload("res://scenes/quartiers/Verger.tscn"),
}
## Angle de caméra par quartier (la caméra est à l’intérieur de la boucle).
const YAW_QUARTIER: Dictionary = {"potager": 0.0, "observatoire": -90.0, "port": 180.0, "verger": 90.0}
## Angles propres à certaines cases : au coin de départ, la pente du Verger (P39 est 4 m plus haut)
## cacherait la case et le pion si la caméra regardait depuis l’intérieur de la boucle.
const YAW_CASE: Dictionary = {"P00": 48.0, "P01": 24.0}
const HAUT_CASE: float = 0.25
## Largeur de l’œil du Blink en mètres (un pion fait environ 1 m).
const LARGEUR_OEIL: float = 1.35
const COULEURS_JOUEUR: Dictionary = {
	"tomate": Color("FF3D2E"), "ciel": Color("7AB4FF"), "pomme": Color("C8F290"), "lilas": Color("9670FF"),
	"mandarine": Color("FFA114"), "lagon": Color("3FE6E6"), "rose": Color("F7699F"), "lune": Color("F4F1E4"),
}

var donnees: DonneesPlateau
var terrain: Terrain
var chemins: Chemins
var navettes: Navettes
var fleches: FlechesEmbranchement
var quartiers: Dictionary = {}      # nom -> Quartier
var cases: Dictionary = {}          # id -> CasePlateau
var camera: CameraSuivi
var soleil: DirectionalLight3D
var interface: Interface
var de: De3D
var qualite_haute: bool = true
## Vrai : le quai d’abord, le plateau construit ensuite en tâche de fond (mode du pont ; les tests le fixent).
var progressif: bool = false
## Vrai quand le plateau (terrain, cases, quartiers…) est entièrement construit.
var complet: bool = false
var navette_ouverte: int = 0
var case_blink: String = ""
var joueurs: Array = []             # [{id, pseudo, astre, couleur_nom, couleur, blinks, pieces}]
var pions: Dictionary = {}          # id -> Pion
var actif_id: String = ""

var _racine_pions: Node3D
var quai: QuaiSceneScript
var _environnement_plateau: Environment
var _sur_case: Dictionary = {}      # case_id -> Array[String]
var _marqueur_blink: Node3D
var _anneaux_blink: Dictionary = {}
var _yaw_derniere_case: float = 0.0
var _racine_decor: Node3D
var _chrono: bool = false
var _t_chrono: int = 0


## Chronométrage (option `--chrono`) : durée depuis la mesure précédente.
func _tc(etape: String) -> void:
	if not _chrono:
		return
	var t: int = Time.get_ticks_msec()
	if _t_chrono == 0:
		_t_chrono = t
	print("[chrono] %-22s %5d ms  (lisses cumulées %d ms)" % [etape, t - _t_chrono, OutilsMesh.ms_lisse])
	_t_chrono = Time.get_ticks_msec()


func _ready() -> void:
	var t0: int = Time.get_ticks_msec()
	_t_chrono = t0
	var args: PackedStringArray = OS.get_cmdline_user_args()
	_chrono = args.has("--chrono")
	if args.has("--basse"):
		qualite_haute = false
	OutilsMesh.contours_actifs = qualite_haute
	progressif = progressif or _mode_pont(args)
	Tranches.synchrone = not progressif
	Tranches.commencer()
	donnees = DonneesPlateau.charger(CHEMIN_PLATEAU)
	_tc("donnees")
	_environnement()
	_tc("environnement")
	# Ce qui sert dès le lobby (interface, pions, caméra, quai) se construit tout de suite ;
	# le plateau lui-même (`_construire_plateau`) vient après, par tranches, tant que le quai est seul visible.
	_racine_decor = Node3D.new()
	_racine_decor.name = "Decor"
	add_child(_racine_decor)
	interface = SCENE_INTERFACE.instantiate() as Interface
	add_child(interface)
	de = SCENE_DE.instantiate() as De3D
	add_child(de)
	_racine_pions = Node3D.new()
	_racine_pions.name = "Pions"
	add_child(_racine_pions)
	camera = CameraSuivi.new()
	camera.name = "Camera"
	add_child(camera)
	camera.current = true
	_vue_initiale()
	_tc("interface+de+camera")
	_construire_quai()
	_tc("quai")
	if progressif:
		quai.visible = true
		_montrer_plateau(false)
		_demarrer_partie()
		_tc("partie")
		_construire_apres_quai()
		return
	await _construire_plateau()
	_demarrer_partie()
	print("[plateau] construit en %d ms, %d noeuds" % [Time.get_ticks_msec() - t0, get_tree().get_node_count()])


## Vrai quand la page Next pilote le plateau : le quai s’affiche d’abord, le plateau se construit ensuite.
func _mode_pont(args: PackedStringArray) -> bool:
	if args.has("--sans-partie"):
		return false
	return args.has("--pont") or args.has("--demo-lobby") or args.has("--demo-lobby-8") \
			or (OS.has_feature("web") and Pont.actif)


## Construit tout ce qui ne sert qu’à la partie : terrain, cases, chemins, navettes, quartiers, décor
## lointain, Blink, flèches. Coroutine : voir `Tranches` (en mode synchrone, elle ne suspend jamais).
func _construire_plateau() -> void:
	var t0: int = Time.get_ticks_msec()
	terrain = Terrain.new()
	terrain.name = "Terrain"
	_racine_decor.add_child(terrain)
	await terrain.construire(donnees)
	_tc("terrain")
	await _construire_cases()
	_tc("cases")
	chemins = Chemins.new()
	chemins.name = "Chemins"
	_racine_decor.add_child(chemins)
	await chemins.construire(donnees)
	_tc("chemins")
	navettes = Navettes.new()
	navettes.name = "Navettes"
	_racine_decor.add_child(navettes)
	await navettes.construire(donnees)
	_tc("navettes")
	for q: String in QUARTIERS.keys():
		var inst: Quartier = (QUARTIERS[q] as PackedScene).instantiate() as Quartier
		inst.name = q.capitalize()
		_racine_decor.add_child(inst)
		await inst.construire(q, donnees, terrain)
		quartiers[q] = inst
		_tc("quartier " + q)
	var lointain: DecorLointain = DecorLointain.new()
	lointain.name = "Lointain"
	_racine_decor.add_child(lointain)
	await lointain.construire(donnees.centre(), _rng_decor())
	_tc("lointain")
	_construire_blink()
	_tc("blink")
	fleches = FlechesEmbranchement.new()
	fleches.name = "Fleches"
	_racine_decor.add_child(fleches)
	if not _a_arg("--sans-degagement"):
		camera.volumes = volumes_camera()
	complet = true
	if _chrono:
		print("[chrono] plateau complet en %d ms, tranche la plus longue %.1f ms, %d noeuds" % [
				Time.get_ticks_msec() - t0, float(Tranches.plus_longue_us) / 1000.0, get_tree().get_node_count()])
	construit.emit()


## Laisse le quai se dessiner (et le message `pret` partir), puis construit le plateau par tranches.
func _construire_apres_quai() -> void:
	for _i: int in range(4):
		if Tranches.synchrone:
			break
		await get_tree().process_frame
	if not Tranches.synchrone:
		await Prechauffage.lancer(_racine_decor, camera)
		_tc("prechauffage")
	Tranches.commencer()
	await _construire_plateau()


## Au lancement de la partie : le reste du plateau se construit d’un trait (l’écran est noir),
## sans attendre les images. `construit` signale la fin.
func terminer_construction() -> void:
	if not complet:
		Tranches.synchrone = true


var partie: Partie
var demo: DemoPartie


## Branche la partie : pont (page Next), démo autonome (`--demo`, `--video`, `--video-station`) ou simple vue.
func _demarrer_partie() -> void:
	partie = Partie.new()
	partie.name = "Partie"
	add_child(partie)
	partie.demarrer(self)
	var args: PackedStringArray = OS.get_cmdline_user_args()
	if args.has("--demo-lobby"):
		partie.brancher_pont()
		_demo_lobby.call_deferred()
		return
	if args.has("--demo-lobby-8"):
		partie.brancher_pont()
		_demo_lobby_8.call_deferred()
		return
	if args.has("--sans-partie"):
		return
	if progressif or args.has("--pont") or (OS.has_feature("web") and Pont.actif):
		partie.brancher_pont()
		if not args.has("--pont"):
			get_tree().create_timer(2.5).timeout.connect(_secours_demo)
		return
	_lancer_demo(args)


func _secours_demo() -> void:
	if Pont.a_recu_etat or demo != null:
		return
	if not complet:
		terminer_construction()
		await construit
	_lancer_demo(PackedStringArray())


func _construire_quai() -> void:
	quai = SCENE_QUAI.instantiate() as QuaiSceneScript
	quai.name = "Quai"
	quai.qualite_haute = qualite_haute
	quai.visible = false
	add_child(quai)
	quai.afficher_plateau.connect(_sur_affichage_quai)


func _sur_affichage_quai() -> void:
	if not quai.visible and not complet:
		terminer_construction()    # le quai est masqué : la fin du plateau se construit dans le noir
		await construit
	_montrer_plateau(not quai.visible)


## Bascule entre le quai (lobby) et le plateau : visibilité, caméra, fond.
func _montrer_plateau(montrer_plateau: bool) -> void:
	for enfant: Node in get_children():
		if enfant is Node3D and enfant != quai:
			(enfant as Node3D).visible = montrer_plateau
		elif enfant is CanvasLayer:
			(enfant as CanvasLayer).visible = montrer_plateau
	quai.camera.current = not montrer_plateau
	camera.current = montrer_plateau
	if _environnement_plateau != null:
		_environnement_plateau.background_mode = Environment.BG_SKY if montrer_plateau else Environment.BG_COLOR
		_environnement_plateau.background_color = Color("14206E")


func appliquer_qualite_basse() -> void:
	qualite_haute = false
	OutilsMesh.contours_actifs = false
	if quai != null:
		quai.qualite_haute = false
	for noeud: Node in find_children("*", "MeshInstance3D", true, false):
		var mesh: MeshInstance3D = noeud as MeshInstance3D
		OutilsMesh.retirer_contour(mesh)
		mesh.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	for noeud: Node in find_children("*", "Light3D", true, false):
		(noeud as Light3D).shadow_enabled = false


func _lancer_demo(args: PackedStringArray) -> void:
	demo = DemoPartie.new()
	demo.name = "Demo"
	add_child(demo)
	partie.envoyer_fini = false
	var nb: int = int(_arg_valeur("--joueurs", "6"))
	demo.demarrer(partie, nb)
	if args.has("--fixe"):
		var act: String = _arg_valeur("--actif", "")
		if act != "":
			demo.actif = act
			demo.etape = _arg_valeur("--etape", "deplacement")    # ex. --etape=station
			var sur: String = _arg_valeur("--case", "")           # ex. --case=P24 : pose le joueur actif
			if sur != "":
				demo.joueur(act)["position"] = sur
		demo.publier_etat()
		if _a_arg("--navette"):
			demo.navette = int(_arg_valeur("--navette", "1"))
		if _a_arg("--surveille"):
			var m2: PackedStringArray = _arg_valeur("--surveille", "").split(":")
			var sv: BalayageCamera = BalayageCamera.new()
			add_child(sv)
			sv.surveiller(self, m2[0], float(m2[1]))
		if _a_arg("--balayage"):
			var morceaux: PackedStringArray = _arg_valeur("--balayage", "").split(":")
			if morceaux.size() == 2:
				var balayage: BalayageCamera = BalayageCamera.new()
				add_child(balayage)
				var angles: PackedFloat32Array = PackedFloat32Array()
				for a: String in _arg_valeur("--yaws", "").split(",", false):
					angles.append(float(a))
				balayage.balayer(self, morceaux[0], morceaux[1].split(","), angles)
			return
		if args.has("--de"):
			_boucle_de(act)
		elif _a_arg("--marche"):
			_boucle_marche(act, int(_arg_valeur("--marche", "6")))
		return
	if args.has("--visite"):
		demo.scenario_visite()
	elif args.has("--video"):
		demo.scenario_video()
	elif args.has("--video-station"):
		demo.scenario_station()
	else:
		demo.boucle()


## Démonstration du cadrage du dé (option `--fixe --actif=<id> --de`, avec `--video`) : un lancer toutes les 4 s.
func _boucle_de(act: String) -> void:
	demo.actif = act if act != "" else "j1"
	demo.etape = "deplacement"
	demo.publier_etat()
	await demo.attendre(3.0)
	var valeurs: Array = [5, 2, 6]
	var i: int = 0
	while true:
		var v: int = int(valeurs[i % valeurs.size()])
		await demo.lot([demo.ev("de", {"joueurId": demo.actif, "valeurs": [v], "total": v})])
		await demo.attendre(2.0)
		i += 1


## Démonstration d’un trajet (option `--fixe --actif=<id> --case=<id> --marche=<pas>`, avec `--video`) :
## le joueur enchaîne des tours de `pas` cases, pour contrôler la caméra le long du plateau.
func _boucle_marche(act: String, pas: int) -> void:
	await demo.attendre(2.0)
	while true:
		await demo.tour_de(act, pas, _arg_valeur("--routes", "P03").split(","), false)


## Volumes suspendus (cases des navettes, supports, arcs) que la caméra de suivi doit éviter.
func volumes_camera() -> Array[AABB]:
	var res: Array[AABB] = []
	var racines: Array[Node] = [navettes]
	for cid: String in cases.keys():
		if donnees.navette_de_case(cid) != 0:
			racines.append(cases[cid])
	for racine: Node in racines:
		for n: Node in racine.find_children("*", "MeshInstance3D", true, false):
			var m: MeshInstance3D = n as MeshInstance3D
			if m.mesh == null or m.get_aabb().size.y > 6.0:
				continue
			var boite: AABB = m.global_transform * m.get_aabb()
			if boite.size.x + boite.size.z < 0.5:
				continue
			res.append(boite)
	return res


func _rng_decor() -> RandomNumberGenerator:
	var r: RandomNumberGenerator = RandomNumberGenerator.new()
	r.seed = 20261219
	return r


func _environnement() -> void:
	var env: Environment = Environment.new()
	_environnement_plateau = env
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
	soleil.directional_shadow_max_distance = 48.0
	soleil.directional_shadow_mode = DirectionalLight3D.SHADOW_ORTHOGONAL
	add_child(soleil)


func _demo_lobby() -> void:
	var joueurs: Array[Dictionary] = []
	_envoyer_etat_demo_lobby(joueurs, "lobby")
	await get_tree().create_timer(1.0).timeout
	joueurs.append(_joueur_demo_lobby("j1", "Mina", "anneau", "tomate"))
	_envoyer_etat_demo_lobby(joueurs, "lobby", "j1")
	await get_tree().create_timer(1.3).timeout
	joueurs.append(_joueur_demo_lobby("j2", "Basile", "croissant", "ciel"))
	_envoyer_etat_demo_lobby(joueurs, "lobby", "j1")
	await get_tree().create_timer(0.6).timeout
	joueurs.append(_joueur_demo_lobby("j3", "Lou", "comete", "pomme"))
	_envoyer_etat_demo_lobby(joueurs, "lobby", "j1")
	await get_tree().create_timer(1.7).timeout
	joueurs.append(_joueur_demo_lobby("j4", "Nour", "caillou", "lilas"))
	_envoyer_etat_demo_lobby(joueurs, "lobby", "j1")
	await get_tree().create_timer(1.5).timeout
	joueurs.append(_joueur_demo_lobby("j5", "Raphaël", "soleil", "mandarine"))
	_envoyer_etat_demo_lobby(joueurs, "lobby", "j1")
	await get_tree().create_timer(1.3).timeout
	joueurs.append(_joueur_demo_lobby("j6", "Camille", "nuage", "lagon"))
	_envoyer_etat_demo_lobby(joueurs, "lobby", "j1")
	await get_tree().create_timer(1.6).timeout
	joueurs[2]["connecte"] = false
	_envoyer_etat_demo_lobby(joueurs, "lobby", "j1")
	await get_tree().create_timer(1.5).timeout
	joueurs.remove_at(4)
	_envoyer_etat_demo_lobby(joueurs, "lobby", "j1")
	await get_tree().create_timer(1.5).timeout
	_envoyer_etat_demo_lobby(joueurs, "ordre_passage", "j1")


## Pire cas du quai : huit joueurs aux pseudos de douze caractères, puis un changement de profil et un joueur en orbite.
func _demo_lobby_8() -> void:
	var joueurs: Array[Dictionary] = []
	_envoyer_etat_demo_lobby(joueurs, "lobby")
	await get_tree().create_timer(1.0).timeout
	var profils: Array[Array] = [
		["j1", "Marie-Louise", "anneau", "tomate"], ["j2", "Maximilienne", "croissant", "ciel"],
		["j3", "Pierre-Alain", "comete", "pomme"], ["j4", "Marie-Hélène", "caillou", "lilas"],
		["j5", "Christophine", "soleil", "mandarine"], ["j6", "Jean-Charles", "nuage", "lagon"],
		["j7", "Marie-Claire", "satellite", "rose"],
	]
	for profil: Array in profils:
		joueurs.append(_joueur_demo_lobby(str(profil[0]), str(profil[1]), str(profil[2]), str(profil[3])))
		_envoyer_etat_demo_lobby(joueurs, "lobby", "j1")
		await get_tree().create_timer(0.5).timeout
	await get_tree().create_timer(5.0).timeout
	joueurs.append(_joueur_demo_lobby("j8", "Guillaumette", "fusee", "lune"))
	_envoyer_etat_demo_lobby(joueurs, "lobby", "j1")
	await get_tree().create_timer(3.0).timeout
	joueurs[2]["astre"] = "soleil"
	joueurs[2]["couleur"] = "rose"
	joueurs[2]["pseudo"] = "Pierre-Alain2"
	_envoyer_etat_demo_lobby(joueurs, "lobby", "j1")
	await get_tree().create_timer(2.5).timeout
	joueurs[4]["connecte"] = false
	_envoyer_etat_demo_lobby(joueurs, "lobby", "j1")
	await get_tree().create_timer(4.0).timeout
	_envoyer_etat_demo_lobby(joueurs, "ordre_passage", "j1")


func _joueur_demo_lobby(id: String, pseudo: String, astre: String, couleur: String) -> Dictionary:
	return {"id": id, "pseudo": pseudo, "astre": astre, "couleur": couleur, "connecte": true, "estBot": false, "position": null}


func _envoyer_etat_demo_lobby(joueurs: Array[Dictionary], phase: String, capitaine_id: String = "") -> void:
	Pont.simuler_message(JSON.stringify({
		"type": "etat",
		"version": Pont.VERSION,
		"donnees": {"phase": phase, "capitaineId": capitaine_id, "joueurs": joueurs},
	}))


func _construire_cases() -> void:
	var racine: Node3D = Node3D.new()
	racine.name = "Cases"
	_racine_decor.add_child(racine)
	for cid: String in donnees.ordre_ids:
		await Tranches.ceder(self)
		var c: CasePlateau = SCENE_CASE.instantiate() as CasePlateau
		c.name = cid
		racine.add_child(c)
		var suspendue: bool = donnees.navette_de_case(cid) != 0
		c.configurer(donnees.type_case(cid), 0.35 if suspendue else 1.2)
		c.position = donnees.position_case(cid)
		cases[cid] = c


func _construire_blink() -> void:
	for cid: String in donnees.emplacements_blink:
		var tor: TorusMesh = TorusMesh.new()
		tor.inner_radius = 1.2
		tor.outer_radius = 1.3
		tor.rings = 40
		tor.ring_segments = 6
		var a: MeshInstance3D = MeshInstance3D.new()
		a.mesh = tor
		var m: StandardMaterial3D = StandardMaterial3D.new()
		m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		m.albedo_color = Color("FFD23F")
		a.material_override = m
		a.scale = Vector3(1, 0.3, 1)
		a.position = donnees.position_case(cid) + Vector3(0, 0.27, 0)
		a.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		_racine_decor.add_child(a)
		_anneaux_blink[cid] = a
	_marqueur_blink = Node3D.new()
	_marqueur_blink.name = "Blink"
	_marqueur_blink.visible = false
	_racine_decor.add_child(_marqueur_blink)
	var oeil: Sprite3D = Sprite3D.new()
	oeil.texture = load("res://assets/pictos/blink-ouvert.svg")
	oeil.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	oeil.pixel_size = LARGEUR_OEIL / maxf(float(oeil.texture.get_width()), 1.0)
	oeil.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
	oeil.shaded = false
	oeil.no_depth_test = true
	oeil.render_priority = 3
	oeil.position = Vector3(0, 2.2, 0)
	oeil.name = "Oeil"
	_marqueur_blink.add_child(oeil)
	var faisceau: CylinderMesh = CylinderMesh.new()
	faisceau.top_radius = 0.18
	faisceau.bottom_radius = 0.95
	faisceau.height = 2.0
	faisceau.radial_segments = 24
	var f: MeshInstance3D = MeshInstance3D.new()
	f.mesh = faisceau
	var mf: StandardMaterial3D = StandardMaterial3D.new()
	mf.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mf.albedo_color = Color(1.0, 0.82, 0.25, 0.28)
	mf.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	f.material_override = mf
	f.position = Vector3(0, 1.3, 0)
	f.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	_marqueur_blink.add_child(f)
	var t: Tween = create_tween().set_loops()
	t.tween_property(oeil, "position:y", 2.4, 0.8).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN_OUT)
	t.tween_property(oeil, "position:y", 2.05, 0.8).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN_OUT)


func _vue_initiale() -> void:
	var vue: String = "suivi"
	var cible_id: String = "P03"
	for arg: String in OS.get_cmdline_user_args():
		if arg.begins_with("--vue="):
			vue = arg.trim_prefix("--vue=")
		elif arg.begins_with("--cible="):
			cible_id = arg.trim_prefix("--cible=")
		elif arg.begins_with("--yaw="):
			camera.regler_yaw(float(arg.trim_prefix("--yaw=")))
	if vue == "ensemble":
		camera.yaw_deg = 0.0
		camera.regler_yaw(float(_arg_valeur("--yaw", "0")))
		camera.ensemble(donnees.centre())
	else:
		var cible: Node3D = Node3D.new()
		cible.position = donnees.position_case(cible_id)
		add_child(cible)
		if not _a_arg("--yaw"):
			camera.regler_yaw(yaw_pour_case(cible_id))
		camera.suivre(cible)
	camera.snap()
	if _a_arg("--mesure"):
		call_deferred("_mesurer_cases")


func _a_arg(prefixe: String) -> bool:
	for arg: String in OS.get_cmdline_user_args():
		if arg == prefixe or arg.begins_with(prefixe + "="):
			return true
	return false


func _arg_valeur(prefixe: String, defaut: String) -> String:
	for arg: String in OS.get_cmdline_user_args():
		if arg.begins_with(prefixe + "="):
			return arg.trim_prefix(prefixe + "=")
	return defaut


## Diamètre apparent des cases (px) en 1080p, pour le critère de lisibilité (≥ 120 px).
func _mesurer_cases() -> void:
	await get_tree().create_timer(2.5).timeout
	for jid: String in pions.keys():
		var pn: Pion = pions[jid]
		print("[mesure] pion %s sur %s pos=%s visible=%s echelle=%.2f ecran=%s" % [jid, pn.case_id, str(pn.position), str(pn.visible), pn.scale.x, str(camera.unproject_position(pn.global_position))])
	var cible: String = _arg_valeur("--cible", "P03")
	var voisins: Array[String] = [cible]
	for s: String in donnees.suivants(cible):
		voisins.append(s)
	for cid: String in voisins:
		var pc: Vector3 = donnees.position_case(cid) + Vector3(0, 0.25, 0)
		var dir: Vector3 = Vector3(cos(deg_to_rad(camera.yaw_courant_deg())), 0, -sin(deg_to_rad(camera.yaw_courant_deg())))
		var a: Vector2 = camera.unproject_position(pc - dir)
		var b: Vector2 = camera.unproject_position(pc + dir)
		print("[mesure] %s diametre horizontal = %.0f px (ecran %s)" % [cid, a.distance_to(b), str(camera.unproject_position(pc))])


# ---------------------------------------------------------------- API de la vue

func yaw_pour_case(case_id: String) -> float:
	if not donnees.a_case(case_id):
		return _yaw_derniere_case
	if donnees.navette_de_case(case_id) != 0:
		return _yaw_derniere_case      # sur une navette : on garde l’angle du départ
	var q: String = donnees.quartier(case_id)
	_yaw_derniere_case = float(YAW_CASE.get(case_id, YAW_QUARTIER.get(q, 0.0)))
	return _yaw_derniere_case


func afficher_navette_ouverte(numero: int) -> void:
	navette_ouverte = numero
	navettes.afficher_ouverte(numero)


func placer_blink(case_id: String) -> void:
	case_blink = case_id
	if not donnees.a_case(case_id):
		_marqueur_blink.visible = false
		return
	_marqueur_blink.visible = true
	_marqueur_blink.position = donnees.position_case(case_id) + Vector3(0, HAUT_CASE, 0)
	for cid: String in _anneaux_blink.keys():
		(_anneaux_blink[cid] as MeshInstance3D).visible = cid != case_id


func position_blink() -> Vector3:
	return _marqueur_blink.position


func marqueur_blink() -> Node3D:
	return _marqueur_blink


func montrer_choix_route(case_id: String, directions: PackedStringArray) -> void:
	var pts: Array[Vector3] = []
	for d: String in directions:
		if donnees.a_case(d):
			pts.append(donnees.position_case(d) + Vector3(0, HAUT_CASE, 0))
	fleches.montrer(pts)
	if not donnees.a_case(case_id):
		return


func cacher_choix_route() -> void:
	fleches.cacher()


# ---------------------------------------------------------------- pions

func creer_joueurs(liste: Array) -> void:
	for p: Pion in pions.values():
		p.queue_free()
	pions.clear()
	_sur_case.clear()
	joueurs = []
	for j: Dictionary in liste:
		var nom_couleur: String = str(j.get("couleur", j.get("couleur_nom", "tomate")))
		var c: Dictionary = {
			"id": str(j["id"]), "pseudo": str(j.get("pseudo", "?")), "astre": str(j.get("astre", "anneau")),
			"couleur_nom": nom_couleur, "couleur": COULEURS_JOUEUR.get(nom_couleur, Color.WHITE),
			"blinks": int(j.get("blinks", 0)), "pieces": int(j.get("pieces", 0)),
		}
		joueurs.append(c)
		var p: Pion = SCENE_PION.instantiate() as Pion
		_racine_pions.add_child(p)
		p.configurer(c["astre"], c["couleur"])
		p.pseudo = c["pseudo"]
		p.identifiant = c["id"]
		p.hauteur = 1.5
		pions[c["id"]] = p
	interface.cartes.vider()
	interface.cartes.afficher(joueurs, "")


func joueur(id: String) -> Dictionary:
	for j: Dictionary in joueurs:
		if str(j["id"]) == id:
			return j
	return {}


func poser_sur_case(id: String, case_id: String) -> void:
	var p: Pion = pions[id]
	retirer_de_case(id)
	p.case_id = case_id
	if not _sur_case.has(case_id):
		_sur_case[case_id] = []
	(_sur_case[case_id] as Array).append(id)


func retirer_de_case(id: String) -> void:
	var p: Pion = pions[id]
	if _sur_case.has(p.case_id):
		(_sur_case[p.case_id] as Array).erase(id)


func ids_sur_case(case_id: String) -> Array:
	return (_sur_case.get(case_id, []) as Array).duplicate()


func position_pion_sur_case(id: String) -> Vector3:
	var p: Pion = pions[id]
	var liste: Array = _sur_case.get(p.case_id, [])
	var ordre: Array = _ordre_slots(liste)
	return _slot(p.case_id, ordre.size(), maxi(ordre.find(id), 0))["pos"]


func _ordre_slots(liste: Array) -> Array:
	var ordre: Array = liste.duplicate()
	if actif_id != "" and ordre.has(actif_id):
		ordre.erase(actif_id)
		ordre.push_front(actif_id)   # le pion actif reste devant
	return ordre


## Rosace : le pion actif devant et plus grand, les autres en arc derrière lui.
func _slot(case_id: String, n: int, index: int) -> Dictionary:
	var centre: Vector3 = donnees.position_case(case_id) + Vector3(0, HAUT_CASE, 0)
	if n <= 1:
		return {"pos": centre, "echelle": 1.25}
	var yaw: float = deg_to_rad(camera.yaw_courant_deg()) if camera != null else 0.0
	var droite: Vector3 = Vector3(cos(yaw), 0, -sin(yaw))
	var vers_cam: Vector3 = Vector3(sin(yaw), 0, cos(yaw))
	if n == 2:
		var s: float = -1.0 if index == 0 else 1.0
		return {"pos": centre + droite * s * 0.52 + vers_cam * (0.12 if index == 0 else -0.12), "echelle": 1.05}
	if index == 0:
		return {"pos": centre + vers_cam * 0.6, "echelle": 1.15}
	var autres: int = n - 1
	var etendue: float = deg_to_rad(minf(34.0 + 10.0 * autres, 86.0))
	var a: float = 0.0 if autres == 1 else lerpf(-etendue, etendue, float(index - 1) / float(autres - 1))
	var rayon: float = 0.98 + 0.03 * autres
	var echelle: float = clampf(0.78 - 0.03 * autres, 0.56, 0.74)
	var dec: Vector3 = droite * sin(a) * rayon - vers_cam * cos(a) * rayon * 0.78
	return {"pos": centre + dec, "echelle": echelle}


func replacer_toutes(animer: bool) -> void:
	for case_id: String in _sur_case.keys():
		var liste: Array = _sur_case[case_id]
		var ordre: Array = _ordre_slots(liste)
		for i: int in range(ordre.size()):
			var s: Dictionary = _slot(case_id, ordre.size(), i)
			var p: Pion = pions[ordre[i]]
			p.decalage_etiquette = 0.55 if ordre.size() >= 3 else 0.0
			if animer:
				p.glisser_vers(s["pos"], s["echelle"])
			else:
				p.position = s["pos"]
				p.regler_echelle(s["echelle"])


## Désigne le joueur actif : caméra, angle selon le quartier, carte mise en avant.
func suivre_joueur(id: String) -> void:
	actif_id = id
	if not pions.has(id):
		return
	var p: Pion = pions[id]
	camera.regler_yaw(yaw_pour_case(p.case_id))
	camera.suivre(p)


## Survol de début de manche : la caméra traverse les quatre quartiers puis le Blink.
func survoler_quartiers(duree: float) -> void:
	var pts: Array[Vector3] = []
	var yaws: Array[float] = []
	for q: String in ["potager", "observatoire", "port", "verger"]:
		var somme: Vector3 = Vector3.ZERO
		var n: int = 0
		for cid: String in donnees.ordre_ids:
			if donnees.quartier(cid) == q and donnees.navette_de_case(cid) == 0:
				somme += donnees.position_case(cid)
				n += 1
		pts.append(somme / maxf(n, 1))
		yaws.append(float(YAW_QUARTIER[q]))
	if case_blink != "" and donnees.a_case(case_blink):
		pts.append(donnees.position_case(case_blink))
		yaws.append(yaw_pour_case(case_blink))
	camera.survoler(pts, duree, yaws, 30.0, 48.0)


func cacher_titre_si_besoin() -> void:
	interface.cacher_titre_scene()
