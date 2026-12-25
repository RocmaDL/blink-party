class_name SceneVolBlink
extends SceneSpeciale
## Vol de Blink, environ 7 s : le titre dit qui chipe à qui, la caméra va voir la victime (« −1 »), suit l’œil
## sur son arc, puis s’arrête sur le voleur (« +1 »).

const OEIL: Texture2D = preload("res://assets/pictos/blink-ouvert.svg")
const MODELE: String = "res://assets/modeles/blink.glb"
const JAUNE: Color = Color("FFD23F")
const PERTE: Color = Color("FF6B4A")
const VIOLET: Color = Color("B79BFF")
const DISTANCE: float = 13.0
const T_VICTIME: float = 2.3
const T_ARC: float = 2.0
const T_VOLEUR: float = 2.4


func jouer(p: Plateau, params: Dictionary) -> void:
	plateau = p
	var voleur: Pion = plateau.pions.get(str(params.get("voleurId", ""))) as Pion
	var victime: Pion = plateau.pions.get(str(params.get("victimeId", ""))) as Pion
	if voleur == null or victime == null:
		return
	var jo: Dictionary = plateau.joueur(voleur.identifiant)
	var jv: Dictionary = plateau.joueur(victime.identifiant)
	var phrase: String = Recit.blink_chipe(str(jo.get("pseudo", "?")), str(jv.get("pseudo", "?")))
	plateau.interface.recit(phrase, str(jo.get("pseudo", "")), jo.get("couleur", VIOLET), PictosPions.texture(str(jo.get("astre", "")), jo.get("couleur", VIOLET)))
	plateau.interface.titre_scene("Blink chipé", phrase, VIOLET, T_VICTIME)
	var projecteur: Projecteur = Projecteur.poser(plateau, victime, 3.0)
	projecteur.allumer()
	Sons.jouer("blink_vol")
	# un Blink à part : celui qui est en vente sur le plateau n’a pas bougé
	var marque: Node3D = OutilsMesh.modele(MODELE, true, 3.5)
	add_child(marque)
	# 1. la victime : l’œil apparaît au-dessus d’elle, « −1 »
	var yaw: float = plateau.yaw_pour_case(victime.case_id)
	marque.rotation.y = deg_to_rad(yaw)
	plateau.camera.regler_yaw(yaw)
	plateau.camera.regarder(victime.position + Vector3(0, 0.8, 0), DISTANCE)
	var cote: Vector3 = Vector3(cos(deg_to_rad(yaw)), 0, -sin(deg_to_rad(yaw))) * 1.7
	marque.position = victime.position + cote + Vector3(0, 0.3, 0)
	marque.scale = Vector3.ONE * 0.3
	create_tween().tween_property(marque, "scale", Vector3.ONE * 1.3, 0.4).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	await _attendre(T_VICTIME * 0.45)
	plateau.interface.etiquettes.bulle(victime.identifiant, -1, PERTE, T_VICTIME * 0.55, OEIL)
	victime.encaisser()
	if not jv.is_empty():
		jv["blinks"] = maxi(int(jv["blinks"]) - 1, 0)
		plateau.interface.cartes.afficher(plateau.joueurs, plateau.actif_id)
	await _attendre(T_VICTIME * 0.55)
	# 2. le grand arc vers le voleur, la caméra suit
	projecteur.cible = marque
	var a: Vector3 = marque.position
	var yaw_b: float = plateau.yaw_pour_case(voleur.case_id)
	var b: Vector3 = voleur.position + Vector3(cos(deg_to_rad(yaw_b)), 0, -sin(deg_to_rad(yaw_b))) * 1.7 + Vector3(0, 0.3, 0)
	marque.create_tween().tween_property(marque, "rotation:y", marque.rotation.y + deg_to_rad(wrapf(yaw_b - yaw, -180.0, 180.0)), T_ARC)
	var dist: float = a.distance_to(b)
	plateau.camera.regler_yaw(yaw_b)
	plateau.camera.regarder((a + b) * 0.5, clampf(DISTANCE + dist * 0.35, DISTANCE, 36.0))
	var tv: Tween = create_tween()
	tv.tween_method(func(u: float) -> void: marque.position = Navettes.point_courbe(a, b, 4.0 + dist * 0.12, u), 0.0, 1.0, T_ARC).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN_OUT)
	await _attendre(T_ARC * 0.75)
	plateau.camera.regarder(voleur.position + Vector3(0, 0.8, 0), DISTANCE)
	await _attendre(T_ARC * 0.25)
	# 3. le voleur : l’œil entre dans son pion, « +1 »
	projecteur.cible = voleur
	var entree: Tween = marque.create_tween().set_parallel(true)
	entree.tween_property(marque, "position", voleur.position + Vector3(0, 0.5, 0), 0.3).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)
	entree.tween_property(marque, "scale", Vector3.ONE * 0.3, 0.3)
	await _attendre(0.3)
	marque.visible = false
	plateau.interface.etiquettes.bulle(voleur.identifiant, 1, JAUNE, T_VOLEUR, OEIL)
	if not jo.is_empty():
		jo["blinks"] = int(jo["blinks"]) + 1
		plateau.interface.cartes.afficher(plateau.joueurs, plateau.actif_id)
	projecteur.rayonner(0.7)
	EffetEtincelles.jaillir(plateau, voleur.position + Vector3(0, 1.0, 0))
	voleur.feter()
	await _attendre(T_VOLEUR - 0.7)
	projecteur.eteindre()
	await _attendre(0.4)
	plateau.suivre_joueur(plateau.actif_id)
