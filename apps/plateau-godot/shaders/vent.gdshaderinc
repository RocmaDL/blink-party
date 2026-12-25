// Balancement léger des plantes, partagé par l’ombrage et par le contour (les deux doivent bouger ensemble).
// Nul au pied de l’objet, croissant avec la hauteur ; la phase vient de la position, pour que deux plantes
// voisines ne bougent jamais d’un même mouvement. `balancement` = 0 : aucun calcul.
uniform float balancement : hint_range(0.0, 0.4) = 0.0;
// Décor fondu en un seul maillage (`Regroupeur`) : le pied de la plante est dans UV (x, z) et UV2.x (y), son
// amplitude dans UV2.y.
uniform bool vent_par_sommet = false;

vec3 pousser(vec3 monde, vec3 origine, float amplitude, float temps) {
	float h = max(monde.y - origine.y, 0.0);
	float force = amplitude * h * h / (h + 1.5);
	float phase = origine.x * 0.41 + origine.z * 0.53;
	float rafale = 0.35 + sin(temps * 1.15 + phase) + 0.35 * sin(temps * 2.3 + phase * 2.1 + monde.y * 0.9);
	float travers = 0.45 * sin(temps * 0.9 + phase * 1.7 + 1.3);
	return vec3(rafale, 0.0, travers) * force;
}

vec3 vent(vec3 sommet, mat4 modele, vec2 pied, vec2 pied_amplitude, float temps) {
	if (vent_par_sommet) {
		return sommet + pousser(sommet, vec3(pied.x, pied_amplitude.x, pied.y), pied_amplitude.y, temps);
	}
	if (balancement <= 0.0) {
		return sommet;
	}
	vec3 d = pousser((modele * vec4(sommet, 1.0)).xyz, modele[3].xyz, balancement, temps);
	// du monde vers le repère du modèle (rotation et échelle uniforme)
	mat3 m = mat3(modele);
	return sommet + (d * m) / max(dot(m[0], m[0]), 0.0001);
}
