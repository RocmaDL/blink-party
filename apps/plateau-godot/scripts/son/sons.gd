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
var _ambiance: AudioStreamPlayer
var _ambiance_cle: String = ""
var _tween_ambiance: Tween
var journal: Array[String] = []     # clés jouées (tests et diagnostic)


func _ready() -> void:
	for i: int in range(NB_VOIX):
		var p: AudioStreamPlayer = AudioStreamPlayer.new()
		add_child(p)
		_voix.append(p)
	_musique = AudioStreamPlayer.new()
	_musique.volume_db = -80.0
	add_child(_musique)
	_ambiance = AudioStreamPlayer.new()
	_ambiance.volume_db = -80.0
	add_child(_ambiance)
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
			_ambiance.stop()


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


## Joue un son court. `indice` choisit une variante du manifeste (`saut_case_1..4`,
## `compteur_tic_1..3`) : variante n° `indice` (modulo), ou au hasard si `indice` < 0.
## Sans effet si la clé est inconnue ou le son coupé. Respecte le champ `volume`.
func jouer(cle: String, indice: int = -1) -> void:
	if _manifeste.is_empty() and not _charge:
		_charger_manifeste()
	cle = _variante(cle, indice)
	journal.append(cle)
	if journal.size() > 200:
		journal.pop_front()
	if not actif:
		return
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
	voix.volume_db = _volume_db(cle, 1.0)
	voix.play()


## Résout une clé en l’une de ses variantes (`variantes` du manifeste) si elle en a.
func _variante(cle: String, indice: int) -> String:
	var info: Dictionary = _manifeste.get(cle, {})
	var variantes: Array = info.get("variantes", [])
	if variantes.is_empty():
		return cle
	var n: int = indice % variantes.size() if indice >= 0 else randi() % variantes.size()
	var v: String = str(variantes[n])
	return v if _manifeste.has(v) else cle


func _volume_db(cle: String, defaut: float) -> float:
	var info: Dictionary = _manifeste.get(cle, {})
	return linear_to_db(clampf(float(info.get("volume", defaut)), 0.01, 2.0))


## À la sortie (fin des tests, fermeture), les lecteurs lâchent leurs flux : sinon le moteur signale
## des instances Ogg et des ressources encore utilisées.
func _exit_tree() -> void:
	for t: Tween in [_tween_musique, _tween_ambiance]:
		if t != null and t.is_valid():
			t.kill()
	for lecteur: AudioStreamPlayer in _voix + [_musique, _ambiance]:
		if lecteur != null:
			lecteur.stop()
			lecteur.stream = null
	_flux.clear()


## Lance une musique en boucle avec fondu (`""` l’arrête).
func musique(cle: String) -> void:
	if cle == _musique_cle:
		return
	_musique_cle = cle
	_tween_musique = _fondu(_musique, cle, _tween_musique)


## Ambiance de fond en boucle (sous la musique), même principe.
func ambiance(cle: String) -> void:
	if cle == _ambiance_cle:
		return
	_ambiance_cle = cle
	_tween_ambiance = _fondu(_ambiance, cle, _tween_ambiance)


func _fondu(lecteur: AudioStreamPlayer, cle: String, ancien: Tween) -> Tween:
	if ancien != null and ancien.is_valid():
		ancien.kill()
	if not actif:
		return null
	if _manifeste.is_empty() and not _charge:
		_charger_manifeste()
	var flux: AudioStream = null
	if cle != "" and _manifeste.has(cle):
		flux = _flux_de(cle)
	var t: Tween = create_tween()
	if lecteur.playing:
		t.tween_property(lecteur, "volume_db", -80.0, 0.8)
	if flux != null:
		var vol: float = _volume_db(cle, 0.6)
		t.tween_callback(func() -> void:
			lecteur.stream = flux
			lecteur.volume_db = -80.0
			lecteur.play())
		t.tween_property(lecteur, "volume_db", vol, 1.2)
	else:
		t.tween_callback(lecteur.stop)
	return t
