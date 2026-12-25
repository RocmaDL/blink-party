class_name Pion
extends Node3D
## Pion d’un joueur : un astre à deux yeux qui clignent, qui saute case par case.
## Les pieds sont à l’origine du nœud. Il tourne sur lui-même pour regarder la caméra : on voit toujours son visage.

signal pas_fini(index: int, position_arrivee: Vector3)
signal parcours_fini

const HAUTEUR_SAUT: float = 0.95
## Vitesse (par seconde) à laquelle le pion se tourne vers la caméra.
const VITESSE_REGARD: float = 7.0
## Caméra d’un lieu hors du plateau (Station, podium) : pions et cases du plateau ne se tournent pas vers elle.
const CAMERA_A_PART: StringName = &"camera_hors_plateau"
## La vie au repos : chaque pion respire (à peine), celui dont c’est le tour respire plus fort et se balance.
const SOUFFLE_S: float = 2.7
const SOUFFLE_REPOS: float = 0.016
const SOUFFLE_ATTENTE: float = 0.034
const BALANCEMENT_ATTENTE_DEG: float = 4.5
## Course des pupilles dans le blanc de l’œil (m) et distance à laquelle le regard est à mi-course.
const COURSE_REGARD: Vector2 = Vector2(0.046, 0.058)
const DEMI_COURSE_M: float = 1.6
const VITESSE_PUPILLES: float = 9.0
const TOON_FONDU: Shader = preload("res://shaders/toon_fondu.gdshader")
const CONTOUR_FONDU: Shader = preload("res://shaders/contour_fondu.gdshader")

var astre: String = "anneau"
var couleur: Color = Color.WHITE
var pseudo: String = ""
var identifiant: String = ""
var case_id: String = ""
var opacite: float = 1.0
var en_orbite: bool = false
## Vrai dans les lieux à part : il garde l’angle qu’on lui a donné. Sans cela, le temps que leur caméra prenne la main,
## il se tournerait vers celle du plateau, et montrerait son dos.
var fige: bool = false

## Vrai quand `EtiquettesPions` dessine le pseudo et le compteur à l’écran : les Label3D restent alors cachés
## (ils servent encore au quai du lobby). Les quatre champs suivants disent ce qu’il faut dessiner.
var etiquette_externe: bool = false:
	set(v):
		if v == etiquette_externe:
			return
		etiquette_externe = v
		if _etiquette != null:
			_etiquette.visible = pseudo_visible and not v
		if _compteur != null:
			_compteur.visible = compteur_visible and not v
var pseudo_visible: bool = false
var pseudo_discret: bool = false
var compteur_visible: bool = false
var compteur_valeur: int = 0

var _corps: Node3D            # porte l’écrasement et le rebond
var _souffle: Node3D          # dans le corps : respiration et balancement, sans gêner les bonds
var _yeux: Array[Node3D] = []
var _pupilles: Array[Node3D] = []
var _temps: float = randf() * 20.0    # chacun son souffle : jamais tous ensemble
var _attend: float = 0.0              # 0 au repos, 1 quand c’est à lui de jouer
var _attend_voulu: float = 0.0
var _attend_jusqu_a: float = INF
var _cible_regard: Node3D = null
var _marche: Vector3 = Vector3.ZERO   # direction du saut en cours : il regarde où il va
var _regard: Vector2 = Vector2.ZERO
var _etiquette: Label3D
var _compteur: Label3D
var _tween: Tween
var _tween_decalage: Tween
var _clignement: Timer
var _echelle_base: float = 1.0
var _materiaux_opaques: Dictionary = {}   # id du maillage -> matériau opaque d’origine
var hauteur: float = 1.5
var decalage_etiquette: float = 0.0:
	set(v):
		decalage_etiquette = v
		if _etiquette != null:
			_etiquette.position.y = hauteur + 0.85 + v


