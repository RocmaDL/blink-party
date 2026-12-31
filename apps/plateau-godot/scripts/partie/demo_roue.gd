class_name DemoRoue
extends RefCounted
## La roue des mini-jeux dans la démonstration : `--moment=roue`, ou `--moment=roue:blind-test` pour choisir le jeu tiré.
## `--ecoule=6` : comme une télé rechargée six secondes après le début.

const JEUX: Dictionary = {
	"ca-va-sauter": "Ça va sauter", "roulette-a-tartes": "Roulette à tartes", "compte-juste": "Compte juste", "balade-mystere": "Balade ministère",
	"blind-test": "Blind test", "meme-pas-peur": "Mème pas peur", "tout-pour-ma-pomme": "Tout pour ma pomme", "trait-pour-trait": "Trait pour trait",
	"grand-quiz": "Grand quiz", "passager-clandestin": "Passager clandestin",
}


static func etat(tire: String, ecoule: float = 0.0, numero: int = 2) -> Dictionary:
	return {"numeroClin": numero, "roueMiniJeu": {"tireId": tire, "arretA": Time.get_ticks_msec() + 1000.0 * (Rythme.duree("roue_mini_jeu") - ecoule),
		"choix": JEUX.keys().map(func(id: String) -> Dictionary: return {"id": id, "nom": JEUX[id]})}}


static func moment(demo: DemoPartie, lequel: String) -> bool:
	if not lequel.begins_with("roue"):
		return false
	var ecoule: float = 0.0
	for a: String in OS.get_cmdline_user_args():
		if a.begins_with("--ecoule="):
			ecoule = float(a.trim_prefix("--ecoule="))
	demo.phase = "transition_mini_jeu"
	demo.actif = ""
	demo.etape = ""
	demo.roue = etat(lequel.get_slice(":", 1) if lequel.contains(":") else "ca-va-sauter", ecoule)
	demo.publier_etat()
	await demo.attendre(Rythme.duree("roue_mini_jeu") + Rythme.duree("roue_resultat") - ecoule)
	return true
