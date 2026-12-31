class_name Cadrage
extends RefCounted
## Place la caméra du plateau pour qu’un point du monde tombe à un endroit précis de l’écran (canevas 1920 × 1080) : au milieu
## de la place libre, ou à gauche quand un panneau tient la droite. Fonctions pures, sauf `viser`.

## Place prise à droite par un panneau de choix (`PanneauAttraction`), écart compris.
const PANNEAU: float = 664.0
## Rangée de départ : place sous le bandeau de l’ordre de passage (376 px à huit) et deux lignes de noms, demi-largeur d’un nom
## au-delà du dernier pion.
const HAUT_RANGEE: float = 560.0
const HAUTEUR_RANGEE: float = 260.0
const BORD_RANGEE: float = 80.0
const HAUTEUR_PION: float = 1.7
const RAYON_CASE: float = 1.15
## Au-delà (m), le lien entre deux cases est une navette.
const LIEN_MAX: float = 12.0
## Des joueurs à moins de cela (m) les uns des autres se regardent sous l’angle de leur case.
const VOISINS: float = 14.0


## Milieu de la place où l’action se voit : à droite des scores, au-dessus de la carte vedette. `titre` : un titre de scène tient
## le haut ; `panneau` : un panneau tient la droite.
static func centre(titre: bool = false, panneau: bool = false, taille: Vector2 = ZoneEcran.TAILLE_REF) -> Vector2:
	return libre(titre, panneau, taille).get_center()


static func libre(titre: bool = false, panneau: bool = false, taille: Vector2 = ZoneEcran.TAILLE_REF) -> Rect2:
	var zone: Rect2 = ZoneEcran.action(taille)
	if panneau:
		zone.size.x = maxf(gauche_panneau(taille) - ZoneEcran.ECART - zone.position.x, 200.0)
	if titre:
		zone.position.y += 170.0
		zone.size.y -= 170.0
	return zone


## Ce qui reste sous le titre affiché, à droite des scores. La carte vedette s’efface pendant un titre : sa place est libre.
static func sous_le_titre(plateau: Plateau) -> Rect2:
	var ecran: Vector2 = plateau.get_viewport().get_visible_rect().size
	var zone: Rect2 = ZoneEcran.action(ecran)
	if plateau.interface.cartes.visible:    # dépliée, la colonne est plus large que la place qu’on lui garde
		zone = zone.grow_side(SIDE_LEFT, minf(zone.position.x - plateau.interface.cartes.rect().end.x - ZoneEcran.ECART, 0.0))
	var haut: float = plateau.interface.bas_du_titre() + ZoneEcran.ECART
	return Rect2(zone.position.x, haut, zone.size.x, ecran.y - ZoneEcran.MARGE_BAS - haut)


## Bord gauche du panneau de droite. Le téléphone montré dans le coin le repousse vers la gauche.
static func gauche_panneau(taille: Vector2 = ZoneEcran.TAILLE_REF) -> float:
	var droite: float = taille.x - ZoneEcran.MARGE_X
	if ZoneEcran.telephone:
		droite = ZoneEcran.TELEPHONE.position.x - ZoneEcran.ECART
	return droite - PANNEAU + ZoneEcran.ECART


## Où regarder pour que `point` s’affiche en `ou`.
static func oeil(plateau: Plateau, point: Vector3, ou: Vector2, yaw: float, distance: float, elevation: float) -> Vector3:
	var ecran: Vector2 = plateau.get_viewport().get_visible_rect().size
	var m_par_px: float = 2.0 * tan(deg_to_rad(plateau.camera.fov * 0.5)) * distance / ecran.y
	var ecart: Vector2 = (ou - ecran * 0.5) * m_par_px
	var plat: Vector3 = Vector3(-ecart.x, 0.0, -ecart.y / sin(deg_to_rad(elevation)))
	return point + (plat - plateau.camera.decalage_regard).rotated(Vector3.UP, deg_to_rad(yaw))


