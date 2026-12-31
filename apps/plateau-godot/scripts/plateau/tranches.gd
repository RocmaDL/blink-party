class_name Tranches
extends RefCounted
## Découpe d’un long travail en tranches : `await Tranches.ceder(noeud)` rend la main au moteur
## (une image) dès que la tranche courante a dépassé `budget_us`. Le temps est mesuré, pas
## compté : la même construction se découpe seule sur une machine lente (wasm) ou rapide.
## En mode `synchrone`, `ceder` ne suspend jamais : le travail restant se termine d’un trait
## (utilisé quand le plateau doit être prêt tout de suite, écran noir).

## Durée maximale d’une tranche avant de céder (µs). Les étapes indivisibles se mesurent en
## plus (voir `plus_longue_us`).
static var budget_us: int = 14000
static var synchrone: bool = false
## Plus longue tranche observée (µs), pour le chronométrage `--chrono`.
static var plus_longue_us: int = 0
static var _debut_us: int = 0


static func commencer() -> void:
	_debut_us = Time.get_ticks_usec()
	plus_longue_us = 0


## `noeud` est ce que l’on construit, ou son parent. S’il a quitté l’arbre pendant l’attente (`Plateau.changer_plateau`), son
## chantier est abandonné : la coroutine et celles qui l’attendent s’arrêtent là pour de bon, et disparaissent avec le nœud.
static func ceder(noeud: Node) -> void:
	if synchrone:
		return
	var ecoule: int = Time.get_ticks_usec() - _debut_us
	if ecoule < budget_us:
		return
	plus_longue_us = maxi(plus_longue_us, ecoule)
	await noeud.get_tree().process_frame
	if is_instance_valid(noeud) and not noeud.is_inside_tree():
		await noeud.tree_entered    # il n’y revient jamais
	_debut_us = Time.get_ticks_usec()
