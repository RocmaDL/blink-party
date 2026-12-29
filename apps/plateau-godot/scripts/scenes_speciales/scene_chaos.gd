class_name SceneChaos
extends SceneSpeciale
## La case Chaos, en six secondes et demie (cinq à partir de la troisième fois dans la partie) : le pion s’écrase dessus et l’image
## se fige ; sirène, ciel rouge, un crâne géant claque des dents ; la roulette des sorts défile puis ralentit ; le verdict tombe plein
## cadre ; puis le sort frappe sur le plateau (`EffetsChaos`). Les pièces et les déplacements qu’il entraîne sont d’autres événements,
## joués juste après.
##
## Le crâne est un vrai modèle tenu devant la caméra du plateau ; ce qui s’écrit est dans `ToileChaos`.

const CRANE: String = "res://assets/modeles/crane.glb"
const MACHOIRE: String = "res://assets/modeles/crane_machoire.glb"
const CHUTE_S: float = 0.25
const FIGE_S: float = 0.25
const ALERTE_S: float = 0.5
const ROULETTE_S: float = 3.0
## Une table qui a déjà vu la roulette deux fois n’en voit plus que la fin.
const ROULETTE_COURTE_S: float = 1.5
const DEPART_COURT: float = 7.0
## Le dernier cran, avant le coup : un temps mort, tout le monde retient son souffle.
const SOUFFLE_S: float = 0.15
const VERDICT_S: float = 1.45
const HAUT_CHUTE: float = 3.4
## La page dit d’abord « Case Chaos ! » (`chaos.alerte`, 2,2 s), puis le sort : prévenue ce temps-là avant le verdict, elle ne le
## souffle à personne.
const AVANT_VERDICT_S: float = 2.2
## Devant la caméra : profondeur du crâne (m), sa taille, et son milieu au-dessus de celui de l’image.
const PROFONDEUR: float = 3.6
const TAILLE_CRANE: float = 0.53
const HAUT_CRANE: float = 0.26

## Le verdict approche : la page peut commencer à parler.
signal voix_attendue
## Le verdict est tombé : sa phrase passe dans le bandeau, le sort frappe.
signal frappe

var toile: ToileChaos
var _crane: Node3D
var _machoire: Node3D
var _claque: float = 0.0          # force du claquement des dents
var _ouverte: float = 0.0         # gueule ouverte, 0 à 1
var _t: float = 0.0
var _claquements: int = 0
var _courte: bool = false


## Durée jusqu’au verdict, puis en tout, effet sur le plateau compris. `rythme.json` (« chaos ») doit rester au-dessus.
static func avant_verdict_s(courte: bool = false) -> float:
	return CHUTE_S + FIGE_S + ALERTE_S + (ROULETTE_COURTE_S if courte else ROULETTE_S) + SOUFFLE_S


static func duree_s(courte: bool = false) -> float:
	return avant_verdict_s(courte) + VERDICT_S + EffetsChaos.DUREE_S


func jouer(p: Plateau, params: Dictionary) -> void:
	plateau = p
	process_mode = Node.PROCESS_MODE_ALWAYS
	var id: String = str(params.get("evenementChaos", ""))
	var bon: bool = est_bon(params)
	_courte = bool(params.get("courte", false))
	var pion: Pion = plateau.pions.get(str(params.get("joueurId", ""))) as Pion
	toile = ToileChaos.new()
	toile.preparer(id, str(params.get("libelle", "")), str(params.get("description", "")), bon, hash(str(params.get("id", ""))))
	plateau.interface.ajouter(toile)
	plateau.interface.cacher_titre_scene()
	get_tree().create_timer(avant_verdict_s(_courte) - AVANT_VERDICT_S).timeout.connect(_prevenir)
	await _tomber(pion)
	await _alerter()
	await _tourner()
	await _frapper(id, bon)
	frappe.emit()
	await EffetsChaos.jouer(self, id, bon, pion)
	ranger()


