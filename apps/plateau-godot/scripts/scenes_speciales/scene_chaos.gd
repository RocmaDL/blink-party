class_name SceneChaos
extends SceneSpeciale
## La case Chaos, en six secondes et demie (cinq à partir de la troisième fois dans la partie) : le pion s’écrase dessus et l’image
## se fige ; ciel presque noir, une médaille géante à deux faces (le crâne et le trèfle à quatre feuilles) tourne devant l’image
## pendant que la roulette des sorts défile puis ralentit ; au dernier cran elle hésite sur la tranche, puis montre la face du sort
## tiré ; le verdict tombe plein cadre ; puis le sort frappe sur le plateau (`EffetsChaos`). Les pièces et les déplacements qu’il
## entraîne sont d’autres événements, joués juste après. Tant que le sort n’est pas tombé, rien n’annonce un malheur.
##
## Le crâne et le trèfle sont de vrais modèles tenus devant la caméra du plateau ; ce qui s’écrit est dans `ToileChaos`.

const CRANE: String = "res://assets/modeles/crane.glb"
const MACHOIRE: String = "res://assets/modeles/crane_machoire.glb"
const TREFLE: String = "res://assets/modeles/trefle_chaos.glb"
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
## La page dit d’abord « Case Chaos. Bonne chance. » (`notion.chaos`, 2,47 s), puis le sort : prévenue ce temps-là avant le verdict,
## elle ne le souffle à personne.
const AVANT_VERDICT_S: float = 2.5
## Devant la caméra : profondeur de la médaille (m), sa taille, et son milieu au-dessus de celui de l’image.
const PROFONDEUR: float = 3.6
const TAILLE_OBJET: float = 0.53
const HAUT_OBJET: float = 0.26
## Part de la roulette à partir de laquelle il ne reste que le dernier cran : la médaille hésite sur la tranche.
const DERNIER_CRAN: float = 0.78
## Sur la tranche, les deux faces sont aplaties à cette part de leur épaisseur : on passe de l’une à l’autre sans saut.
const EPAISSEUR_TRANCHE: float = 0.18

## Le verdict approche : la page peut commencer à parler.
signal voix_attendue
## Le verdict est tombé : sa phrase passe dans le bandeau, le sort frappe.
signal frappe

var toile: ToileChaos
var _objet: Node3D              # la médaille : porte le crâne devant et le trèfle derrière
var _crane: Node3D
var _trefle: Node3D
var _machoire: Node3D
var _angle: float = 0.0          # tour de la médaille (rad) : 0, le crâne fait face ; π, le trèfle
var _lancee: float = 0.0         # vitesse propre de la médaille (rad/s), avant la roulette
var _claque: float = 0.0          # force du claquement des dents
var _ouverte: float = 0.0         # gueule ouverte, 0 à 1
var _t: float = 0.0
var _claquements: int = 0
var _courte: bool = false
var _graine: int = 0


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
	_graine = absi(hash(str(params.get("id", ""))))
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


## La face tournée vers la table à l’angle `a`.
static func face_trefle(a: float) -> bool:
	return cos(a) < 0.0


## L’angle, le plus proche de `depuis`, qui montre la face du camp.
static func angle_final(bon: bool, depuis: float) -> float:
	var face: float = PI if bon else 0.0
	return face + TAU * roundf((depuis - face) / TAU)


## L’angle à la part `u` de la roulette : lancé depuis `depart`, il ralentit jusqu’à la tranche `bord`, puis hésite autour d’elle
## et s’y arrête.
static func angle_roulette(u: float, depart: float, bord: float) -> float:
	if u < DERNIER_CRAN:
		return lerpf(depart, bord, 1.0 - pow(1.0 - clampf(u / DERNIER_CRAN, 0.0, 1.0), 2.3))
	var w: float = clampf((u - DERNIER_CRAN) / (1.0 - DERNIER_CRAN), 0.0, 1.0)
	return bord + 0.5 * sin(w * TAU * 1.5) * (1.0 - w)


func face_montree_trefle() -> bool:
	return face_trefle(_angle)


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
	_anneau(pied, ToileChaos.LAMPE, 4.5, 0.6)
	toile.eclair = 0.85
	toile.regler_vignette(1.0, 0.0)
	plateau.process_mode = Node.PROCESS_MODE_DISABLED
	create_tween().tween_property(toile, "eclair", 0.0, FIGE_S)
	await _attendre(FIGE_S)
	plateau.process_mode = Node.PROCESS_MODE_INHERIT
	plateau.camera.secouer(0.45, 0.8)
	pion.encaisser()


## Ciel presque noir, et la médaille qui monte devant l’image en tournant déjà : on ne sait pas de quel côté elle tombera.
func _alerter() -> void:
	plateau.interface.masquer_jeu(true)
	plateau.ciel_rouge(true, 0.35, Crepuscule.TENDU)
	_poser_objet()
	var t: Tween = create_tween().set_parallel(true)
	t.tween_property(_objet, "position:y", HAUT_OBJET, 0.45).from(-2.6).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	t.tween_method(func(v: float) -> void: toile.regler_vignette(1.0, v), 0.0, 1.0, 0.5)
	_claque = 1.0
	_lancee = 16.0
	await _attendre(ALERTE_S - 0.25)
	var o: Tween = create_tween().set_parallel(true)
	o.tween_property(toile, "apparition", 1.0, 0.25).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	toile.place = DEPART_COURT if _courte else 0.0
	await _attendre(0.25)


