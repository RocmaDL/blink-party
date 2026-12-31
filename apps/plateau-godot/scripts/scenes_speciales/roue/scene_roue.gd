class_name SceneRoue
extends SceneSpeciale
## Quel mini-jeu ? Une roue de fête foraine tombe du ciel au milieu du plateau, les pions sursautent, la Pie s’y perche et la roue
## tourne ; le personnage du jeu tiré se décroche et saute dans l’herbe, devant la table.
##
## La caméra part de là où était celle du plateau : aucun volet, aucune coupe. Tout est calculé d’après l’heure (`regler`), comme
## dans `SceneFilants` : la scène peut s’ouvrir au milieu, se mettre en pause ou se recaler. Seuls les sons, les étincelles et le
## sursaut des pions partent au passage de leur instant.

const FOV: float = 40.0
## Entre l’ouverture et le départ de la roue : la caméra arrive, la roue tombe devant elle et rebondit.
const ARRIVEE: float = 1.55
const VOYAGE: float = 0.75
const LACHER: float = 0.40
const CHUTE: float = 1.0
const HAUT_CHUTE: float = 17.0
## Moins que cela avant l’arrêt (télé rechargée) : le résultat, sans rien rejouer.
const TARD: float = 3.2
## Après l’arrêt : le personnage quitte la roue, vole, et se pose ; puis le panneau.
const DECROCHE: float = 0.25
const POSE: float = 1.05
const PANNEAU: float = 0.80
const PANNEAU_S: float = 0.35
const RETOUR_CAMERA_S: float = 1.0
## Deux clics plus rapprochés que cela se fondent en un seul bruit (s).
const CLIC: float = 0.055
const OMBRE: float = 0.50
## Entre deux gestes de la préparation (s) : une vingtaine, de 10 à 50 ms chacun.
const PAUSE_PREPARATION: float = 0.12
## Où il se pose, dans le repère de la roue (à droite ou à gauche du chemin, voir `trouver_flanc`), et sa taille (m).
const DEVANT: Vector2 = Vector2(2.55, 5.0)
const TAILLE: float = 3.9
## Cadrages : le point regardé (repère de la roue), la distance, l’élévation et l’angle sur le côté (degrés).
const TOUTE: Array = [Vector3(-2.35, 5.45, 0), 16.2, 9.0, 0.0]
const PRES: Array = [Vector3(0, 8.15, 0), 9.6, 8.0, 0.0]
## Pour le résultat, la caméra descend et se met dans l’axe du personnage et de la roue, qui devient son décor. Le personnage est
## décalé de tant de mètres vers la droite de l’image : le panneau a la gauche.
const AXE: float = 23.0
const LOIN: float = 9.4
const VISEE: float = 2.65
const PLONGEE: float = -7.0
const DECALE: float = 3.15
## Demi-largeur d’un pion (m) : à 4 m de la caméra, il couvre la moitié du personnage tiré.
const DEMI_PION: float = 1.25

## Recherche de la place : angles essayés et écart le plus grand au centre (m).
const ANGLES: Array[float] = [0.0, 20.0, -20.0, 40.0, -40.0]
const ECART_MAX: float = 9.0
const LIBRE_CASE: float = 1.9
const LIBRE_CHEMIN: float = 1.1
const LIBRE_LIEU: float = 2.4

var roue: RoueForaine
var choix: Array = []
var index: int = 0
var temps: float = 0.0
## Instants où la roue se met à tourner, et où elle s’arrête.
var depart: float = 0.0
var arret: float = 0.0
var figee: bool = false
var _ferme: bool = false
## Le cadrage du résultat, connu d’avance, et les pions retirés de l’image parce qu’ils y passeraient devant le personnage.
var _vue_finale: Transform3D = Transform3D.IDENTITY
var _ecartes: Array[Pion] = []
## Le personnage se pose à droite (1) ou à gauche (-1) du chemin, et le cadrage du résultat qui va avec.
var flanc: float = 1.0
var _resultat: Array = []

