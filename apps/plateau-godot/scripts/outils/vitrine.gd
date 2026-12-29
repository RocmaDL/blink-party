extends Node3D
## Vitrine de l’atelier (hors production) : présente les modèles de `assets/modeles/` un par un sur un
## plateau tournant, avec la lumière du jeu et un pion pour l’échelle. `pions` : les huit joueurs ensemble, vus d’en haut
## comme dans le jeu ; `pions_couleurs` : les mêmes, chacun dans une autre couleur.
##   godot --path apps/plateau-godot res://scenes/outils/Vitrine.tscn -- --modeles=arrosoir,quai --duree=10

const Lumiere = preload("res://scripts/outils/lumiere.gd")
const DOSSIER: String = "res://assets/modeles/"
const NUIT: Color = Color("0E1652")
const LAMPE: Color = Color("FFF3D6")
const TOURS_PAR_S: float = 0.07
const TITRES: Dictionary = {
	"arrosoir": "Navette 1 : l’arrosoir", "longue_vue": "Navette 2 : la longue-vue", "conserve": "Navette 3 : la conserve",
	"case_bleue": "Case bleue : on gagne des pièces", "case_rouge": "Case rouge : on perd des pièces",
	"case_boutique": "Case de la boutique", "case_chaos": "Case Chaos", "case_cadeau": "Case cadeau",
	"case_vol_blink": "Case vol de Blink", "case_serre": "Case de la Serre", "case_lunette": "Case de la Lunette",
	"case_cueillette": "Case de la Cueillette", "case_citerne": "Case de la Citerne", "case_blink": "Case Blink", "arche": "Arche de départ",
	"quai": "Quai des navettes", "station": "La boutique", "blink": "Le Blink", "de": "Le dé", "piece": "Pièce",
}

var _noms: PackedStringArray = PackedStringArray()
var _indice: int = -1
var _duree: float = 10.0
var _socle: Node3D
var _camera: Camera3D
var _titre: Label


func _ready() -> void:
	_eclairer()
	_socle = Node3D.new()
	add_child(_socle)
	_camera = Camera3D.new()
	_camera.fov = 32.0
	add_child(_camera)
	var couche: CanvasLayer = CanvasLayer.new()
	add_child(couche)
	_titre = Label.new()
	_titre.position = Vector2(64, 48)
	_titre.add_theme_font_override("font", Polices.titre(700))
	_titre.add_theme_font_size_override("font_size", 64)
	_titre.add_theme_color_override("font_color", LAMPE)
	couche.add_child(_titre)
	for arg: String in OS.get_cmdline_user_args():
		if arg.begins_with("--modeles="):
			_noms = arg.trim_prefix("--modeles=").split(",", false)
		elif arg.begins_with("--duree="):
			_duree = float(arg.trim_prefix("--duree="))
	if _noms.is_empty():
		for f: String in ResourceLoader.list_directory(DOSSIER):
			if f.ends_with(".glb") and not f.begins_with("pion_"):
				_noms.append(f.get_basename())
		_noms.append("pions")
	if _noms.is_empty():
		push_warning("Vitrine : aucun modèle dans %s" % DOSSIER)
		return
	_suivant()
	if _noms.size() > 1:
		var minuteur: Timer = Timer.new()
		minuteur.wait_time = _duree
		minuteur.timeout.connect(_suivant)
		add_child(minuteur)
		minuteur.start()


func _process(delta: float) -> void:
	if _indice >= 0 and not _noms[_indice].begins_with("pions"):
		_socle.rotate_y(delta * TAU * TOURS_PAR_S)


func _suivant() -> void:
	_indice = (_indice + 1) % _noms.size()
	for n: Node in _socle.get_children():
		n.queue_free()
	var nom: String = _noms[_indice]
	if nom.begins_with("pions"):
		_montrer_pions(3 if nom == "pions_couleurs" else 0)
		return
	_socle.rotation.y = -TAU * TOURS_PAR_S * _duree * 0.5  # de face au milieu de son passage
	var chemin: String = DOSSIER + nom + ".glb"
	var modele: Node3D = OutilsMesh.modele(chemin, true, 3.5)
	_socle.add_child(modele)
	var boite: AABB = OutilsMesh.boite_modele(chemin)
	var pion: Pion = Pion.new()
	_socle.add_child(pion)
	pion.configurer("anneau", Color("FF3D2E"))
	var ancre: Node3D = modele.find_child("Pion", true, false) as Node3D
	pion.position = ancre.position if ancre != null else Vector3(boite.end.x + 1.0, 0.0, 0.0)
	var sol: CylinderMesh = CylinderMesh.new()
	var rayon: float = maxf(Vector2(boite.size.x, boite.size.z).length() * 0.52, 2.0)
	sol.top_radius = rayon
	sol.bottom_radius = rayon * 0.94
	sol.height = 0.3
	sol.radial_segments = 48
	var disque: MeshInstance3D = OutilsMesh.primitive(sol, Color("6D78C8"), true, 4.0)
	# les cases ont un long pied, enfoui dans le sol du plateau : on le cache ici aussi
	disque.position.y = maxf(boite.position.y, -0.5) - 0.151
	_socle.add_child(disque)
	var haut: float = maxf(boite.end.y, 2.4)
	var vise: Vector3 = Vector3(0, haut * 0.42, 0)
	var recul: float = maxf(rayon * 2.9, haut * 2.6)
	_camera.look_at_from_position(vise + Vector3(0, recul * 0.42, recul * 0.9), vise, Vector3.UP)
	_titre.text = str(TITRES.get(nom, nom.replace("_", " ").capitalize()))


## Les huit astres sur deux rangs, chacun dans sa couleur (`decalage` : dans celle d’un autre).
func _montrer_pions(decalage: int) -> void:
	_socle.rotation.y = 0.0
	var couleurs: Array = Plateau.COULEURS_JOUEUR.values()
	for i: int in range(Astres.ASTRES.size()):
		var pion: Pion = Pion.new()
		_socle.add_child(pion)
		pion.configurer(Astres.ASTRES[i], couleurs[(i + decalage) % couleurs.size()])
		pion.position = Vector3((i % 4 - 1.5) * 2.2, 0.0, -1.1 if i < 4 else 1.1)
	var sol: BoxMesh = BoxMesh.new()
	sol.size = Vector3(10.0, 0.3, 5.4)
	var dalle: MeshInstance3D = OutilsMesh.primitive(sol, Color("6D78C8"), true, 4.0)
	dalle.position.y = -0.151
	_socle.add_child(dalle)
	var vise: Vector3 = Vector3(0, 0.5, 0)
	_camera.look_at_from_position(vise + Vector3(0, 9.6, 11.4), vise, Vector3.UP)
	_titre.text = "Les huit pions"


## La lumière du plateau (`lumiere.gd`), sur un fond nuit uni.
func _eclairer() -> void:
	var we: WorldEnvironment = WorldEnvironment.new()
	we.environment = Lumiere.environnement(NUIT)
	add_child(we)
	add_child(Lumiere.soleil(true))
