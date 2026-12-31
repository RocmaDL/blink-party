class_name Recit
extends RefCounted
## Les phrases du récit : courtes, complètes, avec le nom du joueur et la cause, pour qu’une personne qui ne joue
## pas suive la partie. Deux formes : « Léa … » ou « Contexte : Léa … » (la carte vedette, qui porte déjà le nom,
## n’affiche que la suite). Fonctions pures (testées par `test_recit.gd`) : `noms` associe id et pseudo.
## Pas de pronom ni de participe accordé : le jeu ne connaît pas le genre des joueurs.

const NBSP: String = "\u00A0"
## Quartier -> [où l’on est, où l’on va].
const LIEUX: Dictionary = {
	"potager": ["au Potager", "vers le Potager"], "observatoire": ["à l’Observatoire", "vers l’Observatoire"],
	"port": ["au Port", "vers le Port"], "verger": ["au Verger", "vers le Verger"], "clairiere": ["à la Clairière", "vers la Clairière"],
	"grue": ["au quai de la Grue", "vers le quai de la Grue"], "lanternes": ["au quai des Lanternes", "vers le quai des Lanternes"],
	"caisses": ["au quai aux Caisses", "vers le quai aux Caisses"], "jetee": ["sur la Jetée", "vers la Jetée"],
}
## Côté ouvert par le Tournesol -> la route, telle qu’elle se dit.
const ROUTES_TOURNESOL: Dictionary = {"est": "la route de l’Observatoire", "ouest": "la route du Verger"}

static var _elision: RegEx = RegEx.create_from_string("\\bde (?=[AEIOUÀÂÉÈÊËÎÏÔÖÛÜŒÆ])")


## Espaces insécables avant la ponctuation double, et « d’Inès » : les textes du serveur n’ont pas toujours les unes, jamais l’autre.
static func typo(texte: String) -> String:
	var t: String = _elision.sub(texte, "d’", true).replace(" ×", NBSP + "×")
	for signe: String in [":", "?", "!", ";", "%"]:
		t = t.replace(" " + signe, NBSP + signe)
	return t


static func nom(noms: Dictionary, id: Variant) -> String:
	return str(noms.get(str(id), "Un joueur"))


## « de Léa », « d’Inès ».
static func de(pseudo: String) -> String:
	if pseudo != "" and "aeiouyàâäéèêëîïôöùûü".contains(pseudo.left(1).to_lower()):
		return "d’" + pseudo
	return "de " + pseudo


static func liste(noms_: Array) -> String:
	if noms_.is_empty():
		return ""
	if noms_.size() == 1:
		return str(noms_[0])
	return "%s et %s" % [", ".join(PackedStringArray(noms_.slice(0, -1))), str(noms_[-1])]


static func n_pieces(n: int) -> String:
	return "%d pièce%s" % [n, "s" if n > 1 else ""]


static func n_cases(n: int) -> String:
	return "%d case%s" % [n, "s" if n > 1 else ""]


static func _majuscule(t: String) -> String:
	return t.left(1).to_upper() + t.substr(1)


## Joueur dont parle la phrase, pour la carte vedette : celui qui la commence, ou qui suit « Contexte : ». Vide si
## elle parle de plusieurs joueurs (« Léa et Samir… ») ou de personne.
static func sujet(texte: String, noms: Dictionary) -> String:
	var debut: int = texte.find(NBSP + ": ")
	for depart: int in ([0, debut + 3] if debut >= 0 else [0]):
		var suite: String = texte.substr(depart)
		for id: Variant in noms.keys():
			var pseudo: String = str(noms[id])
			if suite.begins_with(pseudo + " ") and not suite.begins_with(pseudo + " et "):
				return str(id)
	return ""


# ---------------------------------------------------------------- tour et dé

static func tour(pseudo: String, suivant: String) -> String:
	return typo("%s joue, puis %s." % [pseudo, suivant if suivant != "" else "le mini-jeu"])


static func va_lancer(pseudo: String) -> String:
	return "%s va lancer le dé." % pseudo


