// Arc de navette : lumineux, sans ombrage, qui s’efface près de la caméra pour ne
// jamais masquer les cases du joueur qu’on suit.
shader_type spatial;
render_mode unshaded, cull_disabled;

uniform vec4 couleur : source_color = vec4(0.48, 1.0, 0.91, 1.0);
uniform float force : hint_range(0.0, 2.0) = 1.0;
uniform float alpha_base : hint_range(0.0, 1.0) = 0.95;
uniform float fondu_min = 9.0;
uniform float fondu_max = 17.0;

varying float distance_cam;

void vertex() {
	distance_cam = length((MODELVIEW_MATRIX * vec4(VERTEX, 1.0)).xyz);
}

void fragment() {
	ALBEDO = couleur.rgb * force;
	ALPHA = alpha_base * smoothstep(fondu_min, fondu_max, distance_cam);
}
