class_name EffetsChaos
extends RefCounted
## Le sort frappe sur le plateau, juste après le verdict : un geste court et reconnaissable pour chaque sort marquant. Les pièces, les
## déplacements et les objets qui changent vraiment de main sont les événements suivants ; ici, on ne montre que le coup.
## Une seconde pour chacun. Ce qui est posé dans la scène (`SceneChaos`) part avec elle ; fumée, pièces et étincelles finissent de
## retomber sur le plateau et se retirent seules. La cage de la prison reste (`Cage`).

const DUREE_S: float = 1.0
const FER: Color = Color("3A3F5C")
const FEU: Color = Color("FF9A3D")
const FUMEE: Color = Color("6A6F86")
const JAUNE: Color = Color("FFD23F")
const PIECE: String = "res://assets/modeles/piece.glb"
const PAQUET: String = "res://assets/modeles/paquet.glb"
const BLINK: String = "res://assets/modeles/blink.glb"
## Portée du souffle de la bombe (m) : cinq cases environ.
const SOUFFLE_M: float = 13.0


## Ces sorts frappent toute la table : la caméra les réunit pendant que le verdict couvre l’image, pour ne rien rater du geste.
const POUR_TOUS: Array[String] = ["impot", "pluie", "purge"]


static func viser(p: Plateau, id: String) -> void:
	if POUR_TOUS.has(id):
		Cadrage.joueurs(p, p.pions.keys(), true)    # comme sous un titre : il faut de la place au-dessus des têtes


static func jouer(s: SceneChaos, id: String, bon: bool, pion: Pion) -> void:
	if pion == null:
		return
	var pied: Vector3 = pion.position
	match id:
		"bombe":
			await _bombe(s, pion, pied)
		"prison":
			await _prison(s, pion)
		"braquage", "impot":
			await _aspirer(s, pion, id == "impot")
		"jackpot", "pluie":
			await _pluie(s, pion, pied, id == "pluie")
		"purge":
			await _purge(s)
		"blink_perdu":
			await _arracher(s, pion, pied)
		"blink_cadeau":
			await _offrir(s, pion, pied)
		"retour_depart":
			await _catapulter(s, pion, pied)
		"boulet":
			await _boulet(s, pion, pied)
		_:
			if bon:
				pion.feter()
				EffetEtincelles.jaillir(s.plateau, pied + Vector3(0, 1.0, 0), ToileChaos.CHAUD)
			else:
				s.plateau.camera.secouer(0.25, 0.5)
				pion.encaisser()
			await s._attendre(DUREE_S)


# ---------------------------------------------------------------- les gestes

static func _bombe(s: SceneChaos, pion: Pion, pied: Vector3) -> void:
	s.plateau.camera.zoom(17.0, 44.0)
	Sons.jouer("explosion_plateau")
	var boule: MeshInstance3D = _boule(s, pied + Vector3(0, 0.8, 0), Color(FEU, 0.95))
	var t: Tween = boule.create_tween().set_parallel(true)
	t.tween_property(boule, "scale", Vector3.ONE * 4.2, 0.32).from(Vector3.ONE * 0.3).set_trans(Tween.TRANS_EXPO).set_ease(Tween.EASE_OUT)
	t.tween_property(boule.material_override, "albedo_color", Color(ToileChaos.ROUGE, 0.0), 0.55).set_delay(0.12)
	t.chain().tween_callback(boule.queue_free)
	s._anneau(pied, ToileChaos.LAMPE, SOUFFLE_M, 0.75)
	_fumee(s, pied + Vector3(0, 0.6, 0), 34, 3.4)
	s.plateau.camera.secouer(0.9, 1.1)
	for autre: Pion in s.plateau.pions.values():
		if autre.visible and autre.position.distance_to(pied) < SOUFFLE_M:
			autre.encaisser()
	await s._attendre(DUREE_S)


## Des barreaux tombent tout autour de lui, un par un, puis le couvercle. La cage reste : il passera son prochain tour.
static func _prison(s: SceneChaos, pion: Pion) -> void:
	Cage.poser(pion, true)
	await s._attendre(0.52)
	s.plateau.camera.secouer(0.35, 0.4)
	pion.encaisser()
	await s._attendre(DUREE_S - 0.52)


