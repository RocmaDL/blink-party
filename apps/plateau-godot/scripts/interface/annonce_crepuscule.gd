class_name AnnonceCrepuscule
extends Control
## « Crépuscule. Tout compte double. » en plein écran, sur le plateau qui passe au soir. Un voile nuit monte du bas pour que les
## mots se lisent ; le haut de l’image reste au ciel et aux lanternes qui s’allument. Scores, carte et pseudos s’effacent pendant
## ce temps : ils reviennent avec le « ×2 ».

const NUIT: Color = Color("0E1652")
const LAMPE: Color = Color("FFF3D6")
const TAILLE_TITRE: int = 168
const TAILLE_REGLE: int = 76
const TAILLE_DETAIL: int = 48

var interface: Interface
var regle: String = "Tout compte double"
var detail: String = ""
var _t: float = 0.0
var _duree: float = 6.0
var _titre: Font = Polices.titre(800)
var _corps: Font = Polices.texte(700)


func _init() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	set_anchors_preset(Control.PRESET_FULL_RECT)


func ouvrir(i: Interface, tours: int, duree: float) -> void:
	interface = i
	i.ajouter(self)
	i.masquer_jeu(true)
	_duree = duree
	detail = detail_pour(tours)


## Finie, ou coupée par `AnimateurPlateau.interrompre` : le jeu réapparaît dans tous les cas.
func _exit_tree() -> void:
	if is_instance_valid(interface) and interface.is_inside_tree():
		interface.masquer_jeu(false)


## Ce qui double, et jusqu’à quand.
static func detail_pour(tours: int) -> String:
	var fin: String = "jusqu’à la fin" if tours <= 0 else ("pendant le dernier tour" if tours == 1 else "pendant les %d derniers tours" % tours)
	return "Cases bleues et rouges, Pousses et duels, %s" % fin


func _process(delta: float) -> void:
	_t += delta
	queue_redraw()
	if _t >= _duree:
		queue_free()


## Chaque ligne arrive après la précédente : on lit dans l’ordre, une chose à la fois.
func _voir(depuis: float) -> float:
	return clampf((_t - depuis) / 0.35, 0.0, 1.0) * clampf((_duree - _t) / 0.4, 0.0, 1.0)


func _draw() -> void:
	var e: Vector2 = get_viewport_rect().size
	var voile: float = _voir(0.0)
	# voile : transparent en haut, nuit pleine en bas
	var haut: Color = Color(NUIT, 0.0)
	var bas: Color = Color(NUIT, 0.94 * voile)
	draw_polygon(
		PackedVector2Array([Vector2(0, e.y * 0.22), Vector2(e.x, e.y * 0.22), Vector2(e.x, e.y * 0.62), Vector2(0, e.y * 0.62)]),
		PackedColorArray([haut, haut, bas, bas]))
	draw_rect(Rect2(0, e.y * 0.62, e.x, e.y * 0.38), bas)
	_ligne("Crépuscule", e.y * 0.60, _titre, TAILLE_TITRE, _voir(0.3))
	_ligne(regle, e.y * 0.76, _corps, TAILLE_REGLE, _voir(1.2))
	_ligne(detail, e.y * 0.86, _corps, TAILLE_DETAIL, _voir(2.1))


## Centrée dans la place libre ; une ligne trop longue baisse d’un cran, jamais sous 36 px.
func _ligne(texte: String, y: float, police: Font, taille: int, alpha: float) -> void:
	var r: Rect2 = place(texte, y, police, taille, get_viewport_rect().size)
	var glisse: float = 24.0 * pow(1.0 - alpha, 2.0)
	draw_string(police, Vector2(r.position.x, y + glisse), texte, HORIZONTAL_ALIGNMENT_LEFT, -1, int(r.size.y), Color(LAMPE, alpha))


## Rectangle d’une ligne posée en `y` : sa hauteur est la taille de police retenue. Le téléphone montré prend sa part à droite.
static func place(texte: String, y: float, police: Font, voulue: int, ecran: Vector2) -> Rect2:
	var zone: Rect2 = ZoneEcran.sans_scores(0.0, ecran)
	var taille: int = voulue
	while taille > CadreTexte.TAILLE_MIN and police.get_string_size(texte, HORIZONTAL_ALIGNMENT_LEFT, -1, taille).x > zone.size.x:
		taille -= 2
	var large: float = police.get_string_size(texte, HORIZONTAL_ALIGNMENT_LEFT, -1, taille).x
	return Rect2(zone.get_center().x - large * 0.5, y - taille, large, taille)
