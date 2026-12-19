extends GutTest
## La Station réduite : objets petits, orbite serrée, enseigne basse (pas de rendu requis).

func test_dimensions_reduites() -> void:
	assert_almost_eq(SceneStation.ECHELLE_OBJETS, 0.9, 0.01)
	assert_lte(SceneStation.RAYON_ORBITE, 1.4)
	assert_lte(SceneStation.HAUTEUR_ENSEIGNE, 4.0)
	assert_lte(SceneStation.TAILLE_ENSEIGNE, 80)
	assert_gte(SceneStation.ZOOM_DISTANCE, 19.0)


func test_orbite_dans_le_rayon_et_sous_l_enseigne() -> void:
	for i: int in range(5):
		for k: int in range(20):
			var p: Vector3 = SceneStation.position_orbite(k * 0.37, i, 5)
			assert_almost_eq(Vector2(p.x, p.z).length(), SceneStation.RAYON_ORBITE, 0.001)
			assert_lt(p.y + SceneStation.ECHELLE_OBJETS * 0.5, SceneStation.HAUTEUR_ENSEIGNE)
