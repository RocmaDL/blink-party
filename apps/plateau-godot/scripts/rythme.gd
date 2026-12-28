class_name Rythme
extends RefCounted
## Table de rythme partagée (`packages/shared/src/rythme.json`, copiée dans
## `res://donnees/rythme.json` par l’export). Durées en secondes.
##
## D’où viennent les valeurs (22/12/2026, retour de Rocma : « ça va toujours aussi très vite ») :
## une phrase courte, toujours affichée au même endroit, demande `lecture()` = 1 s pour la remarquer
## + 0,35 s par mot (le débit déjà retenu par le serveur pour les notions, `notions.ts`).
## - `annonce_joueur` 2,5 : « Au tour de Léa », 4 mots = 2,4 s ; la caméra voyage pendant ce temps.
## - `de` 3 : 1,75 s de roulement, dont 0,6 s où le dé hésite entre deux faces ; le résultat s’écrit alors, et le dé reste immobile
##   1 s. Le partage est dans `De3D` (`ARRET`, `REBOND`, `DISPARITION`).
## - `saut_case` 0,7 : le temps de dire « un, deux, trois » avec le compteur (0,45 s allait plus vite que la voix).
## - `vol_navette` 5,6 : un trajet en navette, somme des cinq `navette_*`. Embarquement 1,2 (deux bonds, on voit qui
##   monte), plongée 1 et sortie 1 (la trappe s’ouvre, le vaisseau passe), caméra 1,6 (elle glisse d’un quai à l’autre
##   sans perdre le spectateur), dépose 0,8. Le serveur n’attend que la somme.
## - `arrivee_case` 0,6 : le pion est arrêté, rien d’autre ne bouge ; l’effet vient ensuite.
## - `effet_case` 3 : « Case bleue : Léa gagne 4 pièces. », 6 mots = 3,1 s, et la phrase reste pendant `fin_joueur`.
## - `chaos` 7 (28/12/2026) : alerte 1, roulette des sorts 3, verdict 1,5, le coup 1, soit 6,6 s, plus la marge d’une télé lente
##   (`SceneChaos.duree_s`). La plus longue réplique (3,7 s) part au verdict et déborde d’une seconde sur les pièces qui suivent.
## - `pause_action` 0,4 : silence entre deux actions, pour n’en suivre qu’une à la fois.
## - `paris_min` 5 : le temps laissé aux autres pour parier sur un dé, même si le joueur actif lance aussitôt. Compté par le serveur ;
##   les gains et les pertes (événement `paris`) n’ajoutent aucune durée, ils s’affichent pendant que le pion part.
## - Carrefours et attractions (22/12/2026, conception « plateau-carrefours-et-attractions ») : `attraction_arrivee` 1,6, la caméra
##   rejoint l’attraction ; `cueillette_pomme` 1,6, une pomme tremble puis tombe ; `cueillette_fin` 2,4 ; `pie_vol` 4, aller et
##   retour de l’oiseau ; `pousse_plantee` 2,4 ; `pousse_peage` 1,4, en marchant, sans silence après ; `tournesol_tourne` 2,4 ;
##   `citerne_videe` 4,5 ; `duel_annonce` 2,4 ; `duel_des` 4, deux dés de 3 s puis le vainqueur ; `crepuscule` 6.
## - Plus aucun temps de réponse sur le plateau (28/12/2026) : la table attend celui qui choisit.
## - `secours_marge` 8 : ce qu’un moment peut durer de plus que prévu avant que le serveur passe sans la télé.
##   Sans effet quand tout va bien : la partie avance dès que la télé a fini.

const CHEMIN: String = "res://donnees/rythme.json"
const PAR_DEFAUT: Dictionary = {
	"annonce_joueur": 2.5, "de": 3.0, "saut_case": 0.7, "arrivee_case": 0.6, "effet_case": 3.0,
	"chaos": 7.0, "achat_blink": 5.2, "blink_deplace": 3.0, "deplacement_force": 2.6, "pause_action": 0.4,
	"scene_max": 8.0, "fin_joueur": 1.0, "debut_tour": 10.0,
	"paris_min": 5.0, "secours_marge": 8.0, "auto_absent": 1.5,
	"vol_navette": 5.6, "navette_embarquement": 1.2, "navette_plongee": 1.0, "navette_camera": 1.6, "navette_sortie": 1.0, "navette_depose": 0.8,
	"visite_partie": 9.0, "ordre_par_joueur": 0.7, "ordre_liste": 3.0,
	"attraction_arrivee": 1.6, "cueillette_pomme": 1.6, "cueillette_fin": 2.4,
	"pie_vol": 4.0, "pousse_plantee": 2.4, "pousse_peage": 1.4, "tournesol_tourne": 2.4, "citerne_videe": 4.5, "duel_annonce": 2.4, "duel_des": 4.0,
	"crepuscule": 6.0,
}
const LECTURE_BASE_S: float = 1.0
const LECTURE_PAR_MOT_S: float = 0.35
static var _table: Dictionary = {}


static func duree(cle: String) -> float:
	if _table.is_empty():
		_table = PAR_DEFAUT.duplicate()
		if FileAccess.file_exists(CHEMIN):
			var d: Variant = JSON.parse_string(FileAccess.get_file_as_string(CHEMIN))
			if typeof(d) == TYPE_DICTIONARY:
				_table.merge(d as Dictionary, true)
	return float(_table.get(cle, 0.0))


## Temps de lecture d’une phrase courte (la ponctuation isolée par une espace ne compte pas pour un mot).
static func lecture(texte: String) -> float:
	var mots: int = 0
	for m: String in texte.replace("\u00A0", " ").replace("\n", " ").split(" ", false):
		if m.length() > 1 or m.is_valid_int() or m.to_lower() in ["à", "a", "y"]:
			mots += 1
	return LECTURE_BASE_S + LECTURE_PAR_MOT_S * mots
