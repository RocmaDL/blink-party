extends GutTest
## Les attractions du plateau : elles sont posées près de leur case, offrent leurs pièces mobiles par leur nom, et le
## décor vivant (Tournesol, Citerne, Pousses, crépuscule) suit ce que la partie demande.

const PIECES: Dictionary = {
	"serre": [],
	"lunette": ["Tube"],
	"pie": ["Oiseau", "Aile_G", "Aile_D", "Bec"],
	"cueillette": ["Pomme_0", "Pomme_1", "Pomme_2", "Pomme_3", "Pomme_4", "Pomme_5", "Panier"],
	"tournesol": ["Plante", "Tete"],
	"citerne": ["Eau", "Goulot", "Nombre"],
}
## Ce qui bouge en jeu : à part du décor fondu.
const ANIMES: Array[String] = ["Tube", "Oiseau", "Aile_G", "Aile_D", "Pomme_0", "Pomme_5", "Plante", "Eau", "Nombre"]

var plateau: Plateau


func before_all() -> void:
	plateau = Plateau.new()
	plateau.id_plateau = "potager-saturne"
	add_child(plateau)
	if not plateau.complet:
		await wait_for_signal(plateau.construit, 120.0)


func after_all() -> void:
	plateau.free()


func _anime(n: Node) -> bool:
	while n != null and n != plateau:
		if n.is_in_group(Regroupeur.GROUPE_ANIME):
			return true
		n = n.get_parent()
	return false


func test_chaque_attraction_est_pres_de_sa_case_avec_ses_pieces() -> void:
	for id: String in PIECES:
		var ancre: Node3D = plateau.ancre_attraction(id)
		assert_not_null(ancre, id)
		if ancre == null:
			continue
		var type: String = str(Attractions.CASES.get(id, "citerne"))
		var case_: Vector3 = plateau.donnees.position_case(plateau.donnees.case_de_type(type))
		var ecart: float = Vector2(ancre.position.x - case_.x, ancre.position.z - case_.z).length()
		assert_between(ecart, 2.2, 7.5, "%s est à %.1f m de sa case" % [id, ecart])
		for nom: String in PIECES[id]:
			var piece: Node = ancre.find_child(nom, true, false)
			assert_not_null(piece, "%s : nœud %s" % [id, nom])
			if piece != null and ANIMES.has(nom):
				assert_true(_anime(piece), "%s bouge : il doit être dans le groupe anime" % nom)
	assert_null(plateau.ancre_attraction("inconnue"))


func test_le_tournesol_ouvre_une_route_et_ferme_l_autre() -> void:
	for cote: String in ["ouest", "est"]:
		plateau.tourner_tournesol(cote, 0.0)
		var t: Tournesol = plateau.ancre_attraction("tournesol") as Tournesol
		assert_eq(t.cote, cote)
		assert_eq(signf(t.plante.rotation_degrees.y), 1.0 if cote == "est" else -1.0, "la fleur regarde la route ouverte")
		for c: String in plateau.chemins.portillons:
			assert_eq((plateau.chemins.portillons[c] as Portillon).ouvert, c == cote, "portillon %s" % c)
			assert_eq((plateau.chemins.find_child("Route_%s" % c, true, false) as MeshInstance3D).visible, true, "une route fermée se voit toujours")
	# les deux routes s’allument ou s’éteignent sur toute leur longueur
	assert_eq(plateau.donnees.route_du_tournesol("est"), PackedStringArray(["C0", "CE1", "CE2", "CE3", "P16"]))
	assert_eq(plateau.donnees.route_du_tournesol("ouest"), PackedStringArray(["C0", "CO1", "CO2", "CO3", "P36"]))


func test_la_citerne_monte_avec_le_total() -> void:
	var c: Citerne = plateau.ancre_attraction("citerne") as Citerne
	var avant: float = -INF
	for total: int in [0, 10, 25, 40]:
		plateau.afficher_citerne(total, false)
		assert_gt(c.eau.position.y, avant, "le niveau monte : %d pièces" % total)
		assert_eq((c.find_child("Nombre", true, false) as Label3D).text, str(total))
		avant = c.eau.position.y
	plateau.afficher_citerne(90, false)
	assert_eq(c.eau.position.y, avant, "elle ne déborde pas")