## Ses pièces sont aspirées vers le ciel (l’impôt : celles de tout le monde).
static func _aspirer(s: SceneChaos, pion: Pion, tous: bool) -> void:
	Sons.jouer("piege")
	var cibles: Array = s.plateau.pions.values() if tous else [pion]
	for salve: int in range(2):    # deux salves : les pièces filent vite hors de l’image
		for p: Pion in cibles:
			if p.visible:
				if salve == 0:
					p.encaisser()
				var tete: Vector3 = p.position + Vector3(0, 0.8, 0)
				var e: EffetTrajet = EffetTrajet.lancer(s.plateau, tete, tete + Vector3(0, 6.5, 0), 3 if tous else 9, DUREE_S * 0.65, false, 0.0)
				e.reparent(s)
		await s._attendre(DUREE_S * (0.3 if salve == 0 else 0.7))


## Des pièces tombent du ciel : une colonne serrée pour le jackpot, tout le plateau pour la pluie.
static func _pluie(s: SceneChaos, pion: Pion, pied: Vector3, partout: bool) -> void:
	Sons.jouer("jackpot_pieces")
	var a: Vector3 = pied
	var b: Vector3 = pied
	if partout:    # il pleut au-dessus de la table entière, là où regarde la caméra
		for autre: Pion in s.plateau.pions.values():
			if autre.visible:
				a = a.min(autre.position)
				b = b.max(autre.position)
	var centre: Vector3 = (a + b) * 0.5
	var large: Vector3 = (b - a) * 0.5 + Vector3(2.5, 0, 2.5)
	var p: CPUParticles3D = CPUParticles3D.new()
	p.amount = 70
	p.one_shot = true
	p.explosiveness = 0.25
	p.lifetime = 1.3
	p.mesh = _maillage(PIECE)
	p.emission_shape = CPUParticles3D.EMISSION_SHAPE_BOX
	p.emission_box_extents = Vector3(minf(large.x, 14.0), 0.5, minf(large.z, 10.0)) if partout else Vector3(1.9, 0.5, 1.9)
	p.direction = Vector3.DOWN
	p.spread = 4.0
	p.initial_velocity_min = 3.0
	p.initial_velocity_max = 5.0
	p.gravity = Vector3(0, -11.0, 0)
	p.angular_velocity_min = -300.0
	p.angular_velocity_max = 300.0
	p.scale_amount_min = 1.1 if partout else 0.8
	p.scale_amount_max = 1.7 if partout else 1.1
	p.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	p.position = centre + Vector3(0, 9.0, 0)
	s.plateau.add_child(p)
	p.finished.connect(p.queue_free)
	p.emitting = true
	for autre: Pion in (s.plateau.pions.values() if partout else [pion]):
		if autre.visible:
			autre.feter()
	EffetEtincelles.jaillir(s.plateau, pied + Vector3(0, 0.8, 0), ToileChaos.CHAUD, 40)
	await s._attendre(DUREE_S)


## Le sac de chacun s’ouvre et part en fumée. Aucun nombre : ce que les gens portent est secret.
static func _purge(s: SceneChaos) -> void:
	Sons.jouer("fumee_pouf")
	var i: int = 0
	for p: Pion in s.plateau.pions.values():
		if not p.visible:
			continue
		var paquet: Node3D = OutilsMesh.modele(PAQUET, true, 3.0)
		s.add_child(paquet)
		paquet.position = p.position + Vector3(0, 1.9, 0)
		paquet.scale = Vector3.ONE * 0.05
		var t: Tween = paquet.create_tween()
		t.tween_property(paquet, "scale", Vector3.ONE * 1.3, 0.2).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
		t.tween_interval(0.15 + 0.05 * i)
		t.tween_callback(_fumee.bind(s, paquet.position, 10, 1.3))
		t.tween_callback(p.encaisser)
		t.tween_property(paquet, "scale", Vector3.ONE * 0.02, 0.12)
		t.tween_callback(paquet.queue_free)
		i += 1
	await s._attendre(DUREE_S)


