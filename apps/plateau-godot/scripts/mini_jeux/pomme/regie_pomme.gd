class_name RegiePomme
extends RefCounted
## La mise en scène de « Tout pour ma pomme », en calculs purs : où sont le coffre et les cloches, d’où on les regarde, à quel
## instant du bilan tombe chaque effet. Les cloches, elles, se lèvent à l’heure écrite par le serveur (`leveeMs`). Tout dépend de
## la vue et de l’heure : une télé rechargée retrouve la même image.

## Après la cloche : la main jaillit, puis elle est sur le coffre (s).
const MAIN_PART: float = 0.10
const MAIN_ARRIVE: float = 0.36
## La lumière va d’un joueur au suivant juste avant que sa cloche se lève ; la caméra ne s’approche que de la dernière.
const APPROCHE: float = 0.35
const GROS_PLAN: float = 0.45
## Bilan (s) : le verdict s’écrit, le coffre répond, les pièces volent, puis les comptes changent.
const VERDICT: float = 0.12
const REPONSE: float = 0.40
const CHOC: float = 0.32        # les mains se cognent d’abord : le coffre s’ouvre plus tard
const VOL: float = 0.62
const PAS_VOL: float = 0.028
const COMPTES: float = 0.85     # depuis la réponse
const MONTEE: float = 0.90
const HAUT_PLATEAU: float = 1.04     # dessus du plateau tournant
const AVANCE_CLOCHE: float = 1.3     # de la place du joueur vers le milieu de la table
const COFFRE: Vector3 = Vector3(0, HAUT_PLATEAU, 0)

static var _plans: Dictionary = {}


static func oublier() -> void:
	_plans.clear()


# ---------------------------------------------------------------- places

static func place_cloche(i: int, n: int) -> Vector3:
	return RegieRoulette.direction(RegieRoulette.angle_place(i, n)) * (RegieRoulette.rayon(n) - AVANCE_CLOCHE) + Vector3(0, RegieRoulette.HAUT_TABLE + 0.02, 0)


## De quel côté part une cloche : le long de la table, vers le devant, où il n’y a pas de visage.
static func echappee(i: int, n: int) -> Vector3:
	var a: float = RegieRoulette.angle_place(i, n)
	return Vector3(cos(a), 0, sin(a)) * (1.0 if a >= 0.0 else -1.0)


## 0 à 1, avec un dépassement puis un retour : la main à ressort.
static func ressort(x: float) -> float:
	var u: float = clampf(x, 0.0, 1.0) - 1.0
	return 1.0 + 2.7 * u * u * u + 1.7 * u * u


# ---------------------------------------------------------------- caméra

## Toute la table, d’un peu plus haut que d’habitude : les couvercles ouverts ne cachent aucun visage. Moins on est, plus le coffre
## est grand devant celui du fond.
static func annonce(n: int, approche: float) -> Transform3D:
	var c: Transform3D = RegieRoulette.ensemble(n, approche)
	var recul: float = RegieRoulette._au(RegieRoulette.RECULS, n) - (1.6 if n < 5 else 0.7) * approche
	var vise: Vector3 = c.origin - c.basis.z * recul
	var base: Basis = Basis(Vector3.RIGHT, -deg_to_rad(RegieRoulette.PLONGEE + lerpf(11.0, 7.0, clampf((n - 3) / 5.0, 0.0, 1.0)) * approche))
	return Transform3D(base, vise + base.z * recul)


## Un disque de `_disque`, en pixels sur 1920 × 1080 : centre et rayon.
static func en_pixels(d: Vector4) -> Vector3:
	return Vector3(960.0 + d.x * 540.0, 540.0 - d.y * 540.0, d.z * 540.0)


## Un point de vue où tous les `sujets` sont entiers à l’image, au plus près, sans rien devant eux. `sujets` et `genes` :
## (x, y, z, rayon). Cherché une fois par `cle`.
static func vue_sur(cle: String, sujets: Array[Vector4], genes: Array[Vector4]) -> Transform3D:
	if _plans.has(cle):
		return _plans[cle]
	var vise: Vector3 = Vector3.ZERO
	for s: Vector4 in sujets:
		vise += Vector3(s.x, s.y, s.z) / float(sujets.size())
	var mieux: Transform3D = RegieRoulette.ensemble(8, 1.0)
	var note: float = -INF
	for degres: int in range(-90, 91, 15):
		for haut: float in [0.38, 0.55, 0.75, 1.0]:
			for loin: float in [6.5, 7.8, 9.2, 10.8]:
				var d: Vector3 = (Vector3.BACK.rotated(Vector3.UP, deg_to_rad(degres)) + Vector3(0, haut, 0)).normalized()
				var c: Transform3D = RegieRoulette._viser(vise + d * loin, vise - Vector3(0, 0.25, 0))
				var ici: float = noter(c, sujets, genes) - 0.12 * loin - 0.0022 * absi(degres) - 0.25 * haut
				if ici > note:
					note = ici
					mieux = c
	_plans[cle] = mieux
	return mieux


## 0 : tout est dans l’image et rien n’est caché. Plus c’est bas, plus ça gêne.
static func noter(c: Transform3D, sujets: Array[Vector4], genes: Array[Vector4]) -> float:
	var note: float = 0.0
	for i: int in range(sujets.size()):
		var s: Vector4 = _disque(c, sujets[i])
		if s.w < 0.0:
			return -99.0
		note -= 8.0 * maxf(absf(s.x) + s.z - 1.68, 0.0) + 8.0 * maxf(s.y + s.z - 0.80, 0.0) + 8.0 * maxf(-s.y + s.z - 0.78, 0.0)
		for g: Vector4 in genes:
			note -= 5.0 * _cache(_disque(c, g), s)
		for k: int in range(sujets.size()):
			if k != i:
				note -= 1.6 * _cache(_disque(c, sujets[k]), s)
	return note


static func _disque(c: Transform3D, s: Vector4) -> Vector4:
	return RegieRoulette._disque(c, Vector3(s.x, s.y, s.z), s.w)


## Part de `derriere` que `devant` recouvre, de 0 à 1.
static func _cache(devant: Vector4, derriere: Vector4) -> float:
	if devant.w < 0.0 or devant.w >= derriere.w:
		return 0.0
	return maxf(1.0 - Vector2(devant.x - derriere.x, devant.y - derriere.y).length() / (devant.z + derriere.z), 0.0)


static func boule_pion(i: int, n: int) -> Vector4:
	var v: Vector3 = RegieRoulette.visage(i, n)
	return Vector4(v.x, v.y, v.z, 0.80 * RegieRoulette.echelle(n))


static func boule_cloche(i: int, n: int) -> Vector4:
	var p: Vector3 = place_cloche(i, n)
	return Vector4(p.x, p.y + 0.4, p.z, 0.5)


static func boule_coffre() -> Vector4:
	return Vector4(COFFRE.x, COFFRE.y + 0.7, COFFRE.z, 1.05)


## Une cloche qui se lève : son joueur, elle, et le coffre qu’elle vise.
static func vue_cloche(i: int, n: int) -> Transform3D:
	var genes: Array[Vector4] = []
	for k: int in range(n):
		if k != i:
			genes.append(boule_pion(k, n))
	var sujets: Array[Vector4] = [boule_pion(i, n), boule_cloche(i, n), boule_coffre()]
	return vue_sur("c%d/%d" % [i, n], sujets, genes)
