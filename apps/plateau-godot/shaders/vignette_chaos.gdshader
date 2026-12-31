// Vignette du Chaos : les bords de l’image battent. Un seul rectangle plein écran, sans lecture de l’image. Pendant le suspense,
// rouge à gauche et vert à droite, sur une nuit violette ; au verdict, la scène met la même couleur des deux côtés.
shader_type canvas_item;
render_mode unshaded;

uniform vec3 couleur : source_color = vec3(0.72, 0.0, 0.05);
uniform vec3 couleur_droite : source_color = vec3(0.03, 0.55, 0.18);
uniform vec3 fond : source_color = vec3(0.05, 0.02, 0.12);
uniform float force : hint_range(0.0, 1.0) = 0.0;
// 0 : seuls les bords ; 1 : toute l’image est sombre, pour lire ce qui est écrit dessus. Le voile s’ouvre autour de l’objet géant
// (`SceneChaos.HAUT_OBJET`), qui est dans la 3D, donc derrière lui : il doit rester clair.
uniform float voile : hint_range(0.0, 1.0) = 0.0;

void fragment() {
	vec2 d = (UV - 0.5) * 2.0;
	float bord = smoothstep(0.35, 1.25, length(d * vec2(0.92, 1.0)));
	float pouls = 0.72 + 0.28 * sin(TIME * 9.4);
	float a = bord * pouls;
	float objet = smoothstep(0.22, 0.42, length((UV - vec2(0.5, 0.29)) * vec2(2.1, 1.0)));
	a *= mix(0.25, 1.0, objet);
	vec3 camp = mix(couleur, couleur_droite, smoothstep(0.34, 0.66, UV.x));
	COLOR = vec4(mix(fond, camp, clamp(a * 1.2, 0.0, 1.0)), force * clamp(max(a, voile * 0.72 * mix(0.06, 1.0, objet)), 0.0, 1.0));
}
