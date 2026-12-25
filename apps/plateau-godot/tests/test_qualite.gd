extends GutTest
## Choix et correction de la qualité d’image (`scripts/outils/qualite.gd`).

const QUALITE: GDScript = preload("res://scripts/outils/qualite.gd")

var q: Node


func before_each() -> void:
	q = QUALITE.new()
	add_child_autofree(q)


func _lent(fois: int) -> void:
	for i: int in range(fois):
		q.juger(45.0, 1.5)


func test_l_epreuve_choisit_l_echelon_de_depart() -> void:
	assert_eq(QUALITE.echelon_pour_epreuve(1.0), 0, "carte rapide : le plus beau")
	var avant: int = 0
	for ms: float in [3.0, 6.0, 9.0, 14.0, 25.0, 60.0, 400.0]:
		var e: int = QUALITE.echelon_pour_epreuve(ms)
		assert_gte(e, avant, "une carte plus lente ne reçoit jamais mieux")
		avant = e
	assert_eq(avant, QUALITE.ECHELONS.size() - 1, "carte très lente : le plus léger")
	assert_eq(QUALITE.ECHELONS[QUALITE.echelon_pour_epreuve(0.0)][0], QUALITE.MOYENNE, "épreuve impossible : le milieu")


func test_deux_fenetres_lentes_font_descendre_d_un_echelon() -> void:
	_lent(1)
	assert_eq(q.echelon, 0, "un à-coup isolé ne change rien")
	q.juger(16.7, 1.5)
	_lent(1)
	assert_eq(q.echelon, 0, "les fenêtres lentes doivent se suivre")
	_lent(1)
	assert_eq(q.echelon, 1)


func test_la_remontee_ratee_attend_le_retour_du_plateau() -> void:
	_lent(2)
	for i: int in range(8):
		q.juger(16.7, 1.5)
	assert_eq(q.echelon, 0, "après 12 s calmes, un essai vers le haut")
	_lent(2)
	assert_eq(q.echelon, 1, "l’essai échoue : retour")
	for i: int in range(60):
		q.juger(16.7, 1.5)
	assert_eq(q.echelon, 1, "pas de va-et-vient tant que le plateau reste à l’écran")
	q.montrer(false)
	q.montrer(true)
	for i: int in range(8):
		q.juger(16.7, 1.5)
	assert_eq(q.echelon, 0, "après un mini-jeu, le ralentissement est peut-être passé : on réessaie")


func test_un_a_coup_general_ne_degrade_pas_toute_la_partie() -> void:
	_lent(2 * QUALITE.ECHELONS.size())
	assert_eq(q.echelon, QUALITE.ECHELONS.size() - 1, "le PC est débordé : le plus léger")
	var secondes: float = 0.0
	while q.echelon > 0 and secondes < 600.0:
		q.juger(16.7, 1.5)
		secondes += 1.5
	assert_eq(q.echelon, 0, "le calme revenu, la belle image aussi")
	assert_lte(secondes, 120.0, "en moins de deux minutes")


func test_un_ecran_a_30_images_par_seconde_garde_sa_qualite() -> void:
	q.ecran_ms = 33.3
	for i: int in range(20):
		q.juger(33.4, 1.5)
	assert_eq(q.echelon, 0, "le jeu suit l’écran : rien à corriger")
	for i: int in range(60):
		q.juger(66.0, 1.5)
	assert_eq(q.echelon, QUALITE.DERNIER_A_PLEINE_CADENCE, "trop lent : la finesse baisse, jamais la cadence")


func test_le_reglage_a_la_main_l_emporte() -> void:
	q._sur_config({"niveau": "basse"})
	assert_eq(q.niveau(), QUALITE.BASSE)
	q._sur_config({"niveau": "nimporte"})
	assert_eq(q.choix, QUALITE.AUTO, "valeur inconnue : automatique")


func test_un_niveau_plus_leger_n_alourdit_jamais_l_image_en_attendant() -> void:
	q.plateau = null
	q.aller(1)
	var avant: float = q.get_viewport().scaling_3d_scale
	q._niveau_en_attente = true
	q.echelon = 2
	q._appliquer_finesse()
	assert_lte(q.get_viewport().scaling_3d_scale, avant)
	q.get_viewport().scaling_3d_scale = 1.0
