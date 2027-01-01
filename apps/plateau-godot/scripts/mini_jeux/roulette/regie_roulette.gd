class_name RegieRoulette
extends RefCounted
## La mise en scène de la roulette à tartes, en calculs purs : où chacun est assis, où va la caméra, comment le canon tourne et
## à quel instant tombe chaque effet. Tout dépend de l’heure et de `coup`, rien du hasard : une télé rechargée au milieu d’un
## tir retrouve la même image. Le fond de la table est à −Z ; la place libre, devant, est celle du salon.

const FOV: float = 40.0
## Par nombre de joueurs (de 0 à 10) : demi-ouverture du cercle (degrés), agrandissement de la table, taille des pions,
## distance de la caméra.
const DEMI_ARC: Array[float] = [0.0, 0.0, 52.0, 66.0, 80.0, 90.0, 98.0, 104.0, 108.0, 111.0, 114.0]
const LARGEURS: Array[float] = [1.0, 1.0, 1.0, 1.0, 1.04, 1.10, 1.17, 1.24, 1.31, 1.40, 1.49]
const ECHELLES: Array[float] = [1.42, 1.42, 1.42, 1.42, 1.36, 1.28, 1.2, 1.14, 1.08, 1.04, 1.0]
const RECULS: Array[float] = [12.4, 12.4, 12.4, 12.6, 13.0, 13.5, 14.0, 14.6, 15.2, 16.0, 16.8]
const PLONGEE: float = 35.0
## Mesures du modèle de la table (`roulette_table.glb`) : bord, dessus, cercle des places.
const RAYON_TABLE: float = 4.3
const HAUT_TABLE: float = 0.90
const RAYON_PLACES: float = 3.45
const HAUT_PLACE: float = 0.08
## Le banc des barbouillés, derrière la table : de là, les éliminés parient encore.
const RECUL_BANC: float = 2.1
const HAUT_BANC: float = 1.55
const PAS_BANC: float = 1.12
const ECHELLE_BANC: float = 0.80
const DECALAGE_BANC: float = 0.13    # par place, vers la droite : à gauche, il y a le stand
const ECHELLE_CANON: float = 0.82    # sa bouche arrive à la hauteur des visages
const APPROCHE_VISEE: float = 0.25  # jusqu’où la caméra avance avant le départ : le canon reste à l’image
const BOUCHE: float = 1.44           # de l’axe du canon à sa bouche
const HAUT_AXE: float = 1.44         # de la table à cet axe

static var _plans: Dictionary = {}   # le meilleur point de vue de chaque place, calculé une fois : [direction, distance]


static func _au(t: Array[float], n: int) -> float:
	return t[clampi(n, 0, t.size() - 1)]


static func largeur(n: int) -> float:
	return _au(LARGEURS, n)


static func rayon(n: int) -> float:
	return RAYON_PLACES * largeur(n)


static func echelle(n: int) -> float:
	return _au(ECHELLES, n)


## Angle d’une place, vu du dessus : 0 au fond, négatif à gauche, positif à droite (radians).
static func angle_place(i: int, n: int) -> float:
	if n <= 1:
		return 0.0
	return deg_to_rad(lerpf(-_au(DEMI_ARC, n), _au(DEMI_ARC, n), float(i) / float(n - 1)))


static func direction(angle: float) -> Vector3:
	return Vector3(sin(angle), 0.0, -cos(angle))


## Rotation Y qui tourne l’avant d’un modèle (+Z) vers cet angle.
static func lacet(angle: float) -> float:
	return PI - angle


## `ecart` : glissement le long du bord de la table (radians).
static func place(i: int, n: int, ecart: float = 0.0) -> Vector3:
	return direction(angle_place(i, n) + ecart) * rayon(n) + Vector3(0, HAUT_TABLE + HAUT_PLACE, 0)


## Quand tout se joue sur `sujet`, les autres se poussent le long de la table : personne ne veut être à côté. À neuf et dix, ils se
## poussent plus loin, et tous : sinon un voisin passe devant le sujet pendant la visée.
static func ecart(i: int, sujet: int, n: int) -> float:
	if i == sujet or n < 3:
		return 0.0
	var pas: float = 2.0 * deg_to_rad(_au(DEMI_ARC, n)) / float(n - 1)
	var loin: float = float(absi(i - sujet))
	return signf(float(i - sujet)) * (minf(pas * 0.55, 0.32) / loin if n < 9 else minf(pas * 0.8, 0.36) / sqrt(loin))


