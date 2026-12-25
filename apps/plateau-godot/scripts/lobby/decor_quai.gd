class_name DecorQuai
extends Node3D
## Le lieu du lobby : îlot, quai à deux étages, jardin et ciel fondus en un seul maillage, la fusée et le Blink.
## Le maillage sort de l’atelier Blender (`outils/blender/modeles/lobby.py`) avec ses normales lissées, ses creux et son
## vent déjà écrits : rien à calculer au démarrage. Les pièces qui vivent (fusée, Blink) sont à part.

const LOBBY: String = "res://assets/modeles/lobby.glb"
const FUSEE: String = "res://assets/modeles/fusee.glb"
const BLINK: String = "res://assets/modeles/blink.glb"
const TRAIT: Color = Color("6D78C8")
const LAMPE: Color = Color("FFF3D6")
const BRUME: Color = Color("B9C2F0")
const RELEVE: Color = Color("1C2A86")
## La caméra du lobby (30°) grossit plus que celle du plateau (40°) : même trait à l’écran.
const EPAISSEUR: float = 2.8
const NB_ETOILES: int = 36
const ECHELLE_FUSEE: float = 1.08
const ECHELLE_BLINK: float = 0.85
const NB_HUBLOTS: int = 2
const PENTES_HUBLOTS: Array[float] = [10.0, 19.0]
const RAYONS_HUBLOTS: Array[float] = [0.19, 0.076]

var _objets: Array[ShaderMaterial] = []    # matières à contour du décor : le trait s’enlève en qualité basse
var _contours: Array[Material] = []
var _ancres: Dictionary = {}               # nom -> position, repère du lobby
var _fusee: Node3D
var _vitre: StandardMaterial3D
var _vapeur: CPUParticles3D
var _oeil: Node3D
var _centre_oeil: Vector3 = Vector3.ZERO
var _prete: bool = false
var _temps: float = 0.0
var _tween_oeil: Tween
var _tween_vitre: Tween
var _clins_attente: int = 0


func construire(contours: bool) -> void:
	var lieu: Node3D = poser(LOBBY, contours, EPAISSEUR, _objets)
	lieu.name = "Lieu"
	add_child(lieu)
	for n: Node in lieu.find_children("*", "Node3D", true, false):
		if not n is MeshInstance3D:
			_ancres[str(n.name)] = (n as Node3D).position
	for m: ShaderMaterial in _objets:
		_contours.append(m.next_pass)
	_construire_fusee(contours)
	_construire_blink(contours)
	_construire_etoiles()


## Point repère du modèle (`Place_0`, `Blink`…).
func ancre(nom: String) -> Vector3:
	return _ancres.get(nom, Vector3.ZERO)


## Charge un modèle de `SceneFondue` : matière du sol sans contour, matière des objets avec, vent et normales déjà écrits.
static func poser(chemin: String, contours: bool, epaisseur_px: float, objets: Array[ShaderMaterial] = []) -> Node3D:
	var racine: Node3D = (load(chemin) as PackedScene).instantiate() as Node3D
	for n: Node in racine.find_children("*", "MeshInstance3D", true, false):
		var maillage: Mesh = (n as MeshInstance3D).mesh
		for s: int in range(maillage.get_surface_count()):
			var importee: Material = maillage.surface_get_material(s)
			var sol: bool = importee.resource_name == "sol"
			var m: ShaderMaterial = OutilsMesh.toon(Color.WHITE, contours and not sol, null, epaisseur_px)
			m.resource_name = importee.resource_name
			m.set_shader_parameter("couleur_sommet", true)
			if sol:
				m.set_shader_parameter("sillons", true)
				m.set_shader_parameter("sillons_par_alpha", true)
				m.render_priority = 1    # après les objets : ce qu’ils cachent n’est pas colorié
				(n as MeshInstance3D).cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			else:
				if importee.resource_name == "plante":
					m.set_shader_parameter("vent_par_sommet", true)
					if m.next_pass != null:
						(m.next_pass as ShaderMaterial).set_shader_parameter("vent_par_sommet", true)
				objets.append(m)
			maillage.surface_set_material(s, m)
	return racine


## Qualité basse : le décor perd son trait (un dessin et la moitié des triangles) ; fusée, Blink et pions le gardent.
func montrer_contours(oui: bool) -> void:
	for i: int in range(_objets.size()):
		_objets[i].next_pass = _contours[i] if oui else null


