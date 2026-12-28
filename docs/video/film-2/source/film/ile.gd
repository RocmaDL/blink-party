class_name Ile
extends PlanFilm
## Base des plans tournés sur l’île : le vrai plateau, les huit pions, aucune interface.

const SCENE: String = "res://scenes/plateau/Plateau.tscn"
const TEMPO: float = 60.0 / 92.0    # un temps de la musique du plateau
const NOMS: Dictionary = {"anneau": "Léa", "croissant": "Samir", "comete": "Jo", "caillou": "Nadia", "soleil": "Tom", "nuage": "Inès", "satellite": "Maxime", "fusee": "Zoé"}
const TEINTES: Dictionary = {"anneau": "tomate", "croissant": "ciel", "comete": "pomme", "caillou": "lilas", "soleil": "mandarine", "nuage": "lagon", "satellite": "rose", "fusee": "lune"}
var plateau: Plateau
var fx: CanvasLayer


## `places` : astre -> case. Les astres absents ne sont pas créés.
func monter(places: Dictionary) -> void:
	plateau = (load(SCENE) as PackedScene).instantiate() as Plateau
	add_child(plateau)
	if not plateau.complet:
		await plateau.construit
	var liste: Array = []
	for a: String in places:
		liste.append({"id": a, "pseudo": NOMS[a], "astre": a, "couleur": TEINTES[a], "blinks": 0, "pieces": 30})
	plateau.creer_joueurs(liste)
	for a: String in places:
		plateau.poser_sur_case(a, places[a])
	plateau.replacer_toutes(false)
	plateau.camera.set_process(false)
	poser_camera(30.0)
	fx = calque(6)
	fx.name = "Fx"


func pion_de(astre: String) -> Pion:
	return plateau.pions[astre] as Pion


func case_(id: String) -> Vector3:
	return plateau.donnees.position_case(id) + Vector3(0, Plateau.HAUT_CASE, 0)


## À chaque image : ni bandeau ni étiquette. Le calque du plan reste.
func sans_interface() -> void:
	for n: Node in get_tree().root.find_children("*", "CanvasLayer", true, false):
		if n != fx and not n.has_meta("film"):
			(n as CanvasLayer).visible = false
	for n: Node in get_tree().root.find_children("*", "Label3D", true, false):
		(n as Label3D).visible = false


## Fait bondir un pion de point en point : `pas` par bond, dont `vol` en l’air.
func bondir(astre: String, points: Array, debut: float, pas: float, vol: float = 0.86) -> void:
	var p: Pion = pion_de(astre)
	for i: int in range(points.size() - 1):
		var a: float = debut + i * pas
		if t >= a and t < a + pas:
			p._saut(clampf((t - a) / (pas * vol), 0.0, 1.0), points[i], points[i + 1])
		une_fois("pose-%s-%d-%.2f" % [astre, i, debut], a + pas * vol, func() -> void: p._atterrir(i, points[i + 1]))


func projecteur(sujet: Node3D, rayon: float, haut: float) -> Projecteur:
	var p: Projecteur = Projecteur.new()
	p._camera = camera
	p.cible = sujet
	p.rayon_m = rayon
	p.hauteur = haut
	fx.add_child(p)
	return p


## Caméra en orbite : autour de `cible`, à `dist`, d’angle `yaw` (0 : vers +Z) et de plongée `pl`, en degrés.
func orbite(cible: Vector3, dist: float, yaw: float, pl: float, fov: float = 30.0, penche: float = 0.0) -> void:
	var y: float = deg_to_rad(yaw)
	var e: float = deg_to_rad(pl)
	cadrer(cible + Vector3(sin(y) * cos(e), sin(e), cos(y) * cos(e)) * dist, cible, fov, penche)


## Tourne le corps d’un pion (en degrés, 0 : face à la caméra du plan, négatif : vers la gauche de l’image).
func tourner(astre: String, angle: float, vite: float = 0.18) -> void:
	var p: Pion = pion_de(astre)
	p.fige = true
	var z: Vector3 = camera.global_basis.z
	p.rotation.y = lerp_angle(p.rotation.y, atan2(z.x, z.z) + deg_to_rad(angle), vite)
