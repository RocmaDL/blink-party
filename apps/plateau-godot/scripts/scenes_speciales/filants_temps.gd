class_name FilantsTemps
extends RefCounted
## Le déroulé de la remise des Blinks filants (phase « bonus_fin »), en secondes depuis le début de la phase : fonctions pures.
## Mêmes instants que la page télé (`apps/web/src/lib/filants.ts`) et que le serveur, qui ajoute le Blink du gagnant à 11 s :
## une télé rechargée au milieu retombe sur le bon prix, au bon moment.

const INTRO: float = 4.0
const PAR_PRIX: float = 15.0
const TIRAGE: float = 8.0
## Dans un prix : on lit son nom et sa raison, le Blink traverse le ciel, il se pose, puis on voit pourquoi.
const VOL: float = 6.0
const GAGNANT: float = 11.0
const TOP: float = 12.0
const RANGE: float = 14.3
## À plusieurs gagnants : un Blink chacun, l’un après l’autre. Le dernier se pose à `GAGNANT`, même à huit.
const ECART_MAX: float = 0.9
const FENETRE: float = 3.5


static func duree(nb_prix: int, tirage: bool) -> float:
	return INTRO + nb_prix * PAR_PRIX + (TIRAGE if tirage else 0.0)


## {moment : « intro », « prix » ou « tirage » ; index du prix ; dans : temps écoulé dans ce moment}.
static func etape(t: float, nb_prix: int, tirage: bool) -> Dictionary:
	var e: float = maxf(t, 0.0)
	if e < INTRO or (nb_prix == 0 and not tirage):
		return {"moment": "intro", "index": 0, "dans": e}
	var apres: float = e - INTRO
	if tirage and apres >= nb_prix * PAR_PRIX:
		return {"moment": "tirage", "index": maxi(nb_prix - 1, 0), "dans": apres - nb_prix * PAR_PRIX}
	var i: int = mini(floori(apres / PAR_PRIX), nb_prix - 1)
	return {"moment": "prix", "index": i, "dans": apres - i * PAR_PRIX}


## Instant où chaque Blink se pose, pour `n` gagnants à égalité.
static func arrivees(n: int) -> Array[float]:
	var pas: float = 0.0 if n <= 1 else minf(ECART_MAX, FENETRE / (n - 1))
	var res: Array[float] = []
	for i: int in range(n):
		res.append(GAGNANT - pas * (n - 1 - i))
	return res
