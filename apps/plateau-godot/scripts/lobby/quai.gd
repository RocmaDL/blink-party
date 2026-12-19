class_name Quai
extends Node3D
## Scène du lobby : quai d’embarquement, navette et pions des joueurs.

signal afficher_plateau

const SCENE_PION: PackedScene = preload("res://scenes/pion/Pion.tscn")
const PlacesQuaiScript = preload("res://scripts/lobby/places_quai.gd")
const COULEURS: Dictionary = {
	"tomate": Color("FF3D2E"), "ciel": Color("7AB4FF"), "pomme": Color("C8F290"),
	"lilas": Color("9670FF"), "mandarine": Color("FFA114"), "lagon": Color("3FE6E6"),
	"rose": Color("F7699F"), "lune": Color("F4F1E4"),
}
const NUIT: Color = Color("0E1652")
const RELEVE: Color = Color("1C2A86")
const TRAIT: Color = Color("6D78C8")
const LAMPE: Color = Color("FFF3D6")
const BRUME: Color = Color("B9C2F0")
const BLINK: Color = Color("FFD23F")      # jeton --c-blink : le Blink et lui seul
const TERRE: Color = Color("C96F45")
const AMBRE: Color = Color("E9A35C")
const BRAISE: Color = Color("B8563A")
const ALLEE: Color = Color("2A3794")      # jeton --d-allee
const ECHELLE_PION: float = 2.45
const ECHELLE_CORPS_HORIZONTAL: float = 0.54
const NIVEAU_SOL: float = 0.22
const CENTRE_QUAI: Vector2 = Vector2(22.2, -0.9)
const RAYON_ILOT: Vector2 = Vector2(8.1, 9.0)
const EXPOSANT_ILOT: float = 4.5          # 2 = ellipse ; plus haut = coins plus pleins
const TANGAGE_CAMERA: float = 40.0        # degrés
const ECART_PASTILLE: float = 0.17        # espace tête → pastille, en unités d’écran
const HAUTEUR_ASTRE: float = 1.5          # tous les astres sont ramenés à cette hauteur (repère local du pion)
const TETE_MIN: float = 1.62              # sommet commun des pastilles (casquette comprise), repère local du pion
const LIGNE_PASTILLE: float = -30.0       # interligne de la pastille à deux lignes (« en orbite »)
# Deux rangées de quatre : en arc souriant devant (places 0-3), puis derrière (4-7), plus haut à l’écran.
# Les places se remplissent du centre vers les bords, rangée de devant d’abord.
const POSITIONS: Array[Vector3] = [
	Vector3(20.265, 0.0, 6.85), Vector3(24.135, 0.0, 6.85),
	Vector3(16.4, 0.0, 6.35), Vector3(28.0, 0.0, 6.35),
	Vector3(20.265, 0.0, -0.45), Vector3(24.135, 0.0, -0.45),
	Vector3(16.4, 0.0, -0.95), Vector3(28.0, 0.0, -0.95),
]
const POSITION_FUSEE: Vector3 = Vector3(22.2, 0.0, -8.95)
const ECHELLE_FUSEE: float = 0.53
const MODELE_PLATEFORME: String = "res://assets/tiers/kenney/space-kit/platform_small.glb"
const NATURE: String = "res://assets/tiers/kenney/nature-kit/"
const ESPACE: String = "res://assets/tiers/kenney/space-kit/"

var qualite_haute: bool = true
var camera: Camera3D
var positions: Dictionary = {}       # id -> index d’emplacement, stable tant que le joueur reste
var pions: Dictionary = {}           # id -> Pion
var casquettes: Dictionary = {}       # id -> Node3D
var pastilles: Dictionary = {}        # id -> MeshInstance3D
var plateformes: Array[Node3D] = []
var ombres_arrivee: Dictionary = {}
var _file_arrivees: Array[String] = []
var _sequence_arrivees_active: bool = false
var _arrivant_ids: Dictionary = {}
var _tweens_depart: Dictionary = {}
var anneaux: Array[MeshInstance3D] = []
var premier_etat: bool = true
var _ids_precedents: Array[String] = []
var _capitaine_id: String = ""
var _generation_phase: int = 0
var _oeil: Node3D
var _rng: RandomNumberGenerator = RandomNumberGenerator.new()
var _timer_oeil: Timer
var _tween_oeil: Tween
var _clins_attente: int = 0
var _temps: float = 0.0
var _centre_blink: Vector3 = Vector3.ZERO
var _hauteur_plateforme: float = 0.0


func _ready() -> void:
	_rng.randomize()
	_construire_camera()
	_construire_decor()
	_construire_emplacements()
	_construire_navette()
	_construire_blink()
	_programmer_clin_oeil()


func _process(delta: float) -> void:
	_temps += delta
	if _oeil != null:
		_oeil.position.y = _centre_blink.y + sin(_temps * 0.72) * 0.18


func _construire_camera() -> void:
	camera = Camera3D.new()
	camera.name = "CameraQuai"
	camera.projection = Camera3D.PROJECTION_ORTHOGONAL
	camera.size = 17.4
	var cible: Vector3 = Vector3(16.05, 2.25, -0.34)
	var tangage: float = deg_to_rad(TANGAGE_CAMERA)
	camera.position = cible + Vector3(0.0, sin(tangage), cos(tangage)) * 26.0
	camera.current = false
	add_child(camera)
	camera.look_at(cible, Vector3.UP)
	var soleil: DirectionalLight3D = DirectionalLight3D.new()
	soleil.name = "LumiereQuai"
	soleil.light_color = Color("FFD9A0")
	soleil.light_energy = 0.5
	soleil.rotation_degrees = Vector3(-46.0, -38.0, 0.0)
	soleil.shadow_enabled = qualite_haute
	add_child(soleil)


