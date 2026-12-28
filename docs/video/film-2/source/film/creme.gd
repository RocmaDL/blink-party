class_name Creme
extends ColorRect
## La crème qui s’écrase sur l’objectif (`splat` de 0 à 1), puis qui coule et découvre l’image suivante (`coule` de 0 à 1).

const CODE: String = "shader_type canvas_item; uniform float splat = 0.0; uniform float coule = 0.0;
float dans(vec2 uv) {
	vec2 p = (uv - vec2(0.5, 0.48)) * vec2(3.556, 2.0);
	float a = atan(p.y, p.x);
	float bord = splat * 2.75 * (1.0 + 0.13 * sin(a * 6.0 + 0.6) + 0.08 * sin(a * 10.0 + 2.0));
	float x = uv.x;
	float gouttes = 0.16 * pow(0.5 + 0.5 * sin(x * 17.0 + 0.9), 3.0) + 0.11 * pow(0.5 + 0.5 * sin(x * 29.0 + 2.4), 4.0) + 0.05 * sin(x * 5.0);
	float haut = coule * 1.45 - 0.08 - gouttes * smoothstep(0.0, 0.12, coule);
	return min(bord - length(p), (uv.y - haut) * 2.0);
}
void fragment() {
	float d = dans(UV);
	float e = max(fwidth(d), 0.0015);
	vec3 c = mix(vec3(0.858, 0.847, 0.906), vec3(1.0, 0.984, 0.949), smoothstep(0.075 - e, 0.075 + e, d));
	c = mix(vec3(0.055, 0.086, 0.322), c, smoothstep(0.020 - e, 0.020 + e, d));
	COLOR = vec4(c, splat <= 0.0 ? 0.0 : smoothstep(-e, e, d));
}"

var _splat: float = 0.0
var _coule: float = 0.0
var _cerise: Control = Control.new()


func _init() -> void:
	set_anchors_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	var m: ShaderMaterial = ShaderMaterial.new()
	m.shader = Shader.new()
	m.shader.code = CODE
	material = m
	_cerise.draw.connect(_dessiner_cerise)
	add_child(_cerise)
	regler(0.0, 0.0)


## La cerise de la tarte reste collée au milieu, puis glisse avec la crème.
func _dessiner_cerise() -> void:
	if _splat < 0.75:
		return
	var c: Vector2 = Vector2(size.x * 0.5, size.y * (0.50 + _coule * 1.35 + 0.05 * _coule * sin(_coule * 9.0)))
	var r: float = 92.0 * minf(1.0, (_splat - 0.75) * 5.0)
	var nuit: Color = Color("0E1652")
	_cerise.draw_arc(c + Vector2(r * 0.55, -r * 1.25), r * 0.75, PI * 0.95, PI * 1.55, 18, nuit, 26.0, true)
	_cerise.draw_arc(c + Vector2(r * 0.55, -r * 1.25), r * 0.75, PI * 0.97, PI * 1.53, 18, Color("1F9E78"), 12.0, true)
	_cerise.draw_circle(c, r + 8.0, nuit, true, -1.0, true)
	_cerise.draw_circle(c, r, Color("C42A20"), true, -1.0, true)
	_cerise.draw_circle(c + Vector2(-r * 0.07, -r * 0.07), r * 0.90, Color("FF4433"), true, -1.0, true)
	_cerise.draw_circle(c + Vector2(-r * 0.36, -r * 0.38), r * 0.19, Color("FFF3D6"), true, -1.0, true)


func regler(splat: float, coule: float) -> void:
	_splat = splat
	_coule = coule
	_cerise.queue_redraw()
	visible = splat > 0.0 and coule < 1.0
	(material as ShaderMaterial).set_shader_parameter("splat", splat)
	(material as ShaderMaterial).set_shader_parameter("coule", coule)
