extends GutTest
## Le décor de Port-Brume : rien ne cache une case ni un pion, chaque objet composé a trouvé sa place, les pontons portent les cases
## sans dépasser, la roue des mini-jeux tombe sur sa place ronde, et le tout tient dans le budget. Les seuils des regards sont ceux
## de `test_regards.gd`.

const Occupation = preload("res://scripts/plateau/occupation.gd")
## Sol sous le dessus d’une case, et case au-dessus du sol (m) : les mêmes marges que `test_relief.gd`.
const GARDE: float = 0.05
const PIED: float = 1.0

var p: Plateau
var terrain: TerrainPort


func before_all() -> void:
	var vue: SubViewport = SubViewport.new()
	vue.size = Vector2i(ZoneEcran.TAILLE_REF)
	vue.own_world_3d = true
	add_child(vue)
	p = Plateau.new()
	p.id_plateau = "port-brume"
	vue.add_child(p)
	if not p.complet:
		await wait_for_signal(p.construit, 120.0)
	if p.demo != null:
		p.demo.free()
		p.demo = null
	terrain = p.terrain as TerrainPort


func after_all() -> void:
	p.get_parent().free()


func _au_sol() -> Array[String]:
	var res: Array[String] = []
	for cid: String in p.donnees.ordre_ids:
		if p.donnees.navette_de_case(cid) == 0:
			res.append(cid)
	return res


# ---------------------------------------------------------------- composition

func test_chaque_objet_a_trouve_sa_place() -> void:
	for nom: String in p.quartiers:
		var q: QuartierQuai = p.quartiers[nom] as QuartierQuai
		assert_not_null(q, "%s : un quartier du port" % nom)
		assert_eq(q.refuses, PackedStringArray(), nom)


func test_rien_du_jardin_ne_reste() -> void:
	assert_true(p.find_child("Lointain", true, false) is LointainPort)
	for nom: String in ["Saturne", "Tournesol", "Citerne"]:
		assert_null(p.find_child(nom, true, false), nom)
	for mi: Node in p.place_depart.get_node("Arche").find_children("*", "MeshInstance3D", true, false):
		assert_null((mi as MeshInstance3D).mesh, "l’arche du jardin laisse la place au portique")
	assert_not_null(p.find_child("Portique", true, false))


func test_un_repere_par_quai() -> void:
	assert_eq(p.navettes.quais.size(), 3)
	for nom: String in ["grue", "lanternes", "caisses"]:
		assert_true(p.navettes.quais.has(nom), nom)
	assert_gt(terrain.lumieres.size(), 40, "les lanternes éclairent le port")


# ---------------------------------------------------------------- regards

## Le pire des cas : les trois vaisseaux à quai, puis les bâches posées. Tout le décor du port est fait de vrais maillages ; seuls la
## brume, les rochers du large, les bouées et les halos se répètent, et ils sont développés ici.
func test_rien_ne_cache_une_case_ni_un_pion() -> void:
	p.navettes.afficher_ouvertes([1, 2, 3] as Array[int], false)
	var copies: Node3D = Node3D.new()
	p.terrain.get_parent().add_child(copies)
	var repetes: Dictionary = (p.find_child("Lointain", true, false) as LointainPort).repetes
	assert_eq(repetes.size(), 3, "volutes, aiguilles, bouées")
	for nom: String in repetes:
		for pose: Transform3D in repetes[nom][1]:
			var mi: MeshInstance3D = MeshInstance3D.new()
			mi.name = nom
			mi.mesh = repetes[nom][0]
			copies.add_child(mi, true)
			mi.transform = pose
	for baches: bool in [false, true]:
		p.montrer_nouveautes([] if baches else null)
		p.navettes.afficher_ouvertes([1, 2, 3] as Array[int], false)
		var regards: Regards = Regards.new()
		await regards.preparer(p)
		var genes: Array[Dictionary] = regards.balayer(p.donnees.ordre_ids)
		var proches: PackedStringArray = []
		var lointaines: PackedStringArray = []
		for g: Dictionary in genes:
			var texte: String = "%s@%d voit %s cachée à %d %% par %s" % [g["suivie"], g["angle"], g["vue"], roundi(float(g["part"]) * 100.0), g["par"]]
			if Regards.est_proche(p.donnees, g):
				proches.append(texte)
			elif float(g["part"]) > Regards.PART_LOINTAINE:
				lointaines.append(texte)
		gut.p("bâches %s : %d gênes, dont %d sur la case suivie, ses voisines ou le pion" % [baches, genes.size(), proches.size()])
		assert_eq(proches.size(), 0, "case suivie, voisine ou pion caché : %s" % "\n".join(proches))
		assert_eq(lointaines.size(), 0, "case de l’image cachée en grande partie : %s" % "\n".join(lointaines))
		regards.liberer()
		await wait_physics_frames(1)
	copies.free()
	p.montrer_nouveautes(null)


