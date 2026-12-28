class_name Salon
extends Node3D
## Le salon : un canapé, huit amis, huit téléphones, une télé. Presque rien d’autre : le noir fait le décor.
## Le canapé regarde vers +Z ; la télé est en face, dalle tournée vers −Z.

const PLACES: Array = [
	["soleil", Vector3(-3.05, 0.92, 0.10)], ["nuage", Vector3(-1.55, 0.92, 0.14)], ["anneau", Vector3(0.0, 0.92, 0.16)],
	["croissant", Vector3(1.55, 0.92, 0.14)], ["caillou", Vector3(3.05, 0.92, 0.10)],
	["comete", Vector3(-2.55, 0.06, 2.5)], ["satellite", Vector3(2.35, 0.06, 2.6)], ["fusee", Vector3(2.62, 2.30, -1.20)],
]
const TELE: Vector3 = Vector3(0.0, 3.45, 8.6)
const DALLE: Vector2 = Vector2(7.2, 4.05)
const TISSU: Color = Color("5A66C9")
const COUSSIN: Color = Color("6D78C8")

var plan: PlanFilm
var pions: Dictionary = {}
var tels: Dictionary = {}          # astre -> Node3D du téléphone
var lueurs: Dictionary = {}        # astre -> OmniLight3D
var ecrans: Dictionary = {}        # astre -> StandardMaterial3D de l’écran
var lune: DirectionalLight3D
var tele: EcranTele
var dalle: MeshInstance3D
var lumiere_tele: OmniLight3D
var lampadaire: OmniLight3D
var abat_jour: MeshInstance3D
var env: Environment
var mur_tele: Node3D
var mur_canape: Node3D
var meubles_tele: Array[Node3D] = []


func construire(p: PlanFilm) -> void:
	plan = p
	var we: WorldEnvironment = WorldEnvironment.new()
	env = PlanFilm.Lumiere.environnement(Color("060A2C"))
	we.environment = env
	add_child(we)
	lune = PlanFilm.Lumiere.soleil(false)
	lune.light_color = Color("8C9BFF")
	lune.light_energy = 0.0
	lune.rotation_degrees = Vector3(-48.0, 28.0, 0.0)
	add_child(lune)
	_piece()
	_canape()
	_tele()
	for x: Array in PLACES:
		_ami(x[0], x[1])


func _piece() -> void:
	# sol et mur d’un seul tenant, sans plinthe : un grand arrondi de studio
	plan.bloc(Vector3(60.0, 0.4, 40.0), 0.0, Color("2A368F"), Vector3(0, -0.2, 4.0), self, false)
	mur_canape = plan.bloc(Vector3(60.0, 26.0, 0.4), 0.0, Color("222D85"), Vector3(0, 12.0, -3.6), self, false)
	mur_tele = plan.bloc(Vector3(60.0, 26.0, 0.4), 0.0, Color("222D85"), Vector3(0, 12.0, 9.2), self, false)
	var rond: CylinderMesh = CylinderMesh.new()
	rond.top_radius = 4.7
	rond.bottom_radius = 4.8
	rond.height = 0.12
	rond.radial_segments = 72
	var tapis: MeshInstance3D = OutilsMesh.primitive(rond, Color("3D4BB5"), true, 3.0)
	tapis.position = Vector3(0, 0.02, 2.6)
	tapis.scale = Vector3(1.0, 1.0, 0.52)
	add_child(tapis)
	# lampadaire : éteint au début du film, allumé à la fin
	var pied: CylinderMesh = CylinderMesh.new()
	pied.top_radius = 0.06
	pied.bottom_radius = 0.06
	pied.height = 4.0
	var tige: MeshInstance3D = OutilsMesh.primitive(pied, Color("B9C2F0"), true, 3.0)
	tige.position = Vector3(-5.28, 2.0, -1.0)
	add_child(tige)
	var socle: CylinderMesh = CylinderMesh.new()
	socle.top_radius = 0.55
	socle.bottom_radius = 0.62
	socle.height = 0.14
	var base: MeshInstance3D = OutilsMesh.primitive(socle, Color("B9C2F0"), true, 3.0)
	base.position = Vector3(-5.28, 0.07, -1.0)
	add_child(base)
	var cone: CylinderMesh = CylinderMesh.new()
	cone.top_radius = 0.55
	cone.bottom_radius = 0.95
	cone.height = 1.05
	cone.radial_segments = 48
	abat_jour = OutilsMesh.primitive(cone, Color("FFF3D6"), true, 3.0)
	abat_jour.position = Vector3(-5.28, 4.2, -1.0)
	add_child(abat_jour)
	lampadaire = plan.lampe(Color("FFD9A8"), 0.0, 17.0, Vector3(-5.2, 4.3, 0.6), self)


func _canape() -> void:
	plan.bloc(Vector3(8.2, 0.62, 2.6), 0.24, TISSU, Vector3(0, 0.42, -0.1), self)
	for i: int in range(3):
		plan.bloc(Vector3(2.52, 0.42, 2.1), 0.19, COUSSIN, Vector3((i - 1) * 2.55, 0.72, 0.18), self)
		plan.bloc(Vector3(2.52, 1.35, 0.55), 0.25, COUSSIN, Vector3((i - 1) * 2.55, 1.55, -0.92), self)
	plan.bloc(Vector3(8.2, 1.9, 0.66), 0.30, TISSU, Vector3(0, 1.38, -1.32), self)
	for c: float in [-1.0, 1.0]:
		plan.bloc(Vector3(0.8, 1.35, 2.7), 0.36, TISSU, Vector3(4.42 * c, 0.86, -0.06), self)