static func viser(plateau: Plateau, point: Vector3, ou: Vector2, yaw: float, distance: float, elevation: float = 50.0) -> void:
	plateau.oeil.position = oeil(plateau, point, ou, yaw, distance, elevation)
	plateau.camera.regler_yaw(yaw)
	plateau.camera.suivre(plateau.oeil)
	plateau.camera.zoom(distance, elevation)


## Point de l’écran où tombe `point` pour une caméra posée comme `CameraSuivi` : `regard` au milieu de l’image.
static func projeter(point: Vector3, regard: Vector3, yaw: float, distance: float, elevation: float, fov: float, ecran: Vector2) -> Vector2:
	var arriere: Vector3 = CameraSuivi.direction_pour(deg_to_rad(yaw), elevation)
	var droite: Vector3 = Vector3.RIGHT.rotated(Vector3.UP, deg_to_rad(yaw))
	var v: Vector3 = point - regard - arriere * distance
	var echelle: float = ecran.y * 0.5 / tan(deg_to_rad(fov * 0.5)) / maxf(-v.dot(arriere), 0.1)
	return ecran * 0.5 + Vector2(v.dot(droite), -v.dot(arriere.cross(droite))) * echelle


## Cadre au plus près, à partir de `distance_min`, tous les `points` dans le rectangle `place` de l’écran.
static func contenir(plateau: Plateau, points: Array[Vector3], place: Rect2, yaw: float, elevation: float, distance_min: float, recul_max: float = 40.0) -> void:
	var c: Dictionary = cadre(points, place, plateau.get_viewport().get_visible_rect().size, plateau.camera.fov, yaw, elevation, distance_min, recul_max)
	plateau.oeil.position = (c["regard"] as Vector3) - plateau.camera.decalage_regard.rotated(Vector3.UP, deg_to_rad(yaw))
	plateau.camera.regler_yaw(yaw)
	plateau.camera.suivre(plateau.oeil)
	plateau.camera.zoom(float(c["distance"]), elevation)


## Le point à regarder (`regard`) et la distance qui tiennent tous les `points` dans `place`.
static func cadre(points: Array[Vector3], place: Rect2, ecran: Vector2, fov: float, yaw: float, elevation: float, distance_min: float, recul_max: float = 40.0) -> Dictionary:
	var regard: Vector3 = Vector3.ZERO
	for p: Vector3 in points:
		regard += p / points.size()
	var distance: float = distance_min
	while distance < distance_min + recul_max:
		var boite: Rect2 = Rect2()
		for essai: int in range(6):    # décaler le regard change un peu la perspective : on y revient
			boite = Rect2(projeter(points[0], regard, yaw, distance, elevation, fov, ecran), Vector2.ZERO)
			for p: Vector3 in points:
				boite = boite.expand(projeter(p, regard, yaw, distance, elevation, fov, ecran))
			var ecart: Vector2 = (boite.get_center() - place.get_center()) * 2.0 * tan(deg_to_rad(fov * 0.5)) * distance / ecran.y
			regard += Vector3(ecart.x, 0.0, ecart.y / sin(deg_to_rad(elevation))).rotated(Vector3.UP, deg_to_rad(yaw))
		if boite.size.x <= place.size.x and boite.size.y <= place.size.y:
			break
		distance += 0.5
	return {"regard": regard, "distance": distance, "elevation": elevation}


## Le bord d’une case, vue de l’angle `yaw` : quatre points qui, à l’écran, la contiennent entière.
static func bords_case(plateau: Plateau, cid: String, yaw: float) -> Array[Vector3]:
	var res: Array[Vector3] = []
	for d: Vector3 in [Vector3.LEFT, Vector3.RIGHT, Vector3.FORWARD, Vector3.BACK]:
		res.append(plateau.donnees.position_case(cid) + d.rotated(Vector3.UP, deg_to_rad(yaw)) * RAYON_CASE + Vector3(0, Plateau.HAUT_CASE * 0.5, 0))
	return res


