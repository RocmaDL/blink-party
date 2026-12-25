class_name SceneAttraction
extends SceneSpeciale
## Halte à une attraction (Serre, Lunette, Pie, Cueillette), sur le plateau même : la caméra cadre l’attraction et le joueur à
## gauche, le panneau de choix tient la droite. Ouverte par `Partie` tant que l’étape est « attraction » ; les événements qui
## suivent (`MomentsAttractions`) la trouvent par son groupe.

const GROUPE: StringName = &"attraction"
const DISTANCE: float = 10.0
const ELEVATION: float = 34.0
## Où se tient le joueur, depuis le pied de l’attraction (m : droite de l’écran, vers la caméra) : tout près d’elle, sans rien
## cacher de ce qui bouge. La case peut être à plusieurs mètres ; à deux dans l’image, on comprend qui fait quoi.
const PLACES: Dictionary = {"cueillette": Vector2(2.0, 1.1), "pie": Vector2(-1.9, 1.0), "serre": Vector2(-2.65, 0.6), "lunette": Vector2(-2.1, 0.9)}
## Demi-largeurs (m) : la Serre est plus large que l’estrade ronde des autres.
const DEMIS: Dictionary = {"serre": 2.0}
const DEMI_PION: float = 0.7
## Les pions à moins de cela de l’attraction (m), et leur taille pendant le choix.
const VOISINAGE: float = 6.5
const PETIT: float = 0.62
## Hauteur visée sur chaque attraction (m).
const HAUTEURS: Dictionary = {"serre": 1.0, "lunette": 1.1, "pie": 1.4, "cueillette": 1.5}

var id: String = ""
var joueur_id: String = ""
var panneau: PanneauAttraction
var cueillette: ArbreCueillette = null
var _fin: float = 0.0
var _duree: float = 0.0
var _ferme: bool = false


static func en_cours(arbre: SceneTree) -> SceneAttraction:
	return arbre.get_first_node_in_group(GROUPE) as SceneAttraction


## `a` : `EtatPublic.attraction` ; `maintenant` : heure du serveur (ms).
func ouvrir(p: Plateau, a: Dictionary, maintenant: float) -> void:
	plateau = p
	add_to_group(GROUPE)
	id = str(a.get("id", ""))
	joueur_id = str(a.get("joueurId", ""))
	panneau = PanneauAttraction.new()
	for j: Dictionary in plateau.joueurs:
		panneau.joueurs[str(j["id"])] = {"pseudo": j["pseudo"], "couleur": j["couleur"], "image": PictosPions.texture(str(j["astre"]), j["couleur"], str(j.get("couleur_nom", "")))}
	plateau.interface.ajouter(panneau)
	if id == "cueillette":
		cueillette = ArbreCueillette.new()
		add_child(cueillette)
		cueillette.preparer(plateau)
	actualiser(a, maintenant)
	panneau.modulate.a = 0.0
	panneau.create_tween().tween_property(panneau, "modulate:a", 1.0, 0.25)
	Sons.jouer("station_ouvre")


func actualiser(a: Dictionary, maintenant: float) -> void:
	if _ferme or not is_instance_valid(panneau) or a.get("finA") == null and panneau.nom != "":
		return    # pendant l’effet d’une réponse, ce sont les événements qui racontent : l’état a déjà une pomme d’avance
	cadrer(plateau, id, joueur_id, true)
	panneau.choisie = ""
	panneau.montrer(a)
	panneau.position = Vector2(Cadrage.gauche_panneau(_ecran()), ZoneEcran.MARGE_HAUT)
	plateau.interface.places_reservees = [Rect2(panneau.position, panneau.size)] as Array[Rect2]
	var fin: Variant = a.get("finA")
	if fin != null and maintenant > 0.0:
		_fin = maxf((float(fin) - maintenant) / 1000.0, 0.0)
		_duree = maxf(_duree, _fin)
	var c: Variant = a.get("cueillette")
	if cueillette != null and typeof(c) == TYPE_DICTIONARY:
		_duree = maxf(_fin, 0.1)    # chaque pomme rend tout son temps
		cueillette.poser(int((c as Dictionary).get("cueillies", 0)))
		var panier: int = int((c as Dictionary).get("panier", 0))
		if panier > 0:
			plateau.interface.etiquettes.bulle_fixe("panier", cueillette.dessus_panier(), panier, PanneauAttraction.ARGENT, 60.0)


## Le joueur a décidé : son option reste seule en lumière.
func choisir(option: String) -> void:
	if is_instance_valid(panneau):
		panneau.choisie = option