## Règle de l’événement en cours, à la suite de « va lancer le dé. ». Vide s’il ne concerne pas ce joueur.
static func rappel_evenement(ev: Dictionary, id: String) -> String:
	var cibles: Variant = ev.get("joueurs", [])
	if str(ev.get("rappel", "")) == "" or (typeof(cibles) == TYPE_ARRAY and not (cibles as Array).is_empty() and not (cibles as Array).has(id)):
		return ""
	return typo(" %s : %s." % [ev.get("nom", ""), ev["rappel"]])


## Pendant un choix secret : où en sont les réponses.
static func choix_evenement(ev: Dictionary) -> String:
	var repondu: int = (ev.get("repondu", []) as Array).size()
	return typo("%s : %d réponse%s sur %d, sur les téléphones." % [ev.get("nom", ""), repondu, "s" if repondu > 1 else "", int(ev.get("attendus", 0))])


static func lance(pseudo: String, des: int = 1) -> String:
	return "%s lance %s." % [pseudo, ["le dé", "deux dés", "trois dés"][clampi(des, 1, 3) - 1]]


## Ceux qui misent toutes leurs pièces sur ce dé, pendant qu’il roule : « Tom mise tout : 14 pièces. », « Tom et Léa misent
## tout. », « 3 joueurs misent tout. ». Une phrase, deux lignes au plus. `tout` : [{ joueurId, mise }].
static func mise_tout(tout: Array[Dictionary], noms: Dictionary) -> String:
	if tout.is_empty():
		return ""
	if tout.size() == 1:
		return typo("%s mise tout : %s." % [nom(noms, tout[0].get("joueurId")), n_pieces(int(tout[0].get("mise", 0)))])
	if tout.size() > 2:
		return "%d joueurs misent tout." % tout.size()
	return "%s misent tout." % liste(tout.map(func(t: Dictionary) -> String: return nom(noms, t.get("joueurId"))))


## `arriere` : le joueur a pris un Demi-tour, son pion part à reculons.
static func resultat_de(pseudo: String, valeurs: Array, total: int, arriere: bool = false) -> String:
	var somme: int = 0
	var parts: PackedStringArray = PackedStringArray()
	for v: Variant in valeurs:
		somme += int(v)
		parts.append(str(int(v)))
	var obtenu: String = liste(Array(parts)) if not parts.is_empty() else str(total)
	if total < somme:
		return typo("%s fait %s, l’ancre freine : %s à parcourir." % [pseudo, obtenu, n_cases(total)])
	if valeurs.size() < 2:
		return "%s %s de %s." % [pseudo, "recule" if arriere else "avance", n_cases(total)]
	return typo("%s fait %s : %s à parcourir." % [pseudo, obtenu, n_cases(total)])


# ---------------------------------------------------------------- trajet

## Nom d’une route, comme sur le téléphone : ce qu’on trouve au bout. « route principale », « vers la Serre », « navette vers
## le Port ». Une seule source pour les deux écrans : `nomsRoutes`, dans les données du plateau (« P02>B1a »).
## Tant qu’une attraction n’est pas ouverte, aucune étiquette n’en parle : « autre chemin ».
static func route(d: DonneesPlateau, de_case: String, vers: String) -> String:
	var ecrit: String = str(d.noms_routes.get("%s>%s" % [de_case, vers], ""))
	if ecrit != "" and _nomme_une_attraction_fermee(ecrit, d):
		return AUTRE_CHEMIN
	if ecrit != "":
		return ecrit.left(1).to_lower() + ecrit.substr(1)
	var n: int = d.navette_du_lien(de_case, vers)
	if n != 0:
		return "navette " + _lieu(d.quai(n, "quaiArrivee"), 1)
	match d.aiguillage_du_lien(de_case, vers):
		"est":
			return LIEUX["observatoire"][1]
		"ouest":
			return LIEUX["verger"][1]
	return "route principale" if vers.begins_with("P") else "détour"


const AUTRE_CHEMIN: String = "autre chemin"


static func _nomme_une_attraction_fermee(texte: String, d: DonneesPlateau) -> bool:
	return Attractions.CASES.keys().any(func(id: String) -> bool:
		var type: String = str(Attractions.CASES[id])
		return texte.ends_with(str((ATTRACTIONS[id] as Array)[0])) and Evolution.type_visible(type, d.nouveautes, d) != type)


