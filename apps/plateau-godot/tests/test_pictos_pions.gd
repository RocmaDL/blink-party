extends GutTest
## Les 8 astres × 8 couleurs doivent toutes donner un picto lisible pour les cartes joueurs.

const ASTRES: PackedStringArray = ["anneau", "croissant", "comete", "caillou", "soleil", "nuage", "satellite", "fusee"]


func test_64_combinaisons() -> void:
	assert_eq(Plateau.COULEURS_JOUEUR.size(), 8)
	var vues: int = 0
	for astre: String in ASTRES:
		for nom: String in Plateau.COULEURS_JOUEUR.keys():
			var tex: Texture2D = PictosPions.texture(astre, Plateau.COULEURS_JOUEUR[nom], nom)
			assert_not_null(tex, "%s / %s" % [astre, nom])
			if tex != null:
				assert_gt(tex.get_width(), 0)
				vues += 1
	assert_eq(vues, 64)


func test_astre_inconnu_a_un_repli() -> void:
	assert_not_null(PictosPions.texture("inconnu", Color.RED))
