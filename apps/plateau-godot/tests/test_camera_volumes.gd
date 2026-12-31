extends GutTest
## La caméra de suivi ne doit jamais entrer dans un volume haut. Les cases suspendues des navettes, causes du « pan vert
## opaque » du Port, ont disparu le 22/12/2026 ; restent les quais et leurs vaisseaux, au bord du chemin.

const DIST_SUIVI: float = 14.5
const ELEV_DEG: float = 50.0


func _plateau() -> Plateau:
	var p: Plateau = Plateau.new()
	p.id_plateau = "potager-saturne"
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


func test_les_quais_et_les_vaisseaux_sont_connus() -> void:
	var p: Plateau = await _plateau()
	var volumes: Array[AABB] = p.camera.volumes
	assert_gte(volumes.size(), 7, "quatre quais et trois vaisseaux")
	for v: AABB in volumes:
		assert_lt(v.end.y - p.donnees.centre().y, 6.0, "plus rien de suspendu au-dessus du plateau")


func test_a_sa_distance_normale_la_camera_est_dans_le_vide() -> void:
	var p: Plateau = await _plateau()
	var fautes: Array[String] = _collisions(p, p.camera.volumes, false, 0.3)
	assert_eq(fautes.size(), 0, "caméra dans un quai ou un vaisseau : %s" % str(fautes))


func test_avec_bras_la_camera_ne_touche_aucun_volume() -> void:
	var p: Plateau = await _plateau()
	var volumes: Array[AABB] = p.camera.volumes
	var fautes: Array[String] = _collisions(p, volumes, true, 0.3)
	assert_eq(fautes.size(), 0, "caméra dans un volume : %s" % str(fautes))


func test_un_seul_angle_par_quartier() -> void:
	var p: Plateau = await _plateau()
	for cid: String in p.donnees.ordre_ids:
		assert_eq(p.yaw_pour_case(cid), p.donnees.angle(cid), cid)


func test_distance_degagee_sans_obstacle() -> void:
	var vide: Array[AABB] = []
	assert_eq(CameraSuivi.distance_degagee(Vector3.ZERO, Vector3.UP, 14.5, vide), 14.5)
	var un: Array[AABB] = [AABB(Vector3(-1, 8, -1), Vector3(2, 1, 2))]
	assert_almost_eq(CameraSuivi.distance_degagee(Vector3.ZERO, Vector3.UP, 14.5, un), 8.0 - CameraSuivi.MARGE_VOLUME, 0.01)


## La caméra libre (nouveau Blink, vol) ne finit ni ne reste dans une case suspendue : l’écran devenait noir.
func test_camera_libre_hors_des_volumes() -> void:
	var vue: SubViewport = SubViewport.new()
	vue.own_world_3d = true
	add_child_autofree(vue)
	var p: Plateau = Plateau.new()
	p.id_plateau = "potager-saturne"
	vue.add_child(p)
	if not p.complet:
		await wait_for_signal(p.construit, 120.0)
	var noires: PackedStringArray = PackedStringArray()
	for cid: String in p.donnees.ordre_ids:
		for distance: float in [13.0, 20.0]:
			p.camera.regler_yaw(p.yaw_pour_case(cid))
			p.camera.regarder(p.donnees.position_case(cid) + Vector3(0, 0.3, 0), distance)
			p.camera.snap()
			for v: AABB in p.camera.volumes:
				if v.has_point(p.camera.global_position):
					noires.append("%s à %d m" % [cid, int(distance)])
	assert_eq(noires.size(), 0, ", ".join(noires))
