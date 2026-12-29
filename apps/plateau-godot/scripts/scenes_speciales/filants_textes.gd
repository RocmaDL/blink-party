class_name FilantsTextes
extends Control
## Les textes de la remise des Blinks filants : le cadre du haut (numéro, nom du prix, raison), les pseudos sous les pions, le
## gagnant avec son « +1 », la raison de son prix, et les trois premiers avec leur valeur. Un nom perd sa place dès qu’un autre gagne : on n’en lit qu’un.

const NUIT: Color = Color("0E1652")
const LAMPE: Color = Color("FFF3D6")
const BRUME: Color = Color("B9C2F0")
const TRAIT: Color = Color("3A4A9F")
const OEIL: Texture2D = preload("res://assets/pictos/blink-ouvert.svg")
const LARGEUR_RANGS: float = 1000.0
const HAUTEUR_RANG: float = 60.0
const MARGE_RANGS: Vector2 = Vector2(30, 12)
const Y_RANGS: float = 304.0
const TAILLE_NOM: int = 40
const TAILLE_GAGNANT: int = 54
## Milieu des deux lignes de pseudos (px), de la ligne seule à six joueurs ou moins (les pions sont plus grands), puis du gagnant.
const LIGNES: Array[float] = [926.0, 978.0]
const LIGNE_SEULE: float = 940.0
const Y_GAGNANT: float = 937.0
const Y_PLUS_UN: float = 995.0

var scene: SceneFilants
var _onglet: CadreTexte
var _cadre: CadreTexte
var _noir: ColorRect
var _cle: String = ""
var _e: Dictionary = {}
var _corps: Font = Polices.texte(700)
var _titre: Font = Polices.titre(700)


func _init() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	set_anchors_preset(Control.PRESET_FULL_RECT)
	_cadre = CadreTexte.new()
	_cadre.taille_titre = 64
	_cadre.taille_corps = 42
	_cadre.lignes_titre = 1
	_cadre.lignes_corps = 1
	_cadre.largeur_max = 1728.0
	_cadre.largeur_min = 760.0
	_cadre.marge = Vector2(48, 16)
	_cadre.habiller(NUIT, LAMPE, 4, 36)
	add_child(_cadre)
	_onglet = CadreTexte.new()
	_onglet.taille_corps = 36
	_onglet.lignes_corps = 1
	_onglet.marge = Vector2(28, 4)
	_onglet.habiller(LAMPE, LAMPE, 0, 26)
	_onglet.corps.add_theme_color_override("font_color", NUIT)
	add_child(_onglet)
	_noir = ColorRect.new()
	_noir.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_noir.set_anchors_preset(Control.PRESET_FULL_RECT)
	_noir.color = Color(NUIT, 1.0)
	add_child(_noir)


## `e` : étape (`FilantsTemps.etape`) ; `t` : temps depuis le début de la phase.
func regler(e: Dictionary, t: float) -> void:
	_e = e
	var dans: float = e["dans"]
	_noir.color.a = maxf(1.0 - smoothstep(0.1, 0.6, t), smoothstep(scene.duree() - 0.7, scene.duree() - 0.15, t))
	var x: Dictionary = _prix()
	# le Blink est posé : la règle laisse la place à la raison, car le gagnant n’est pas toujours le premier de la catégorie
	var pose: bool = not x.is_empty() and dans >= FilantsTemps.GAGNANT + 0.4
	var egalite: bool = pose and (x["gagnants"] as Array).size() > 1
	var raison: String = scene.pourquoi(e["index"]) if pose and not egalite else ""
	var cle: String = "%s %s %s %s" % [e["moment"], e["index"], egalite, raison]
	if cle != _cle:
		_cle = cle
		_ecrire_cadre(x, egalite, raison)
	# arrivée d’un cadre : un fondu court, sans rebond, tout de suite lisible
	var depuis: float = dans if not egalite and raison == "" else dans - FilantsTemps.GAGNANT - 0.4
	_cadre.modulate.a = clampf(depuis / 0.3, 0.0, 1.0)
	_onglet.modulate.a = clampf(dans / 0.3, 0.0, 1.0)
	queue_redraw()


func _prix() -> Dictionary:
	return scene.prix[_e["index"]] if str(_e.get("moment", "")) == "prix" else {}


