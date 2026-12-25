class_name AccueilMiniJeu
extends Node
## Reçoit de la page le mini-jeu joué par Godot et le confie à sa scène. Après un rechargement de la télé, la première vue
## peut arriver avant le plateau ou les joueurs : elle attend ici, et son heure vieillit d’autant.

var partie: Partie
var _garde: Dictionary = {}
var _recu_a: int = 0


static func brancher(p: Partie) -> AccueilMiniJeu:
	var a: AccueilMiniJeu = AccueilMiniJeu.new()
	a.name = "MiniJeu"
	a.partie = p
	p.add_child(a)
	Pont.mini_jeu_recu.connect(a.recevoir)
	p.etat_applique.connect(a._reprendre)
	return a


func recevoir(d: Dictionary) -> void:
	_garde = {}
	if d.get("id") != null and (not partie.plateau.complet or partie.plateau.joueurs.is_empty()):
		_garde = d
		_recu_a = Time.get_ticks_msec()
		return
	SceneRoulette.recevoir(partie.plateau, d)
	ScenePomme.recevoir(partie.plateau, d)    # chaque scène ne garde que son jeu et se ferme pour un autre
	if d.get("id") == null:
		partie._musique()    # celle de la phase en cours


func _reprendre() -> void:
	if _garde.is_empty() or not partie.plateau.complet or partie.plateau.joueurs.is_empty():
		return
	var d: Dictionary = _garde.duplicate()
	if not bool(d.get("pause", false)):
		d["maintenant"] = float(d.get("maintenant", 0.0)) + Time.get_ticks_msec() - _recu_a
	recevoir(d)