## Un Blink s’arrache de lui, tourne une fois au-dessus de sa tête et s’enfuit.
static func _arracher(s: SceneChaos, pion: Pion, pied: Vector3) -> void:
	var oeil: Node3D = _blink(s)
	var tete: Vector3 = pied + Vector3(0, 2.6, 0)
	oeil.position = pied + Vector3(0, 0.9, 0)
	oeil.scale = Vector3.ONE * 0.3
	_compter_blink(s, pion, -1)
	Sons.jouer("blink_apparait")
	pion.encaisser()
	s.plateau.camera.secouer(0.3, 0.5)
	var t: Tween = oeil.create_tween()
	t.tween_property(oeil, "position", tete, 0.3).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	t.parallel().tween_property(oeil, "scale", Vector3.ONE * 1.25, 0.3)
	t.parallel().tween_property(oeil, "rotation:y", oeil.rotation.y + TAU, 0.45)
	t.tween_interval(0.05)
	var droite: Vector3 = s.plateau.camera.global_basis.x
	t.tween_property(oeil, "position", tete + droite * 9.0 + Vector3(0, 9.0, 0), 0.45).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_IN)
	EffetEtincelles.jaillir(s.plateau, pied + Vector3(0, 1.2, 0), JAUNE)
	await s._attendre(DUREE_S)


## Un Blink tombe du ciel et entre en lui.
static func _offrir(s: SceneChaos, pion: Pion, pied: Vector3) -> void:
	var projecteur: Projecteur = Projecteur.poser(s.plateau, pion, 3.0, 1.4)
	projecteur.allumer(0.2)
	projecteur.rayonner(1.0, 0.4)
	var oeil: Node3D = _blink(s)
	oeil.position = pied + Vector3(0, 10.0, 0)
	oeil.scale = Vector3.ONE * 1.4
	Sons.jouer("blink_achat")
	var t: Tween = oeil.create_tween()
	t.tween_property(oeil, "position", pied + Vector3(0, 2.7, 0), 0.32).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	t.tween_interval(0.1)
	t.tween_property(oeil, "position", pied + Vector3(0, 0.9, 0), 0.18).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)
	t.parallel().tween_property(oeil, "scale", Vector3.ONE * 0.3, 0.18)
	t.tween_callback(oeil.queue_free)
	await s._attendre(0.6)
	_compter_blink(s, pion, 1)
	EffetEtincelles.jaillir(s.plateau, pied + Vector3(0, 0.8, 0), JAUNE, 40)
	pion.feter()
	await s._attendre(DUREE_S - 0.6)
	projecteur.eteindre(0.3)


## Un ressort le renvoie au départ : il file hors de l’image ; le `deplacement` qui suit le fait retomber.
static func _catapulter(s: SceneChaos, pion: Pion, pied: Vector3) -> void:
	Sons.jouer("catapulte")
	pion.encaisser()
	await s._attendre(0.25)
	s.plateau.camera.secouer(0.5, 0.6)
	s._anneau(pied, ToileChaos.LAMPE, 3.0, 0.4)
	_fumee(s, pied + Vector3(0, 0.3, 0), 14, 1.8)
	var vers: Vector3 = pied - s.plateau.camera.global_basis.x * 7.0 + Vector3(0, 15.0, 0)
	var t: Tween = pion.create_tween().set_parallel(true)
	t.tween_property(pion, "position", vers, 0.7).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
	t.tween_property(pion, "rotation:z", TAU * 2.0, 0.7)
	t.chain().tween_callback(pion.set.bind("rotation", Vector3.ZERO))
	await s._attendre(DUREE_S - 0.25)


## Une boule de fer tombe à côté de lui, au bout de sa chaîne.
static func _boulet(s: SceneChaos, pion: Pion, pied: Vector3) -> void:
	var droite: Vector3 = Vector3(s.plateau.camera.global_basis.x.x, 0, s.plateau.camera.global_basis.x.z).normalized()
	var sphere: SphereMesh = SphereMesh.new()
	sphere.radius = 0.5
	sphere.height = 1.0
	sphere.radial_segments = 20
	sphere.rings = 10
	var fer: MeshInstance3D = OutilsMesh.primitive(sphere, FER, true, 3.5)
	s.add_child(fer)
	var sol: Vector3 = pied + droite * 1.15 + Vector3(0, 0.45, 0)
	fer.position = sol + Vector3(0, 9.0, 0)
	var maillon: TorusMesh = TorusMesh.new()
	maillon.inner_radius = 0.06
	maillon.outer_radius = 0.13
	maillon.rings = 12
	maillon.ring_segments = 5
	var t: Tween = fer.create_tween()
	t.tween_property(fer, "position", sol, 0.35).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)
	t.tween_callback(Sons.jouer.bind("prison_barreau"))
	t.tween_callback(s.plateau.camera.secouer.bind(0.45, 0.6))
	t.tween_callback(pion.encaisser)
	for i: int in range(4):
		var m: MeshInstance3D = OutilsMesh.primitive(maillon, FER, false)
		s.add_child(m)
		m.position = pied.lerp(sol, (i + 1.0) / 5.0) + Vector3(0, 0.15, 0)
		m.rotation = Vector3(0, atan2(droite.x, droite.z), 0) if i % 2 == 0 else Vector3(PI * 0.5, atan2(droite.x, droite.z), 0)
		m.scale = Vector3.ONE * 0.01
		var tm: Tween = m.create_tween()
		tm.tween_interval(0.36 + 0.04 * i)
		tm.tween_property(m, "scale", Vector3.ONE, 0.1)
	await s._attendre(DUREE_S)