func _construire_decor() -> void:
	# Ciel calme à gauche et en haut ; les détails du quai restent à droite.
	for i: int in range(28):
		var x: float = 0.8 + float((i * 17) % 29)
		var y: float = 7.4 + float((i * 7) % 5) * 0.45
		var etoile: MeshInstance3D = MeshInstance3D.new()
		var sphere: SphereMesh = SphereMesh.new()
		sphere.radius = 0.032 if i % 4 == 0 else 0.021
		sphere.height = sphere.radius * 2.0
		sphere.radial_segments = 8
		sphere.rings = 4
		etoile.mesh = sphere
		var mat: StandardMaterial3D = StandardMaterial3D.new()
		mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		mat.albedo_color = BRUME if i % 3 == 0 else TRAIT
		etoile.material_override = mat
		etoile.position = Vector3(x, y, -4.5 + float(i % 3) * 1.2)
		etoile.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		add_child(etoile)

	_construire_planete()
	_construire_ilot()
	_construire_decor_ilot()


func _construire_planete() -> void:
	var racine: Node3D = Node3D.new()
	racine.name = "PlaneteLointaine"
	racine.position = Vector3(5.2, 7.3, 3.2)
	var sphere: SphereMesh = SphereMesh.new()
	sphere.radius = 2.3
	sphere.height = 4.6
	sphere.radial_segments = 32
	sphere.rings = 16
	var planete: MeshInstance3D = OutilsMesh.primitive(sphere, RELEVE, qualite_haute, 2.0)
	racine.add_child(planete)
	var anneau_mesh: TorusMesh = TorusMesh.new()
	anneau_mesh.inner_radius = 2.42
	anneau_mesh.outer_radius = 2.82
	anneau_mesh.rings = 48
	anneau_mesh.ring_segments = 8
	var anneau: MeshInstance3D = OutilsMesh.primitive(anneau_mesh, TRAIT, qualite_haute, 2.0)
	anneau.material_override = _materiau(TRAIT)
	anneau.rotation_degrees = Vector3(18.0, 0.0, -16.0)
	anneau.scale = Vector3(1.0, 0.12, 1.0)
	racine.add_child(anneau)
	add_child(racine)


func _construire_ilot() -> void:
	const SEGMENTS: int = 80
	const ANNEAUX: int = 18
	var dessus: SurfaceTool = SurfaceTool.new()
	dessus.begin(Mesh.PRIMITIVE_TRIANGLES)
	var sommets: Array = []
	for k: int in range(ANNEAUX + 1):
		var ligne: Array = []
		for j: int in range(SEGMENTS):
			var angle: float = TAU * float(j) / float(SEGMENTS)
			var r: float = float(k) / float(ANNEAUX)
			var bosse: float = 1.0 + 0.035 * sin(angle * 5.0 + 0.4) + 0.022 * sin(angle * 9.0)
			var bord: Vector2 = _bord_ilot(angle) * r * bosse
			var x: float = bord.x
			var z: float = bord.y
			var y: float = 0.12 + 0.11 * sin(x * 0.34) * cos(z * 0.31)
			if k == ANNEAUX:
				y -= 0.12
			ligne.append([Vector3(x, y, z), _couleur_sol(x, z)])
		sommets.append(ligne)
	_ajouter_bande(dessus, sommets, SEGMENTS)
	dessus.generate_normals()
	_ajouter_surface_toon(dessus.commit(), "DessusIlot", true, Vector3(CENTRE_QUAI.x, 0.0, CENTRE_QUAI.y))

	var roche: SurfaceTool = SurfaceTool.new()
	roche.begin(Mesh.PRIMITIVE_TRIANGLES)
	var profils: Array[Vector2] = [
		Vector2(1.0, 0.0), Vector2(1.01, -0.5), Vector2(0.91, -1.45),
		Vector2(0.69, -2.35), Vector2(0.35, -3.1), Vector2(0.0, -3.45),
	]
	var falaise: Array = []
	for profil: Vector2 in profils:
		var ligne_falaise: Array = []
		for j: int in range(SEGMENTS):
			var angle: float = TAU * float(j) / float(SEGMENTS)
			var bosse: float = 1.0 + 0.035 * sin(angle * 5.0 + 0.4) + 0.022 * sin(angle * 9.0)
			var bruit: float = sin(angle * 11.0 + profil.y) * 0.12
			var bord_falaise: Vector2 = _bord_ilot(angle) * profil.x * bosse
			var x: float = bord_falaise.x + cos(angle) * bruit
			var z: float = bord_falaise.y + sin(angle) * bruit
			var h: float = 0.12 + 0.11 * sin(x * 0.34) * cos(z * 0.31) + profil.y
			var couleur: Color = BRAISE.lerp(TERRE.darkened(0.55), clampf(-profil.y / 3.2, 0.0, 1.0))
			if int(floor(angle * 7.0 + absf(profil.y))) % 2 == 0:
				couleur = couleur.darkened(0.1)
			ligne_falaise.append([Vector3(x, h, z), couleur])
		falaise.append(ligne_falaise)
	_ajouter_bande(roche, falaise, SEGMENTS)
	roche.generate_normals()
	_ajouter_surface_toon(roche.commit(), "RocheIlot", true, Vector3(CENTRE_QUAI.x, 0.0, CENTRE_QUAI.y))

	# Rampe courte : elle descend de la base de la fusée et s’arrête avant la rangée du fond
	# (z = -0,45 ; le bord arrière des emplacements est vers z = -1,6). Elle ne passe jamais entre
	# ni sous les emplacements.
	var chemin: SurfaceTool = SurfaceTool.new()
	chemin.begin(Mesh.PRIMITIVE_TRIANGLES)
	# [position, demi-largeur] : elle s’effile en descendant
	var trace: Array[Array] = [
		[Vector3(22.2, 0.27, -6.4), 0.85], [Vector3(22.2, 0.22, -4.6), 0.7],
		[Vector3(22.2, 0.17, -2.9), 0.5],
	]
	for i: int in range(trace.size() - 1):
		var a: Vector3 = (trace[i] as Array)[0]
		var b: Vector3 = (trace[i + 1] as Array)[0]
		var la: Vector3 = Vector3(float((trace[i] as Array)[1]), 0.0, 0.0)
		var lb: Vector3 = Vector3(float((trace[i + 1] as Array)[1]), 0.0, 0.0)
		for p: Vector3 in [a - la, a + la, b - lb, b - lb, a + la, b + lb]:
			chemin.set_color(ALLEE)
			chemin.add_vertex(p)
	chemin.generate_normals()
	_ajouter_surface_toon(chemin.commit(), "RampeQuai", true)


