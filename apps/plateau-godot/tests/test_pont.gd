extends GutTest
## Analyse des messages du pont (sans navigateur : `simuler_message`).

var _pont: Node


func before_each() -> void:
	_pont = load("res://scripts/pont/pont.gd").new()
	add_child_autofree(_pont)
	watch_signals(_pont)


func test_etat_recu() -> void:
	_pont.simuler_message('{"type":"etat","version":1,"donnees":{"tour":2}}')
	assert_signal_emitted_with_parameters(_pont, "etat_recu", [{"tour": 2.0}])
	assert_true(_pont.a_recu_etat)


func test_evenements_recus() -> void:
	_pont.simuler_message('{"type":"evenements","version":1,"donnees":[{"id":"e1","type":"de"}]}')
	assert_signal_emitted(_pont, "evenements_recus")


## La page parle : `voix` porte vrai ou faux, rien d’autre ne baisse la musique.
func test_voix_recue() -> void:
	_pont.simuler_message('{"type":"voix","version":1,"donnees":{"active":true}}')
	assert_signal_emitted_with_parameters(_pont, "voix_recue", [true])
	_pont.simuler_message('{"type":"voix","version":1,"donnees":{"active":false}}')
	assert_signal_emit_count(_pont, "voix_recue", 2)


func test_mauvaise_version_ignoree() -> void:
	_pont.simuler_message('{"type":"etat","version":2,"donnees":{}}')
	assert_signal_not_emitted(_pont, "etat_recu")


func test_json_invalide_ignore() -> void:
	_pont.simuler_message("pas du json")
	assert_signal_not_emitted(_pont, "etat_recu")
	assert_signal_not_emitted(_pont, "evenements_recus")


func test_type_inconnu_ignore() -> void:
	_pont.simuler_message('{"type":"truc","version":1,"donnees":{}}')
	assert_signal_not_emitted(_pont, "config_recue")
