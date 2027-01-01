class_name Plateau
extends Node3D
## Scène principale : le plateau (place de départ, cases, quartiers, navettes s’il en a), les pions,
## le dé, la caméra et l’interface. Cette classe construit et expose la vue ; les animations
## d’événements sont dans `AnimateurPlateau`, l’état dans `EtatPlateau`.
##
## Quel plateau : celui de la partie (`etat.plateau.id`, voir `changer_plateau`) ; en attendant, `--plateau=<id>` ou le Potager.
## Son habit vient de `ThemePlateau`, ses règles de ses données.

signal construit
## L’ancien plateau vient d’être retiré, la construction du nouveau commence.
signal chantier

## Celui d’une partie neuve, avant que le serveur ne dise le sien (`PLATEAU_PAR_DEFAUT` dans `packages/shared`).
const PLATEAU_PAR_DEFAUT: String = "potager"
const SCENE_CASE: PackedScene = preload("res://scenes/plateau/CasePlateau.tscn")
const SCENE_PION: PackedScene = preload("res://scenes/pion/Pion.tscn")
const SCENE_DE: PackedScene = preload("res://scenes/de/De3D.tscn")
const SCENE_INTERFACE: PackedScene = preload("res://scenes/interface/Interface.tscn")
const SCENE_QUAI: PackedScene = preload("res://scenes/lobby/Quai.tscn")
const QuaiSceneScript = preload("res://scripts/lobby/quai.gd")
const Lumiere = preload("res://scripts/outils/lumiere.gd")
const Occupation = preload("res://scripts/plateau/occupation.gd")
const HAUT_CASE: float = 0.25
## Cadrage du départ : distance pour huit joueurs (au-delà, elle recule), largeur (m) qu’on voit alors dans la zone d’action, largeur
## minimale à cadrer (l’arche), élévation, point regardé par rapport au milieu de la rangée.
const DISTANCE_DEPART: float = 16.5
const LARGEUR_DEPART_MAX: float = 14.6
const LARGEUR_DEPART_MIN: float = 12.5
const LARGEUR_PION: float = 2.0
const ELEVATION_DEPART: float = 38.0
const REGARD_DEPART: Vector3 = Vector3(-0.6, 1.0, 0.0)
## Cadrage d’un quai : distance, et place du point cadré entre la case (0) et le vaisseau (1), selon que le quai est du
## côté de la caméra ou de l’autre côté du chemin. Le vaisseau, le pion et son compteur tiennent dans la zone d’action.
const DISTANCE_QUAI: float = 17.0
const PART_QUAI_DEVANT: float = 0.36
const PART_QUAI_DERRIERE: float = 0.74
## Ouverture d’un tour : assez haut pour voir par-dessus le décor de tous les quartiers sans changer d’angle.
const ELEVATION_PRESENTATION: float = 54.0
const DISTANCE_BLINK: float = 30.0
const COULEURS_JOUEUR: Dictionary = {
	"tomate": Color("FF3D2E"), "ciel": Color("7AB4FF"), "pomme": Color("C8F290"), "lilas": Color("9670FF"),
	"mandarine": Color("FFA114"), "lagon": Color("3FE6E6"), "rose": Color("F7699F"), "lune": Color("F4F1E4"),
	"canard": Color("1F998B"), "caramel": Color("B28668"),
}

## Plateau en place, ou en construction. À fixer avant d’entrer dans l’arbre pour en choisir un autre que celui des options.
var id_plateau: String = ""
var theme: ThemePlateau
## +1 à chaque plateau commencé : ce qui attendait la fin de l’ancien se reconnaît à cela, et s’arrête.
var construction: int = 0
var donnees: DonneesPlateau
var terrain: Terrain
var chemins: Chemins
var navettes: Navettes
var place_depart: PlaceDepart
var fleches: FlechesEmbranchement
var pousses: Pousses
var baches: Baches
var quartiers: Dictionary = {}      # nom -> Quartier
var cases: Dictionary = {}          # id -> CasePlateau
var camera: CameraSuivi
var soleil: DirectionalLight3D
var interface: Interface
var de: De3D
## Vrai : le quai d’abord, le plateau construit ensuite en tâche de fond (mode du pont ; les tests le fixent).
var progressif: bool = false
## Vrai quand le plateau (terrain, cases, quartiers…) est entièrement construit.
var complet: bool = false
var navette_ouverte: int = 0
## Nombre de vaisseaux à quai à chaque tour (réglage `navettes_ouvertes` du serveur).
var navettes_par_tour: int = 2
var case_blink: String = ""
var joueurs: Array = []             # [{id, pseudo, astre, couleur_nom, couleur, blinks, pieces}]
var pions: Dictionary = {}          # id -> Pion
var actif_id: String = ""
## Point que la caméra suit quand elle ne suit pas un pion : place de départ, quai d’une navette.
var oeil: Node3D

