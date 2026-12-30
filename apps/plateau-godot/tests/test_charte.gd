extends GutTest
## Les formes partagées : une carte reste dans son rectangle, un œil va d’un bord à l’autre, et tout se remplit quelle que soit la taille.


func _boite(p: PackedVector2Array) -> Rect2:
	var r: Rect2 = Rect2(p[0], Vector2.ZERO)
	for q: Vector2 in p:
		r = r.expand(q)
	return r


func test_une_forme_occupe_son_rectangle_et_se_remplit() -> void:
	for r: Rect2 in [Rect2(96, 54, 270, 616), Rect2(0, 0, 1400, 180), Rect2(10, 10, 300, 60), Rect2(0, 0, 90, 20)]:
		for p: PackedVector2Array in [Charte.paupiere(r), Charte.paupiere(r, Charte.PANNEAU), Charte.amande(r)]:
			var b: Rect2 = _boite(p)
			assert_true(r.grow(0.5).encloses(b), "%s dans %s" % [b, r])
			assert_almost_eq(b.size.x, r.size.x, 1.0)
			assert_almost_eq(b.size.y, r.size.y, r.size.y * 0.025 + 0.5)
			assert_gt(Geometry2D.triangulate_polygon(p).size(), 0, "sinon Godot ne dessine rien")


func test_le_haut_d_une_carte_est_un_arc_et_ses_cotes_sont_droits() -> void:
	var p: PackedVector2Array = Charte.paupiere(Rect2(0, 0, 400, 200))
	assert_eq(p[0].round(), Vector2(0, 26))
	assert_eq(p[16].round(), Vector2(200, 0))
	assert_eq(p[32].round(), Vector2(400, 26))
	assert_eq(p[33].round(), Vector2(400, 166))


func test_un_texte_retrecit_sans_passer_sous_le_minimum() -> void:
	var police: Font = Polices.titre()
	assert_eq(Charte.taille_pour("Léa", police, 120, 900.0), 120)
	var t: int = Charte.taille_pour("Maximilienne", police, 120, 500.0)
	assert_between(t, CadreTexte.TAILLE_MIN, 119)
	assert_lte(Charte.large("Maximilienne", police, t), 500.0)
	assert_eq(Charte.taille_pour("Maximilienne et Marie-Hélène", police, 120, 100.0), CadreTexte.TAILLE_MIN)


## L’encre d’une lettre : de combien elle monte au-dessus du milieu de sa ligne (px).
func _monte(lettre: String, police: Font, taille: int) -> float:
	var ts: TextServer = TextServerManager.get_primary_interface()
	var rid: RID = police.get_rids()[0]
	var glyphe: int = ts.font_get_glyph_index(rid, taille, lettre.unicode_at(0), 0)
	ts.font_render_glyph(rid, Vector2i(taille, 0), glyphe)
	return -ts.font_get_glyph_offset(rid, Vector2i(taille, 0), glyphe).y - (police.get_ascent(taille) - police.get_descent(taille)) * 0.5


## « Égalité parfaite en tête », « Élodie rafle tout ! » : l’accent sortait de l’arc.
func test_une_capitale_accentuee_garde_son_accent_dans_la_carte() -> void:
	for nom: String in ["Samir", "Zoé", "d’Inès"]:
		assert_eq(Charte.accent(nom, 100), 0.0, nom)
	for nom: String in ["Élodie", "INÈS"]:
		assert_eq(Charte.accent(nom, 100), 17.0, nom)
	var cadre: CadreTexte = add_child_autofree(CadreTexte.new())
	cadre.marge = Vector2(48, 12)
	cadre.lignes_titre = 1
	for taille: int in [68, 84, 120]:
		cadre.taille_titre = taille
		cadre.ecrire("Égalité parfaite en tête", "Le ciel tranche")
		var encre: float = cadre.titre.position.y + cadre.titre.size.y * 0.5 - _monte("É", cadre.titre.get_theme_font("font"), taille)
		# l’arc est au plus bas au bord de la carte : on regarde là où l’accent commence
		var u: float = 1.0 - 2.0 * (cadre.titre.position.x + taille * 0.2) / cadre.size.x
		assert_gt(encre, Charte.PANNEAU.y * (1.0 - sqrt(1.0 - u * u)), "à %d px" % taille)
	var annonce: AnnonceTour = add_child_autofree(AnnonceTour.new())
	annonce._disposer("Élodie", Color.RED, null)
	var nom: Label = annonce._nom
	var haut: float = nom.position.y + nom.size.y * 0.5 - _monte("É", nom.get_theme_font("font"), AnnonceTour.TAILLE_NOM)
	var ligne: Label = annonce._surtitre
	assert_gt(haut - ligne.position.y - ligne.get_theme_font("font").get_ascent(AnnonceTour.TAILLE_SURTITRE), 12.0, "« C’est à » reste au-dessus de l’accent")


func test_le_ressort_part_de_zero_depasse_et_se_pose() -> void:
	assert_eq(Charte.ressort(0.0), 0.0)
	assert_gt(Charte.ressort(0.3), 1.1)
	assert_eq(Charte.ressort(1.0), 1.0)


func test_le_joueur_lune_se_distingue_du_papier() -> void:
	assert_eq(Charte.fond_joueur(Plateau.COULEURS_JOUEUR["lune"]), Charte.LUNE_FOND)
	assert_eq(Charte.fond_joueur(Plateau.COULEURS_JOUEUR["tomate"]), Plateau.COULEURS_JOUEUR["tomate"])
