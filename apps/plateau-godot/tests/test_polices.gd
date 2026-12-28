extends GutTest
## Les graisses demandées sont vraiment appliquées : un texte gras est plus large que le même texte maigre.

const PHRASE: String = "Léa gagne 4 pièces"


func _large(police: Font) -> float:
	return police.get_string_size(PHRASE, HORIZONTAL_ALIGNMENT_LEFT, -1, 44).x


func test_chaque_graisse_change_le_dessin() -> void:
	assert_gt(_large(Polices.titre(800)), _large(Polices.titre(700)))
	assert_gt(_large(Polices.titre(700)), _large(Polices.titre(400)))
	assert_gt(_large(Polices.texte(700)), _large(Polices.texte(400)))


func test_l_axe_est_bien_celui_de_la_graisse() -> void:
	assert_eq(Polices.AXE_GRAISSE, TextServerManager.get_primary_interface().name_to_tag("wght"))
	for police: FontVariation in [Polices.titre(), Polices.texte()]:
		assert_true(police.get_supported_variation_list().has(Polices.AXE_GRAISSE))


func test_une_seule_police_par_graisse() -> void:
	assert_eq(Polices.texte(700), Polices.texte(700), "gardée en mémoire")