## Point du bord de l’îlot (super-ellipse) pour un angle donné.
func _bord_ilot(angle: float) -> Vector2:
	var c: float = cos(angle)
	var s: float = sin(angle)
	var e: float = 2.0 / EXPOSANT_ILOT
	return Vector2(signf(c) * pow(absf(c), e) * RAYON_ILOT.x, signf(s) * pow(absf(s), e) * RAYON_ILOT.y)


func _couleur_sol(x: float, z: float) -> Color:
	var motif: float = sin(x * 0.72 + z * 0.24) * cos(z * 0.67 - x * 0.15)
	var couleur: Color = TERRE
	if motif > 0.25:
		couleur = TERRE.lerp(AMBRE, 0.22)
	elif motif < -0.2:
		couleur = TERRE.lerp(BRAISE, 0.58)
	else:
		couleur = TERRE.darkened(0.1)
	return couleur


func _ajouter_bande(surface: SurfaceTool, grille: Array, segments: int) -> void:
	for k: int in range(grille.size() - 1):
		for j: int in range(segments):
			var suivant: int = (j + 1) % segments
			var a: Array = grille[k][j]
			var b: Array = grille[k][suivant]
			var c: Array = grille[k + 1][j]
			var d: Array = grille[k + 1][suivant]
			for triangle: Array in [[a, c, b], [b, c, d]]:
				for sommet: Array in triangle:
					var couleur: Color = sommet[1]
					surface.set_color(couleur)
					surface.add_vertex(sommet[0])


func _ajouter_surface_toon(mesh: ArrayMesh, nom: String, contour: bool, pos: Vector3 = Vector3.ZERO) -> void:
	var instance: MeshInstance3D = MeshInstance3D.new()
	instance.name = nom
	instance.mesh = OutilsMesh.avec_normales_lissees(mesh) if contour and qualite_haute else mesh
	instance.position = pos
	var mat: ShaderMaterial = OutilsMesh.toon(Color.WHITE, contour and qualite_haute, null, 3.4)
	mat.set_shader_parameter("couleur_sommet", true)
	instance.material_override = mat
	add_child(instance)


func _construire_decor_ilot() -> void:
	var emplacements: Array[Array] = [
		[NATURE + "plant_bushDetailed.glb", Vector3(15.1, 0.2, 2.9), 1.9, BRUME],
		[NATURE + "rock_smallA.glb", Vector3(14.9, 0.2, 4.4), 1.2, Color.WHITE],
		[NATURE + "plant_bushLarge.glb", Vector3(29.4, 0.2, 2.8), 1.5, BRUME],
		[NATURE + "rock_tallA.glb", Vector3(29.6, 0.18, 4.3), 1.2, Color.WHITE],
		[ESPACE + "meteor.glb", Vector3(15.1, 0.15, -6.2), 1.05, BRUME],
		[ESPACE + "meteor_detailed.glb", Vector3(29.3, 0.1, -6.3), 0.95, BRUME],
		[NATURE + "rock_largeA.glb", Vector3(17.9, 0.18, -8.0), 1.0, Color.WHITE],
		[NATURE + "plant_bush.glb", Vector3(19.6, 0.18, -8.6), 1.6, BRUME],
		[NATURE + "plant_bushDetailed.glb", Vector3(25.2, 0.18, -8.6), 1.5, BRUME],
		[NATURE + "rock_smallA.glb", Vector3(27.0, 0.18, -7.8), 1.05, Color.WHITE],
		[NATURE + "plant_flatTall.glb", Vector3(15.3, 0.18, 0.0), 1.55, BRUME],
		[NATURE + "plant_flatTall.glb", Vector3(29.2, 0.18, -0.6), 1.55, BRUME],
	]
	for i: int in range(emplacements.size()):
		var info: Array = emplacements[i]
		var deco: Node3D = OutilsMesh.modele(str(info[0]), qualite_haute, 2.8, info[3])
		deco.name = "BordureQuai%d" % i
		deco.scale = Vector3.ONE * float(info[2])
		deco.rotation_degrees.y = float(i * 43 % 360)
		deco.position = info[1]
		add_child(deco)