var _lieu: Node3D
var _camera: Camera3D
var _textes: RoueTextes
var _projecteur: Projecteur
var _heros: Node3D
var _piece: MeshInstance3D
var _sol: Vector3
var _debut_camera: Transform3D
var _voyage: bool = true
var _avant: float = 0.0
var _clous: int = 0
var _dernier_clic: float = -1.0
var _pli: float = 0.0
var _oiseau: Node3D


## Prépare tout ce qui figerait l’écran à l’arrivée de la roue : les découpes une à une, puis une roue minuscule dessinée quelques
## images, le temps que la carte graphique compile ses effets. Lancé par la page dès que le plateau est construit, dans le lobby.
static func prechauffer(p: Plateau) -> void:
	await Decoupe.preparer(p.get_tree(), PAUSE_PREPARATION)
	var arbre: SceneTree = Engine.get_main_loop() as SceneTree
	await arbre.create_timer(Prechauffage.PAUSE_S).timeout
	var vue: Camera3D = p.get_viewport().get_camera_3d() if is_instance_valid(p) and p.is_inside_tree() else null
	if vue == null:
		return
	var essai: RoueForaine = RoueForaine.new()
	essai.construire(Decoupe.connus().filter(func(id: String) -> bool: return id != Decoupe.MIRA).map(func(id: String) -> Dictionary: return {"id": id, "nom": "Jeu"}))
	p.add_child(essai)
	essai.global_position = vue.global_position - vue.global_basis.z * 30.0
	essai.scale = Vector3.ONE * 0.001
	EffetEtincelles.jaillir(essai, essai.global_position, RoueForaine.LAMPE, 1)
	for _i: int in range(3):
		await arbre.process_frame
	if is_instance_valid(essai):
		essai.queue_free()


## `donnees` : `EtatPublic.roueMiniJeu`. `reste` : secondes avant l’arrêt, négatif s’il est passé ou si rien ne doit tourner.
func ouvrir(p: Plateau, donnees: Dictionary, numero: int, reste: float, en_pause: bool = false) -> void:
	plateau = p
	choix = lire_choix(donnees)
	index = maxi(choix.find_custom(func(c: Dictionary) -> bool: return c["id"] == str(donnees.get("tireId", ""))), 0)
	var tourne: bool = reste >= TARD and choix.size() > 1
	depart = ARRIVEE if tourne else 0.0
	arret = reste if tourne else 0.0
	_lieu = Node3D.new()
	_lieu.transform = trouver_place(plateau)
	add_child(_lieu)
	roue = RoueForaine.new()
	_lieu.add_child(roue)
	roue.construire(choix)
	flanc = trouver_flanc(plateau, _lieu.transform)
	_preparer_heros()
	_vue_finale = _regard(_resultat)
	_debut_camera = plateau.camera.global_transform
	_voyage = tourne
	_camera = Camera3D.new()
	_camera.fov = FOV
	_camera.near = plateau.camera.near
	_camera.far = plateau.camera.far
	add_child(_camera)
	_camera.make_current()
	_textes = RoueTextes.new()
	plateau.interface.masquer_jeu(true)
	plateau.interface.ajouter(_textes)
	var tire: Dictionary = choix[index] if not choix.is_empty() else {"id": "", "nom": "Un mini-jeu arrive"}
	_textes.preparer(numero, tire["nom"], Decoupe.teinte(tire["id"]))
	_projecteur = Projecteur.poser(plateau, _heros, TAILLE * 0.72, TAILLE * 0.5, _camera)
	var nid: Node3D = plateau.ancre_attraction("pie")
	_oiseau = nid.find_child("Oiseau", true, false) as Node3D if nid != null else null
	if _oiseau != null:    # il n’y a qu’une Pie
		_oiseau.visible = false
	for pion: Pion in plateau.pions.values():
		pion.regarder(roue.languette)
	figee = en_pause
	regler(temps)


## À chaque état reçu : l’heure du serveur fait foi. Un petit écart ne se corrige pas, il ferait un à-coup.
func actualiser(reste: float, en_pause: bool) -> void:
	figee = en_pause
	if arret <= 0.0 or is_inf(reste):
		return
	var voulu: float = maxf(arret - reste, 0.0)
	if absf(voulu - temps) > 0.4:
		temps = voulu
		_avant = voulu