func _tele() -> void:
	tele = EcranTele.new()
	add_child(tele)
	meubles_tele.append(plan.bloc(Vector3(DALLE.x + 0.34, DALLE.y + 0.34, 0.22), 0.10, Color("0A1046"), TELE + Vector3(0, 0, 0.16), self))
	meubles_tele.append(plan.bloc(Vector3(8.6, 0.66, 1.0), 0.14, Color("4B57BE"), Vector3(0, 0.42, 8.5), self))
	dalle = MeshInstance3D.new()
	var q: QuadMesh = QuadMesh.new()
	q.size = DALLE
	dalle.mesh = q
	dalle.material_override = PlanFilm.lumineux(Color.BLACK, tele.get_texture())
	dalle.position = TELE + Vector3(0, 0, 0.03)
	dalle.rotation.y = PI
	add_child(dalle)
	lumiere_tele = plan.lampe(Color("FFE08A"), 0.0, 19.0, TELE + Vector3(0, 0.0, -1.4), self)


func _ami(astre: String, ou: Vector3) -> void:
	var p: Pion = plan.pion(astre, ou, self)
	pions[astre] = p
	p.rotation.y = -ou.x * 0.035
	plan.yeux_ouverts(p)
	tels[astre] = telephone(Vector3.ZERO, astre)
	# la lueur part de l’écran vers le visage
	lueurs[astre] = plan.lampe(Color("CFE0FF"), 0.0, 2.1, Vector3.ZERO, self)
	tenir(astre, 0.0)


## Le téléphone : 0, sur les genoux ; 1, brandi au-dessus de la tête, écran vers soi. `pose` : penché dessus (1) ou droit (0).
func tenir(astre: String, leve: float, penche: float = 0.0, tourne: float = 0.0) -> void:
	var p: Pion = pions[astre]
	var n: Node3D = tels[astre]
	var bas: Vector3 = p.position + Vector3(-p.position.x * 0.02, 0.30, 0.92)
	var haut: Vector3 = p.position + Vector3(0.0, 1.95, 0.35)
	n.position = bas.lerp(haut, leve) + Vector3(0, p._corps.position.y, 0.35 * sin(PI * leve))    # il saute avec lui
	n.rotation = Vector3(deg_to_rad(lerpf(34.0, 6.0, leve)), 0.0, tourne)
	(lueurs[astre] as OmniLight3D).position = n.position + Vector3(0, 0.30, -0.05 - 0.25 * leve)
	p.rotation.x = deg_to_rad(11.0) * penche


## Un téléphone tenu devant soi : on en voit le dos depuis la télé, l’écran depuis le canapé.
func telephone(ou: Vector3, astre: String) -> Node3D:
	var n: Node3D = Node3D.new()
	add_child(n)
	n.position = ou
	n.rotation.x = deg_to_rad(28.0)
	plan.bloc(Vector3(0.44, 0.82, 0.07), 0.033, Color("222D85"), Vector3.ZERO, n, true, 3.0)
	plan.bloc(Vector3(0.13, 0.13, 0.03), 0.014, Color("0E1652"), Vector3(-0.12, 0.29, 0.042), n, false)
	var e: MeshInstance3D = MeshInstance3D.new()
	var q: QuadMesh = QuadMesh.new()
	q.size = Vector2(0.385, 0.765)
	e.mesh = q
	e.material_override = PlanFilm.lumineux(Color("0A1046"))
	e.position.z = -0.038
	e.rotation.y = PI
	n.add_child(e)
	ecrans[astre] = e.material_override
	return n


## Allume (0 à 1) le téléphone d’un ami.
func allumer_tel(astre: String, k: float, couleur: Color = Color("DCE8FF"), force: float = 2.1) -> void:
	(lueurs[astre] as OmniLight3D).light_energy = force * k
	(lueurs[astre] as OmniLight3D).light_color = couleur
	(ecrans[astre] as StandardMaterial3D).albedo_color = Color("0A1046").lerp(couleur, k)


func allumer_tele(k: float, couleur: Color = Color("FFE08A")) -> void:
	lumiere_tele.light_color = couleur
	lumiere_tele.light_energy = 8.0 * k
	(dalle.material_override as StandardMaterial3D).albedo_color = Color.BLACK.lerp(Color.WHITE, k)


func allumer_lampe(k: float) -> void:
	lampadaire.light_energy = 1.7 * k
	var m: ShaderMaterial = abat_jour.material_override as ShaderMaterial
	m.set_shader_parameter("emission_couleur", Color("FFE2B0"))
	m.set_shader_parameter("emission_force", 0.9 * k)


## Quand la caméra est à la place de la télé, le mur d’en face et la télé s’effacent.
func vu_de_la_tele(oui: bool) -> void:
	mur_tele.visible = not oui
	dalle.visible = not oui
	for m: Node3D in meubles_tele:
		m.visible = not oui
