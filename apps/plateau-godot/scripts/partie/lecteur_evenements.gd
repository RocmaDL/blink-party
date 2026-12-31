class_name LecteurEvenements
extends Node
## File d’attente des lots d’événements du serveur. Un lot reçu pendant qu’un autre se joue
## est mis en file et joué ensuite, dans l’ordre ; `lot_joue(ids)` est émis une fois par lot,
## quand tous ses événements ont été joués (un type inconnu est acquitté sans animation).
## L’animateur (`jouer(evenements: Array)`, coroutine) reçoit des groupes préparés par `Regroupement` : la cause
## avant l’effet, et d’un seul bloc ce qui est une seule action (les `pas` d’un trajet, un transfert de pièces…).

signal lot_joue(ids: PackedStringArray)
signal file_vide
## Événement incohérent ou groupe abandonné : relayé à la page (`erreur`) par `Partie`.
signal anomalie(message: String)

const TYPES_CONNUS: PackedStringArray = [
	"ordre_passage", "tour_joueur", "de", "pas", "deplacement", "pieces", "blink_achete", "blink_vole",
	"blink_deplace", "objet_utilise", "objet_gagne", "chaos", "rattrapage", "scene", "message", "notion",
	"tournesol", "citerne", "citerne_videe", "attraction", "cueillette", "pie", "pousse", "peage", "duel", "duel_resultat", "crepuscule", "paris",
	"pari_avance", "nouveaute",
]
## Les moments de la Clairière et des attractions ont une durée fixe (`rythme.json`) : s’ils n’ont pas fini `MARGE_MOMENT_S`
## après elle, ils sont abandonnés et le serveur reçoit tout de même son acquittement.
const DUREES: Dictionary = {
	"tournesol": "tournesol_tourne", "citerne": "effet_case", "citerne_videe": "citerne_videe", "attraction": "attraction_arrivee",
	"cueillette": "cueillette_fin", "pie": "pie_vol", "pousse": "pousse_plantee", "peage": "pousse_peage", "duel": "duel_annonce",
	"duel_resultat": "duel_des", "crepuscule": "crepuscule",
}
const MARGE_MOMENT_S: float = 3.0
## Un événement qui dure plus que cela est abandonné : le serveur a sa propre marge de secours. Les plus longs
## prévus : une navette puis 11 sauts (14,2 s avec l’arrêt), le dé d’ordre à huit joueurs (10,1 s), l’annonce de manche (10 s).
const DELAI_MAX_S: float = 18.0
## Marge ajoutée à la durée annoncée d’une scène avant de l’abandonner.
const MARGE_SCENE_S: float = 2.0
## Nombre d’identifiants déjà joués gardés en mémoire (un doublon est acquitté sans être rejoué).
const MAX_IDS_JOUES: int = 500
## Au-delà, les anomalies sont comptées mais plus signalées (pas de spam vers la page).
const MAX_ANOMALIES_SIGNALEES: int = 5

signal _groupe_termine(jeton: int)

var animateur: Object = null
var delai_max_s: float = DELAI_MAX_S
var nb_anomalies: int = 0
var nb_delais_depasses: int = 0
var nb_doublons: int = 0
var _file: Array = []
var _en_cours: bool = false
var _jeton: int = 0
var nb_lots_joues: int = 0
var _ids_joues: Dictionary = {}       # id -> true, avec `_ordre_ids` pour oublier les plus anciens
var _ordre_ids: Array[String] = []
var _delai_depasse: bool = false
var _abandon: bool = false             # voir `abandonner`
## Dernier jeton dont le groupe a fini : un groupe sans animation (scène affichée par Next) finit pendant l’appel,
## avant que `_jouer_groupe` n’attende le signal ; ce jeton évite d’attendre alors jusqu’au délai de secours.
var _dernier_termine: int = -1


func occupe() -> bool:
	return _en_cours or not _file.is_empty()


func lots_en_attente() -> int:
	return _file.size()


func recevoir_lot(evenements: Array) -> void:
	_file.append(evenements.duplicate(true))
	if not _en_cours:
		_jouer_file()


## Le plateau change : ce qui se joue et ce qui attend parlait de l’ancien. Tout est acquitté sans être montré, puis la file repart
## normalement.
func abandonner() -> void:
	if not _en_cours:
		return
	_abandon = true
	if animateur != null and animateur.has_method("interrompre"):
		animateur.interrompre()
	_dernier_termine = _jeton
	_groupe_termine.emit(_jeton)