func _construire_navette() -> void:
	var base: MeshInstance3D = _ajouter_cylindre(POSITION_FUSEE + Vector3(0.0, 0.28, 0.0), 1.72 * ECHELLE_FUSEE, 0.42, RELEVE)
	base.name = "PlateformeFusee"
	var cercle: TorusMesh = TorusMesh.new()
	cercle.inner_radius = 1.48 * ECHELLE_FUSEE
	cercle.outer_radius = 1.58 * ECHELLE_FUSEE
	cercle.rings = 48
	cercle.ring_segments = 8
	var bord: MeshInstance3D = OutilsMesh.primitive(cercle, TRAIT, qualite_haute, 2.5)
	bord.position = POSITION_FUSEE + Vector3(0.0, 0.51, 0.0)
	add_child(bord)

	var fusee: Node3D = Node3D.new()
	fusee.name = "Fusee"
	fusee.position = POSITION_FUSEE + Vector3(0.0, 0.5, 0.0)
	fusee.scale = Vector3.ONE * ECHELLE_FUSEE
	add_child(fusee)
	var y: float = 0.0
	var morceaux: Array[Array] = [
		["rocket_baseA", 1.35, Color("3F86FF")],
		["rocket_sidesA", 0.95, LAMPE],
		["rocket_sidesA", 0.95, BRUME],
		["rocket_topA", 0.8, LAMPE],
	]
	for morceau: Array in morceaux:
		var modele: Node3D = OutilsMesh.modele_centre(ESPACE + str(morceau[0]) + ".glb", qualite_haute, 3.0)
		modele.name = str(morceau[0])
		modele.position.y = y
		modele.scale = Vector3.ONE * 1.1
		_appliquer_couleur_modele(modele, morceau[2])
		fusee.add_child(modele)
		y += float(morceau[1])
	var ailerons: Node3D = OutilsMesh.modele_centre(ESPACE + "rocket_finsA.glb", qualite_haute, 3.0)
	ailerons.name = "AileronsFusee"
	ailerons.position.y = 0.12
	ailerons.scale = Vector3.ONE * 1.1
	_appliquer_couleur_modele(ailerons, Color("FF6B4A"))
	fusee.add_child(ailerons)


func _appliquer_couleur_modele(racine: Node3D, couleur: Color) -> void:
	for noeud: Node in racine.find_children("*", "MeshInstance3D", true, false):
		var mesh: MeshInstance3D = noeud as MeshInstance3D
		mesh.material_override = OutilsMesh.toon(couleur, qualite_haute, null, 3.0)


func _ajouter_cylindre(pos: Vector3, rayon: float, hauteur: float, couleur: Color) -> MeshInstance3D:
	var cylindre: CylinderMesh = CylinderMesh.new()
	cylindre.top_radius = rayon
	cylindre.bottom_radius = rayon * 1.08
	cylindre.height = hauteur
	cylindre.radial_segments = 32
	var instance: MeshInstance3D = OutilsMesh.primitive(cylindre, couleur, qualite_haute, 3.0)
	instance.position = pos
	instance.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON if qualite_haute else GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(instance)
	return instance


func _construire_blink() -> void:
	var boitier: Node3D = Node3D.new()
	boitier.name = "BlinkCase"
	boitier.position = Vector3(26.9, 3.7, -5.4)
	var case_mesh: CylinderMesh = CylinderMesh.new()
	case_mesh.top_radius = 0.75
	case_mesh.bottom_radius = 0.92
	case_mesh.height = 0.35
	case_mesh.radial_segments = 8
	var socle: MeshInstance3D = OutilsMesh.primitive(case_mesh, BLINK, qualite_haute, 3.0)
	boitier.add_child(socle)
	var symbole: Sprite3D = Sprite3D.new()
	symbole.name = "Blink"
	symbole.texture = load("res://assets/pictos/blink-ouvert.svg") as Texture2D
	symbole.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	symbole.pixel_size = 1.9 / maxf(float(symbole.texture.get_width()), 1.0)
	symbole.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
	symbole.shaded = false
	symbole.no_depth_test = true
	symbole.render_priority = 4
	symbole.position = Vector3(0.0, 0.58, 0.0)
	_centre_blink = symbole.position
	_oeil = symbole
	boitier.add_child(symbole)
	add_child(boitier)


func _construire_emplacements() -> void:
	var boite: AABB = OutilsMesh.boite_modele(MODELE_PLATEFORME)
	var echelle: float = 1.05
	_hauteur_plateforme = boite.size.y * echelle
	for index: int in range(PlacesQuaiScript.NB_PLACES):
		var point: Vector3 = POSITIONS[index]
		var plateforme: Node3D = OutilsMesh.modele_centre(MODELE_PLATEFORME, qualite_haute, 3.0)
		plateforme.name = "Plateforme%d" % index
		plateforme.scale = Vector3.ONE * echelle
		plateforme.position = Vector3(point.x, NIVEAU_SOL, point.z)
		_appliquer_couleur_modele(plateforme, RELEVE)
		add_child(plateforme)
		plateformes.append(plateforme)

		var rayon: float = minf(boite.size.x, boite.size.z) * echelle * 0.48
		var centre_disque: Vector3 = Vector3(point.x, NIVEAU_SOL + _hauteur_plateforme - 0.035, point.z)
		var disque: MeshInstance3D = _ajouter_cylindre(centre_disque, rayon * 0.72, 0.07, RELEVE)
		disque.name = "FondPlace%d" % index
		var tor: TorusMesh = TorusMesh.new()
		tor.inner_radius = rayon * 0.83
		tor.outer_radius = rayon
		tor.rings = 40
		tor.ring_segments = 8
		var anneau: MeshInstance3D = OutilsMesh.primitive(tor, TRAIT, qualite_haute, 2.5)
		anneau.name = "AnneauPlace%d" % index
		anneau.position = Vector3(point.x, NIVEAU_SOL + _hauteur_plateforme + 0.025, point.z)
		anneau.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		anneaux.append(anneau)
		add_child(anneau)


