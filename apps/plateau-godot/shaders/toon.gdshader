// Ombrage « toon » à trois tons (voir toon_commun.gdshaderinc).
shader_type spatial;
render_mode specular_disabled, ambient_light_disabled;

#include "res://shaders/toon_commun.gdshaderinc"

void vertex() {
	VERTEX = vent(VERTEX, MODEL_MATRIX, UV, UV2, TIME);
	pos_monde = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
}

void fragment() {
	ALBEDO = couleur_toon(UV, COLOR);
	soleil_au_sol = lire_ombre_peinte();
	EMISSION = emission_couleur.rgb * emission_force;
}

void light() {
	// LIGHT_COLOR vaut couleur × énergie × PI
	DIFFUSE_LIGHT += ton(dot(NORMAL, LIGHT), min(ATTENUATION, soleil_au_sol)) * LIGHT_COLOR / PI;
}