func test_les_pousses_se_plantent_et_fanent() -> void:
	var ids: PackedStringArray = []
	for cid: String in plateau.donnees.ordre_ids:
		if plateau.donnees.type_case(cid) == "bleue" and ids.size() < 16:
			ids.append(cid)
	var liste: Array = []
	for i: int in range(ids.size()):
		liste.append({"caseId": ids[i], "couleur": Plateau.COULEURS_JOUEUR.values()[i % 8]})
	plateau.poser_pousses(liste)
	assert_eq(plateau.pousses.plantees.size(), 16)
	for cid: String in ids:
		var place: Vector3 = (plateau.pousses.plantees[cid] as Node3D).position
		var case_: Vector3 = plateau.donnees.position_case(cid)
		assert_between(Vector2(place.x - case_.x, place.z - case_.z).length(), 1.3, 1.7, "%s : au bord de la case, pas dessus" % cid)
		assert_gt(plateau.terrain.distance_chemin(Vector2(place.x, place.z)), 0.6, "%s : la Pousse est sur le chemin" % cid)
	plateau.faner_pousse(ids[0], false)
	assert_false(plateau.pousses.plantees.has(ids[0]))
	plateau.poser_pousses([])
	assert_eq(plateau.pousses.plantees.size(), 0)


func test_le_crepuscule_change_la_lumiere_et_revient() -> void:
	var soleil: DirectionalLight3D = null
	for l: Node in plateau.find_children("*", "DirectionalLight3D", true, false):
		if (l as DirectionalLight3D).light_color == Color.WHITE and (l as Node3D).is_visible_in_tree():
			soleil = l
	assert_not_null(soleil)
	plateau.crepuscule(true, 0.0)
	assert_ne(soleil.light_color, Color.WHITE, "la lumière du soir")
	plateau.crepuscule(false, 0.0)
	assert_eq(soleil.light_color, Color.WHITE)


func test_le_crepuscule_change_les_montants_des_cases() -> void:
	var bleue: CasePlateau = null
	for cid: String in plateau.cases:
		if cid != plateau.donnees.depart and cid != plateau.case_blink and (plateau.cases[cid] as CasePlateau).type_case == "bleue":
			bleue = plateau.cases[cid]
			break
	plateau.crepuscule(true, 0.0)
	assert_not_null(bleue._corps.find_child("Valeur_8", true, false), "rechargée pendant le Crépuscule : +8 tout de suite")
	plateau.crepuscule(false, 0.0)
	assert_not_null(bleue._corps.find_child("Valeur_4", true, false))
	plateau.crepuscule(true, 1.0)
	assert_not_null(bleue._corps.find_child("Valeur_4", true, false), "pendant l’annonce, la case n’a pas encore tourné")
	await wait_seconds(2.5)
	assert_not_null(bleue._corps.find_child("Valeur_8", true, false), "puis elle se retourne")
	plateau.crepuscule(false, 0.0)


func test_le_tournesol_ne_ressemble_pas_au_blink() -> void:
	# jaune réservé au Blink : aucun sommet des modèles d’attraction n’en approche
	for f: String in ["tournesol", "tournesol_tete", "citerne", "lunette", "lunette_tube", "pie", "pie_nid", "cueillette", "pomme", "pousse", "objet_graine"]:
		var racine: Node3D = (load(Attractions.MODELES + f + ".glb") as PackedScene).instantiate() as Node3D
		for m: Node in racine.find_children("*", "MeshInstance3D", true, false):
			for s: int in range((m as MeshInstance3D).mesh.get_surface_count()):
				for c: Color in (m as MeshInstance3D).mesh.surface_get_arrays(s)[Mesh.ARRAY_COLOR]:
					if c.s > 0.55 and c.v > 0.7 and c.h > 0.115 and c.h < 0.18:
						fail_test("%s : teinte %s trop proche du jaune du Blink" % [f, c.to_html(false)])
						break
		racine.free()
	pass_test("aucun jaune")
