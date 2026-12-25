class_name ZoneEcran
extends RefCounted
## Géométrie de l’écran de jeu, sans nœud ni rendu (testée par `test_zone_ecran.gd`) : où l’action a
## le droit de se trouver, et comment ranger des étiquettes qui se gênent. Unités du canevas
## (1920 × 1080, quelle que soit la définition de la télé : étirement `canvas_items`).

const TAILLE_REF: Vector2 = Vector2(1920, 1080)
## Zone sûre de DESIGN.md : 96 px sur les côtés, 54 px en haut et en bas.
const MARGE_X: float = 96.0
const MARGE_HAUT: float = 54.0
const MARGE_BAS: float = 54.0
const ECART: float = 24.0
## Place gardée pour le HUD : la colonne des scores pliée (jusqu’à 3 chiffres de pièces) à gauche, et la carte
## vedette (deux lignes de phrase) en bas. Vérifié par `test_textes_dans_leur_cadre.gd`.
const LARGEUR_COLONNE: float = 364.0
const HAUTEUR_VEDETTE: float = 216.0
## Place du téléphone que la page télé montre en bas à droite, touche T (`.telephone-tele` dans `tele.css`).
const TELEPHONE: Rect2 = Rect2(1520.0, 490.0, 304.0, 536.0)
## Vrai quand ce téléphone est montré : l’action se tient à sa gauche, et aucune étiquette ne va dessous.
static var telephone: bool = false


## Rectangle où tiennent toujours le dé et le pion que la caméra suit.
static func action(taille: Vector2 = TAILLE_REF) -> Rect2:
	var zone: Rect2 = etiquettes(taille)
	if telephone:
		zone.size.x -= TELEPHONE.size.x + ECART
	return zone


## Rectangle où tiennent le compteur, les bulles et les pseudos. Il va jusqu’à la marge de droite même quand le téléphone
## est montré : au-dessus de lui, la place est libre. Les étiquettes l’évitent comme le reste (`Interface.rects_occupes`).
## `colonne` faux : les scores sont cachés, leur place est libre.
static func etiquettes(taille: Vector2 = TAILLE_REF, colonne: bool = true) -> Rect2:
	var gauche: float = MARGE_X + (LARGEUR_COLONNE + ECART if colonne else 0.0)
	return Rect2(gauche, MARGE_HAUT, taille.x - gauche - MARGE_X, taille.y - MARGE_HAUT - MARGE_BAS - HAUTEUR_VEDETTE - ECART)


## Toute la place, d’une marge à l’autre, sous un titre qui finit en `haut` : pour un plan sans scores ni carte vedette.
static func sans_scores(haut: float, taille: Vector2 = TAILLE_REF) -> Rect2:
	var droite: float = TELEPHONE.position.x - ECART if telephone else taille.x - MARGE_X
	return Rect2(MARGE_X, haut, droite - MARGE_X, taille.y - MARGE_BAS - haut)


## Ramène un rectangle (centre, demi-taille) à l’intérieur de `zone`.
static func borner(centre: Vector2, demi: Vector2, zone: Rect2) -> Vector2:
	var mini: Vector2 = zone.position + demi
	var maxi_: Vector2 = zone.end - demi
	return Vector2(
		clampf(centre.x, mini.x, maxf(mini.x, maxi_.x)),
		clampf(centre.y, mini.y, maxf(mini.y, maxi_.y)))


## Range des étiquettes : `souhaits` dans l’ordre de priorité, `interdits` déjà occupés. Chaque étiquette va
## à la place libre la plus proche de son souhait (vers le haut de préférence : dessous, elle cacherait le
## pion). Renvoie un rectangle par souhait ; un rectangle vide veut dire « pas de place à moins de `portee` px ».
static func ranger(souhaits: Array[Rect2], interdits: Array[Rect2], zone: Rect2, ecart: float, portee: float) -> Array[Rect2]:
	var res: Array[Rect2] = []
	var pris: Array[Rect2] = interdits.duplicate()
	for s: Rect2 in souhaits:
		var place: Rect2 = _place_libre(s, pris, zone, ecart, portee)
		res.append(place)
		if place.has_area():
			pris.append(place)
	return res


static func _place_libre(souhait: Rect2, pris: Array[Rect2], zone: Rect2, ecart: float, portee: float) -> Rect2:
	var demi: Vector2 = souhait.size * 0.5
	var depart: Rect2 = Rect2(borner(souhait.get_center(), demi, zone) - demi, souhait.size)
	if _libre(depart, pris, ecart):
		return depart if depart.get_center().distance_to(souhait.get_center()) <= portee else Rect2()
	# candidats : contre chacun des bords des rectangles pris, à la hauteur ou à l’abscisse voulue
	var xs: Array[float] = [depart.position.x]
	var ys: Array[float] = [depart.position.y]
	for p: Rect2 in pris:
		if p.grow(portee + souhait.size.x).intersects(depart):
			xs.append(p.position.x - souhait.size.x - ecart)
			xs.append(p.end.x + ecart)
			ys.append(p.position.y - souhait.size.y - ecart)
			ys.append(p.end.y + ecart)
	var meilleur: Rect2 = Rect2()
	var cout_min: float = INF
	for y: float in ys:
		for x: float in xs:
			var d: Vector2 = Vector2(x, y) - souhait.position
			# descendre compte triple dans le choix : une étiquette plus basse que sa tête couvre un visage
			var cout: float = Vector2(d.x, d.y * (3.0 if d.y > 0.0 else 1.0)).length()
			if cout >= cout_min or Vector2(d.x, d.y * (1.6 if d.y > 0.0 else 1.0)).length() >= portee:
				continue
			var r: Rect2 = Rect2(Vector2(x, y), souhait.size)
			if zone.encloses(r) and _libre(r, pris, ecart):
				meilleur = r
				cout_min = cout
	return meilleur


static func _libre(r: Rect2, pris: Array[Rect2], ecart: float) -> bool:
	var g: Rect2 = r.grow(ecart - 0.5)
	for p: Rect2 in pris:
		if g.intersects(p):
			return false
	return true
