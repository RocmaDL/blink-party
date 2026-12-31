class_name ToileChaos
extends Control
## Ce que la scène Chaos écrit par-dessus la 3D : la vignette (rouge à gauche, verte à droite), la roulette des sorts, puis le verdict
## plein cadre. Menée par `SceneChaos`, qui donne le temps ; ici, tout se dessine à partir de quelques nombres.
## Tout y est paupière : la roulette est un œil nuit, bordé des deux camps, dont les noms sont la pupille ; mauvais sort, deux paupières à
## dents se referment sur l’écran ; bon sort, un œil frais s’ouvre sous le trèfle, sans rayons ni or (ils sont au Blink).
## Les deux camps se distinguent par la forme : un crâne ou un trèfle devant chaque nom.

## Tous les sorts, du nom que le serveur leur donne (`nom` de `apps/server/src/cases/chaos`, vérifié par `test_chaos.gd`) au camp.
const SORTS: Dictionary = {
	"braquage": ["Braquage", false], "retour_depart": ["Retour au départ", false], "blink_perdu": ["Blink perdu", false],
	"purge": ["La grande purge", false], "impot": ["Impôt surprise", false], "troc_total": ["Troc total", false],
	"bombe": ["Bombe", false], "boulet": ["Boulet", false], "prison": ["Prison", false], "recul": ["Marche arrière", false],
	"blink_senvole": ["Blink qui s’envole", false],
	"jackpot": ["Jackpot", true], "robin": ["Robin des bois", true], "rejoue": ["Un tour de plus", true],
	"blink_cadeau": ["Blink gratuit", true], "pluie": ["Pluie de pièces", true], "teleport_blink": ["Droit au Blink", true],
	"cadeau_mystere": ["Colis mystère", true],
}
const ROUGE: Color = Color("FF2E3E")
const SANG: Color = Color("B00A1E")
const NOIR: Color = Color("14040A")
const VERT: Color = Color("3EE05A")      # --c-chaos-chance
const IRIS: Color = Color("1C2A86")      # --c-releve
const LAMPE: Color = Charte.LAMPE
const CHAUD: Color = Color("FFC46B")
const FRAIS: Color = Color("8AE8C4")
## Roulette : noms qui défilent avant celui qui reste, écart entre deux noms (px), hauteur de sa fenêtre et place de son milieu.
const TOURS: int = 15
const PAS: float = 128.0
const FENETRE: float = 400.0
const MILIEU: float = 838.0
const TAILLE_NOM: int = 96
const DENTS: int = 9
const TAILLE_VERDICT: int = 210
const TAILLE_PHRASE: int = 60
const TAILLE_CAMP: int = 60
const LARGEUR_PHRASE: float = 1360.0

var noms: PackedStringArray = PackedStringArray()
var camps: Array[bool] = []
var phrase: String = ""
var bon: bool = false
## Avancée de la roulette, en noms ; négatif : elle n’est pas là. `apparition` et `verdict` : 0 à 1.
var place: float = -1.0
var apparition: float = 0.0
var verdict: float = 0.0
var eclair: float = 0.0
var _vignette: ColorRect
var _voile: ShaderMaterial = ShaderMaterial.new()
var _titre: Font = Polices.titre()
var _corps: Font = Polices.texte(700)


func _init() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	set_anchors_preset(Control.PRESET_FULL_RECT)
	process_mode = Node.PROCESS_MODE_ALWAYS
	_vignette = ColorRect.new()
	_vignette.set_anchors_preset(Control.PRESET_FULL_RECT)
	_vignette.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_vignette.show_behind_parent = true
	_voile.shader = load("res://shaders/vignette_chaos.gdshader")
	_vignette.material = _voile
	add_child(_vignette)
	regler_teintes(SANG, VERT)


