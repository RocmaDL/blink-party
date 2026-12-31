extends Node
## Autoload « Sons » : sons, musique et ambiance du plateau (`assets/son/<cle>.ogg`, fabriqués par `outils/son` et décrits par
## `assets/son/manifeste.json` : { cle: { fichier, duree_s, boucle, volume, usage, … } }).
## Sans manifeste ou sans fichier, tout reste silencieux (aucune erreur) ; le manifeste est
## relu au premier appel si le dossier arrive après le démarrage.
##
## La musique suit la partie. L’entrée `musique_plateau` du manifeste décrit des couches (`couches` : un quartier, ou
## « tension ») qui se posent sur elle au début d’une mesure. L’état public suffit à les choisir (`_sur_etat`) ; une scène peut
## aussi le dire elle-même avec `quartier()` et `tension()`. Un son important (`baisse_db`) fait baisser la musique le temps
## qu’il dure ; `baisser()` fait la même chose pour une voix.
##
## Dans le navigateur, la lecture passe par `MoteurSonWeb` ; les lecteurs Godot ci-dessous servent partout ailleurs, et de repli.

const DOSSIER: String = "res://assets/son/"
const DONNEES: String = "res://donnees/%s.json"
## Plateau d’un serveur qui ne dit pas encore sur lequel on joue.
const PLATEAU_ANCIEN: String = "potager-saturne"
const NB_VOIX: int = 10
const BUS_MUSIQUE: StringName = &"Musique"
const BUS_AMBIANCE: StringName = &"Ambiance"
## Pendant qu’une voix parle, la musique et l’ambiance baissent d’autant (dB).
const VOIX_DB: float = 13.0
const FONDU_SORTIE: float = 0.8
const FONDU_ENTREE: float = 1.2
const TOURS_TENDUS: int = 2          # les deux derniers tours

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
var _couches: Dictionary = {}       # rôle (« quartier », « tension ») -> { cle, lecteur, tween }
var _quartier: String = ""
var _tension: bool = false
var _plateau: String = PLATEAU_ANCIEN    # celui de la partie (`etat.plateau.id`)
var _quartiers: Dictionary = {}     # plateau -> { case -> quartier } (lu dans ses données)
var _departs: Dictionary = {}       # musique -> rang du prochain départ
var _tween_baisse: Tween
var _baisse_db: float = 0.0
var _baisse_fin: int = 0            # en ms (Time.get_ticks_msec)
var _musique_db: float = 0.0        # baisse en cours, sans compter la voix
var _voix_active: bool = false
var _part_voix: float = 0.0         # 0 : personne ne parle ; 1 : musique et ambiance sont passées dessous
var _tween_voix: Tween
var _web: MoteurSonWeb = null
var _rates_web: Dictionary = {}     # clés que le navigateur n’a pas pu charger
var journal: Array[String] = []     # clés jouées (tests et diagnostic)


func _ready() -> void:
	for bus: StringName in [BUS_MUSIQUE, BUS_AMBIANCE]:
		if AudioServer.get_bus_index(bus) < 0:
			AudioServer.add_bus()
			AudioServer.set_bus_name(AudioServer.bus_count - 1, bus)
	for i: int in range(NB_VOIX):
		var p: AudioStreamPlayer = AudioStreamPlayer.new()
		add_child(p)
		_voix.append(p)
	_musique = _nouveau_lecteur(BUS_MUSIQUE)
	_ambiance = _nouveau_lecteur(BUS_AMBIANCE)
	_charger_manifeste()
	var pont: Node = get_tree().root.get_node_or_null("Pont")
	if pont != null:
		pont.config_recue.connect(_sur_config)
		pont.etat_recu.connect(_sur_etat)
		pont.voix_recue.connect(voix)
	var moteur: MoteurSonWeb = MoteurSonWeb.new()
	if moteur.demarrer():
		_web = moteur
		_web.echec.connect(_sur_echec_web)
		_web.precharger(_sons_courts())


