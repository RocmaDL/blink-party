extends GutTest
## Aucun texte hors de son cadre ni hors de l’écran, avec les phrases et les pseudos les plus longs du jeu.
## Défaut d’origine (22/12/2026) : un sous-titre s’affichait sous son panneau, par-dessus le plateau.

const LONG_A: String = "Maximilienne"
const LONG_B: String = "Marie-Hélène"
const TAILLES: Array[Vector2i] = [Vector2i(1920, 1080), Vector2i(1920, 1200)]


## Phrases réelles, les plus longues de chaque source (serveur, Chaos, objets, récit).
static func phrases() -> PackedStringArray:
	var noms: Dictionary = {"a": LONG_A, "b": LONG_B, "c": "Jean-Charles"}
	var d: DonneesPlateau = DonneesPlateau.charger(ThemePlateau.pour("potager-saturne").fichier)
	var res: PackedStringArray = PackedStringArray([
		"%s est en rattrapage : −30 %% à la boutique et +2 pièces au mini-jeu." % LONG_A,
		"%s n’a pas assez de pièces pour le Blink (120)." % LONG_A,
		"Le bouclier de %s annule Échangeur de places." % LONG_B,
		"%s est en prison et passe son tour." % LONG_A,
		Recit.choisit(LONG_A), Recit.blink_propose(LONG_A, 40), Recit.halte(LONG_A, {"lieu": "boutique"}), Recit.echange(LONG_A, LONG_B),
		"%s gagne la démonstration. Une nouvelle partie commence." % LONG_A,
		"Démonstration : le classement du mini-jeu est tiré au sort.",
		Recit.tour(LONG_A, LONG_B), Recit.resultat_de(LONG_A, [6, 6], 6), Recit.choix_route(LONG_A, d, "P03", d.suivants("P03")),
		Recit.repart(LONG_A, d, "P02", "P03"), Recit.repart(LONG_A, d, "P03", "P24"), Recit.reprend(LONG_A), Recit.poursuit(LONG_A), Recit.rien_a_portee(LONG_A, "cueillette"), Recit.blink_trop_cher(LONG_A, 240, 238),
		Recit.achat_blink(LONG_A, 240), Recit.blink_chipe(LONG_A, LONG_B), Recit.blink_en_place(d, "P11", 120), Recit.rien_a_perdre(LONG_A),
		Recit.pieces([{"type": "pieces", "joueurId": "a", "delta": -100, "raison": "Robin des bois"}, {"type": "pieces", "joueurId": "b", "delta": 100, "raison": "Robin des bois"}], noms),
		Recit.rattrapage([{"joueurId": "a", "description": LONG_A + " est en rattrapage : −30 % à la boutique et +2 pièces au mini-jeu."}, {"joueurId": "b"}, {"joueurId": "c"}], noms),
	])
	for cote: String in Recit.ROUTES_TOURNESOL.keys():
		res.append_array([Recit.tournesol(cote), Recit.tournesol_paye(LONG_A, cote), Recit.tournesol_suivi(LONG_A, cote)])
	for id: String in ["potager", "port-brume"]:
		var petit: DonneesPlateau = DonneesPlateau.charger(ThemePlateau.pour(id).fichier)
		for cid: String in petit.ordre_ids:
			if petit.suivants(cid).size() > 1:
				res.append(Recit.choix_route(LONG_A, petit, cid, petit.suivants(cid)))
				for s: String in petit.suivants(cid):
					res.append(Recit.repart(LONG_A, petit, cid, s))
		for q: String in petit.noms_quartiers():
			res.append(Recit.lunette(LONG_A, 10, q))
		for cote: String in Recit.ROUTES_TOURNESOL.keys():
			res.append_array([Recit.tournesol(cote, petit), Recit.tournesol_paye(LONG_A, cote, petit), Recit.tournesol_suivi(LONG_A, cote, petit)])
	for id: String in Recit.ATTRACTIONS.keys():
		res.append_array([Recit.halte(LONG_A, {"lieu": id}), Recit.attraction(LONG_A, id), Recit.choix_attraction(LONG_A, id), Recit.choix_attraction(LONG_A, id, 15)])
	for q: String in d.noms_quartiers():
		res.append(Recit.lunette(LONG_A, 10, q))
	res.append_array([
		Recit.choix_tournesol(LONG_A, 5), Recit.citerne_videe(LONG_A, 40), Recit.crepuscule(3), Recit.crepuscule(1), Recit.graine(LONG_A, 5),
		Recit.pie(LONG_A, LONG_B, 5), Recit.pie(LONG_A, LONG_B, 0), Recit.pie_blink(LONG_A, 130), Recit.pomme(LONG_A, true, 15), Recit.pomme(LONG_A, false, 0),
		Recit.fin_cueillette(LONG_A, 15, true), Recit.fin_cueillette(LONG_A, 0, false), Recit.pousse_plantee(LONG_A, 6), Recit.pousse_plantee(LONG_A, 6, true), Recit.pousse_fanee(LONG_A),
		Recit.peage(LONG_A, LONG_B, 6), Recit.duel(LONG_A, LONG_B, 10), Recit.duel_attente(LONG_A, LONG_B, []), Recit.duel_attente(LONG_A, LONG_B, [LONG_A]),
		Recit.duel_resultat(LONG_A, LONG_B, 6, 5, 10), Recit.duel_resultat(LONG_A, LONG_B, 6, 5, 0), Recit.duel_resultat("", "", 4, 4, 0), Recit.echange(LONG_A, LONG_B, 8),
	])
	return res