## « Navettes ouvertes au Potager et à l’Observatoire. », pour l’annonce du tour ; "" si aucun vaisseau n’est à quai.
## Des quartiers, pas des numéros : aucun numéro n’est écrit sur le plateau.
static func navettes_ouvertes(d: DonneesPlateau) -> String:
	var n: Array[int] = d.navettes_ouvertes.duplicate()
	n.sort()
	if n.is_empty():
		return ""
	if n.size() > 1 and n.size() == d.navettes.size():
		return "Toutes les navettes sont ouvertes."
	var lieux: Array = n.map(func(k: int) -> String: return _lieu(d.quai(k, "quaiDepart"), 0))
	return "%s %s." % ["Navette ouverte" if n.size() == 1 else "Navettes ouvertes", liste(lieux)]


## `forme` 0 : « au Port » ; 1 : « vers le Port ».
static func _lieu(quartier: String, forme: int) -> String:
	return str((LIEUX[quartier] as Array)[forme]) if LIEUX.has(quartier) else ["sur la planète", "de l’autre côté"][forme]


## « Léa suit la route principale, ou part vers la Serre ? »
static func choix_route(pseudo: String, d: DonneesPlateau, de_case: String, suites: PackedStringArray) -> String:
	var routes: PackedStringArray = PackedStringArray()
	for s: String in suites:
		routes.append(_prendre(route(d, de_case, s)))
	var fin: String = routes[-1] if not routes.is_empty() else ""
	return typo("%s %s, ou %s ?" % [pseudo, ", ".join(routes.slice(0, -1)), fin]) if routes.size() > 1 else typo("%s %s." % [pseudo, fin])


## Le verbe qui va avec le nom d’une route.
static func _prendre(r: String) -> String:
	if r.begins_with("vers "):
		return "part " + r
	if r == "route principale":
		return "suit la route principale"
	if r == AUTRE_CHEMIN:
		return "prend l’autre chemin"
	return ("prend le " if r == "détour" else "prend la ") + r


## La route prise. Pas de nombre de cases : le compteur au-dessus du pion le dit, et lui descend à chaque pas.
static func repart(pseudo: String, d: DonneesPlateau, de_case: String, vers: String) -> String:
	var n: int = d.navette_du_lien(de_case, vers)
	if n != 0:
		return "%s prend la navette %s." % [pseudo, _lieu(d.quai(n, "quaiArrivee"), 1)]
	return "%s %s." % [pseudo, _prendre(route(d, de_case, vers))]


## La destination dite par `repart` est derrière lui.
static func poursuit(pseudo: String) -> String:
	return "%s continue sa route." % pseudo


## Vrai quand la case `cid` est ce que la route `nom` promettait (« vers la Serre », « vers la jetée de la Pie », « navette vers le
## Port », « navette vers les Lanternes »).
static func au_bout(d: DonneesPlateau, nom: String, cid: String) -> bool:
	for id: String in Attractions.CASES:
		if nom.begins_with("vers la ") and nom.ends_with(" la " + str((ATTRACTIONS[id] as Array)[0])) and d.type_case(cid) == str(Attractions.CASES[id]):
			return true
	var lieu: String = _lieu(d.quartier(cid), 1)
	return nom.ends_with(lieu) or (nom.begins_with("navette ") and nom.ends_with(" " + lieu.get_slice(" ", lieu.get_slice_count(" ") - 1)))


# ---------------------------------------------------------------- Clairière : Tournesol, Citerne, Crépuscule

## La route ouverte de ce côté, telle qu’elle se dit : « la route de la Serre ». `d` : le plateau, dont les panneaux nomment les
## routes ; sans lui, celles de l’ancien. `defaut` si la route n’a pas de nom, ou si elle mène à une attraction encore fermée.
static func _route_du_tournesol(cote: String, d: DonneesPlateau, defaut: String) -> String:
	if d == null:
		return str(ROUTES_TOURNESOL.get(cote, defaut))
	var liens: Array = d.liens.filter(func(l: Dictionary) -> bool: return cote != "" and str(l.get("aiguillage", "")) == cote)
	if liens.is_empty():
		return defaut
	var bout: String = route(d, str(liens[0]["de"]), str(liens[0]["vers"]))
	if not bout.begins_with("vers "):
		return defaut
	bout = bout.trim_prefix("vers ")
	return "la route " + ("du " + bout.trim_prefix("le ") if bout.begins_with("le ") else "de " + bout)


