extends Node
## Autoload « Qualite » : choisit la qualité d’image de l’appareil, puis la corrige pendant le jeu.
##
## Trois niveaux, découpés en échelons (du plus beau au plus léger). Le premier échelon vient d’une mesure de la carte
## graphique faite par `web/shell.html` pendant le téléchargement ; ensuite, la durée réelle des images décide.
##  - haute : ombres en direct, contours partout, bords lissés 4 fois ;
##  - moyenne : ombres du décor peintes une fois pour toutes (`OmbresPeintes`), contours partout, bords lissés 2 fois ;
##  - basse : comme moyenne, sans contour sur le décor (cases, pions, dé, Blink et Stations gardent le leur).
## À l’intérieur d’un niveau, seule la finesse de la 3D change ; l’interface reste toujours nette (1920 × 1080).
## Un changement de finesse se fait tout de suite ; un changement de niveau attend un moment caché (plateau masqué),
## sauf si le jeu rame vraiment.
##
## Réglage à la main : `?qualite=auto|haute|moyenne|basse` sur la page télé, message « config » (`niveau`), ou `--niveau=`.

signal change(niveau: StringName, finesse: float)

const HAUTE: StringName = &"haute"
const MOYENNE: StringName = &"moyenne"
const BASSE: StringName = &"basse"
const AUTO: StringName = &"auto"

## Une ligne par échelon : niveau, finesse de la 3D, une image sur N affichée (2 : 30 images par seconde).
const ECHELONS: Array = [
	[HAUTE, 1.0, 1], [HAUTE, 0.85, 1],
	[MOYENNE, 1.0, 1], [MOYENNE, 0.85, 1], [MOYENNE, 0.7, 1],
	[BASSE, 0.75, 1], [BASSE, 0.6, 1], [BASSE, 0.75, 2], [BASSE, 0.6, 2], [BASSE, 0.5, 2],
]
const DERNIER_A_PLEINE_CADENCE: int = 6
const PREMIER: Dictionary = {HAUTE: 0, MOYENNE: 2, BASSE: 5}
const LISSAGE: Dictionary = {HAUTE: Viewport.MSAA_4X, MOYENNE: Viewport.MSAA_2X, BASSE: Viewport.MSAA_2X}
## Côté (pixels) de l’image des ombres peintes : 4 Mo, 4 cm par pixel au sol.
const COTE_OMBRES: int = 2048
## Côté de l’image où sont rangées les ombres en direct : 32 Mo de mémoire graphique à 4096, 8 Mo à 2048.
const ATLAS: Dictionary = {HAUTE: 4096, MOYENNE: 2048, BASSE: 256}

## Durée d’image (ms) au-delà de laquelle on descend, par cadence (60 puis 30 images par seconde). Un écran réglé sur
## 50 ou 30 images par seconde a son propre rythme : voir `seuil_lent`.
const SEUIL_LENT_MS: Dictionary = {1: 21.0, 2: 39.0}
const MARGE_ECRAN: float = 1.25
const SEUIL_CRITIQUE_MS: float = 60.0
## Une fenêtre de mesure dure 1,5 s ; deux fenêtres lentes de suite font descendre d’un échelon.
const FENETRE_S: float = 1.5
## Remontée d’un échelon après ce temps sans fenêtre lente : court tant qu’aucun essai n’a raté, plus long ensuite. Un essai
## raté n’est pas retenté avant que le plateau quitte l’écran puis revienne : un ralentissement passager (notification,
## autre programme) ne doit pas dégrader l’image pour toute la partie.
const REPOS_PREMIER_ESSAI_S: float = 12.0
const REPOS_AVANT_ESSAI_S: float = 25.0
const DUREE_ESSAI_S: float = 8.0
## Au retour du plateau à l’écran, la page change encore de décor : ces secondes-là ne disent rien de la vitesse du jeu.
const GRACE_RETOUR_S: float = 3.0
## Durée d’une tranche de construction (voir `Tranches`), plateau à l’écran ou caché.
const BUDGET_VISIBLE_US: int = 14000
const BUDGET_CACHE_US: int = 60000
## Coût de l’image du jeu (ms) sur la machine de référence (AMD Lucienne) par échelon, pour une épreuve de 1 ms :
## voir `echelon_pour_epreuve`.
const COUT_REFERENCE: Array = [9.0, 7.5, 6.5, 5.4, 4.4, 4.0, 3.1, 4.0, 3.1, 2.6]
const EPREUVE_REFERENCE_MS: float = 6.0

