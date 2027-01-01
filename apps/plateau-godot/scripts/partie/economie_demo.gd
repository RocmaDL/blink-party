class_name EconomieDemo
extends RefCounted
## Règles d’argent de la démonstration, recopiées du serveur : c’est le SEUL endroit à changer.
## Source : `apps/server/src/moteur/reglages.json` ; `test_demo_honnete.gd` compare chaque valeur à ce fichier.

const PIECES_DEPART: int = 0
## Prix du premier Blink acheté par la table, du deuxième, puis de tous les suivants : le même pour tout le monde.
const PRIX_BLINK_PALIERS: Array[int] = [20, 30, 40]
const BLINKS_MAX: int = 4
## Le Blink ne se pose jamais à moins de tant de cases devant un joueur.
const DISTANCE_BLINK: int = 5
const CASE_BLEUE: int = 4
const CASE_ROUGE: int = 2
const CASE_PETITE: int = 2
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
## Péage d’une Pousse qui ne grandit pas (ancien plateau), puis d’un semis, d’une pousse et d’une citrouille.
const PEAGE: int = 5
const PEAGE_STADES: Array[int] = [3, 5, 8]
const POUSSES_PAR_JOUEUR: int = 2
const POUSSES_PAR_JOUEUR_DES_5: int = 1
const LUNETTE_PRIX: int = 10
const PIE_VOL: int = 5
const PIE_SUPPLEMENT_BLINK: int = 10
const CUEILLETTE_POMMES: int = 6
const CUEILLETTE_PAR_POMME: int = 3
const DUEL_MISE: int = 5
const CREPUSCULE_FACTEUR: int = 2
## Les nombres de chaque sort du Chaos ; les autres n’en ont pas.
const CHAOS: Dictionary = {
	"braquage": {"part": 0.5, "max": 25}, "impot": {"part": 0.25}, "bombe": {"pieces": 10, "cases": 5}, "recul": {"cases": 10},
	"jackpot": {"pieces": 25}, "robin": {"pieces": 12}, "pluie": {"pieces": 10}, "teleport_blink": {"cases": 3},
}
const GAINS_MINI_JEU: Dictionary = {
	3: [15, 9, 4], 4: [15, 11, 8, 4], 5: [15, 12, 10, 7, 4], 6: [15, 13, 10, 8, 6, 4],
	7: [15, 13, 11, 9, 7, 6, 4], 8: [15, 14, 12, 10, 9, 7, 6, 4],
	9: [15, 14, 12, 11, 10, 8, 7, 5, 4], 10: [15, 14, 13, 11, 10, 9, 8, 6, 5, 4],
}


## Même calcul que `prixPleinBlink` côté serveur : `achats` est le nombre de Blinks déjà achetés par toute la table.
static func prix_blink(achats: int) -> int:
	return PRIX_BLINK_PALIERS[mini(achats, PRIX_BLINK_PALIERS.size() - 1)]


## Premier tour du Crépuscule sur ce plateau, comme `crepuscule-moteur.ts` : la dernière nouveauté.
static func debut_crepuscule(tours_total: int, d: DonneesPlateau) -> int:
	return Evolution.tour_nouveaute("final", tours_total, d)


static func gain_mini_jeu(nb_joueurs: int, rang: int) -> int:
	var table: Array = GAINS_MINI_JEU.get(clampi(nb_joueurs, 3, 10), [])
	return int(table[clampi(rang - 1, 0, table.size() - 1)])