## Au début d’un tour.
static func tournesol(cote: String, d: DonneesPlateau = null) -> String:
	return "Le Tournesol ouvre %s." % _route_du_tournesol(cote, d, "une route")


## À l’embranchement : une route est ouverte, l’autre se paie.
static func choix_tournesol(pseudo: String, prix: int) -> String:
	return typo("Tournesol : %s suit la route ouverte, ou paie %s pour l’autre ?" % [pseudo, n_pieces(prix)])


## Le prix se lit déjà deux fois, sur le pion et dans la colonne : la phrase reste courte, sa carte ne couvre pas la case du bas.
static func tournesol_paye(pseudo: String, cote: String, d: DonneesPlateau = null) -> String:
	return typo("Tournesol : %s ouvre %s." % [pseudo, _route_du_tournesol(cote, d, "l’autre route")])


## Le joueur ne peut pas payer : le pion suit la route ouverte sans s’arrêter.
static func tournesol_suivi(pseudo: String, cote: String, d: DonneesPlateau = null) -> String:
	return typo("Tournesol : %s suit %s." % [pseudo, _route_du_tournesol(cote, d, "la route ouverte")])


static func citerne_videe(pseudo: String, montant: int) -> String:
	return typo("Citerne : %s ramasse tout et gagne %s !" % [pseudo, n_pieces(montant)])


static func crepuscule(tours: int) -> String:
	return typo("Crépuscule : tout compte double jusqu’à la fin.") if tours <= 0 \
			else typo("Crépuscule : tout compte double pendant %s." % ("le dernier tour" if tours == 1 else "les %d derniers tours" % tours))


# ---------------------------------------------------------------- attractions

## Attraction -> [nom, où l’on arrive].
const ATTRACTIONS: Dictionary = {
	"serre": ["Serre", "à la Serre"], "lunette": ["Lunette", "à la Lunette"], "pie": ["Pie", "chez la Pie"], "cueillette": ["Cueillette", "à la Cueillette"],
}


static func attraction(pseudo: String, id: String) -> String:
	return "%s arrive %s." % [pseudo, (ATTRACTIONS.get(id, ["", "à une attraction"]) as Array)[1]]


## Où l’on peut entrer, étape « halte » : le joueur dit oui ou non sur son téléphone, rien ne bouge en attendant.
static func halte(pseudo: String, h: Dictionary) -> String:
	var lieu: String = str(h.get("lieu", ""))
	if lieu == "boutique":
		return "%s peut entrer à la boutique." % pseudo
	if ATTRACTIONS.has(lieu):
		return "%s peut entrer %s." % [pseudo, (ATTRACTIONS[lieu] as Array)[1]]
	return choisit(pseudo)


## Ligne calme qui remplace les comptes à rebours : personne n’est pressé.
static func choisit(pseudo: String) -> String:
	return "%s choisit…" % pseudo


## Gros plan sur le Blink : il est à portée, le joueur dit s’il l’achète.
static func blink_propose(pseudo: String, prix: int) -> String:
	return typo("Blink à %s : %s achète ?" % [n_pieces(prix), pseudo])


## Arrêté pile sur une attraction ou devant la boutique sans pouvoir rien y prendre (trop pauvre, sac plein, plus de stock).
static func rien_a_portee(pseudo: String, type_case: String) -> String:
	var id: Variant = Attractions.CASES.find_key(type_case)
	return typo("%s : %s n’a rien à sa portée." % ["La boutique" if id == null else str((ATTRACTIONS[id] as Array)[0]), pseudo])