var choix: StringName = AUTO
var echelon: int = 0
## Vrai quand la page télé montre le plateau. Sinon, rien n’est dessiné : la carte graphique est toute au mini-jeu.
var a_l_ecran: bool = true
var plateau: Node3D = null
## Durée d’une image de l’écran lui-même (ms), relevée par `web/shell.html` avant que le jeu ne tourne.
var ecran_ms: float = 16.7

var _niveau_en_attente: bool = false
var _lieu_a_part: bool = false         # Station, podium : loin du plateau, avec leur caméra
var _plus_beau: int = 0                # échelon le plus beau encore permis (essais ratés)
var _durees: PackedFloat32Array = PackedFloat32Array()
var _ecoule: float = 0.0
var _lentes: int = 0
var _calme: float = 0.0
var _essai: float = 0.0
var _dernier_us: int = 0
var _grace: float = 0.0
var _js: JavaScriptObject = null       # window.blinkQualite, posé par web/shell.html
var _rappel: JavaScriptObject = null   # conservé : sinon Godot le libère
var _pret: bool = false                # une image a été dessinée : on peut couper le rendu


## Échelon de départ pour une épreuve graphique de `ms` millisecondes (pur, testé) : le premier qui tient dans l’image.
static func echelon_pour_epreuve(ms: float) -> int:
	if ms <= 0.0:
		return int(PREMIER[MOYENNE])
	for i: int in range(ECHELONS.size()):
		var budget: float = 11.0 if int(ECHELONS[i][2]) == 1 else 26.0
		if float(COUT_REFERENCE[i]) * ms / EPREUVE_REFERENCE_MS <= budget:
			return i
	return ECHELONS.size() - 1


## Durée d’image au-delà de laquelle l’échelon est trop lourd, sur un écran qui affiche une image toutes les `rythme` ms.
static func seuil_lent(cadence: int, rythme: float) -> float:
	return maxf(float(SEUIL_LENT_MS[cadence]), rythme * cadence * MARGE_ECRAN)


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	process_priority = -100
	Pont.config_recue.connect(_sur_config)
	if DisplayServer.get_name() == "headless":
		set_process(false)
		return
	var depart: int = 0
	if OS.has_feature("web"):
		_js = JavaScriptBridge.get_interface("blinkQualite")
		if _js != null:
			choix = _lire_choix(str(_js.choix))
			ecran_ms = clampf(float(_js.ecranMs), 4.0, 42.0)
			var memoire: int = int(_js.echelon)
			depart = memoire if memoire >= 0 and memoire < ECHELONS.size() else echelon_pour_epreuve(float(_js.epreuve))
			_rappel = JavaScriptBridge.create_callback(func(args: Array) -> void: montrer(bool(args[0])))
			_js.surVisible = _rappel
			a_l_ecran = bool(_js.visible)
	for a: String in OS.get_cmdline_user_args():
		if a.begins_with("--niveau="):
			choix = _lire_choix(a.trim_prefix("--niveau="))
	echelon = int(PREMIER[choix]) if choix != AUTO else depart
	if not OS.has_feature("web") and choix == AUTO:
		set_process(false)    # éditeur, captures : la qualité haute, sans correction
	get_viewport().scaling_3d_mode = Viewport.SCALING_3D_MODE_BILINEAR
	_appliquer_finesse()
	_appliquer_niveau()
	_attendre_plateau()


static func _lire_choix(v: String) -> StringName:
	return StringName(v) if v in ["haute", "moyenne", "basse"] else AUTO


func _sur_config(d: Dictionary) -> void:
	if d.has("niveau"):
		choisir(_lire_choix(str(d["niveau"])))


## Réglage à la main ; `AUTO` rend la main à la mesure, à partir de l’échelon courant.
func choisir(n: StringName) -> void:
	if n == choix:
		return
	choix = n
	_plus_beau = 0
	_calme = 0.0
	if n != AUTO:
		aller(int(PREMIER[n]), true)


func niveau() -> StringName:
	return ECHELONS[echelon][0]


func finesse() -> float:
	return ECHELONS[echelon][1]