## Un serveur d’avant ne dit pas si le sort est bon : la table le sait.
static func est_bon(ev: Dictionary) -> bool:
	if typeof(ev.get("bon")) == TYPE_BOOL:
		return bool(ev["bon"])
	return bool((ToileChaos.SORTS.get(str(ev.get("evenementChaos", "")), ["", false]) as Array)[1])


func _prevenir() -> void:
	if is_inside_tree() and not is_queued_for_deletion():
		voix_attendue.emit()


## Le pion saute haut et s’écrase sur la case ; tout se fige un instant, puis le sol tremble.
func _tomber(pion: Pion) -> void:
	if pion == null:
		await _attendre(CHUTE_S + FIGE_S)
		return
	var pied: Vector3 = plateau.position_pion_sur_case(pion.identifiant) if plateau.donnees.a_case(pion.case_id) and pion.identifiant != "" else pion.position
	Cadrage.viser(plateau, pied + Vector3(0, 0.9, 0), ZoneEcran.TAILLE_REF * Vector2(0.5, 0.52), plateau.yaw_pour_case(pion.case_id), 9.0, 38.0)
	pion.position = pied + Vector3(0, HAUT_CHUTE, 0)
	var t: Tween = pion.create_tween()
	t.tween_property(pion, "position", pied, CHUTE_S).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)
	await _attendre(CHUTE_S)
	pion.position = pied
	Sons.jouer("case_chaos")
	_anneau(pied, ToileChaos.ROUGE, 4.5, 0.6)
	toile.eclair = 0.85
	toile.regler_vignette(1.0, 0.0)
	plateau.process_mode = Node.PROCESS_MODE_DISABLED
	create_tween().tween_property(toile, "eclair", 0.0, FIGE_S)
	await _attendre(FIGE_S)
	plateau.process_mode = Node.PROCESS_MODE_INHERIT
	plateau.camera.secouer(0.45, 0.8)
	pion.encaisser()


## Sirène, ciel rouge, et le crâne qui monte devant l’image en claquant des dents.
func _alerter() -> void:
	Sons.jouer("sirene_chaos")
	plateau.interface.masquer_jeu(true)
	plateau.ciel_rouge(true, 0.35)
	_poser_crane()
	var t: Tween = create_tween().set_parallel(true)
	t.tween_property(_crane, "position:y", HAUT_CRANE, 0.45).from(-2.6).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	t.tween_method(func(v: float) -> void: toile.regler_vignette(1.0, v), 0.0, 1.0, 0.5)
	_claque = 1.0
	await _attendre(ALERTE_S - 0.25)
	var o: Tween = create_tween().set_parallel(true)
	o.tween_property(toile, "apparition", 1.0, 0.25).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	toile.place = DEPART_COURT if _courte else 0.0
	await _attendre(0.25)


## La roulette : un tic à chaque nom qui passe, de plus en plus lents.
func _tourner() -> void:
	var t: float = 0.0
	var depart: float = toile.place
	var duree: float = ROULETTE_COURTE_S if _courte else ROULETTE_S
	var vu: int = roundi(depart)
	var dernier_tic: float = -1.0
	_claque = 0.55
	while t < duree:
		await get_tree().process_frame
		t += get_process_delta_time()
		toile.place = ToileChaos.avancee(t / duree, depart)
		var rang: int = roundi(toile.place)
		if rang != vu and t - dernier_tic >= 0.05:
			Sons.jouer("roulette_tic")
			dernier_tic = t
		vu = rang
	toile.place = ToileChaos.TOURS
	_claque = 0.0
	await _attendre(SOUFFLE_S)


