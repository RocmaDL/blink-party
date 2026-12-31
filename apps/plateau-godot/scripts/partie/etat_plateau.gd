class_name EtatPlateau
extends RefCounted
## Modèle de l’état public du serveur (`EtatPublic`) tel que la télé le voit. `appliquer`
## recale tout d’un coup, sans animation : positions des pions, Blink, navette ouverte,
## compteurs des cartes, joueur actif. Utilisé au chargement, après un rechargement de la
## page télé et quand une file d’événements vient de se vider.

signal recale
signal joueurs_changes

var joueurs: Dictionary = {}        # id -> {id, pseudo, astre, couleur, pieces, blinks, position, connecte}
var ordre_ids: PackedStringArray = PackedStringArray()   # ordre de passage ([] avant le dé d’ordre)
var ids: PackedStringArray = PackedStringArray()         # ordre d’arrivée dans l’état
var tour: int = 1
var tours_total: int = 8
var phase: String = ""
## Phase du dernier état reçu, à jour même quand l’application de l’état attend la fin de la file d’événements.
var phase_recue: String = ""
## Étape de l’introduction (« regles », « prets », « visite »), vide hors de cette phase.
var introduction_etape: String = ""
var etape: String = ""
var actif_id: String = ""
var capitaine_id: String = ""
var pas_restants: int = -1
var navette_ouverte: int = 0
var case_blink: String = ""
var prix_blink: int = 0
var pieges: Array = []
## Offre de la Station (`EtatPublic.station`) pendant l’étape « station », sinon vide ; heure du serveur (ms) à l’envoi.
var station: Dictionary = {}
var maintenant: float = 0.0
## Fin de la phase minutée (heure du serveur, ms), négative si elle n’a pas de fin. `en_pause` : l’heure du jeu est arrêtée.
var phase_fin_a: float = -1.0
var en_pause: bool = false
## Événement du plateau en cours ou annoncé (`EtatPublic.evenement`), vide sinon.
var evenement: Dictionary = {}
## Grand Tournesol : route ouverte à la sortie de la Clairière (« est » ou « ouest », vide si le serveur est plus ancien) et
## prix pour le tourner.
var tournesol: String = ""
var tournesol_prix: int = 0
## Pièces dans la Citerne ; −1 : le serveur n’en parle pas.
var citerne: int = -1
## Pousses plantées : [{ caseId, joueurId, stade, peage }], et ce que coûterait une Pousse plantée maintenant.
var pousses: Array = []
var peage: int = 0
## Derniers tours : tout compte double.
var crepuscule: bool = false
## Halte à une attraction (`EtatPublic.attraction`) et duel de dés (`EtatPublic.duel`) en cours, vides sinon.
var attraction: Dictionary = {}
var duel: Dictionary = {}
## Paliers ouverts (`plateau.nouveautes`, voir `Evolution`) ; null : le serveur n’en parle pas, tout est ouvert.
var nouveautes: Variant = null
## Joueurs dont la table attend la réponse. Aucun compte à rebours : une ligne calme le dit.
var attendus: PackedStringArray = PackedStringArray()
## Étape « halte » : { joueurId, lieu, nom, caseId }. Étape « blink » : { joueurId, prix }. Vides sinon.
var halte: Dictionary = {}
var blink_propose: Dictionary = {}
## Roue des mini-jeux (`EtatPublic.roueMiniJeu`) pendant « transition_mini_jeu », sinon vide, et le numéro du mini-jeu qui vient.
var roue: Dictionary = {}
var numero_clin: int = 1
## Classement final (`EtatPublic.fin`) aux phases « bonus_fin » et « podium », sinon vide.
var fin: Dictionary = {}
## La soirée a un album : Next pose sa carte à droite du podium.
var album: bool = false
var recu: bool = false
var nb_appliques: int = 0