var _racine_pions: Node3D
var quai: QuaiSceneScript
var _environnement_plateau: Environment
var _lumiere_du_soir: Crepuscule
var _soir: bool = false
var _sur_case: Dictionary = {}      # case_id -> Array[String]
var _case_ouverte: String = ""      # case où les pions se sont écartés pour un joueur de passage
var _marqueur_blink: MarqueurBlink
var _yaw_derniere_case: float = 0.0
var _racine_decor: Node3D
var _cible_initiale: Node3D
var _demande: String = ""           # dernier plateau demandé, même inconnu : on n’avertit qu’une fois
## Demandés avant la fin de la construction : appliqués dès que le plateau existe.
var _cote_tournesol: String = "est"
var _total_citerne: int = 10
var _liste_pousses: Array = []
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
	progressif = progressif or _mode_pont(args)
	Tranches.synchrone = not progressif
	Tranches.commencer()
	_demande = id_plateau if id_plateau != "" else plateau_demande(args)
	_choisir(ThemePlateau.pour(_demande))
	Pont.etat_recu.connect(_lire_navettes_par_tour)    # avant `Partie`, qui applique le même état
	_tc("donnees")
	_environnement()
	_tc("environnement")
	# Ce qui sert dès le lobby (interface, pions, caméra, quai) se construit tout de suite ;
	# le plateau lui-même (`_construire_plateau`) vient après, par tranches, tant que le quai est seul visible.
	_nouvelle_racine()
	interface = SCENE_INTERFACE.instantiate() as Interface
	add_child(interface)
	de = SCENE_DE.instantiate() as De3D
	add_child(de)
	_racine_pions = Node3D.new()
	_racine_pions.name = "Pions"
	add_child(_racine_pions)
	oeil = Node3D.new()
	oeil.name = "Oeil"
	add_child(oeil)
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


# ---------------------------------------------------------------- choix du plateau

## Plateau demandé par les options (`--plateau=<id>`), sinon celui d’une partie neuve.
static func plateau_demande(args: PackedStringArray) -> String:
	for a: String in args:
		if a.begins_with("--plateau=") and a != "--plateau=":
			return a.trim_prefix("--plateau=")
	return PLATEAU_PAR_DEFAUT


func _choisir(t: ThemePlateau) -> void:
	theme = t
	id_plateau = t.id
	donnees = DonneesPlateau.charger(t.fichier)
	construction += 1


func _nouvelle_racine() -> void:
	_racine_decor = Node3D.new()
	_racine_decor.name = "Decor"
	add_child(_racine_decor)


## Passe à un autre plateau, même si celui d’avant n’est pas fini de construire : rien n’en reste. Tant que le quai (lobby) est à
## l’écran, le nouveau se bâtit par tranches ; sinon, d’un trait. `construit` signale la fin. Sans effet si c’est déjà lui.
func changer_plateau(id: String) -> void:
	if id == "" or id == _demande:
		return
	_demande = id
	var suivant: ThemePlateau = ThemePlateau.pour(id)
	if suivant.id == id_plateau:
		return
	_vider()
	var paliers: Variant = donnees.nouveautes
	_choisir(suivant)
	donnees.nouveautes = paliers    # le plateau neuf naît avec ses cases fermées, l’état qui suit dira les siennes
	_lumiere_du_soir.regler_ciel(theme.ciel())
	progressif = quai.visible
	Tranches.synchrone = not progressif
	OutilsMesh.garder_copies()
	chantier.emit()
	_vue_initiale()
	_racine_decor.visible = not quai.visible
	if progressif:
		_construire_apres_quai()
		return
	Tranches.commencer()
	_construire_plateau()


## Retire l’ancien plateau. Il quitte l’arbre tout de suite et disparaît un peu plus tard : les étapes de construction qui
## attendaient l’image suivante doivent le voir parti pour s’arrêter (voir `Tranches.ceder`).
func _vider() -> void:
	MarquesEvenement.actualiser(self, {})
	complet = false
	remove_child(_racine_decor)
	get_tree().create_timer(0.1).timeout.connect(_racine_decor.queue_free)
	_nouvelle_racine()
	OmbresPeintes.oublier()
	terrain = null
	chemins = null
	navettes = null
	place_depart = null
	fleches = null
	pousses = null
	baches = null
	_marqueur_blink = null
	quartiers = {}
	cases = {}
	_sur_case = {}
	for p: Pion in pions.values():
		p.case_id = ""
	_case_ouverte = ""
	case_blink = ""
	navette_ouverte = 0
	_yaw_derniere_case = 0.0
	_cote_tournesol = "est"
	_total_citerne = 10
	_liste_pousses = []
	camera.volumes = []
	if _soir:
		crepuscule(false, 0.0)


# ---------------------------------------------------------------- construction

## Vrai quand la page Next pilote le plateau : le quai s’affiche d’abord, le plateau se construit ensuite.
func _mode_pont(args: PackedStringArray) -> bool:
	if args.has("--sans-partie"):
		return false
	return args.has("--pont") or args.has("--demo-lobby") or args.has("--demo-lobby-10") \
			or (OS.has_feature("web") and Pont.actif)


