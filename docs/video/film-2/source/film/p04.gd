extends Ile
## 4. Tout le monde au départ. Léa lance le dé, bondit, et la caméra recule jusqu’à la planète entière.

const DE: float = 0.20
const MARCHE: float = 2.62
const PAS: float = 0.435
var de: De3D


func duree() -> float:
	return 7.8


func preparer() -> void:
	ouvre = true
	ferme = true
	await monter({"anneau": "P00", "croissant": "D0", "comete": "D0", "caillou": "D0", "soleil": "D0", "nuage": "D0", "satellite": "D0", "fusee": "D0"})
	de = (load("res://scenes/de/De3D.tscn") as PackedScene).instantiate() as De3D
	add_child(de)
	de.position = case_("P00") + Vector3(-2.35, 0.62, 0.9)


func image(x: float, _dt: float) -> void:
	sans_interface()
	var c: Vector3 = plateau.donnees.centre()
	var p: Vector3 = pion_de("anneau").position
	var k: float = doux(u(x, 2.75, 6.7))
	var suivi: Vector3 = Vector3(lerpf(-1.1, p.x, doux(u(x, MARCHE, MARCHE + 1.0))), 1.75, 0.2)
	orbite(suivi.lerp(c + Vector3(0, -3.0, 0), doux(u(x, 3.0, 6.7))), 9.4 * pow(98.0 / 9.4, k), lerpf(15.0, 10.0, k), lerpf(13.0, 38.0, doux(u(x, 2.75, 6.2))) - 0.5 * sin(PI * u(x, 0.0, 2.7)), 30.0)
	une_fois("de", DE, func() -> void: de.lancer(5, 15.0))
	for a: String in plateau.pions:
		pion_de(a).regarder(de if x < DE + 2.4 else pion_de("anneau"))
	pion_de("anneau").regarder(de if x < DE + 2.3 else null)
	var chemin: Array = [case_("P00"), case_("P01"), case_("P02"), case_("P03"), case_("P04"), case_("P05")]
	chemin[0] = plateau.position_pion_sur_case("anneau")
	bondir("anneau", chemin, MARCHE, PAS)
