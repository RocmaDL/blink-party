class_name Evolution
extends RefCounted
## Le plateau évolue : au premier tour, des cases +4 et +2, le Blink et ce que le plateau a dès le départ ; le reste arrive par
## paliers. Chaque plateau dit lui-même quand s’ouvrent ses nouveautés et quelles cases elles ouvrent (`DonneesPlateau.ouverture`,
## `ouvre_cases`). Copie de `packages/shared/src/evolution.ts` (fonctions pures) ; `tests/test_evolution.gd` compare les deux.
##
## `ouvertes` : liste d’identifiants de nouveautés, ou `null` si le serveur n’en parle pas (tout est alors ouvert). `d` : le plateau.

## Toutes les nouveautés, dans l’ordre où on les annonce quand deux arrivent au même tour. Aucun plateau ne les a toutes.
const NOUVEAUTES: Array[String] = ["rouges", "paris", "navettes", "boutique", "jardin", "chaos", "attractions", "pie", "final"]
## Tour d’une nouveauté que le plateau n’a pas (`Infinity` dans la source).
const JAMAIS: int = 1 << 30
## Aspect d’une case encore fermée : +2 pièces.
const FERMEE: String = "petite"
## Objets qui ne servent à rien sans leur mécanique.
const MECANIQUE_DE_OBJET: Dictionary = {"cle_navette": "navettes", "graine": "pousses"}


## Tour où s’ouvre cette nouveauté : jamais au premier, au plus tard au dernier. `JAMAIS` si le plateau ne l’a pas.
static func tour_nouveaute(id: String, tours_total: int, d: DonneesPlateau) -> int:
	if not d.ouverture.has(id):
		return JAMAIS
	if tours_total <= 1:
		return 1
	return mini(tours_total, maxi(2, 1 + floori(float(d.ouverture[id]) * (tours_total - 1) + 0.5)))    # `Math.round` de JavaScript


static func du_tour(tour: int, tours_total: int, d: DonneesPlateau) -> Array:
	return NOUVEAUTES.filter(func(id: String) -> bool: return tour_nouveaute(id, tours_total, d) == tour)


static func ouvertes_au(tour: int, tours_total: int, d: DonneesPlateau) -> Array:
	return NOUVEAUTES.filter(func(id: String) -> bool: return tour_nouveaute(id, tours_total, d) <= tour)


## Cette nouveauté compte-t-elle déjà ? Oui si elle est ouverte, si le serveur n’en parle pas, ou si elle n’a pas de palier sur ce
## plateau : ce qu’il a sans l’annoncer est là dès le premier tour (les navettes de Port-Brume).
static func active(id: String, ouvertes: Variant, d: DonneesPlateau) -> bool:
	return ouvertes == null or (ouvertes as Array).has(id) or not d.ouverture.has(id)


## Nouveauté qui apporte les duels : la Pie là où elle a son palier, sinon les attractions.
static func palier_duels(d: DonneesPlateau) -> String:
	return "pie" if d.ouverture.has("pie") else "attractions"


## Nouveauté qui permet de payer le Grand Tournesol : le jardin là où il a son palier, sinon les attractions.
static func palier_tournesol(d: DonneesPlateau) -> String:
	return "jardin" if d.ouverture.has("jardin") else "attractions"


## Ce que la case montre et fait : son type, ou `petite` tant qu’elle est fermée.
static func type_visible(type: String, ouvertes: Variant, d: DonneesPlateau) -> String:
	var cle: String = ouverture_de(type, d)
	return type if cle == "" or ouvertes == null or (ouvertes as Array).has(cle) else FERMEE


## Nouveauté qui ouvre ce type de case sur ce plateau ; "" si la case est ouverte dès le premier tour.
static func ouverture_de(type: String, d: DonneesPlateau) -> String:
	return str(d.ouvre_cases.get(type, ""))


## Cet objet existe-t-il sur ce plateau ? Pas de Clé de navette sans navettes, pas de Graine sans Pousses.
static func objet_existe(objet: String, d: DonneesPlateau) -> bool:
	return not MECANIQUE_DE_OBJET.has(objet) or d.a_mecanique(str(MECANIQUE_DE_OBJET[objet]))


## Objets vendus : trois simples à l’ouverture, trois de plus au palier Chaos, les derniers au palier final.
static func objets_en_vente(ouvertes: Variant, d: DonneesPlateau) -> Array:
	if ouvertes != null and not (ouvertes as Array).has("boutique"):
		return []
	var o: Array = ["de_double", "bouclier", "peau_de_banane"]
	if ouvertes == null or (ouvertes as Array).has("chaos"):
		o += ["ancre", "main_baladeuse", "demi_tour"]
	if ouvertes == null or (ouvertes as Array).has("final"):
		o += ["cle_navette", "de_choisi", "echangeur"]
	return o.filter(func(objet: String) -> bool: return objet_existe(objet, d))
