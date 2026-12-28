extends Ile
## 6. Les paris : le vrai écran de mise, le dé de Tom qui hésite, tout le monde le suit des yeux, la moitié gagne.

const APPUI: float = 2.05
const DE: float = 2.75
const ARRET: float = DE + 1.75
const RETOUR: float = ARRET + 0.75
# astre, recul derrière Tom, écart à droite
const ARC: Array = [["satellite", 1.2, -4.5], ["caillou", 1.9, -3.1], ["comete", 2.6, -1.75], ["anneau", 2.6, 1.75], ["nuage", 2.2, 3.0], ["fusee", 1.7, 4.2], ["croissant", 1.0, 5.35]]
const GAGNANTS: Array = ["caillou", "nuage", "fusee", "croissant"]
var de: De3D
var tel: TelFilm
var bras: Node3D
var tete: Vector3


func duree() -> float:
	return 7.6


func preparer() -> void:
	ouvre = true
	ferme = true
	await monter({"soleil": "P12", "satellite": "P11", "croissant": "P13", "caillou": "P11", "comete": "P11", "nuage": "P13", "anneau": "P13", "fusee": "P13"})
	var c: Vector3 = case_("P12")
	for x: Array in ARC:
		var p: Vector3 = Vector3(c.x + x[1], 0.0, c.z + x[2])
		p.y = plateau.terrain.hauteur_sol(p.x, p.z)
		pion_de(x[0]).position = p
	de = (load("res://scenes/de/De3D.tscn") as PackedScene).instantiate() as De3D
	add_child(de)
	tete = c + Vector3(0, 2.75, 0)
	de.position = tete
	bras = Node3D.new()
	camera.add_child(bras)
	tel = TelFilm.new()
	bras.add_child(tel)
	tel.construire(self)


func image(x: float, _dt: float) -> void:
	sans_interface()
	var c: Vector3 = case_("P12")
	var parti: float = doux(u(x, DE - 0.15, DE + 0.7)) * (1.0 - doux(u(x, RETOUR - 0.1, RETOUR + 0.6)))
	var serre: float = doux(u(x, DE, ARRET))
	orbite(c + Vector3(0.6, lerpf(1.75, 2.0, serre), lerpf(1.65, 0.0, parti)), lerpf(12.8, 11.4, serre) + 0.6 * doux(u(x, ARRET + 0.1, RETOUR + 0.4)), -90.0 + 3.0 * sin(x * 0.5), 13.0)
	une_fois("de", DE, func() -> void: de.lancer(5, -90.0))
	for a: String in plateau.pions:
		pion_de(a).regarder(de if x > DE - 0.1 and x < ARRET + 0.5 else null)
	if x < DE - 0.1:
		pion_de("soleil").regarder(null)
	une_fois("attente", 0.0, func() -> void: pion_de("soleil").attente(true, DE))
	for a: String in plateau.pions:
		if a == "soleil":
			continue
		if GAGNANTS.has(a):
			une_fois("fete" + a, ARRET + 0.12 + 0.05 * GAGNANTS.find(a), func() -> void: pion_de(a).feter(3))
		else:
			une_fois("perd" + a, ARRET + 0.16, func() -> void: pion_de(a).encaisser())
	# le téléphone : la mise, puis « Regarde la télé », puis le gain
	var monte: float = ressort(u(x, 0.0, 0.5), 1.0)
	var part: float = entre(u(x, DE - 0.35, DE + 0.15))
	var revient: float = ressort(u(x, RETOUR, RETOUR + 0.5), 1.1)
	var y: float = lerpf(-2.4, 0.0, monte) - 2.7 * part + 2.7 * revient
	# la mise se lit en grand : d’abord le bas du téléphone, puis le téléphone entier pour le gain
	var pres: float = 1.0 if x < DE + 0.5 else 0.0
	bras.position = Vector3(lerpf(0.70, 0.76, pres), y + lerpf(-0.02, 0.33, pres), -2.75)
	bras.rotation = Vector3(deg_to_rad(-3.0), deg_to_rad(-9.0 + 1.4 * sin(x * 1.1)), deg_to_rad(-2.5 + 0.8 * sin(x * 1.7)))
	bras.scale = Vector3.ONE * lerpf(0.80, 1.18, pres)
	if x < APPUI + 0.12:
		tel.poser("pari-0")
	elif x < DE + 0.5:
		tel.fondre("pari-0", "pari-2", u(x, APPUI + 0.12, APPUI + 0.26))
	else:
		tel.poser("pari-3")
	tel.doigt.regler(Vector2(286, 660), u(x, APPUI - 0.14, APPUI + 0.42))