func _construire_fusee(contours: bool) -> void:
	_fusee = poser(FUSEE, contours, EPAISSEUR)
	_fusee.name = "Fusee"
	_fusee.position = ancre("Fusee")
	_fusee.scale = Vector3.ONE * ECHELLE_FUSEE
	add_child(_fusee)
	_vitre = StandardMaterial3D.new()
	_vitre.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	_vitre.albedo_color = TRAIT
	for i: int in range(NB_HUBLOTS):
		var repere: Node3D = _fusee.find_child("Hublot_%d" % i, true, false) as Node3D
		var disque: CylinderMesh = CylinderMesh.new()
		disque.top_radius = RAYONS_HUBLOTS[i]
		disque.bottom_radius = RAYONS_HUBLOTS[i]
		disque.height = 0.02
		disque.radial_segments = 20
		disque.rings = 1
		var vitre: MeshInstance3D = MeshInstance3D.new()
		vitre.mesh = disque
		vitre.material_override = _vitre
		vitre.rotation_degrees.x = 90.0 - PENTES_HUBLOTS[i]
		vitre.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		repere.add_child(vitre)
	_vapeur = CPUParticles3D.new()
	_vapeur.name = "Vapeur"
	_vapeur.emitting = false
	_vapeur.amount = 14
	_vapeur.lifetime = 2.4
	_vapeur.emission_shape = CPUParticles3D.EMISSION_SHAPE_RING
	_vapeur.emission_ring_axis = Vector3.UP
	_vapeur.emission_ring_radius = 0.62
	_vapeur.emission_ring_inner_radius = 0.50
	_vapeur.emission_ring_height = 0.02
	_vapeur.direction = Vector3.UP
	_vapeur.spread = 8.0
	_vapeur.gravity = Vector3.ZERO
	_vapeur.initial_velocity_min = 0.04
	_vapeur.initial_velocity_max = 0.10
	_vapeur.radial_accel_min = 0.16
	_vapeur.radial_accel_max = 0.26
	_vapeur.scale_amount_min = 0.7
	_vapeur.scale_amount_max = 1.15
	var gonfle: Curve = Curve.new()
	gonfle.add_point(Vector2(0.0, 0.15))
	gonfle.add_point(Vector2(0.35, 1.0))
	gonfle.add_point(Vector2(1.0, 0.0))
	_vapeur.scale_amount_curve = gonfle
	var bouffee: SphereMesh = SphereMesh.new()
	bouffee.radius = 0.30
	bouffee.height = 0.46
	bouffee.radial_segments = 10
	bouffee.rings = 5
	bouffee.material = OutilsMesh.toon(LAMPE, false)
	_vapeur.mesh = bouffee
	_vapeur.position = ancre("Fusee") + Vector3(0.0, 0.05, 0.0)
	_vapeur.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(_vapeur)


## Assez de monde à bord : les hublots s’allument et la fusée souffle.
func preparer_fusee(prete: bool) -> void:
	if prete == _prete:
		return
	_prete = prete
	_vapeur.emitting = prete
	if _tween_vitre != null:
		_tween_vitre.kill()
	_tween_vitre = create_tween()
	_tween_vitre.tween_property(_vitre, "albedo_color", LAMPE if prete else TRAIT, 0.5)


func fusee_prete() -> bool:
	return _prete


func _construire_blink(contours: bool) -> void:
	_oeil = Node3D.new()
	_oeil.name = "Blink"
	_centre_oeil = ancre("Blink")
	_oeil.position = _centre_oeil
	add_child(_oeil)
	var modele: Node3D = OutilsMesh.modele(BLINK, contours, 3.5)
	var centre: Node3D = modele.find_child("Centre", true, false) as Node3D
	modele.position = -centre.position * ECHELLE_BLINK
	modele.scale = Vector3.ONE * ECHELLE_BLINK
	_oeil.add_child(modele)


## Points de couleur unie, tous du même tirage : un seul dessin.
func _construire_etoiles() -> void:
	var grain: SphereMesh = SphereMesh.new()
	grain.radius = 0.075
	grain.height = 0.15
	grain.radial_segments = 8
	grain.rings = 4
	var matiere: StandardMaterial3D = StandardMaterial3D.new()
	matiere.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	matiere.vertex_color_use_as_albedo = true
	grain.material = matiere
	var ciel: MultiMesh = MultiMesh.new()
	ciel.transform_format = MultiMesh.TRANSFORM_3D
	ciel.use_colors = true
	ciel.mesh = grain
	ciel.instance_count = NB_ETOILES
	var rng: RandomNumberGenerator = RandomNumberGenerator.new()
	rng.seed = 22
	for i: int in range(NB_ETOILES):
		var ici: Vector3 = Vector3(-22.0 + 45.0 * (float(i) + rng.randf()) / NB_ETOILES, rng.randf_range(-13.0, -2.0), -38.0)
		ciel.set_instance_transform(i, Transform3D(Basis.IDENTITY.scaled(Vector3.ONE * rng.randf_range(0.7, 1.7)), ici))
		ciel.set_instance_color(i, BRUME if i % 3 == 0 else TRAIT)
	var noeud: MultiMeshInstance3D = MultiMeshInstance3D.new()
	noeud.name = "Etoiles"
	noeud.multimesh = ciel
	noeud.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(noeud)


func _process(delta: float) -> void:
	if not is_visible_in_tree():
		return
	_temps += delta
	_oeil.position.y = _centre_oeil.y + sin(_temps * TAU / 3.4) * 0.09
	var camera: Camera3D = get_viewport().get_camera_3d()
	if camera == null:
		return
	# il regarde le salon, avec un léger balancement qui montre son épaisseur
	var vers: Vector3 = camera.global_position - _oeil.global_position
	if Vector2(vers.x, vers.z).length() > 0.05:
		_oeil.rotation = Vector3(-atan2(vers.y, Vector2(vers.x, vers.z).length()) * 0.6, atan2(vers.x, vers.z) + sin(_temps * 0.8) * 0.20, 0.0)


## Un clin d’œil. Demandé pendant un autre, il attend son tour : un joueur qui arrive a toujours le sien.
func cligner() -> void:
	if _tween_oeil != null and _tween_oeil.is_running():
		_clins_attente += 1
		return
	_tween_oeil = create_tween()
	_tween_oeil.tween_property(_oeil, "scale:y", 0.08, 0.09)
	_tween_oeil.tween_interval(0.12)
	_tween_oeil.tween_property(_oeil, "scale:y", 1.0, 0.26)
	_tween_oeil.tween_callback(_fin_clin)


func _fin_clin() -> void:
	_tween_oeil = null
	if _clins_attente > 0:
		_clins_attente -= 1
		cligner()