func _materiau(couleur: Color) -> StandardMaterial3D:
	var mat: StandardMaterial3D = StandardMaterial3D.new()
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.albedo_color = couleur
	return mat


func _ajouter_boite(pos: Vector3, taille: Vector3, couleur: Color) -> MeshInstance3D:
	var boite: BoxMesh = BoxMesh.new()
	boite.size = taille
	var mesh: MeshInstance3D = OutilsMesh.primitive(boite, couleur, qualite_haute, 2.5)
	mesh.position = pos
	mesh.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(mesh)
	return mesh


func _position_place(index: int) -> Vector3:
	var p: Vector3 = POSITIONS[index]
	return Vector3(p.x, NIVEAU_SOL + _hauteur_plateforme, p.z)


func actualiser(joueurs: Array, capitaine_id: String) -> void:
	var liste_ids: Array[String] = []
	var par_id: Dictionary = {}
	for entree: Variant in joueurs:
		if typeof(entree) != TYPE_DICTIONARY:
			continue
		var j: Dictionary = entree
		var id: String = str(j.get("id", ""))
		if id == "" or par_id.has(id):
			continue
		liste_ids.append(id)
		par_id[id] = j

	var arrivees: Array[String] = PlacesQuaiScript.nouveaux_ids(_ids_precedents, liste_ids)
	var departis: Array[String] = PlacesQuaiScript.nouveaux_ids(liste_ids, _ids_precedents)
	var positions_precedentes: Dictionary = positions.duplicate()
	var animer_arrivees: bool = not premier_etat
	for id: String in departis:
		_faire_partir(id, int(positions_precedentes.get(id, -1)))
	positions = PlacesQuaiScript.reconcilier(liste_ids, positions)
	for id: String in arrivees:
		var donnees: Dictionary = par_id[id]
		_creer_pion(donnees, animer_arrivees)
	for id: String in liste_ids:
		if not pions.has(id):
			continue
		var pion: Pion = pions[id]
		var donnees: Dictionary = par_id[id]
		if not arrivees.has(id):
			_suivre_profil(id, pion, donnees)
		pion.pseudo = str(donnees.get("pseudo", "?"))
		var arrivee_en_cours: bool = _arrivant_ids.has(id)
		pion.afficher_pseudo(not arrivee_en_cours)
		pion.afficher_orbite(not bool(donnees.get("connecte", true)))
		pion.regler_opacite(0.4 if not bool(donnees.get("connecte", true)) else 1.0)
		var place: int = int(positions[id])
		if not _arrivant_ids.has(id):
			pion.position = _position_place(place)
		_actualiser_pastille(id, pion)
		var anneau: MeshInstance3D = anneaux[place]
		anneau.visible = true
		(anneau.material_override as ShaderMaterial).set_shader_parameter("albedo", _couleur_joueur(donnees))

	_ids_precedents = liste_ids
	_capitaine_id = capitaine_id
	_mettre_a_jour_capitaine()
	premier_etat = false
	if animer_arrivees and not arrivees.is_empty():
		_animer_arrivees.call_deferred(arrivees)


## Le joueur a changé d’astre, de couleur ou de pseudo : le pion suit, avec un petit rebond.
func _suivre_profil(id: String, pion: Pion, donnees: Dictionary) -> void:
	var nom_astre: String = str(donnees.get("astre", "anneau"))
	var couleur: Color = _couleur_joueur(donnees)
	var pseudo: String = str(donnees.get("pseudo", "?"))
	var corps_change: bool = nom_astre != pion.astre or not couleur.is_equal_approx(pion.couleur)
	if not corps_change and pseudo == pion.pseudo:
		return
	if corps_change:
		pion.reconfigurer(nom_astre, couleur)
		_normaliser_corps(pion)
		_teinter_pion(pion, str(donnees.get("couleur", "")))
		pion.regler_opacite(pion.opacite)
		if pastilles.has(id):
			(pastilles[id].material_override as StandardMaterial3D).albedo_color = couleur
	pion.pseudo = pseudo
	if not _arrivant_ids.has(id):
		pion.rebondir()


func _teinter_pion(pion: Pion, nom_couleur: String) -> void:
	if nom_couleur == "mandarine":
		_rechauffer_mandarine(pion)
	elif nom_couleur == "pomme":
		_reverdir_pomme(pion)


func _couleur_joueur(donnees: Dictionary) -> Color:
	return COULEURS.get(str(donnees.get("couleur", "tomate")), Color("FF3D2E"))


