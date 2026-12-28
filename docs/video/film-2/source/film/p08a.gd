extends PlanFilm
## 8a. On ressort de la télé : le salon. Jo dessine sur son téléphone, le même trait apparaît sur la télé.

const FOV: float = 32.0
const TRAIT0: float = 2.45
const TRAIT1: float = 4.75
const NB: int = 26
const BAISSER: float = 1.35       # la télé cligne
var salon: Salon
var tel: TelFilm
var bras: Node3D
var feuille: TextureRect
var cadre: Panel
var cils: Paupieres
var regions: Array = []
var z_plein: float


func duree() -> float:
	return 5.15


func preparer() -> void:
	poser_camera(FOV)
	salon = Salon.new()
	add_child(salon)
	salon.construire(self)
	salon.mur_canape.visible = false
	z_plein = Salon.TELE.z + 0.03 - (Salon.DALLE.y * 0.5) / tan(deg_to_rad(FOV * 0.5))
	var tele: EcranTele = salon.tele
	tele.logo.visible = false
	var im: Image = Image.load_from_file(ProjectSettings.globalize_path("res://film/img/fin-p07.png"))
	im.generate_mipmaps()
	tele.image.texture = ImageTexture.create_from_image(im)
	tele.image.visible = true
	cadre = Panel.new()
	var s: StyleBoxFlat = StyleBoxFlat.new()
	s.bg_color = LAMPE
	s.set_corner_radius_all(36)
	cadre.add_theme_stylebox_override("panel", s)
	cadre.size = Vector2(960, 960)
	cadre.position = Vector2(480, 60)
	cadre.visible = false
	tele.add_child(cadre)
	feuille = TextureRect.new()
	feuille.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	feuille.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
	feuille.size = Vector2(920, 920)
	feuille.position = Vector2(20, 20)
	cadre.add_child(feuille)
	cils = Paupieres.new(OUTREMER)
	cils.set_anchors_preset(Control.PRESET_TOP_LEFT)
	cils.size = Vector2(1920, 1080)
	tele.add_child(cils)
	for i: int in range(NB):
		var a: AtlasTexture = AtlasTexture.new()
		a.atlas = TelFilm.capture("trait-%02d" % i)
		a.region = Rect2(40, 642, 1090, 1090)
		regions.append(a)
	bras = Node3D.new()
	camera.add_child(bras)
	tel = TelFilm.new()
	bras.add_child(tel)
	tel.construire(self)
	lampe(Color("DDE4FF"), 1.1, 6.0, Vector3(-1.2, 1.4, 0.6), camera)


func image(x: float, _dt: float) -> void:
	var recul: float = doux(u(x, 0.10, 2.0))
	var oeil: Vector3 = Vector3(0.0, lerpf(Salon.TELE.y, 4.75, recul), lerpf(z_plein, -6.6, recul))
	cadrer(oeil, Vector3(lerpf(0.0, -0.75, doux(u(x, 1.4, 2.6))), lerpf(Salon.TELE.y, 2.75, recul), Salon.TELE.z), FOV)
	salon.lune.light_energy = 0.16
	var bleu: Color = Color("AEBBFF") if x < BAISSER else Color("FFF0CF")
	salon.allumer_tele(1.0, bleu)
	(salon.dalle.material_override as StandardMaterial3D).albedo_color = Color.WHITE
	var n: int = clampi(int(floor(u(x, TRAIT0, TRAIT1) * (NB - 1) + 0.001)), 0, NB - 1)
	cils.ouverture = minf(pow(clampf((BAISSER - x) / 0.2, 0.0, 1.0), 1.5) if x < BAISSER else 1.0, pow(clampf((x - BAISSER - 0.06) / 0.26, 0.0, 1.0), 1.7) if x >= BAISSER else 1.0)
	if x >= BAISSER:
		salon.tele.image.visible = false
		salon.tele.fond.color = OUTREMER
		cadre.visible = true
		feuille.texture = regions[n]
	var i: int = 0
	for a: String in salon.pions:
		salon.allumer_tel(a, 0.8, COULEURS[a], 0.8)
		salon.tenir(a, 0.0, 0.0)
		(salon.pions[a] as Pion).rotation.z = 0.05 * sin(x * 2.4 + i * 1.3)
		i += 1
	var monte: float = ressort(u(x, 1.55, 2.1), 1.0)
	bras.position = Vector3(0.62, lerpf(-2.3, -0.06, monte), -2.7)
	bras.rotation = Vector3(deg_to_rad(-3.0), deg_to_rad(-10.0 + 1.4 * sin(x * 1.1)), deg_to_rad(-3.0 + 0.8 * sin(x * 1.7)))
	bras.scale = Vector3.ONE * 0.82
	tel.poser("trait-%02d" % n)
