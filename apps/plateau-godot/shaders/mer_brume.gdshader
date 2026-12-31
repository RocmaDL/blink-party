// La mer de nuages de Port-Brume : un seul plan opaque. Les volumes sont peints dans une image (`outils/textures/nuages_port.py`),
// rendue en quatre tons francs. Autour des rochers, les nuages s’éclaircissent ; sous les pontons, ils s’assombrissent ; sous les
// lanternes, ils se réchauffent. Le soleil ne fait que les teinter : au Crépuscule et pendant le Chaos, la mer suit le ciel.
shader_type spatial;
render_mode specular_disabled, ambient_light_disabled, shadows_disabled;

uniform sampler2D nuages : filter_linear_mipmap, repeat_enable;
// Autour du plateau : distance aux rochers (rouge), aux planches (vert), et lumière des lanternes (bleu).
uniform sampler2D abords : filter_linear, repeat_disable, hint_default_white;
uniform vec4 cadre = vec4(0.0);      // coin (x, z), puis inverse de la largeur et de la profondeur ; nul : pas d’abords
uniform float portee = 6.0;          // distance (m) codée par la valeur 1
uniform float carreau = 27.0;        // côté du carreau de nuages (m)
uniform vec2 centre = vec2(0.0);     // milieu du plateau
uniform vec3 creux : source_color = vec3(0.047, 0.169, 0.180);
uniform vec3 fond : source_color = vec3(0.078, 0.247, 0.259);
uniform vec3 nuage : source_color = vec3(0.129, 0.353, 0.357);
uniform vec3 crete : source_color = vec3(0.247, 0.498, 0.486);
uniform vec3 brume : source_color = vec3(0.749, 0.847, 0.812);
uniform vec3 lanterne : source_color = vec3(1.0, 0.804, 0.518);

uniform vec3 couchant : source_color = vec3(0.847, 0.420, 0.373);    // celui du ciel (`ciel.gdshader`)

varying vec2 p;
varying float ecran;

void vertex() {
	p = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xz;
}

void fragment() {
	vec3 a = texture(nuages, (p + vec2(TIME * 0.22, TIME * 0.09)) / carreau).rgb;
	float grand = texture(nuages, (p.yx + vec2(TIME * 0.05, 40.0)) / (carreau * 4.3)).b;
	vec3 bord = vec3(1.0, 1.0, 0.0);
	if (cadre.z > 0.0) {
		vec2 uv = (p - cadre.xy) * cadre.zw;
		if (uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0) {
			bord = texture(abords, uv).rgb;
		}
	}
	float roche = bord.r * portee;
	float ombre = 1.0 - smoothstep(0.0, 0.9, bord.g * portee);
	float pres = 1.0 - smoothstep(0.2, 3.8, roche);
	// des bancs de nuages, et entre eux de grandes plages calmes
	float banc = smoothstep(0.42, 0.72, grand + pres * 0.45);
	float h = a.r * (0.35 + 0.65 * banc) + banc * 0.22;
	vec3 c = mix(creux, fond, smoothstep(0.16, 0.30, h));
	c = mix(c, nuage, smoothstep(0.42, 0.47, h) * (0.35 + 0.65 * smoothstep(0.42, 0.50, a.g)));
	c = mix(c, crete, smoothstep(0.80, 0.84, a.g) * smoothstep(0.58, 0.64, h) * 0.55);
	// collier de brume au pied des rochers
	c = mix(c, brume, smoothstep(-0.05, 0.06, pres * 0.95 + a.r * 0.45 - 0.92) * (0.58 + 0.42 * smoothstep(0.50, 0.57, a.g)));
	c *= 1.0 - 0.45 * ombre;
	// loin du plateau, la nuit reprend le dessus
	c = mix(c, creux, 0.62 * smoothstep(22.0, 62.0, distance(p, centre)));
	c += lanterne * bord.b * bord.b * 0.30 * (0.45 + 0.55 * smoothstep(0.42, 0.50, a.g));
	ALBEDO = c;
	ecran = SCREEN_UV.y;
}

void light() {
	// Vue d’en haut, la mer cache le ciel : c’est elle qui montre l’heure. Plus le soleil tire vers le rouge, plus elle passe du
	// pétrole au prune, et le couchant luit au bas de l’image.
	float soir = clamp((LIGHT_COLOR.r - LIGHT_COLOR.g) / max(LIGHT_COLOR.r, 0.001) / 0.14, 0.0, 1.0);
	float clair = dot(ALBEDO, vec3(0.3, 0.6, 0.1));
	vec3 c = mix(ALBEDO, ALBEDO * mix(vec3(1.45, 0.70, 0.92), vec3(0.95, 0.74, 0.84), clair) + vec3(0.020, 0.003, 0.028), soir * 0.85);
	c = mix(c, couchant * (0.30 + 0.55 * clair), soir * (0.55 - 0.25 * clair) * smoothstep(0.25, 1.15, ecran));
	DIFFUSE_LIGHT += LIGHT_COLOR / PI * c / max(ALBEDO, vec3(0.004));
}