func _interface(taille: Vector2i) -> Interface:
	var vue: SubViewport = SubViewport.new()
	vue.size = taille
	add_child_autofree(vue)
	var i: Interface = (load("res://scenes/interface/Interface.tscn") as PackedScene).instantiate() as Interface
	vue.add_child(i)
	return i


func _verifier(c: CadreTexte, ecran: Vector2, quoi: String) -> void:
	var cadre: Rect2 = Rect2(c.position, c.size)
	assert_true(Rect2(Vector2.ZERO, ecran).encloses(cadre), "%s hors de l’écran : %s" % [quoi, cadre])
	for l: Label in [c.titre, c.corps]:
		if not l.visible:
			continue
		var boite: Rect2 = Rect2(l.position, l.size)
		assert_true(Rect2(Vector2.ZERO, c.size).grow(-6.0).encloses(boite), "%s : texte hors du cadre, %s dans %s" % [quoi, boite, c.size])
		var voulu: Vector2 = l.get_minimum_size()
		assert_true(voulu.x <= l.size.x + 0.5 and voulu.y <= l.size.y + 0.5, "%s : le texte demande %s, il a %s" % [quoi, voulu, l.size])
		assert_true(l.get_theme_font_size("font_size") >= CadreTexte.TAILLE_MIN, "%s : police sous 36 px" % quoi)


## Les textes de la carte vedette dans la carte, la carte dans la zone sûre, sous la zone d’action.
func _verifier_vedette(i: Interface, ecran: Vector2, quoi: String) -> void:
	var v: CarteVedette = i.vedette
	var carte: Rect2 = Rect2(Vector2(ZoneEcran.MARGE_X, v.position.y), v.size)
	assert_almost_eq(carte.end.y, ecran.y - ZoneEcran.MARGE_BAS, 0.5, "bas fixe : " + quoi)
	assert_true(carte.end.x <= ecran.x - ZoneEcran.MARGE_X, "%s : trop large, %s" % [quoi, carte])
	assert_true(carte.position.y >= ZoneEcran.action(ecran).end.y, "%s : mord sur la zone d’action, %s" % [quoi, carte])
	for l: Label in [v.nom, v.contexte, v.phrase]:
		if not l.visible:
			continue
		assert_true(Rect2(Vector2.ZERO, v.size).grow(-10.0).encloses(Rect2(l.position, l.size)), "%s : « %s » hors de la carte" % [quoi, l.text])
		var voulu: Vector2 = l.get_minimum_size()
		assert_true(voulu.x <= l.size.x + 0.5 and voulu.y <= l.size.y + 0.5, "%s : « %s » demande %s, il a %s" % [quoi, l.text, voulu, l.size])
		assert_true(l.get_theme_font_size("font_size") >= CadreTexte.TAILLE_MIN, "%s : police sous 36 px" % quoi)
	if v.contexte.visible:
		assert_true(v.nom.position.x + v.nom.size.x < v.contexte.position.x, "%s : le contexte touche le nom" % quoi)