func _ecrire_cadre(x: Dictionary, egalite: bool, raison: String) -> void:
	_onglet.visible = not x.is_empty()
	_cadre.lignes_corps = 2 if raison != "" else 1    # elle nomme déjà le prix : deux lignes à la place du titre et de la règle
	if not x.is_empty():
		_onglet.ecrire("", RecitFilants.numero(int(_e["index"]), scene.prix.size()))
		var regle: String = x["regle"]
		if egalite:
			var top: Array = x["top"]
			regle = RecitFilants.egalite((x["gagnants"] as Array).size(), str(top[0]["valeur"]) if not top.is_empty() else "")
		if raison != "":
			_cadre.ecrire("", Recit.typo(raison))
		else:
			_cadre.ecrire(str(x["libelle"]), Recit.typo(regle))
	elif str(_e["moment"]) == "tirage":
		_cadre.ecrire("Égalité parfaite en tête", Recit.typo("Le ciel tranche : réponse sur le podium"))
	else:
		_cadre.ecrire("Les Blinks filants", RecitFilants.intro(scene.prix.size()))
	var large: float = get_viewport_rect().size.x
	_onglet.position = Vector2((large - _onglet.size.x) * 0.5, ZoneEcran.MARGE_HAUT)
	_cadre.position = Vector2((large - _cadre.size.x) * 0.5, ZoneEcran.MARGE_HAUT + (_onglet.size.y - 10.0 if _onglet.visible else 0.0))


# ---------------------------------------------------------------- dessin

func _draw() -> void:
	if scene == null or _e.is_empty():
		return
	var dans: float = _e["dans"]
	var x: Dictionary = _prix()
	var gagnants: Array = x["gagnants"] if not x.is_empty() else []
	var pose: float = FilantsTemps.arrivees(gagnants.size())[0] if not gagnants.is_empty() else INF
	var noms: Array[Dictionary] = noms_ranges()
	var efface: float = clampf((dans - pose) / 0.3, 0.0, 1.0)
	for i: int in range(noms.size()):
		var reste: float = 1.0 if gagnants.size() > 1 and i in gagnants else 1.0 - efface
		if reste > 0.0:
			_ligne(noms[i]["texte"], noms[i]["centre"], _corps, noms[i]["taille"], Color(LAMPE, reste))
	if gagnants.size() == 1 and efface > 0.0:
		_gagnant(gagnants[0], efface)
	if not x.is_empty() and gagnants.size() <= 3 and dans >= FilantsTemps.TOP:
		_rangs(x["top"], clampf((dans - FilantsTemps.TOP) / 0.3, 0.0, 1.0))


## Écran : milieu du bas de la rangée, sous le joueur `i`.
func colonne(i: int) -> float:
	var camera: Camera3D = scene._camera
	return camera.unproject_position(scene._racine.to_global(Vector3(float(scene.rangee[i]["x"]), SceneFilants.PIEDS, SceneFilants.PROFONDEUR + 0.8))).x


## Les pseudos sous les pions : {texte, centre, taille, large}. À sept ou huit, une fois sur deux sur la ligne du dessous : chacun a
## deux colonnes de large. Rien ne sort de la zone sûre.
func noms_ranges() -> Array[Dictionary]:
	var res: Array[Dictionary] = []
	var n: int = scene.rangee.size()
	if n == 0:
		return res
	var pas: float = colonne(1) - colonne(0) if n > 1 else 600.0
	var deux: bool = pas < 290.0
	var largeur: float = minf(pas * (2.0 if deux else 1.0) - 20.0, 420.0)
	for i: int in range(n):
		var m: Dictionary = ajuster(str(scene.rangee[i]["pseudo"]), _corps, TAILLE_NOM, largeur)
		var demi: float = float(m["large"]) * 0.5
		m["centre"] = Vector2(clampf(colonne(i), ZoneEcran.MARGE_X + demi, get_viewport_rect().size.x - ZoneEcran.MARGE_X - demi), LIGNES[i % 2] if deux else LIGNE_SEULE)
		res.append(m)
	return res


## Police réduite jusqu’à 36 px, puis coupé avec « … » si le texte ne tient toujours pas.
static func ajuster(texte: String, police: Font, voulue: int, largeur: float) -> Dictionary:
	var taille: int = voulue
	while taille > CadreTexte.TAILLE_MIN and _large(texte, police, taille) > largeur:
		taille -= 2
	var t: String = texte
	while t.length() > 3 and _large(t, police, taille) > largeur:
		t = t.substr(0, t.length() - 2).strip_edges() + "…"
	return {"texte": t, "taille": taille, "large": _large(t, police, taille)}


