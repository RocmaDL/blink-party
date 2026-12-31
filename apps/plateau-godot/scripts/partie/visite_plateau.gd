class_name VisitePlateau
extends RefCounted
## Visite guidée du plateau pendant l’introduction (événement `scene` « visite_plateau », trois parties de `visite_partie`
## secondes). La Clairière d’abord, au centre, puis une attraction par quartier : ce sont les raisons de choisir une route.
## Les cases ordinaires disent déjà ce qu’elles font (« +4 », « −2 ») ; la Station, le Chaos et les navettes s’expliquent à la
## première rencontre. À chaque arrêt, la caméra s’approche et une légende (titre de scène, textes ≥ 36 px) l’explique. La visite
## s’interrompt dès que la phase n’est plus « introduction » (le Capitaine a passé l’introduction).

const TURQUOISE: Color = Color("7BFFE8")
## Distance de la caméra pendant un arrêt (m) : l’attraction et sa case tiennent ensemble dans l’image.
const DISTANCE_ARRET: float = 12.5
const ELEVATION: float = 40.0

## Les arrêts de chaque partie (1 à 3) : `cible` est une ancre de `Plateau.ancre_attraction`.
const ARRETS: Array = [
	[
		{"cible": "tournesol", "titre": "Le Grand Tournesol", "texte": "Il n’ouvre qu’une route sur deux"},
		{"cible": "citerne", "titre": "La Citerne", "texte": "Pile dessus, tout est pour toi"},
	],
	[
		# `texte_fixe` : sur l’ancien plateau, une Pousse ne grandit pas
		{"cible": "serre", "titre": "La Serre", "texte": "Plante une Graine, son péage grandit", "texte_fixe": "Plante une Graine, les autres te paient"},
		{"cible": "lunette", "titre": "La Lunette", "texte": "Choisis où le Blink s’envole"},
	],
	[
		{"cible": "pie", "titre": "La Pie", "texte": "Elle chipe pièces et Blinks pour toi"},
		{"cible": "cueillette", "titre": "La Cueillette", "texte": "Remplis ton panier, gare à la véreuse"},
	],
]
## Type de la case de chaque attraction.
const TYPES: Dictionary = {"tournesol": "citerne", "citerne": "citerne", "serre": "serre", "lunette": "lunette", "pie": "vol_blink", "cueillette": "cueillette"}


## Arrêts d’une partie (1-indexée), bornée aux parties connues.
static func arrets(partie: int) -> Array:
	return ARRETS[clampi(partie, 1, ARRETS.size()) - 1]


## Légende d’un arrêt, juste sur ce plateau.
static func texte(d: DonneesPlateau, arret: Dictionary) -> String:
	return str(arret["texte"] if Pousses.grandissent(d) else arret.get("texte_fixe", arret["texte"]))


## Case où l’on profite de cette attraction, "" si le plateau n’en a pas.
static func case_pour(d: DonneesPlateau, cible: String) -> String:
	if cible == "tournesol" and not d.a_mecanique("tournesol"):
		return ""
	return d.case_de_type(str(TYPES.get(cible, "")))


## Joue une partie de la visite en `duree` secondes au plus. `continuer` dit si la visite doit se poursuivre.
static func jouer(plateau: Plateau, partie: int, duree: float, continuer: Callable) -> void:
	var liste: Array = arrets(partie).filter(func(a: Dictionary) -> bool: return case_pour(plateau.donnees, a["cible"]) != "")
	var par_arret: float = duree / maxf(liste.size(), 1)
	for a: Variant in liste:
		if not continuer.call():
			break
		var arret: Dictionary = a
		var cible: String = arret["cible"]
		var cid: String = case_pour(plateau.donnees, cible)
		viser(plateau, cible)
		plateau.interface.titre_scene(str(arret["titre"]), texte(plateau.donnees, arret), TURQUOISE, par_arret - 0.2)
		var case_noeud: CasePlateau = plateau.cases.get(cid) as CasePlateau
		if case_noeud != null and cible != "tournesol":
			case_noeud.arret()
		if cible != "tournesol":
			await _attendre_ou_arreter(plateau, par_arret, continuer)
			continue
		# la fleur montre ce qu’elle fait : elle ouvre l’autre route, puis revient
		var fleur: Tournesol = plateau.ancre_attraction("tournesol") as Tournesol
		var cote: String = fleur.cote if fleur != null and fleur.cote != "" else "est"
		await _attendre_ou_arreter(plateau, par_arret * 0.3, continuer)
		plateau.tourner_tournesol("ouest" if cote == "est" else "est", 0.9)
		await _attendre_ou_arreter(plateau, par_arret * 0.4, continuer)
		plateau.tourner_tournesol(cote, 0.9)
		await _attendre_ou_arreter(plateau, par_arret * 0.3, continuer)
	plateau.cacher_titre_si_besoin()


## L’attraction et sa case, sous le titre. `part` : 0 vise la case, 1 l’attraction. Sous un titre de deux lignes, il faut viser plus
## haut et reculer pour ne pas la couper.
static func viser(plateau: Plateau, cible: String, part: float = 0.5, distance: float = DISTANCE_ARRET) -> void:
	var cid: String = case_pour(plateau.donnees, cible)
	if cid == "":
		return
	var point: Vector3 = plateau.donnees.position_case(cid)
	var ancre: Node3D = plateau.ancre_attraction(cible, point)
	if ancre != null and ancre.is_inside_tree():
		point = point.lerp(ancre.global_position + Vector3(0, float(SceneAttraction.HAUTEURS.get(cible, 1.6)), 0), part)
	Cadrage.viser(plateau, point, Cadrage.centre(true, false, plateau.get_viewport().get_visible_rect().size), plateau.yaw_pour_case(cid), distance, ELEVATION)


static func _attendre_ou_arreter(noeud: Node, duree: float, continuer: Callable) -> void:
	var fin: float = Time.get_ticks_msec() / 1000.0 + duree
	while Time.get_ticks_msec() / 1000.0 < fin:
		if not continuer.call():
			return
		await noeud.get_tree().create_timer(0.1).timeout