# ---------------------------------------------------------------- sol

func test_les_pontons_portent_les_cases() -> void:
	for cid: String in _au_sol():
		if cid == p.donnees.depart:
			continue
		var c: Vector3 = p.donnees.position_case(cid)
		for r: float in [0.0, 0.35, 0.7, 1.0, 1.2]:
			for i: int in range(24):
				var q: Vector2 = Vector2(c.x, c.z) + Vector2.from_angle(TAU * i / 24.0) * r
				var h: float = terrain.hauteur_bois(q) - c.y
				assert_between(h, -PIED, CasePlateau.HAUT_PLATEAU - GARDE, "%s, à %.2f m : planches à %.2f m" % [cid, r, h])
	for place: Vector3 in p.donnees.places_depart:
		assert_lte(terrain.hauteur_sol(place.x, place.z) - place.y, PlaceDepart.HAUT_PLANCHER, "l’estrade reste au-dessus de son ponton")


func test_la_roche_ne_traverse_pas_les_planches() -> void:
	for t: TerrainPort.Ponton in terrain.pontons:
		for u: float in [-1.0, -0.5, 0.0, 0.5, 1.0]:
			for v: float in [-1.0, 0.0, 1.0]:
				var q: Vector2 = t.milieu + t.axe * t.demi * u + t.axe.orthogonal() * TerrainPort.DEMI_LARGEUR * v
				if terrain.sdf_roche(q) < 0.0:
					assert_lt(terrain.hauteur_roche(q.x, q.y), t.hauteur(q) - 0.45, "roche en %s" % q)


## La grille du sol s’arrête à 7 m des cases : un rocher qui la dépasserait serait coupé net.
func test_aucun_rocher_n_est_coupe() -> void:
	var large: int = terrain._largeur
	var haut: int = terrain._champ.size() / large
	for i: int in range(terrain._champ.size()):
		if i % large in [0, large - 1] or i / large in [0, haut - 1]:
			assert_gt(terrain._champ[i], 0.0, "rocher au bord de la grille, en %s" % (terrain._origine + Vector2(i % large, i / large) * Terrain.PAS))


## Deux travées qui se croisent à la même hauteur scintillent.
func test_les_travees_qui_se_croisent_n_ont_pas_la_meme_hauteur() -> void:
	for i: int in range(terrain.pontons.size()):
		for j: int in range(i):
			var a: TerrainPort.Ponton = terrain.pontons[i]
			var b: TerrainPort.Ponton = terrain.pontons[j]
			for zone: PackedVector2Array in Geometry2D.intersect_polygons(a.contour(0.05), b.contour(0.05)):
				var c: Vector2 = Vector2.ZERO
				for s: Vector2 in zone:
					c += s / zone.size()
				assert_gt(absf(a.hauteur(c) - b.hauteur(c)), 0.008, "travées %d et %d en %s" % [i, j, c])


# ---------------------------------------------------------------- roue des mini-jeux

