class_name DemoParis
extends RefCounted
## Captures des paris sur le dé, avec les mêmes règles que le serveur (docs/superpowers/specs/2026-12-23-paris-sur-le-de.md) :
## `--fixe --joueurs=3 --actif=j2 --case=P10 --moment=paris`.
## `paris` : un joueur mise tout et perd, un autre allonge sa série ; `paris_tous` : tout le monde a parié, deux misent tout ;
## `paris_double` : deux dés, les paris comptent sur le premier.

const SERIE_DES: int = 3
const SERIE_BONUS: int = 3
const SUR_TRANCHE: int = 5
const CHIFFRE_FOIS: int = 5
const CITERNE_PLEINE: int = 40


## Un seul moment. Faux si ce n’en est pas un.
static func moment(demo: DemoPartie, lequel: String) -> bool:
	if lequel not in ["paris", "paris_tous", "paris_double"]:
		return false
	var autres: Array = demo.joueurs.filter(func(j: Dictionary) -> bool: return j["id"] != demo.actif)
	var bourses: Array = [14, 13, 22, 8, 31, 17, 104]
	var paris: Array = []
	for i: int in range(autres.size()):
		autres[i]["pieces"] = bourses[i % bourses.size()]
		var tout: bool = i == 0 or lequel == "paris_tous" and i == 3
		paris.append({"joueur": autres[i], "choix": ["petit", "grand", "sur", "5", "petit", "grand", "grand"][i % 7],
			"mise": int(autres[i]["pieces"]) if tout else 5, "serie": [0, 2, 1, 0, 4, 11, 3][i % 7]})
	demo.joueur(demo.actif)["pieces"] = 9
	demo.citerne = 10
	demo.etape = "choix"
	demo.publier_etat()
	await demo.attendre(3.5)    # les bourses remplies pour la démonstration ont fini de s’annoncer
	await lancer(demo, [5, 2] if lequel == "paris_double" else [5], paris)
	return true


## Le lancer du joueur actif, le règlement des paris, puis ses pas : mêmes lots que le serveur.
## `paris` : [{ joueur, choix, mise, serie }], `serie` avant ce dé.
static func lancer(demo: DemoPartie, valeurs: Array, paris: Array) -> void:
	var total: int = 0
	for v: int in valeurs:
		total += v
	var tout: Array = []
	for pari: Dictionary in paris:
		if int(pari["mise"]) >= int(pari["joueur"]["pieces"]) and int(pari["mise"]) >= SUR_TRANCHE:
			tout.append({"joueurId": pari["joueur"]["id"], "mise": pari["mise"]})
	demo.etape = "de"
	demo.pas_restants = total
	demo.publier_etat()
	await demo.lot([demo.ev("de", {"joueurId": demo.actif, "valeurs": valeurs, "total": total, "paris": {"tout": tout}})])
	var lot: Array = [regler(demo, int(valeurs[0]), paris)]
	var j: Dictionary = demo.joueur(demo.actif)
	for i: int in range(total):
		var suites: PackedStringArray = demo.d.suivants_ouverts(str(j["position"]), demo.navette)
		if suites.is_empty():
			break
		lot.append(demo.ev("pas", {"joueurId": j["id"], "de": j["position"], "vers": suites[0], "restants": total - i - 1}))
		j["position"] = suites[0]
	demo.etape = "deplacement"
	demo.pas_restants = 0
	demo.publier_etat()
	await demo.lot(lot)


static func regler(demo: DemoPartie, face: int, paris: Array) -> Dictionary:
	var resultats: Array = []
	for pari: Dictionary in paris:
		var j: Dictionary = pari["joueur"]
		var choix: String = pari["choix"]
		var mise: int = pari["mise"]
		var serie: int = pari["serie"]
		var gagne: bool = face >= 2 if choix == "sur" else (face <= 3 if choix == "petit" else (face >= 4 if choix == "grand" else face == int(choix)))
		var delta: int = -mise
		var bonus: int = 0
		if gagne:
			serie += 0 if choix == "sur" else 1
			bonus = SERIE_BONUS if choix != "sur" and serie >= SERIE_DES else 0
			delta = (floori(float(mise) / SUR_TRANCHE) if choix == "sur" else mise * (1 if choix in ["petit", "grand"] else CHIFFRE_FOIS)) + bonus
		else:
			serie = 0
			demo.citerne = mini(demo.citerne + mise, CITERNE_PLEINE)
		j["pieces"] = int(j["pieces"]) + delta
		resultats.append({"joueurId": j["id"], "delta": delta, "pieces": j["pieces"], "serie": serie, "bonus": bonus})
	return demo.ev("paris", {"resultats": resultats, "citerne": demo.citerne})