static func place_banc(i: int, n: int) -> Vector3:
	return Vector3((float(i) - float(n - 1) * 0.5) * PAS_BANC + DECALAGE_BANC * float(n), HAUT_BANC, -(RAYON_TABLE + RECUL_BANC) * largeur(n))


# ---------------------------------------------------------------- caméra

static func _viser(origine: Vector3, cible: Vector3) -> Transform3D:
	return Transform3D(Basis.IDENTITY, origine).looking_at(cible, Vector3.UP)


## Toute la table. `approche` : de 0 (large) à 1 (un pas en avant).
static func ensemble(n: int, approche: float = 0.0) -> Transform3D:
	var base: Basis = Basis(Vector3.RIGHT, deg_to_rad(-PLONGEE))
	var vise: Vector3 = Vector3(0, 1.55, -1.15 - 0.12 * float(clampi(n, 3, 10) - 3))
	return Transform3D(base, vise + base.z * (_au(RECULS, n) - (1.6 if n < 5 else 0.7) * approche))


## Le canon de près, l’entonnoir au milieu : la charge.
static func sur_canon(approche: float = 0.0) -> Transform3D:
	return _viser(Vector3(1.3, 5.6, 8.6 - 0.9 * approche), Vector3(0, 2.9, 0))


static func visage(i: int, n: int, ecart_: float = 0.0) -> Vector3:
	return place(i, n, ecart_) + Vector3(0, 0.80 * echelle(n), 0)


static func bouche(i: int, n: int) -> Vector3:
	return Vector3(0, HAUT_TABLE + HAUT_AXE * ECHELLE_CANON, 0) + direction(angle_place(i, n)) * BOUCHE * ECHELLE_CANON


## Un joueur et le canon qui le vise, dans la même image ; la tarte traverse. `approche` : de 0 à 1, au plus près du visage.
static func sur_convive(i: int, n: int, approche: float = 0.0) -> Transform3D:
	return _cadrer(i, n, _point_de_vue(i, n, true), true, approche)


## Un joueur vu de face : ses gadgets, sa victoire.
static func portrait(i: int, n: int, approche: float = 0.0) -> Transform3D:
	return _cadrer(i, n, _point_de_vue(i, n, false), false, approche)


static func _cadrer(i: int, n: int, vue: Array, tir: bool, approche: float) -> Transform3D:
	var v: Vector3 = visage(i, n)
	var vise: Vector3 = v.lerp(bouche(i, n), lerpf(0.40, 0.12, smoothstep(0.3, 1.0, approche))) if tir else v.lerp(Vector3(0, v.y, 0), 0.10)
	return _viser(v + (vue[0] as Vector3) * float(vue[1]) * lerpf(1.0, 0.72 if tir else 0.86, approche), vise)


## D’où regarder cette place. On essaie des points de vue tout autour, et on garde celui où le visage est entier et grand, le canon
## visible s’il vise, et aucun voisin devant ni plus gros que le sujet ; de préférence du côté du salon, le décor derrière.
static func _point_de_vue(i: int, n: int, tir: bool) -> Array:
	var cle: Vector3i = Vector3i(i, n, 1 if tir else 0)
	if _plans.has(cle):
		return _plans[cle]
	var axe: Vector3 = -direction(angle_place(i, n)) if tir else Vector3.BACK
	var mieux: Array = [Vector3.BACK, 6.0]
	var note: float = -INF
	for degres: int in range(-72, 73, 9):
		for haut: float in [0.16, 0.28, 0.42, 0.6]:
			for loin: float in [5.0, 6.0, 7.2, 8.4, 9.6]:
				var vue: Array = [(axe.rotated(Vector3.UP, deg_to_rad(degres)) + Vector3(0, haut, 0)).normalized(), loin]
				var ici: float = minf(noter(_cadrer(i, n, vue, tir, 0.0), i, n, tir), noter(_cadrer(i, n, vue, tir, APPROCHE_VISEE), i, n, tir)) + 0.35 * minf((vue[0] as Vector3).z, 0.4) - 0.45 * haut - (0.003 * absi(degres) if not tir else 0.0)
				if ici > note:
					note = ici
					mieux = vue
	_plans[cle] = mieux
	return mieux