func test_la_roue_tombe_sur_sa_place() -> void:
	var ici: Transform3D = SceneRoue.trouver_place(p)
	var c: Vector2 = Vector2(terrain.place_roue.x, terrain.place_roue.z)
	assert_almost_eq(ici.origin.y, terrain.place_roue.y, 0.01, "posée sur le plancher rond")
	for cote: float in [-1.0, 1.0]:
		var pied: Vector3 = ici * Vector3(RoueForaine.PIED * cote, 0, RoueForaine.RECUL_PIEDS)
		assert_lt(Vector2(pied.x, pied.z).distance_to(c), TerrainPort.RAYON_ROUE - 0.5, "les deux pieds sur le plancher")
	# le mini-jeu tiré retombe sur le parvis, et aucune case ne passe entre lui et la caméra du résultat
	var flanc: float = SceneRoue.trouver_flanc(p, ici)
	var pose: Vector3 = ici * Vector3(SceneRoue.DEVANT.x * flanc, 0, SceneRoue.DEVANT.y)
	var de: Vector2 = Vector2(pose.x, pose.z)
	assert_true(terrain.dans_ile(de, 1.0), "au milieu des planches")
	assert_gt(terrain.hauteur_bois(de), place_basse(), "sur le bois, pas sur la roche")
	var vers: Vector3 = ici.basis * CameraSuivi.direction_pour(deg_to_rad(SceneRoue.AXE * flanc), 0.0)
	for cid: String in _au_sol():
		var k: Vector3 = p.donnees.position_case(cid)
		var q: Vector2 = Vector2(k.x, k.z)
		var ecart: float = q.distance_to(Geometry2D.get_closest_point_to_segment(q, de, de + Vector2(vers.x, vers.z) * SceneRoue.LOIN))
		assert_gt(ecart, 0.9, "%s passe devant le mini-jeu tiré" % cid)
	for q: Quartier in p.quartiers.values():
		for n: Node in q.get_children():
			var ou: Vector2 = Vector2((n as Node3D).position.x, (n as Node3D).position.z)
			if (n as Node3D).position.y > 0.0:    # les caisses perdues flottent plus bas
				assert_gt(ou.distance_to(Geometry2D.get_closest_point_to_segment(ou, de, de + Vector2(vers.x, vers.z) * SceneRoue.LOIN)), 1.4, "%s, entre le mini-jeu tiré et la caméra" % n.name)


func place_basse() -> float:
	return terrain.place_roue.y - 0.5


# ---------------------------------------------------------------- budget

## Comme `test_budget.gd` sur l’ancien plateau, en comptant aussi ce qui se répète en MultiMesh.
## Mesuré au pire moment, toujours le même : les trois vaisseaux à quai, chacun sur sa trappe ouverte. Sans cela, le compte dépend de
## l’instant : `montrer_nouveautes` fait plonger un vaisseau pendant 0,8 s, et sa trappe ajoute deux matières.
func test_le_plateau_tient_dans_son_budget() -> void:
	p.montrer_nouveautes(null)
	p.navettes.afficher_ouvertes([1, 2, 3] as Array[int], false)
	for num: int in p.navettes.vaisseaux:
		p.navettes.poser(num, p.navettes.quai_depart(num), 0.4)
	var repetes: Dictionary = {"dessins": 0, "triangles": 0}
	for n: Node in p._racine_decor.find_children("*", "MultiMeshInstance3D", true, false):
		var mi: MultiMeshInstance3D = n as MultiMeshInstance3D
		var passes: int = 2 if mi.material_override.next_pass != null else 1
		repetes["dessins"] += passes
		repetes["triangles"] += Budget.triangles_surface(mi.multimesh.mesh, 0) * mi.multimesh.instance_count * passes
	var fondus: int = await Regroupeur.fondre(p.quartiers.values(), p._racine_decor)
	var e: Dictionary = Budget.compter(p._racine_decor)
	gut.p("Port-Brume : %s une fois %d objets fondus, plus %s en MultiMesh" % [e, fondus, repetes])
	assert_lte(int(e["triangles"]) + int(repetes["triangles"]), Budget.TRIANGLES_PLATEAU, "triangles")
	assert_lte(int(e["dessins"]) + int(repetes["dessins"]), Budget.DESSINS_PLATEAU, "appels de dessin")
	assert_lte(int(e["matieres"]), Budget.MATIERES_PLATEAU - 20, "matériaux différents, avec une vraie marge")
	p.navettes.retablir()
