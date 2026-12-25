class_name TrajetNavette
extends RefCounted
## Mise en scène d’un trajet en navette, à part pour pouvoir en changer sans toucher au reste : le pion monte à bord
## au quai de départ, le vaisseau plonge dans la planète, la caméra glisse au ras du plateau jusqu’au quai d’arrivée,
## le vaisseau en ressort et le pion saute sur sa case. Pour les règles, c’est un seul pas.
## Durées : `navette_*` de `rythme.json`. Leur somme est `vol_navette`, que le serveur attend.

const ETAPES: PackedStringArray = ["navette_embarquement", "navette_plongee", "navette_camera", "navette_sortie", "navette_depose"]
## Hauteur des bonds du pion (m) : ses pieds restent sous le toit d’un vaisseau posé.
const BOND: float = 0.45


## Coroutine. `a` prête ses attentes et ses tweens : `AnimateurPlateau.interrompre` arrête donc aussi un trajet.
static func jouer(a: AnimateurPlateau, pion: Pion, num: int, de: String, vers: String) -> void:
	var plateau: Plateau = a.plateau
	var n: Navettes = plateau.navettes
	var depart: String = n.quai_depart(num)
	var arrivee: String = n.quai_arrivee(num)
	var grandeur: float = pion.scale.x
	var case_arrivee: Vector3 = plateau.donnees.position_case(vers) + Vector3(0, Plateau.HAUT_CASE, 0)
	n.arreter(num)
	n.poser(num, depart, 0.0)
	(n.vaisseaux[num] as Node3D).visible = true

	# 1. le pion rejoint le quai et saute dans le vaisseau
	plateau.cadrer_quai(de, depart)
	var duree: float = Rythme.duree("navette_embarquement")
	var bonds: Tween = a._tween_sur(pion)
	_bond(bonds, pion, pion.position, n.embarcadere(depart), duree * 0.42)
	bonds.parallel().tween_property(pion, "scale", Vector3.ONE, duree * 0.42)
	_bond(bonds, pion, n.embarcadere(depart), n.siege(num), duree * 0.45)
	await a._attendre(duree)

	# 2. le vaisseau s’enfonce avec lui ; un vaisseau posé au quai d’arrivée lui laisse la place
	var chasse: int = n.au_quai(arrivee)
	if chasse != 0:
		n.bouger(chasse, arrivee, 0.0, 1.0, Navettes.DUREE_TRAPPE)
	duree = Rythme.duree("navette_plongee")
	a._tween_sur(pion).tween_method(func(u: float) -> void: _a_bord(n, pion, num, depart, u), 0.0, 1.0, duree)
	await a._attendre(duree)
	_a_bord(n, pion, num, depart, 1.0)

	# 3. la caméra glisse d’un quai à l’autre
	duree = Rythme.duree("navette_camera")
	plateau.glisser_vers_quai(a._tween_sur(plateau.oeil), vers, arrivee, duree)
	await a._attendre(duree)

	# 4. le vaisseau ressort
	duree = Rythme.duree("navette_sortie")
	a._tween_sur(pion).tween_method(func(u: float) -> void: _a_bord(n, pion, num, arrivee, u), 1.0, 0.0, duree)
	await a._attendre(duree)
	_a_bord(n, pion, num, arrivee, 0.0)

	# 5. le pion saute sur la case ; le vaisseau replonge et rentre pendant la suite du tour
	duree = Rythme.duree("navette_depose")
	bonds = a._tween_sur(pion)
	_bond(bonds, pion, pion.position, n.embarcadere(arrivee), duree * 0.45)
	_bond(bonds, pion, n.embarcadere(arrivee), case_arrivee, duree * 0.5)
	bonds.parallel().tween_property(pion, "scale", Vector3.ONE * grandeur, duree * 0.5)
	n.rentrer(num, chasse)
	await a._attendre(duree)
	pion.position = case_arrivee
	pion.scale = Vector3.ONE * grandeur


## Durée totale d’un trajet (s).
static func duree_totale() -> float:
	var s: float = 0.0
	for cle: String in ETAPES:
		s += Rythme.duree(cle)
	return s


static func _bond(t: Tween, pion: Pion, de: Vector3, vers: Vector3, duree: float) -> void:
	t.tween_method(func(u: float) -> void: pion.position = de.lerp(vers, u) + Vector3(0, 4.0 * u * (1.0 - u) * BOND, 0), 0.0, 1.0, duree)


## Le passager suit son vaisseau, à la même échelle, et disparaît avec lui.
static func _a_bord(n: Navettes, pion: Pion, num: int, quai: String, u: float) -> void:
	n.poser(num, quai, u)
	pion.position = n.siege(num)
	pion.scale = (n.vaisseaux[num] as Node3D).scale
	pion.visible = (n.vaisseaux[num] as Node3D).visible
