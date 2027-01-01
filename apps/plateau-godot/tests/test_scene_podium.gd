extends GutTest
## Le podium : classement lu du serveur, places sur les marches et la terrasse, révélation dans l’ordre.

const JOUEURS: Array = [["j1", "Léa"], ["j2", "Samir"], ["j3", "Jo"], ["j4", "Zoé"], ["j5", "Ana"], ["j6", "Tom"], ["j7", "Ines"], ["j8", "Max"], ["j9", "Hugo"], ["j10", "Alice"]]


func _joueurs(n: int) -> Array:
	return JOUEURS.slice(0, n).map(func(j: Array) -> Dictionary: return {"id": j[0], "pseudo": j[1], "astre": "anneau", "couleur": Color.RED, "pieces": 3, "blinks": 0})


func _fin(ids: Array) -> Dictionary:
	var c: Array = []
	for i: int in range(ids.size()):
		c.append({"joueurId": ids[i], "rang": i + 1, "blinks": 3 - mini(i, 3), "pieces": 40 - i})
	return {"classement": c, "blinksFilants": [], "tirage": false}


func test_le_classement_du_serveur_fait_foi() -> void:
	var l: Array[Dictionary] = ScenePodium.lire_classement(_fin(["j3", "j1", "j2"]), _joueurs(3))
	assert_eq(l.map(func(x: Dictionary) -> String: return x["pseudo"]), ["Jo", "Léa", "Samir"])
	assert_eq([l[0]["rang"], l[0]["blinks"], l[0]["pieces"]], [1, 3, 40])


func test_joueur_inconnu_ou_resultat_illisible_ignore() -> void:
	assert_eq(ScenePodium.lire_classement(_fin(["fantome", "j1"]), _joueurs(2)).size(), 1)
	assert_eq(ScenePodium.lire_classement({"classement": "oups"}, _joueurs(2)).size(), 0)
	assert_eq(ScenePodium.lire_classement({}, _joueurs(2)).size(), 0)


func test_la_terrasse_place_chaque_rang_a_part_et_dans_l_ordre() -> void:
	for n: int in range(4, 11):
		var avant: float = -INF
		for rang: int in range(4, n + 1):
			var x: float = ScenePodium.x_terrasse(rang, n)
			assert_gt(x - avant, 1.8, "%d joueurs, rang %d : sa pastille ne touche pas l’autre" % [n, rang])
			assert_between(x, -6.71, 6.71)
			avant = x
		assert_almost_eq(ScenePodium.x_terrasse(4, n), -ScenePodium.x_terrasse(n, n), 0.001, "groupe centré")


func test_le_modele_a_toutes_ses_ancres() -> void:
	var m: Node3D = OutilsMesh.modele(ScenePodium.MODELE)
	autofree(m)
	var noms: Array[String] = ["Oeil", "Autres", "Noms"]
	for r: int in range(1, 4):
		noms.append_array(["Marche_%d" % r, "Plaque_%d" % r])
	for nom: String in noms:
		assert_not_null(m.find_child(nom, true, false), nom)


## Tout ce qui se lit tient dans la zone sûre, avec dix joueurs comme avec deux.
func test_marches_noms_et_oeil_sont_dans_l_ecran() -> void:
	var vue: SubViewport = SubViewport.new()
	vue.size = Vector2i(1920, 1080)
	add_child_autofree(vue)
	var camera: Camera3D = Camera3D.new()
	camera.fov = ScenePodium.FOV
	vue.add_child(camera)
	var m: Node3D = OutilsMesh.modele(ScenePodium.MODELE)
	vue.add_child(m)
	camera.make_current()
	var zone: Rect2 = Rect2(ZoneEcran.MARGE_X, ZoneEcran.MARGE_HAUT, 1920.0 - 2.0 * ZoneEcran.MARGE_X, 1080.0 - 2.0 * ZoneEcran.MARGE_HAUT)
	var demi: float = PodiumTextes.LARGEUR_AUTRES * 0.5
	for n: int in [2, 3, 4, 8, 9, 10]:
		camera.transform = ScenePodium.cadrage(n)
		for nom: String in ["Oeil", "Plaque_1", "Plaque_2", "Plaque_3"]:
			var p: Vector2 = camera.unproject_position((m.find_child(nom, true, false) as Node3D).position)
			assert_true(zone.has_point(p + Vector2(demi, 20)) and zone.has_point(p - Vector2(demi, 20)), "%s en %s (%d joueurs)" % [nom, p, n])
			camera.h_offset = ScenePodium.DECALAGES[ScenePodium.cadre(n)]
			p = camera.unproject_position((m.find_child(nom, true, false) as Node3D).position)
			camera.h_offset = 0.0
			assert_true(p.x - demi > ZoneEcran.MARGE_X and p.x + demi < 1404.0, "%s en %s à côté de l’album (%d joueurs)" % [nom, p, n])
		var autres: Array[Rect2] = []
		for rang: int in range(4, n + 1):    # la carte de l’album peut couvrir les derniers : leurs noms ont été lus avant
			var pied: Vector3 = (m.find_child("Noms", true, false) as Node3D).position + Vector3(ScenePodium.x_terrasse(rang, n), 0, 0)
			var r: Rect2 = PodiumTextes.place_nom(camera.unproject_position(pied), rang, n)
			assert_true(zone.encloses(r), "nom du rang %d en %s (%d joueurs)" % [rang, r, n])
			for autre: Rect2 in autres:
				assert_false(autre.intersects(r), "rang %d sur un voisin (%d joueurs)" % [rang, n])
			autres.append(r)