## La roulette : un tic à chaque nom qui passe, de plus en plus lents, et la médaille ralentit avec elle.
func _tourner() -> void:
	var t: float = 0.0
	var depart: float = toile.place
	var duree: float = ROULETTE_COURTE_S if _courte else ROULETTE_S
	var vu: int = roundi(depart)
	var dernier_tic: float = -1.0
	_claque = 0.55
	_lancee = 0.0
	# la tranche d’arrivée, quelques tours plus loin : d’un côté ou de l’autre, au hasard, sans rapport avec le sort
	var a0: float = _angle
	var bord: float = PI * (ceilf(a0 / PI) + (4.0 if _courte else 8.0) + float(_graine % 2) + 0.5)
	while t < duree:
		await get_tree().process_frame
		t += get_process_delta_time()
		toile.place = ToileChaos.avancee(t / duree, depart)
		_angle = angle_roulette(t / duree, a0, bord)
		var rang: int = roundi(toile.place)
		if rang != vu and t - dernier_tic >= 0.05:
			Sons.jouer("roulette_tic")
			dernier_tic = t
		vu = rang
	toile.place = ToileChaos.TOURS
	_angle = bord
	_claque = 0.0
	await _attendre(SOUFFLE_S)


## Le verdict. Mauvais : le crâne se montre, avale l’image, puis la mâchoire claque. Bon : le trèfle vient en grand, fait un tour et
## s’épanouit, l’écran passe au vert.
func _frapper(id: String, bon: bool) -> void:
	var t: Tween = create_tween().set_parallel(true)
	if bon:
		t.tween_property(self, "_angle", angle_final(true, _angle) + TAU, 0.55).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
		t.tween_property(_objet, "scale", Vector3.ONE * TAILLE_OBJET * 1.3, 0.55).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
		t.tween_property(_objet, "position:y", HAUT_OBJET - 0.12, 0.4).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
		plateau.ciel_rouge(true, 0.0, Crepuscule.CHANCE)
		toile.regler_teintes(ToileChaos.VERT, ToileChaos.VERT)
		toile.regler_vignette(1.0, 0.0)
		Sons.jouer("verdict_bon")
	else:
		plateau.ciel_rouge(true, 0.0, Crepuscule.CHAOS)
		toile.regler_teintes(ToileChaos.SANG, ToileChaos.SANG)
		t.tween_property(self, "_angle", angle_final(false, _angle), 0.1)
		t.tween_property(_objet, "position", Vector3(0, 0.1, -1.1), 0.16).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)
		t.tween_property(self, "_ouverte", 1.0, 0.1)
		Sons.jouer("verdict_mauvais")
		plateau.camera.secouer(0.6, 1.0)
	toile.eclair = 1.0 if not bon else 0.7
	t.tween_property(toile, "eclair", 0.0, 0.3)
	t.tween_property(toile, "verdict", 1.0, VERDICT_S)
	await _attendre(0.4)
	if not bon:
		_retirer_objet()
	EffetsChaos.viser(plateau, id)
	await _attendre(VERDICT_S - 0.4 - 0.25)
	create_tween().tween_property(toile, "modulate:a", 0.0, 0.25)
	if is_instance_valid(_objet):
		create_tween().tween_property(_objet, "scale", Vector3.ONE * 0.01, 0.25).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_IN)
	toile.regler_vignette(0.0, 0.0)
	plateau.ciel_rouge(false, 0.8, Crepuscule.CHANCE if bon else Crepuscule.CHAOS)
	await _attendre(0.25)
	_retirer_objet()
	plateau.interface.masquer_jeu(false)


func _poser_objet() -> void:
	_objet = Node3D.new()
	_crane = OutilsMesh.modele(CRANE, true, 4.0)
	_machoire = OutilsMesh.modele(MACHOIRE, true, 4.0)
	_crane.add_child(_machoire)
	_trefle = OutilsMesh.modele(TREFLE, true, 4.0)
	_trefle.rotation.y = PI    # au dos du crâne : un demi-tour de la médaille le met face à la table
	_objet.add_child(_crane)
	_objet.add_child(_trefle)
	for mi: Node in _objet.find_children("*", "MeshInstance3D", true, false):
		(mi as MeshInstance3D).cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	_objet.scale = Vector3.ONE * TAILLE_OBJET
	_objet.position = Vector3(0, -2.6, -PROFONDEUR)
	_objet.process_mode = Node.PROCESS_MODE_ALWAYS
	plateau.camera.add_child(_objet)
	_orienter()


func _retirer_objet() -> void:
	if is_instance_valid(_objet):
		_objet.queue_free()
	_objet = null


## Une seule face à la fois, aplatie à mesure qu’elle se présente de profil.
func _orienter() -> void:
	var dos: bool = face_trefle(_angle)
	var epais: float = lerpf(EPAISSEUR_TRANCHE, 1.0, absf(cos(_angle)))
	_crane.visible = not dos
	_trefle.visible = dos
	_crane.scale = Vector3(1, 1, epais)
	_trefle.scale = Vector3(1, 1, epais)


func _process(delta: float) -> void:
	_t += delta
	if not is_instance_valid(_objet):
		return
	_angle += _lancee * delta
	# dix claquements à la seconde quand il est lancé, et seulement quand le crâne regarde la table ; il se balance un peu
	var face: bool = cos(_angle) > 0.8
	var dents: float = absf(sin(_t * 15.0)) * _claque * float(face)
	var ouvre: float = maxf(dents * 0.75, _ouverte * 1.5)
	_machoire.position.y = -0.22 * ouvre
	_machoire.rotation.x = 0.2 * ouvre
	_objet.rotation = Vector3(0.05 * sin(_t * 7.0) * _claque, _angle + 0.16 * sin(_t * 2.1), 0.05 * sin(_t * 3.3))
	_orienter()
	var n: int = floori(_t * 15.0 / PI)
	if _claque > 0.0 and face and n != _claquements:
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
	_retirer_objet()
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