## Le verdict. Mauvais : le crâne avale l’image, puis la mâchoire claque. Bon : il s’enfuit, l’écran se réchauffe.
func _frapper(id: String, bon: bool) -> void:
	var t: Tween = create_tween().set_parallel(true)
	if bon:
		t.tween_property(_crane, "position:y", -3.2, 0.35).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_IN)
		plateau.ciel_rouge(false, 0.5)
		toile.regler_vignette(0.0, 0.0)
		Sons.jouer("verdict_bon")
	else:
		t.tween_property(_crane, "position", Vector3(0, 0.1, -1.1), 0.16).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)
		t.tween_property(self, "_ouverte", 1.0, 0.1)
		Sons.jouer("verdict_mauvais")
		plateau.camera.secouer(0.6, 1.0)
	toile.eclair = 1.0
	t.tween_property(toile, "eclair", 0.0, 0.3)
	t.tween_property(toile, "verdict", 1.0, VERDICT_S)
	await _attendre(0.4)
	if is_instance_valid(_crane):
		_crane.queue_free()
		_crane = null
	EffetsChaos.viser(plateau, id)
	await _attendre(VERDICT_S - 0.4 - 0.25)
	create_tween().tween_property(toile, "modulate:a", 0.0, 0.25)
	toile.regler_vignette(0.0, 0.0)
	plateau.ciel_rouge(false, 0.8)
	await _attendre(0.25)
	plateau.interface.masquer_jeu(false)


func _poser_crane() -> void:
	_crane = OutilsMesh.modele(CRANE, true, 4.0)
	_machoire = OutilsMesh.modele(MACHOIRE, true, 4.0)
	_crane.add_child(_machoire)
	for mi: Node in _crane.find_children("*", "MeshInstance3D", true, false):
		(mi as MeshInstance3D).cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	_crane.scale = Vector3.ONE * TAILLE_CRANE
	_crane.position = Vector3(0, -2.6, -PROFONDEUR)
	_crane.process_mode = Node.PROCESS_MODE_ALWAYS
	plateau.camera.add_child(_crane)


func _process(delta: float) -> void:
	_t += delta
	if not is_instance_valid(_crane):
		return
	# dix claquements à la seconde quand il est lancé ; la tête se balance un peu, il regarde la table
	var dents: float = absf(sin(_t * 15.0)) * _claque
	var ouvre: float = maxf(dents * 0.75, _ouverte * 1.5)
	_machoire.position.y = -0.22 * ouvre
	_machoire.rotation.x = 0.2 * ouvre
	_crane.rotation = Vector3(0.05 * sin(_t * 7.0) * _claque, 0.16 * sin(_t * 2.1), 0.05 * sin(_t * 3.3))
	var n: int = floori(_t * 15.0 / PI)
	if _claque > 0.0 and n != _claquements:
		_claquements = n
		if n % 2 == 0:
			Sons.jouer("crane_claque")


## Anneau qui s’élargit au sol (choc, souffle).
func _anneau(centre: Vector3, couleur: Color, rayon: float, duree: float) -> void:
	var tor: TorusMesh = TorusMesh.new()
	tor.inner_radius = 0.86
	tor.outer_radius = 1.0
	tor.rings = 40
	tor.ring_segments = 6
	var m: StandardMaterial3D = StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.albedo_color = couleur
	var a: MeshInstance3D = MeshInstance3D.new()
	a.mesh = tor
	a.material_override = m
	a.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	a.position = centre + Vector3(0, 0.15, 0)
	add_child(a)
	var t: Tween = a.create_tween().set_parallel(true)
	t.tween_property(a, "scale", Vector3(rayon, 1.6, rayon), duree).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
	t.tween_property(m, "albedo_color:a", 0.0, duree).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)
	t.chain().tween_callback(a.queue_free)


## Rend l’écran au plateau, quoi qu’il arrive : fin normale, délai dépassé, plateau reconstruit.
func ranger() -> void:
	if is_instance_valid(_crane):
		_crane.queue_free()
	_crane = null
	if is_instance_valid(toile):
		toile.queue_free()
	toile = null
	if not is_instance_valid(plateau) or not plateau.is_inside_tree():
		return
	plateau.process_mode = Node.PROCESS_MODE_INHERIT
	plateau.interface.masquer_jeu(false)
	plateau.ciel_rouge(false, 0.4)
	plateau.camera.calmer()


func _exit_tree() -> void:
	if toile != null:
		ranger()