## Construit tout ce qui ne sert qu’à la partie : terrain, cases, chemins, navettes, quartiers, décor
## lointain, Blink, flèches. Coroutine : voir `Tranches` (en mode synchrone, elle ne suspend jamais).
func _construire_plateau() -> void:
	var t0: int = Time.get_ticks_msec()
	terrain = theme.nouveau_terrain()
	terrain.name = "Terrain"
	_racine_decor.add_child(terrain)
	await terrain.construire(donnees)
	_tc("terrain")
	await _construire_cases()
	_tc("cases")
	chemins = Chemins.new()
	chemins.name = "Chemins"
	_racine_decor.add_child(chemins)
	await chemins.construire(donnees, terrain)
	_tc("chemins")
	if donnees.a_mecanique("navettes"):
		navettes = Navettes.new()
		navettes.name = "Navettes"
		_racine_decor.add_child(navettes)
		await navettes.construire(donnees, terrain)
		afficher_navette_ouverte(navette_ouverte)
	place_depart = PlaceDepart.new()
	place_depart.name = "PlaceDepart"
	_racine_decor.add_child(place_depart)
	place_depart.construire(donnees, terrain)
	_colorer_depart()
	_tc("navettes")
	var occupation: Occupation = Occupation.new()
	await occupation.preparer(donnees, terrain, donnees.angle, camera.distance_suivi, camera.elevation_suivi_deg, camera.decalage_regard)
	_reserver_places(occupation)
	var coeur: String = donnees.case_de_type("citerne")
	if coeur != "":
		var c: Vector3 = donnees.position_case(coeur)
		occupation.attribuer(donnees.quartier(coeur), Vector2(c.x, c.z), QuartierClairiere.RAYON_RESERVE)
	_tc("occupation")
	var scenes: Dictionary = theme.quartiers()
	for q: String in scenes:
		var inst: Quartier = (load(str(scenes[q])) as PackedScene).instantiate() as Quartier
		inst.name = q.capitalize()
		_racine_decor.add_child(inst)
		await inst.preparer(q, donnees, terrain, occupation)
		quartiers[q] = inst
	_tc("attractions et Stations")
	for q: String in quartiers:
		await (quartiers[q] as Quartier).decorer()
		_tc("quartier " + q)
	baches = Baches.new()
	baches.name = "Baches"
	_racine_decor.add_child(baches)
	baches.preparer(quartiers.values())
	_bacher()
	if donnees.a_mecanique("pousses"):
		pousses = Pousses.new()
		pousses.name = "Pousses"
		_racine_decor.add_child(pousses)
		pousses.construire(donnees, terrain, donnees.angle)
	tourner_tournesol(_cote_tournesol, 0.0)
	afficher_citerne(_total_citerne, false)
	poser_pousses(_liste_pousses)
	var lointain: DecorLointain = theme.nouveau_lointain()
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


## Places que le décor doit laisser vides (centre dans le plan, rayon en mètres) : l’estrade de départ, avec l’arche
## derrière et le premier pas devant, et chaque quai avec sa rampe et sa passerelle.
func _reserver_places(occupation: Occupation) -> void:
	for p: Vector3 in donnees.places_depart:
		for recul: float in [-2.4, -0.8, 0.8, 2.4]:
			occupation.reserver(Vector2(p.x, p.z + recul), 1.3)
	for q: Dictionary in donnees.quais:
		var c: Vector2 = Vector2(float(q["x"]), float(q["y"]))
		occupation.reserver(c, 2.0)
		for role: String in ["depart", "arrivee"]:
			if q.has(role):
				var arret: Vector3 = donnees.position_case(str((q[role] as Dictionary)["case"]))
				occupation.reserver(c.lerp(Vector2(arret.x, arret.z), 0.55), 1.2)


## Laisse le quai se dessiner (et le message `pret` partir), puis construit le plateau par tranches. S’arrête si le plateau change
## pendant une attente : un autre appel s’occupe déjà du nouveau.
func _construire_apres_quai() -> void:
	var numero: int = construction
	for _i: int in range(4):
		if Tranches.synchrone:
			break
		await get_tree().process_frame
		if construction != numero:
			return
	if not Tranches.synchrone:
		await Prechauffage.lancer(_racine_decor, camera)
		if construction != numero:
			return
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
	if args.has("--demo-lobby-10"):
		partie.brancher_pont()
		_demo_lobby_10.call_deferred()
		return
	if args.has("--sans-partie"):
		return
	if progressif or args.has("--pont") or (OS.has_feature("web") and Pont.actif):
		partie.brancher_pont()
		# jamais de démo dans la page télé : une page lente à répondre y verrait une fausse partie
		if not args.has("--pont") and not Pont.dans_une_page:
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


