class_name ToileChaos
extends Control
## Ce que la scène Chaos écrit par-dessus la 3D : la vignette rouge, la roulette des sorts, puis le verdict plein cadre. Menée par
## `SceneChaos`, qui donne le temps ; ici, tout se dessine à partir de quelques nombres.
## Mauvais : une mâchoire noire et rouge se referme sur l’écran. Bon : un bandeau chaud, sans rayons (ils sont au Blink).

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
const LAMPE: Color = Color("FFF3D6")
const CHAUD: Color = Color("FFC46B")
const NUIT: Color = Color("0E1652")
const ENCRE: Color = Color("2A1608")
## Roulette : noms qui défilent avant celui qui reste, écart entre deux noms (px), hauteur de sa fenêtre et place de son milieu.
const TOURS: int = 15
const PAS: float = 128.0
const FENETRE: float = 340.0
const MILIEU: float = 838.0
const TAILLE_NOM: int = 96
const DENTS: int = 9
const TAILLE_VERDICT: int = 210
const TAILLE_PHRASE: int = 60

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
var _titre: Font = Polices.titre(800)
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
		draw_rect(Rect2(Vector2.ZERO, e), Color(LAMPE if bon and verdict > 0.0 else ROUGE, eclair))


func _roulette(e: Vector2) -> void:
	var haut: float = FENETRE * apparition
	var milieu: float = MILIEU / 1080.0 * e.y
	draw_rect(Rect2(0, milieu - haut * 0.5, e.x, haut), Color(NOIR, 0.94))
	for signe: float in [-1.0, 1.0]:
		draw_rect(Rect2(0, milieu + signe * haut * 0.5 - 5.0, e.x, 10.0), SANG)
	var cran: float = 64.0 * apparition
	draw_rect(Rect2(0, milieu - cran, e.x, cran * 2.0), Color(SANG, 0.55))
	for i: int in range(maxi(floori(place) - 2, 0), mini(ceili(place) + 3, noms.size())):
		var loin: float = i - place
		var y: float = loin * PAS
		var pres: float = 1.0 - clampf(absf(loin) / 1.5, 0.0, 1.0)
		if pres <= 0.0 or absf(y) > haut * 0.5:
			continue
		var taille: float = lerpf(0.5, 1.0, pres) * _reduction(noms[i], TAILLE_NOM, e.x - 240.0)
		_au_milieu(noms[i], Vector2(e.x * 0.5, milieu + y * 0.92), _titre, TAILLE_NOM, taille, Color(CHAUD if camps[i] else LAMPE, pres * pres * apparition))


## Mauvais : deux rangées de dents se referment, le nom tombe comme un coup de tampon.
func _machoire(e: Vector2) -> void:
	var ferme: float = clampf(verdict / 0.12, 0.0, 1.0)
	draw_rect(Rect2(0, 0, e.x, e.y), Color(SANG, 0.96 * ferme))
	var haut: float = e.y * 0.21 * ferme
	var large: float = e.x / DENTS
	for signe: float in [0.0, 1.0]:
		var bord: float = signe * e.y
		var vers: float = 1.0 if signe == 0.0 else -1.0
		draw_rect(Rect2(0, bord - (haut * 0.35 if signe == 1.0 else 0.0), e.x, haut * 0.35), NOIR)
		for i: int in range(DENTS + 1):
			var x: float = (i - 0.5 * signe) * large
			draw_colored_polygon(PackedVector2Array([Vector2(x, bord + vers * haut * 0.34), Vector2(x + large, bord + vers * haut * 0.34), Vector2(x + large * 0.5, bord + vers * haut)]), NOIR)
	_ecrire_verdict(e, "Mauvais sort", LAMPE, LAMPE, Color(NOIR, 0.55))


## Bon : la nuit retombe, un bandeau chaud s’ouvre, on respire.
func _soulagement(e: Vector2) -> void:
	var ouvre: float = 1.0 - pow(1.0 - clampf(verdict / 0.2, 0.0, 1.0), 3.0)
	draw_rect(Rect2(0, 0, e.x, e.y), Color(NUIT, 0.72 * ouvre))
	var haut: float = e.y * 0.56 * ouvre
	draw_rect(Rect2(0, (e.y - haut) * 0.5 - 14.0, e.x, haut + 28.0), LAMPE)
	draw_rect(Rect2(0, (e.y - haut) * 0.5, e.x, haut), CHAUD)
	_ecrire_verdict(e, "Ouf, bon sort", ENCRE, ENCRE, Color(LAMPE, 0.0))


func _ecrire_verdict(e: Vector2, camp: String, couleur: Color, second: Color, ombre: Color) -> void:
	var entre: float = clampf((verdict - 0.06) / 0.12, 0.0, 1.0)
	if entre <= 0.0:
		return
	var nom: String = noms[-1]
	var large: float = e.x - 2.0 * ZoneEcran.MARGE_X - 80.0
	var coup: float = lerpf(2.3, 1.0, 1.0 - pow(1.0 - entre, 3.0)) if not bon else lerpf(0.8, 1.0, 1.0 - pow(1.0 - entre, 3.0))
	var echelle: float = _reduction(nom, TAILLE_VERDICT, large) * coup
	_au_milieu(camp, Vector2(e.x * 0.5, e.y * 0.315), _corps, 56, 1.0, Color(second, entre))
	if ombre.a > 0.0:
		_au_milieu(nom, Vector2(e.x * 0.5 + 8.0, e.y * 0.48 + 10.0), _titre, TAILLE_VERDICT, echelle, Color(ombre, ombre.a * entre))
	_au_milieu(nom, Vector2(e.x * 0.5, e.y * 0.48), _titre, TAILLE_VERDICT, echelle, Color(couleur, entre))
	var lit: float = clampf((verdict - 0.2) / 0.12, 0.0, 1.0)
	var m: Dictionary = CadreTexte.mesurer(phrase, _corps, TAILLE_PHRASE, large - 160.0, 2)
	var lignes: PackedStringArray = m["lignes"]
	var pas: float = (m["boite"] as Vector2).y / maxf(lignes.size(), 1)
	for i: int in range(lignes.size()):
		_au_milieu(lignes[i], Vector2(e.x * 0.5, e.y * 0.655 + pas * (i + 0.5 - lignes.size() * 0.5) + 10.0), _corps, int(m["taille"]), 1.0, Color(second, lit))


static func _reduction(t: String, taille: int, large: float) -> float:
	return minf(1.0, large / maxf(Polices.titre(800).get_string_size(t, HORIZONTAL_ALIGNMENT_LEFT, -1, taille).x, 1.0))


func _au_milieu(t: String, centre: Vector2, police: Font, taille: int, echelle: float, couleur: Color) -> void:
	var l: float = police.get_string_size(t, HORIZONTAL_ALIGNMENT_LEFT, -1, taille).x
	draw_set_transform(centre, 0.0, Vector2.ONE * echelle)
	draw_string(police, Vector2(-l * 0.5, (police.get_ascent(taille) - police.get_descent(taille)) * 0.5), t, HORIZONTAL_ALIGNMENT_LEFT, -1, taille, couleur)
	draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
