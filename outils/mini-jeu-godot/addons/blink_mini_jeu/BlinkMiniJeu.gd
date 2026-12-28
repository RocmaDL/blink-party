extends Node
## Pont entre un mini-jeu Godot (export web, affiché dans une iframe de la TÉLÉ) et l’hôte de rendu de Blink Party.
## Protocole « blink-hote/1 » : docs/mini-jeux/protocole-blink-hote.md. À déclarer en autoload sous le nom « BlinkMiniJeu ».
##
## Hôte -> jeu : init, vue, phase, pause, reprise (signaux ci-dessous).
## Jeu -> hôte : pret(), envoyer(message) (téléphone seulement), jouer_son(id) (télé), signaler_erreur(texte).
##
## Le canal est un MessageChannel dont le port arrive dans le message « init » : il n’y a rien d’autre à configurer.
## Comme le pont du plateau (apps/plateau-godot/scripts/pont/pont.gd), seules des CHAÎNES JSON traversent le pont
## JavaScript ; le rappel prend un seul paramètre Array et est gardé en variable membre (sinon Godot le libère).
## Hors navigateur (éditeur, tests), rien ne se passe : `simuler_message` permet de rejouer un message de l’hôte.

signal init_recu(init: Dictionary)
signal vue_recue(vue: Variant, seq: int)
signal phase_recue(nom: String, fin_a: float)
signal pause_changee(en_pause: bool)

const PROTOCOLE: String = "blink-hote/1"

## Vrai quand le jeu tourne dans un navigateur.
var actif: bool = false
## Dernier message « init » reçu (vide avant).
var init: Dictionary = {}

var _window: JavaScriptObject = null
var _rappel: JavaScriptObject = null   # conservé : sinon Godot le libère (comptage de références)
var _pret_demande: bool = false
var _pret_envoye: bool = false
var _port_ouvert: bool = false
var _serveur_a_l_init_ms: float = 0.0
var _ticks_a_l_init: int = 0
var _vitesse: float = 1.0

# Côté JavaScript : reçoit « init » (avec son port), vérifie que le message vient de la page parente, puis relaie les
# messages du port sous forme de chaînes JSON. N’expose rien d’autre.
const _JS: String = """
window.__blinkMiniJeu = {
  port: null,
  installer: function (rappel) {
    window.addEventListener('message', function (e) {
      if (window.__blinkMiniJeu.port) return;
      if (e.source !== window.parent) return;
      var d = e.data;
      if (!d || d.protocole !== 'blink-hote/1' || d.type !== 'init' || !e.ports || !e.ports[0]) return;
      var p = e.ports[0];
      window.__blinkMiniJeu.port = p;
      p.onmessage = function (m) { rappel(JSON.stringify(m.data)); };
      rappel(JSON.stringify(d));
    });
  },
  envoyer: function (texte) {
    var p = window.__blinkMiniJeu.port;
    if (p) p.postMessage(JSON.parse(texte));
  }
};
"""


func _ready() -> void:
	if not OS.has_feature("web"):
		return
	_window = JavaScriptBridge.get_interface("window")
	if _window == null:
		push_error("BlinkMiniJeu : interface window indisponible")
		return
	JavaScriptBridge.eval(_JS, true)
	_rappel = JavaScriptBridge.create_callback(_sur_message_js)
	_window.__blinkMiniJeu.installer(_rappel)
	actif = true


## Rappel JavaScript : un seul paramètre Array (les arguments JS). Ici, une chaîne JSON.
func _sur_message_js(args: Array) -> void:
	if args.is_empty():
		return
	simuler_message(str(args[0]))


## Traite un message de l’hôte (JSON). Utilisable aussi dans un test.
func simuler_message(texte: String) -> void:
	var analyseur: JSON = JSON.new()
	if analyseur.parse(texte) != OK or typeof(analyseur.data) != TYPE_DICTIONARY:
		return
	var d: Dictionary = analyseur.data
	if str(d.get("protocole", "")) != PROTOCOLE:
		return
	match str(d.get("type", "")):
		"init":
			init = d
			_ticks_a_l_init = Time.get_ticks_msec()
			_vitesse = maxf(0.001, float(d.get("vitesseHorloge", 1.0)))
			_serveur_a_l_init_ms = Time.get_unix_time_from_system() * 1000.0 + float(d.get("decalageHorloge", 0.0))
			_port_ouvert = true
			init_recu.emit(d)
			if _pret_demande:
				_envoyer_pret()
		"vue":
			vue_recue.emit(d.get("vue", null), int(d.get("seq", 0)))
		"phase":
			var fin: Variant = d.get("finA", null)
			phase_recue.emit(str(d.get("nom", "")), float(fin) if fin != null else -1.0)
		"pause":
			pause_changee.emit(true)
		"reprise":
			pause_changee.emit(false)


## À appeler quand le jeu est prêt à recevoir sa première vue (scène construite, première image dessinée).
func pret() -> void:
	_pret_demande = true
	if _port_ouvert or not actif:
		_envoyer_pret()


## Message vers le module serveur (téléphone seulement ; 2 Ko et 10 messages par seconde au plus).
func envoyer(message: Variant) -> void:
	_poster({"type": "envoyer", "message": message})


## Demande un son du cœur (télé seulement, et seulement ceux que le manifeste déclare).
func jouer_son(id: String) -> void:
	_poster({"type": "son", "id": id})


## Signale une erreur fatale : l’hôte affiche son écran de repli.
func signaler_erreur(texte: String) -> void:
	_poster({"type": "erreur", "texte": texte})


## Heure du serveur en millisecondes : la même horloge que « finA » dans les vues.
func maintenant_ms() -> float:
	return _serveur_a_l_init_ms + float(Time.get_ticks_msec() - _ticks_a_l_init) * _vitesse


## Valeur d’un jeton de design du site (apps/web/src/styles/tokens.css) : jeton("r-carte") -> "22px". Vide si inconnu.
func jeton(nom: String) -> String:
	var jetons: Variant = init.get("jetons", {})
	return str(jetons.get(nom, "")) if typeof(jetons) == TYPE_DICTIONARY else ""


## Couleur d’un jeton : couleur("c-nuit"), couleur("j-ciel"). « repli » sert avant « init » et dans l’éditeur.
func couleur(nom: String, repli: Color = Color.WHITE) -> Color:
	return Color.from_string(jeton(nom), repli)


func _envoyer_pret() -> void:
	if _pret_envoye:
		return
	_pret_envoye = true
	_poster({"type": "pret"})


func _poster(message: Dictionary) -> void:
	message["protocole"] = PROTOCOLE
	var texte: String = JSON.stringify(message)
	if not actif:
		print("[blink-hote] -> %s" % texte)
		return
	_window.__blinkMiniJeu.envoyer(texte)
