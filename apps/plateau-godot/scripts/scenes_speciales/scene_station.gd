class_name SceneStation
extends SceneSpeciale
## La Station est ouverte : la caméra quitte le plateau pour l’étal, où toute la table voit les objets, leur prix et ce qu’ils font.
## L’objet que l’acheteur regarde sur son téléphone (`regarde`) vient au premier plan, avec son nom et sa phrase ; tant qu’il n’en
## regarde aucun, l’ardoise les présente un à un. Aucune minuterie : il attend devant le comptoir, tranquille.
## L’inventaire est secret : la télé ne montre jamais l’objet acheté, seulement un paquet (`livrer`).
##
## C’est un vrai lieu, loin au-dessus du plateau, avec sa propre caméra : même soleil dans tous les quartiers, et le
## plateau, hors champ, n’est plus dessiné. Modèles : `outils/blender/objets.py` ; les ancres disent où tout se pose.

const MODELE_OBJET: String = "res://assets/modeles/objet_%s.glb"
const MODELE_ETAL: String = "res://assets/modeles/etal.glb"
const MODELE_PAQUET: String = "res://assets/modeles/paquet.glb"
const PION: String = "res://scenes/pion/Pion.tscn"
const IMAGE_PIECE: Texture2D = preload("res://assets/pictos/piece.svg")

## Nom, effet en deux mots et en une phrase, au mot près ceux du téléphone (`OBJET` dans `apps/web/src/lib/libelles.ts`, vérifié
## par un test).
const OBJETS: Dictionary = {
	"de_double": ["Dé double", "Lance deux dés", "Lance deux dés et avance de leur somme."],
	"de_choisi": ["Dé choisi", "Choisis ton dé", "Choisis la valeur de ton dé, de 1 à 6."],
	"demi_tour": ["Demi-tour", "Pars en arrière", "Ce tour-ci, avance dans l’autre sens."],
	"cle_navette": ["Clé de navette", "Ouvre 3 navettes", "Ce tour-ci, les trois navettes s’ouvrent pour toi."],
	"main_baladeuse": ["Main baladeuse", "Chipe 6 pièces", "Chipe 6 pièces au joueur de ton choix."],
	"ancre": ["Ancre", "Freine un rival", "Divise par deux le prochain dé d’un joueur."],
	"peau_de_banane": ["Peau de banane", "Piège une case", "Piège 3 à 6 cases devant un joueur\u00A0: 5 pièces perdues."],
	"echangeur": ["Échangeur de places", "Échange 2 places", "Échange ta place avec celle d’un joueur."],
	"bouclier": ["Bouclier", "Pare un objet", "Pare le premier objet qui te vise, jusqu’à ton prochain tour."],
	"graine": ["Graine", "Plante un péage", "Plante une Pousse sur ta case\u00A0: les autres y paient 5\u00A0pièces."],    # vendue à la Serre seulement
}

const PLACES: int = 9
const LIEU: Vector3 = Vector3(0, 400, 0)
## La caméra regarde ce point de l’étal, qui s’affiche en `CENTRE` (canevas 1920 × 1080) : à droite de la colonne des
## scores, au-dessus de la carte vedette.
const VISEE: Vector3 = Vector3(0, 3.55, 0)
const CENTRE: Vector2 = Vector2(1146, 460)
const DISTANCE: float = 15.4
const PLONGEE: float = 7.0
const FOV: float = 40.0
const ECHELLE_OBJET: float = 0.98
const ECHELLE_CLIENT: float = 1.1
## Temps passé sur chaque objet à la portée de l’acheteur (s).
const PRESENTATION: float = 3.2
## L’objet regardé : distance à la caméra (m), place de son milieu à l’écran, taille, et temps pour venir (s).
const PRES: float = 7.4
const PLACE_REGARDE: Vector2 = Vector2(800, 470)
const ECHELLE_REGARDE: float = 1.5
const VENUE_S: float = 0.35
const GROUPE: StringName = &"station"

var offres: Array[Dictionary] = []    # {objet, prix, avant, stock, portee}
var bourse: int = 0
var en_vue: int = -1                  # place de l’objet présenté sur l’ardoise
var regarde: int = -1                 # place de l’objet que l’acheteur regarde, −1 s’il n’en regarde aucun