## La page ferme ses paupières pendant ce temps : le plateau ne doit pas réapparaître avant.
func fermer() -> void:
	_ferme = true
	await get_tree().create_timer(0.45).timeout
	queue_free()


static func lire_choix(donnees: Dictionary) -> Array:
	var res: Array = []
	var liste: Variant = donnees.get("choix", [])
	if typeof(liste) == TYPE_ARRAY:
		for c: Variant in liste:
			if typeof(c) == TYPE_DICTIONARY:
				res.append({"id": str((c as Dictionary).get("id", "")), "nom": str((c as Dictionary).get("nom", ""))})
	return res


func _process(delta: float) -> void:
	if roue == null:
		return
	# même règle que le podium : au premier état reçu, le plateau remet sa propre caméra
	if not _ferme and not _camera.current and not plateau.quai.visible:
		_camera.make_current()
	if figee:
		return
	temps += delta
	regler(temps, delta)


# ---------------------------------------------------------------- l’instant `t`

func regler(t: float, delta: float = 0.0) -> void:
	_tomber(t)
	var u: float = clampf((t - depart) / maxf(arret - depart, 0.001), 0.0, 1.0) if arret > 0.0 else 1.0
	_tourner(u, t, delta)
	var r: float = t - arret
	_poser_heros(r)
	_cadrer(t, u, r)
	if r >= DECROCHE * 0.5:    # la caméra quitte le haut de la roue : les pions ne sont pas encore dans l’image
		_ecarter_les_pions()
	var a: float = RoueCalcul.approche(u)
	_textes.regler(clampf((t - CHUTE) / 0.35, 0.0, 1.0) * (1.0 - clampf(a * 2.4, 0.0, 1.0)) if r < 0.0 else 0.0, clampf((r - PANNEAU) / PANNEAU_S, 0.0, 1.0))
	_projecteur.regler(OMBRE * RoueCalcul.doux((r - DECROCHE) / 0.6), 0.0)
	_sonner(r)
	_avant = t


## Elle tombe, s’écrase un peu et se redresse ; la Pie, plus légère, arrive après elle.
func _tomber(t: float) -> void:
	var haut: float = 0.0
	var tasse: float = 0.0
	var retard: float = 0.0
	if arret > 0.0 and t < depart:
		var x: float = clampf((t - LACHER) / (CHUTE - LACHER), 0.0, 1.0)
		haut = HAUT_CHUTE * (1.0 - x * x)
		var apres: float = maxf(t - CHUTE, 0.0)
		tasse = 0.16 * exp(-6.5 * apres) * cos(17.0 * apres) if t >= CHUTE else -0.05 * x
		retard = 2.4 * (1.0 - RoueCalcul.doux((t - CHUTE * 0.7) / (ARRIVEE - CHUTE * 0.7)))
		if _avant < CHUTE and t >= CHUTE:
			_secouer_le_plateau()
	roue.position.y = haut
	roue.scale = Vector3(1.0 + tasse * 0.5, 1.0 - tasse, 1.0 + tasse * 0.5)
	roue.pie.position = RoueForaine.PATTES + Vector3(0, retard, 0)
	roue.languette.visible = retard < 0.05
	roue.ouvrir_ailes(clampf(retard, 0.0, 1.0) * (0.7 + 0.3 * sin(t * 30.0)))


func _secouer_le_plateau() -> void:
	Sons.jouer("de_stop")
	Sons.jouer("fumee_pouf")
	for pion: Pion in plateau.pions.values():
		if pion.visible:
			pion.rebondir()
	for cote: float in [-1.0, 1.0]:
		EffetEtincelles.jaillir(self, _lieu.to_global(Vector3(RoueForaine.PIED * cote, 0.2, 0.4)), RoueForaine.LAMPE, 14)


