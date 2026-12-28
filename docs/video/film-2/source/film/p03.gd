extends PlanFilm
## 3. Le téléphone vise le code sur la télé, Léa choisit l’Anneau : il saute du téléphone dans la télé, et le quai se remplit.

const VOIX: float = 0.6
const CLIC: float = 1.62           # le code est lu
const CHOIX: float = 2.62          # appui sur l’Anneau
const EMBARQUER: float = 3.36
const SAUT: float = 3.62
const VOL: float = 1.02
const CHUTE1: float = SAUT + VOL + 0.02
const TEMPS: float = 60.0 / 108.0
const TROUPE: Array = [["anneau", "Léa"], ["croissant", "Samir"], ["comete", "Jo"], ["caillou", "Nadia"], ["soleil", "Tom"], ["nuage", "Inès"], ["satellite", "Maxime"], ["fusee", "Zoé"]]
const NOMS_COULEURS: Dictionary = {"anneau": "tomate", "croissant": "ciel", "comete": "pomme", "caillou": "lilas", "soleil": "mandarine", "nuage": "lagon", "satellite": "rose", "fusee": "lune"}
const Z0: float = -2.7
const FOV: float = 32.0
var z_fin: float
var salon: Salon
var quai: Node3D
var tel: TelFilm
var bras: Node3D
var viseur: Control
var carte: Control
var saute: Pion
var liste: Array = []
var eclair: OmniLight3D
var onde: Control


func duree() -> float:
	return 9.2


func preparer() -> void:
	ferme = true
	poser_camera(FOV)
	salon = Salon.new()
	add_child(salon)
	salon.construire(self)
	salon.mur_canape.visible = false
	z_fin = Salon.TELE.z + 0.03 - (Salon.DALLE.y * 0.5) / tan(deg_to_rad(FOV * 0.5))
	# la télé montre le vrai quai, dans son propre monde
	var tele: EcranTele = salon.tele
	tele.disable_3d = false
	tele.own_world_3d = true
	tele.msaa_3d = Viewport.MSAA_4X
	tele.fond.visible = false
	tele.logo.visible = false
	var we: WorldEnvironment = WorldEnvironment.new()
	we.environment = Lumiere.environnement(OUTREMER)
	tele.add_child(we)
	quai = (load("res://scenes/lobby/Quai.tscn") as PackedScene).instantiate() as Node3D
	tele.add_child(quai)
	quai._calque.visible = false
	quai.noms.visible = false
	quai.camera.make_current()
	quai.actualiser([], "")
	onde = Control.new()
	onde.draw.connect(_dessiner_onde)
	tele.add_child(onde)
	_carte(tele)
	# le téléphone, porté par la caméra
	bras = Node3D.new()
	camera.add_child(bras)
	tel = TelFilm.new()
	bras.add_child(tel)
	tel.construire(self)
	tel.poser("")
	_viseur()
	lampe(Color("DDE4FF"), 1.1, 6.0, Vector3(-1.2, 1.4, 0.6), camera)
	saute = pion("anneau", Vector3(0, -50, 0))
	yeux_ouverts(saute)
	eclair = lampe(LAMPE, 0.0, 6.0, Vector3.ZERO)


func _carte(tele: Node) -> void:
	carte = Control.new()
	tele.add_child(carte)
	var p: Panel = Panel.new()
	var s: StyleBoxFlat = StyleBoxFlat.new()
	s.bg_color = LAMPE
	s.set_corner_radius_all(44)
	s.anti_aliasing = true
	p.add_theme_stylebox_override("panel", s)
	p.position = Vector2(120, 240)
	p.size = Vector2(600, 600)
	carte.add_child(p)
	var q: TextureRect = TextureRect.new()
	q.texture = TelFilm.capture("qr")
	q.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
	q.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	q.position = Vector2(175, 295)
	q.size = Vector2(490, 490)
	carte.add_child(q)