var _racine: Node3D
var _camera: Camera3D
var _client: Pion
var _objets: Array[Node3D] = []
var _ancres_objet: Array[Vector3] = []
var _textes: StationTextes
var _volet: StationVolet
var _t: float = 0.0
var _depuis: float = 0.0
var _avances: Array[float] = []       # 0 : sur l’étal ; 1 : au premier plan
var _voile: MeshInstance3D
var _ferme: bool = false


## `offre` : `EtatPublic.station` ; `acheteur` : l’entrée du joueur dans `Plateau.joueurs`.
func ouvrir(p: Plateau, offre: Dictionary, acheteur: Dictionary) -> void:
	plateau = p
	add_to_group(GROUPE)
	bourse = int(acheteur.get("pieces", 0))
	_racine = Node3D.new()
	_racine.position = LIEU
	add_child(_racine)
	var etal: Node3D = OutilsMesh.modele(MODELE_ETAL)
	_racine.add_child(etal)
	# l’auvent plongerait les objets dans l’ombre : l’étal n’en porte pas, l’occlusion peinte suffit à le creuser
	for mi: Node in etal.find_children("*", "MeshInstance3D", true, false):
		(mi as MeshInstance3D).cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	_textes = StationTextes.new()
	_textes.scene = self
	for i: int in range(PLACES):
		_ancres_objet.append(_ancre(etal, "Objet_%d" % i))
		_textes.ancres.append(LIEU + _ancre(etal, "Texte_%d" % i))
	_textes.ardoise = LIEU + _ancre(etal, "Ardoise")
	_client = (load(PION) as PackedScene).instantiate() as Pion
	_racine.add_child(_client)
	_client.configurer(str(acheteur.get("astre", "anneau")), acheteur.get("couleur", Color.WHITE))
	_client.hauteur = 1.5
	_client.fige = true
	_client.regler_echelle(ECHELLE_CLIENT)
	_client.position = _ancre(etal, "Client")
	_client.rotation.y = deg_to_rad(-14.0)    # tourné vers l’étal, le visage encore visible
	_client.attente(true)
	_camera = Camera3D.new()
	_camera.fov = FOV
	_camera.add_to_group(Pion.CAMERA_A_PART)
	_racine.add_child(_camera)
	_camera.transform = cadrage(DISTANCE)
	_poser_voile()
	actualiser(offre)
	Sons.jouer("station_ouvre")
	_volet = StationVolet.new()
	plateau.interface.ajouter(_textes)
	plateau.interface.ajouter(_volet)
	# sous la colonne des scores et la carte vedette, qui restent lisibles pendant toute la visite
	_volet.get_parent().move_child(_volet, 0)
	_textes.get_parent().move_child(_textes, 0)
	_textes.modulate.a = 0.0
	_volet.passer(_entrer)


## Offre du serveur, au premier affichage puis à chaque état reçu.
func actualiser(offre: Dictionary) -> void:
	offres = lire_offres(offre, bourse)
	var vise: int = -1
	for i: int in range(offres.size()):
		if offre.get("regarde") != null and str(offre["regarde"]) == str(offres[i]["objet"]):
			vise = i
	if vise != regarde:
		regarde = vise
		if vise >= 0:
			en_vue = vise
			_depuis = 0.0
			Sons.jouer("clic")
		else:
			_depuis = 0.0
	for i: int in range(PLACES):
		var utile: bool = i < offres.size() and int(offres[i]["stock"]) > 0
		if i >= _objets.size():
			var n: Node3D = null
			if i < offres.size() and OBJETS.has(offres[i]["objet"]):
				n = OutilsMesh.modele(MODELE_OBJET % str(offres[i]["objet"]))
				n.position = _ancres_objet[i]
				_racine.add_child(n)
			_objets.append(n)
			_avances.append(0.0)
		if _objets[i] != null:
			_objets[i].visible = utile


