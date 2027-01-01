extends GutTest
## Les 10 astres × 10 couleurs doivent toutes donner un picto lisible pour les cartes joueurs.

const ASTRES: PackedStringArray = ["anneau", "croissant", "comete", "caillou", "soleil", "nuage", "satellite", "fusee", "soucoupe", "ballon"]


func test_100_combinaisons() -> void:
	assert_eq(Plateau.COULEURS_JOUEUR.size(), 10)
	var vues: int = 0
	for astre: String in ASTRES:
		for nom: String in Plateau.COULEURS_JOUEUR.keys():
			var tex: Texture2D = PictosPions.texture(astre, Plateau.COULEURS_JOUEUR[nom], nom)
			assert_not_null(tex, "%s / %s" % [astre, nom])
			if tex != null:
				assert_gt(tex.get_width(), 0)
				vues += 1
	assert_eq(vues, 100)


func test_astre_inconnu_a_un_repli() -> void:
	assert_not_null(PictosPions.texture("inconnu", Color.RED))


## Sur la colline du Crépuscule, tout le monde a les pieds au sol ; sur sa carte, aucun pion ne mord sur son nom.
func test_les_bords_de_chaque_dessin() -> void:
	for astre: String in ASTRES:
		var i: Image = PictosPions.corps(astre, Color.RED).get_image()
		assert_almost_eq(PictosPions.BORDS[astre] as Vector2, Vector2(i.get_used_rect().end) / Vector2(i.get_size()), Vector2(0.01, 0.01), astre)