func test_carte_vedette() -> void:
	for t: Vector2i in TAILLES:
		var i: Interface = _interface(t)
		var picto: Texture2D = PictosPions.texture("anneau", Color.RED)
		for p: String in phrases():
			for qui: String in [LONG_A, LONG_B, ""]:
				i.recit(p, qui, Color.RED, picto)
				_verifier_vedette(i, Vector2(t), p)
				assert_true(i.vedette.phrase.get_line_count() <= 2, "deux lignes au plus : " + p)
		for nom: String in DemoPartie.NOMS_LONGS:
			i.annoncer(nom, Color.RED, picto)
			_verifier_vedette(i, Vector2(t), nom)


## L’œil de « C’est à Raphaël » se referme vers la droite : un nom de sept lettres en sortait par le pied de la dernière.
func test_le_nom_tient_dans_l_oeil() -> void:
	var a: AnnonceTour = add_child_autofree(AnnonceTour.new())
	for nom: String in DemoPartie.NOMS_LONGS + ["Jo", "Samir", "Camille", "Raphaël", "Édouard", "Jérémy", "Bartholomé", "MMMMMMMMMMMM"]:
		a._disposer(nom, Color.RED, PictosPions.texture("anneau", Color.RED))
		var taille: int = a._nom.get_theme_font_size("font_size")
		var pied: Vector2 = a._nom.position + Vector2(a._nom.size.x, a._nom.get_theme_font("font").get_ascent(taille))
		if nom.ends_with("y"):
			pied += Vector2(-0.25, 0.22) * taille
		assert_true(Geometry2D.is_point_in_polygon(pied, Charte.amande(Rect2(a._iris.position, a._iris.size))), "« %s » sort de l’œil" % nom)
		assert_gt(taille, 90, "« %s » se lit de loin" % nom)


## La carte porte déjà le nom : la phrase ne le répète pas, et la cause passe à côté du nom.
func test_phrase_sans_le_nom() -> void:
	var cas: Array = [
		["Léa lance le dé.", "Léa", "", "lance le dé"],
		["Case bleue\u00A0: Léa gagne 4 pièces.", "Léa", "Case bleue", "gagne 4 pièces"],
		["Léa chipe un Blink à Samir\u00A0!", "Léa", "", "chipe un Blink à Samir\u00A0!"],
		["Léa et Samir échangent tout\u00A0: Léa passe de 4 à 9 pièces.", "Léa", "et Samir échangent tout", "passe de 4 à 9 pièces"],
		["Léa et Samir changent de place.", "Jo", "", "Léa et Samir changent de place."],
		["Le Blink s’envole vers le Port.", "", "", "Le Blink s’envole vers le Port."],
		["Rattrapage\u00A0: Léa et Jo gagnent 2 pièces.", "Samir", "", "Rattrapage\u00A0: Léa et Jo gagnent 2 pièces."],
	]
	for c: Array in cas:
		assert_eq(CarteVedette.decouper(c[0], c[1]), PackedStringArray([c[2], c[3]]), str(c[0]))