func appliquer(etat: Dictionary) -> void:
	recu = true
	nb_appliques += 1
	phase = str(etat.get("phase", phase))
	introduction_etape = str(_dictionnaire(etat.get("introduction")).get("etape", ""))
	tour = int(etat.get("tour", tour))
	var regl: Variant = etat.get("reglages", {})
	if typeof(regl) == TYPE_DICTIONARY:
		tours_total = int((regl as Dictionary).get("toursTotal", tours_total))
	var actif: Variant = etat.get("joueurActifId", null)
	actif_id = str(actif) if actif != null else ""
	var capitaine: Variant = etat.get("capitaineId", null)
	capitaine_id = str(capitaine) if capitaine != null else ""
	var e: Variant = etat.get("etape", null)
	etape = str(e) if e != null else ""
	var pr: Variant = etat.get("pasRestants", null)
	pas_restants = int(pr) if pr != null else -1
	lire_ordre(etat)
	var pl: Variant = etat.get("plateau", {})
	if typeof(pl) == TYPE_DICTIONARY:
		navette_ouverte = int((pl as Dictionary).get("navetteOuverte", navette_ouverte))
		case_blink = str((pl as Dictionary).get("caseBlink", case_blink))
		prix_blink = int((pl as Dictionary).get("prixBlink", prix_blink))
		_lire_clairiere(pl as Dictionary)
		var paliers: Variant = (pl as Dictionary).get("nouveautes")
		nouveautes = (paliers as Array).map(func(n: Variant) -> String: return str(n)) if typeof(paliers) == TYPE_ARRAY else null
	attendus = PackedStringArray()
	var qui: Variant = _dictionnaire(etat.get("attente")).get("joueurs")
	if typeof(qui) == TYPE_ARRAY:
		for x: Variant in qui:
			attendus.append(str(x))
	halte = _dictionnaire(etat.get("halte"))
	blink_propose = _dictionnaire(etat.get("blinkPropose"))
	attraction = _dictionnaire(etat.get("attraction"))
	duel = _dictionnaire(etat.get("duel"))
	var pg: Variant = etat.get("pieges", [])
	pieges = pg if typeof(pg) == TYPE_ARRAY else []
	var st: Variant = etat.get("station", null)
	station = st if typeof(st) == TYPE_DICTIONARY else {}
	maintenant = float(etat.get("maintenantServeur", 0.0))
	var fin_a: Variant = etat.get("phaseFinA", null)
	phase_fin_a = float(fin_a) if fin_a != null else -1.0
	en_pause = etat.get("pause", null) != null
	var evt: Variant = etat.get("evenement", null)
	evenement = evt if typeof(evt) == TYPE_DICTIONARY else {}
	roue = _dictionnaire(etat.get("roueMiniJeu"))
	var clin: Variant = etat.get("numeroClin", null)
	numero_clin = int(clin) if clin != null else 1
	var f: Variant = etat.get("fin", null)
	fin = f if typeof(f) == TYPE_DICTIONARY else {}
	album = etat.get("souvenirs", null) != null
	var liste: Variant = etat.get("joueurs", [])
	if typeof(liste) == TYPE_ARRAY:
		var nouveaux: Dictionary = {}
		var nouveaux_ids: PackedStringArray = PackedStringArray()
		for j: Variant in liste:
			if typeof(j) != TYPE_DICTIONARY:
				continue
			var jd: Dictionary = j
			var jid: String = str(jd.get("id", ""))
			nouveaux_ids.append(jid)
			var pos: Variant = jd.get("position", null)
			nouveaux[jid] = {
				"id": jid, "pseudo": str(jd.get("pseudo", "?")), "astre": str(jd.get("astre", "anneau")),
				"couleur": str(jd.get("couleur", "tomate")), "pieces": int(jd.get("pieces", 0)),
				"blinks": int(jd.get("blinks", 0)), "position": str(pos) if pos != null else "",
				"connecte": bool(jd.get("connecte", true)),
				"prison": typeof(jd.get("effets")) == TYPE_ARRAY and (jd["effets"] as Array).has("prison"),
				"prix_blink": int(jd.get("prixBlink", prix_blink)),
				"arriere": bool(_dictionnaire(jd.get("prochainDe")).get("arriere", false)),    # Demi-tour, ce tour-ci
			}
		var change: bool = nouveaux_ids != ids
		joueurs = nouveaux
		ids = nouveaux_ids
		if change:
			joueurs_changes.emit()
	recale.emit()


## Tournesol, Citerne, Pousses et Crépuscule. Un serveur plus ancien n’envoie rien : rien ne s’affiche.
func _lire_clairiere(pl: Dictionary) -> void:
	var t: Dictionary = _dictionnaire(pl.get("tournesol"))
	tournesol = str(t.get("cote", ""))
	tournesol_prix = int(t.get("prix", 0))
	citerne = int(pl.get("citerne", -1)) if pl.get("citerne") != null else -1
	var liste: Variant = pl.get("pousses")
	pousses = liste if typeof(liste) == TYPE_ARRAY else []
	peage = int(pl.get("peage", 0)) if pl.get("peage") != null else 0
	crepuscule = pl.get("crepuscule") == true


static func _dictionnaire(v: Variant) -> Dictionary:
	return v if typeof(v) == TYPE_DICTIONARY else {}


## Ordre de passage. Lu dès la réception de l’état, avant son application : l’annonce du joueur en a besoin.
func lire_ordre(etat: Dictionary) -> void:
	var o: Variant = etat.get("ordre", [])
	if typeof(o) != TYPE_ARRAY:
		return
	ordre_ids = PackedStringArray()
	for x: Variant in o:
		ordre_ids.append(str(x))


func position_de(id: String) -> String:
	return str((joueurs.get(id, {}) as Dictionary).get("position", ""))


## Prix du prochain Blink pour ce joueur, promotion comprise ; 0 si le serveur ne l’a pas dit. `prix_blink` est celui de la table, sans promotion.
func prix_blink_de(id: String) -> int:
	return int((joueurs.get(id, {}) as Dictionary).get("prix_blink", prix_blink))


## Vrai si la table attend la réponse de ce joueur. `fin_a` : l’ancienne fin de réponse, que d’autres serveurs envoient encore.
func attend(id: String, fin_a: Variant = null) -> bool:
	return fin_a != null or attendus.has(id)


## Cette nouveauté compte-t-elle déjà sur ce plateau ? (voir `Evolution.active`)
func active(nouveaute: String, d: DonneesPlateau) -> bool:
	return Evolution.active(nouveaute, nouveautes, d)


## Pseudo du joueur qui passe après `id`, vide si c’est le dernier de la manche.
func suivant_de(id: String) -> String:
	var i: int = ordre_ids.find(id)
	if i < 0 or i + 1 >= ordre_ids.size():
		return ""
	return str((joueurs.get(ordre_ids[i + 1], {}) as Dictionary).get("pseudo", ""))


## Vrai pendant les écrans Next qui couvrent le plateau : rien n’y est animé, seuls les compteurs suivent.
func plateau_cache() -> bool:
	return phase_recue in ["transition_mini_jeu", "mini_jeu", "recompenses", "bonus_fin", "podium"]


func liste_joueurs() -> Array:
	var res: Array = []
	for jid: String in ids:
		res.append(joueurs[jid])
	return res