## `id` : le sort tiré ; `libelle` : son nom d’après le serveur, qui l’emporte sur la table.
func preparer(id: String, libelle: String, texte: String, est_bon: bool, graine: int) -> void:
	bon = est_bon
	phrase = Recit.typo(texte)
	noms = PackedStringArray()
	camps = []
	for cle: String in defile(id, est_bon, graine):
		noms.append(str(SORTS[cle][0]))
		camps.append(bool(SORTS[cle][1]))
	noms.append(Recit.typo(libelle) if libelle != "" else str((SORTS.get(id, ["Surprise"]) as Array)[0]))
	camps.append(est_bon)


## Les sorts qui passent avant le bon : jamais deux fois le même de suite, deux mauvais pour un bon, et juste avant la fin un sort
## de l’autre camp : on y croit, puis la roulette avance d’un dernier cran.
static func defile(id: String, est_bon: bool, graine: int) -> PackedStringArray:
	var rng: RandomNumberGenerator = RandomNumberGenerator.new()
	rng.seed = graine
	var res: PackedStringArray = PackedStringArray()
	var avant: String = ""
	for i: int in range(TOURS):
		var camp: bool = not est_bon if i == TOURS - 1 else i % 3 == 2
		var choix: Array = SORTS.keys().filter(func(k: String) -> bool: return bool(SORTS[k][1]) == camp and k != avant and (k != id or i < TOURS - 2))
		avant = str(choix[rng.randi_range(0, choix.size() - 1)])
		res.append(avant)
	return res


## Avancée de la roulette (en noms) à la part `u` de sa durée, partie du nom `depart` : lancée à fond, elle ralentit jusqu’au
## dernier cran.
static func avancee(u: float, depart: float = 0.0) -> float:
	return depart + (TOURS - depart) * (1.0 - pow(1.0 - clampf(u, 0.0, 1.0), 2.3))


func regler_vignette(force: float, voile: float) -> void:
	_voile.set_shader_parameter("force", force)
	_voile.set_shader_parameter("voile", voile)


## Les deux bords de la vignette, gauche puis droite.
func regler_teintes(gauche: Color, droite: Color) -> void:
	_voile.set_shader_parameter("couleur", gauche)
	_voile.set_shader_parameter("couleur_droite", droite)


## L’éclair est crème : il ne rougit qu’une fois un mauvais sort tombé.
static func couleur_eclair(est_bon: bool, avance_verdict: float) -> Color:
	return ROUGE if not est_bon and avance_verdict > 0.0 else LAMPE


func _process(_delta: float) -> void:
	queue_redraw()


func _draw() -> void:
	var e: Vector2 = get_viewport_rect().size
	if verdict <= 0.0 and place >= 0.0 and apparition > 0.0:
		_roulette(e)
	if verdict > 0.0:
		if bon:
			_soulagement(e)
		else:
			_machoire(e)
	if eclair > 0.0:
		draw_rect(Rect2(Vector2.ZERO, e), Color(couleur_eclair(bon, verdict), eclair))


## Un œil plus large que l’écran : on n’en voit pas les coins. `droite` : la couleur de son autre moitié.
func _oeil(e: Vector2, milieu: float, haut: float, couleur: Color, droite: Color = Color.TRANSPARENT) -> void:
	if haut <= 2.0:
		return
	var forme: PackedVector2Array = Charte.amande(Rect2(-0.1 * e.x, milieu - haut * 0.5, 1.2 * e.x, haut))
	if droite.a <= 0.0:
		Charte.remplir(self, forme, couleur)
		return
	for cote: Array in [[0.0, couleur], [0.5, droite]]:
		for moitie: PackedVector2Array in Geometry2D.intersect_polygons(forme, PackedVector2Array([Vector2(e.x * float(cote[0]), 0), Vector2(e.x * (float(cote[0]) + 0.5), 0), Vector2(e.x * (float(cote[0]) + 0.5), e.y * 1.5), Vector2(e.x * float(cote[0]), e.y * 1.5)])):
			Charte.remplir(self, moitie, cote[1])