func _nouveau_lecteur(bus: StringName) -> AudioStreamPlayer:
	var p: AudioStreamPlayer = AudioStreamPlayer.new()
	p.bus = bus
	p.volume_linear = 0.0
	add_child(p)
	return p


func _sur_config(d: Dictionary) -> void:
	if d.has("son"):
		regler_actif(bool(d["son"]))


## L’état public de la partie règle le muet du Capitaine, la tension de fin et le quartier du joueur actif.
func _sur_etat(etat: Dictionary) -> void:
	var regl: Dictionary = _dico(etat.get("reglages"))
	if regl.has("sonTele"):
		regler_actif(bool(regl["sonTele"]))
	var total: int = int(regl.get("toursTotal", 0))
	var pl: Dictionary = _dico(etat.get("plateau"))
	if str(pl.get("id", "")) != "":
		_plateau = str(pl["id"])
	var soir: Variant = pl.get("crepuscule")    # la musique se tend quand le soir tombe à l’écran
	tension(bool(soir) if typeof(soir) == TYPE_BOOL else total > TOURS_TENDUS + 1 and int(etat.get("tour", 0)) > total - TOURS_TENDUS)
	var actif_id: Variant = etat.get("joueurActifId")
	var joueurs: Variant = etat.get("joueurs")
	if actif_id == null or typeof(joueurs) != TYPE_ARRAY:
		return
	for j: Variant in joueurs:
		var jd: Dictionary = _dico(j)
		if str(jd.get("id", "")) == str(actif_id) and jd.get("position") != null:
			quartier(_quartier_de(_plateau, str(jd["position"])))


func _dico(v: Variant) -> Dictionary:
	return v if typeof(v) == TYPE_DICTIONARY else {}


## Quartier d’une case sur ce plateau ; "" si l’un ou l’autre est inconnu.
func _quartier_de(id_plateau: String, case_id: String) -> String:
	if not _quartiers.has(id_plateau):
		var cases: Dictionary = {}
		var chemin: String = DONNEES % id_plateau
		if id_plateau.is_valid_filename() and FileAccess.file_exists(chemin):
			for c: Variant in _dico(JSON.parse_string(FileAccess.get_file_as_string(chemin))).get("cases", []):
				cases[str(_dico(c).get("id", ""))] = str(_dico(c).get("quartier", ""))
		_quartiers[id_plateau] = cases
	return str((_quartiers[id_plateau] as Dictionary).get(case_id, ""))


## Coupe ou rétablit tout le son. Rétabli, la musique et l’ambiance demandées entre-temps reprennent.
func regler_actif(oui: bool) -> void:
	if oui == actif:
		return
	actif = oui
	if _web != null:
		_web.couper(not oui)
	if oui:
		_lancer_musique()
		_lancer_ambiance()
		return
	for t: Tween in [_tween_musique, _tween_ambiance]:
		if t != null and t.is_valid():
			t.kill()
	_musique.stop()
	_ambiance.stop()
	_taire_couches(0.0)
	if _web != null:
		_web.fond("musique", "")
		_web.fond("ambiance", "")


func _charger_manifeste() -> void:
	_charge = true
	var chemin: String = DOSSIER + "manifeste.json"
	if not FileAccess.file_exists(chemin):
		return
	var d: Variant = JSON.parse_string(FileAccess.get_file_as_string(chemin))
	if typeof(d) == TYPE_DICTIONARY:
		_manifeste = d as Dictionary


func _info(cle: String) -> Dictionary:
	if _manifeste.is_empty() and not _charge:
		_charger_manifeste()
	return _manifeste.get(cle, {})


func existe(cle: String) -> bool:
	if _manifeste.is_empty():
		_charger_manifeste()
	return _manifeste.has(cle)