func configurer(nom_astre: String, couleur_joueur: Color) -> void:
	_construire_corps(nom_astre, couleur_joueur)
	# ombre portée simple au sol (disque sombre) pour ancrer le pion
	var ombre: MeshInstance3D = MeshInstance3D.new()
	var d: CylinderMesh = CylinderMesh.new()
	d.top_radius = 0.55
	d.bottom_radius = 0.55
	d.height = 0.01
	d.radial_segments = 20
	ombre.mesh = d
	var m: StandardMaterial3D = StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.albedo_color = Color(0.055, 0.086, 0.322, 0.4)
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	ombre.material_override = m
	ombre.position.y = 0.02
	ombre.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(ombre)
	_clignement = Timer.new()
	_clignement.one_shot = true
	_clignement.timeout.connect(_cligner)
	add_child(_clignement)
	_clignement.start(randf_range(1.0, 4.0))


func _construire_corps(nom_astre: String, couleur_joueur: Color) -> void:
	astre = nom_astre
	couleur = couleur_joueur
	_corps = Node3D.new()
	_corps.name = "Corps"
	add_child(_corps)
	move_child(_corps, 0)
	_souffle = Node3D.new()
	_souffle.name = "Souffle"
	_corps.add_child(_souffle)
	var res: Dictionary = Astres.construire(astre, couleur)
	var noeud: Node3D = res["noeud"]
	_souffle.add_child(noeud)
	_ajouter_yeux(res["yeux"], float(res["inclinaison"]))


## Change d’astre ou de couleur en cours de route : reconstruit le corps, garde pseudo, ombre et position.
func reconfigurer(nom_astre: String, couleur_joueur: Color) -> void:
	if _corps != null:
		remove_child(_corps)
		_corps.queue_free()
	_yeux.clear()
	_pupilles.clear()
	_materiaux_opaques.clear()
	_construire_corps(nom_astre, couleur_joueur)
	if _etiquette != null:
		_etiquette.outline_modulate = couleur
	regler_opacite(opacite)


func _process(delta: float) -> void:
	if _corps == null:
		return
	_respirer(delta)
	var camera: Camera3D = get_viewport().get_camera_3d() if is_inside_tree() else null
	if camera == null:
		return
	_suivre_du_regard(camera, delta)
	if fige or camera.is_in_group(CAMERA_A_PART):
		return
	var vers: Vector3 = camera.global_basis.z    # l’arrière de la caméra : du plateau vers le spectateur
	if Vector2(vers.x, vers.z).length() < 0.05:
		return
	var parent: Node3D = get_parent() as Node3D
	var voulu: float = atan2(vers.x, vers.z) - (parent.global_rotation.y if parent != null else 0.0)
	rotation.y = lerp_angle(rotation.y, voulu, 1.0 - exp(-VITESSE_REGARD * delta))


## Il gonfle et se tasse à volume constant, les pieds au sol. Aucun maillage recalculé : une échelle et un angle.
func _respirer(delta: float) -> void:
	_temps += delta
	if _temps > _attend_jusqu_a:
		_attend_voulu = 0.0
	_attend = move_toward(_attend, _attend_voulu, delta * 2.5)
	var s: float = 1.0 + lerpf(SOUFFLE_REPOS, SOUFFLE_ATTENTE, _attend) * sin(_temps * TAU / SOUFFLE_S)
	var large: float = 1.0 / sqrt(s)
	_souffle.scale = Vector3(large, s, large)
	_souffle.rotation.z = deg_to_rad(BALANCEMENT_ATTENTE_DEG) * _attend * sin(_temps * TAU / 1.9)


## Les pupilles glissent vers ce qui compte : la case où il saute, sinon la cible donnée par `regarder`,
## sinon la caméra. Tous les pions tournés vers celui qui joue disent au salon où regarder.
func _suivre_du_regard(camera: Camera3D, delta: float) -> void:
	var vers: Vector3 = _marche
	if vers == Vector3.ZERO and _cible_regard != null and is_instance_valid(_cible_regard) and _cible_regard.is_inside_tree():
		vers = _cible_regard.global_position - global_position
	var voulu: Vector2 = Vector2.ZERO
	if vers != Vector3.ZERO:
		var a_l_ecran: Vector2 = Vector2(vers.dot(camera.global_basis.x), vers.dot(camera.global_basis.y))
		voulu = a_l_ecran / (a_l_ecran.length() + DEMI_COURSE_M)
	_regard = _regard.lerp(voulu, 1.0 - exp(-VITESSE_PUPILLES * delta))
	for pupille: Node3D in _pupilles:
		pupille.position = Vector3(_regard.x * COURSE_REGARD.x, _regard.y * COURSE_REGARD.y, 0.0)


