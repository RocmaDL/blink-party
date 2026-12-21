class_name Pion
extends Node3D
## Pion d’un joueur : un astre à deux yeux qui clignent, qui saute case par case.
## Les pieds sont à l’origine du nœud ; il regarde toujours vers la caméra (+Z).

signal pas_fini(index: int, position_arrivee: Vector3)
signal parcours_fini

const HAUTEUR_SAUT: float = 0.95
const TOON_FONDU: Shader = preload("res://shaders/toon_fondu.gdshader")
const CONTOUR_FONDU: Shader = preload("res://shaders/contour_fondu.gdshader")

var astre: String = "anneau"
var couleur: Color = Color.WHITE
var pseudo: String = ""
var identifiant: String = ""
var case_id: String = ""
var opacite: float = 1.0
var en_orbite: bool = false

var _corps: Node3D            # porte l’écrasement et le rebond
var _yeux: Array[Node3D] = []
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
	var res: Dictionary = Astres.construire(astre, couleur)
	var noeud: Node3D = res["noeud"]
	_corps.add_child(noeud)
	_ajouter_yeux(float(res["oeil_x"]), float(res["oeil_y"]), float(res["oeil_z"]))


## Change d’astre ou de couleur en cours de route : reconstruit le corps, garde pseudo, ombre et position.
func reconfigurer(nom_astre: String, couleur_joueur: Color) -> void:
	if _corps != null:
		remove_child(_corps)
		_corps.queue_free()
	_yeux.clear()
	_materiaux_opaques.clear()
	_construire_corps(nom_astre, couleur_joueur)
	if _etiquette != null:
		_etiquette.outline_modulate = couleur
	regler_opacite(opacite)


func _ajouter_yeux(ox: float, oy: float, oz: float) -> void:
	for cote: float in [-1.0, 1.0]:
		var oeil: Node3D = Node3D.new()
		oeil.position = Vector3(cote * ox, oy, oz)
		var blanc: MeshInstance3D = OutilsMesh.primitive(_ellipsoide(0.145), Astres.LAMPE, false)
		blanc.scale = Vector3(1.0, 1.15, 0.55)
		oeil.add_child(blanc)
		var pupille: MeshInstance3D = OutilsMesh.primitive(_ellipsoide(0.075), Astres.NUIT, false)
		pupille.position = Vector3(0.035, -0.04, 0.07)
		pupille.scale = Vector3(1.0, 1.1, 0.5)
		oeil.add_child(pupille)
		_corps.add_child(oeil)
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
	if _compteur != null:
		_compteur.visible = false


## Saute d’une case à l’autre : 0,45 s par case, arc amorti, écrasement à l’atterrissage.
func parcourir(positions: Array[Vector3], levees: Array = []) -> void:
	if _tween != null and _tween.is_valid():
		# Un parcours encore en cours est remplacé : on le termine pour que son attente reprenne.
		_tween.kill()
		parcours_fini.emit()
	if positions.is_empty():
		parcours_fini.emit()
		return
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
	if _corps != null:
		_corps.scale = Vector3.ONE


func _saut(t: float, a: Vector3, b: Vector3, levee: float = 0.0) -> void:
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
	var t: Tween = create_tween()
	t.tween_property(_corps, "scale", Vector3(1.14, 0.84, 1.14), 0.07)
	t.tween_property(_corps, "scale", Vector3.ONE, 0.14).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	pas_fini.emit(index, arrivee)


## Rebond d’arrivée (une fois la dernière case atteinte).
func rebondir() -> void:
	var t: Tween = create_tween()
	t.tween_property(_corps, "position:y", 0.55, 0.16).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
	t.tween_property(_corps, "position:y", 0.0, 0.2).set_trans(Tween.TRANS_BOUNCE).set_ease(Tween.EASE_OUT)


## Glisse vers une nouvelle place sur la case (partage de case), 0,36 s.
func glisser_vers(cible: Vector3, nouvelle_echelle: float) -> void:
	if _tween_decalage != null and _tween_decalage.is_valid():
		_tween_decalage.kill()
	_tween_decalage = create_tween()
	_tween_decalage.set_parallel(true)
	_tween_decalage.tween_property(self, "position", cible, 0.36).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN_OUT)
	_tween_decalage.tween_property(self, "scale", Vector3.ONE * nouvelle_echelle, 0.36)
	_echelle_base = nouvelle_echelle


## Attente du joueur actif : petit balancement lent.
func attente(active: bool) -> void:
	if _tween != null and _tween.is_valid() and active:
		return
	var t: Tween = create_tween()
	if active:
		t.set_loops(3)
		t.tween_property(_corps, "rotation:z", deg_to_rad(5), 0.45).set_trans(Tween.TRANS_SINE)
		t.tween_property(_corps, "rotation:z", deg_to_rad(-5), 0.9).set_trans(Tween.TRANS_SINE)
		t.tween_property(_corps, "rotation:z", 0.0, 0.45).set_trans(Tween.TRANS_SINE)
	else:
		t.tween_property(_corps, "rotation:z", 0.0, 0.2)
