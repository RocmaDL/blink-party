class_name DemoEvolution
extends RefCounted
## Les paliers de la partie dans la démonstration (voir `Evolution`) : mêmes titres et mêmes phrases que le serveur
## (`apps/server/src/moteur/evolution-moteur.ts`). Coupée par défaut (`DemoPartie.evolue`) : les captures ont tout ouvert.

const TEXTES: Dictionary = {
	"rouges": ["Les cases rouges", "Elles te prennent des pièces."],
	"paris": ["Les paris", "Devine le dé des autres sur ton téléphone."],
	"navettes": ["Les navettes", "Un raccourci pour changer de quartier."],
	"boutique": ["La boutique", "Achète des objets, et joue-les avant ton dé."],
	"jardin": ["La Cueillette", "Cueille des pommes au Verger. Et paie le Grand Tournesol pour changer de route."],
	"chaos": ["Les cases Chaos", "Personne ne sait ce qui va tomber."],
	"attractions": ["De nouveaux lieux", "Un par quartier. Et sur une case occupée, c’est le duel."],
	"pie": ["La Pie", "Elle chipe des pièces pour toi. Et sur une case occupée, c’est le duel."],
	"final": ["La nuit tombe", "Tout compte double. La boutique sort ses meilleurs objets."],
}
const DUREE_MS: int = 6500
## La Serre du Potager est ouverte dès le premier tour : une astuce la présente (`notion.pousse`, outils/voix/repliques.json).
const SERRE: String = "La Serre vend des Graines. Plantes-en une : plus la Pousse grandit, plus on te paie pour passer."


## Paliers ouverts en ce moment ; null : tout est ouvert.
static func ouvertes(demo: DemoPartie) -> Variant:
	return Evolution.ouvertes_au(demo.tour, demo.tours_total, demo.d) if demo.evolue else null


static func evenement(demo: DemoPartie, id: String) -> Dictionary:
	var cases: Array = []
	if id == "navettes":
		for n: Dictionary in demo.d.navettes:
			for cid: String in [str(n["de"]), str(n["vers"])]:
				if not cases.has(cid):
					cases.append(cid)
	else:
		cases = Array(demo.d.ordre_ids).filter(func(c: String) -> bool: return Evolution.ouverture_de(demo.d.type_case(c), demo.d) == id)
	return demo.ev("nouveaute", {"nouveaute": id, "titre": TEXTES[id][0], "texte": TEXTES[id][1], "cases": cases, "dureeMs": DUREE_MS})


## Annonce du tour : les nouveautés qui s’ouvrent, l’une après l’autre.
static func annoncer(demo: DemoPartie) -> void:
	if not demo.evolue:
		return
	if demo.tour == 1 and Pousses.grandissent(demo.d):
		await demo.lot([_serre(demo)])
	for id: String in Evolution.du_tour(demo.tour, demo.tours_total, demo.d):
		await demo.lot([evenement(demo, id)])


static func _serre(demo: DemoPartie) -> Dictionary:
	return demo.ev("notion", {"notion": "pousse", "texte": SERRE, "premiere": true, "dureeMs": 7000})


## Capture d’une seule annonce (`--moment=nouveaute:chaos`) : la partie saute au tour où elle s’ouvre. `nouveaute:serre` : l’astuce
## du premier tour.
static func moment(demo: DemoPartie, id: String) -> void:
	if id == "serre" and Pousses.grandissent(demo.d):
		demo.tour = 1
		demo.evolue = true
		demo.phase = "annonce_tour"
		demo.actif = ""
		demo.etape = ""
		demo.publier_etat()
		await demo.attendre(1.5)
		await demo.lot([_serre(demo)])
		return
	if not demo.d.ouverture.has(id):
		push_warning("%s n’annonce pas « %s »" % [demo.d.nom, id])
		return
	demo.evolue = true
	demo.tour = Evolution.tour_nouveaute(id, demo.tours_total, demo.d) - 1
	demo.publier_etat()
	await demo.attendre(1.5)
	demo.tour += 1
	await demo.lot([evenement(demo, id)])
	demo.publier_etat()