## Donne quelque chose à regarder (le pion qui joue, le dé) ; `null` : la caméra.
func regarder(cible: Node3D) -> void:
	_cible_regard = cible if cible != self else null


## Deux yeux sur les ancres du modèle : blanc cerné de nuit, pupille et reflet. Séparés du corps pour cligner.
func _ajouter_yeux(places: Array[Vector3], inclinaison: float) -> void:
	for place: Vector3 in places:
		var oeil: Node3D = Node3D.new()
		oeil.position = place
		oeil.rotation_degrees.x = -inclinaison
		var blanc: MeshInstance3D = OutilsMesh.primitive(_ellipsoide(0.160), Astres.LAMPE, true, 3.0)
		blanc.scale = Vector3(1.0, 1.24, 0.55)
		oeil.add_child(blanc)
		var regard: Node3D = Node3D.new()
		oeil.add_child(regard)
		_pupilles.append(regard)
		var pupille: MeshInstance3D = OutilsMesh.primitive(_ellipsoide(0.092), Astres.NUIT, false)
		pupille.position = Vector3(0.022, -0.022, 0.062)
		pupille.scale = Vector3(1.0, 1.14, 0.5)
		regard.add_child(pupille)
		var reflet: MeshInstance3D = OutilsMesh.primitive(_ellipsoide(0.032), Astres.LAMPE, false)
		reflet.position = Vector3(-0.012, 0.028, 0.104)
		reflet.scale = Vector3(1.0, 1.0, 0.5)
		regard.add_child(reflet)
		_souffle.add_child(oeil)
		_yeux.append(oeil)


func _ellipsoide(r: float) -> SphereMesh:
	var s: SphereMesh = SphereMesh.new()
	s.radius = r
	s.height = r * 2.0
	s.radial_segments = 16
	s.rings = 8
	return s


func _cligner() -> void:
	var t: Tween = create_tween()
	for oeil: Node3D in _yeux:
		t.parallel().tween_property(oeil, "scale:y", 0.1, 0.06)
	for oeil: Node3D in _yeux:
		t.parallel().tween_property(oeil, "scale:y", 1.0, 0.09).set_delay(0.09)
	_clignement.start(randf_range(4.0, 9.0))


func regler_echelle(e: float) -> void:
	_echelle_base = e
	scale = Vector3.ONE * e


## Pseudo en pastille au-dessus de la tête. `discret` : pastille réduite (pions qui ne jouent pas),
## pour que le pseudo de chaque pion reste lisible sans voler la vedette au joueur actif.
func afficher_pseudo(visible_: bool, discret: bool = false) -> void:
	pseudo_visible = visible_
	pseudo_discret = discret
	if etiquette_externe:
		if _etiquette != null:
			_etiquette.visible = false
		return
	if _etiquette == null:
		_etiquette = Label3D.new()
		_etiquette.font = Polices.texte(700)
		_etiquette.font_size = 88
		_etiquette.pixel_size = 0.0068
		_etiquette.outline_size = 36
		_etiquette.outline_modulate = couleur
		_etiquette.modulate = Astres.NUIT
		_etiquette.billboard = BaseMaterial3D.BILLBOARD_ENABLED
		_etiquette.no_depth_test = true
		_etiquette.render_priority = 5
		_etiquette.position = Vector3(0, hauteur + 0.85 + decalage_etiquette, 0)
		add_child(_etiquette)
	_etiquette.text = pseudo + ("\nen orbite" if en_orbite else "")
	_etiquette.modulate.a = opacite * (0.85 if discret else 1.0)
	_etiquette.scale = Vector3.ONE * (0.72 if discret else 1.0)
	_etiquette.render_priority = 4 if discret else 5
	_etiquette.visible = visible_


func afficher_orbite(orbite: bool) -> void:
	en_orbite = orbite
	if _etiquette != null:
		_etiquette.text = pseudo + ("\nen orbite" if en_orbite else "")


