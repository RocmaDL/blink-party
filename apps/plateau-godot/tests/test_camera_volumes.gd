extends GutTest
## La caméra de suivi ne doit jamais entrer dans une case suspendue (navettes) : c’était le « pan vert opaque »
## (grand aplat vert qui cachait l’écran dans le Port, par ex. en passant de P22 à B3a).

const DIST_SUIVI: float = 14.5
const ELEV_DEG: float = 50.0


func _plateau() -> Plateau:
	var p: Plateau = Plateau.new()
	add_child_autofree(p)
	if not p.complet:
		await wait_for_signal(p.construit, 120.0)
	return p


func _regard(p: Plateau, cid: String, yaw: float) -> Vector3:
	return p.donnees.position_case(cid) + Vector3(0, Plateau.HAUT_CASE, 0) + Vector3(0.0, 0.5, 1.4).rotated(Vector3.UP, deg_to_rad(yaw))


func _direction(yaw: float) -> Vector3:
	return Vector3(0.0, sin(deg_to_rad(ELEV_DEG)), cos(deg_to_rad(ELEV_DEG))).rotated(Vector3.UP, deg_to_rad(yaw))


## Nombre de (case, angle) où la caméra, à la distance donnée, est à moins de `marge` d’un volume.
func _collisions(p: Plateau, volumes: Array[AABB], avec_bras: bool, marge: float) -> Array[String]:
	var res: Array[String] = []
	for cid: String in p.donnees.ordre_ids:
		# angles réalistes : celui de la case et ceux des cases voisines (la caméra tourne en douceur entre les deux)
		var angles: Array[float] = [p.yaw_pour_case(cid)]
		for v: String in p.donnees.suivants(cid):
			angles.append(p.yaw_pour_case(v))
		for yaw: float in angles:
			var reg: Vector3 = _regard(p, cid, yaw)
			var dir: Vector3 = _direction(yaw)
			var d: float = CameraSuivi.distance_degagee(reg, dir, DIST_SUIVI, volumes) if avec_bras else DIST_SUIVI
			var cam: Vector3 = reg + dir * d
			for v: AABB in volumes:
				if v.grow(marge).has_point(cam) and not v.grow(CameraSuivi.MARGE_VOLUME).has_point(reg):
					res.append("%s@%d d=%.1f nat=%d" % [cid, int(yaw), d, int(p.yaw_pour_case(cid))])
					break
	return res


func test_sans_bras_la_camera_traverse_des_volumes() -> void:
	var p: Plateau = await _plateau()
	var volumes: Array[AABB] = p.volumes_camera()
	assert_gt(volumes.size(), 20, "les cases suspendues, supports et arcs sont connus")
	assert_gt(_collisions(p, volumes, false, 0.0).size(), 0, "sans dégagement, au moins une case met la caméra dans un volume (le défaut d’origine)")


func test_avec_bras_la_camera_ne_touche_aucun_volume() -> void:
	var p: Plateau = await _plateau()
	var volumes: Array[AABB] = p.volumes_camera()
	var fautes: Array[String] = _collisions(p, volumes, true, 0.3)
	assert_eq(fautes.size(), 0, "caméra dans un volume : %s" % str(fautes))


func test_le_pan_vert_du_port_est_evite() -> void:
	var p: Plateau = await _plateau()
	var volumes: Array[AABB] = p.volumes_camera()
	# P18 vu du côté de l’Observatoire : la caméra naissait dans la case suspendue N3a
	var reg: Vector3 = _regard(p, "P18", -90.0)
	var dir: Vector3 = _direction(-90.0)
	var d: float = CameraSuivi.distance_degagee(reg, dir, DIST_SUIVI, volumes)
	assert_lt(d, DIST_SUIVI, "le bras est raccourci")
	assert_gte(d, CameraSuivi.DISTANCE_MIN)


func test_distance_degagee_sans_obstacle() -> void:
	var vide: Array[AABB] = []
	assert_eq(CameraSuivi.distance_degagee(Vector3.ZERO, Vector3.UP, 14.5, vide), 14.5)
	var un: Array[AABB] = [AABB(Vector3(-1, 8, -1), Vector3(2, 1, 2))]
	assert_almost_eq(CameraSuivi.distance_degagee(Vector3.ZERO, Vector3.UP, 14.5, un), 8.0 - CameraSuivi.MARGE_VOLUME, 0.01)