## Pendant que le joueur choisit sur son téléphone.
static func choix_attraction(pseudo: String, id: String, panier: int = 0) -> String:
	match id:
		"serre":
			return typo("Serre : %s prend une Graine, ou passe son chemin ?" % pseudo)
		"lunette":
			return typo("Lunette : %s choisit où envoyer le Blink." % pseudo)
		"pie":
			return typo("Pie : %s choisit chez qui l’envoyer." % pseudo)
		"cueillette":
			return typo("Cueillette : %s %s ?" % [pseudo, "tente sa chance" if panier <= 0 else "cueille encore, ou garde ses %s" % n_pieces(panier)])
	return "%s choisit sur son téléphone." % pseudo


static func graine(pseudo: String, prix: int) -> String:
	return typo("Serre : %s achète une Graine pour %s." % [pseudo, n_pieces(prix)])


static func lunette(pseudo: String, prix: int, quartier: String) -> String:
	return typo("Lunette : %s paie %s et envoie le Blink %s." % [pseudo, n_pieces(prix), str(LIEUX[quartier][0]) if LIEUX.has(quartier) else "ailleurs"])


static func pie(voleur: String, victime: String, montant: int) -> String:
	if montant <= 0:
		return typo("Pie : %s n’a aucune pièce à chiper, %s repart sans rien." % [victime, voleur])
	return typo("Pie : %s fait chiper %s à %s." % [voleur, n_pieces(montant), victime])


static func pie_blink(voleur: String, prix: int) -> String:
	return typo("Pie : %s paie %s pour chiper un Blink !" % [voleur, n_pieces(prix)])


## Une pomme de la Cueillette ; `panier` : ce qu’il vaut maintenant.
static func pomme(pseudo: String, bonne: bool, panier: int) -> String:
	return typo("Cueillette : %s cueille une bonne pomme, panier à %s." % [pseudo, n_pieces(panier)]) if bonne \
			else typo("Cueillette : %s tombe sur la pomme véreuse !" % pseudo)


static func fin_cueillette(pseudo: String, panier: int, bonne: bool) -> String:
	return typo("Cueillette : %s garde son panier et gagne %s." % [pseudo, n_pieces(panier)]) if bonne and panier > 0 \
			else typo("Cueillette : %s perd tout son panier." % pseudo)


# ---------------------------------------------------------------- Pousses et duel

## `grandit` : son péage montera aux tours suivants.
static func pousse_plantee(pseudo: String, peage: int, grandit: bool = false) -> String:
	if peage <= 0:
		return "%s plante une Pousse." % pseudo
	if grandit:
		return typo("%s plante une Pousse : %s pour passer dessus, et elle va grandir." % [pseudo, n_pieces(peage)])
	return typo("%s plante une Pousse : passer dessus coûtera %s aux autres." % [pseudo, n_pieces(peage)])


static func pousse_fanee(pseudo: String) -> String:
	return "La plus ancienne Pousse %s fane." % de(pseudo)


static func peage(passant: String, proprietaire: String, montant: int) -> String:
	if montant <= 0:
		return typo("Pousse %s : %s n’a aucune pièce à donner." % [de(proprietaire), passant])
	return typo("Pousse %s : %s donne %s." % [de(proprietaire), passant, n_pieces(montant)])


static func duel(attaquant: String, defenseur: String, mise: int) -> String:
	return typo("Duel : %s défie %s, le plus grand dé gagne %s." % [attaquant, defenseur, n_pieces(mise)])


## Qui a déjà lancé son dé, sans dire combien.
static func duel_attente(attaquant: String, defenseur: String, ont_lance: Array) -> String:
	if ont_lance.is_empty():
		return typo("Duel : %s et %s lancent leur dé." % [attaquant, defenseur])
	if ont_lance.size() == 1:
		return typo("Duel : on attend le dé %s." % de(defenseur if ont_lance.has(attaquant) else attaquant))
	return typo("Duel : les deux dés sont prêts.")


## `gagnant` et `perdant` : pseudos, vides en cas d’égalité.
static func duel_resultat(gagnant: String, perdant: String, plus: int, moins: int, montant: int) -> String:
	if gagnant == "":
		return typo("Duel : égalité à %d, personne ne paie." % plus)
	if montant <= 0:
		return typo("Duel : %s gagne %d à %d, %s n’a aucune pièce à donner." % [gagnant, plus, moins, perdant])
	return typo("Duel : %s gagne %d à %d et prend %s à %s." % [gagnant, plus, moins, n_pieces(montant), perdant])