func test_titres_de_scene() -> void:
	var notion: String = "Une navette est un raccourci. Une seule est ouverte par manche, et la télé annonce laquelle. Le Blink s’achète en passant dessus."
	var ordre: PackedStringArray = PackedStringArray()
	for k: int in range(DemoPartie.NOMS_LONGS.size()):
		ordre.append("%d.\u00A0%s\u00A0(6)" % [k + 1, DemoPartie.NOMS_LONGS[k]])
	var cas: Array = [
		["Qui commence\u00A0?", "Chacun lance un dé, le plus grand passe en premier."], ["Bon à savoir", notion],
		["Ordre de passage", "\u00A0\u00A0 ".join(ordre)], ["Tour 12 sur 12", "Navettes ouvertes à l’Observatoire et au Port."], ["Égalité", ""],
		["Les navettes", "Des raccourcis, ouverts certains tours"], ["Un titre beaucoup trop long pour tenir sur une seule ligne", notion],
	]
	for p: String in phrases():
		cas.append(["Échange de places", p])
	for partie: int in [1, 2, 3]:
		for a: Dictionary in VisitePlateau.arrets(partie):
			cas.append([a["titre"], a["texte"]])
	cas.append(["Bon à savoir", Recit.typo(DemoEvolution.SERRE)])
	for id: String in DemoEvolution.TEXTES:
		cas.append(DemoEvolution.TEXTES[id])
	cas.append_array([["Duel de dés", "Le plus grand dé gagne 10\u00A0pièces"], ["%s gagne" % LONG_A, "%s n’a aucune pièce à donner" % LONG_B], ["Toute la Citerne\u00A0!", "%s gagne 40\u00A0pièces" % LONG_A]])
	for t: Vector2i in TAILLES:
		var i: Interface = _interface(t)
		i.cartes.afficher(_joueurs(10), "")    # dépliée : le cas le plus étroit pour le titre
		for c: Array in cas:
			i.titre_scene(c[0], c[1], Color.RED, 1.0)
			_verifier(i._scene, Vector2(t), "%s / %s" % c)
			assert_false(Rect2(i._scene.position, i._scene.size).intersects(i.cartes.rect()), "titre sur la colonne : %s" % c[0])
			assert_false(Rect2(i._scene.position, i._scene.size).intersects(Rect2(i._tour.position, i._tour.size)), "titre sur le tour : %s" % c[0])


## Un duel, une Citerne vidée : le titre laisse lire « +40 » au bout de la ligne du joueur.
func test_le_titre_laisse_lire_les_gains() -> void:
	var i: Interface = _interface(TAILLES[0])
	i.cartes.afficher(_joueurs(10), "j1")
	await wait_seconds(1.0)    # la colonne se replie
	var c: ColonneJoueurs = i.cartes
	var gain: float = 12.0 + 20.0 + c._large("\u221240", c._police_chiffre, ColonneJoueurs.TAILLE_CHIFFRE) + ColonneJoueurs.ECART_IMAGE + ColonneJoueurs.COTE_PIECE + 18.0
	for cas: Array in [["%s gagne" % LONG_A, "%s donne 5\u00A0pièces" % LONG_B], ["Toute la Citerne\u00A0!", "%s gagne 40\u00A0pièces" % LONG_A], ["Égalité", "Personne ne paie"]]:
		i.titre_scene(cas[0], cas[1], Color.RED, 1.0)
		assert_gt(i._scene.position.x, c.rect().end.x + gain, "titre sur les gains : %s" % cas[0])
		assert_lte(i._scene.position.x + i._scene.size.x, 1920.0 - ZoneEcran.MARGE_X + 0.5)


## Une attraction à l’écran, tout au plus chargée : le panneau reste dans la zone sûre, chaque ligne dans le panneau.
func test_panneau_des_attractions() -> void:
	var demo: DemoPartie = DemoPartie.new()
	autofree(demo)
	demo.preparer(DonneesPlateau.charger(ThemePlateau.pour("potager-saturne").fichier), 10)
	for j: Dictionary in demo.joueurs:
		j["pseudo"] = LONG_A
		j["pieces"] = 3
	var zone: Rect2 = Rect2(ZoneEcran.MARGE_X, ZoneEcran.MARGE_HAUT, ZoneEcran.TAILLE_REF.x - 2.0 * ZoneEcran.MARGE_X, ZoneEcran.TAILLE_REF.y - ZoneEcran.MARGE_HAUT - ZoneEcran.MARGE_BAS)
	for id: String in DemoAttractions.NOMS.keys():
		for panier: int in [0, 6]:
			demo.attraction = {"cueillette": {"panier": panier}}
			var p: PanneauAttraction = PanneauAttraction.new()
			add_child_autofree(p)
			p.montrer({"nom": DemoAttractions.NOMS[id], "consigne": "Une consigne de quarante-cinq signes, au plus.", "options": DemoAttractions.options(demo, demo.joueurs[0], id)})
			p.position = Vector2(Cadrage.gauche_panneau(ZoneEcran.TAILLE_REF), ZoneEcran.MARGE_HAUT)
			assert_true(zone.encloses(Rect2(p.position, p.size)), "%s : %s" % [id, Rect2(p.position, p.size)])
			var bas: float = 0.0
			for r: Dictionary in p.rangees():
				assert_true(Rect2(Vector2.ZERO, p.size).encloses(r["rect"]), "%s : une ligne sort du panneau" % id)
				assert_gte((r["rect"] as Rect2).position.y, bas, "%s : deux lignes se chevauchent" % id)
				bas = (r["rect"] as Rect2).end.y
	# un texte trop long baisse jusqu’à 36 px, puis se coupe : jamais plus large que sa place
	for t: String in ["Il te manque 12\u00a0pièces", "Qui passe sur ta Pousse te paie", LONG_A, "Protégé", "gratuit"]:
		var a: Dictionary = PanneauAttraction.ajuster(t, Polices.texte(700), 42, 150.0)
		assert_gte(int(a["taille"]), CadreTexte.TAILLE_MIN)
		assert_lte(PanneauAttraction._large(a["texte"], Polices.texte(700), a["taille"]), 150.0, t)
	for o: Dictionary in DemoAttractions.options(demo, demo.joueurs[0], "pie"):
		var mot: String = PanneauAttraction.texte_cellule(o)
		assert_lte(PanneauAttraction._large(mot, Polices.texte(700), PanneauAttraction.TAILLE_DETAIL), PanneauAttraction.CELLULES[1 if str(o["id"]).begins_with("blink:") else 0] - 8.0, mot)


