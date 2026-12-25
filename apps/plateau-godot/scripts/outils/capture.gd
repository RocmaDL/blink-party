extends Node
## Aide de capture (hors production) : actif seulement si l’on passe `-- --capture=<png>`
## en arguments utilisateur. Attend `--apres=<secondes>` puis enregistre l’image rendue
## par la caméra du jeu et quitte. Ne jamais lancer avec --headless (rendu factice).
## `--sans-hud` cache toute l’interface : fond pour dessiner une maquette de HUD.

var _sortie: String = ""
var _delai: float = 3.0
var _ecoule: float = 0.0
var _images: Array[String] = []
var _instants: Array[float] = []
var _sans_hud: bool = false


func _ready() -> void:
	for arg: String in OS.get_cmdline_user_args():
		if arg.begins_with("--capture="):
			_sortie = arg.trim_prefix("--capture=")
		elif arg.begins_with("--apres="):
			_delai = float(arg.trim_prefix("--apres="))
		elif arg.begins_with("--serie="):
			# --serie=chemin_base:t1,t2,t3  (plusieurs images à des instants donnés)
			var morceaux: PackedStringArray = arg.trim_prefix("--serie=").split(":")
			_sortie = morceaux[0]
			for t: String in morceaux[1].split(","):
				_instants.append(float(t))
	_sans_hud = OS.get_cmdline_user_args().has("--sans-hud")
	set_process(_sortie != "")


func _process(delta: float) -> void:
	_ecoule += delta
	if _sans_hud:
		for n: Node in get_tree().root.find_children("*", "CanvasLayer", true, false):
			(n as CanvasLayer).visible = false
		for n: Node in get_tree().root.find_children("*", "Label3D", true, false):
			(n as Label3D).visible = false
	if _instants.size() > 0:
		if _ecoule >= _instants[0]:
			_enregistrer("%s-%02d.png" % [_sortie, int(_instants[0] * 10)])
			_instants.remove_at(0)
			if _instants.is_empty():
				get_tree().quit()
			return
		return
	if _ecoule >= _delai:
		_enregistrer(_sortie)
		get_tree().quit()


func _enregistrer(chemin: String) -> void:
	var img: Image = get_viewport().get_texture().get_image()
	var err: int = img.save_png(chemin)
	print("[capture] %s (%dx%d) err=%d" % [chemin, img.get_width(), img.get_height(), err])
