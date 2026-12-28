extends PlanFilm
## 8b. Blind test : la télé joue un extrait, tout le canapé bat la mesure, Inès a trouvé.

const TEMPS: float = 60.0 / 108.0
const TROUVE: float = 1.45
var salon: Salon
var barres: Control


func duree() -> float:
	return 2.75


func preparer() -> void:
	poser_camera(30.0)
	salon = Salon.new()
	add_child(salon)
	salon.construire(self)
	salon.mur_canape.visible = false
	salon.tele.logo.visible = false
	salon.tele.fond.color = Color("1C2A86")
	barres = Control.new()
	barres.draw.connect(_dessiner)
	salon.tele.add_child(barres)


## Les barres du vrai écran du blind test.
func _dessiner() -> void:
	var l: float = 84.0
	var pas: float = 146.0
	# comme le vrai écran : la question, les barres, le temps qui reste
	var police: FontVariation = Polices.titre(800)
	var texte: String = "Quel est ce titre ?"
	var large: float = police.get_string_size(texte, HORIZONTAL_ALIGNMENT_LEFT, -1, 128).x
	barres.draw_string(police, Vector2(960.0 - large * 0.5, 232.0), texte, HORIZONTAL_ALIGNMENT_LEFT, -1, 128, LAMPE)
	var temps: Rect2 = Rect2(960.0 - pas * 4.0 - l * 0.5, 952.0, pas * 8.0 + l, 26.0)
	barres.draw_style_box(_rond(Color("0E1652")), temps)
	barres.draw_style_box(_rond(LAMPE), Rect2(temps.position, Vector2(temps.size.x * lerpf(0.86, 0.70, t / duree()), temps.size.y)))
	for i: int in range(9):
		var b: float = absf(sin((t / TEMPS) * PI * (1.0 if i % 2 == 0 else 0.5) + i * 1.27))
		var h: float = 70.0 + 470.0 * (0.25 + 0.75 * b) * (0.55 + 0.45 * absf(sin(i * 2.1 + t * 2.3)))
		var x0: float = 960.0 - pas * 4.0 - l * 0.5 + i * pas
		barres.draw_rect(Rect2(x0, 880.0 - h, l, h), LAMPE)
		barres.draw_circle(Vector2(x0 + l * 0.5, 880.0 - h), l * 0.5, LAMPE, true, -1.0, true)


static func _rond(couleur: Color) -> StyleBoxFlat:
	var b: StyleBoxFlat = StyleBoxFlat.new()
	b.bg_color = couleur
	b.set_corner_radius_all(13)
	return b


func image(x: float, _dt: float) -> void:
	barres.queue_redraw()
	cadrer(Vector3(lerpf(1.5, 0.9, x / duree()), 4.9, -6.4), Vector3(0.0, 2.55, 8.6), 30.0)
	salon.lune.light_energy = 0.20
	var pulse: float = pow(1.0 - fmod(x / TEMPS, 1.0), 2.0)
	salon.allumer_tele(0.75 + 0.25 * pulse, Color("FFF0CF"))
	(salon.dalle.material_override as StandardMaterial3D).albedo_color = Color.WHITE
	var i: int = 0
	for a: String in salon.pions:
		var p: Pion = salon.pions[a]
		var bat: float = sin(x / TEMPS * PI + (0.0 if i % 2 == 0 else PI))
		p.rotation.z = 0.17 * bat
		p._corps.position.y = 0.16 * absf(bat)
		var k: float = ressort(u(x, TROUVE, TROUVE + 0.32), 2.0) if a == "nuage" else 0.0
		salon.tenir(a, k)
		salon.allumer_tel(a, lerpf(0.7, 1.0, k), COULEURS[a], lerpf(0.7, 2.6, k))
		i += 1
	une_fois("saut", TROUVE + 0.06, func() -> void: (salon.pions["nuage"] as Pion).feter(2))