func _lancer_demo(args: PackedStringArray) -> void:
	if DemoRoulette.demandee():    # `--demo-roulette=8`
		var essai: DemoRoulette = DemoRoulette.new()
		add_child(essai)
		essai.lancer(self)
		return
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
		if _a_arg("--moment"):
			demo.moment(_arg_valeur("--moment", "achat"))    # captures : --moment=achat ou --moment=vol
		if _a_arg("--navette"):
			demo.navette = int(_arg_valeur("--navette", "1"))
		if _a_arg("--apercu"):
			_apercu(_arg_valeur("--apercu", "").split(","))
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
	if args.has("--video"):
		demo.scenario_video()
	elif args.has("--video-station"):
		demo.scenario_station()
	else:
		demo.boucle()


## Captures du décor vivant (option `--fixe --apercu=ouest,citerne40,pousses,soir`) : route du Tournesol, total de la
## Citerne, seize Pousses de dix couleurs (`stades` : une par case, aux trois âges), crépuscule.
func _apercu(quoi: PackedStringArray) -> void:
	for mot: String in quoi:
		if mot in Tournesol.ANGLES:
			tourner_tournesol(mot, 0.0)
		elif mot.begins_with("citerne"):
			afficher_citerne(int(mot.trim_prefix("citerne")), false)
		elif mot == "soir":
			crepuscule(true, 0.0)
		elif mot == "debut":    # le plateau du premier tour : tout ce qui viendra plus tard est encore fermé
			montrer_nouveautes([])
		elif mot == "rouge":
			ciel_rouge(true, 0.0)
		elif mot == "pousses":
			var teintes: Array = COULEURS_JOUEUR.values()
			var liste: Array = []
			for cid: String in donnees.ordre_ids:
				if donnees.type_case(cid) in ["bleue", "rouge"] and liste.size() < 16 and hash(cid) % 5 < 2:
					liste.append({"caseId": cid, "couleur": teintes[liste.size() % teintes.size()]})
			poser_pousses(liste)
		elif mot == "stades":    # semis, pousse, citrouille côte à côte, puis les mêmes pour le joueur suivant
			var trois: Array = []
			for cid: String in donnees.ordre_ids:
				if donnees.type_case(cid) in ["bleue", "rouge"]:
					trois.append({"caseId": cid, "couleur": COULEURS_JOUEUR.values()[floori(trois.size() / 3.0) % COULEURS_JOUEUR.size()], "stade": trois.size() % 3 + 1})
			poser_pousses(trois)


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
		await demo.tour_de(act, pas, _arg_valeur("--routes", "P03").split(","))


## Volumes hauts (quais, vaisseaux) que la caméra de suivi doit éviter, présents ou non : un vaisseau peut arriver.
func volumes_camera() -> Array[AABB]:
	var res: Array[AABB] = []
	if navettes == null:
		return res
	for n: Node in navettes.find_children("*", "MeshInstance3D", true, false):
		var m: MeshInstance3D = n as MeshInstance3D
		if m.mesh == null:
			continue
		var boite: AABB = m.global_transform * m.get_aabb()
		if boite.size.y < 0.5:
			continue    # planches et anneaux au ras du sol
		res.append(boite)
	return res


func _rng_decor() -> RandomNumberGenerator:
	var r: RandomNumberGenerator = RandomNumberGenerator.new()
	r.seed = 20261219
	return r


func _environnement() -> void:
	var env: Environment = Lumiere.environnement(Color("14206E"))
	_environnement_plateau = env
	var ciel: Sky = Sky.new()
	var mat: ShaderMaterial = ShaderMaterial.new()
	mat.shader = load("res://shaders/ciel.gdshader")
	ciel.sky_material = mat
	env.background_mode = Environment.BG_SKY
	env.sky = ciel
	var we: WorldEnvironment = WorldEnvironment.new()
	we.environment = env
	add_child(we)
	soleil = Lumiere.soleil(true)
	soleil.name = "Soleil"
	add_child(soleil)
	_lumiere_du_soir = Crepuscule.new()
	_lumiere_du_soir.name = "Crepuscule"
	add_child(_lumiere_du_soir)
	_lumiere_du_soir.preparer(soleil, mat)
	_lumiere_du_soir.regler_ciel(theme.ciel())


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


