// Ciel étoilé de « Ciel de poche » : fond outremer uni, étoiles rares, quelques étoiles à rais.
shader_type sky;

uniform vec3 fond : source_color = vec3(0.0784, 0.1255, 0.4314);
uniform vec3 fond_bas : source_color = vec3(0.0549, 0.0863, 0.3216);
uniform vec3 etoile : source_color = vec3(1.0, 0.953, 0.839);

// Crépuscule : lueur du couchant au bas de l’image. La caméra regarde toujours vers le bas, un dégradé selon la direction
// du regard ne se verrait donc pas.
uniform float soir : hint_range(0.0, 1.0) = 0.0;
uniform vec3 lueur : source_color = vec3(0.847, 0.420, 0.373);

float hash(vec3 p) {
	p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
	p *= 17.0;
	return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

void sky() {
	vec3 d = normalize(EYEDIR);
	vec3 col = mix(fond_bas, fond, smoothstep(-0.5, 0.6, d.y));
	col = mix(col, lueur, soir * smoothstep(0.25, 1.15, SCREEN_UV.y));
	float total = 0.0;
	for (int i = 0; i < 3; i++) {
		float echelle = 38.0 + float(i) * 34.0;
		vec3 g = d * echelle;
		vec3 id = floor(g);
		vec3 f = fract(g) - 0.5;
		float h = hash(id + float(i) * 17.0);
		if (h > 0.93) {
			float taille = 0.06 + 0.08 * hash(id + 3.0);
			float scint = 0.75 + 0.25 * sin(TIME * (0.6 + h * 2.0) + h * 60.0);
			total += smoothstep(taille, taille * 0.2, length(f)) * scint * (1.0 - 0.25 * float(i));
		}
	}
	col += etoile * clamp(total, 0.0, 1.0);
	COLOR = col;
}
