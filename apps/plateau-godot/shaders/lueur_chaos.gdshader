// Lueur de la case Chaos : un halo qui bat comme un cœur (deux coups, puis un silence), rouge sang à gauche, vert à droite, comme
// les deux moitiés de la case. Un carré à plat, tourné comme elle, en ajout de
// lumière : aucun effet plein écran, un seul matériau pour toutes les cases.
shader_type spatial;
render_mode unshaded, blend_add, depth_draw_never, shadows_disabled, cull_disabled, fog_disabled;

uniform vec3 couleur : source_color = vec3(1.0, 0.09, 0.13);
uniform vec3 couleur_chance : source_color = vec3(0.12, 0.90, 0.28);

float battement(float t) {
	float a = fract(t * 0.62);
	return exp(-pow((a - 0.12) * 14.0, 2.0)) + 0.7 * exp(-pow((a - 0.34) * 12.0, 2.0));
}

void fragment() {
	float r = length(UV - 0.5) * 2.0;
	// l’anneau commence au bord noir de la case (rayon 0,93 m sur un carré de 3,7 m) et s’éteint avant le bord du carré
	float halo = smoothstep(0.42, 0.56, r) * (1.0 - smoothstep(0.56, 1.0, r));
	ALBEDO = mix(couleur, couleur_chance, smoothstep(0.42, 0.58, UV.x));
	ALPHA = halo * (0.38 + 0.62 * battement(TIME));
}