func _flux_de(cle: String) -> AudioStream:
	if _flux.has(cle):
		return _flux[cle]
	var res: AudioStream = null
	var info: Dictionary = _manifeste.get(cle, {})
	var chemin: String = DOSSIER + str(info.get("fichier", cle + ".ogg"))
	if ResourceLoader.exists(chemin):
		res = load(chemin) as AudioStream
	elif FileAccess.file_exists(chemin):
		res = AudioStreamOggVorbis.load_from_file(chemin)
	if res is AudioStreamOggVorbis:
		(res as AudioStreamOggVorbis).loop = bool(info.get("boucle", false))
	_flux[cle] = res
	return res


## Joue un son court. `indice` choisit une variante du manifeste (`saut_case_1..4`,
## `compteur_tic_1..3`) : variante n° `indice` (modulo), ou au hasard si `indice` < 0.
## Sans effet si la clé est inconnue ou le son coupé. Respecte `volume`, et `baisse_db` pour la musique.
func jouer(cle: String, indice: int = -1) -> void:
	cle = _variante(cle, indice)
	journal.append(cle)
	if journal.size() > 200:
		journal.pop_front()
	var info: Dictionary = _info(cle)
	if not actif or info.is_empty():
		return
	if float(info.get("baisse_db", 0.0)) > 0.0:
		baisser(float(info["baisse_db"]), float(info.get("duree_s", 1.0)))
	if _web != null and not _rates_web.has(cle) and _web.jouer(cle, str(info.get("fichier", cle + ".ogg")), float(info.get("volume", 1.0))):
		return
	var flux: AudioStream = _flux_de(cle)
	if flux == null:
		return
	var voix: AudioStreamPlayer = _voix[0]
	for p: AudioStreamPlayer in _voix:
		if not p.playing:
			voix = p
			break
	voix.stream = flux
	voix.volume_db = _volume_db(cle, 1.0)
	voix.play()


## Résout une clé en l’une de ses variantes (`variantes` du manifeste) si elle en a.
func _variante(cle: String, indice: int) -> String:
	var variantes: Array = _info(cle).get("variantes", [])
	if variantes.is_empty():
		return cle
	var n: int = indice % variantes.size() if indice >= 0 else randi() % variantes.size()
	var v: String = str(variantes[n])
	return v if _manifeste.has(v) else cle


func _volume(cle: String, defaut: float) -> float:
	return clampf(float(_info(cle).get("volume", defaut)), 0.01, 2.0)


func _volume_db(cle: String, defaut: float) -> float:
	return linear_to_db(_volume(cle, defaut))


## Sons courts à préparer dans le navigateur : { cle: fichier }.
func _sons_courts() -> Dictionary:
	var r: Dictionary = {}
	for cle: String in _manifeste:
		var info: Dictionary = _manifeste[cle]
		if str(info.get("categorie", "")) in ["interface", "effet"] and bool(info.get("plateau", true)) and not info.has("variantes"):
			r[cle] = str(info.get("fichier", cle + ".ogg"))
	return r


## Le navigateur n’a pas pu charger ce son : les lecteurs de Godot prennent le relais, si le fichier est dans l’export.
func _sur_echec_web(cle: String) -> void:
	_rates_web[cle] = true
	if cle == _musique_cle:
		_lancer_musique()
	elif cle == _ambiance_cle:
		_lancer_ambiance()


## À la sortie (fin des tests, fermeture), les lecteurs lâchent leurs flux : sinon le moteur signale
## des instances Ogg et des ressources encore utilisées.
func _exit_tree() -> void:
	for t: Tween in [_tween_musique, _tween_ambiance, _tween_baisse, _tween_voix]:
		if t != null and t.is_valid():
			t.kill()
	_taire_couches(0.0)
	for lecteur: AudioStreamPlayer in _voix + [_musique, _ambiance]:
		if lecteur != null:
			lecteur.stop()
			lecteur.stream = null
	_flux.clear()


## Lance une musique avec fondu (`""` l’arrête), en boucle si le manifeste le dit. Une musique relancée repart d’une autre de ses parties
## (`departs_s`) : on n’entend pas toujours les mêmes premières mesures.
func musique(cle: String) -> void:
	if cle == _musique_cle:
		return
	_musique_cle = cle
	_lancer_musique()