## Après une halte (Station, Blink) sans embranchement.
static func reprend(pseudo: String) -> String:
	return "%s repart." % pseudo


static func rien_a_perdre(pseudo: String) -> String:
	return typo("Case rouge : %s n’a aucune pièce à perdre." % pseudo)


static func deplacement_force(groupe: Array, noms: Dictionary, d: DonneesPlateau) -> String:
	if groupe.size() >= 2:
		return "%s et %s changent de place." % [nom(noms, (groupe[0] as Dictionary).get("joueurId")), nom(noms, (groupe[1] as Dictionary).get("joueurId"))]
	var ev: Dictionary = groupe[0]
	var chemin: Array = ev.get("chemin", [])
	var fin: String = str(chemin[-1]) if not chemin.is_empty() else ""
	var debut: String = str(chemin[0]) if not chemin.is_empty() else ""
	if d.a_case(fin) and (not d.a_case(debut) or d.quartier(debut) != d.quartier(fin)) and LIEUX.has(d.quartier(fin)):
		return "%s se retrouve %s." % [nom(noms, ev.get("joueurId")), LIEUX[d.quartier(fin)][0]]
	return "%s change de case." % nom(noms, ev.get("joueurId"))


# ---------------------------------------------------------------- Blink

static func blink_trop_cher(pseudo: String, prix: int, manque: int) -> String:
	var bourse: int = prix - manque
	return typo("Blink à %s : %s %s." % [n_pieces(prix), pseudo, "n’a aucune pièce" if bourse <= 0 else "n’en a que %d" % bourse])


static func achat_blink(pseudo: String, prix: int) -> String:
	return typo("%s achète le Blink pour %s !" % [pseudo, n_pieces(prix)])


static func blink_chipe(voleur: String, victime: String) -> String:
	return typo("%s chipe un Blink à %s !" % [voleur, victime])


## `nouveau` : le précédent vient d’être acheté, celui-ci est un autre (l’acheteur garde le sien).
static func blink_deplace(d: DonneesPlateau, vers: String, nouveau: bool = false) -> String:
	if nouveau:
		return "Un nouveau Blink apparaît %s." % (str(LIEUX[d.quartier(vers)][0]) if d.a_case(vers) and LIEUX.has(d.quartier(vers)) else "ailleurs")
	if d.a_case(vers) and LIEUX.has(d.quartier(vers)):
		return "Le Blink s’envole %s." % LIEUX[d.quartier(vers)][1]
	return "Le Blink s’envole ailleurs."


static func blink_en_place(d: DonneesPlateau, case_blink: String, prix: int) -> String:
	var lieu: String = str(LIEUX[d.quartier(case_blink)][0]) if d.a_case(case_blink) and LIEUX.has(d.quartier(case_blink)) else "sur le plateau"
	if prix <= 0:
		return "Le Blink est %s." % lieu
	return typo("Le Blink est %s : %s le premier." % [lieu, n_pieces(prix)])


# ---------------------------------------------------------------- pièces et objets

## Raisons qui sont un prix payé, pas une perte.
const PRIX_PAYES: PackedStringArray = ["Grand Tournesol", "Serre", "Lunette", "Pie"]


