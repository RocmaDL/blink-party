extends Control
## Écran de la TÉLÉ du mini-jeu d’exemple « Cibles » (module serveur : apps/server/src/mini-jeux/exemples/cibles.ts),
## dessiné par Godot. Il montre les scores de la vue « tele » : des barres, du plus fort au plus faible.
## Les vues arrivent par `BlinkMiniJeu` (autoload, protocole blink-hote/1) ; ce script ne calcule aucun score.
##
## Règles de DESIGN.md : texte ≥ 36 px (la télé fait 1728 × 876 px ici), pas de jaune (réservé au Blink),
## mouvement léger et coupé si l’hôte annonce « reduireMouvements ».

const TAILLE_TEXTE: int = 40
const TAILLE_CONSIGNE: int = 44

# Couleurs du site, lues dans « init » : le jeu suit tokens.css sans recopier de valeur.
var _couleur_texte: Color = Color.WHITE
var _couleur_barre: Color = Color.WHITE
var _couleur_doux: Color = Color.WHITE

var _vue: Dictionary = {}
var _reduire_mouvements: bool = false
var _barres: Dictionary = {}   # joueurId -> largeur affichée (px), lissée vers la cible


func _ready() -> void:
	BlinkMiniJeu.init_recu.connect(_sur_init)
	BlinkMiniJeu.vue_recue.connect(_sur_vue)
	# « pret » seulement une fois la première image dessinée.
	await get_tree().process_frame
	await get_tree().process_frame
	BlinkMiniJeu.pret()


func _sur_init(init: Dictionary) -> void:
	_reduire_mouvements = bool(init.get("reduireMouvements", false))
	_couleur_texte = BlinkMiniJeu.couleur("c-lampe")
	_couleur_barre = BlinkMiniJeu.couleur("j-ciel")
	_couleur_doux = BlinkMiniJeu.couleur("c-brume")
	queue_redraw()


func _sur_vue(vue: Variant, _seq: int) -> void:
	if typeof(vue) == TYPE_DICTIONARY:
		_vue = vue
		queue_redraw()


func _process(delta: float) -> void:
	if str(_vue.get("etape", "")) != "jeu" and str(_vue.get("etape", "")) != "resultats":
		return
	var cibles: Dictionary = _largeurs_cibles()
	var bouge: bool = false
	for id: String in cibles:
		var actuelle: float = float(_barres.get(id, 0.0))
		var cible: float = float(cibles[id])
		var suivante: float = cible if _reduire_mouvements else lerpf(actuelle, cible, clampf(delta * 8.0, 0.0, 1.0))
		if absf(suivante - actuelle) > 0.1:
			bouge = true
		_barres[id] = suivante
	if bouge:
		queue_redraw()


func _lignes() -> Array:
	var brut: Variant = _vue.get("scores", _vue.get("classement", []))
	if typeof(brut) != TYPE_ARRAY:
		return []
	var lignes: Array = (brut as Array).duplicate()
	lignes.sort_custom(func(a: Variant, b: Variant) -> bool: return int(a.get("score", 0)) > int(b.get("score", 0)))
	return lignes


func _largeurs_cibles() -> Dictionary:
	var resultat: Dictionary = {}
	var lignes: Array = _lignes()
	var maximum: float = 50.0
	for l: Dictionary in lignes:
		maximum = maxf(maximum, float(l.get("score", 0)))
	var place: float = size.x - 360.0 - 220.0
	for l: Dictionary in lignes:
		resultat[str(l.get("joueurId", ""))] = place * float(l.get("score", 0)) / maximum
	return resultat


func _draw() -> void:
	var police: Font = ThemeDB.fallback_font
	var etape: String = str(_vue.get("etape", "intro"))
	if etape == "intro" or _vue.is_empty():
		_texte_centre(police, "Touche chaque cible dès qu’elle apparaît.", TAILLE_CONSIGNE, _couleur_doux)
		return
	var lignes: Array = _lignes()
	var hauteur_ligne: float = minf(88.0, (size.y - 40.0) / maxf(1.0, float(lignes.size())))
	for i: int in lignes.size():
		var l: Dictionary = lignes[i]
		var id: String = str(l.get("joueurId", ""))
		var y: float = 20.0 + hauteur_ligne * float(i)
		draw_string(police, Vector2(24.0, y + hauteur_ligne * 0.65), str(l.get("pseudo", id)), HORIZONTAL_ALIGNMENT_LEFT, 320.0, TAILLE_TEXTE, _couleur_texte)
		var largeur: float = maxf(8.0, float(_barres.get(id, 0.0)))
		draw_rect(Rect2(360.0, y + hauteur_ligne * 0.2, largeur, hauteur_ligne * 0.6), _couleur_barre)
		draw_string(police, Vector2(360.0 + largeur + 16.0, y + hauteur_ligne * 0.65), str(int(l.get("score", 0))), HORIZONTAL_ALIGNMENT_LEFT, 200.0, TAILLE_TEXTE, _couleur_texte)


func _texte_centre(police: Font, texte: String, taille: int, couleur: Color) -> void:
	var largeur: float = police.get_string_size(texte, HORIZONTAL_ALIGNMENT_LEFT, -1, taille).x
	draw_string(police, Vector2((size.x - largeur) * 0.5, size.y * 0.5), texte, HORIZONTAL_ALIGNMENT_LEFT, -1, taille, couleur)
