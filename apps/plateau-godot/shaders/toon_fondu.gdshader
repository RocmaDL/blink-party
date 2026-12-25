// Variante de toon.gdshader avec opacité globale (pion « en orbite » à 40 %).
shader_type spatial;
render_mode specular_disabled, ambient_light_disabled, blend_mix;

#include "res://shaders/toon_commun.gdshaderinc"

uniform float opacite : hint_range(0.0, 1.0) = 1.0;

void vertex() {
	VERTEX = vent(VERTEX, MODEL_MATRIX, UV, UV2, TIME);
	pos_monde = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
}

void fragment() {
	ALBEDO = couleur_toon(UV, COLOR);
	soleil_au_sol = lire_ombre_peinte();
	ALPHA = opacite;
	EMISSION = emission_couleur.rgb * emission_force;
}

void light() {
	DIFFUSE_LIGHT += ton(dot(NORMAL, LIGHT), min(ATTENUATION, soleil_au_sol)) * LIGHT_COLOR / PI;
}
