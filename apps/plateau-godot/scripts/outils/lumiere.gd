extends RefCounted
## La lumière du jeu, à un seul endroit : plateau, quai du lobby et vitrine de l’atelier.
## Le soleil est blanc et d’énergie 1, si bien que le ton clair des shaders toon rend exactement la couleur
## demandée ; ce sont les ombres qui sont froides (voir shaders/toon_commun.gdshaderinc).

const SOLEIL_COULEUR: Color = Color(1.0, 1.0, 1.0)
const SOLEIL_ENERGIE: float = 1.0
## Haut (54°) et de biais : le dessus des objets reste clair dans les quatre quartiers, même quand la caméra
## leur fait face à contre-jour (Port spatial).
const SOLEIL_ANGLE: Vector3 = Vector3(-54.0, -38.0, 0.0)
## Portée des ombres (m) : ce que montre la caméra de suivi (16 m du pion, regard vers l’horizon proche).
const PORTEE_OMBRES: float = 46.0
## Lumière ambiante : ne sert qu’aux matériaux standard éclairés, les shaders toon l’ignorent.
const AMBIANTE: Color = Color("7C86E0")


## Environnement commun (sans ciel) : à compléter par l’appelant s’il lui faut un ciel.
static func environnement(fond: Color) -> Environment:
	var env: Environment = Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = fond
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = AMBIANTE
	env.ambient_light_energy = 0.42
	# aucun matériau du jeu ne reflète le ciel ; sans cette ligne, Godot refait 48 images de reflet par image affichée
	env.reflected_light_source = Environment.REFLECTION_SOURCE_DISABLED
	env.tonemap_mode = Environment.TONE_MAPPER_LINEAR
	return env


static func soleil(ombres: bool, portee: float = PORTEE_OMBRES) -> DirectionalLight3D:
	var s: DirectionalLight3D = DirectionalLight3D.new()
	s.light_color = SOLEIL_COULEUR
	s.light_energy = SOLEIL_ENERGIE
	s.rotation_degrees = SOLEIL_ANGLE
	s.shadow_enabled = ombres
	s.shadow_bias = 0.06
	s.shadow_normal_bias = 1.6
	s.shadow_blur = 1.0
	s.directional_shadow_max_distance = portee
	s.directional_shadow_fade_start = 0.85
	s.directional_shadow_mode = DirectionalLight3D.SHADOW_ORTHOGONAL
	return s
