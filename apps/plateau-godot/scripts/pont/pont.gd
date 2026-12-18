extends Node
## Pont avec la page Next (autoload « Pont »).
## Messages versionnés { type, version: 1, donnees } échangés par `postMessage` :
##   Next -> Godot : config, etat, evenements
##   Godot -> Next : pret, fini (ids des événements joués), erreur
## Hors navigateur (éditeur, tests, captures), `simuler_message` remplace JavaScript.

signal config_recue(donnees: Dictionary)
signal etat_recu(donnees: Dictionary)
signal evenements_recus(evenements: Array)

const VERSION: int = 1

var _window: JavaScriptObject = null
var _json: JavaScriptObject = null
var _rappel_message: JavaScriptObject = null   # conservé : sinon Godot le libère (comptage de références)
var _origine: String = "*"
var actif: bool = false
var a_recu_etat: bool = false


func _ready() -> void:
	if not OS.has_feature("web"):
		return
	_window = JavaScriptBridge.get_interface("window")
	_json = JavaScriptBridge.get_interface("JSON")
	if _window == null or _json == null:
		push_error("Pont : interface window indisponible")
		return
	_origine = str(_window.location.origin)
	_rappel_message = JavaScriptBridge.create_callback(_sur_message_js)
	_window.addEventListener("message", _rappel_message)
	actif = true
	envoyer("pret", {})


## Rappel JavaScript : un seul paramètre Array (les arguments JS).
func _sur_message_js(args: Array) -> void:
	if args.is_empty():
		return
	var evenement: JavaScriptObject = args[0]
	# on n’écoute que la page parente de la même origine
	if str(evenement.origin) != _origine:
		return
	var brut: Variant = evenement.data
	var texte: String = ""
	if typeof(brut) == TYPE_STRING:
		texte = str(brut)
	else:
		texte = str(_json.stringify(brut))
	simuler_message(texte)


## Traite un message JSON (venu du navigateur ou d’un test).
func simuler_message(texte: String) -> void:
	var analyseur: JSON = JSON.new()
	if analyseur.parse(texte) != OK or typeof(analyseur.data) != TYPE_DICTIONARY:
		return
	var d: Dictionary = analyseur.data
	if int(d.get("version", 0)) != VERSION:
		return
	var donnees: Variant = d.get("donnees", {})
	match str(d.get("type", "")):
		"config":
			if typeof(donnees) == TYPE_DICTIONARY:
				config_recue.emit(donnees)
		"etat":
			if typeof(donnees) == TYPE_DICTIONARY:
				a_recu_etat = true
				etat_recu.emit(donnees)
		"evenements":
			if typeof(donnees) == TYPE_ARRAY:
				evenements_recus.emit(donnees)


## Envoie un message à la page parente (sans effet hors navigateur).
func envoyer(type: String, donnees: Dictionary) -> void:
	var texte: String = JSON.stringify({"type": type, "version": VERSION, "donnees": donnees})
	if not actif:
		print("[pont] -> %s" % texte)
		return
	var parent: JavaScriptObject = _window.parent
	if parent == null:
		return
	parent.postMessage(texte, _origine)
