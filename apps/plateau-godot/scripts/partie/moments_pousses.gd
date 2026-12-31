class_name MomentsPousses
extends RefCounted
## Les Pousses : plantée au début d’un tour, la plus ancienne qui fane, et le péage payé en marchant. Coroutines appelées par
## `AnimateurPlateau` ; chacune dure ce que prévoit `rythme.json`.

const ARGENT: Color = Color("DCE3FF")
const SAUMON: Color = Color("FF6B4A")
## Une Pousse est petite : on s’approche pour la voir sortir de terre.
const ZOOM_PLANTER: float = 10.5


## Groupe : la Pousse plantée d’abord, puis l’éventuelle ancienne qui fane.
static func planter(a: AnimateurPlateau, evs: Array) -> void:
	var p: Plateau = a.plateau
	var duree: float = Rythme.duree("pousse_plantee")
	var plantee: Dictionary = {}
	var fanee: Dictionary = {}
	for e: Variant in evs:
		if Regroupement.type_de(e) == "pousse":
			if str((e as Dictionary).get("temps", "")) == "plantee":
				plantee = e
			else:
				fanee = e
	if not fanee.is_empty():
		p.faner_pousse(str(fanee.get("caseId", "")), true)
	if plantee.is_empty():
		var qui: String = str(fanee.get("joueurId", ""))
		a.dire(Recit.pousse_fanee(a._pseudo(qui)), qui)
		await a._attendre(duree)
		return
	var jid: String = str(plantee.get("joueurId", ""))
	var cid: String = str(plantee.get("caseId", ""))
	var pion: Pion = a._pion(jid)
	var phrase: String = Recit.pousse_plantee(a._pseudo(jid), prix(a), Pousses.grandissent(p.donnees))
	if not fanee.is_empty():
		phrase = Recit.typo("%s plante une Pousse : la plus ancienne fane." % a._pseudo(jid))
	a.dire(phrase, jid)
	Sons.jouer("objet_utilise")
	if pion == null or not p.donnees.a_case(cid):
		await a._attendre(duree)
		return
	if not p.camera.suit(pion):
		p.suivre_joueur(jid)
	p.camera.zoom(ZOOM_PLANTER, 44.0)
	pion.rebondir()
	await a._attendre(0.35)
	p.planter_pousse(cid, pion.couleur, true, Pousses.stade_neuf(p.donnees))
	EffetEtincelles.jaillir(p, place(p, cid) + Vector3(0, 0.3, 0), pion.couleur, 14)
	await a._attendre(duree - 0.35)
	if p.camera.suit(pion):
		p.camera.suivre(pion)    # reprend la distance de suivi


## Ce que coûte la Pousse qu’on vient de planter (doublé au Crépuscule, le serveur l’envoie).
static func prix(a: AnimateurPlateau) -> int:
	return a.etat.peage if a.etat != null else 0


static func place(p: Plateau, cid: String) -> Vector3:
	return p.pousses.place(cid) if p.pousses != null else p.donnees.position_case(cid)


## En marchant : le passant donne ses pièces à la Pousse, « +3 » s’affiche dessus aux couleurs de son propriétaire. Pas de
## silence après, la course reprend.
static func peage(a: AnimateurPlateau, evs: Array) -> void:
	var p: Plateau = a.plateau
	var ev: Dictionary = evs[0]
	var duree: float = Rythme.duree("pousse_peage")
	var jid: String = str(ev.get("joueurId", ""))
	var autre: String = str(ev.get("proprietaireId", ""))
	var montant: int = int(ev.get("montant", 0))
	var pion: Pion = a._pion(jid)
	a.dire(Recit.peage(a._pseudo(jid), a._pseudo(autre), montant), jid)
	for e: Variant in evs:
		if Regroupement.type_de(e) == "pieces":
			a._compter(e as Dictionary)
	p.interface.cartes.afficher(p.joueurs, p.actif_id)
	if pion == null or montant <= 0:
		Sons.jouer("case_rouge")
		await a._attendre(duree)
		return
	var racine: Vector3 = place(p, str(ev.get("caseId", "")))
	p.interface.etiquettes.bulle(jid, -montant, SAUMON, duree)
	p.interface.etiquettes.bulle_fixe("peage", racine + Vector3(0, 1.1, 0), montant, a._couleur(autre), duree, a._picto(autre))
	a._effet(EffetTrajet.lancer(p, pion.position + Vector3(0, 0.9, 0), racine + Vector3(0, 0.6, 0), mini(montant, 5), duree * 0.55, false, 1.1))
	pion.encaisser()
	Sons.jouer("achat_objet")
	await a._attendre(duree)
