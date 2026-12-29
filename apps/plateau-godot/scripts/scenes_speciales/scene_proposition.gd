class_name SceneProposition
extends SceneSpeciale
## Le Blink est à portée et le joueur a de quoi le payer : gros plan sur l’œil et sur lui, le prix, « Achète ? ». Ouverte par
## `Partie` tant que l’étape est « blink » avec une proposition. Il dit oui : la cérémonie (`SceneAchatBlink`) prend la suite ; il
## dit non : tout se range et le pion repart aussitôt.

const GROUPE: StringName = &"proposition_blink"
const DISTANCE: float = 9.5
const ELEVATION: float = 30.0

var joueur_id: String = ""
var panneau: PanneauBlink
var _projecteur: Projecteur
var _ferme: bool = false


static func en_cours(arbre: SceneTree) -> SceneProposition:
	return arbre.get_first_node_in_group(GROUPE) as SceneProposition


func ouvrir(p: Plateau, jid: String, prix: int, prix_table: int = 0) -> void:
	plateau = p
	joueur_id = jid
	add_to_group(GROUPE)
	var pion: Pion = plateau.pions.get(jid) as Pion
	if pion == null:
		return
	pion.masquer_compteur()    # il cacherait l’œil
	_projecteur = Projecteur.poser(plateau, pion, 3.4, 1.8)
	_projecteur.allumer()
	panneau = PanneauBlink.new()
	var j: Dictionary = plateau.joueur(jid)
	panneau.montrer(prix, str(j.get("pseudo", "")), int(j.get("pieces", 0)), prix_table)
	plateau.interface.ajouter(panneau)
	panneau.modulate.a = 0.0
	panneau.create_tween().tween_property(panneau, "modulate:a", 1.0, 0.3).set_delay(0.25)
	pion.attente(true)
	Sons.jouer("blink_apparait")
	cadrer()


## Rappelé à chaque état du serveur, qui recentre la caméra sur le joueur.
func cadrer() -> void:
	var pion: Pion = plateau.pions.get(joueur_id) as Pion
	if pion == null or panneau == null:
		return
	var ecran: Vector2 = plateau.get_viewport().get_visible_rect().size
	panneau.position = Vector2(Cadrage.gauche_panneau(ecran), Cadrage.libre(false, true, ecran).get_center().y - panneau.size.y * 0.5)
	plateau.interface.places_reservees = [Rect2(panneau.position, panneau.size)] as Array[Rect2]
	Cadrage.viser(plateau, pion.position + Vector3(0, 1.75, 0), Cadrage.centre(false, true, ecran), plateau.yaw_pour_case(pion.case_id), DISTANCE, ELEVATION)


func fermer() -> void:
	if _ferme:
		return
	_ferme = true
	remove_from_group(GROUPE)
	if is_instance_valid(plateau) and plateau.is_inside_tree():
		plateau.interface.places_reservees = [] as Array[Rect2]
		if plateau.actif_id == joueur_id and plateau.pions.has(joueur_id):
			plateau.suivre_joueur(joueur_id, true)
	queue_free()


func _exit_tree() -> void:
	if is_instance_valid(panneau):
		panneau.queue_free()
	if is_instance_valid(_projecteur) and _projecteur.is_inside_tree():
		_projecteur.eteindre(0.25)
