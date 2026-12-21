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
var etape: String = ""
var actif_id: String = ""
var capitaine_id: String = ""
var pas_restants: int = -1
var navette_ouverte: int = 0
var case_blink: String = ""
var pieges: Array = []
var recu: bool = false
var nb_appliques: int = 0


func appliquer(etat: Dictionary) -> void:
	recu = true
	nb_appliques += 1
	phase = str(etat.get("phase", phase))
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
	var o: Variant = etat.get("ordre", [])
	ordre_ids = PackedStringArray()
	if typeof(o) == TYPE_ARRAY:
		for x: Variant in o:
			ordre_ids.append(str(x))
	var pl: Variant = etat.get("plateau", {})
	if typeof(pl) == TYPE_DICTIONARY:
		navette_ouverte = int((pl as Dictionary).get("navetteOuverte", navette_ouverte))
		case_blink = str((pl as Dictionary).get("caseBlink", case_blink))
	var pg: Variant = etat.get("pieges", [])
	pieges = pg if typeof(pg) == TYPE_ARRAY else []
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
			}
		var change: bool = nouveaux_ids != ids
		joueurs = nouveaux
		ids = nouveaux_ids
		if change:
			joueurs_changes.emit()
	recale.emit()


func position_de(id: String) -> String:
	return str((joueurs.get(id, {}) as Dictionary).get("position", ""))


func liste_joueurs() -> Array:
	var res: Array = []
	for jid: String in ids:
		res.append(joueurs[jid])
	return res
