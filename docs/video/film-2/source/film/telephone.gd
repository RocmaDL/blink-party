class_name TelFilm
extends Node3D
## Un téléphone tenu devant l’objectif : son écran montre les vraies captures du jeu (390 × 844 points).
## L’écran regarde vers +Z. `poser` choisit l’image, `glisser` amène la suivante, `appui` dessine le doigt.

const TAILLE: Vector3 = Vector3(0.80, 1.66, 0.085)
const ECRAN: Vector2 = Vector2(0.72, 1.558)
const VUE: Vector2 = Vector2(390.0, 844.0)
const FINESSE: float = 1.8
const DOSSIER: String = "res://film/img/tel/"
const OMBRE_ECRAN: String = "shader_type spatial; render_mode unshaded, cull_back; uniform sampler2D image : source_color, filter_linear; uniform float force = 1.0; uniform vec2 taille = vec2(0.72, 1.558); uniform float rayon = 0.075;
void fragment() { vec2 p = abs((UV - 0.5) * taille) - taille * 0.5 + rayon; float d = length(max(p, 0.0)) - rayon; if (d > 0.0) discard; ALBEDO = texture(image, UV).rgb * force; }"
static var _cache: Dictionary = {}

var vue: SubViewport
var racine: Control
var doigt: Doigt
var libre: Control    # calque de dessin propre au plan
var _a: TextureRect
var _b: TextureRect
var matiere: ShaderMaterial


class Doigt extends Node2D:
	var ou: Vector2 = Vector2.ZERO
	var k: float = 0.0    # 0 à 1 : l’appui, puis l’onde qui s’en va
	var couleur: Color = Color("FFF3D6")
	func regler(p: Vector2, x: float) -> void:
		ou = p
		k = x
		queue_redraw()
	func _draw() -> void:
		if k <= 0.0 or k >= 1.0:
			return
		var plein: float = clampf(k / 0.3, 0.0, 1.0)
		var s: float = clampf((k - 0.3) / 0.7, 0.0, 1.0)
		draw_circle(ou, lerpf(34.0, 24.0, plein), Color(couleur, 0.55 * plein * (1.0 - s)), true, -1.0, true)
		if s > 0.0:
			draw_arc(ou, 24.0 + 46.0 * (1.0 - pow(1.0 - s, 3.0)), 0.0, TAU, 64, Color(couleur, 0.9 * (1.0 - s)), 5.0 * (1.0 - s) + 1.0, true)


func _init() -> void:
	vue = SubViewport.new()
	vue.size = Vector2i(VUE * FINESSE)
	vue.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	vue.disable_3d = true
	add_child(vue)
	racine = Control.new()
	racine.scale = Vector2.ONE * FINESSE
	vue.add_child(racine)
	var fond: ColorRect = ColorRect.new()
	fond.color = Color("0E1652")
	fond.size = VUE
	racine.add_child(fond)
	_a = _image()
	_b = _image()
	libre = Control.new()
	racine.add_child(libre)
	doigt = Doigt.new()
	racine.add_child(doigt)


func construire(plan: PlanFilm) -> void:
	plan.bloc(TAILLE, 0.04, Color("222D85"), Vector3.ZERO, self, true, 3.5)
	plan.bloc(Vector3(TAILLE.x - 0.02, TAILLE.y - 0.02, 0.02), 0.009, Color("080D3A"), Vector3(0, 0, TAILLE.z * 0.5), self, false)
	var e: MeshInstance3D = MeshInstance3D.new()
	var q: QuadMesh = QuadMesh.new()
	q.size = ECRAN
	e.mesh = q
	matiere = ShaderMaterial.new()
	var s: Shader = Shader.new()
	s.code = OMBRE_ECRAN
	matiere.shader = s
	matiere.set_shader_parameter("image", vue.get_texture())
	e.material_override = matiere
	e.position.z = TAILLE.z * 0.5 + 0.0125
	e.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(e)


func _image() -> TextureRect:
	var r: TextureRect = TextureRect.new()
	r.size = VUE
	r.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	r.stretch_mode = TextureRect.STRETCH_SCALE
	r.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
	racine.add_child(r)
	return r


static func capture(nom: String) -> Texture2D:
	if not _cache.has(nom):
		var im: Image = Image.load_from_file(ProjectSettings.globalize_path(DOSSIER + nom + ".png"))
		im.generate_mipmaps()
		_cache[nom] = ImageTexture.create_from_image(im)
	return _cache[nom]


func poser(nom: String) -> void:
	_a.texture = capture(nom) if nom != "" else null
	_b.visible = false


## De l’écran `de` à l’écran `vers` : k de 0 à 1, le suivant monte par-dessus.
func glisser(de: String, vers: String, k: float) -> void:
	_a.texture = capture(de) if de != "" else null
	_b.visible = k > 0.0
	_b.texture = capture(vers)
	_b.position.y = VUE.y * (1.0 - k)


func fondre(de: String, vers: String, k: float) -> void:
	_a.texture = capture(de)
	_b.visible = k > 0.0
	_b.texture = capture(vers)
	_b.position.y = 0.0
	_b.modulate.a = k


## Position dans le monde d’un point de l’écran (en points de téléphone).
func point(p: Vector2) -> Vector3:
	return global_transform * Vector3((p.x / VUE.x - 0.5) * ECRAN.x, (0.5 - p.y / VUE.y) * ECRAN.y, TAILLE.z * 0.5 + 0.02)