## Offres prêtes à afficher : prix payé par l’acheteur, prix d’avant remise, à sa portée ou non.
static func lire_offres(offre: Dictionary, pieces: int) -> Array[Dictionary]:
	var res: Array[Dictionary] = []
	var liste: Variant = offre.get("offres", [])
	if typeof(liste) != TYPE_ARRAY:
		return res
	for o: Variant in liste:
		if typeof(o) != TYPE_DICTIONARY or res.size() >= PLACES:
			continue
		var od: Dictionary = o
		var base: int = int(od.get("prix", 0))
		var prix: int = int(od.get("prixRemise", base))
		var stock: int = int(od.get("stock", 1))
		res.append({"objet": str(od.get("objet", "")), "prix": prix, "avant": base if prix < base else 0, "stock": stock, "portee": stock > 0 and prix <= pieces})
	return res


## Objet à présenter après `actuel` : seulement ceux que l’acheteur peut s’offrir, à défaut tous ceux qui restent.
static func suivant(liste: Array[Dictionary], actuel: int) -> int:
	for critere: String in ["portee", "stock"]:
		for k: int in range(1, liste.size() + 1):
			var i: int = (actuel + k) % liste.size()
			if bool(liste[i][critere]):
				return i
	return -1


## Place de la caméra dans le repère du lieu : `VISEE` tombe en `CENTRE` à la distance `d`.
static func cadrage(d: float) -> Transform3D:
	var base: Basis = Basis(Vector3.RIGHT, deg_to_rad(-PLONGEE))
	var metres: float = 2.0 * d * tan(deg_to_rad(FOV * 0.5)) / ZoneEcran.TAILLE_REF.y
	var ecart: Vector2 = (CENTRE - ZoneEcran.TAILLE_REF * 0.5) * metres
	return Transform3D(base, VISEE + base.z * d - base.x * ecart.x + base.y * ecart.y)


## L’achat est réglé : autant de paquets fermés que d’objets sautent du comptoir jusqu’à l’acheteur.
func livrer(nombre: int) -> void:
	if _racine == null or _ferme:
		return
	en_vue = -1
	regarde = -1
	_textes.merci = true
	var arrivee: Vector3 = _client.position + Vector3(0, 1.3, 0)
	var depart: Vector3 = Vector3(arrivee.x - 2.4, 1.2, -0.2)
	for k: int in range(clampi(nombre, 1, 3)):
		var paquet: Node3D = OutilsMesh.modele(MODELE_PAQUET)
		_racine.add_child(paquet)
		paquet.position = depart
		paquet.scale = Vector3.ONE * 0.05
		var t: Tween = paquet.create_tween()
		t.tween_interval(0.3 + 0.45 * k)
		t.tween_property(paquet, "scale", Vector3.ONE * 1.15, 0.28).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
		t.tween_method(func(x: float) -> void:
			paquet.position = depart.lerp(arrivee, x) + Vector3(0, 1.7 * sin(PI * x), 0)
			paquet.rotation.y = TAU * x
			paquet.scale = Vector3.ONE * lerpf(1.15, 0.3, x * x), 0.0, 1.0, 0.6)
		t.tween_callback(_client.rebondir)
		t.tween_callback(paquet.queue_free)


func fermer() -> void:
	if _ferme:
		return
	_ferme = true
	remove_from_group(GROUPE)
	if _volet == null or not _volet.is_inside_tree():
		queue_free()
		return
	_volet.passer(_sortir, queue_free)


func _entrer() -> void:
	if _ferme:
		return
	_camera.make_current()
	plateau.interface.etiquettes.visible = false
	var t: Tween = create_tween().set_parallel(true)
	t.tween_method(func(d: float) -> void: _camera.transform = cadrage(d), DISTANCE + 2.2, DISTANCE, 0.7).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	t.tween_property(_textes, "modulate:a", 1.0, 0.3).set_delay(0.45)
	for i: int in range(_objets.size()):
		if _objets[i] != null and _objets[i].visible:
			var y: float = _ancres_objet[i].y
			_objets[i].position.y = y + 0.7
			t.tween_property(_objets[i], "position:y", y, 0.35).set_delay(0.1 + 0.05 * i).set_trans(Tween.TRANS_BOUNCE).set_ease(Tween.EASE_OUT)


func _sortir() -> void:
	_rendre_le_plateau()
	if _racine != null:
		_racine.visible = false
	if is_instance_valid(_textes):
		_textes.visible = false