func _tourner(u: float, t: float, delta: float) -> void:
	var n: int = maxi(choix.size(), 1)
	var angle: float = RoueCalcul.angle(u, index, n)
	roue.regler_angle(angle)
	if u <= 0.0 or arret <= 0.0:
		return
	var passes: int = RoueCalcul.clous_passes(angle, n)
	var claque: bool = passes > _clous
	if claque and t - _dernier_clic > CLIC and t <= arret:
		Sons.jouer("roulette_tic")
		_dernier_clic = t
	_clous = maxi(_clous, passes)
	# la languette plie sous le clou, puis revient d’un coup ; à pleine vitesse, elle n’a pas le temps de revenir
	var ecart: float = RoueCalcul.ecart_clou(angle, n)
	var touche: bool = u > RoueCalcul.BUTE * 0.7 and u < 1.0 and absf(ecart) <= RoueCalcul.CONTACT
	var cible: float = 16.0 * (ecart + RoueCalcul.CONTACT) / RoueCalcul.CONTACT if touche else 30.0 if claque else 0.0
	_pli = cible if touche or claque else lerpf(_pli, 0.0, 1.0 - exp(-delta / 0.045))
	roue.plier(_pli)


## Le jeu tiré quitte la roue, fait un tour sur lui-même en vol, se pose dans l’herbe et s’y balance.
func _poser_heros(r: float) -> void:
	var quitte: bool = r >= DECROCHE
	_heros.visible = quitte
	if _piece != null:
		_piece.visible = not quitte
		_piece.scale = Vector3.ONE * RoueForaine.COTE_PIECE * RoueCalcul.echelle_quartier(choix.size()) * (1.0 + 0.16 * RoueCalcul.doux(r / DECROCHE))
	if not quitte:
		return
	var x: float = clampf((r - DECROCHE) / (POSE - DECROCHE), 0.0, 1.0)
	var part: Vector3 = _lieu.to_local(roue.tour.to_global(Basis(Vector3.BACK, 0.0) * RoueForaine.place_piece(index, maxi(choix.size(), 1))))
	var petit: float = RoueForaine.COTE_PIECE * RoueCalcul.echelle_quartier(maxi(choix.size(), 1)) * 1.16
	var bas: Vector3 = _sol
	var v: Vector3 = part.lerp(bas, RoueCalcul.doux(x * 0.5) * 2.0 if x < 1.0 else 1.0)
	v.y = lerpf(part.y - petit * 0.5, bas.y, x * x) + 1.5 * sin(PI * x)
	_heros.position = v
	var cote: float = lerpf(petit, TAILLE, RoueCalcul.doux(x))
	var apres: float = maxf(r - POSE, 0.0)
	var tasse: float = 0.24 * exp(-5.0 * apres) * cos(13.0 * apres) if r >= POSE else 0.0
	_heros.scale = Vector3(1.0 + tasse * 0.6, 1.0 - tasse, 1.0) * cote
	_heros.rotation.y = (TAU + deg_to_rad(AXE * flanc)) * RoueCalcul.doux(x) + 0.16 * sin(apres * 1.7) * clampf(apres, 0.0, 1.0)
	_heros.rotation.z = 0.045 * sin(apres * 3.4) * clampf(apres, 0.0, 1.0)


func _cadrer(t: float, u: float, r: float) -> void:
	var a: float = RoueCalcul.approche(u)
	var vue: Array = _entre(TOUTE, PRES, a) if r < 0.0 else _entre(PRES if arret > 0.0 else _resultat, _resultat, RoueCalcul.doux((r - DECROCHE * 0.5) / RETOUR_CAMERA_S))
	var ici: Transform3D = _regard(vue)
	if _voyage and t < VOYAGE:
		var x: float = RoueCalcul.doux(t / VOYAGE)
		ici = Transform3D(Basis(_debut_camera.basis.get_rotation_quaternion().slerp(ici.basis.get_rotation_quaternion(), x)), _debut_camera.origin.lerp(ici.origin, x))
	var choc: float = 0.0
	if arret > 0.0 and t >= CHUTE and t < CHUTE + 0.5:
		choc = 0.16 * pow(1.0 - (t - CHUTE) / 0.5, 1.5)
	elif r >= POSE and r < POSE + 0.35:
		choc = 0.07 * pow(1.0 - (r - POSE) / 0.35, 1.5)
	_camera.global_transform = ici
	_camera.h_offset = choc * 0.5 * sin(t * 71.0)
	_camera.v_offset = choc * sin(t * 83.0)