## Change d’échelon. `tout_de_suite` : même si le changement de niveau peut se voir.
func aller(vers: int, tout_de_suite: bool = false) -> void:
	vers = clampi(vers, 0, ECHELONS.size() - 1)
	if vers == echelon:
		return
	var avant: StringName = niveau()
	echelon = vers
	if niveau() != avant:
		_niveau_en_attente = true
		if tout_de_suite or not a_l_ecran or _plateau_cache():
			_appliquer_niveau()
	_appliquer_finesse()
	if _js != null:
		_js.echelon = echelon
		if choix == AUTO:
			_js.retenir(echelon)
	print("[qualite] %s, finesse %d %%, une image sur %d" % [niveau(), roundi(finesse() * 100.0), int(ECHELONS[echelon][2])])
	change.emit(niveau(), finesse())


## La page télé montre ou cache le plateau. Caché : plus aucun dessin, mais la partie, les minuteries et le son continuent.
func montrer(oui: bool) -> void:
	if oui and not a_l_ecran:
		_grace = GRACE_RETOUR_S
		_plus_beau = 0
		_calme = 0.0
	a_l_ecran = oui
	if _niveau_en_attente:
		_appliquer_niveau()
		_appliquer_finesse()
	# `Pont` attend une image dessinée pour annoncer « pret », et la page ne montre le plateau qu’après : couper le dessin
	# avant cette annonce les ferait s’attendre l’un l’autre. La page redit ce qu’elle montre dès qu’elle reçoit « pret ».
	RenderingServer.render_loop_enabled = oui or not _pret or (Pont.dans_une_page and not Pont.pret_envoye)
	if plateau != null and not plateau.complet:
		Tranches.budget_us = BUDGET_VISIBLE_US if oui else BUDGET_CACHE_US    # personne ne regarde : on bâtit plus vite
	_regler_cadence()
	_vider_mesure()


# ---------------------------------------------------------------- application

func _attendre_plateau() -> void:
	while get_tree().current_scene == null:
		await get_tree().process_frame
	var scene: Node = get_tree().current_scene
	if not scene.is_node_ready():
		await scene.ready
	await RenderingServer.frame_post_draw
	_pret = true
	montrer(a_l_ecran)
	if not (scene is Plateau):
		return
	plateau = scene as Node3D
	plateau.construit.connect(_finir_plateau)
	plateau.chantier.connect(func() -> void: montrer(a_l_ecran))    # un autre plateau : même hâte que pour le premier
	if plateau.complet:
		_finir_plateau()


## Un plateau vient d’être construit : son décor est fondu en grands maillages, puis la qualité lui est appliquée. S’il change
## encore pendant ce temps, on laisse tomber : `construit` reviendra pour le suivant.
func _finir_plateau() -> void:
	var numero: int = plateau.construction
	var places: Dictionary = Regroupeur.relever(plateau.quartiers.values())
	for _i: int in range(Regroupeur.IMAGES_DE_GUET):
		await get_tree().process_frame
		if plateau.construction != numero:
			return
	var mobiles: Dictionary = Regroupeur.mobiles(places)
	Tranches.commencer()
	var t0: int = Time.get_ticks_msec()
	var remplaces: Dictionary = {}
	var fondus: int = await Regroupeur.fondre(plateau.quartiers.values(), plateau._racine_decor, remplaces, mobiles)
	OutilsMesh.oublier_copies(remplaces)
	_appliquer_niveau()
	Tranches.budget_us = BUDGET_VISIBLE_US
	print("[qualite] %s ; %d objets du décor fondus, %d animés laissés à part, en %d ms" % [niveau(), fondus, mobiles.size(), Time.get_ticks_msec() - t0])
	if _js != null:
		_js.constructionFinie()
	_vider_mesure()


func _plateau_cache() -> bool:
	return plateau == null or not plateau._racine_decor.visible


func _appliquer_finesse() -> void:
	var f: float = finesse()
	if _niveau_en_attente:
		f = minf(f, get_viewport().scaling_3d_scale)    # le niveau plus léger n’est pas encore là : ne pas alourdir
	get_viewport().scaling_3d_scale = f
	_regler_cadence()


func _regler_cadence() -> void:
	if _js != null:
		var repos: bool = not a_l_ecran and _pret and plateau != null and plateau.complet
		_js.cadence = 4 if repos else int(ECHELONS[echelon][2])


