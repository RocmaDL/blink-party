class_name LecteurEvenements
extends Node
## File d’attente des lots d’événements du serveur. Un lot reçu pendant qu’un autre se joue
## est mis en file et joué ensuite, dans l’ordre ; `lot_joue(ids)` est émis une fois par lot,
## quand tous ses événements ont été joués (un type inconnu est acquitté sans animation).
## L’animateur (`jouer(evenements: Array)`, coroutine) reçoit les événements un par un, sauf
## les `pas` consécutifs d’un même joueur, remis d’un seul bloc pour un enchaînement fluide.

signal lot_joue(ids: PackedStringArray)
signal file_vide
## Événement incohérent ou groupe abandonné : relayé à la page (`erreur`) par `Partie`.
signal anomalie(message: String)

const TYPES_CONNUS: PackedStringArray = [
	"ordre_passage", "tour_joueur", "de", "pas", "deplacement", "pieces", "blink_achete", "blink_vole",
	"blink_deplace", "objet_utilise", "objet_gagne", "chaos", "rattrapage", "scene", "message",
]
## Un événement qui dure plus que cela est abandonné : le serveur a sa propre marge de secours.
const DELAI_MAX_S: float = 12.0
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


func _jouer_file() -> void:
	_en_cours = true
	while not _file.is_empty():
		var lot: Array = _file.pop_front()
		var ids: PackedStringArray = PackedStringArray()
		lot = _filtrer_doublons(lot, ids)
		var i: int = 0
		while i < lot.size():
			var e: Variant = lot[i]
			if typeof(e) != TYPE_DICTIONARY:
				_signaler("événement ignoré : ce n’est pas un objet")
				i += 1
				continue
			var ev: Dictionary = e
			if str(ev.get("type", "")) == "" or str(ev.get("id", "")) == "":
				_signaler("événement sans id ou sans type : %s" % JSON.stringify(ev).left(120))
			var groupe: Array = [ev]
			var type: String = str(ev.get("type", ""))
			if type == "pas":
				var j: int = i + 1
				while j < lot.size() and typeof(lot[j]) == TYPE_DICTIONARY \
						and str((lot[j] as Dictionary).get("type", "")) == "pas" \
						and str((lot[j] as Dictionary).get("joueurId", "")) == str(ev.get("joueurId", "")):
					groupe.append(lot[j])
					j += 1
				i = j - 1
			if TYPES_CONNUS.has(type) and animateur != null:
				await _jouer_groupe(groupe)
			elif animateur == null:
				await get_tree().process_frame
			for g: Variant in groupe:
				var gid: String = str((g as Dictionary).get("id", ""))
				if gid != "":
					ids.append(gid)
			i += 1
		nb_lots_joues += 1
		lot_joue.emit(ids)
	_en_cours = false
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
	# Une scène annonce sa propre durée (Blinks filants : 15 s par catégorie) : le plafond suit cette durée.
	var plafond: float = delai_max_s
	var premier: Dictionary = groupe[0] as Dictionary
	if str(premier.get("type", "")) == "scene":
		plafond = maxf(plafond, float(premier.get("dureeMs", 0)) / 1000.0 + MARGE_SCENE_S)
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
