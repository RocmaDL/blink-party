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
var navette_ouverte: int = 0
var case_blink: String = ""
var joueurs: Array = []             # [{id, pseudo, astre, couleur_nom, couleur, blinks, pieces}]
var pions: Dictionary = {}          # id -> Pion
var actif_id: String = ""

var _racine_pions: Node3D
var _sur_case: Dictionary = {}      # case_id -> Array[String]
var _marqueur_blink: Node3D
var _anneaux_blink: Dictionary = {}
var _yaw_derniere_case: float = 0.0


func _ready() -> void:
	var t0: int = Time.get_ticks_msec()
	for arg: String in OS.get_cmdline_user_args():
		if arg == "--basse":
			qualite_haute = false
	OutilsMesh.contours_actifs = qualite_haute
	donnees = DonneesPlateau.charger(CHEMIN_PLATEAU)
	_environnement()
	terrain = Terrain.new()
	terrain.name = "Terrain"
	add_child(terrain)
	terrain.construire(donnees)
	_construire_cases()
	chemins = Chemins.new()
	chemins.name = "Chemins"
	add_child(chemins)
	chemins.construire(donnees)
	navettes = Navettes.new()
	navettes.name = "Navettes"
	add_child(navettes)
	navettes.construire(donnees)
	for q: String in QUARTIERS.keys():
		var inst: Quartier = (QUARTIERS[q] as PackedScene).instantiate() as Quartier
		inst.name = q.capitalize()
		add_child(inst)
		inst.construire(q, donnees, terrain)
		quartiers[q] = inst
	var lointain: DecorLointain = DecorLointain.new()
	lointain.name = "Lointain"
	add_child(lointain)
	lointain.construire(donnees.centre(), _rng_decor())
	_construire_blink()
	fleches = FlechesEmbranchement.new()
	fleches.name = "Fleches"
	add_child(fleches)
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
	_demarrer_partie()
	print("[plateau] construit en %d ms, %d noeuds" % [Time.get_ticks_msec() - t0, get_tree().get_node_count()])
	construit.emit()


var partie: Partie
var demo: DemoPartie


## Branche la partie : pont (page Next), démo autonome (`--demo`, `--video`, `--video-station`) ou simple vue.
func _demarrer_partie() -> void:
	partie = Partie.new()
	partie.name = "Partie"
	add_child(partie)
	partie.demarrer(self)
	var args: PackedStringArray = OS.get_cmdline_user_args()
	if args.has("--sans-partie"):
		return
	if args.has("--pont") or (OS.has_feature("web") and Pont.actif):
		partie.brancher_pont()
		if not args.has("--pont"):
			get_tree().create_timer(2.5).timeout.connect(_secours_demo)
		return
	_lancer_demo(args)


func _secours_demo() -> void:
	if not Pont.a_recu_etat and demo == null:
		_lancer_demo(PackedStringArray())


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
			demo.etape = "deplacement"
		demo.publier_etat()
		return
	if args.has("--video"):
		demo.scenario_video()
	elif args.has("--video-station"):
		demo.scenario_station()
	else:
		demo.boucle()


func _rng_decor() -> RandomNumberGenerator:
	var r: RandomNumberGenerator = RandomNumberGenerator.new()
	r.seed = 20261219
	return r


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
	soleil.directional_shadow_max_distance = 48.0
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
		add_child(a)
		_anneaux_blink[cid] = a
	_marqueur_blink = Node3D.new()
	_marqueur_blink.name = "Blink"
	_marqueur_blink.visible = false
	add_child(_marqueur_blink)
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