## Dans la vraie partie : le podium s’ouvre à la phase « podium », efface l’affichage de jeu, et tout revient ensuite.
func test_la_partie_ouvre_puis_ferme_le_podium() -> void:
	var plateau: Plateau = Plateau.new()
	plateau.id_plateau = "potager-saturne"
	plateau.progressif = true
	add_child_autofree(plateau)
	plateau.terminer_construction()
	if not plateau.complet:
		await wait_for_signal(plateau.construit, 60.0)
	var partie: Partie = plateau.partie
	var joueurs: Array = [
		{"id": "j1", "pseudo": "Léa", "astre": "anneau", "couleur": "tomate", "position": "P03", "pieces": 9, "blinks": 1, "connecte": true},
		{"id": "j2", "pseudo": "Jo", "astre": "comete", "couleur": "pomme", "position": "P05", "pieces": 4, "blinks": 0, "connecte": false},
	]
	partie.etat.appliquer({"phase": "tour_joueur", "joueurs": joueurs, "joueurActifId": "j1"})
	assert_eq((plateau.pions["j2"] as Pion).opacite, 0.4, "un joueur déconnecté s’efface à 40 %")
	assert_true((plateau.pions["j2"] as Pion).en_orbite)
	assert_eq((plateau.pions["j1"] as Pion).opacite, 1.0)
	partie.etat.appliquer({"phase": "podium", "joueurs": joueurs, "fin": _fin(["j1", "j2"])})
	assert_not_null(partie._podium)
	assert_eq(partie._podium.gagnant()["pseudo"], "Léa")
	assert_false(partie._podium.annonce, "le gagnant n’est pas annoncé d’avance")
	assert_false(plateau.interface.cartes.visible)
	partie.etat.appliquer({"phase": "podium", "joueurs": joueurs, "fin": _fin(["j1", "j2"])})
	assert_false(plateau.interface.cartes.visible, "un nouvel état ne ramène pas les scores par-dessus le podium")
	partie.etat.appliquer({"phase": "ordre_passage", "joueurs": joueurs})
	await wait_frames(2)
	assert_null(partie._podium)
	assert_false(plateau.interface.cartes.visible, "avant le premier tour, les scores restent cachés")
	partie.etat.appliquer({"phase": "tour_joueur", "joueurs": joueurs, "joueurActifId": "j1"})
	assert_true(plateau.interface.cartes.visible)
	assert_true(plateau.camera.current, "la caméra du plateau reprend la main")


## Trois chiffres de pièces, et même dix Blinks : le score garde de l’air de chaque côté de sa plaque, en 36 px au moins.
func test_un_score_a_trois_chiffres_tient_sur_la_plaque() -> void:
	var police: Font = Polices.titre(700)
	for cas: Array in [["1", "87"], ["1", "112"], ["3", "124"], ["4", "288"], ["10", "188"]]:
		var m: Dictionary = PodiumTextes.mise_en_ligne(cas[0], cas[1], police)
		assert_lte(float(m["large"]), PodiumTextes.LARGEUR_PLAQUE - 2.0 * PodiumTextes.AIR_PLAQUE, "%s Blinks et %s pièces" % cas)
		assert_gte(int(m["taille"]), 36)
		gut.p("%s Blinks, %s pièces : %.0f px sur %.0f, chiffres de %d px" % [cas[0], cas[1], m["large"], PodiumTextes.LARGEUR_PLAQUE, m["taille"]])


## Douze lettres larges, de la quatrième à la dernière place : la pastille se serre et le nom reste entier.
func test_un_nom_large_tient_aux_pieds_du_podium() -> void:
	var m: Dictionary = FilantsTextes.ajuster("Mohammed-Ali", Polices.titre(), 42, PodiumTextes.LARGEUR_AUTRES - 2.0 * PodiumTextes.MARGE_SERREE)
	assert_eq(m["texte"], "Mohammed-Ali")
	assert_gte(int(m["taille"]), CadreTexte.TAILLE_MIN)