## Range le panneau et rend l’écran au plateau (la caméra est laissée à la suite).
func ranger() -> void:
	if not is_instance_valid(panneau):
		return
	plateau.interface.places_reservees = [] as Array[Rect2]
	var t: Tween = panneau.create_tween()
	t.tween_property(panneau, "modulate:a", 0.0, 0.2)
	t.tween_callback(panneau.queue_free)
	panneau = null


func fermer() -> void:
	if _ferme:
		return
	_ferme = true
	remove_from_group(GROUPE)
	ranger()
	if is_instance_valid(plateau) and plateau.is_inside_tree():
		plateau.replacer_toutes(true)    # le joueur retrouve sa case, à côté de ceux qui y sont déjà
	queue_free()


## Le joueur rejoint l’attraction d’un bond, tourné vers elle, dès qu’il arrive et tant que l’étape dure. Chaque nouvel état du
## serveur remet les pions sur leur case : on le rappelle donc après (`Partie`).
static func accompagner(p: Plateau, id_: String, joueur: String) -> void:
	var pion: Pion = p.pions.get(joueur) as Pion
	var ancre: Node3D = p.ancre_attraction(id_)
	if pion == null or ancre == null:
		return
	pion.regarder(ancre)
	pion.glisser_vers(place_du_joueur(ancre, id_), 1.0)
	for autre: String in p.pions.keys():    # au premier plan, un voisin prendrait la vedette : il se fait petit le temps du choix
		var voisin: Pion = p.pions[autre]
		if autre != joueur and p.donnees.a_case(voisin.case_id) and p.donnees.position_case(voisin.case_id).distance_to(ancre.global_position) < VOISINAGE:
			voisin.glisser_vers(p.position_pion_sur_case(autre), PETIT)


static func place_du_joueur(ancre: Node3D, id_: String) -> Vector3:
	var p: Vector2 = PLACES.get(id_, Vector2(-1.9, 1.0))
	return ancre.global_position + ancre.global_basis.orthonormalized() * Vector3(p.x, 0.0, p.y)


func _exit_tree() -> void:
	if is_instance_valid(panneau):
		panneau.queue_free()
	if plateau != null and is_instance_valid(plateau) and is_instance_valid(plateau.interface):
		plateau.interface.etiquettes.effacer_fixe("panier")
		if not _ferme:
			plateau.interface.places_reservees = [] as Array[Rect2]


func _process(delta: float) -> void:
	_fin = maxf(_fin - delta, 0.0)
	if is_instance_valid(panneau):
		panneau.reste = _fin / _duree if _duree > 0.0 else 0.0


func _ecran() -> Vector2:
	return plateau.get_viewport().get_visible_rect().size


## L’attraction et le joueur à côté d’elle, dans la place libre.
static func cadrer(p: Plateau, id_: String, joueur: String, avec_panneau: bool) -> void:
	var ancre: Node3D = p.ancre_attraction(id_)
	var pion: Pion = p.pions.get(joueur) as Pion
	if pion == null:
		return
	var ecran: Vector2 = p.get_viewport().get_visible_rect().size
	if ancre == null:
		Cadrage.viser(p, pion.position + Vector3(0, 0.8, 0), Cadrage.centre(false, avec_panneau, ecran), p.yaw_pour_case(pion.case_id), DISTANCE, ELEVATION)
		return
	var yaw: float = rad_to_deg(ancre.global_rotation.y)    # elle fait face à la caméra de son quartier
	var points: Array[Vector3] = reperes(ancre, id_)
	if p.donnees.a_case(pion.case_id) and p.donnees.position_case(pion.case_id).distance_to(ancre.global_position) < VOISINAGE:
		points.append_array(Cadrage.bords_case(p, pion.case_id, yaw))    # ni la carte ni le panneau ne la couvrent
	Cadrage.contenir(p, points, Cadrage.libre(false, avec_panneau, ecran), yaw, ELEVATION, DISTANCE)


## Ce qui doit se voir en entier pendant le choix : l’attraction, de pied en cap, et le joueur à côté d’elle.
static func reperes(ancre: Node3D, id_: String) -> Array[Vector3]:
	var droite: Vector3 = ancre.global_basis.orthonormalized().x
	var res: Array[Vector3] = []
	for boite: Array in [[ancre.global_position, float(DEMIS.get(id_, Attractions.RAYON)), float(Attractions.HAUTEURS.get(id_, 2.0))], [place_du_joueur(ancre, id_), DEMI_PION, Cadrage.HAUTEUR_PION]]:
		for cote: float in [-1.0, 1.0]:
			res.append((boite[0] as Vector3) + droite * cote * float(boite[1]))
			res.append((boite[0] as Vector3) + droite * cote * float(boite[1]) + Vector3(0, float(boite[2]), 0))
	return res