func _lancer_musique() -> void:
	if not actif:
		return
	_taire_couches(FONDU_SORTIE)
	var info: Dictionary = _info(_musique_cle)
	var debut: float = _prochain_depart(_musique_cle)
	if _web != null and not _rates_web.has(_musique_cle):
		_web.fond("musique", _musique_cle if not info.is_empty() else "", info, _volume(_musique_cle, 0.6), debut)
	else:
		_tween_musique = _fondu(_musique, _musique_cle, _tween_musique, debut)
	_poser_couche("quartier")
	_poser_couche("tension")


func _prochain_depart(cle: String) -> float:
	var departs: Array = _info(cle).get("departs_s", [])
	if departs.is_empty():
		return 0.0
	var rang: int = int(_departs.get(cle, 0))
	_departs[cle] = (rang + 1) % departs.size()
	return float(departs[rang])


## Ambiance de fond en boucle (sous la musique), même principe.
func ambiance(cle: String) -> void:
	if cle == _ambiance_cle:
		return
	_ambiance_cle = cle
	_lancer_ambiance()


func _lancer_ambiance() -> void:
	if not actif:
		return
	var info: Dictionary = _info(_ambiance_cle)
	if _web != null and not _rates_web.has(_ambiance_cle):
		_web.fond("ambiance", _ambiance_cle if not info.is_empty() else "", info, _volume(_ambiance_cle, 0.6))
	else:
		_tween_ambiance = _fondu(_ambiance, _ambiance_cle, _tween_ambiance, 0.0)


func _fondu(lecteur: AudioStreamPlayer, cle: String, ancien: Tween, debut: float) -> Tween:
	if ancien != null and ancien.is_valid():
		ancien.kill()
	var flux: AudioStream = _flux_de(cle) if existe(cle) else null
	var t: Tween = create_tween()
	if lecteur.playing:
		t.tween_property(lecteur, "volume_linear", 0.0, FONDU_SORTIE)
	if flux != null:
		t.tween_callback(func() -> void:
			lecteur.stream = flux
			lecteur.volume_linear = 0.0
			lecteur.play(debut))
		t.tween_property(lecteur, "volume_linear", _volume(cle, 0.6), FONDU_ENTREE if bool(_info(cle).get("boucle", false)) else 0.05)
	else:
		t.tween_callback(lecteur.stop)
	return t


## Quartier où se passe l’action : sa couche remplace la précédente à la prochaine mesure (nom inconnu : aucune).
func quartier(nom: String) -> void:
	if nom == _quartier:
		return
	_quartier = nom
	_poser_couche("quartier")


## Crépuscule (ou deux derniers tours, sur un plateau sans Crépuscule) : la couche « tension » s’ajoute à la musique.
func tension(oui: bool) -> void:
	if oui == _tension:
		return
	_tension = oui
	_poser_couche("tension")


## Clé de la couche voulue pour ce rôle, d’après la musique en cours (« » : aucune).
func _couche_voulue(role: String) -> String:
	var dispo: Dictionary = _dico(_info(_musique_cle).get("couches"))
	var nom: String = _quartier if role == "quartier" else ("tension" if _tension else "")
	return str(dispo.get(nom, "")) if nom != "" else ""