## Quoi qu’il arrive (fermeture, plateau reconstruit), la caméra et les étiquettes du plateau reviennent.
func _exit_tree() -> void:
	_rendre_le_plateau()
	for c: Control in [_textes, _volet]:
		if is_instance_valid(c):
			c.queue_free()


func _rendre_le_plateau() -> void:
	if plateau == null or not is_instance_valid(plateau) or not plateau.is_inside_tree():
		return
	if _camera != null and _camera.current and plateau.camera != null and plateau.camera.is_inside_tree():
		plateau.camera.make_current()
	if plateau.interface != null and get_tree().get_nodes_in_group(GROUPE).is_empty():
		plateau.interface.etiquettes.visible = true


func _process(delta: float) -> void:
	if _racine == null or offres.is_empty():
		return
	_t += delta
	_depuis += delta
	if not _textes.merci and regarde < 0 and _t > 0.9 and (en_vue < 0 or _depuis >= PRESENTATION):
		en_vue = suivant(offres, en_vue)
		_depuis = 0.0
	for i: int in range(_objets.size()):
		if _objets[i] == null:
			continue
		var voulu: float = 0.22 * sin(_t * 1.6 + i * 1.1)
		if i == en_vue:
			var x: float = clampf(_depuis / 0.7, 0.0, 1.0)
			voulu += TAU * (1.0 - pow(1.0 - x, 3.0))
			if regarde < 0:
				_objets[i].position.y = _ancres_objet[i].y + 0.32 * sin(PI * x)
		_objets[i].rotation.y = voulu
		_avancer(i, delta)
	var devant: float = 0.0
	for v: float in _avances:
		devant = maxf(devant, v)
	(_voile.material_override as StandardMaterial3D).albedo_color.a = 0.84 * devant
	_voile.visible = devant > 0.01
	_textes.devant = devant
	_textes.queue_redraw()


## L’objet regardé quitte l’étal et grossit au premier plan ; les autres y retournent.
func _avancer(i: int, delta: float) -> void:
	var but: float = 1.0 if i == regarde else 0.0
	if _avances[i] == 0.0 and but == 0.0:
		_objets[i].scale = Vector3.ONE * _echelle_sur_etal(i)
		return
	_avances[i] = move_toward(_avances[i], but, delta / VENUE_S)
	var u: float = smoothstep(0.0, 1.0, _avances[i])
	_objets[i].position = _ancres_objet[i].lerp(place_regarde(), u)
	_objets[i].scale = Vector3.ONE * lerpf(_echelle_sur_etal(i), ECHELLE_REGARDE, u)


func _echelle_sur_etal(i: int) -> float:
	return ECHELLE_OBJET * (1.0 if i < offres.size() and int(offres[i]["stock"]) > 0 and offres[i]["portee"] else 0.8)


## Pied de l’objet au premier plan, dans le repère du lieu : son milieu s’affiche en `PLACE_REGARDE`.
static func place_regarde() -> Vector3:
	var c: Transform3D = cadrage(DISTANCE)
	var metres: float = 2.0 * PRES * tan(deg_to_rad(FOV * 0.5)) / ZoneEcran.TAILLE_REF.y
	var ecart: Vector2 = (PLACE_REGARDE - ZoneEcran.TAILLE_REF * 0.5) * metres
	return c * Vector3(ecart.x, -ecart.y, -PRES) - Vector3(0, 0.55 * ECHELLE_REGARDE, 0)


## Un voile de nuit entre l’étal et l’objet regardé.
func _poser_voile() -> void:
	var q: QuadMesh = QuadMesh.new()
	q.size = Vector2(24, 14)
	var m: StandardMaterial3D = StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.albedo_color = Color(StationTextes.NUIT, 0.0)
	_voile = MeshInstance3D.new()
	_voile.mesh = q
	_voile.material_override = m
	_voile.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	_voile.position = Vector3(0, 0, -PRES - 1.4)
	_voile.visible = false
	_camera.add_child(_voile)


func _ancre(modele: Node3D, nom: String) -> Vector3:
	var a: Node3D = modele.find_child(nom, true, false) as Node3D
	return a.position if a != null else Vector3.ZERO