## Les options viennent du serveur, qui tutoie le joueur sur son téléphone : à la télé, toute la table les lit.
func test_le_panneau_ne_tutoie_pas_la_table() -> void:
	var cas: Dictionary = {"Qui passe sur ta Pousse te paie": "Qui passe dessus paie", "Il te manque 5 pièces": "Il manque 5 pièces", "Tes 3 places sont prises": "Ses 3 places sont prises"}
	for dit: String in cas:
		assert_eq(PanneauAttraction._detail({"detail": dit}).replace("\u00A0", " "), cas[dit])
		assert_eq(PanneauAttraction._detail({"disponible": false, "raison": dit}).replace("\u00A0", " "), cas[dit])


## Vu sur la télé : « Zigzague… » dans le panneau de la Pie. Un nom de douze lettres s’y lit en entier.
func test_la_pie_nomme_ses_victimes_en_entier() -> void:
	var p: PanneauAttraction = PanneauAttraction.new()
	add_child_autofree(p)
	for n: int in [2, 7]:
		var liste: Array = []
		for k: int in range(n):
			liste.append({"id": "pieces:j%d" % k, "joueurId": "j%d" % k, "libelle": "", "detail": "+5"})
		p.montrer({"nom": "La Pie", "consigne": "Que veux-tu prendre ?", "options": liste})
		for r: Dictionary in p.rangees():
			if r.has("victime"):
				for nom: String in DemoPartie.NOMS_LONGS + ["Zigzagueur"]:
					assert_eq(str(PanneauAttraction.ajuster(nom, Polices.titre(), PanneauAttraction.TAILLE_DETAIL, PanneauAttraction._place_nom(r["rect"], r["x"]).y)["texte"]), nom)


## Vu sur la télé : le téléphone incrusté couvrait la fin de « Crépuscule ».
func test_le_crepuscule_se_lit_en_entier() -> void:
	for tel: bool in [false, true]:
		ZoneEcran.telephone = tel
		for l: Array in [["Crépuscule", Polices.titre(800), AnnonceCrepuscule.TAILLE_TITRE], ["Tout compte double", Polices.titre(), AnnonceCrepuscule.TAILLE_REGLE], [AnnonceCrepuscule.detail_pour(3), Polices.texte(700), AnnonceCrepuscule.TAILLE_DETAIL]]:
			var r: Rect2 = AnnonceCrepuscule.place(l[0], 800.0, l[1], l[2], ZoneEcran.TAILLE_REF)
			assert_gte(r.position.x, ZoneEcran.MARGE_X - 1.0, "%s, téléphone %s" % [l[0], tel])
			assert_lte(r.end.x, (ZoneEcran.TELEPHONE.position.x if tel else ZoneEcran.TAILLE_REF.x - ZoneEcran.MARGE_X) + 1.0, "%s, téléphone %s" % [l[0], tel])
	ZoneEcran.telephone = false