func regler_opacite(valeur: float) -> void:
	opacite = clampf(valeur, 0.0, 1.0)
	for noeud: Node in find_children("*", "MeshInstance3D", true, false):
		(noeud as MeshInstance3D).transparency = 1.0 - opacite
	_regler_fondu_corps()
	if _etiquette != null:
		_etiquette.modulate.a = opacite


## Le matériau toon est opaque : sous 100 %, le corps passe sur des variantes à opacité (contour compris).
func _regler_fondu_corps() -> void:
	if _corps == null:
		return
	for noeud: Node in _corps.find_children("*", "MeshInstance3D", true, false):
		var maillage: MeshInstance3D = noeud as MeshInstance3D
		var cle: int = maillage.get_instance_id()
		if opacite >= 0.999:
			if _materiaux_opaques.has(cle):
				maillage.material_override = _materiaux_opaques[cle]
				_materiaux_opaques.erase(cle)
			continue
		var actuel: ShaderMaterial = maillage.material_override as ShaderMaterial
		if actuel == null:
			continue
		if not _materiaux_opaques.has(cle):
			if actuel.shader != OutilsMesh.TOON:
				continue
			_materiaux_opaques[cle] = actuel
			var fondu: ShaderMaterial = actuel.duplicate() as ShaderMaterial
			fondu.shader = TOON_FONDU
			if actuel.next_pass != null:
				var trait_fondu: ShaderMaterial = actuel.next_pass.duplicate() as ShaderMaterial
				trait_fondu.shader = CONTOUR_FONDU
				fondu.next_pass = trait_fondu
			maillage.material_override = fondu
			actuel = fondu
		actuel.set_shader_parameter("opacite", opacite)
		if actuel.next_pass != null:
			(actuel.next_pass as ShaderMaterial).set_shader_parameter("opacite", opacite)


## Compteur de pas restants au-dessus de la tête.
func afficher_compteur(valeur: int, visible_: bool = true) -> void:
	compteur_valeur = valeur
	compteur_visible = visible_
	if etiquette_externe:
		if _compteur != null:
			_compteur.visible = false
		return
	if _compteur == null:
		_compteur = Label3D.new()
		_compteur.font = Polices.titre(800)
		_compteur.font_size = 160
		_compteur.pixel_size = 0.0095
		_compteur.outline_size = 44
		_compteur.outline_modulate = Astres.NUIT
		_compteur.modulate = Astres.LAMPE
		_compteur.billboard = BaseMaterial3D.BILLBOARD_ENABLED
		_compteur.no_depth_test = true
		_compteur.render_priority = 6
		_compteur.position = Vector3(0, hauteur + 1.35, 0)
		add_child(_compteur)
	_compteur.text = str(valeur)
	_compteur.visible = visible_


func masquer_compteur() -> void:
	compteur_visible = false
	if _compteur != null:
		_compteur.visible = false


## Saute d’une case à l’autre : 0,45 s par case, arc amorti, écrasement à l’atterrissage.
func parcourir(positions: Array[Vector3], levees: Array = []) -> void:
	if _tween_decalage != null and _tween_decalage.is_valid():    # il revenait à sa place : la marche part de là où il est
		_tween_decalage.kill()
		scale = Vector3.ONE * _echelle_base
	if _tween != null and _tween.is_valid():
		# Un parcours encore en cours est remplacé : on le termine pour que son attente reprenne.
		_tween.kill()
		parcours_fini.emit()
	if positions.is_empty():
		parcours_fini.emit()
		return
	attente(false)
	var duree: float = Rythme.duree("saut_case")
	_tween = create_tween()
	var depart: Vector3 = position
	for i: int in range(positions.size()):
		var arrivee: Vector3 = positions[i]
		var levee: float = float(levees[i]) if i < levees.size() else 0.0
		_tween.tween_method(_saut.bind(depart, arrivee, levee), 0.0, 1.0, duree)
		_tween.tween_callback(_atterrir.bind(i, arrivee))
		depart = arrivee
	_tween.tween_callback(parcours_fini.emit)


## Arrête le parcours en cours sur place, sans rien émettre (voir `AnimateurPlateau.interrompre`).
func arreter_parcours() -> void:
	if _tween != null and _tween.is_valid():
		_tween.kill()
	_tween = null
	_marche = Vector3.ZERO
	if _corps != null:
		_corps.scale = Vector3.ONE


