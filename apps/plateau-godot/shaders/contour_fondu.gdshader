// Variante de contour.gdshader avec opacité globale.
// Contour par coque inversée. Les normales lissées sont portées par CUSTOM0
// (CUSTOM0, voir OutilsMesh) pour que la coque ne se déchire pas sur les arêtes vives.
// L’épaisseur croît avec la distance pour garder un trait d’environ 3 à 5 px.
shader_type spatial;
render_mode cull_front, unshaded, shadows_disabled, blend_mix;

#include "res://shaders/vent.gdshaderinc"

uniform vec4 couleur : source_color = vec4(0.0549, 0.0863, 0.3216, 1.0);
uniform float epaisseur_px : hint_range(0.0, 12.0) = 4.0;
uniform float opacite : hint_range(0.0, 1.0) = 1.0;

void vertex() {
	VERTEX = vent(VERTEX, MODEL_MATRIX, UV, UV2, TIME);
	vec3 n = CUSTOM0.xyz;
	vec3 vue = (MODELVIEW_MATRIX * vec4(VERTEX, 1.0)).xyz;
	float echelle = max(length(MODEL_MATRIX[0].xyz), 0.0001);
	// 1 px à une distance d vaut environ d * 0.00068 m (fov 40° en 1080p) ; de loin (vue d’ensemble), le trait
	// s’affine de moitié, sinon il mange les petits objets
	float loin = mix(1.0, 0.5, smoothstep(24.0, 60.0, -vue.z));
	float largeur = epaisseur_px * loin * max(-vue.z, 0.5) * 0.00068 / echelle;
	// opacité de sommet nulle : lettres et chiffres en relief, où le trait déborderait dans les creux
	VERTEX += normalize(n) * largeur * step(0.02, COLOR.a);
}

void fragment() {
	ALBEDO = couleur.rgb;
	ALPHA = opacite;
}
