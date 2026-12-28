extends Ile
## 7. Même endroit : la Pie plonge, chipe le Blink de Léa et le rapporte à Samir, qui n’a rien vu, rien fait.

const VOIX: float = 0.35
const PRISE: float = 2.02
const RETOUR: float = 3.75
var oeil: Node3D
var pie: OiseauVol
var proj: Projecteur


func duree() -> float:
	return 7.6


func preparer() -> void:
	ouvre = true
	await monter({"anneau": "P08", "croissant": "P09", "comete": "P03"})
	plateau.placer_blink("P20")
	oeil = OutilsMesh.modele(MarqueurBlink.MODELE, true, 3.5)
	var centre: Node3D = oeil.find_child("Centre", true, false) as Node3D
	var porte: Node3D = Node3D.new()
	oeil.position = -centre.position if centre != null else Vector3(0, -0.62, 0)
	porte.add_child(oeil)
	oeil = porte
	add_child(oeil)
	pie = OiseauVol.decoller(plateau)
	yeux_ouverts(pion_de("croissant"))
	yeux_ouverts(pion_de("anneau"))


## Trajet de la Pie : elle arrive de derrière, pique sur Léa, remonte vers nous et revient chez Samir, puis s’en va.
func trajet(x: float) -> Vector3:
	var lea: Vector3 = case_("P08") + Vector3(0.62, 2.05, 0.0)
	var sam: Vector3 = case_("P09") + Vector3(-0.35, 2.55, 0.0)
	if x < PRISE:
		var k: float = u(x, 0.55, PRISE)
		k = 1.0 - pow(1.0 - k, 1.35)
		return _bez(lea + Vector3(9.5, 5.0, -10.0), lea + Vector3(6.0, 0.9, -4.0), lea + Vector3(2.2, 0.1, -0.6), lea, k)
	if x < RETOUR:
		var k2: float = doux(u(x, PRISE, RETOUR)) * 0.35 + 0.65 * u(x, PRISE, RETOUR)
		return _bez(lea, lea + Vector3(-3.6, 0.6, 0.0), lea + Vector3(-1.6, 1.7, -2.6), sam, k2)
	if x < RETOUR + 0.35:
		return sam + Vector3(0, 0.08 * sin(x * 14.0), 0)
	return _bez(sam, sam + Vector3(1.0, 0.8, 0.4), sam + Vector3(4.0, 2.4, -1.0), sam + Vector3(9.0, 6.0, -6.0), entre(u(x, RETOUR + 0.35, RETOUR + 1.75)))


static func _bez(a: Vector3, b: Vector3, c: Vector3, d: Vector3, k: float) -> Vector3:
	return a.bezier_interpolate(b, c, d, k)


func image(x: float, _dt: float) -> void:
	sans_interface()
	var lea: Pion = pion_de("anneau")
	var sam: Pion = pion_de("croissant")
	var m: Vector3 = (case_("P08") + case_("P09")) * 0.5
	var k: float = doux(u(x, RETOUR - 0.3, RETOUR + 1.3))
	orbite(m + Vector3(lerpf(-0.25, 0.5, k), lerpf(2.2, 2.1, k), 0.0), lerpf(10.2, 9.0, k), lerpf(-4.0, 3.0, u(x, 0.0, duree())), 10.0)
	# la Pie
	var ici: Vector3 = trajet(x)
	var la: Vector3 = trajet(x + 0.03)
	pie.global_position = ici
	var v: Vector3 = la - ici
	if v.length() > 0.004:
		var cap: float = atan2(v.x, v.z)
		pie.rotation.y = lerp_angle(pie.rotation.y, cap, 0.35)
		pie.rotation.x = lerpf(pie.rotation.x, clampf(-v.y / maxf(Vector2(v.x, v.z).length(), 0.01), -0.8, 0.8) * 0.6, 0.3)
	else:
		pie.rotation.y = lerp_angle(pie.rotation.y, 0.0, 0.15)
		pie.rotation.x = lerpf(pie.rotation.x, 0.0, 0.2)
	pie.scale = Vector3.ONE * 0.92
	pie.visible = x > 0.55 and x < RETOUR + 1.75
	# l’œil : au-dessus de Léa, puis dans le bec, puis au-dessus de Samir
	var dessus_l: Vector3 = lea.position + Vector3(0, 2.25 + 0.07 * sin(x * 3.2), 0)
	var dessus_s: Vector3 = sam.position + Vector3(-0.05, 2.35 + 0.07 * sin(x * 3.2), 0)
	if x < PRISE:
		oeil.global_position = dessus_l
	elif x < RETOUR + 0.2:
		oeil.global_position = oeil.global_position.lerp(pie.bec.global_position + Vector3(0, -0.42, 0), 0.75)
	else:
		oeil.global_position = oeil.global_position.lerp(dessus_s, 0.22)
	var vers: Vector3 = camera.global_position - oeil.global_position
	oeil.rotation = Vector3(-atan2(vers.y, Vector2(vers.x, vers.z).length()) * 0.6, atan2(vers.x, vers.z) + 0.2 * sin(x * 1.3), 0.0)
	oeil.scale = Vector3.ONE * 0.74
	# les corps : Samir lorgne, puis se détourne ; Léa finit par se tourner vers lui
	tourner("croissant", cles(x, [[0.0, -34.0], [0.9, -34.0], [1.35, 20.0], [RETOUR + 0.8, 20.0], [RETOUR + 1.15, -30.0], [RETOUR + 2.1, -30.0], [RETOUR + 2.5, 14.0]]), 0.5)
	tourner("anneau", cles(x, [[0.0, 4.0], [PRISE, 4.0], [PRISE + 0.7, -12.0], [RETOUR, 16.0], [RETOUR + 0.9, 46.0]]), 0.5)
	# les regards
	if x < PRISE - 0.35:
		yeux(lea, Vector2(0.0, 0.15))
	elif x < RETOUR + 0.5:
		lea.regarder(oeil)
	else:
		yeux(lea, Vector2(1.0, 0.12))
	if x < 1.0:
		yeux(sam, Vector2(-0.95, 0.35))         # il lorgne le Blink
	elif x < RETOUR + 0.9:
		yeux(sam, Vector2(0.9, 0.85))           # il sifflote en regardant ailleurs
	elif x < RETOUR + 2.2:
		yeux(sam, Vector2(-0.9, -0.05))         # un coup d’œil vers Léa
	else:
		yeux(sam, Vector2(0.9, 0.7))
	une_fois("choc", PRISE + 0.02, func() -> void:
		EffetEtincelles.jaillir(plateau, dessus_l, JAUNE, 14)
		lea.encaisser())
	une_fois("clinS", RETOUR + 2.15, func() -> void: cligner(sam))
	une_fois("clinL", RETOUR + 1.2, func() -> void: cligner(lea))
	une_fois("recu", RETOUR + 0.25, func() -> void: EffetEtincelles.jaillir(plateau, dessus_s, JAUNE, 14))