func _roulette(e: Vector2) -> void:
	var haut: float = FENETRE * apparition
	var milieu: float = MILIEU / 1080.0 * e.y
	_oeil(e, milieu, haut + 26.0 * apparition, SANG, VERT)
	_oeil(e, milieu, haut, Charte.ENCRE)
	_oeil(e, milieu, 168.0 * apparition, IRIS)
	for i: int in range(maxi(floori(place) - 2, 0), mini(ceili(place) + 3, noms.size())):
		var loin: float = i - place
		var y: float = loin * PAS
		var pres: float = 1.0 - clampf(absf(loin) / 1.5, 0.0, 1.0)
		if pres <= 0.0 or absf(y) > haut * 0.5:
			continue
		var taille: float = lerpf(0.5, 1.0, pres) * _reduction(noms[i], TAILLE_NOM, e.x - 240.0)
		var centre: Vector2 = Vector2(e.x * 0.5 + 48.0 * taille, milieu + y * 0.92)
		var teinte: Color = Color(VERT if camps[i] else LAMPE, pres * pres * apparition)
		_au_milieu(noms[i], centre, _titre, TAILLE_NOM, taille, teinte)
		var large: float = Charte.large(noms[i], _titre, TAILLE_NOM) * taille
		_symbole(camps[i], centre - Vector2(large * 0.5 + 64.0 * taille, 0), 80.0 * taille, teinte, IRIS)


## Ce qui s’est ouvert pour le verdict se retire avec la fin de la scène.
func _reste() -> float:
	return 1.0 - smoothstep(0.84, 1.0, verdict)


## Mauvais : deux paupières à dents se referment, le nom tombe comme un coup de tampon.
func _machoire(e: Vector2) -> void:
	var ferme: float = clampf(verdict / 0.12, 0.0, 1.0)
	draw_rect(Rect2(0, 0, e.x, e.y), Color(SANG, 0.96 * ferme))
	ferme *= _reste()
	for haut: bool in [true, false]:
		var p: PackedVector2Array = PackedVector2Array([Vector2(e.x, -20.0), Vector2(0.0, -20.0)])
		var pointes: int = DENTS if haut else DENTS - 1    # les dents du bas tombent entre celles du haut
		for i: int in range(pointes * 2 + 1):
			var x: float = i / (pointes * 2.0)
			var bord: float = lerpf(0.29, 0.07, sin(PI * x)) + (0.0 if i % 2 == 0 else 0.115)
			p.append(Vector2(x * e.x, bord * e.y * ferme))
		if not haut:
			for i: int in range(p.size()):
				p[i].y = e.y - p[i].y
		Charte.remplir(self, p, NOIR)
	_ecrire_verdict(e, "Mauvais sort", LAMPE)


## Bon : l’écran verdit (la vignette et le ciel), un œil frais s’ouvre sous le trèfle, on respire. Le milieu de l’image reste libre :
## c’est là que le trèfle s’épanouit.
func _soulagement(e: Vector2) -> void:
	var ouvre: float = Tween.interpolate_value(0.0, 1.0, clampf((verdict - 0.06) / 0.26, 0.0, 1.0), 1.0, Tween.TRANS_BACK, Tween.EASE_OUT) * _reste()
	_oeil(e, e.y * 0.79, e.y * 0.56 * ouvre, Charte.PAPIER)
	_oeil(e, e.y * 0.79, e.y * 0.52 * ouvre, FRAIS)
	_ecrire_verdict(e, "Bon sort", Charte.ENCRE)