## La case, celles d’où l’on vient et celles où l’on va, sans les quais d’en face : ce que l’on regarde pour choisir sa route.
static func voisines(d: DonneesPlateau, cid: String) -> Array[String]:
	var res: Array[String] = [cid]
	for autre: String in d.ordre_ids:
		if autre != cid and autre != d.depart and (d.suivants(cid).has(autre) or d.suivants(autre).has(cid)) and d.position_case(autre).distance_to(d.position_case(cid)) < LIEN_MAX:
			res.append(autre)
	return res


## Le joueur choisit sa route : son carrefour entier dans la place libre. Suivi comme d’habitude, au milieu de l’écran, il avait
## une case à moitié sous sa carte.
static func carrefour(plateau: Plateau, pion: Pion) -> void:
	var yaw: float = plateau.yaw_pour_case(pion.case_id)
	var points: Array[Vector3] = [plateau.donnees.position_case(pion.case_id) + Vector3(0, Plateau.HAUT_CASE + HAUTEUR_PION, 0)]    # il y glisse peut-être encore
	for cid: String in voisines(plateau.donnees, pion.case_id):
		points.append_array(bords_case(plateau, cid, yaw))
	contenir(plateau, points, libre(false, false, plateau.get_viewport().get_visible_rect().size), yaw, plateau.camera.elevation_suivi_deg, plateau.camera.distance_suivi)


## Ces joueurs-là, tous à l’image : de près s’ils sont voisins, de haut s’ils sont aux quatre coins du plateau. `titre` : un titre
## de scène tient le haut.
static func joueurs(plateau: Plateau, ids: Array, titre: bool = false) -> void:
	var points: Array[Vector3] = []
	var a: Vector3 = Vector3.INF
	var b: Vector3 = -Vector3.INF
	var case_id: String = ""
	for id: Variant in ids:
		var pion: Pion = plateau.pions.get(str(id)) as Pion
		if pion == null or not pion.visible:
			continue
		case_id = pion.case_id if case_id == "" else case_id
		a = a.min(pion.position)
		b = b.max(pion.position)
		points.append(pion.position)
		points.append(pion.position + Vector3(0, HAUTEUR_PION * pion.scale.x, 0))
	if points.is_empty():
		return
	var pres: bool = a.distance_to(b) < VOISINS
	var place: Rect2 = libre(titre, false, plateau.get_viewport().get_visible_rect().size).grow(-40.0)
	contenir(plateau, points, place, plateau.yaw_pour_case(case_id) if pres else 0.0, 50.0 if pres else plateau.camera.elevation_ensemble_deg, 15.0, 75.0)


## La rangée de départ pendant « Qui commence ? » et l’ordre de passage : assez bas pour que le bandeau à huit noms et les
## noms des pions tiennent au-dessus des têtes.
static func rangee_de_depart(plateau: Plateau) -> void:
	var d: DonneesPlateau = plateau.donnees
	if d.places_depart.is_empty():
		return
	var n: int = maxi(plateau.joueurs.size(), 1)
	var points: Array[Vector3] = []
	for i: int in range(n):
		var pied: Vector3 = d.places_depart[PlaceDepart.place(d, i, n)] + Vector3(0, Plateau.HAUT_CASE, 0)
		points.append(pied)
		points.append(pied + Vector3(0, HAUTEUR_PION, 0))
	var place: Rect2 = ZoneEcran.sans_scores(HAUT_RANGEE, plateau.get_viewport().get_visible_rect().size)
	place.size.y = HAUTEUR_RANGEE
	contenir(plateau, points, place.grow_individual(-BORD_RANGEE, 0, -BORD_RANGEE, 0), plateau.yaw_pour_case(d.depart), Plateau.ELEVATION_DEPART, Plateau.DISTANCE_DEPART * 0.88)


## Vrai si ce point du monde se voit, dans la place libre de l’écran.
static func visible(plateau: Plateau, point: Vector3) -> bool:
	var c: Camera3D = plateau.camera
	if c == null or not c.is_inside_tree() or c.is_position_behind(point):
		return false
	return ZoneEcran.etiquettes(plateau.get_viewport().get_visible_rect().size).has_point(c.unproject_position(point))
