class_name RecitFilants
extends RefCounted
## Les phrases de la remise des Blinks filants : fonctions pures.

## Unité de chaque prix (`apps/server/src/bonus`), au singulier puis au pluriel.
const UNITES: Dictionary = {
	"casse_cou": ["case Chaos", "cases Chaos"], "chasseur_blink": ["Blink", "Blinks"], "cible_fidele": ["objet", "objets"],
	"collectionneur": ["objet", "objets"], "gachette": ["objet", "objets"], "gros_depensier": ["pièce", "pièces"],
	"pickpocket": ["pièce", "pièces"], "roi_mini_jeux": ["mini-jeu", "mini-jeux"], "sans_faute": ["case rouge", "cases rouges"],
	"tirelire": ["pièce", "pièces"], "voyageur": ["navette", "navettes"],
}


static func intro(nb_prix: int) -> String:
	if nb_prix <= 0:
		return "Aucun prix ce soir, place au podium"
	return Recit.typo("Un dernier prix à remettre : un Blink pour le gagnant" if nb_prix == 1 else "%d prix à remettre : un Blink pour chaque gagnant" % nb_prix)


static func numero(i: int, total: int) -> String:
	return "Blink filant" if total <= 1 else "Blink filant %d sur %d" % [i + 1, total]


## « 34 pièces », « 1 mini-jeu », « rang 1,7 ». Une catégorie inconnue garde son nombre seul.
static func valeur(categorie: String, v: float) -> String:
	if categorie == "regulier":
		return "rang %s" % nombre(v)
	if not UNITES.has(categorie):
		return nombre(v)
	return "%s\u00A0%s" % [nombre(v), (UNITES[categorie] as Array)[1 if absf(v) >= 2.0 else 0]]


## Un chiffre après la virgule au plus, et seulement s’il compte.
static func nombre(v: float) -> String:
	var r: float = snappedf(v, 0.1)
	return str(roundi(r)) if is_equal_approx(r, roundf(r)) else ("%.1f" % r).replace(".", ",")


static func egalite(nb: int, texte_valeur: String) -> String:
	return Recit.typo("%d ex æquo%s : un Blink chacun" % [nb, " à %s" % texte_valeur if texte_valeur != "" else ""])


## Pourquoi ce joueur gagne, mot pour mot comme `phraseGain` (`apps/server/src/moteur/fin-moteur.ts`). `devant` : ceux qui avaient mieux
## fait, mais qui ont déjà un Blink filant.
static func pourquoi(gagnant: String, libelle: String, devant: Array[String]) -> String:
	if devant.is_empty():
		return Recit.typo("%s gagne un Blink filant : %s." % [gagnant, libelle])
	var place: String = "deuxième" if devant.size() == 1 else "troisième" if devant.size() == 2 else "%de" % (devant.size() + 1)
	return Recit.typo("%s, %s, gagne le Blink filant «\u00A0%s\u00A0» : %s en %s déjà un." % [gagnant, place, libelle, " et ".join(PackedStringArray(devant)), "ont" if devant.size() > 1 else "a"])
