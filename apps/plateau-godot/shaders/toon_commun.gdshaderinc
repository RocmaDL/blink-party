// Ombrage « toon » à trois tons, commun à toon.gdshader et toon_fondu.gdshader (rendu Compatibility, WebGL 2).
// Aucune dépendance aux normales d’écran : tout se joue dans light().
//
// Le ton clair rend exactement la couleur demandée (DESIGN.md) ; le ton moyen, l’ombre propre et l’ombre portée
// la multiplient par une teinte plus froide. La lumière ambiante est coupée : Godot ajoute la lumière qui porte des
// ombres dans une seconde passe, en sRGB, et la somme des deux brûlait les tons clairs (#C8F290 devenait #FFFFBD).
// Le soleil est donc la seule source, et la qualité basse (sans ombres) donne les mêmes couleurs que la haute.
// La couleur et l’énergie du soleil sont dans scripts/outils/lumiere.gd.
#include "res://shaders/vent.gdshaderinc"

// multiplicateurs en linéaire
const vec3 TON_MOYEN = vec3(0.64, 0.66, 0.84);
const vec3 TON_PORTEE = vec3(0.42, 0.43, 0.72);
const vec3 TON_OMBRE = vec3(0.34, 0.36, 0.64);

uniform vec4 albedo : source_color = vec4(1.0);
uniform sampler2D tex : source_color, filter_linear_mipmap, repeat_enable;
uniform bool utiliser_tex = false;
uniform bool couleur_sommet = false;     // la couleur vient de COLOR (terrain, modèles Blender)
uniform bool sillons = false;            // sol du plateau : grandes taches douces, et rangs labourés du Potager
uniform bool sillons_par_alpha = false;  // intensité des rangs lue dans COLOR.a (terrain)
uniform float echelle_sillons = 1.1;
uniform float seuil_ombre : hint_range(-1.0, 1.0) = 0.10;
uniform float seuil_clair : hint_range(0.0, 1.0) = 0.50;
uniform float douceur : hint_range(0.0, 0.3) = 0.045;    // demi-largeur du passage d’un ton à l’autre
uniform float emission_force : hint_range(0.0, 2.0) = 0.0;
uniform vec4 emission_couleur : source_color = vec4(0.0);

uniform bool ombre_peinte = false;       // sol, chemin et cases : reçoivent les ombres peintes (qualités moyenne et basse)

// Ombres du décor immobile, calculées une seule fois (scripts/outils/ombres_peintes.gd) : 1 au soleil, 0 à l’ombre.
// Cadre : coin (x, z) du carré, inverse de son côté, et 1 si l’image existe (0 en qualité haute : ombres en direct).
global uniform sampler2D ombres_sol : filter_linear, repeat_disable;
global uniform vec4 ombres_cadre;

// Pelouse de la Clairière : centre (x, z) et rayon ; rayon nul : pas de pelouse. Un rond de dalles autour de la case du
// centre, puis de l’herbe tondue en cercles, puis un liseré clair : on reconnaît le cœur du plateau d’un coup d’œil.
uniform vec3 pelouse = vec3(0.0);
const vec3 DALLE = vec3(0.984, 0.918, 0.804);
const vec3 JOINT = vec3(0.847, 0.710, 0.565);
const vec3 HERBE = vec3(0.337, 0.741, 0.522);
const vec3 HERBE_CLAIRE = vec3(0.447, 0.816, 0.612);
const float DALLES_DE = 1.0;
const float DALLES_A = 2.95;

varying vec3 pos_monde;
varying float soleil_au_sol;

float lire_ombre_peinte() {
	if (ombres_cadre.w < 0.5 || !(ombre_peinte || sillons)) {
		return 1.0;
	}
	return texture(ombres_sol, (pos_monde.xz - ombres_cadre.xy) * ombres_cadre.z).r;
}

vec3 peindre_pelouse(vec3 sol, vec2 p) {
	vec2 v = p - pelouse.xy;
	float d = length(v);
	if (d > pelouse.z + 0.6) {
		return sol;
	}
	float a = atan(v.y, v.x);
	if (d > pelouse.z) {
		return mix(DALLE, sol, smoothstep(pelouse.z + 0.20, pelouse.z + 0.24, d));
	}
	if (d > DALLES_A) {
		return mix(HERBE, HERBE_CLAIRE, smoothstep(-0.06, 0.06, sin((d - DALLES_A) * 6.2831 / 1.75)));
	}
	float rang = (d - DALLES_DE) / (DALLES_A - DALLES_DE) * 2.0;
	float nb = floor(rang) < 1.0 ? 14.0 : 20.0;
	float t = fract(a / 6.2831 * nb + 0.5 * floor(rang));
	float bord = min(min(fract(rang), 1.0 - fract(rang)) * 0.98, min(t, 1.0 - t) * 6.2831 * d / nb);
	return mix(JOINT, DALLE, smoothstep(0.030, 0.050, bord));
}

vec3 couleur_toon(vec2 uv, vec4 sommet) {
	vec3 c = albedo.rgb;
	if (utiliser_tex) {
		c *= texture(tex, uv).rgb;
	}
	if (couleur_sommet) {
		c *= sommet.rgb;
	}
	if (sillons) {
		vec2 p = pos_monde.xz;
		if (pelouse.z > 0.0) {
			c = peindre_pelouse(c, p);
		}
		// taches peintes : un ton à peine plus soutenu, à bord net
		float n = sin(p.x * 0.62 + 1.7 * sin(p.y * 0.41)) + sin(p.y * 0.71 + 1.5 * sin(p.x * 0.37 + 0.8));
		c *= 1.0 - 0.045 * smoothstep(0.48, 0.64, n);
		float s = sin((p.x * 0.92 + p.y * 0.39) * 6.2831 / echelle_sillons);
		float m = sillons_par_alpha ? sommet.a : 1.0;
		c *= 1.0 - m * 0.055 * smoothstep(-0.12, 0.12, s);
	}
	return c;
}

vec3 ton(float nl, float attenuation) {
	vec3 t = mix(TON_OMBRE, TON_MOYEN, smoothstep(seuil_ombre - douceur, seuil_ombre + douceur, nl));
	t = mix(t, vec3(1.0), smoothstep(seuil_clair - douceur, seuil_clair + douceur, nl));
	// l’ombre portée a son propre passage : son bord reste net sans être dentelé
	return mix(min(t, TON_PORTEE), t, smoothstep(0.25, 0.75, attenuation));
}
