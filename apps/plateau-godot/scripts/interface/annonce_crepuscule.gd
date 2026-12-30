class_name AnnonceCrepuscule
extends Control
## « Crépuscule. Tout compte double. », sur le plateau qui passe au soir. Une colline orange monte du bas de l’écran, toute l’équipe
## derrière : les pions regardent les lanternes s’allumer, s’assoupissent, puis ouvrent grand les yeux à la règle. Le haut de l’image reste
## au ciel. Scores, carte et pseudos s’effacent pendant ce temps : ils reviennent avec le « ×2 ».

## Le sol « pêche » du site, en vif : le soleil qui se couche.
const COLLINE: Color = Color("FF9A52")
const HAUTEUR: float = 480.0
const FLECHE: float = 130.0
const TAILLE_TITRE: int = 180
const TAILLE_REGLE: int = 104
const TAILLE_DETAIL: int = 66
const COTE_PION: float = 200.0
## Quand arrivent les lignes (s) : une chose à la fois. À la règle, tout le monde se réveille.
const TITRE_A: float = 0.35
const REGLE_A: float = 1.5
const DETAIL_A: float = 2.4
const MONTER_S: float = 0.8
const FERMER_S: float = 0.3

var interface: Interface
var regle: String = "Tout compte double"
var detail: String = ""
var _t: float = 0.0
var _duree: float = 6.0
var _bas: float = HAUTEUR    # ce qu’il reste à monter
var _titre: Font = Polices.titre()
var _corps: Font = Polices.texte(700)
var _pions: Array[PionVivant] = []
var _pieds: Array[float] = []


func _init() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	set_anchors_preset(Control.PRESET_FULL_RECT)


func ouvrir(i: Interface, tours: int, duree: float) -> void:
	interface = i
	i.ajouter(self)
	i.masquer_jeu(true)
	_duree = duree
	detail = detail_pour(tours)
	for j: Dictionary in (i.etiquettes.plateau.joueurs if i.etiquettes.plateau != null else []):
		var pion: PionVivant = PionVivant.new()
		pion.show_behind_parent = true    # il passe la tête derrière la colline
		pion.montrer(PictosPions.texture(str(j["astre"]), j["couleur"]))
		pion.regarder(PionVivant.HAUT)
		add_child(pion)
		_pions.append(pion)
		_pieds.append((PictosPions.BORDS.get(str(j["astre"]), Vector2.ONE) as Vector2).y)
	_poser()


## Finie, ou coupée par `AnimateurPlateau.interrompre` : le jeu réapparaît dans tous les cas.
func _exit_tree() -> void:
	if is_instance_valid(interface) and interface.is_inside_tree():
		interface.masquer_jeu(false)


## Jusqu’à quand.
static func detail_pour(tours: int) -> String:
	return "Jusqu’à la fin" if tours <= 0 else ("Le dernier tour" if tours == 1 else "Les %d derniers tours" % tours)


func _process(delta: float) -> void:
	for quand: Array in [[1.0, true], [REGLE_A, false]]:
		if _t < float(quand[0]) and _t + delta >= float(quand[0]):
			_reveiller(not bool(quand[1]))
	_t += delta
	_poser()
	queue_redraw()
	if _t >= _duree:
		queue_free()


func _reveiller(oui: bool) -> void:
	for i: int in range(_pions.size()):
		_pions[i].dort = not oui
		if oui:
			_pions[i].regarder(PionVivant.BAS)
			_pions[i].sauter(1.6, 0.05 + 0.11 * ((i * 3) % maxi(_pions.size(), 1)) / maxf(_pions.size() * 0.3, 1.0))


func _poser() -> void:
	var ferme: float = clampf((_t - _duree + FERMER_S) / FERMER_S, 0.0, 1.0)
	_bas = HAUTEUR * (1.0 - float(Tween.interpolate_value(0.0, 1.0, minf(_t, MONTER_S), MONTER_S, Tween.TRANS_BACK, Tween.EASE_OUT)) + 1.5 * ferme * ferme)
	var zone: Rect2 = ZoneEcran.sans_scores(0.0, get_viewport_rect().size if is_inside_tree() else ZoneEcran.TAILLE_REF)
	var pas: float = zone.size.x / maxf(_pions.size(), 1.0)
	var cote: float = minf(COTE_PION, pas * 0.92)
	for i: int in range(_pions.size()):
		var x: float = zone.position.x + pas * (i + 0.5)
		# derrière la colline, puis debout dessus, chacun à son tour
		var leve: float = Charte.ressort(clampf((_t - 0.5 - 0.07 * ((i * 3) % _pions.size())) / 0.7, 0.0, 1.0))
		_pions[i].size = Vector2(cote, cote)
		_pions[i].position = Vector2(x - cote * 0.5, _crete(x) - cote * (_pieds[i] - 0.03) * leve)


## Le haut de la colline à cette abscisse.
func _crete(x: float) -> float:
	var e: Vector2 = get_viewport_rect().size if is_inside_tree() else ZoneEcran.TAILLE_REF
	var c: float = (x - e.x * 0.5) / (e.x * 0.5 + 80.0)
	return e.y - HAUTEUR + _bas + FLECHE * (1.0 - sqrt(maxf(1.0 - c * c, 0.0)))


func _draw() -> void:
	var e: Vector2 = get_viewport_rect().size
	Charte.remplir(self, Charte.paupiere(Rect2(-80.0, e.y - HAUTEUR + _bas, e.x + 160.0, HAUTEUR + 260.0), Vector2(40.0, FLECHE)), COLLINE)
	_ligne("Crépuscule", e.y - 330.0, _titre, TAILLE_TITRE, TITRE_A)
	_ligne(regle, e.y - 188.0, _titre, TAILLE_REGLE, REGLE_A)
	_ligne(detail, e.y - 96.0, _corps, TAILLE_DETAIL, DETAIL_A)


## Centrée dans la place libre, elle s’ouvre à l’heure dite ; une ligne trop longue baisse d’un cran, jamais sous 36 px.
func _ligne(texte: String, y: float, police: Font, taille: int, quand: float) -> void:
	if _t < quand:
		return
	var r: Rect2 = place(texte, y, police, taille, get_viewport_rect().size)
	var ouvert: float = Charte.ressort((_t - quand) / 0.6)
	draw_set_transform(Vector2(0.0, (y + _bas) * (1.0 - ouvert)), 0.0, Vector2(1.0, ouvert))
	Charte.ecrire(self, texte, Vector2(r.position.x, y + _bas), police, int(r.size.y))
	draw_set_transform(Vector2.ZERO)


## Rectangle d’une ligne dont le milieu est en `y` : sa hauteur est la taille de police retenue. Le téléphone montré prend sa part à droite.
static func place(texte: String, y: float, police: Font, voulue: int, ecran: Vector2) -> Rect2:
	var zone: Rect2 = ZoneEcran.sans_scores(0.0, ecran)
	var taille: int = Charte.taille_pour(texte, police, voulue, zone.size.x)
	var large: float = Charte.large(texte, police, taille)
	return Rect2(zone.get_center().x - large * 0.5, y - taille * 0.5, large, taille)