func _creer_pion(donnees: Dictionary, animer: bool) -> void:
	var id: String = str(donnees["id"])
	if pions.has(id):
		if _tweens_depart.has(id):
			(_tweens_depart[id] as Tween).kill()
			_tweens_depart.erase(id)
			pions[id].regler_opacite(1.0)
		return
	var pion: Pion = SCENE_PION.instantiate() as Pion
	pion.name = "Pion_%s" % id
	add_child(pion)
	pion.configurer(str(donnees.get("astre", "anneau")), _couleur_joueur(donnees))
	pion.identifiant = id
	pion.pseudo = str(donnees.get("pseudo", "?"))
	pion.hauteur = 1.5
	pion.regler_echelle(ECHELLE_PION)
	_normaliser_corps(pion)
	_teinter_pion(pion, str(donnees.get("couleur", "")))
	pion.afficher_pseudo(not animer)
	pion.afficher_orbite(not bool(donnees.get("connecte", true)))
	pion.regler_opacite(0.4 if not bool(donnees.get("connecte", true)) else 1.0)
	var place: int = int(positions[id])
	var cible: Vector3 = _position_place(place)
	pion.position = cible + Vector3(0, 9.0, 0) if animer else cible
	pions[id] = pion
	if animer:
		_arrivant_ids[id] = true
	_configurer_pastille(id, pion, animer)
	var casquette: Node3D = _creer_casquette()
	casquette.name = "Casquette_%s" % id
	casquette.position = Vector3(0, 1.42, 0.04)
	casquette.scale = Vector3.ONE / ECHELLE_PION
	pion.add_child(casquette)
	casquettes[id] = casquette


func _rechauffer_mandarine(pion: Pion) -> void:
	for noeud: Node in pion._corps.find_children("*", "MeshInstance3D", true, false):
		var maillage: MeshInstance3D = noeud as MeshInstance3D
		var materiau: ShaderMaterial = maillage.material_override as ShaderMaterial
		if materiau == null:
			continue
		var couleur: Color = materiau.get_shader_parameter("albedo")
		if couleur.r < couleur.g * 1.3 or couleur.r < couleur.b * 1.5:
			continue
		couleur.g *= 0.68
		materiau.set_shader_parameter("albedo", couleur)


func _reverdir_pomme(pion: Pion) -> void:
	for noeud: Node in pion._corps.find_children("*", "MeshInstance3D", true, false):
		var maillage: MeshInstance3D = noeud as MeshInstance3D
		var materiau: ShaderMaterial = maillage.material_override as ShaderMaterial
		if materiau == null:
			continue
		var couleur: Color = materiau.get_shader_parameter("albedo")
		if couleur.g < couleur.r * 1.03 or couleur.g < couleur.b * 1.05:
			continue
		couleur.r *= 0.72
		materiau.set_shader_parameter("albedo", couleur)


func _configurer_pastille(id: String, pion: Pion, animer: bool) -> void:
	var etiquette: Label3D = pion._etiquette
	etiquette.outline_size = 0
	etiquette.modulate = NUIT
	etiquette.line_spacing = LIGNE_PASTILLE
	etiquette.scale = Vector3.ONE / ECHELLE_PION
	etiquette.render_priority = 5
	var pastille: MeshInstance3D = MeshInstance3D.new()
	pastille.name = "PastillePseudo"
	pastille.mesh = _maillage_pastille(1.0, 0.62, 0.28)
	pastille.scale = Vector3.ONE / ECHELLE_PION
	pastille.material_override = _materiau_pastille(pion.couleur)
	pastille.visible = not animer
	pion.add_child(pastille)
	pastilles[id] = pastille
	if animer:
		etiquette.scale = Vector3.ZERO
		pastille.scale = Vector3.ZERO
	_actualiser_pastille(id, pion)


## Ramène chaque astre à la même hauteur (les silhouettes vont de 1,2 à 1,85) et le resserre à l’horizontale.
func _normaliser_corps(pion: Pion) -> void:
	pion._corps.scale = Vector3.ONE
	var haut: float = _sommet_astre(pion)
	var facteur: float = HAUTEUR_ASTRE / maxf(haut, 0.1)
	pion._corps.scale = Vector3(ECHELLE_CORPS_HORIZONTAL * facteur, facteur, ECHELLE_CORPS_HORIZONTAL * facteur)


func _sommet_astre(pion: Pion) -> float:
	var haut: float = 0.0
	var vers_pion: Transform3D = pion.global_transform.affine_inverse()
	for noeud: Node in pion._corps.find_children("*", "MeshInstance3D", true, false):
		var maillage: MeshInstance3D = noeud as MeshInstance3D
		var boite: AABB = vers_pion * maillage.global_transform * maillage.get_aabb()
		haut = maxf(haut, boite.end.y)
	return haut


func _actualiser_pastille(id: String, pion: Pion) -> void:
	if not pastilles.has(id) or pion._etiquette == null:
		return
	var etiquette: Label3D = pion._etiquette
	var police: Font = etiquette.font
	var lignes: int = etiquette.text.count("\n") + 1
	var taille_texte: Vector2 = police.get_multiline_string_size(etiquette.text, HORIZONTAL_ALIGNMENT_CENTER, -1, etiquette.font_size)
	var largeur: float = taille_texte.x * etiquette.pixel_size + 0.14
	var hauteur: float = (taille_texte.y + float(lignes - 1) * LIGNE_PASTILLE) * etiquette.pixel_size + 0.14
	# La pastille repose sur la tête : le décalage vertical se mesure à l’écran, donc divisé par cos(tangage).
	var decalage_ecran: float = (ECART_PASTILLE + hauteur * 0.5) / cos(deg_to_rad(TANGAGE_CAMERA))
	var y: float = TETE_MIN + decalage_ecran / ECHELLE_PION
	etiquette.position = Vector3(0.0, y, 0.0)
	var fond: MeshInstance3D = pastilles[id]
	fond.mesh = _maillage_pastille(largeur, hauteur, hauteur * 0.46)
	fond.position = etiquette.position
	fond.visible = etiquette.visible
	fond.transparency = 0.0
	# Le pion s’éteint à 40 % ; la pastille et son texte restent pleins pour rester lisibles.
	etiquette.modulate.a = 1.0
	var couleur: Color = pion.couleur
	couleur.a = 1.0
	(fond.material_override as StandardMaterial3D).albedo_color = couleur


