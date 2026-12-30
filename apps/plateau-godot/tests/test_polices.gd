extends GutTest
## Les graisses demandées sont vraiment appliquées : un texte gras est plus large que le même texte maigre.

const PHRASE: String = "Léa gagne 4 pièces"


func _large(police: Font, texte: String = PHRASE) -> float:
	return police.get_string_size(texte, HORIZONTAL_ALIGNMENT_LEFT, -1, 44).x


func test_chaque_graisse_change_le_dessin() -> void:
	assert_gt(_large(Polices.texte(900)), _large(Polices.texte(700)))
	assert_gt(_large(Polices.texte(700)), _large(Polices.texte(400)))
	assert_eq(Polices.titre(600), Polices.titre(800), "Lilita One n’a qu’une graisse")


func test_l_axe_est_bien_celui_de_la_graisse() -> void:
	var ts: TextServer = TextServerManager.get_primary_interface()
	assert_eq(Polices.AXE_GRAISSE, ts.name_to_tag("wght"))
	assert_eq(Polices.MEME_LARGEUR, ts.name_to_tag("tnum"))
	assert_true(Polices.texte().get_supported_variation_list().has(Polices.AXE_GRAISSE))


func test_un_nombre_qui_change_garde_sa_largeur() -> void:
	for police: FontVariation in [Polices.nombre()]:
		assert_almost_eq(_large(police, "111"), _large(police, "888"), 0.5)
	assert_lt(_large(Polices.titre(), "111"), _large(Polices.titre(), "888"), "dans un titre, le 1 reste étroit")


## « +4 », « −2 », « ×2 » : aucun signe ne tombe dans une police de secours du système.
func test_les_signes_du_jeu_sont_dessines() -> void:
	var ts: TextServer = TextServerManager.get_primary_interface()
	for police: FontVariation in [Polices.titre(), Polices.texte(), Polices.nombre()]:
		var t: TextLine = TextLine.new()
		t.add_string("+4 \u22122 ×3 «\u00A0Où\u00A0?\u00A0» Œuf, l’été…", police, 60)
		for g: Dictionary in ts.shaped_text_get_glyphs(t.get_rid()):
			assert_ne(int(g["index"]), 0, "glyphe manquant")
			assert_true((g["font_rid"] as RID).is_valid())


func test_une_seule_police_par_graisse() -> void:
	assert_eq(Polices.texte(700), Polices.texte(700), "gardée en mémoire")