## Phrase d’un groupe d’événements `pieces` de même raison (un gain, une perte, un transfert, tout le monde…).
## `double` : au Crépuscule, les cases bleues et rouges comptent deux fois.
static func pieces(groupe: Array, noms: Dictionary, double: bool = false) -> String:
	var gains: Array[Dictionary] = []
	var pertes: Array[Dictionary] = []
	for e: Variant in groupe:
		var ev: Dictionary = e
		if Regroupement.type_de(ev) != "pieces":
			continue
		if int(ev.get("delta", 0)) >= 0:
			gains.append(ev)
		else:
			pertes.append(ev)
	if gains.is_empty() and pertes.is_empty():
		return ""
	var premier: Dictionary = gains[0] if pertes.is_empty() else pertes[0]
	var r: String = Regroupement.famille(Regroupement.raison(premier))
	var titre: String = _majuscule(r) if r != "" else "Pièces"
	var a: String = nom(noms, premier.get("joueurId"))
	var n: int = absi(int(premier.get("delta", 0)))
	match r:
		"mini-jeu":
			return typo("Mini-jeu : %s gagne %s." % [a, n_pieces(n)]) if gains.size() == 1 else typo("Mini-jeu : chacun gagne des pièces, %s en tête avec %d." % [a, n])
		"mini-jeu annulé":
			return typo("Mini-jeu annulé : chacun gagne %s." % n_pieces(n))
		"prime de rattrapage":
			return typo("Rattrapage : %s gagne %s de plus." % [liste(_noms(gains, noms)), n_pieces(n)]).replace("gagne ", "gagne " if gains.size() == 1 else "gagnent ")
		"peau de banane":
			return "%s glisse sur une peau de banane et perd %s." % [a, n_pieces(n)]
		"lot de consolation":
			return typo("Aucun Blink à chiper : %s gagne %s." % [a, n_pieces(n)])
		"cadeau (inventaire plein)", "colis (inventaire plein)", "objet gratuit (inventaire plein)":
			return typo("Sac plein : %s reçoit %s à la place." % [a, n_pieces(n)])
		"objet gratuit refusé":
			return "%s refuse l’objet et reçoit %s." % [a, n_pieces(n)]
		"citrouille géante":
			var parts: PackedStringArray = _par_montant(gains, noms, gains.size() == noms.size())
			if gains.size() == noms.size() and parts.size() == 2:    # un seul a osé : court, pour que la carte ne couvre pas une case
				return typo("Citrouille géante : %s, les autres %d." % [parts[0], gains.map(func(e: Dictionary) -> int: return int(e.get("delta", 0))).min()])
			return typo("Citrouille géante : %s." % " ; ".join(parts))
		"grand arrosage":
			return typo("Grand arrosage : %s." % " ; ".join(_par_montant(pertes, noms) + _par_montant(gains, noms, not pertes.is_empty())))
		"case bleue", "case rouge":
			titre += " ×2" if double else ""
		"échange de pièces":
			titre = "Échange"
	if not gains.is_empty() and not pertes.is_empty():
		var b: String = nom(noms, gains[0].get("joueurId"))
		if r == "main baladeuse":
			return typo("Main baladeuse : %s chipe %s à %s." % [b, n_pieces(n), a])
		if pertes.size() == 1 and gains.size() == 1:
			return typo("%s : %s donne %s à %s." % [titre, a, n_pieces(n), b])
		if _un_seul(gains):
			return typo("%s : %s reçoit %s des autres joueurs." % [titre, b, n_pieces(_total(gains))])
		if _un_seul(pertes):
			return typo("%s : %s offre %s à %d joueurs." % [titre, a, n_pieces(absi(int(gains[0].get("delta", 0)))), gains.size()])
	if gains.is_empty() and pertes.size() == 1 and PRIX_PAYES.has(r):
		return typo("%s : %s paie %s." % [titre, a, n_pieces(n)])
	var cote: Array[Dictionary] = gains if pertes.is_empty() else pertes
	if cote.any(func(e: Dictionary) -> bool: return e.get("delta") != cote[0].get("delta")) and not _un_seul(cote):    # l’impôt, la bombe : chacun sa part
		return typo("%s : %s." % [titre, " ; ".join(_par_montant(cote, noms))])
	var qui: Array = _noms(cote, noms)
	var verbe: String = ("gagne" if pertes.is_empty() else "perd") if qui.size() == 1 else ("gagnent" if pertes.is_empty() else "perdent")
	return typo("%s : %s %s %s." % [titre, liste(qui), verbe, n_pieces(n)])