## Pire cas du quai : dix joueurs aux pseudos de douze caractères, puis un changement de profil et un joueur en orbite.
func _demo_lobby_10() -> void:
	var joueurs: Array[Dictionary] = []
	_envoyer_etat_demo_lobby(joueurs, "lobby")
	await get_tree().create_timer(1.0).timeout
	var profils: Array[Array] = [
		["j1", "Marie-Louise", "anneau", "tomate"], ["j2", "Maximilienne", "croissant", "ciel"],
		["j3", "Pierre-Alain", "comete", "pomme"], ["j4", "Marie-Hélène", "caillou", "lilas"],
		["j5", "Christophine", "soleil", "mandarine"], ["j6", "Jean-Charles", "nuage", "lagon"],
		["j7", "Marie-Claire", "satellite", "rose"], ["j9", "Marie-Sophie", "soucoupe", "canard"],
		["j10", "Marie-Pierre", "ballon", "caramel"],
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
		await Tranches.ceder(racine)
		var c: CasePlateau = SCENE_CASE.instantiate() as CasePlateau
		c.name = cid
		racine.add_child(c)
		if cid != donnees.depart:    # l’estrade (`PlaceDepart`) tient lieu de case de départ
			c.montrer_soir(_soir)    # le soir a pu tomber pendant la construction
			c.configurer(donnees.type_visible(cid), donnees.angle(cid))
		c.position = donnees.position_case(cid)
		cases[cid] = c


func _construire_blink() -> void:
	_marqueur_blink = MarqueurBlink.new()
	_marqueur_blink.name = "Blink"
	_marqueur_blink.visible = false
	_marqueur_blink.occupee = func() -> bool: return case_blink != "" and not ids_sur_case(case_blink).is_empty()
	_marqueur_blink.joueur = func() -> Vector3:
		var pion: Pion = pions.get(actif_id) as Pion
		return pion.global_position + Vector3(0, 0.8, 0) if pion != null else Vector3.INF
	_racine_decor.add_child(_marqueur_blink)


func _vue_initiale() -> void:
	var large: Dictionary = theme.vue_ensemble()
	camera.distance_ensemble = large["distance"]
	camera.decalage_ensemble = large["decalage"]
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
		if _cible_initiale == null:
			_cible_initiale = Node3D.new()
			add_child(_cible_initiale)
		if not donnees.a_case(cible_id):
			cible_id = donnees.depart
		_cible_initiale.position = donnees.position_case(cible_id)
		if not _a_arg("--yaw"):
			camera.regler_yaw(yaw_pour_case(cible_id))
		camera.suivre(_cible_initiale)
	camera.snap()
	if _a_arg("--mesure"):
		call_deferred("_mesurer_cases")


## Capture d’image avec une vue demandée (`--vue=`, `--cible=`) : la partie ne recadre pas la place de départ.
func vue_imposee() -> bool:
	return _a_arg("--vue") or _a_arg("--cible")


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
	_yaw_derniere_case = donnees.angle(case_id)
	return _yaw_derniere_case


## Vaisseaux à quai : la navette `numero` et les suivantes, autant que le serveur en ouvre (`navettes_par_tour`).
## 0 : aucun.
func afficher_navette_ouverte(numero: int) -> void:
	navette_ouverte = numero
	donnees.navettes_ouvertes.clear()
	if numero > 0 and Evolution.active("navettes", donnees.nouveautes, donnees):    # avant leur palier, elles restent au hangar
		for i: int in range(mini(navettes_par_tour, donnees.navettes.size())):
			donnees.navettes_ouvertes.append((numero - 1 + i) % donnees.navettes.size() + 1)
	if navettes != null:
		navettes.afficher_ouvertes(donnees.navettes_ouvertes, complet)


## Paliers ouverts, tels que le serveur les donne : une case fermée montre son visage `petite`, les boutiques et les attractions
## restent sous leur bâche, les navettes au hangar. D’un coup, sans animation (l’annonce, c’est `MomentsNouveaute`).
func montrer_nouveautes(ouvertes: Variant) -> void:
	donnees.nouveautes = ouvertes
	for cid: String in cases:
		if cid != donnees.depart:
			(cases[cid] as CasePlateau).rhabiller(donnees.type_visible(cid))
	MarquesEvenement.repeindre(self)
	_bacher()
	afficher_navette_ouverte(navette_ouverte)


func _bacher() -> void:
	if baches != null:
		for cle: String in baches.cles():
			baches.montrer(cle, not Evolution.active(cle, donnees.nouveautes, donnees))


## Le serveur dit combien de navettes sont ouvertes (`plateau.navettesOuvertes` ; les trois pendant le tour d’un
## joueur qui a joué la Clé de navette).
func _lire_navettes_par_tour(etat: Dictionary) -> void:
	var pl: Variant = etat.get("plateau")
	var liste: Variant = (pl as Dictionary).get("navettesOuvertes") if typeof(pl) == TYPE_DICTIONARY else null
	if typeof(liste) == TYPE_ARRAY:
		navettes_par_tour = (liste as Array).size()


## Attraction posée près de sa case : « serre », « lunette », « pie », « cueillette », « citerne », « tournesol ». Le nœud
## est au pied du modèle, son avant (+Z) vers la caméra ; ce qui bouge dedans a un nom (voir CLAUDE.md, « Attractions »).
## null si le plateau n’est pas construit ou si l’attraction n’existe pas. Le Potager a deux Serres : `pres_de` prend la plus
## proche de ce point ; sans lui, c’est la première.
func ancre_attraction(id: String, pres_de: Vector3 = Vector3.INF) -> Node3D:
	var choisie: Node3D = null
	for q: Quartier in quartiers.values():
		if not q.attractions.has(id):
			continue
		var ancre: Node3D = q.attractions[id]
		if not pres_de.is_finite():
			return ancre
		if choisie == null or pres_de.distance_to(ancre.global_position) < pres_de.distance_to(choisie.global_position):
			choisie = ancre
	return choisie


## L’attraction où se trouve ce joueur : celle qui borde sa case.
func attraction_du_joueur(id: String, joueur: String) -> Node3D:
	var pion: Pion = pions.get(joueur) as Pion
	if pion == null:
		return ancre_attraction(id)
	return ancre_attraction(id, donnees.position_case(pion.case_id) if donnees.a_case(pion.case_id) else pion.global_position)


## Le Grand Tournesol pivote vers « est » ou « ouest » : cette route s’allume, l’autre se ferme. `duree` 0 : tout de suite.
func tourner_tournesol(cote: String, duree: float) -> void:
	if not Tournesol.ANGLES.has(cote):
		return
	_cote_tournesol = cote
	var t: Tournesol = ancre_attraction("tournesol") as Tournesol
	if t != null:
		t.tourner(cote, duree)
		chemins.eclairer_route(cote, duree)


## Niveau d’eau et nombre de pièces de la Citerne.
func afficher_citerne(total: int, anime: bool) -> void:
	_total_citerne = total
	var c: Citerne = ancre_attraction("citerne") as Citerne
	if c != null:
		c.afficher(total, anime)


## Une Pousse à la couleur de son propriétaire, au bord de la case.
func planter_pousse(case_id: String, couleur: Color, anime: bool, stade: int = 2) -> void:
	if pousses != null:
		pousses.planter(case_id, couleur, anime, stade)
	else:
		_liste_pousses.append({"caseId": case_id, "couleur": couleur, "stade": stade})


func faner_pousse(case_id: String, anime: bool) -> void:
	if pousses != null:
		pousses.faner(case_id, anime)
	else:
		_liste_pousses = _liste_pousses.filter(func(p: Dictionary) -> bool: return str(p.get("caseId", "")) != case_id)


## Toutes les Pousses d’un coup. Chaque élément : `caseId`, `stade`, et `couleur` (Color) ou `joueurId`, comme dans
## `EtatPublic.plateau.pousses`. `anime` : celles qui ont pris un stade grandissent sous nos yeux.
func poser_pousses(liste: Array, anime: bool = false) -> void:
	var completes: Array = []
	for p: Dictionary in liste:
		var teinte: Variant = p.get("couleur", joueur(str(p.get("joueurId", ""))).get("couleur"))
		completes.append({"caseId": str(p.get("caseId", "")), "couleur": teinte if teinte is Color else Color.WHITE, "stade": int(p.get("stade", 2))})
	_liste_pousses = completes
	if pousses != null:
		pousses.poser(completes, anime)


## Le soir tombe (dernier quart de la partie), ou le jour revient. `duree` 0 : tout de suite. Avec une durée, les cases
## bleues et rouges se retournent en cascade, du centre vers les bords, et montrent le montant du soir.
func crepuscule(oui: bool, duree: float) -> void:
	_soir = oui
	_lumiere_du_soir.basculer(oui, duree)
	var centre: Vector3 = donnees.centre()
	var loin: float = 0.001
	for cid: String in cases:
		loin = maxf(loin, (cases[cid] as CasePlateau).position.distance_to(centre))
	var etale: float = maxf(0.0, duree - CasePlateau.DUREE_RETOURNEMENT)
	for cid: String in cases:
		if cid != donnees.depart:
			var c: CasePlateau = cases[cid]
			c.montrer_soir(oui, duree > 0.0, etale * c.position.distance_to(centre) / loin)


## Vrai quand le soir est tombé, ou qu’il tombe.
func fait_soir() -> bool:
	return _soir


## Le ciel rougit pour le Chaos (ou prend la `teinte` demandée), puis revient à son heure.
func ciel_rouge(oui: bool, duree: float, teinte: Dictionary = Crepuscule.CHAOS) -> void:
	_lumiere_du_soir.rougir(oui, duree, teinte)


func placer_blink(case_id: String) -> void:
	if case_blink != case_id and cases.has(case_blink):
		(cases[case_blink] as CasePlateau).montrer_blink(false)
	if cases.has(case_id):
		(cases[case_id] as CasePlateau).montrer_blink(true)
	case_blink = case_id
	if _marqueur_blink == null:
		return    # plateau en construction : l’état qui suit sa fin le posera
	if not donnees.a_case(case_id):
		_marqueur_blink.visible = false
		return
	_marqueur_blink.visible = true
	_marqueur_blink.position = donnees.position_case(case_id) + Vector3(0, HAUT_CASE, 0)


func position_blink() -> Vector3:
	return _marqueur_blink.position


func marqueur_blink() -> Node3D:
	return _marqueur_blink


func montrer_choix_route(case_id: String, directions: PackedStringArray) -> void:
	if fleches == null:
		return
	var pion: Pion = pions.get(actif_id) as Pion
	if not donnees.a_case(case_id) or pion == null:
		fleches.cacher()
		return
	var arrivees: Array[Vector3] = []
	var noms: PackedStringArray = PackedStringArray()
	for d: String in directions:
		if donnees.a_case(d):
			# une navette : la flèche montre son quai, à côté, et non l’arrivée de l’autre côté du plateau
			var num: int = donnees.navette_du_lien(case_id, d)
			if num != 0:
				arrivees.append(navettes.poste(navettes.quai_depart(num)))
				cadrer_quai(case_id, navettes.quai_depart(num))
			else:
				arrivees.append(donnees.position_case(d) + Vector3(0, HAUT_CASE, 0))
			noms.append(Recit.route(donnees, case_id, d))
	fleches.montrer(pion, donnees.position_case(case_id) + Vector3(0, HAUT_CASE, 0), arrivees, noms)


func cacher_choix_route() -> void:
	if fleches != null:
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
	_colorer_depart()
	interface.cartes.vider()
	interface.cartes.afficher(joueurs, "")


func _colorer_depart() -> void:
	if place_depart != null:
		var couleurs: Array[Color] = []
		for j: Dictionary in joueurs:
			couleurs.append(j["couleur"])
		place_depart.colorer(couleurs)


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
	return _slot(p.case_id, ordre.size(), maxi(ordre.find(id), 0), id)["pos"]


func _ordre_slots(liste: Array) -> Array:
	var ordre: Array = liste.duplicate()
	if actif_id != "" and ordre.has(actif_id):
		ordre.erase(actif_id)
		ordre.push_front(actif_id)   # le pion actif reste devant
	return ordre


## Rosace : le pion actif devant et plus grand, les autres en arc derrière lui. Au départ, pas de rosace : chacun
## son socle, le même jusqu’à ce qu’il parte.
func _slot(case_id: String, n: int, index: int, id: String) -> Dictionary:
	if case_id == donnees.depart and not donnees.places_depart.is_empty():
		var place: int = PlaceDepart.place(donnees, _rang(id), joueurs.size())
		return {"pos": donnees.places_depart[place] + Vector3(0, HAUT_CASE, 0), "echelle": 1.0}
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


func _rang(id: String) -> int:
	for i: int in range(joueurs.size()):
		if str(joueurs[i]["id"]) == id:
			return i
	return 0


func replacer_toutes(animer: bool) -> void:
	for case_id: String in _sur_case.keys():
		var liste: Array = _sur_case[case_id]
		var ordre: Array = _ordre_slots(liste)
		for i: int in range(ordre.size()):
			var s: Dictionary = _slot(case_id, ordre.size(), i, ordre[i])
			var p: Pion = pions[ordre[i]]
			p.decalage_etiquette = 0.55 if ordre.size() >= 3 else 0.0
			if animer:
				p.glisser_vers(s["pos"], s["echelle"])
			else:
				p.position = s["pos"]
				p.regler_echelle(s["echelle"])


## Un pion fait halte ici sans y rester (Blink, Station, embranchement) : ceux qui s’y trouvent passent derrière lui, en
## plus petit, pour qu’on voie qui joue. `refermer_place` les remet au milieu quand il repart.
func faire_place(case_id: String) -> void:
	refermer_place()
	var ids: Array = ids_sur_case(case_id)
	if ids.is_empty() or case_id == donnees.depart:
		return
	_case_ouverte = case_id
	var yaw: float = deg_to_rad(camera.yaw_courant_deg()) if camera != null else 0.0
	var droite: Vector3 = Vector3(cos(yaw), 0, -sin(yaw))
	var vers_cam: Vector3 = Vector3(sin(yaw), 0, cos(yaw))
	var centre: Vector3 = donnees.position_case(case_id) + Vector3(0, HAUT_CASE, 0)
	var ecart: float = deg_to_rad(62.0)
	for i: int in range(ids.size()):
		var a: float = ecart if ids.size() == 1 else lerpf(-ecart, ecart, float(i) / float(ids.size() - 1))
		(pions[ids[i]] as Pion).glisser_vers(centre + droite * sin(a) * 1.35 - vers_cam * cos(a) * 1.1, 0.72)


func refermer_place() -> void:
	if _case_ouverte == "":
		return
	_case_ouverte = ""
	replacer_toutes(true)


## Désigne le joueur actif : caméra, angle selon le quartier, carte mise en avant. Sur la place de départ, la caméra
## cadre toute la rangée, sauf s’il est déjà `en_route`.
func suivre_joueur(id: String, en_route: bool = false) -> void:
	actif_id = id
	if not pions.has(id):
		return
	var p: Pion = pions[id]
	for autre: Pion in pions.values():
		autre.regarder(p)
	if p.case_id == donnees.depart and not en_route and cadrer_depart():
		return
	camera.regler_yaw(yaw_pour_case(p.case_id))
	camera.suivre(p)


## Cadre la rangée de départ : tous les socles occupés, l’arche derrière, dans la zone d’action (à droite de la
## colonne des scores). Faux si le plateau n’a pas de place de départ.
func cadrer_depart() -> bool:
	if donnees.places_depart.is_empty():
		return false
	var n: int = maxi(joueurs.size(), 1)
	var a: Vector3 = donnees.places_depart[PlaceDepart.place(donnees, 0, n)]
	var b: Vector3 = donnees.places_depart[PlaceDepart.place(donnees, n - 1, n)]
	var largeur: float = maxf(absf(b.x - a.x) + LARGEUR_PION, LARGEUR_DEPART_MIN)
	var distance: float = largeur / LARGEUR_DEPART_MAX * DISTANCE_DEPART
	var yaw: float = yaw_pour_case(donnees.depart)
	oeil.position = _oeil_pour((a + b) * 0.5 + REGARD_DEPART, yaw, distance, ELEVATION_DEPART)
	camera.regler_yaw(yaw)
	camera.suivre(oeil)
	camera.zoom(distance, ELEVATION_DEPART)
	return true


## Cadre un quai depuis la case qu’il dessert : on voit le vaisseau, le pion et le bout du chemin.
func cadrer_quai(case_id: String, quai_id: String) -> void:
	oeil.position = _regard_quai(case_id, quai_id)
	camera.regler_yaw(yaw_pour_case(case_id))
	camera.suivre(oeil)
	camera.zoom(DISTANCE_QUAI)


## Même cadre, rejoint en glissant au ras du plateau depuis le cadre en cours.
func glisser_vers_quai(t: Tween, case_id: String, quai_id: String, duree: float) -> void:
	camera.regler_yaw(yaw_pour_case(case_id))
	t.tween_property(oeil, "position", _regard_quai(case_id, quai_id), duree).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN_OUT)


