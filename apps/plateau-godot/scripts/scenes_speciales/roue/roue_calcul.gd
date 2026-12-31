class_name RoueCalcul
extends RefCounted
## La roue des mini-jeux : des calculs purs, les mêmes que la page (`apps/web/src/lib/roue.ts`, comparés par `test_roue.gd`). Le
## serveur a déjà tiré, la roue ne fait que s’arrêter au bon endroit.
##
## Quatre temps : elle recule d’un rien, part à fond, ralentit, puis bute sur le dernier clou. La languette plie, le clou passe,
## et la roue tombe dans le bon quartier.

## Tours complets avant de se poser.
const TOURS: int = 4
## Élan pris à reculons (degrés).
const RECUL: float = 9.0
## Un clou touche la languette de tant de degrés avant le sommet à autant après.
const CONTACT: float = 3.5
## Fin de chaque temps, en part de la durée.
const ELAN: float = 0.07
const BUTE: float = 0.68
const LACHE: float = 0.87


## De 0 à 1, sans à-coup aux deux bouts.
static func doux(x: float) -> float:
	var b: float = clampf(x, 0.0, 1.0)
	return b * b * (3.0 - 2.0 * b)


## Angle (degrés) où le quartier `index` sur `n` est en haut.
static func angle_arret(index: int, n: int) -> float:
	return TOURS * 360.0 - index * 360.0 / n


## Angle de la roue à la part `u` de sa course (0 à 1).
static func angle(u: float, index: int, n: int) -> float:
	var arret: float = angle_arret(index, n)
	var clou: float = arret - 180.0 / n    # le clou entre l’avant-dernier quartier et le bon est au sommet
	if u <= 0.0:
		return 0.0
	if u < ELAN:
		return -RECUL * doux(u / ELAN)
	if u < BUTE:
		var x: float = (u - ELAN) / (BUTE - ELAN)
		return -RECUL + (clou - CONTACT + RECUL) * (1.0 - pow(1.0 - x, 2.6))
	if u < LACHE:
		return clou - CONTACT + 2.0 * CONTACT * doux((u - BUTE) / (LACHE - BUTE))
	if u >= 1.0:
		return arret
	# elle tombe dans le quartier, dépasse un peu, revient
	var y: float = (u - LACHE) / (1.0 - LACHE)
	return arret - (180.0 / n - CONTACT) * exp(-4.5 * y) * cos(2.1 * PI * y) * (1.0 - y * y)


## Position du clou le plus proche par rapport à la languette (degrés) : négative avant le sommet, positive après.
static func ecart_clou(a: float, n: int) -> float:
	var pas: float = 360.0 / n
	var reste: float = fposmod(a + pas * 0.5, pas)
	return reste - pas if reste > pas * 0.5 else reste


## Combien de clous sont passés sous la languette depuis le départ.
static func clous_passes(a: float, n: int) -> int:
	return floori((a + 180.0 / n) / (360.0 / n))


## Approche de la caméra, de 0 (toute la roue) à 1 (le quartier en grand).
static func approche(u: float) -> float:
	return doux((u - 0.42) / 0.36)


## Au-delà de huit jeux, les quartiers se resserrent : noms et personnages rétrécissent d’autant.
static func echelle_quartier(n: int) -> float:
	return 1.0 if n <= 8 else tan(PI / n) / tan(PI / 8.0)
