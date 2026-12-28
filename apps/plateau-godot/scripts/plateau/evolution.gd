class_name Evolution
extends RefCounted
## Le plateau évolue : au premier tour, des cases +4 et +2, le Blink et la Citerne ; le reste arrive par paliers.
## Copie de `packages/shared/src/evolution.ts` (fonctions pures) ; `tests/test_evolution.gd` compare les deux.
##
## `ouvertes` : liste d’identifiants de nouveautés, ou `null` si le serveur n’en parle pas (tout est alors ouvert).

const NOUVEAUTES: Array[String] = ["rouges", "paris", "navettes", "boutique", "chaos", "attractions", "final"]
## Place de chaque nouveauté dans la partie, de 0 (premier tour) à 1 (dernier tour).
const PLACE: Dictionary = {
	"rouges": 0.15, "paris": 0.25, "navettes": 0.3, "boutique": 0.45, "chaos": 0.6, "attractions": 0.75, "final": 0.9,
}
## Type de case -> nouveauté qui l’ouvre ; absent : ouverte dès le premier tour.
const OUVERTURE: Dictionary = {
	"rouge": "rouges", "boutique": "boutique", "cadeau": "boutique", "chaos": "chaos",
	"serre": "attractions", "lunette": "attractions", "cueillette": "attractions", "vol_blink": "attractions",
}
## Aspect d’une case encore fermée : +2 pièces.
const FERMEE: String = "petite"


static func ouverte(id: String, ouvertes: Variant) -> bool:
	return ouvertes == null or (ouvertes as Array).has(id)


## Ce que la case montre et fait : son type, ou `petite` tant qu’elle est fermée.
static func type_visible(type: String, ouvertes: Variant) -> String:
	return type if not OUVERTURE.has(type) or ouverte(str(OUVERTURE[type]), ouvertes) else FERMEE


## Tour où s’ouvre cette nouveauté : jamais au premier, au plus tard au dernier.
static func tour_nouveaute(id: String, tours_total: int) -> int:
	if tours_total <= 1:
		return 1
	return mini(tours_total, maxi(2, 1 + floori(float(PLACE[id]) * (tours_total - 1) + 0.5)))    # `Math.round` de JavaScript


static func du_tour(tour: int, tours_total: int) -> Array:
	return NOUVEAUTES.filter(func(id: String) -> bool: return tour_nouveaute(id, tours_total) == tour)


static func ouvertes_au(tour: int, tours_total: int) -> Array:
	return NOUVEAUTES.filter(func(id: String) -> bool: return tour_nouveaute(id, tours_total) <= tour)


## Objets vendus à la Station : trois à l’ouverture, six au palier Chaos, les neuf au palier final.
static func objets_en_vente(ouvertes: Variant) -> Array:
	if not ouverte("boutique", ouvertes):
		return []
	var o: Array = ["de_double", "bouclier", "peau_de_banane"]
	if ouverte("chaos", ouvertes):
		o += ["ancre", "main_baladeuse", "demi_tour"]
	if ouverte("final", ouvertes):
		o += ["cle_navette", "de_choisi", "echangeur"]
	return o
