class_name Paupieres
extends ColorRect
## Deux paupières en travers de l’image : `ouverture` de 1 (rien) à 0 (fermé), en forme d’œil.

const CODE: String = "shader_type canvas_item; uniform float k = 1.0; uniform vec4 teinte : source_color = vec4(0.055, 0.086, 0.322, 1.0);
void fragment() { vec2 p = (UV - 0.5) * 2.0; float h = k * 2.6; float w = 1.55; float bord = h * (1.0 - (p.x * p.x) / (w * w)); float e = fwidth(p.y) * 1.2; COLOR = vec4(teinte.rgb, k >= 1.0 ? 0.0 : k <= 0.004 ? 1.0 : smoothstep(-e, e, abs(p.y) - bord)); }"

var ouverture: float = 1.0:
	set(v):
		ouverture = clampf(v, 0.0, 1.0)
		visible = ouverture < 1.0
		(material as ShaderMaterial).set_shader_parameter("k", ouverture)


func _init(couleur: Color = Color("0E1652")) -> void:
	set_anchors_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	var m: ShaderMaterial = ShaderMaterial.new()
	m.shader = Shader.new()
	m.shader.code = CODE
	m.set_shader_parameter("teinte", couleur)
	material = m
	ouverture = 1.0


## Position des paupières pour un plan de durée `fin` : s’ouvre au début, se ferme à la fin.
static func cycle(x: float, fin: float, ouvre: bool, ferme: bool) -> float:
	var k: float = 1.0
	if ouvre:
		k = minf(k, pow(clampf(x / 0.30, 0.0, 1.0), 1.7))
	if ferme:
		k = minf(k, pow(clampf((fin - 0.05 - x) / 0.22, 0.0, 1.0), 1.5))
	return k
