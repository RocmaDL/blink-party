extends GutTest
## Rien ne cache une case ni un pion : la caméra de suivi se pose sur toutes les cases, sous tous les angles qu’elle prend
## en jeu, et des rayons vont de l’objectif à chaque case affichée (voir `Regards`).

const COTES: PackedStringArray = ["est", "ouest"]
const PLATEAUX: Array[String] = ["potager-saturne", "potager"]


func test_rien_ne_cache_une_case_ni_un_pion(id: String = use_parameters(PLATEAUX)) -> void:
	var vue: SubViewport = SubViewport.new()
	vue.size = Vector2i(ZoneEcran.TAILLE_REF)
	vue.own_world_3d = true
	add_child_autofree(vue)
	var p: Plateau = Plateau.new()
	p.id_plateau = id
	vue.add_child(p)
	if not p.complet:
		await wait_for_signal(p.construit, 120.0)
	# le pire des cas : les trois vaisseaux à quai, et une Pousse à chaque case qui peut en porter une
	if p.navettes != null:
		p.navettes.afficher_ouvertes([1, 2, 3] as Array[int], false)
	var liste: Array = []
	for cid: String in p.donnees.ordre_ids:
		if p.donnees.type_case(cid) in ["bleue", "rouge"]:
			liste.append({"caseId": cid, "couleur": Color.WHITE, "stade": 3 if Pousses.grandissent(p.donnees) else 2})
	p.poser_pousses(liste)
	for cote: String in COTES:
		p.tourner_tournesol(cote, 0.0)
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
		gut.p("%s, Tournesol à l’%s : %d gênes, dont %d sur la case suivie, ses voisines ou le pion" % [id, cote, genes.size(), proches.size()])
		assert_eq(proches.size(), 0, "case suivie, voisine ou pion caché : %s" % "\n".join(proches))
		assert_eq(lointaines.size(), 0, "case de l’image cachée en grande partie : %s" % "\n".join(lointaines))
		regards.liberer()
		await wait_physics_frames(1)