func _jouer_file() -> void:
	_en_cours = true
	while not _file.is_empty():
		var lot: Array = _file.pop_front()
		var ids: PackedStringArray = PackedStringArray()
		lot = _filtrer_doublons(lot, ids)
		for groupe: Array in Regroupement.regrouper(lot):
			if typeof(groupe[0]) != TYPE_DICTIONARY:
				_signaler("événement ignoré : ce n’est pas un objet")
				continue
			for g: Variant in groupe:
				if str((g as Dictionary).get("type", "")) == "" or str((g as Dictionary).get("id", "")) == "":
					_signaler("événement sans id ou sans type : %s" % JSON.stringify(g).left(120))
			if _abandon:
				pass
			elif animateur == null:
				await get_tree().process_frame
			elif TYPES_CONNUS.has(Regroupement.type_de(groupe[0])):
				await _jouer_groupe(groupe)
			for g: Variant in groupe:
				var gid: String = str((g as Dictionary).get("id", ""))
				if gid != "":
					ids.append(gid)
		nb_lots_joues += 1
		lot_joue.emit(ids)
	_en_cours = false
	_abandon = false
	file_vide.emit()


## Retire du lot les événements déjà joués (rejeu du serveur, renvoi de la page) : leur id est
## tout de même acquitté. Les autres sont mémorisés ici, avant d’être joués.
func _filtrer_doublons(lot: Array, ids: PackedStringArray) -> Array:
	var restants: Array = []
	for e: Variant in lot:
		if typeof(e) == TYPE_DICTIONARY:
			var id: String = str((e as Dictionary).get("id", ""))
			if id != "":
				if _ids_joues.has(id):
					nb_doublons += 1
					ids.append(id)
					continue
				_memoriser_id(id)
		restants.append(e)
	return restants


func _memoriser_id(id: String) -> void:
	_ids_joues[id] = true
	_ordre_ids.append(id)
	while _ordre_ids.size() > MAX_IDS_JOUES:
		_ids_joues.erase(_ordre_ids.pop_front())


func a_deja_joue(id: String) -> bool:
	return _ids_joues.has(id)


func _signaler(message: String) -> void:
	nb_anomalies += 1
	if nb_anomalies <= MAX_ANOMALIES_SIGNALEES:
		push_warning("Lecteur : %s" % message)
		anomalie.emit(message)


func _jouer_groupe(groupe: Array) -> void:
	_jeton += 1
	var mien: int = _jeton
	_delai_depasse = false
	var minuteur: Timer = Timer.new()
	minuteur.one_shot = true
	# Une scène ou une notion annonce sa propre durée (Blinks filants : 15 s par catégorie) : le plafond la suit.
	var plafond: float = delai_max_s
	var type: String = Regroupement.type_de(groupe[0])
	if DUREES.has(type):
		plafond = minf(plafond, Rythme.duree(DUREES[type]) + MARGE_MOMENT_S)
	for g: Variant in groupe:
		if (g as Dictionary).has("dureeMs"):
			plafond = maxf(plafond, float((g as Dictionary)["dureeMs"]) / 1000.0 + MARGE_SCENE_S)
	minuteur.wait_time = plafond
	minuteur.timeout.connect(_sur_delai_depasse.bind(mien))
	add_child(minuteur)
	minuteur.start()
	_executer(groupe, mien)
	while _dernier_termine != mien:
		var j: int = await _groupe_termine
		if j == mien:
			break
	minuteur.stop()
	minuteur.queue_free()
	if _delai_depasse:
		nb_delais_depasses += 1
		_signaler("groupe abandonné au délai de %.1f s (%s)" % [plafond, str((groupe[0] as Dictionary).get("type", "?"))])
		# L’ancien groupe ne doit plus rien animer pendant que le suivant démarre.
		if animateur != null and animateur.has_method("interrompre"):
			animateur.interrompre()


func _sur_delai_depasse(jeton: int) -> void:
	if jeton != _jeton:
		return
	_delai_depasse = true
	_dernier_termine = jeton
	_groupe_termine.emit(jeton)


func _executer(groupe: Array, jeton: int) -> void:
	await animateur.jouer(groupe)
	# Jeton d’annulation : si le délai a déjà clos ce groupe, l’ancien ne conclut pas une seconde fois.
	if jeton != _jeton or _delai_depasse:
		return
	_dernier_termine = jeton
	_groupe_termine.emit(jeton)
