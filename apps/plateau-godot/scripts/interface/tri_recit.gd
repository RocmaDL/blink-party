class_name TriRecit
extends RefCounted
## Ce que la télé écrit du récit. `Recit` dit tout : la voix, le téléphone et les tests comptent dessus. À l’écran, une phrase que le dé, le
## compteur, une flèche ou un panneau montre déjà ne s’écrit pas : la carte garde la sienne, « joue, puis Tom », jusqu’au premier fait utile.
## Fonctions pures.

## Titres de `AnimateurPlateau` que l’interface montre autrement.
const ASTUCE: String = "Bon à savoir"
const RAPPEL: String = "Rappel"
const ORDRE: String = "Ordre de passage"
const DEUX_POINTS: String = Recit.NBSP + ": "
## Le dessin d’une astuce ou d’un titre : la première de ces choses qu’il nomme. Pas le Chaos : son picto est une spirale, sa case un crâne.
const DESSINS: Dictionary = {
	"Blink": Charte.OEIL, "boutique": "res://assets/pictos/case-boutique.svg", "cases rouges": "res://assets/pictos/case-rouge.svg",
	"Les paris": Charte.PIECE, "pièces": Charte.PIECE, "Paie": Charte.PIECE, "paie": Charte.PIECE, "compte double": Charte.PIECE,
}


## La phrase de la carte pour `texte`, "" s’il n’y a rien à dire. `dit` : ce qu’elle dit déjà de ce joueur ; `tour` : sa phrase du tour.
static func phrase(texte: String, pseudo: String, dit: String = "", tour: String = "") -> String:
	if pseudo == "":    # le Blink n’a pas bougé ; l’annonce du Crépuscule a déjà tout dit, en grand
		return "" if texte.begins_with("Le Blink est ") and not texte.contains(DEUX_POINTS) or texte.begins_with("Crépuscule") else texte
	var au_tour: String = tour if tour != "" else "%s joue." % pseudo
	var va_lancer: String = Recit.va_lancer(pseudo)
	if texte in [Recit.poursuit(pseudo), Recit.reprend(pseudo)]:    # ce que la carte disait est derrière lui
		return au_tour
	if texte in [va_lancer, Recit.lance(pseudo), Recit.lance(pseudo, 2), Recit.lance(pseudo, 3)] or texte.begins_with(pseudo + " avance de "):
		return dit if dit != "" and not dit.begins_with(pseudo + " fait ") else au_tour    # « fait 5 et 2 » était le lancer d’avant
	if texte.begins_with(va_lancer):    # reste la règle de l’événement en cours
		return texte.trim_prefix(va_lancer).strip_edges()
	if texte.ends_with("?") and (texte.begins_with(pseudo + " ") or texte.begins_with("Tournesol")):
		return "%s choisit sa route." % pseudo    # les flèches portent les noms des routes, et le prix de celle qui se paie
	if texte.ends_with("?") and texte.begins_with("Blink à "):
		return Recit.choisit(pseudo)
	for lieu: Array in Recit.ATTRACTIONS.values():
		var suite: String = texte.trim_prefix("%s%s%s " % [lieu[0], DEUX_POINTS, pseudo])
		if suite != texte and (suite.ends_with("?") or suite.begins_with("choisit ")):
			return Recit.choisit(pseudo)    # le panneau pose la question
	if texte.begins_with("La boutique%s%s achète " % [DEUX_POINTS, pseudo]):
		return texte.trim_prefix("La boutique" + DEUX_POINTS)    # l’enseigne est à l’écran
	return texte.replace(DEUX_POINTS + "passer dessus coûtera ", ", péage ").replace(" aux autres.", ".") if texte.begins_with(pseudo + " plante une Pousse") else texte


## « Tour 3 sur 8 » : l’en-tête des scores compte les tours, l’annonce n’en crie que le numéro.
static func titre_du_tour(titre: String) -> String:
	var n: PackedStringArray = titre.trim_prefix("Tour ").split(" sur ")
	return "Dernier tour" if n.size() == 2 and n[0] == n[1] else titre.get_slice(" sur ", 0)


## Le dessin de ce dont parle une astuce ou un titre, `null` si le jeu n’en a pas.
static func dessin(texte: String) -> Texture2D:
	for mot: String in DESSINS:
		if texte.contains(mot):
			return Charte.image(DESSINS[mot])
	return null


## Les joueurs dans l’ordre écrit par « 1. Léa (6)   2. Tom (5) » ; vide si tous n’y sont pas : la liste s’affiche alors telle quelle.
static func ordre(texte: String, joueurs: Array) -> Array[String]:
	var res: Array[String] = []
	for entree: String in texte.split(Recit.NBSP + Recit.NBSP + " "):
		var qui: String = entree.substr(entree.find("." + Recit.NBSP) + 2)
		var score: int = qui.rfind(Recit.NBSP + "(")
		qui = qui.left(score) if score >= 0 else qui
		for j: Dictionary in joueurs:
			if str(j["pseudo"]).replace(" ", Recit.NBSP) == qui and not res.has(str(j["id"])):
				res.append(str(j["id"]))
				break
	return res if res.size() == joueurs.size() else ([] as Array[String])
