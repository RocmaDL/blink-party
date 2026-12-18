extends Node
## Autoload « Sons » : joue les sons générés par l’agent du son (`assets/son/<cle>.ogg`,
## décrits par `assets/son/manifeste.json` : { cle: { fichier, duree_s, boucle, volume, usage } }).
## Sans manifeste ou sans fichier, tout reste silencieux (aucune erreur) ; le manifeste est
## relu au premier appel si le dossier arrive après le démarrage.

const DOSSIER: String = "res://assets/son/"
const NB_VOIX: int = 10

var actif: bool = true
var _manifeste: Dictionary = {}
var _charge: bool = false
var _flux: Dictionary = {}          # cle -> AudioStream (ou null si introuvable)
var _voix: Array[AudioStreamPlayer] = []
var _musique: AudioStreamPlayer
var _musique_cle: String = ""
var _tween_musique: Tween
var journal: Array[String] = []     # clés jouées (tests et diagnostic)


func _ready() -> void:
	for i: int in range(NB_VOIX):
		var p: AudioStreamPlayer = AudioStreamPlayer.new()
		add_child(p)
		_voix.append(p)
	_musique = AudioStreamPlayer.new()
	_musique.volume_db = -80.0
	add_child(_musique)
	_charger_manifeste()
	if Engine.has_singleton("Pont") or get_tree().root.has_node("Pont"):
		var pont: Node = get_tree().root.get_node_or_null("Pont")
		if pont != null:
			pont.config_recue.connect(_sur_config)


func _sur_config(d: Dictionary) -> void:
	if d.has("son"):
		actif = bool(d["son"])
		if not actif:
			_musique.stop()


func _charger_manifeste() -> void:
	_charge = true
	var chemin: String = DOSSIER + "manifeste.json"
	if not FileAccess.file_exists(chemin):
		return
	var d: Variant = JSON.parse_string(FileAccess.get_file_as_string(chemin))
	if typeof(d) == TYPE_DICTIONARY:
		_manifeste = d as Dictionary


func existe(cle: String) -> bool:
	if _manifeste.is_empty():
		_charger_manifeste()
	return _manifeste.has(cle)


func _flux_de(cle: String) -> AudioStream:
	if _flux.has(cle):
		return _flux[cle]
	var res: AudioStream = null
	var info: Dictionary = _manifeste.get(cle, {})
	var fichier: String = str(info.get("fichier", cle + ".ogg"))
	var chemin: String = DOSSIER + fichier
	if ResourceLoader.exists(chemin):
		res = load(chemin) as AudioStream
	elif FileAccess.file_exists(chemin):
		res = AudioStreamOggVorbis.load_from_file(chemin)
	if res is AudioStreamOggVorbis and bool(info.get("boucle", false)):
		(res as AudioStreamOggVorbis).loop = true
	_flux[cle] = res
	return res


## Joue un son court. Sans effet si la clé est inconnue ou le son coupé.
func jouer(cle: String) -> void:
	journal.append(cle)
	if journal.size() > 200:
		journal.pop_front()
	if not actif:
		return
	if _manifeste.is_empty() and not _charge:
		_charger_manifeste()
	if not _manifeste.has(cle):
		return
	var flux: AudioStream = _flux_de(cle)
	if flux == null:
		return
	var voix: AudioStreamPlayer = null
	for p: AudioStreamPlayer in _voix:
		if not p.playing:
			voix = p
			break
	if voix == null:
		voix = _voix[0]
	voix.stream = flux
	voix.volume_db = linear_to_db(clampf(float((_manifeste[cle] as Dictionary).get("volume", 1.0)), 0.01, 2.0))
	voix.play()


## Lance une musique en boucle avec fondu (`""` l’arrête).
func musique(cle: String) -> void:
	if cle == _musique_cle:
		return
	_musique_cle = cle
	if _tween_musique != null and _tween_musique.is_valid():
		_tween_musique.kill()
	if not actif:
		return
	var flux: AudioStream = null
	if cle != "" and _manifeste.has(cle):
		flux = _flux_de(cle)
	_tween_musique = create_tween()
	if _musique.playing:
		_tween_musique.tween_property(_musique, "volume_db", -80.0, 0.8)
	if flux != null:
		var vol: float = linear_to_db(clampf(float((_manifeste[cle] as Dictionary).get("volume", 0.6)), 0.01, 2.0))
		_tween_musique.tween_callback(func() -> void:
			_musique.stream = flux
			_musique.volume_db = -80.0
			_musique.play())
		_tween_musique.tween_property(_musique, "volume_db", vol, 1.2)
	else:
		_tween_musique.tween_callback(_musique.stop)