## « Léa et Tom perdent 5 pièces », une proposition par montant. `autres` : « les autres gagnent 2 pièces », dits en dernier. Au-delà de
## trois noms on compte (« 6 joueurs »), et tous ensemble c’est « chacun » : la colonne des scores montre déjà qui.
static func _par_montant(evs: Array[Dictionary], noms: Dictionary, autres: bool = false) -> PackedStringArray:
	var groupes: Dictionary = {}
	for e: Dictionary in evs:
		var liste_: Array[Dictionary] = groupes.get_or_add(int(e.get("delta", 0)), [] as Array[Dictionary])
		liste_.append(e)
	var res: PackedStringArray = PackedStringArray()
	var montants: Array = groupes.keys()
	if autres:
		montants.sort_custom(func(a: int, b: int) -> bool: return (groupes[a] as Array).size() < (groupes[b] as Array).size())
	for delta: int in montants:
		var qui: Array = _noms(groupes[delta], noms)
		if qui.size() > 2 and qui.size() == noms.size():
			res.append("chacun %s %s" % ["gagne" if delta >= 0 else "perd", n_pieces(absi(delta))])
			continue
		var verbe: String = "gagne" if delta >= 0 else "perd"
		var pluriel: String = "nt" if delta >= 0 else "ent"
		res.append("%s %s%s %s" % ["les autres" if autres and qui.size() > 1 else ("%d joueurs" % qui.size() if qui.size() > 3 else liste(qui)), verbe, pluriel if qui.size() > 1 else "", n_pieces(absi(delta))])
	return res


static func _noms(evs: Array[Dictionary], noms: Dictionary) -> Array:
	var res: Array = []
	for e: Dictionary in evs:
		var n: String = nom(noms, e.get("joueurId"))
		if not res.has(n):
			res.append(n)
	return res


static func _un_seul(evs: Array[Dictionary]) -> bool:
	for e: Dictionary in evs:
		if e.get("joueurId") != evs[0].get("joueurId"):
			return false
	return true


static func _total(evs: Array[Dictionary]) -> int:
	var t: int = 0
	for e: Dictionary in evs:
		t += absi(int(e.get("delta", 0)))
	return t


## Achats à la boutique réglés d’un coup : « La boutique : Léa achète 2 objets pour 24 pièces. »
static func achats(groupe: Array, noms: Dictionary) -> String:
	var objets: int = 0
	var total: int = 0
	for e: Variant in groupe:
		var ev: Dictionary = e
		if Regroupement.type_de(ev) == "pieces":
			total += absi(int(ev.get("delta", 0)))
		elif Regroupement.type_de(ev) == "objet_gagne":
			objets += 1
	var qui: String = nom(noms, (groupe[0] as Dictionary).get("joueurId"))
	return typo("La boutique : %s achète %s pour %s." % [qui, "un objet" if objets < 2 else "%d objets" % objets, n_pieces(total)])


static func chaos(pseudo: String, libelle: String) -> String:
	if libelle == "":
		return typo("Case Chaos : %s déclenche une surprise." % pseudo)
	return typo("Case Chaos : %s déclenche «%s%s%s»." % [pseudo, NBSP, libelle, NBSP])


## `plafond` : au plus tant de pièces changent de main (0 : le serveur ne le dit pas).
static func echange(a: String, b: String, plafond: int = 0) -> String:
	if plafond <= 0:
		return "%s et %s échangent toutes leurs pièces." % [a, b]
	return typo("%s et %s échangent leurs pièces, %d au plus." % [a, b, plafond])


static func objet_gagne(pseudo: String, source: String) -> String:
	var titre: String = {"cadeau": "Case cadeau", "chaos": "Colis", "mini_jeu": "Mini-jeu", "station": "La boutique", "serre": "Serre", "evenement": "Événement"}.get(source, "Surprise")
	return typo("%s : %s reçoit un objet." % [titre, pseudo])


## Un ou plusieurs joueurs en rattrapage, annoncés d’une seule phrase. « En boutique » à plusieurs : trois longs pseudos tiennent en deux lignes.
static func rattrapage(groupe: Array, noms: Dictionary) -> String:
	var premier: String = str((groupe[0] as Dictionary).get("description", "Rattrapage"))
	if groupe.size() == 1 or not premier.contains(" est en rattrapage"):
		return typo(premier)
	var qui: Array = []
	for e: Variant in groupe:
		qui.append(nom(noms, (e as Dictionary).get("joueurId")))
	var gain: String = premier.substr(premier.find(" est en rattrapage") + " est en rattrapage".length())
	return typo(liste(qui) + " sont en rattrapage" + gain.replace("à la boutique", "en boutique"))