func _regard_quai(case_id: String, quai_id: String) -> Vector3:
	var c: Vector3 = donnees.position_case(case_id)
	var q: Vector3 = navettes.poste(quai_id)
	var yaw: float = yaw_pour_case(case_id)
	var vers_camera: Vector3 = Vector3(sin(deg_to_rad(yaw)), 0.0, cos(deg_to_rad(yaw)))
	var part: float = PART_QUAI_DEVANT if (q - c).dot(vers_camera) > 0.0 else PART_QUAI_DERRIERE
	return _oeil_pour(c.lerp(q, part), yaw, DISTANCE_QUAI, camera.elevation_suivi_deg)


## Où poser l’œil pour que `point` tombe au milieu de la zone d’action, à droite des scores et au-dessus de la carte
## du joueur, et non au milieu de l’image.
func _oeil_pour(point: Vector3, yaw: float, distance: float, elevation: float) -> Vector3:
	var ecran: Vector2 = get_viewport().get_visible_rect().size
	var m_par_px: float = 2.0 * tan(deg_to_rad(camera.fov * 0.5)) * distance / ecran.y
	var ecart: Vector2 = (ZoneEcran.action(ecran).get_center() - ecran * 0.5) * m_par_px
	var plat: Vector3 = Vector3(-ecart.x, 0.0, -ecart.y / sin(deg_to_rad(elevation)))
	return point + (plat - camera.decalage_regard).rotated(Vector3.UP, deg_to_rad(yaw))


