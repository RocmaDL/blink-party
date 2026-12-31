// Halo d’une lanterne dans la brume : un disque de lumière ajoutée, sans lampe ni effet plein écran. Deux usages, selon la couleur
// de l’instance : posé à plat (alpha 1) ou tourné vers la caméra autour de la lanterne (alpha 0).
shader_type spatial;
render_mode unshaded, blend_add, depth_draw_never, shadows_disabled, cull_disabled, fog_disabled;

uniform float force = 1.0;
varying float a_plat;

void vertex() {
	a_plat = COLOR.a;
	if (COLOR.a < 0.5) {
		vec3 centre = (MODELVIEW_MATRIX * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
		float taille = length(MODELVIEW_MATRIX[0].xyz);
		// avancé d’un demi-mètre vers l’objectif : le halo entoure la lanterne au lieu d’être coupé par elle
		POSITION = PROJECTION_MATRIX * vec4(centre + vec3(VERTEX.x, -VERTEX.z, 0.0) * taille - normalize(centre) * 0.5, 1.0);
	}
}

void fragment() {
	float r = length(UV - 0.5) * 2.0;
	float doux = 1.0 - smoothstep(0.0, 1.0, r);
	// à plat, deux cernes francs comme le reste du dessin ; autour de la lanterne, un fondu
	float cerne = 0.55 * (1.0 - smoothstep(0.94, 1.0, r)) + 0.45 * (1.0 - smoothstep(0.50, 0.56, r));
	ALBEDO = COLOR.rgb * force * mix(doux * doux, cerne, a_plat);
}
