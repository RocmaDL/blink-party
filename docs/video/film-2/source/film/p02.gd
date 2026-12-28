extends PlanFilm
## 2. Contrechamp : la télé ouvre l’œil, fait un clin, et l’œil devient le point du « i ». Puis les téléphones se lèvent.

const ORDRE: Array = ["anneau", "croissant", "nuage", "soleil", "caillou", "comete", "satellite", "fusee"]
const LEVER: float = 5.55
var salon: Salon


func duree() -> float:
	return 9.0


func preparer() -> void:
	poser_camera(30.0)
	salon = Salon.new()
	add_child(salon)
	salon.construire(self)
	salon.mur_canape.visible = false


func image(x: float, _dt: float) -> void:
	var recul: float = doux(u(x, 0.0, 4.6))
	cadrer(Vector3(lerpf(-1.5, 0.0, recul), lerpf(5.0, 5.5, recul), lerpf(-7.0, -8.6, recul)), Vector3(0.0, lerpf(2.9, 2.35, recul), 8.6), 30.0)
	salon.lune.light_energy = 0.16
	# la télé
	var ouvre: float = ressort(u(x, 0.25, 0.8), 1.2)
	var pose: float = doux(u(x, 2.05, 2.95))
	salon.tele.logo.regler(pose, sort(u(x, 2.65, 3.15)))
	salon.tele.logo.oeil.ouverture = clampf(ouvre, 0.0, 1.0) * Oeil2D.clin(x, 1.35) * Oeil2D.clin(x, 7.4)
	salon.tele.logo.oeil.position.x += 14.0 * sin(u(x, 0.8, 1.3) * PI) * (1.0 - pose)
	salon.allumer_tele(1.0, JAUNE.lerp(Color("9FB0FF"), doux(u(x, 2.05, 3.2))))
	for i: int in range(ORDRE.size()):
		var a: String = ORDRE[i]
		var k: float = u(x, LEVER + i * 0.11, LEVER + 0.55 + i * 0.11)
		salon.tenir(a, ressort(k, 1.4), 0.0, 0.05 * sin(x * 2.0 + i) * k)
		salon.allumer_tel(a, lerpf(0.25, 1.0, sort(k)), Color("DCE8FF").lerp(COULEURS[a], sort(k)), 1.6)
		une_fois("bond%d" % i, LEVER + i * 0.11 + 0.1, func() -> void: (salon.pions[a] as Pion).rebondir())
