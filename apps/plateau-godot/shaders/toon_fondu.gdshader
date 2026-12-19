// Variante de toon.gdshader avec opacité globale (pion « en orbite » à 40 %).
// Ombrage « toon » à trois tons pour le rendu Compatibility (WebGL 2).
// Aucune dépendance aux normales d’écran : tout se joue dans light().
shader_type spatial;
render_mode specular_disabled, blend_mix;

uniform vec4 albedo : source_color = vec4(1.0);
uniform sampler2D tex : source_color, filter_linear_mipmap, repeat_enable;
uniform bool utiliser_tex = false;
uniform bool couleur_sommet = false;     // la couleur vient de COLOR (terrain)
uniform bool sillons = false;            // rangs de terre labourée (Potager)
uniform bool sillons_par_alpha = false;  // intensité des sillons lue dans COLOR.a (terrain)
uniform float echelle_sillons = 1.1;
uniform float seuil_ombre : hint_range(0.0, 1.0) = 0.22;
uniform float seuil_clair : hint_range(0.0, 1.0) = 0.62;
uniform float ton_ombre : hint_range(0.0, 1.0) = 0.42;
uniform float ton_moyen : hint_range(0.0, 1.5) = 0.72;
uniform float ton_clair : hint_range(0.0, 2.0) = 0.92;
uniform float emission_force : hint_range(0.0, 2.0) = 0.0;
uniform vec4 emission_couleur : source_color = vec4(0.0);
uniform float opacite : hint_range(0.0, 1.0) = 1.0;

varying vec3 pos_monde;

void vertex() {
	pos_monde = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
}

void fragment() {
	vec4 c = albedo;
	if (utiliser_tex) {
		c *= texture(tex, UV);
	}
	if (couleur_sommet) {
		c.rgb *= COLOR.rgb;
	}
	if (sillons) {
		float s = sin((pos_monde.x * 0.92 + pos_monde.z * 0.39) * 6.2831 / echelle_sillons);
		float m = sillons_par_alpha ? COLOR.a : 1.0;
		c.rgb *= 1.0 + m * (0.07 * smoothstep(-0.2, 0.2, s) - 0.04);
	}
	ALBEDO = c.rgb;
	ALPHA = opacite;
	EMISSION = emission_couleur.rgb * emission_force;
}

void light() {
	float nl = dot(NORMAL, LIGHT) * ATTENUATION;
	float b = ton_ombre;
	b = mix(b, ton_moyen, step(seuil_ombre, nl));
	b = mix(b, ton_clair, step(seuil_clair, nl));
	DIFFUSE_LIGHT += LIGHT_COLOR * b;
}
