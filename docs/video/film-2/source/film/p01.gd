extends PlanFilm
## 1. Noir. Huit téléphones s’allument un à un. Puis la télé, et huit paires d’yeux qui se lèvent.

const ORDRE: Array = ["anneau", "caillou", "nuage", "comete", "soleil", "croissant", "satellite", "fusee"]
const REVEIL: float = 7.6
var salon: Salon


func duree() -> float:
	return 10.2


func preparer() -> void:
	poser_camera(30.0)
	salon = Salon.new()
	add_child(salon)
	salon.construire(self)
	salon.vu_de_la_tele(true)


func image(x: float, _dt: float) -> void:
	# un lent travelling avant, qui s’arrête quand la télé s’allume
	var k: float = doux(u(x, 0.0, REVEIL))
	cadrer(Vector3(0.0, 2.75, 13.4 - 1.2 * k), Vector3(0.0, 1.78, 0.0), 30.0)
	salon.lune.light_energy = 0.02 + 0.15 * doux(u(x, 1.0, 6.0))
	for i: int in range(ORDRE.size()):
		var a: String = ORDRE[i]
		var quand: float = 0.30 + i * 0.40
		var k_tel: float = sort(u(x, quand, quand + 0.18))
		var leve: float = ressort(u(x, REVEIL + 0.22 + 0.045 * i, REVEIL + 0.68 + 0.045 * i), 2.2)
		salon.allumer_tel(a, k_tel * (1.0 - 0.55 * doux(u(x, REVEIL, REVEIL + 0.7))))
		salon.tenir(a, 0.0, 1.0 - leve)
		yeux(salon.pions[a], Vector2(0.10 * sin(x * 0.9 + i) * (1.0 - clampf(leve, 0.0, 1.0)), lerpf(-1.0, 0.10, clampf(leve, 0.0, 1.0))))
	salon.allumer_tele(sort(u(x, REVEIL, REVEIL + 0.45)))
	if x > REVEIL + 1.5:
		une_fois("clin", REVEIL + 1.5, func() -> void: cligner(salon.pions["anneau"]))
		une_fois("clin2", REVEIL + 1.62, func() -> void: cligner(salon.pions["nuage"]))
