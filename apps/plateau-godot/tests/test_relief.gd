extends GutTest
## Le sol affiché ne monte jamais sur une case ni sur l’estrade de départ, et aucune case ne flotte.
## Mesure sur les facettes du maillage (`Terrain.hauteur_maillage`), pour toutes les cases du plateau.

## Le sol reste au moins à cela (m) sous le dessus de la case, jusqu’à 1,2 m du centre (case de 2 m, rebond compris).
const GARDE: float = 0.05
## Le pied des modèles de case descend à 1,16 m sous l’altitude de la case ; marge comprise.
const PIED: float = 1.0


func _terrain(d: DonneesPlateau) -> Terrain:
	Tranches.synchrone = true
	var t: Terrain = Terrain.new()
	add_child_autofree(t)
	await t.construire(d)
	return t


## Hauteurs extrêmes du sol autour de `p`, par rapport à `p.y` : (la plus basse, la plus haute).
func _extremes(t: Terrain, p: Vector3, rayons: Array) -> Vector2:
	var res: Vector2 = Vector2(INF, -INF)
	for r: float in rayons:
		for i: int in range(24):
			var q: Vector2 = Vector2(p.x, p.z) + Vector2.from_angle(TAU * i / 24.0) * r
			var h: float = t.hauteur_maillage(q.x, q.y) - p.y
			res = Vector2(minf(res.x, h), maxf(res.y, h))
	return res


func test_le_sol_reste_sous_toutes_les_cases() -> void:
	var d: DonneesPlateau = DonneesPlateau.charger("res://donnees/potager-saturne.json")
	var t: Terrain = await _terrain(d)
	var vues: int = 0
	var pire: float = -INF
	for cid: String in d.ordre_ids:
		if cid == d.depart:
			continue
		var e: Vector2 = _extremes(t, d.position_case(cid), [0.0, 0.35, 0.7, 1.0, 1.2])
		assert_lte(e.y, CasePlateau.HAUT_PLATEAU - GARDE, "%s : le sol dépasse de la case" % cid)
		assert_gte(e.x, -PIED, "%s : la case flotte" % cid)
		pire = maxf(pire, e.y)
		vues += 1
	assert_eq(vues, 78)
	gut.p("sol le plus haut : %.2f m au-dessus de l’altitude d’une case, dont le dessus est à %.2f m" % [pire, CasePlateau.HAUT_PLATEAU])


func test_le_sol_reste_sous_l_estrade() -> void:
	var d: DonneesPlateau = DonneesPlateau.charger("res://donnees/potager-saturne.json")
	var t: Terrain = await _terrain(d)
	for p: Vector3 in d.places_depart:
		var e: Vector2 = _extremes(t, p, [0.0, 0.5, 1.0, PlaceDepart.MARGE_MARCHE])
		assert_lte(e.y, PlaceDepart.HAUT_PLANCHER, "le sol recouvre le plancher de l’estrade")