func _maillage_pastille(largeur: float, hauteur: float, rayon: float) -> ArrayMesh:
	var r: float = minf(rayon, minf(largeur, hauteur) * 0.5)
	var points: PackedVector3Array = PackedVector3Array()
	var centres: Array[Vector2] = [
		Vector2(largeur * 0.5 - r, hauteur * 0.5 - r),
		Vector2(-largeur * 0.5 + r, hauteur * 0.5 - r),
		Vector2(-largeur * 0.5 + r, -hauteur * 0.5 + r),
		Vector2(largeur * 0.5 - r, -hauteur * 0.5 + r),
	]
	for coin: int in range(4):
		var angle_depart: float = deg_to_rad(float(coin) * 90.0)
		for i: int in range(7):
			var angle: float = angle_depart + deg_to_rad(float(i) * 15.0)
			points.append(Vector3(centres[coin].x + cos(angle) * r, centres[coin].y + sin(angle) * r, 0.025))
	var surface: SurfaceTool = SurfaceTool.new()
	surface.begin(Mesh.PRIMITIVE_TRIANGLES)
	for i: int in range(points.size()):
		surface.add_vertex(Vector3.ZERO)
		surface.add_vertex(points[i])
		surface.add_vertex(points[(i + 1) % points.size()])
	# pointe sous la pastille, dirigée vers le pion à qui elle appartient
	var demi_pointe: float = hauteur * 0.2
	var bas: float = -hauteur * 0.5
	for p: Vector3 in [Vector3(-demi_pointe, bas + 0.02, 0.025), Vector3(demi_pointe, bas + 0.02, 0.025), Vector3(0.0, bas - ECART_PASTILLE * 0.95, 0.025)]:
		surface.add_vertex(p)
	surface.generate_normals()
	return surface.commit()


func _materiau_pastille(couleur: Color) -> StandardMaterial3D:
	var mat: StandardMaterial3D = StandardMaterial3D.new()
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.albedo_color = couleur
	mat.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
	mat.no_depth_test = true
	mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	mat.render_priority = 4
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	return mat


func _creer_casquette() -> Node3D:
	var racine: Node3D = Node3D.new()
	racine.visible = false
	var dome: MeshInstance3D = MeshInstance3D.new()
	var sph: SphereMesh = SphereMesh.new()
	sph.radius = 0.34
	sph.height = 0.54
	sph.radial_segments = 16
	sph.rings = 8
	dome.mesh = sph
	dome.scale = Vector3(1.0, 0.78, 0.9)
	dome.position.y = 0.12
	dome.material_override = OutilsMesh.toon(LAMPE, qualite_haute, null, 2.5)
	dome.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	racine.add_child(dome)
	var visiere: MeshInstance3D = MeshInstance3D.new()
	var plaque: BoxMesh = BoxMesh.new()
	plaque.size = Vector3(0.78, 0.09, 0.55)
	visiere.mesh = plaque
	visiere.position = Vector3(0, -0.04, 0.2)
	visiere.material_override = OutilsMesh.toon(NUIT, qualite_haute, null, 2.5)
	visiere.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	racine.add_child(visiere)
	return racine


func _mettre_a_jour_capitaine() -> void:
	for id: String in casquettes:
		casquettes[id].visible = id == _capitaine_id


func _faire_partir(id: String, place: int) -> void:
	if not pions.has(id):
		return
	if place >= 0 and place < anneaux.size():
		(anneaux[place].material_override as ShaderMaterial).set_shader_parameter("albedo", TRAIT)
	var pion: Pion = pions[id]
	var tween: Tween = create_tween().set_parallel(true)
	tween.tween_property(pion, "position:y", pion.position.y + 4.0, 0.5).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)
	tween.tween_method(pion.regler_opacite, pion.opacite, 0.0, 0.5)
	tween.chain().tween_callback(_terminer_depart.bind(id))
	_tweens_depart[id] = tween


func _terminer_depart(id: String) -> void:
	_tweens_depart.erase(id)
	if pions.has(id):
		(pions[id] as Pion).queue_free()
		pions.erase(id)
	_arrivant_ids.erase(id)
	if casquettes.has(id):
		casquettes.erase(id)
	pastilles.erase(id)


func _animer_arrivees(ids: Array[String]) -> void:
	for id: String in ids:
		if not _file_arrivees.has(id):
			_file_arrivees.append(id)
	if _sequence_arrivees_active:
		return
	_sequence_arrivees_active = true
	var premiere: bool = true
	while not _file_arrivees.is_empty():
		var id: String = _file_arrivees.pop_front()
		if not pions.has(id):
			continue
		if not premiere:
			await get_tree().create_timer(_rng.randf_range(0.35, 0.6)).timeout
		if not pions.has(id):
			continue
		var pion: Pion = pions[id]
		var place: int = int(positions.get(id, 0))
		var cible: Vector3 = _position_place(place)
		var ombre: MeshInstance3D = _creer_ombre_arrivee(id, cible)
		var depart: Vector3 = cible + Vector3(0.0, 9.0, 0.0)
		pion.position = depart
		var tween: Tween = create_tween()
		tween.tween_property(pion, "position", cible, 0.6).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
		tween.tween_callback(_terminer_arrivee.bind(id))
		if ombre != null:
			var ombre_tween: Tween = create_tween().set_parallel(true)
			ombre_tween.tween_property(ombre, "scale", Vector3(1.5, 1.0, 1.1), 0.6).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
			ombre_tween.tween_property(ombre.material_override, "albedo_color:a", 0.0, 0.6)
			ombre_tween.chain().tween_callback(ombre.queue_free)
		_cligner()
		await tween.finished
		premiere = false
	_sequence_arrivees_active = false