static func _entre(a: Array, b: Array, x: float) -> Array:
	return [(a[0] as Vector3).lerp(b[0], x), lerpf(a[1], b[1], x), lerpf(a[2], b[2], x), lerpf(a[3], b[3], x)]


func _regard(vue: Array) -> Transform3D:
	var vers: Vector3 = _lieu.to_global(vue[0])
	var dir: Vector3 = CameraSuivi.direction_pour(_lieu.global_rotation.y + deg_to_rad(vue[3]), vue[2])
	var loin: float = CameraSuivi.distance_hors_volume(vers, dir, vue[1], plateau.camera.volumes)
	return Transform3D(Basis.IDENTITY, vers + dir * loin).looking_at(vers, Vector3.UP)


## Un pion entre la caméra et le personnage tiré s’efface jusqu’à la fin de la scène. À refaire à chaque image : un état reçu entre
## temps rend tous les pions visibles.
func _ecarter_les_pions() -> void:
	for pion: Pion in plateau.pions.values():
		if pion.visible and masque_le_heros(pion.global_position):
			pion.visible = false
			if not _ecartes.has(pion):
				_ecartes.append(pion)


## Vrai si un pion posé là couvrirait une partie du personnage, vu de la caméra du résultat.
func masque_le_heros(pion: Vector3) -> bool:
	var vers: Transform3D = _vue_finale.affine_inverse()
	var p: Vector3 = vers * pion
	var h: Vector3 = vers * _lieu.to_global(_sol)
	if p.z > -0.1 or p.z < h.z + 0.5:    # derrière la caméra, ou pas devant lui
		return false
	return absf(p.x / p.z - h.x / h.z) < DEMI_PION / -p.z + TAILLE * 0.5 / -h.z


func _sonner(r: float) -> void:
	var r_avant: float = _avant - arret
	if r_avant < 0.0 and r >= 0.0 or arret <= 0.0 and _avant <= 0.0 and r > 0.0:
		Sons.jouer("mini_jeu_intro")
	if r_avant < POSE and r >= POSE:
		EffetEtincelles.jaillir(self, _lieu.to_global(_sol + Vector3(0, 0.3, 0.3)), RoueForaine.LAMPE, 18)
		for pion: Pion in plateau.pions.values():
			pion.regarder(_heros)
			if pion.visible:
				pion.rebondir()


# ---------------------------------------------------------------- mise en place

func _preparer_heros() -> void:
	var sol: Vector3 = _lieu.to_global(Vector3(DEVANT.x * flanc, 0, DEVANT.y))
	_sol = _lieu.to_local(Vector3(sol.x, plateau.terrain.hauteur_sol(sol.x, sol.z), sol.z))
	var axe: float = deg_to_rad(AXE * flanc)
	_resultat = [_sol + Vector3(0, VISEE, 0) - Vector3(cos(axe), 0, -sin(axe)) * DECALE, LOIN, PLONGEE, AXE * flanc]
	_heros = Node3D.new()
	_lieu.add_child(_heros)
	var id: String = choix[index]["id"] if not choix.is_empty() else Decoupe.INCONNU
	var grand: MeshInstance3D = Decoupe.piece(id, 5.0)
	grand.position.y = -grand.get_aabb().position.y
	_heros.add_child(grand)
	_heros.visible = false
	_piece = roue.pieces.get(id) as MeshInstance3D