## Place du gagnant : son nom en grand sous lui, puis « +1 » et l’œil.
func place_gagnant(i: int) -> Dictionary:
	var m: Dictionary = ajuster(str(scene.rangee[i]["pseudo"]), _titre, TAILLE_GAGNANT, 720.0)
	var demi: float = maxf(float(m["large"]), 190.0) * 0.5
	m["x"] = clampf(colonne(i), ZoneEcran.MARGE_X + demi, get_viewport_rect().size.x - ZoneEcran.MARGE_X - demi)
	return m


func _gagnant(i: int, alpha: float) -> void:
	var m: Dictionary = place_gagnant(i)
	_ligne(m["texte"], Vector2(m["x"], Y_GAGNANT), _titre, m["taille"], Color(LAMPE, alpha))
	var plus: float = _large("+1", _titre, 48)
	var oeil: Vector2 = Vector2(84.0, 84.0 * OEIL.get_height() / OEIL.get_width())
	var gauche: float = float(m["x"]) - (plus + 14.0 + oeil.x) * 0.5
	_ligne("+1", Vector2(gauche + plus * 0.5, Y_PLUS_UN), _titre, 48, Color(LAMPE, alpha))
	draw_texture_rect(OEIL, Rect2(Vector2(gauche + plus + 14.0, Y_PLUS_UN - oeil.y * 0.5), oeil), false, Color(1, 1, 1, alpha))


## Panneau des trois premiers.
func place_rangs(n: int) -> Rect2:
	return Rect2((get_viewport_rect().size.x - LARGEUR_RANGS) * 0.5, Y_RANGS, LARGEUR_RANGS, n * HAUTEUR_RANG + 2.0 * MARGE_RANGS.y)


## Une ligne : {pseudo, valeur}, ajustés l’un à l’autre. La valeur garde sa place, c’est elle qui explique le prix.
func ligne_rang(l: Dictionary) -> Dictionary:
	var dispo: float = LARGEUR_RANGS - 2.0 * MARGE_RANGS.x - 130.0
	var v: Dictionary = ajuster(str(l["valeur"]), _corps, 44, dispo * 0.55)
	return {"valeur": v, "pseudo": ajuster(str(l["pseudo"]), _corps, 44, dispo - float(v["large"]) - 30.0)}


func _rangs(top: Array, alpha: float) -> void:
	if top.is_empty():
		return
	var r: Rect2 = place_rangs(top.size())
	var fond: StyleBoxFlat = StyleBoxFlat.new()
	fond.bg_color = Color(NUIT, alpha)
	fond.border_color = Color(TRAIT, alpha)
	fond.set_border_width_all(4)
	fond.set_corner_radius_all(30)
	draw_style_box(fond, r)
	for i: int in range(top.size()):
		var l: Dictionary = top[i]
		var y: float = r.position.y + MARGE_RANGS.y + (i + 0.5) * HAUTEUR_RANG
		var x: float = r.position.x + MARGE_RANGS.x
		var encre: Color = Color(LAMPE if bool(l["gagne"]) else BRUME, alpha)
		var m: Dictionary = ligne_rang(l)
		_ligne(str(l["rang"]), Vector2(x + 24.0, y), _titre, 38, encre)
		draw_circle(Vector2(x + 86.0, y), 19.0, Color(LAMPE, alpha))
		draw_circle(Vector2(x + 86.0, y), 15.0, Color(l["couleur"] as Color, alpha))
		_ligne(m["pseudo"]["texte"], Vector2(x + 126.0 + float(m["pseudo"]["large"]) * 0.5, y), _corps, m["pseudo"]["taille"], encre)
		_ligne(m["valeur"]["texte"], Vector2(r.end.x - MARGE_RANGS.x - float(m["valeur"]["large"]) * 0.5, y), _corps, m["valeur"]["taille"], encre)


static func _large(texte: String, police: Font, taille: int) -> float:
	return police.get_string_size(texte, HORIZONTAL_ALIGNMENT_LEFT, -1, taille).x


func _ligne(texte: String, centre: Vector2, police: Font, taille: int, couleur: Color) -> void:
	draw_string(police, Vector2(centre.x - _large(texte, police, taille) * 0.5, centre.y + (police.get_ascent(taille) - police.get_descent(taille)) * 0.5),
		texte, HORIZONTAL_ALIGNMENT_LEFT, -1, taille, couleur)
