extends Ile
## 5. Le Blink flotte sur sa case. Léa arrive, l’œil vole jusqu’à elle, rayons, elle le garde.

const ARRIVEE: float = 1.30
const PRISE: float = 1.75
const VOL: float = 0.80
const ENTREE: float = 5.05
var marque: MarqueurBlink
var proj: Projecteur
var depart_oeil: Vector3
var angle: float


func duree() -> float:
	return 6.9


func preparer() -> void:
	ouvre = true
	ferme = true
	await monter({"anneau": "P06", "croissant": "P09", "comete": "P03", "soleil": "P03", "satellite": "B1b", "fusee": "P04"})
	plateau.placer_blink("P08")
	marque = plateau.marqueur_blink() as MarqueurBlink
	marque.occupee = func() -> bool: return t > ARRIVEE - 0.35
	proj = projecteur(pion_de("anneau"), 3.4, 1.7)


func image(x: float, _dt: float) -> void:
	sans_interface()
	var but: Vector3 = case_("P08")
	var k: float = doux(u(x, 0.9, 2.6))
	orbite(but + Vector3(lerpf(-0.9, 0.0, k), lerpf(1.55, 2.05, k), 0.0), lerpf(9.6, 9.0, k) - 0.5 * u(x, 2.6, duree()), lerpf(-14.0, 6.0, doux(u(x, 0.0, duree()))), 12.0)
	var lea: Pion = pion_de("anneau")
	bondir("anneau", [plateau.position_pion_sur_case("anneau"), case_("P07"), but], ARRIVEE - 0.87, 0.435)
	for a: String in plateau.pions:
		pion_de(a).regarder(marque if marque.visible else lea)
	une_fois("ombre", PRISE - 0.25, func() -> void: proj.allumer(0.5))
	une_fois("main", PRISE, func() -> void:
		marque.prendre_en_main()
		depart_oeil = marque.position
		angle = marque.rotation.y)
	var haut: Vector3 = but + Vector3(0, 2.75, 0)
	if x >= PRISE and x < ENTREE + 0.27:
		var v: float = 0.5 - 0.5 * cos(PI * u(x, PRISE, PRISE + VOL))
		marque.position = depart_oeil.lerp(haut, v) + Vector3(0, 0.25 * sin(PI * v), 0)
		marque.rotation.y = angle + TAU * v
		marque.scale = Vector3.ONE * lerpf(1.0, 1.55, v)
		var e: float = entre(u(x, ENTREE, ENTREE + 0.26))
		if e > 0.0:
			marque.position = haut.lerp(but + Vector3(0, 0.9, 0), e)
			marque.scale = Vector3.ONE * lerpf(1.55, 0.3, e)
	une_fois("rayons", PRISE + VOL, func() -> void:
		proj.rayonner()
		EffetEtincelles.jaillir(plateau, haut))
	une_fois("garde", ENTREE + 0.27, func() -> void:
		marque.visible = false
		proj.eteindre(0.6)
		EffetEtincelles.jaillir(plateau, but + Vector3(0, 0.8, 0))
		lea.feter(3))
