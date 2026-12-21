class_name VisitePlateau
extends RefCounted
## Visite guidée du plateau pendant l’introduction (événement `scene` « visite_plateau », trois parties).
## Chaque partie présente deux sortes de cases : la caméra s’approche d’une case, une légende (titre de
## scène, textes ≥ 36 px) l’explique, puis une pause. La visite s’interrompt dès que la phase n’est plus
## « introduction » (le Capitaine a passé l’introduction).

const BLEU: Color = Color("5FB8FF")
const ROUGE: Color = Color("FF6B4A")
const OR: Color = Color("FFD23F")
const ROSE: Color = Color("FF6FD8")
const TURQUOISE: Color = Color("7BFFE8")
## Distance de la caméra pendant un arrêt (m) : une case occupe une bonne part de l’écran.
const DISTANCE_ARRET: float = 11.0

## Les arrêts de chaque partie (1 à 3) : `cible` est un type de case, « blink » ou « navette ».
const ARRETS: Array = [
	[
		{"cible": "bleue", "titre": "Case bleue", "texte": "Tu gagnes des pièces", "couleur": BLEU},
		{"cible": "rouge", "titre": "Case rouge", "texte": "Tu perds des pièces", "couleur": ROUGE},
	],
	[
		{"cible": "boutique", "titre": "La Station", "texte": "Des objets à acheter avec tes pièces", "couleur": TURQUOISE},
		{"cible": "blink", "titre": "Le Blink", "texte": "Arrive jusqu’à lui et achète-le", "couleur": OR},
	],
	[
		{"cible": "chaos", "titre": "Case Chaos", "texte": "Tout peut arriver", "couleur": ROSE},
		{"cible": "navette", "titre": "Les navettes", "texte": "Des raccourcis, ouverts certains tours", "couleur": TURQUOISE},
	],
]


## Arrêts d’une partie (1-indexée), bornée aux parties connues.
static func arrets(partie: int) -> Array:
	return ARRETS[clampi(partie, 1, ARRETS.size()) - 1]


## Case montrée pour une cible : la case du type voulu (hors départ et hors navette) la plus proche de
## `reference`, pour que la caméra voyage peu d’un arrêt à l’autre ; la case du Blink pour « blink » ; la case
## de navette la plus proche pour « navette ». `reference` nulle : la case de départ. "" si le plateau n’en a pas.
static func case_pour(d: DonneesPlateau, cible: String, case_blink: String, reference: Variant = null) -> String:
	if cible == "blink":
		return case_blink if d.a_case(case_blink) else ""
	if d.ordre_ids.is_empty():
		return ""
	var depart: String = d.ordre_ids[0]
	var ref: Vector3 = reference if reference is Vector3 else d.position_case(depart)
	var meilleure: String = ""
	var meilleure_d: float = INF
	for cid: String in d.ordre_ids:
		if cid == depart:
			continue    # la case de départ, où sont tous les pions, n’illustre rien
		var convient: bool = d.navette_de_case(cid) != 0 if cible == "navette" else (d.navette_de_case(cid) == 0 and d.type_case(cid) == cible)
		if not convient:
			continue
		var dist: float = d.position_case(cid).distance_to(ref)
		if dist < meilleure_d:
			meilleure_d = dist
			meilleure = cid
	return meilleure


## Joue une partie de la visite en `duree` secondes au plus. `continuer` dit si la visite doit se poursuivre.
static func jouer(plateau: Plateau, partie: int, duree: float, continuer: Callable) -> void:
	var liste: Array = arrets(partie)
	var par_arret: float = duree / maxf(liste.size(), 1)
	for a: Variant in liste:
		if not continuer.call():
			break
		var arret: Dictionary = a
		var cid: String = case_pour(plateau.donnees, str(arret["cible"]), plateau.case_blink, plateau.camera.regard_voulu())
		if cid == "":
			continue
		plateau.camera.regler_yaw(plateau.yaw_pour_case(cid))
		plateau.camera.regarder(plateau.donnees.position_case(cid), DISTANCE_ARRET)
		plateau.camera.zoom(DISTANCE_ARRET, 50.0)
		plateau.interface.titre_scene(str(arret["titre"]), str(arret["texte"]), arret["couleur"], par_arret - 0.2)
		var case_noeud: CasePlateau = plateau.cases.get(cid) as CasePlateau
		if case_noeud != null:
			case_noeud.arret()
		await _attendre_ou_arreter(plateau, par_arret, continuer)
	plateau.cacher_titre_si_besoin()


static func _attendre_ou_arreter(noeud: Node, duree: float, continuer: Callable) -> void:
	var fin: float = Time.get_ticks_msec() / 1000.0 + duree
	while Time.get_ticks_msec() / 1000.0 < fin:
		if not continuer.call():
			return
		await noeud.get_tree().create_timer(0.1).timeout
