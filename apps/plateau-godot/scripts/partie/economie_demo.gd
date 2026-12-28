class_name EconomieDemo
extends RefCounted
## Règles d’argent de la démonstration, recopiées du serveur : c’est le SEUL endroit à changer.
## Source : `apps/server/src/moteur/reglages.json` ; `test_demo_honnete.gd` compare chaque valeur à ce fichier.

const PIECES_DEPART: int = 0
## Prix de base du Blink pour une partie de 8 tours, la durée de la démo (`prix_blink_par_tours`) ; puis hausse par Blink déjà
## possédé, en nombre de fois ce prix (20, 40, 60…).
const PRIX_BLINK: int = 20
const PRIX_BLINK_HAUSSE: float = 1.0
const CASE_BLINK_INITIALE: String = "P11"
## Le Blink ne se pose jamais à moins de tant de cases devant un joueur.
const DISTANCE_BLINK: int = 5
const CASE_BLEUE: int = 4
const CASE_ROUGE: int = 2
## Compensation : sac plein sur une case cadeau, ou aucun Blink à chiper.
const PIECES_SI_PLEIN: int = 3
const INVENTAIRE_MAX: int = 3
const IMMUNITE_VOL_TOURS: int = 2
## Prix de l’objet le moins cher de la Station.
const PRIX_OBJET: int = 11
const PRIX_OBJETS: Dictionary = {
	"de_double": 11, "de_choisi": 20, "main_baladeuse": 13, "bouclier": 11, "ancre": 13, "demi_tour": 13,
	"cle_navette": 11, "peau_de_banane": 11, "echangeur": 22,
}
## Attractions (`attractions` de reglages.json).
const PRIX_GRAINE: int = 5
const TOURNESOL_PRIX: int = 5
const CITERNE_DEPART: int = 10
const CITERNE_RESTE: int = 5
const CITERNE_MAX: int = 40
const PEAGE: int = 5
const POUSSES_PAR_JOUEUR: int = 2
const LUNETTE_PRIX: int = 10
const PIE_VOL: int = 5
const PIE_SUPPLEMENT_BLINK: int = 10
const CUEILLETTE_POMMES: int = 6
const CUEILLETTE_PAR_POMME: int = 3
const DUEL_MISE: int = 5
const CREPUSCULE_PART: float = 0.25
const CREPUSCULE_TOURS_MIN: int = 2
const CREPUSCULE_FACTEUR: int = 2
const CHAOS_PLUIE: int = 5
const CHAOS_FACTURE: int = 5
const CHAOS_POT_COMMUN: int = 1
const CHAOS_TAXE: int = 4
const CHAOS_TOURNEE: int = 1
const CHAOS_TOURNEE_MAX: int = 4
const CHAOS_RECUL: int = 3
const GAINS_MINI_JEU: Dictionary = {
	3: [15, 9, 4], 4: [15, 11, 8, 4], 5: [15, 12, 10, 7, 4], 6: [15, 13, 10, 8, 6, 4],
	7: [15, 13, 11, 9, 7, 6, 4], 8: [15, 14, 12, 10, 9, 7, 6, 4],
}


## Même calcul que `prixBlinkJoueur` côté serveur.
static func prix_blink(blinks: int) -> int:
	return roundi(PRIX_BLINK * (1.0 + PRIX_BLINK_HAUSSE * blinks))


## Premier tour du Crépuscule, comme `crepuscule-moteur.ts`.
static func debut_crepuscule(tours_total: int) -> int:
	return maxi(1, tours_total - maxi(CREPUSCULE_TOURS_MIN, ceili(tours_total * CREPUSCULE_PART)) + 1)


static func gain_mini_jeu(nb_joueurs: int, rang: int) -> int:
	var table: Array = GAINS_MINI_JEU.get(clampi(nb_joueurs, 3, 8), [])
	return int(table[clampi(rang - 1, 0, table.size() - 1)])