func _joueurs(n: int) -> Array:
	var joueurs: Array = []
	for k: int in range(n):
		joueurs.append({"id": "j%d" % k, "pseudo": DemoPartie.NOMS_LONGS[k], "astre": "anneau", "couleur": Color.RED, "couleur_nom": "tomate", "blinks": 3, "pieces": 188})
	return joueurs


func test_colonne_a_huit_joueurs_et_trois_chiffres() -> void:
	for t: Vector2i in TAILLES:
		var i: Interface = _interface(t)
		i.cartes.afficher(_joueurs(10), "j0")
		var r: Rect2 = i.cartes.rect()
		assert_true(r.size.x <= ZoneEcran.LARGEUR_COLONNE, "colonne pliée : %.0f px pour %.0f" % [r.size.x, ZoneEcran.LARGEUR_COLONNE])
		assert_false(r.intersects(ZoneEcran.action(Vector2(t))), "colonne hors de la zone d’action")
		var tete: Rect2 = Rect2(r.position, Vector2(r.size.x, ColonneJoueurs.TETE))
		assert_true(tete.encloses(Rect2(i._tour.position, i._tour.size)), "le tour dans l’en-tête de la colonne")
		for p: String in phrases():
			i.recit(p, LONG_A, Color.RED)
			assert_true(i.vedette.position.y >= r.end.y, "la vedette sous la colonne : " + p)


## Classement : Blinks, puis pièces, puis ordre de passage.
func test_ordre_de_la_colonne() -> void:
	var i: Interface = _interface(TAILLES[0])
	var joueurs: Array = _joueurs(4)
	for j: Dictionary in joueurs:
		j["blinks"] = 0
		j["pieces"] = 0
	i.cartes.afficher(joueurs, "")
	i.cartes.ordonner(PackedStringArray(["j2", "j0", "j3", "j1"]))
	assert_eq(i.cartes._ordre, ["j2", "j0", "j3", "j1"] as Array[String], "au départ : l’ordre de passage")
	(joueurs[3] as Dictionary)["pieces"] = 4
	(joueurs[1] as Dictionary)["blinks"] = 1
	i.cartes.afficher(joueurs, "j1")
	assert_eq(i.cartes._ordre, ["j1", "j3", "j2", "j0"] as Array[String])
	(joueurs[2] as Dictionary)["blinks"] = 2
	i.cartes.afficher(joueurs, "j1")
	assert_eq(i.cartes._ordre, ["j1", "j3", "j2", "j0"] as Array[String], "rien ne bouge pendant le tour d’un joueur")
	i.cartes.afficher(joueurs, "j2")
	assert_eq(i.cartes._ordre, ["j2", "j1", "j3", "j0"] as Array[String], "au joueur suivant")


## Téléphone montré dans le coin de la télé : l’action se tient à sa gauche, et son milieu ne tombe jamais dessous.
func test_l_action_laisse_la_place_du_telephone() -> void:
	var large: Rect2 = ZoneEcran.action()
	ZoneEcran.telephone = true
	var reduite: Rect2 = ZoneEcran.action()
	ZoneEcran.telephone = false
	assert_false(reduite.intersects(ZoneEcran.TELEPHONE), "l’action passe sous le téléphone")
	assert_lt(reduite.get_center().x, large.get_center().x, "l’action ne se décale pas vers la gauche")
	assert_eq(reduite.position, large.position)


## Cinq noms côte à côte au départ, téléphone montré : le dernier va à droite, au-dessus du téléphone, au lieu de descendre
## sur les yeux de son pion.
func test_les_noms_au_dessus_du_telephone() -> void:
	ZoneEcran.telephone = true
	var zone: Rect2 = ZoneEcran.etiquettes()
	ZoneEcran.telephone = false
	var souhaits: Array[Rect2] = []
	for k: int in range(5):
		souhaits.append(Rect2(640.0 + 160.0 * k, 300.0, 176.0, 50.0))
	var places: Array[Rect2] = ZoneEcran.ranger(souhaits, [ZoneEcran.TELEPHONE] as Array[Rect2], zone, EtiquettesPions.ECART, EtiquettesPions.PORTEE)
	for k: int in range(5):
		assert_true(places[k].has_area(), "nom %d absent" % k)
		assert_lte(places[k].position.y, souhaits[k].position.y, "nom %d descendu sur le visage" % k)