func _poser_couche(role: String) -> void:
	if not actif or _musique_cle == "":
		return
	var cle: String = _couche_voulue(role)
	var info: Dictionary = _info(cle)
	if _web != null:
		if not _rates_web.has(_musique_cle):
			_web.couche(role, cle, str(info.get("fichier", "")), _volume(cle, 0.4), float(info.get("duree_s", 1.0)))
		return
	var c: Dictionary = _couches.get(role, {})
	if str(c.get("cle", "")) == cle:
		return
	var mesure: float = float(_info(_musique_cle).get("mesure_s", 0.0))
	var attente: float = attente_mesure(_position_musique(), mesure)
	if not c.is_empty():
		_eteindre_couche(c, attente, maxf(mesure, FONDU_SORTIE))
		_couches.erase(role)
	var flux: AudioStream = _flux_de(cle) if existe(cle) else null
	if flux == null:
		return
	var lecteur: AudioStreamPlayer = _nouveau_lecteur(BUS_MUSIQUE)
	lecteur.stream = flux
	var t: Tween = create_tween()
	t.tween_interval(attente + 0.001)
	t.tween_callback(func() -> void: lecteur.play(fmod(_position_musique(), flux.get_length())))
	t.tween_property(lecteur, "volume_linear", _volume(cle, 0.4), maxf(mesure, FONDU_ENTREE))
	_couches[role] = { "cle": cle, "lecteur": lecteur, "tween": t }


func _position_musique() -> float:
	return _musique.get_playback_position() if _musique.playing else 0.0


## Secondes à attendre avant le début de la prochaine mesure.
static func attente_mesure(position: float, mesure: float) -> float:
	return 0.0 if mesure <= 0.0 else mesure - fposmod(position, mesure)


func _eteindre_couche(c: Dictionary, attente: float, duree: float) -> void:
	var lecteur: AudioStreamPlayer = c["lecteur"]
	(c["tween"] as Tween).kill()
	if duree <= 0.0 or not lecteur.playing or not is_inside_tree():
		lecteur.stop()
		lecteur.stream = null
		lecteur.queue_free()
		return
	var t: Tween = lecteur.create_tween()
	t.tween_interval(attente + 0.001)
	t.tween_property(lecteur, "volume_linear", 0.0, duree)
	t.tween_callback(lecteur.queue_free)


func _taire_couches(duree: float) -> void:
	for role: String in _couches:
		_eteindre_couche(_couches[role], 0.0, duree)
	_couches.clear()


## Baisse la musique de `db` décibels pendant `duree` secondes (effet important, voix), puis la laisse remonter.
## Pendant une baisse, une deuxième demande garde la plus forte des deux et la fin la plus tardive.
func baisser(db: float, duree: float) -> void:
	if _web != null:
		_web.baisser(db, duree)
	var ici: int = Time.get_ticks_msec()
	_baisse_db = maxf(db, _baisse_db) if ici < _baisse_fin else db
	_baisse_fin = maxi(_baisse_fin, ici + int(duree * 1000.0))
	if _tween_baisse != null and _tween_baisse.is_valid():
		_tween_baisse.kill()
	_tween_baisse = create_tween()
	_tween_baisse.tween_method(_regler_bus, _bus_db(), -_baisse_db, 0.12)
	_tween_baisse.tween_interval(maxf(0.0, float(_baisse_fin - ici) / 1000.0 - 0.12))
	_tween_baisse.tween_method(_regler_bus, -_baisse_db, 0.0, 0.9)


func _bus_db() -> float:
	return _musique_db


func _regler_bus(db: float) -> void:
	_musique_db = db
	AudioServer.set_bus_volume_db(AudioServer.get_bus_index(BUS_MUSIQUE), db - VOIX_DB * _part_voix)


## La page joue une voix (`active`), ou vient de finir : la musique et l’ambiance passent dessous, puis remontent en douceur.
## Contrairement à `baisser`, cela dure tant que la page ne dit pas le contraire.
func voix(active: bool) -> void:
	if active == _voix_active:
		return
	_voix_active = active
	if _web != null:
		_web.voix(active, VOIX_DB)
	if _tween_voix != null and _tween_voix.is_valid():
		_tween_voix.kill()
	_tween_voix = create_tween()
	_tween_voix.tween_method(_regler_voix, _part_voix, 1.0 if active else 0.0, 0.2 if active else 0.9)


func _regler_voix(part: float) -> void:
	_part_voix = part
	_regler_bus(_musique_db)
	AudioServer.set_bus_volume_db(AudioServer.get_bus_index(BUS_AMBIANCE), -VOIX_DB * part)
