class_name CasePlateau
extends Node3D
## Une case du plateau : disque épais en relief, symbole du type sur le dessus.
## Diamètre 2 m (case Blink 2,5 m), repris des pictos de la direction artistique.

const COULEURS: Dictionary = {
	"bleue": Color("3F86FF"), "rouge": Color("FF6B4A"), "blink": Color("FFD23F"),
	"boutique": Color("33D69F"), "chaos": Color("FF6FD8"),
	"cadeau": Color("B9C2F0"), "vol_blink": Color("9670FF"),
}
const PICTOS: Dictionary = {
	"bleue": "res://assets/pictos/case-bleue.svg", "rouge": "res://assets/pictos/case-rouge.svg",
	"blink": "res://assets/pictos/case-blink.svg", "boutique": "res://assets/pictos/case-boutique.svg",
	"chaos": "res://assets/pictos/case-chaos.svg", "cadeau": "res://assets/pictos/case-generique.svg",
	"vol_blink": "res://assets/pictos/case-generique.svg",
}
const EPAISSEUR: float = 0.5

static var _cache_corps: Dictionary = {}

var type_case: String = "bleue"
var rayon: float = 1.0
var _corps: Node3D
var _echelle_repos: Vector3 = Vector3.ONE


func configurer(type: String, pilier: float = 1.0) -> void:
	type_case = type
	rayon = 1.25 if type == "blink" else 1.0
	var couleur: Color = COULEURS.get(type, COULEURS["bleue"])
	_corps = Node3D.new()
	_corps.name = "Corps"
	add_child(_corps)

	var mesh: Mesh = _mesh_corps(type, pilier)
	var corps: MeshInstance3D = OutilsMesh.primitive(mesh, couleur.darkened(0.25), true, 4.5)
	# le haut du corps est à +EPAISSEUR/2, le pilier s’enfonce vers le bas
	corps.position.y = (EPAISSEUR - pilier) * 0.5 - EPAISSEUR * 0.5 + 0.0
	corps.position.y = -(pilier * 0.5)
	_corps.add_child(corps)

	var picto: Texture2D = load(PICTOS.get(type, PICTOS["bleue"]))
	var q: QuadMesh = QuadMesh.new()
	var cote: float = rayon * 2.0 * 120.0 / (88.0 if type != "blink" else 96.0)
	if type == "boutique":
		cote = 1.78 * 120.0 / 92.0
	q.size = Vector2(cote, cote)
	var mat: StandardMaterial3D = StandardMaterial3D.new()
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA_DEPTH_PRE_PASS
	mat.albedo_texture = picto
	mat.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
	var qi: MeshInstance3D = MeshInstance3D.new()
	qi.mesh = q
	qi.material_override = mat
	qi.rotation_degrees = Vector3(-90, 0, 0)
	qi.position = Vector3(0, 0.262, 0)
	qi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	_corps.add_child(qi)


## Un pion passe dessus : la case grossit à 112 % puis revient (0,2 s).
func passage() -> void:
	_rebond(1.12, 0.2)


## Un pion s’arrête dessus : 118 %, 0,36 s.
func arret() -> void:
	_rebond(1.18, 0.36)


func _rebond(facteur: float, duree: float) -> void:
	if _corps == null:
		return
	var t: Tween = create_tween()
	t.tween_property(_corps, "scale", Vector3(facteur, 1.0, facteur), duree * 0.4).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
	t.tween_property(_corps, "scale", _echelle_repos, duree * 0.6).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)


## Maillage du corps, partagé entre les cases de même type et même pilier (les normales
## lissées du contour ne sont calculées qu’une fois par maillage).
static func _mesh_corps(type: String, pilier: float) -> Mesh:
	var cle: String = "%s|%.2f|%s" % [type, pilier, str(OutilsMesh.contours_actifs)]
	if _cache_corps.has(cle):
		return _cache_corps[cle]
	var rayon_t: float = 1.25 if type == "blink" else 1.0
	var mesh: Mesh
	if type == "boutique":
		var b: BoxMesh = BoxMesh.new()
		b.size = Vector3(1.78, EPAISSEUR + pilier, 1.78)
		mesh = b
	else:
		var c: CylinderMesh = CylinderMesh.new()
		c.top_radius = rayon_t
		c.bottom_radius = rayon_t * 0.96
		c.height = EPAISSEUR + pilier
		c.radial_segments = 6 if (type == "cadeau" or type == "vol_blink") else 40
		c.rings = 1
		mesh = c
	_cache_corps[cle] = mesh
	return mesh