## Calcule d’avance le point de vue d’une place : la scène le fait une place à la fois, pendant que rien ne presse.
static func preparer(etape: int, n: int) -> void:
	if etape < n * 2:
		_point_de_vue(etape / 2, n, etape % 2 == 0)


## Un disque à l’écran : (x, y, rayon), le bord de l’image à ±1,78 et ±1 ; `z` négatif si le point est derrière la caméra.
static func _disque(c: Transform3D, p: Vector3, rayon_m: float) -> Vector4:
	var q: Vector3 = p * c
	var f: float = 1.0 / tan(deg_to_rad(FOV * 0.5))
	return Vector4(q.x * f / -q.z, q.y * f / -q.z, rayon_m * f / -q.z, -q.z) if q.z < -0.3 else Vector4(0, 0, 0, -1)


## Au-dessus de 0 : rien ne gêne. Plus c’est haut, plus le sujet est grand.
static func noter(c: Transform3D, i: int, n: int, tir: bool) -> float:
	var r: float = 0.80 * echelle(n)
	var sujet: Vector4 = _disque(c, visage(i, n), r)
	if sujet.w < 0.0 or absf(sujet.x) + sujet.z > 1.5 or absf(sujet.y) + sujet.z > 0.92:
		return -9.0
	var note: float = sujet.z
	if tir:
		var b: Vector4 = _disque(c, bouche(i, n), 0.5)
		if b.w < 0.0 or absf(b.x) > 1.32 or absf(b.y) > 0.60:
			note -= 6.0
	for k: int in range(n):
		if k == i:
			continue
		var la: Vector3 = visage(k, n, ecart(k, i, n))
		var voisin: Vector4 = _disque(c, la, r)
		if voisin.w < 0.0:
			if (la - c.origin).length() < r + 0.4:
				note -= 4.0
			continue
		if absf(voisin.x) - voisin.z > 1.78 or absf(voisin.y) - voisin.z > 1.0:
			continue
		var couvre: float = 1.0 - Vector2(voisin.x - sujet.x, voisin.y - sujet.y).length() / (voisin.z + sujet.z)
		if couvre > 0.0 and voisin.w < sujet.w:
			note -= 1.5 + 4.0 * couvre
		note -= 3.0 * maxf(voisin.z / sujet.z - 1.05, 0.0)
	var d: Vector3 = direction(angle_place(i, n))
	for l: Vector2 in [Vector2(-0.8, 0.1), Vector2(0.2, 0.2), Vector2(1.1, 0.0), Vector2(-0.4, 1.2)]:    # la culasse, le ventre, la bouche, l’entonnoir
		var g: Vector4 = _disque(c, Vector3(0, HAUT_TABLE + (HAUT_AXE + l.y) * ECHELLE_CANON, 0) + d * l.x * ECHELLE_CANON, 0.95 * ECHELLE_CANON)
		if g.w > 0.0 and g.w < sujet.w:
			var couvre: float = 1.0 - Vector2(g.x - sujet.x, g.y - sujet.y).length() / (g.z + sujet.z)
			note -= 5.0 * maxf(couvre, 0.0)
	return note


## D’un plan à l’autre. Le point regardé glisse en même temps que la caméra : le sujet ne sort jamais du cadre en route.
static func melanger(a: Transform3D, b: Transform3D, x: float) -> Transform3D:
	if x <= 0.0 or x >= 1.0:
		return a if x <= 0.0 else b
	return _viser(a.origin.lerp(b.origin, x), _regarde(a).lerp(_regarde(b), x))


## Ce qu’un plan regarde : là où son axe passe à hauteur des visages.
static func _regarde(c: Transform3D) -> Vector3:
	var axe: Vector3 = -c.basis.z
	return c.origin + axe * clampf((2.0 - c.origin.y) / minf(axe.y, -0.05), 2.0, 16.0)