# ---------------------------------------------------------------- briques

## Le compteur de Blinks suit ce qu’on voit ; l’état du serveur, qui arrive ensuite, donne le même nombre.
static func _compter_blink(s: SceneChaos, pion: Pion, delta: int) -> void:
	var j: Dictionary = s.plateau.joueur(pion.identifiant)
	if j.is_empty():
		return
	j["blinks"] = maxi(int(j["blinks"]) + delta, 0)
	s.plateau.interface.cartes.afficher(s.plateau.joueurs, s.plateau.actif_id)
	s.plateau.interface.etiquettes.bulle(pion.identifiant, delta, JAUNE if delta > 0 else Color("FF6B4A"), 2.2, SceneAchatBlink.OEIL)


static func _blink(s: SceneChaos) -> Node3D:
	var porteur: Node3D = Node3D.new()
	var modele: Node3D = OutilsMesh.modele(BLINK, true, 3.5)
	var centre: Node3D = modele.find_child("Centre", true, false) as Node3D
	modele.position = -centre.position if centre != null else Vector3(0, -0.62, 0)
	porteur.add_child(modele)
	porteur.rotation.y = deg_to_rad(s.plateau.camera.yaw_courant_deg())
	s.add_child(porteur)
	return porteur


static func _boule(s: SceneChaos, ou: Vector3, couleur: Color) -> MeshInstance3D:
	var sphere: SphereMesh = SphereMesh.new()
	sphere.radius = 1.0
	sphere.height = 2.0
	sphere.radial_segments = 24
	sphere.rings = 12
	var m: StandardMaterial3D = StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.albedo_color = couleur
	var b: MeshInstance3D = MeshInstance3D.new()
	b.mesh = sphere
	b.material_override = m
	b.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	b.position = ou
	s.add_child(b)
	return b


## Bouffées rondes qui montent, grossissent et s’effacent.
static func _fumee(s: SceneChaos, ou: Vector3, nombre: int, largeur: float) -> void:
	var p: CPUParticles3D = CPUParticles3D.new()
	p.one_shot = true
	p.explosiveness = 0.95
	p.lifetime = 1.1
	var boule: SphereMesh = SphereMesh.new()
	boule.radius = 0.35
	boule.height = 0.7
	boule.radial_segments = 10
	boule.rings = 5
	p.mesh = boule
	var m: StandardMaterial3D = StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.albedo_color = FUMEE
	p.material_override = m
	p.amount = mini(nombre, Budget.PARTICULES)
	p.direction = Vector3.UP
	p.spread = 85.0
	p.initial_velocity_min = largeur * 0.6
	p.initial_velocity_max = largeur * 1.5
	p.damping_min = largeur
	p.damping_max = largeur * 1.4
	p.gravity = Vector3(0, 1.4, 0)
	var taille: Curve = Curve.new()
	taille.add_point(Vector2(0.0, 0.5))
	taille.add_point(Vector2(0.35, 1.0))
	taille.add_point(Vector2(1.0, 0.0))
	p.scale_amount_curve = taille
	p.scale_amount_min = 0.7
	p.scale_amount_max = 1.5
	p.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	p.position = ou
	s.add_child(p)
	p.emitting = true
	p.finished.connect(p.queue_free)


static func _maillage(chemin: String) -> Mesh:
	var modele: Node3D = OutilsMesh.modele(chemin, false)
	var mi: MeshInstance3D = modele.find_children("*", "MeshInstance3D", true, false)[0] as MeshInstance3D
	var mesh: Mesh = mi.mesh.duplicate() as Mesh
	for i: int in range(mesh.get_surface_count()):
		mesh.surface_set_material(i, mi.get_active_material(i))
	modele.free()
	return mesh