func _terminer_arrivee(id: String) -> void:
	_arrivant_ids.erase(id)
	if pions.has(id):
		var pion: Pion = pions[id]
		pion.afficher_pseudo(true)
		_actualiser_pastille(id, pion)
		var pastille: MeshInstance3D = pastilles[id]
		pastille.visible = true
		var etiquette: Label3D = pion._etiquette
		etiquette.scale = Vector3.ZERO
		pastille.scale = Vector3.ZERO
		var rebond: Tween = create_tween().set_parallel(true)
		rebond.tween_property(etiquette, "scale", Vector3.ONE / ECHELLE_PION, 0.32).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
		rebond.tween_property(pastille, "scale", Vector3.ONE / ECHELLE_PION, 0.32).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
		var ecrasement: Tween = create_tween()
		ecrasement.tween_property(pion, "scale", Vector3(ECHELLE_PION * 1.08, ECHELLE_PION * 0.82, ECHELLE_PION * 1.08), 0.08)
		ecrasement.tween_property(pion, "scale", Vector3.ONE * ECHELLE_PION, 0.2).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
		_creer_poussiere(pion.position)
		pion.attente(true)


func _creer_ombre_arrivee(id: String, cible: Vector3) -> MeshInstance3D:
	var disque: CylinderMesh = CylinderMesh.new()
	disque.top_radius = 0.72
	disque.bottom_radius = 0.72
	disque.height = 0.01
	disque.radial_segments = 24
	var ombre: MeshInstance3D = MeshInstance3D.new()
	ombre.name = "OmbreArrivee_%s" % id
	ombre.mesh = disque
	var mat: StandardMaterial3D = StandardMaterial3D.new()
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.albedo_color = Color(NUIT.r, NUIT.g, NUIT.b, 0.42)
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	ombre.material_override = mat
	ombre.position = cible + Vector3(0.0, 0.04, 0.0)
	ombre.scale = Vector3(0.18, 1.0, 0.16)
	ombre.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(ombre)
	ombres_arrivee[id] = ombre
	return ombre


func _creer_poussiere(position_arrivee: Vector3) -> void:
	var poussiere: CPUParticles3D = CPUParticles3D.new()
	poussiere.name = "PoussiereArrivee"
	poussiere.amount = 12
	poussiere.lifetime = 0.5
	poussiere.one_shot = true
	poussiere.explosiveness = 1.0
	poussiere.emission_shape = CPUParticles3D.EMISSION_SHAPE_SPHERE
	poussiere.emission_sphere_radius = 0.35
	poussiere.direction = Vector3(0.0, 1.0, 0.0)
	poussiere.spread = 180.0
	poussiere.initial_velocity_min = 0.45
	poussiere.initial_velocity_max = 1.15
	poussiere.gravity = Vector3(0.0, -0.8, 0.0)
	poussiere.color = BRUME
	poussiere.scale_amount_min = 0.06
	poussiere.scale_amount_max = 0.13
	var grain: SphereMesh = SphereMesh.new()
	grain.radius = 0.13
	grain.height = 0.26
	grain.radial_segments = 6
	grain.rings = 3
	poussiere.mesh = grain
	poussiere.position = position_arrivee + Vector3(0.0, 0.22, 0.0)
	add_child(poussiere)
	poussiere.emitting = true
	get_tree().create_timer(1.0).timeout.connect(poussiere.queue_free)


func afficher_phase(phase: String) -> void:
	_generation_phase += 1
	var generation: int = _generation_phase
	if phase == "lobby":
		visible = true
		camera.current = true
		afficher_plateau.emit()
		return
	await get_tree().create_timer(0.22).timeout
	if generation != _generation_phase:
		return
	visible = false
	afficher_plateau.emit()


func _programmer_clin_oeil() -> void:
	if _timer_oeil == null:
		_timer_oeil = Timer.new()
		_timer_oeil.one_shot = true
		_timer_oeil.timeout.connect(_clin_oeil_repos)
		add_child(_timer_oeil)
	_timer_oeil.start(_rng.randf_range(4.0, 9.0))


func _clin_oeil_repos() -> void:
	if visible:
		_cligner()
	_programmer_clin_oeil()


func _cligner() -> void:
	if _oeil == null:
		return
	if _tween_oeil != null and _tween_oeil.is_running():
		_clins_attente += 1
		return
	_tween_oeil = create_tween()
	_tween_oeil.tween_property(_oeil, "scale:y", 0.04, 0.09)
	_tween_oeil.tween_interval(0.12)
	_tween_oeil.tween_property(_oeil, "scale:y", 1.0, 0.26)
	_tween_oeil.tween_callback(_fin_clin)


func _fin_clin() -> void:
	_tween_oeil = null
	if _clins_attente > 0:
		_clins_attente -= 1
		_cligner()