func _saut(t: float, a: Vector3, b: Vector3, levee: float = 0.0) -> void:
	_marche = b - a
	if levee > 0.0:
		position = Navettes.point_courbe(a, b, levee, t)    # arc de navette
	else:
		var p: Vector3 = a.lerp(b, t)
		var arc: float = 4.0 * t * (1.0 - t) * HAUTEUR_SAUT
		position = Vector3(p.x, p.y + arc, p.z)
	# étirement en l’air, léger
	var s: float = 1.0 + 0.1 * sin(t * PI)
	_corps.scale = Vector3(1.0 / sqrt(s), s, 1.0 / sqrt(s))


func _atterrir(index: int, arrivee: Vector3) -> void:
	position = arrivee
	_marche = Vector3.ZERO
	var t: Tween = create_tween()
	t.tween_property(_corps, "scale", Vector3(1.14, 0.84, 1.14), 0.07)
	t.tween_property(_corps, "scale", Vector3.ONE, 0.14).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	pas_fini.emit(index, arrivee)


## Rebond d’arrivée (une fois la dernière case atteinte).
func rebondir() -> void:
	var t: Tween = create_tween()
	t.tween_property(_corps, "position:y", 0.55, 0.16).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
	t.tween_property(_corps, "position:y", 0.0, 0.2).set_trans(Tween.TRANS_BOUNCE).set_ease(Tween.EASE_OUT)


## Grande joie (Blink gagné, victoire) : deux bonds en tournoyant, écrasé au départ et à l’arrivée.
func feter(bonds: int = 2) -> void:
	var t: Tween = create_tween()
	for i: int in range(bonds):
		t.tween_property(_corps, "scale", Vector3(1.14, 0.8, 1.14), 0.1).set_trans(Tween.TRANS_SINE)
		t.tween_property(_corps, "scale", Vector3(0.94, 1.1, 0.94), 0.1)
		t.parallel().tween_property(_corps, "position:y", 1.05, 0.24).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
		t.parallel().tween_property(_corps, "rotation:y", TAU * float(i + 1), 0.46).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN_OUT)
		t.parallel().tween_property(_corps, "position:y", 0.0, 0.22).set_delay(0.24).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)
	t.tween_property(_corps, "scale", Vector3(1.12, 0.84, 1.12), 0.08)
	t.tween_property(_corps, "scale", Vector3.ONE, 0.3).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	t.tween_callback(func() -> void: _corps.rotation.y = 0.0)


## Mauvaise surprise (pièces perdues, Blink chipé) : il se tasse et secoue la tête.
func encaisser() -> void:
	var t: Tween = create_tween()
	t.tween_property(_corps, "scale", Vector3(1.1, 0.86, 1.1), 0.1).set_trans(Tween.TRANS_SINE)
	for a: float in [14.0, -14.0, 9.0, -5.0, 0.0]:
		t.tween_property(_corps, "rotation:y", deg_to_rad(a), 0.09).set_trans(Tween.TRANS_SINE)
	t.tween_property(_corps, "scale", Vector3.ONE, 0.28).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)


## Glisse vers une nouvelle place sur la case (partage de case), 0,36 s.
func glisser_vers(cible: Vector3, nouvelle_echelle: float) -> void:
	if _tween_decalage != null and _tween_decalage.is_valid():
		_tween_decalage.kill()
	_tween_decalage = create_tween()
	_tween_decalage.set_parallel(true)
	_tween_decalage.tween_property(self, "position", cible, 0.36).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN_OUT)
	_tween_decalage.tween_property(self, "scale", Vector3.ONE * nouvelle_echelle, 0.36)
	_echelle_base = nouvelle_echelle


## C’est à lui de jouer : il respire plus fort et se balance, jusqu’à `attente(false)`, son départ ou `duree` secondes.
func attente(active: bool, duree: float = INF) -> void:
	if active and _tween != null and _tween.is_valid():
		return
	_attend_voulu = 1.0 if active else 0.0
	_attend_jusqu_a = _temps + duree if active else INF