# ---------------------------------------------------------------- le canon

## Nombre de 0 à 1, toujours le même pour un même coup : varie les effets sans hasard.
static func de_du_coup(coup: int, sel: int = 0) -> float:
	return fposmod(sin(float(coup) * 12.9898 + float(sel) * 78.233) * 43758.5453, 1.0)


## Instant où le canon s’arrête sur la cible, dans un tir de `duree` secondes ; le reste est le silence.
static func arret(duree: float) -> float:
	return maxf(minf(duree * 0.68, duree - 0.7), duree * 0.5)


## Sens de la rotation : le canon passe d’abord par un voisin de la cible, pour le frisson.
static func sens(i: int, n: int, coup: int) -> float:
	if i <= 0:
		return -1.0
	if i >= n - 1:
		return 1.0
	return 1.0 if de_du_coup(coup, 1) < 0.5 else -1.0


## Angle du canon à `u` (0 : départ, 1 : arrêt) : il file, ralentit sur le voisin, hésite, puis tombe sur la cible.
static func angle_canon(u: float, depart: float, i: int, n: int, coup: int, duree: float) -> float:
	var s: float = sens(i, n, coup)
	var cible: float = angle_place(i, n)
	var x: float = clampf(u, 0.0, 1.0)
	var hesite: bool = duree >= 2.4
	var chemin: float = fposmod((cible - depart) * s, TAU) + (2.0 if hesite else 1.0) * TAU    # toujours dans le même sens
	if not hesite:
		return depart + s * chemin * (1.0 - pow(1.0 - x, 3.0))
	var pas: float = 2.0 * deg_to_rad(_au(DEMI_ARC, n)) / float(maxi(n - 1, 1))
	var retenue: float = pas * (0.62 if de_du_coup(coup, 2) < 0.5 else 0.96)
	if x < 0.70:
		return depart + s * (chemin - retenue) * (1.0 - pow(1.0 - x / 0.70, 2.6))
	var fin: float = depart + s * chemin
	if x < 0.86:    # il renifle le voisin, avance, revient
		return fin - s * retenue + s * pas * 0.16 * sin((x - 0.70) / 0.16 * TAU)
	var y: float = (x - 0.86) / 0.14 - 1.0
	return fin + s * retenue * (2.7 * y * y * y + 1.7 * y * y)    # il dépasse un peu, puis se cale


## Temps vraiment passé depuis l’image d’avant. Godot plafonne `delta` à huit pas de physique (0,13 s) : sur une machine qui
## dessine moins de huit images par seconde, la scène prendrait du retard sur le serveur.
static func temps_reel(delta: float, avant_ms: int) -> float:
	return maxf(delta, float(Time.get_ticks_msec() - avant_ms) / 1000.0) if delta > 0.12 and avant_ms > 0 else delta


# ---------------------------------------------------------------- le verdict

## Une fois sur trois, le canon tousse d’abord : tout le monde souffle une demi-seconde trop tôt.
static func fausse_alerte(coup: int, duree: float) -> float:
	return 0.62 if duree >= 2.8 and de_du_coup(coup, 3) < 0.36 else 0.0


## Deux fois sur cinq, une dernière goutte de crème tombe après coup.
static func goutte(coup: int) -> bool:
	return de_du_coup(coup, 4) < 0.4


static func depart_coup(coup: int, duree: float) -> float:
	return 0.10 + fausse_alerte(coup, duree)


## La tarte met une demi-seconde à traverser la table (ralenti) ; les confettis arrivent tout de suite.
static func impact(coup: int, duree: float, tarte: bool) -> float:
	return depart_coup(coup, duree) + (0.52 if tarte else 0.12)


## Instants de la charge, en secondes : [premier projectile, pas entre deux, début du mélange, fin du mélange].
static func charge(duree: float, nombre: int) -> Array[float]:
	var debut: float = minf(0.9, duree * 0.16)
	var melange: float = maxf(duree - 1.9, duree * 0.62)
	var pas: float = minf(0.55, (melange - debut - 0.35) / float(maxi(nombre, 1)))
	return [debut, pas, melange, maxf(duree - 0.55, melange + 0.3)]