func _viseur() -> void:
	viseur = Control.new()
	viseur.draw.connect(_dessiner_viseur)
	tel.libre.add_child(viseur)
	var p: Panel = Panel.new()
	var s: StyleBoxFlat = StyleBoxFlat.new()
	s.bg_color = LAMPE
	s.set_corner_radius_all(20)
	p.add_theme_stylebox_override("panel", s)
	p.name = "Carte"
	p.size = Vector2(236, 236)
	viseur.add_child(p)
	var q: TextureRect = TextureRect.new()
	q.texture = TelFilm.capture("qr")
	q.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
	q.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	q.position = Vector2(22, 22)
	q.size = Vector2(192, 192)
	p.add_child(q)


func _dessiner_viseur() -> void:
	var serre: float = ressort(u(t, CLIC - 0.42, CLIC - 0.12), 2.0)
	var d: float = lerpf(172.0, 140.0, serre)
	var c: Vector2 = Vector2(195, 400)
	for sx: float in [-1.0, 1.0]:
		for sy: float in [-1.0, 1.0]:
			var coin: Vector2 = c + Vector2(sx, sy) * d
			viseur.draw_polyline(PackedVector2Array([coin - Vector2(sx * 46.0, 0), coin, coin - Vector2(0, sy * 46.0)]), LAMPE, 7.0, true)


func tomber(astre: String, pseudo: String) -> void:
	liste.append({"id": astre, "pseudo": pseudo, "astre": astre, "couleur": NOMS_COULEURS[astre], "connecte": true, "estBot": false, "position": null})
	quai._arrivant_ids[astre] = true
	quai.actualiser(liste, "")
	var p: Pion = quai.pions[astre]
	var cible: Vector3 = quai._position_place(int(quai.positions[astre]))
	quai._annoncer_chute(astre, cible)
	quai._faire_regarder(astre)
	p.position = cible + Vector3.UP * 9.0
	p.scale = Vector3(0.90, 1.18, 0.90)
	var tw: Tween = create_tween()
	tw.tween_property(p, "position", cible, 0.52).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)
	tw.tween_callback(quai._terminer_arrivee.bind(astre))


## L’onde sur la dalle, là où l’Anneau est entré.
func _dessiner_onde() -> void:
	var k: float = u(t, SAUT + VOL - 0.04, SAUT + VOL + 0.5)
	if k > 0.0 and k < 1.0:
		var c: Vector2 = Vector2(960 + 200, 540 - 253)
		for i: int in range(2):
			var r: float = 40.0 + (240.0 + 130.0 * i) * sort(k)
			onde.draw_arc(c, r, 0.0, TAU, 96, Color(LAMPE, 0.9 * (1.0 - k)), 16.0 * (1.0 - k) + 1.0, true)


