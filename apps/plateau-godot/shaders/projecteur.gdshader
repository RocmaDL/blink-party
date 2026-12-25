// Projecteur des grands moments : la scène s’assombrit autour d’un cercle, avec des rayons dorés derrière le sujet.
// Un seul rectangle plein écran, sans lecture de l’image : peu coûteux, même sur une petite télé.
shader_type canvas_item;
render_mode unshaded;

uniform vec3 nuit : source_color = vec3(0.031, 0.051, 0.227);
uniform vec3 or : source_color = vec3(1.0, 0.824, 0.247);
uniform vec2 taille = vec2(1920.0, 1080.0);
uniform vec2 centre = vec2(960.0, 540.0);
uniform float rayon = 300.0;
uniform float ombre : hint_range(0.0, 1.0) = 0.0;
uniform float rayons : hint_range(0.0, 1.0) = 0.0;
// jusqu’où les rayons descendent : 1 tout autour, 0 seulement au-dessus du sujet (quand il y a à lire dessous)
uniform float bas : hint_range(0.0, 1.0) = 1.0;

void fragment() {
	vec2 d = UV * taille - centre;
	float r = length(d);
	float bord = smoothstep(rayon, rayon * 1.18, r);
	float a = ombre * bord;
	vec3 c = nuit;
	if (rayons > 0.001) {
		// douze rayons pleins qui tournent lentement et s’affinent jusqu’à une pointe : un doré transparent sur du
		// bleu nuit donnerait un kaki sale. `rayons` règle leur longueur, ils jaillissent donc du sujet
		float onde = sin(atan(d.y, d.x) * 12.0 + TIME * 0.7);
		float seuil = mix(-0.1, 1.05, clamp((r - rayon) / (rayon * 2.6 * rayons), 0.0, 1.0));
		float force = smoothstep(seuil - 0.05, seuil + 0.05, onde) * bord * (1.0 - smoothstep(bas, bas + 0.06, d.y / max(r, 1.0)));
		c = mix(c, or, force);
		a = mix(a, 0.94, force);
	}
	COLOR = vec4(c, a);
}
