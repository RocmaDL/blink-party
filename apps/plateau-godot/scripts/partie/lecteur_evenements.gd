class_name LecteurEvenements
extends Node
## File d’attente des lots d’événements du serveur. Un lot reçu pendant qu’un autre se joue
## est mis en file et joué ensuite, dans l’ordre ; `lot_joue(ids)` est émis une fois par lot,
## quand tous ses événements ont été joués (un type inconnu est acquitté sans animation).
## L’animateur (`jouer(evenements: Array)`, coroutine) reçoit les événements un par un, sauf
## les `pas` consécutifs d’un même joueur, remis d’un seul bloc pour un enchaînement fluide.

signal lot_joue(ids: PackedStringArray)
signal file_vide

const TYPES_CONNUS: PackedStringArray = [
	"ordre_passage", "tour_joueur", "de", "pas", "deplacement", "pieces", "blink_achete", "blink_vole",
	"blink_deplace", "objet_utilise", "objet_gagne", "chaos", "rattrapage", "scene", "message",
]
## Un événement qui dure plus que cela est abandonné : le serveur a sa propre marge de secours.
const DELAI_MAX_S: float = 12.0

signal _groupe_termine(jeton: int)

var animateur: Object = null
var _file: Array = []
var _en_cours: bool = false
var _jeton: int = 0
var nb_lots_joues: int = 0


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
		var i: int = 0
		while i < lot.size():
			var e: Variant = lot[i]
			if typeof(e) != TYPE_DICTIONARY:
				i += 1
				continue
			var ev: Dictionary = e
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


func _jouer_groupe(groupe: Array) -> void:
	_jeton += 1
	var mien: int = _jeton
	_executer(groupe, mien)
	get_tree().create_timer(DELAI_MAX_S).timeout.connect(_groupe_termine.emit.bind(mien))
	while true:
		var j: int = await _groupe_termine
		if j == mien:
			break


func _executer(groupe: Array, jeton: int) -> void:
	await animateur.jouer(groupe)
	_groupe_termine.emit(jeton)
