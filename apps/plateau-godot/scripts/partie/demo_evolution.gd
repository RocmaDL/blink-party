class_name DemoEvolution
extends RefCounted
## Les paliers de la partie dans la démonstration (voir `Evolution`) : mêmes titres et mêmes phrases que le serveur
## (`apps/server/src/moteur/evolution-moteur.ts`). Coupée par défaut (`DemoPartie.evolue`) : les captures ont tout ouvert.

const TEXTES: Dictionary = {
	"rouges": ["Les cases rouges", "Elles te prennent des pièces."],
	"paris": ["Les paris", "Devine le dé des autres sur ton téléphone."],
	"navettes": ["Les navettes", "Un raccourci pour changer de quartier."],
	"boutique": ["La boutique", "Achète des objets, et joue-les avant ton dé."],
	"chaos": ["Les cases Chaos", "Personne ne sait ce qui va tomber."],
	"attractions": ["De nouveaux lieux", "Un par quartier. Et sur une case occupée, c’est le duel."],
	"final": ["La nuit tombe", "Tout compte double. La boutique sort ses meilleurs objets."],
}
const DUREE_MS: int = 6500


## Paliers ouverts en ce moment ; null : tout est ouvert.
static func ouvertes(demo: DemoPartie) -> Variant:
	return Evolution.ouvertes_au(demo.tour, demo.tours_total) if demo.evolue else null


static func evenement(demo: DemoPartie, id: String) -> Dictionary:
	var cases: Array = []
	if id == "navettes":
		for n: Dictionary in demo.d.navettes:
			for cid: String in [str(n["de"]), str(n["vers"])]:
				if not cases.has(cid):
					cases.append(cid)
	else:
		cases = Array(demo.d.ordre_ids).filter(func(c: String) -> bool: return str(Evolution.OUVERTURE.get(demo.d.type_case(c), "")) == id)
	return demo.ev("nouveaute", {"nouveaute": id, "titre": TEXTES[id][0], "texte": TEXTES[id][1], "cases": cases, "dureeMs": DUREE_MS})


## Annonce du tour : les nouveautés qui s’ouvrent, l’une après l’autre.
static func annoncer(demo: DemoPartie) -> void:
	if not demo.evolue:
		return
	for id: String in Evolution.du_tour(demo.tour, demo.tours_total):
		await demo.lot([evenement(demo, id)])


## Capture d’une seule annonce (`--moment=nouveaute:chaos`) : la partie saute au tour où elle s’ouvre.
static func moment(demo: DemoPartie, id: String) -> void:
	demo.evolue = true
	demo.tour = Evolution.tour_nouveaute(id, demo.tours_total) - 1
	demo.publier_etat()
	await demo.attendre(1.5)
	demo.tour += 1
	await demo.lot([evenement(demo, id)])
	demo.publier_etat()