## Là où la roue se pose : le plus près possible du milieu du plateau, face à la caméra, les pieds dans l’herbe, ni sur une case
## ni sur un chemin, et aucune attraction dans son plan. Un plateau sans place libre la reçoit au centre.
static func trouver_place(p: Plateau) -> Transform3D:
	var d: DonneesPlateau = p.donnees
	var milieu: Vector3 = d.centre()
	var cases: Array[Vector2] = []
	for cid: String in d.ordre_ids:
		var c: Vector3 = d.position_case(cid)
		if Vector2(c.x - milieu.x, c.z - milieu.z).length() < ECART_MAX + 6.0:
			cases.append(Vector2(c.x, c.z))
	var lieux: Array[Vector2] = []
	for q: Quartier in p.quartiers.values():
		for a: Node3D in q.attractions.values():
			lieux.append(Vector2(a.global_position.x, a.global_position.z))
	var essais: Array[Vector2] = []
	for x: int in range(-ceili(ECART_MAX), ceili(ECART_MAX) + 1):
		for z: int in range(-ceili(ECART_MAX), ceili(ECART_MAX) + 1):
			if Vector2(x, z).length() <= ECART_MAX:
				essais.append(Vector2(x, z))
	essais.sort_custom(func(a: Vector2, b: Vector2) -> bool: return a.length_squared() < b.length_squared())
	for angle: float in ANGLES:
		for e: Vector2 in essais:
			var ici: Transform3D = Transform3D(Basis(Vector3.UP, deg_to_rad(angle)), Vector3(milieu.x + e.x, 0, milieu.z + e.y))
			if _convient(ici, cases, lieux, p.terrain):
				ici.origin.y = p.terrain.hauteur_sol(ici.origin.x, ici.origin.z)
				return ici
	return Transform3D(Basis.IDENTITY, Vector3(milieu.x, p.terrain.hauteur_sol(milieu.x, milieu.z), milieu.z))


static func _convient(ici: Transform3D, cases: Array[Vector2], lieux: Array[Vector2], terrain: Terrain) -> bool:
	for cote: float in [-1.0, 1.0]:
		var m: Vector3 = ici * Vector3(RoueForaine.PIED * cote, 0, RoueForaine.RECUL_PIEDS)
		var pied: Vector2 = Vector2(m.x, m.z)
		if not terrain.dans_ile(pied, 1.0) or terrain.distance_chemin(pied) < LIBRE_CHEMIN:
			return false
		for c: Vector2 in cases:
			if c.distance_to(pied) < LIBRE_CASE:
				return false
	var retour: Transform3D = ici.affine_inverse()
	for l: Vector2 in lieux:    # ni un pied dedans, ni la roue au travers
		var v: Vector3 = retour * Vector3(l.x, ici.origin.y, l.y)
		if absf(v.x) < RoueForaine.BORD + 1.0 and v.z > -LIBRE_LIEU and v.z < 1.6:
			return false
	return true


## De quel côté du chemin le personnage se pose : celui où rien ne passe entre lui et la caméra (quai, attraction, bord de l’île).
static func trouver_flanc(p: Plateau, ici: Transform3D) -> float:
	var genes: Array[Vector2] = []
	for q: Dictionary in p.donnees.quais:
		genes.append(Vector2(float(q["x"]), float(q["y"])))    # dans les cartes, « z » est la hauteur
	for q: Quartier in p.quartiers.values():
		for a: Node3D in q.attractions.values():
			genes.append(Vector2(a.global_position.x, a.global_position.z))
	var mieux: float = 1.0
	var espace: float = -INF
	for essai: float in [1.0, -1.0]:
		var pose: Vector3 = ici * Vector3(DEVANT.x * essai, 0, DEVANT.y)
		var vers: Vector3 = ici.basis * CameraSuivi.direction_pour(deg_to_rad(AXE * essai), 0.0)
		var de: Vector2 = Vector2(pose.x, pose.z)
		var libre: float = 6.0 if p.terrain.dans_ile(de, 1.0) else 0.0
		for g: Vector2 in genes:
			libre = minf(libre, g.distance_to(Geometry2D.get_closest_point_to_segment(g, de, de + Vector2(vers.x, vers.z) * LOIN)))
		if libre > espace + 0.01:
			espace = libre
			mieux = essai
	return mieux


func _exit_tree() -> void:
	if is_instance_valid(_textes):
		_textes.queue_free()
	if is_instance_valid(_projecteur):
		_projecteur.queue_free()
	if is_instance_valid(_oiseau):
		_oiseau.visible = true
	for pion: Pion in _ecartes:
		if is_instance_valid(pion):
			pion.visible = true
	if plateau == null or not is_instance_valid(plateau) or not plateau.is_inside_tree():
		return
	for pion: Pion in plateau.pions.values():
		if is_instance_valid(pion):
			pion.regarder(null)
	if plateau.interface != null and is_instance_valid(plateau.interface):
		plateau.interface.masquer_jeu(false)
	if _camera != null and _camera.current and plateau.camera != null and plateau.camera.is_inside_tree():
		plateau.camera.make_current()