func _ecrire_verdict(e: Vector2, camp: String, couleur: Color) -> void:
	var entre: float = clampf((verdict - 0.06 - (0.08 if bon else 0.0)) / 0.12, 0.0, 1.0)
	if entre <= 0.0:
		return
	var nom: String = noms[-1]
	var pose: float = 1.0 - pow(1.0 - entre, 3.0)
	var taille_nom: int = 150 if bon else TAILLE_VERDICT
	var lignes_y: Array = [0.645, 0.752, 0.868] if bon else [0.325, 0.48, 0.655]
	var echelle: float = _reduction(nom, taille_nom, e.x - 2.0 * ZoneEcran.MARGE_X - 120.0) * lerpf(0.8 if bon else 2.3, 1.0, pose)
	var y_camp: float = e.y * float(lignes_y[0])
	_au_milieu(camp, Vector2(e.x * 0.5 + 40.0, y_camp), _titre, TAILLE_CAMP, 1.0, Color(couleur, entre))
	_symbole(bon, Vector2(e.x * 0.5 - Charte.large(camp, _titre, TAILLE_CAMP) * 0.5 - 14.0, y_camp), 68.0, Color(couleur, entre), FRAIS if bon else SANG)
	_au_milieu(nom, Vector2(e.x * 0.5, e.y * float(lignes_y[1])), _titre, taille_nom, echelle, Color(couleur, entre))
	var lit: float = clampf((verdict - 0.2) / 0.12, 0.0, 1.0)
	var m: Dictionary = CadreTexte.mesurer(phrase, _corps, TAILLE_PHRASE, LARGEUR_PHRASE, 2)
	var lignes: PackedStringArray = m["lignes"]
	var pas: float = (m["boite"] as Vector2).y / maxf(lignes.size(), 1)
	for i: int in range(lignes.size()):
		_au_milieu(lignes[i], Vector2(e.x * 0.5, e.y * float(lignes_y[2]) + pas * (i + 0.5 - lignes.size() * 0.5)), _corps, int(m["taille"]), 1.0, Color(couleur, lit))


## Le signe d’un camp, de la couleur du texte qu’il précède : un trèfle à quatre feuilles pour la chance, une tête de mort sinon.
## `taille` : sa hauteur (px) ; `fond` : ce qu’on voit par les trous du crâne.
func _symbole(chance: bool, centre: Vector2, taille: float, couleur: Color, fond: Color) -> void:
	draw_set_transform(centre, 0.0, Vector2.ONE * taille / 100.0)
	if chance:
		var coeur: PackedVector2Array = PackedVector2Array([Vector2(2, 0), Vector2(17, 13), Vector2(31, 22), Vector2(43, 22), Vector2(51, 14), Vector2(50, 6), Vector2(40, 0), Vector2(50, -6), Vector2(51, -14), Vector2(43, -22), Vector2(31, -22), Vector2(17, -13)])
		for i: int in range(4):
			var feuille: PackedVector2Array = PackedVector2Array()
			for p: Vector2 in coeur:
				feuille.append((p + Vector2(3, 0)).rotated(PI * 0.25 + PI * 0.5 * i) + Vector2(0, -6))
			draw_colored_polygon(feuille, couleur)
		draw_polyline(PackedVector2Array([Vector2(0, -6), Vector2(2, 30), Vector2(14, 50)]), couleur, 8.0)
	else:
		var trou: Color = Color(fond, couleur.a)
		draw_circle(Vector2(0, -12), 38.0, couleur)
		draw_rect(Rect2(-22, 12, 44, 30), couleur)
		for x: float in [-15.0, 15.0]:
			draw_circle(Vector2(x, -8), 11.0, trou)
		draw_colored_polygon(PackedVector2Array([Vector2(0, 6), Vector2(7, 19), Vector2(-7, 19)]), trou)
		for x: float in [-8.0, 8.0]:
			draw_rect(Rect2(x - 2.5, 28, 5, 15), trou)
	draw_set_transform(Vector2.ZERO)


static func _reduction(t: String, taille: int, large: float) -> float:
	return minf(1.0, large / maxf(Charte.large(t, Polices.titre(), taille), 1.0))


func _au_milieu(t: String, centre: Vector2, police: Font, taille: int, echelle: float, couleur: Color) -> void:
	draw_set_transform(centre, 0.0, Vector2.ONE * echelle)
	Charte.ecrire(self, t, Vector2.ZERO, police, taille, couleur, 0.5)
	draw_set_transform(Vector2.ZERO)
