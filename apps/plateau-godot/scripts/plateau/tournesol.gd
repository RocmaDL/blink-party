class_name Tournesol
extends Node3D
## Le Grand Tournesol de la Clairière : une fleur géante qui tourne la tête vers l’Observatoire (« est ») ou vers le
## Verger (« ouest ») et se penche vers la route qu’elle ouvre.
##
## La tige est courbée dans le modèle : tourner la plante autour de son pied suffit donc à la pencher du bon côté.

const Formes = preload("res://scripts/plateau/formes.gd")
## Angle de la plante (degrés) par côté. Ni de face ni de profil : on voit à la fois la fleur et où elle regarde.
const ANGLES: Dictionary = {"est": 58.0, "ouest": -58.0}
## La fleur regarde un peu vers le haut (degrés), pour que la caméra la voie de trois quarts.
const NEZ_EN_L_AIR: float = -30.0
## Pendant qu’elle tourne, elle se redresse de cela (degrés), puis se penche de nouveau.
const REDRESSE: float = 26.0

var cote: String = ""
var plante: Node3D
var tete: Node3D
var _mouvement: Tween


func construire() -> void:
	var motte: MeshInstance3D = Quartier.piece(_motte(), true)
	add_child(motte)
	plante = Node3D.new()
	plante.name = "Plante"
	plante.add_to_group(Regroupeur.GROUPE_ANIME)
	add_child(plante)
	tete = Attractions.mobile(Attractions.modele("tournesol", plante), "Tete", "tournesol_tete")
	tete.rotation_degrees.x = NEZ_EN_L_AIR


## Tourne vers `vers` en `duree` secondes ; 0 : tout de suite.
func tourner(vers: String, duree: float) -> void:
	if not ANGLES.has(vers):
		return
	cote = vers
	if _mouvement != null and _mouvement.is_valid():
		_mouvement.kill()
	if duree <= 0.0 or not is_inside_tree():
		plante.rotation_degrees.y = ANGLES[vers]
		tete.rotation_degrees.x = NEZ_EN_L_AIR
		return
	_mouvement = create_tween().set_parallel(true)
	_mouvement.tween_property(plante, "rotation_degrees:y", float(ANGLES[vers]), duree).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_IN_OUT)
	_mouvement.tween_property(tete, "rotation_degrees:x", NEZ_EN_L_AIR - REDRESSE, duree * 0.45).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_OUT)
	_mouvement.tween_property(tete, "rotation_degrees:x", NEZ_EN_L_AIR, duree * 0.55).set_delay(duree * 0.45).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)


## Butte ronde bordée de pierres claires, avec quelques fleurs basses.
static func _motte() -> ArrayMesh:
	return Formes.fabriquer("motte_tournesol", func(f: RefCounted) -> void:
		f.revolution([Vector2(1.18, -0.5), Vector2(1.18, 0.06), Vector2(0.95, 0.20), Vector2(0.45, 0.32), Vector2(0, 0.35)], Color("A5583F"), Transform3D.IDENTITY, 20)
		for i: int in range(13):
			var a: float = TAU * i / 13.0
			f.boule(0.22, Formes.LAMPE if i % 3 else Formes.BRUME, Vector3(cos(a) * 1.22, 0.07, sin(a) * 1.22), Vector3(1.0, 0.72, 1.0), 0.10, i * 1.3, 8, 5)
		for i: int in range(7):
			var a: float = TAU * i / 7.0 + 0.4
			f.brin(Vector3(cos(a) * 0.66, 0.24, sin(a) * 0.66), Vector3(cos(a), 0, sin(a)), 0.55, 0.26, Formes.FEUILLE if i % 2 else Formes.FEUILLE_CLAIRE))
