extends PlanFilm
## 10. Le cadre du début, la lampe allumée : tout le monde est sur son téléphone, mais ensemble.

const CLIN: float = 7.55       # l’image se ferme comme une paupière
const ENSEMBLE: float = 5.75   # le mot « ensemble »
var salon: Salon
var cils: Paupieres
var logo: Logo2D
const ORDRE: Array = ["anneau", "caillou", "nuage", "comete", "soleil", "croissant", "satellite", "fusee"]


func duree() -> float:
	return 13.6


func preparer() -> void:
	ouvre = true
	poser_camera(30.0)
	salon = Salon.new()
	add_child(salon)
	salon.construire(self)
	salon.vu_de_la_tele(true)
	var c: CanvasLayer = calque()
	cils = Paupieres.new(OUTREMER)
	c.add_child(cils)
	logo = Logo2D.new()
	logo.position = Vector2(960, 540)
	logo.scale = Vector2.ONE * 2.1
	logo.visible = false
	c.add_child(logo)


func image(x: float, _dt: float) -> void:
	var k: float = doux(u(x, 0.0, 7.5))
	cadrer(Vector3(0.0, 2.75, 12.2 + 0.7 * k), Vector3(0.0, 1.78, 0.0), 30.0)
	salon.lune.light_color = Color("FFDDB8")
	salon.lune.light_energy = 0.62
	salon.allumer_lampe(1.0)
	salon.lampadaire.light_energy = 4.2
	salon.allumer_tele(0.50 + 0.05 * sin(x * 3.1) + 0.03 * sin(x * 7.3), Color("FFE7C0"))
	for i: int in range(ORDRE.size()):
		var a: String = ORDRE[i]
		salon.allumer_tel(a, 1.0, COULEURS[a], 0.9)
		salon.tenir(a, 0.10 + 0.05 * sin(x * 2.3 + i * 1.7), 0.35 * (0.5 + 0.5 * sin(x * 1.1 + i * 2.1)))
		# ils se regardent entre eux, puis leur écran
		var phase: float = sin(x * 0.8 + i * 1.9)
		yeux(salon.pions[a], Vector2(-signf((salon.pions[a] as Pion).position.x + 0.01) * maxf(phase, 0.0), -0.7 if phase < 0.0 else 0.15))
		for b: int in range(2):
			une_fois("bond%d-%d" % [i, b], 0.6 + fmod(i * 1.37, 2.5) + b * 2.5, func() -> void: (salon.pions[a] as Pion).feter(1))
		# « ensemble » : les téléphones se baissent, tous nous regardent et bondissent d’un même élan
		if x > ENSEMBLE - 0.25:
			salon.tenir(a, lerpf(0.10, -0.12, doux(u(x, ENSEMBLE - 0.25, ENSEMBLE + 0.1))))
			yeux(salon.pions[a], Vector2.ZERO)
		une_fois("ensemble%d" % i, ENSEMBLE, func() -> void: (salon.pions[a] as Pion).feter(2))
	cils.ouverture = pow(clampf((CLIN + 0.24 - x) / 0.24, 0.0, 1.0), 1.5)
	# puis l’œil s’ouvre seul, fait un clin, et devient le point du « i »
	logo.visible = x > CLIN + 0.42
	var pose: float = doux(u(x, CLIN + 1.85, CLIN + 2.6))
	logo.regler(pose, sort(u(x, CLIN + 2.35, CLIN + 2.9)))
	logo.oeil.ouverture = clampf(ressort(u(x, CLIN + 0.45, CLIN + 0.85), 1.4), 0.0, 1.08) * Oeil2D.clin(x, CLIN + 1.25) * Oeil2D.clin(x, CLIN + 4.1)
