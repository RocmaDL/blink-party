class_name QuartierJetee
extends QuartierQuai
## La jetée : le grand détour, étroit au-dessus des nuages, et le nid de la Pie tout au bout.


## La Pie n’a qu’une place : au milieu de sa plateforme.
func _attraction(id: String, cid: String) -> void:
	var p: Vector2 = pres(cid, 0.0, -4.1)
	occupation.places[nom] = [[p, terrain.distance_chemin(p)]]
	await super._attraction(id, cid)


func _decorer() -> void:
	await _bout()
	for l: Array in [["P12", "J1", 0.5], ["J3", "J4", 0.42], ["J4", "J5", 0.55], ["J5", "J6", 0.5]]:
		await lanterne_au_bord(l[0], l[1], l[2])
	for l: Array in [["J1", "J2", 0.5, -1.0], ["J2", "J3", 0.5, -1.0], ["J5", "J6", 0.5, -1.0], ["J1", "J2", 0.4, 1.0], ["J2", "J3", 0.12, 1.0], ["J3", "J4", 0.75, 1.0], ["J4", "J5", 0.28, 1.0], ["J5", "J6", 0.22, 1.0]]:
		await pieux(l[0], l[1], l[2], l[3])
	caisse_perdue(pres("J3", -3.6, -0.4), 0.95, 40.0)


## Autour du nid : le bout du ponton et ses bittes d’amarrage, deux lanternes, un cordage, un filet qui sèche.
func _bout() -> void:
	var y: float = donnees.position_case("J4").y - TerrainPort.SOUS_CASE
	var bout: Node3D = port_modele("port_ponton_bout")
	var p: Vector2 = pres("J4", 0.0, -6.45)
	bout.position = Vector3(p.x, y - TerrainPort.MARCHE, p.y)
	bout.rotation_degrees.y = donnees.angle("J4") + 180.0
	add_child(bout)
	for cote: float in [-1.0, 1.0]:
		await lanterne(pres("J4", 2.75 * cote, -5.9), pres("J4", 0.0, -5.9))
	await poser("cordage", port_modele("port_cordage"), pres("J4", -2.35, -2.75), 40.0, [Vector3(0, 0, 0.75)], 0.5, 0.7)
	await objet("baril", baril(), pres("J4", 2.65, -2.6), 0.0, 0.46, 0.95)