func _appliquer_niveau() -> void:
	_niveau_en_attente = false
	get_viewport().msaa_3d = LISSAGE[niveau()]
	if plateau != null and plateau.complet:
		# la première fois seulement : quatre photos du plateau, 100 à 400 ms
		if niveau() != HAUTE and not OmbresPeintes.pretes():
			OmbresPeintes.peindre(plateau, COTE_OMBRES)
		for c: Node in get_tree().get_nodes_in_group(&"contours_decor"):
			(c as Node3D).visible = niveau() != BASSE
	_appliquer_ombres()


## Ombres en direct ou peintes. La Station et le podium sont de petits lieux à part : la qualité moyenne peut y garder
## les ombres en direct, presque gratuites avec si peu d’objets.
func _appliquer_ombres() -> void:
	var n: StringName = niveau()
	var en_direct: bool = n == HAUTE or (n == MOYENNE and _lieu_a_part)
	if plateau != null:
		plateau.soleil.shadow_enabled = en_direct
	OmbresPeintes.activer(n != HAUTE and not _lieu_a_part)
	var lumiere_quai: DirectionalLight3D = get_tree().root.find_child("LumiereQuai", true, false) as DirectionalLight3D
	if lumiere_quai != null:
		lumiere_quai.shadow_enabled = n != BASSE
	RenderingServer.directional_shadow_atlas_set_size(ATLAS[n], true)


# ---------------------------------------------------------------- mesure et correction

func _vider_mesure() -> void:
	_durees.clear()
	_ecoule = 0.0
	_lentes = 0
	_dernier_us = 0


func _process(_delta: float) -> void:
	var camera: Camera3D = get_viewport().get_camera_3d()
	var a_part: bool = camera != null and camera.is_in_group(Pion.CAMERA_A_PART)
	if a_part != _lieu_a_part:
		_lieu_a_part = a_part
		_appliquer_ombres()
	var t: int = Time.get_ticks_usec()
	var ms: float = float(t - _dernier_us) / 1000.0
	var premiere: bool = _dernier_us == 0
	_dernier_us = t
	if premiere or not a_l_ecran or choix != AUTO or ms > 400.0:
		return    # onglet caché, construction : ce n’est pas la vitesse du jeu
	if _grace > 0.0:
		_grace -= ms / 1000.0
		return
	_durees.append(ms)
	_ecoule += ms / 1000.0
	if _ecoule < FENETRE_S:
		return
	var copie: PackedFloat32Array = _durees.duplicate()
	copie.sort()
	var duree: float = _ecoule
	_durees.clear()
	_ecoule = 0.0
	juger(copie[copie.size() / 2], duree)


## Décide d’après la durée médiane d’une fenêtre de mesure (pur vis-à-vis de l’horloge : les tests l’appellent).
func juger(mediane_ms: float, duree_s: float) -> void:
	if plateau != null and not plateau.complet:
		return    # la construction en tâche de fond allonge les images
	var cadence: int = int(ECHELONS[echelon][2])
	if mediane_ms > seuil_lent(cadence, ecran_ms):
		_lentes += 1
		_calme = 0.0
		if _lentes < 2:
			return
		_lentes = 0
		if _essai > 0.0:
			_plus_beau = echelon + 1    # l’essai a échoué : pas d’autre avant le prochain retour du plateau
			_essai = 0.0
		var dernier: int = ECHELONS.size() - 1
		if ecran_ms > 25.0:
			dernier = DERNIER_A_PLEINE_CADENCE    # écran déjà à 30 images par seconde : ne pas tomber à 15
		if echelon < dernier:
			# très lent : on saute directement au niveau suivant
			var pas: int = 2 if mediane_ms > SEUIL_CRITIQUE_MS else 1
			aller(mini(echelon + pas, dernier), mediane_ms > SEUIL_CRITIQUE_MS)
		return
	_lentes = 0
	_essai = maxf(_essai - duree_s, 0.0)
	_calme += duree_s
	if _calme >= (REPOS_PREMIER_ESSAI_S if _plus_beau == 0 else REPOS_AVANT_ESSAI_S) and echelon > _plus_beau:
		_calme = 0.0
		_essai = DUREE_ESSAI_S
		aller(echelon - 1)