func image(x: float, _dt: float) -> void:
	var plonge: float = doux(u(x, SAUT + 0.35, SAUT + 2.0))
	camera.position = Vector3(0.0, lerpf(3.85, Salon.TELE.y, plonge), lerpf(Z0 + 0.25 * doux(u(x, 0.0, SAUT)), z_fin, plonge))
	camera.look_at(Vector3(0.0, lerpf(3.15, Salon.TELE.y, plonge), Salon.TELE.z))
	salon.lune.light_energy = 0.16
	salon.allumer_tele(1.0, Color("AEBBFF"))
	(salon.dalle.material_override as StandardMaterial3D).albedo_color = Color.WHITE
	for a: String in salon.pions:
		salon.allumer_tel(a, 1.0, COULEURS[a], 0.8)
		salon.tenir(a, 0.0)
	# --- le téléphone
	var monte: float = ressort(u(x, 0.05, 0.62), 1.1)
	var part: float = entre(u(x, SAUT + 0.18, SAUT + 0.75))
	bras.position = Vector3(0.66, lerpf(-2.1, -0.04, monte) - 2.3 * part, -2.75)
	bras.rotation = Vector3(deg_to_rad(-3.0 + 26.0 * part), deg_to_rad(-9.0 + 1.6 * sin(x * 1.1)), deg_to_rad(-2.0 + 0.8 * sin(x * 1.7)))
	bras.scale = Vector3.ONE * (0.78 + 0.05 * sin(PI * u(x, SAUT - 0.12, SAUT + 0.2)))
	viseur.queue_redraw()
	onde.queue_redraw()
	var c: Control = viseur.get_node("Carte") as Control
	var flotte: float = 1.0 - doux(u(x, 0.4, CLIC - 0.3))
	c.position = Vector2(195, 400) - c.size * 0.5 + Vector2(74.0, -52.0) * flotte + Vector2(3.0 * sin(x * 3.3), 3.0 * cos(x * 2.7))
	if x < CLIC:
		tel.poser("")
	elif x < CHOIX + 0.1:
		tel.glisser("", "profil-0", sort(u(x, CLIC, CLIC + 0.34)))
		viseur.position.y = 0.0
	else:
		tel.poser("profil-1")
	viseur.visible = x < CLIC + 0.34
	viseur.modulate.a = 1.0 - u(x, CLIC, CLIC + 0.12)
	if x < EMBARQUER - 0.2:
		tel.doigt.regler(Vector2(63, 212), u(x, CHOIX - 0.14, CHOIX + 0.42))
	else:
		tel.doigt.regler(Vector2(195, 818), u(x, EMBARQUER - 0.14, EMBARQUER + 0.42))
	# --- l’Anneau sort de l’écran et plonge dans la télé
	if x >= SAUT and x < SAUT + VOL:
		var k: float = u(x, SAUT, SAUT + VOL)
		# en deux temps, dans le repère de la caméra : il bondit vers nous, nous regarde, puis plonge dans la télé
		var depart: Vector3 = camera.to_local(tel.point(Vector2(66, 100)))
		var devant: Vector3 = Vector3(-0.02, 0.02 + 0.03 * sin(x * 9.0), -1.95)
		var arrivee: Vector3 = camera.to_local(Salon.TELE + Vector3(-0.75, 0.95, -0.1))
		var bond: float = sort(u(k, 0.0, 0.42))
		var plonge2: float = entre(u(k, 0.56, 1.0))
		var c3: Vector3 = depart.lerp(devant, bond)
		c3.y += 0.16 * sin(PI * bond)
		c3 = c3.lerp(arrivee, plonge2)
		c3.y += 0.5 * sin(PI * plonge2)
		var p: Vector3 = camera.to_global(c3)
		var e3: float = lerpf(lerpf(0.05, 0.30, bond), 0.42, plonge2)
		saute.position = p - Vector3(0, 0.75 * e3, 0)
		saute.scale = Vector3.ONE * e3
		eclair.position = p + Vector3(0.7, 0.9, -1.3)
		eclair.light_energy = 2.6
		saute.rotation = Vector3(0.0, PI - TAU * doux(u(k, 0.02, 0.40)) - 0.2, 0.18 * sin(PI * k))
		yeux(saute, Vector2.ZERO)
	else:
		saute.position = Vector3(0, -50, 0)
		eclair.light_energy = 0.0
	# --- le quai se remplit en rythme
	une_fois("anneau", CHUTE1, func() -> void: tomber("anneau", "Léa"))
	for i: int in range(1, TROUPE.size()):
		une_fois(TROUPE[i][0], CHUTE1 + TEMPS * (1.0 + 0.5 * i), func() -> void: tomber(TROUPE[i][0], TROUPE[i][1]))
	une_fois("fete", CHUTE1 + TEMPS * 6.5, func() -> void:
		for a: String in quai.pions:
			(quai.pions[a] as Pion).feter(2))
	# la carte du code s’efface, le quai prend toute la place
	carte.position.x = -900.0 * entre(u(x, SAUT + 0.5, SAUT + 1.15))
	var centre: float = doux(u(x, SAUT + 0.6, SAUT + 2.0))
	var cible: Vector3 = Vector3(-2.35, 2.08, -1.6).lerp(Vector3(0.0, 2.25, -1.6), centre)
	var dist: float = lerpf(15.8, 15.0, centre) - 0.9 * doux(u(x, SAUT + 2.0, duree()))
	var pl: float = deg_to_rad(lerpf(28.0, 22.0, centre))
	quai.camera.position = cible + Vector3(0.0, sin(pl), cos(pl)) * dist
	quai.camera.rotation = Vector3(-pl, 0.0, 0.0)