## Ouverture d’un tour : tout le plateau, immobile, puis une seule descente lente vers le Blink. La caméra ne tourne pas : elle
## faisait avant le tour des cinq quartiers, plus de 400° en six secondes, et la table avait le tournis (28/12/2026).
## `avant` : ce qu’on montre d’abord au lieu de tout le plateau (les quais ouverts), pendant `lecture` secondes.
func presenter_tour(duree: float, avant: Array[Vector3] = [], lecture: float = 0.0) -> void:
	var ecran: Vector2 = get_viewport().get_visible_rect().size
	var place: Rect2 = Cadrage.libre(true, false, ecran)
	var etapes: Array[Dictionary] = []
	if avant.is_empty():
		etapes.append(camera.cadre_ensemble(donnees.centre()))
	else:
		etapes.append(Cadrage.cadre(avant, place, ecran, camera.fov, 0.0, ELEVATION_PRESENTATION, DISTANCE_BLINK, 60.0))
	etapes[0]["s"] = duree
	if case_blink != "" and donnees.a_case(case_blink):
		etapes[0]["s"] = lecture if lecture > 0.0 else duree * 0.5
		var blink: Array[Vector3] = [donnees.position_case(case_blink) + Vector3(0, 0.6, 0)]
		etapes.append(Cadrage.cadre(blink, place, ecran, camera.fov, 0.0, ELEVATION_PRESENTATION, DISTANCE_BLINK))
		etapes[1]["s"] = duree - float(etapes[0]["s"])
	camera.presenter(etapes)


func cacher_titre_si_besoin() -> void:
	interface.cacher_titre_scene()
