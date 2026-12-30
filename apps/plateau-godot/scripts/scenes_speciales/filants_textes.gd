class_name FilantsTextes
extends Control
## Les textes de la remise des Blinks filants : la carte du haut (le prix, sa règle, le combientième), les pseudos sous les pions,
## puis la carte du gagnant, sous lui (« Léa  84 cases  +1 »), et le trio de tête avec ses valeurs. Celui qui avait mieux fait mais a déjà
## un Blink filant le dit sur sa ligne : pas d’autre explication. Un nom perd sa place dès qu’un autre gagne : on n’en lit qu’un.
## Comme la scène, tout se calcule d’après l’heure, rien ne s’enchaîne.

## Le noir de la fin, d’où le podium se lève.
const NUIT: Color = Charte.ENCRE
const TAILLE_PRIX: int = 84
const TAILLE_NOM: int = 42
const TAILLE_GAGNANT: int = 68
const TAILLE_VALEUR: int = 48
const TAILLE_LIGNE: int = 44
const TAILLE_NOTE: int = 36
## L’œil déborde à gauche de la carte ; à droite, le combientième tient la même place : le titre reste au milieu.
const COTE_OEIL: float = 210.0
const PLACE_OEIL: float = 150.0
const PLACE_NUMERO: float = PLACE_OEIL + 12.0
## Milieu des deux lignes de pseudos (px), de la ligne seule à six joueurs ou moins (les pions sont plus grands), puis du gagnant.
const LIGNES: Array[float] = [928.0, 990.0]
const LIGNE_SEULE: float = 950.0
const HAUTEUR_PSEUDO: float = 56.0
const Y_GAGNANT: float = 973.0
const HAUTEUR_GAGNANT: float = 104.0
const HAUTEUR_PLUS_UN: float = 74.0
const TAILLE_PLUS_UN: int = 58
const Y_TRIO: float = 272.0
const HAUTEUR_RANG: float = 70.0
## Sur les côtés, en haut (sous l’arc de la carte) et en bas.
const MARGES_TRIO: Vector3 = Vector3(24.0, 36.0, 18.0)
const COTE_PION: float = 62.0
## Le prix est posé, puis « +1 » saute.
const PLUS_UN_S: float = 0.6

var scene: SceneFilants
var _cadre: CadreTexte
var _numero: CadreTexte
var _carte: Control            # celle du gagnant
var _trio: Control
var _pions: Array[PionVivant] = []
var _noir: ColorRect
var _cle: String = ""
var _e: Dictionary = {}
var _police: Font = Polices.titre()
var _titre: Font = Polices.titre()
var _oeil: Texture2D = Charte.image(Charte.OEIL)


func _init() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	set_anchors_preset(Control.PRESET_FULL_RECT)
	_cadre = CadreTexte.new()
	_cadre.taille_titre = TAILLE_PRIX
	_cadre.taille_corps = 48
	_cadre.lignes_titre = 1
	_cadre.lignes_corps = 1
	_cadre.largeur_max = 1728.0 - PLACE_NUMERO
	_cadre.marge = Vector2(48, 12)
	_cadre.ecart = 0.0
	add_child(_cadre)
	_numero = CadreTexte.new()
	_numero.taille_corps = TAILLE_VALEUR
	_numero.marge = Vector2(26, 4)
	_numero.habiller(Charte.CREUX, Charte.TOUCHE, 0.0)
	_numero.corps.add_theme_font_override("font", _police)
	_cadre.add_child(_numero)
	_trio = _calque(_dessiner_trio)
	for i: int in range(3):
		var p: PionVivant = PionVivant.new()
		p.respire = false
		_trio.add_child(p)
		_pions.append(p)
	_carte = _calque(_dessiner_carte)
	_noir = ColorRect.new()
	_noir.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_noir.set_anchors_preset(Control.PRESET_FULL_RECT)
	_noir.color = NUIT
	add_child(_noir)


func _calque(dessin: Callable) -> Control:
	var c: Control = Control.new()
	c.mouse_filter = Control.MOUSE_FILTER_IGNORE
	c.visible = false
	c.draw.connect(dessin)
	add_child(c)
	return c


## `e` : étape (`FilantsTemps.etape`) ; `t` : temps depuis le début de la phase.
func regler(e: Dictionary, t: float) -> void:
	_e = e
	var dans: float = e["dans"]
	_noir.color.a = maxf(1.0 - smoothstep(0.1, 0.6, t), smoothstep(scene.duree() - 0.7, scene.duree() - 0.15, t))
	var x: Dictionary = _prix()
	var gagnants: Array = x.get("gagnants", [])
	# à égalité, la règle laisse sa place au partage, une fois tous les Blinks posés
	var partage: float = FilantsTemps.GAGNANT + 0.4 if gagnants.size() > 1 else INF
	var cle: String = "%s %s %s" % [e["moment"], e["index"], dans >= partage]
	if cle != _cle:
		_cle = cle
		_ecrire_cadre(x, dans >= partage)
		_ecrire_trio(x.get("top", []))
	Charte.ouvert_a(_cadre, dans if dans < partage else dans - partage)
	var seul: bool = gagnants.size() == 1 and dans >= FilantsTemps.GAGNANT
	if seul:
		_carte.set_meta(&"place", carte_gagnant(gagnants[0]))
		var r: Rect2 = _carte.get_meta(&"place")["rect"]
		_carte.position = r.position
		_carte.size = r.size
	Charte.ouvert_a(_carte, dans - FilantsTemps.GAGNANT if seul else -1.0)
	Charte.ouvert_a(_trio, dans - FilantsTemps.TOP if not gagnants.is_empty() and gagnants.size() <= 3 and _trio.has_meta(&"lignes") else -1.0)
	_carte.queue_redraw()
	queue_redraw()


func _prix() -> Dictionary:
	return scene.prix[_e["index"]] if str(_e.get("moment", "")) == "prix" else {}


func _ecrire_cadre(x: Dictionary, partage: bool) -> void:
	_cadre.cote_image = PLACE_OEIL
	_cadre.image.dort = scene.prix.is_empty()    # aucun prix ce soir : il somnole
	if not x.is_empty():
		var regle: String = x["regle"]
		if partage:
			var top: Array = x["top"]
			regle = RecitFilants.egalite((x["gagnants"] as Array).size(), str(top[0]["valeur"]) if not top.is_empty() else "")
		_cadre.ecrire(str(x["libelle"]), Recit.typo(regle), _oeil)
	elif str(_e["moment"]) == "tirage":
		_cadre.cote_image = 0.0
		_cadre.ecrire("Égalité parfaite en tête", Recit.typo("Le ciel tranche : réponse sur le podium"))
	else:
		_cadre.ecrire("Les Blinks filants", RecitFilants.intro(scene.prix.size()), _oeil)
	_numero.visible = not x.is_empty() and scene.prix.size() > 1
	if _cadre.cote_image > 0.0:
		_cadre.size.x += PLACE_NUMERO
		_cadre.image.size = Vector2(COTE_OEIL, COTE_OEIL)
		_cadre.image.position = Vector2(-COTE_OEIL * 0.22, (_cadre.size.y - Charte.TRANCHE - COTE_OEIL) * 0.5 - 6.0)
	if _numero.visible:
		_numero.ecrire("", "%d/%d" % [int(_e["index"]) + 1, scene.prix.size()])
		_numero.position = Vector2(_cadre.size.x - _cadre.marge.x - _numero.size.x, (_cadre.size.y - Charte.TRANCHE - _numero.size.y) * 0.5 + 6.0)
	_cadre.position = Vector2((get_viewport_rect().size.x - _cadre.size.x) * 0.5, ZoneEcran.MARGE_HAUT)


# ---------------------------------------------------------------- les pseudos

func _draw() -> void:
	if scene == null or _e.is_empty():
		return
	var dans: float = _e["dans"]
	var gagnants: Array = _prix().get("gagnants", [])
	var arrivees: Array[float] = FilantsTemps.arrivees(gagnants.size())
	var noms: Array[Dictionary] = noms_ranges()
	var efface: float = clampf((dans - arrivees[0]) / 0.3 + 1.0, 0.0, 1.0) if not gagnants.is_empty() else 0.0
	for i: int in range(noms.size()):
		var k: int = gagnants.find(i)
		var ouvert: float = dans - arrivees[k] if k >= 0 and gagnants.size() > 1 else -1.0
		if ouvert >= 0.0:    # à égalité, chacun garde son nom : il s’allume à sa couleur quand son Blink se pose
			var c: Vector2 = noms[i]["centre"]
			var h: float = Charte.ressort(ouvert / Charte.OUVRIR_S)
			draw_set_transform(Vector2(0.0, c.y * (1.0 - h)), 0.0, Vector2(1.0, h))
			var place: Vector2 = Vector2(float(noms[i]["large"]) + 2.0 * EtiquettesPions.MARGE_TEXTE, HAUTEUR_PSEUDO)
			EtiquettesPions.dessiner_nom(self, Rect2(c - place * 0.5, place), noms[i]["texte"], scene.rangee[i]["couleur"], false, _police, noms[i]["taille"])
			draw_set_transform(Vector2.ZERO)
		elif efface < 1.0:
			Charte.ecrire(self, noms[i]["texte"], noms[i]["centre"], _police, noms[i]["taille"], Color(Charte.LAMPE, 1.0 - efface), 0.5)


## Écran : milieu du bas de la rangée, sous le joueur `i`.
func colonne(i: int) -> float:
	var camera: Camera3D = scene._camera
	return camera.unproject_position(scene._racine.to_global(Vector3(float(scene.rangee[i]["x"]), SceneFilants.PIEDS, SceneFilants.PROFONDEUR + 0.8))).x


## Les pseudos sous les pions : {texte, centre, taille, large}. Quand les pions se serrent et qu’un nom déborde de sa colonne, une fois
## sur deux sur la ligne du dessous : chacun a deux colonnes de large. Rien ne sort de la zone sûre, pastille comprise.
func noms_ranges() -> Array[Dictionary]:
	var res: Array[Dictionary] = []
	var n: int = scene.rangee.size()
	if n == 0:
		return res
	var pas: float = colonne(1) - colonne(0) if n > 1 else 600.0
	var autour: float = 16.0 + 2.0 * EtiquettesPions.MARGE_TEXTE
	var deborde: Callable = func(j: Dictionary) -> bool: return Charte.large(str(j["pseudo"]), _police, TAILLE_NOM) > pas - autour
	var deux: bool = pas < 310.0 and scene.rangee.any(deborde)
	var largeur: float = minf(pas * (2.0 if deux else 1.0), 476.0) - autour
	for i: int in range(n):
		var m: Dictionary = ajuster(str(scene.rangee[i]["pseudo"]), _police, TAILLE_NOM, largeur)
		var demi: float = float(m["large"]) * 0.5 + EtiquettesPions.MARGE_TEXTE
		m["centre"] = Vector2(clampf(colonne(i), ZoneEcran.MARGE_X + demi, get_viewport_rect().size.x - ZoneEcran.MARGE_X - demi), LIGNES[i % 2] if deux else LIGNE_SEULE)
		res.append(m)
	return res


## Police réduite jusqu’à 36 px, puis coupé avec « … » si le texte ne tient toujours pas.
static func ajuster(texte: String, police: Font, voulue: int, largeur: float) -> Dictionary:
	var taille: int = Charte.taille_pour(texte, police, voulue, largeur)
	var t: String = texte
	while t.length() > 3 and Charte.large(t, police, taille) > largeur:
		t = t.substr(0, t.length() - 2).strip_edges() + "…"
	return {"texte": t, "taille": taille, "large": Charte.large(t, police, taille)}


# ---------------------------------------------------------------- le gagnant

## Sa carte, sous lui : {rect, pseudo, police, taille, large, valeur}.
func carte_gagnant(i: int) -> Dictionary:
	var pseudo: String = str(scene.rangee[i]["pseudo"])
	var valeur: String = ""
	for l: Dictionary in _prix()["top"]:
		if bool(l["gagne"]):
			valeur = str(l["valeur"])
	var titre: Array = Charte.titre_pour(pseudo, TAILLE_GAGNANT, 520.0)
	var l_nom: float = Charte.large(pseudo, titre[0], titre[1])
	var plus_un: float = Charte.large("+1", _titre, TAILLE_PLUS_UN) + 134.0
	var large: float = 40.0 + l_nom + (28.0 + Charte.large(valeur, _police, TAILLE_VALEUR) if valeur != "" else 0.0) + 32.0 + plus_un + 18.0
	var x: float = clampf(colonne(i) - large * 0.5, ZoneEcran.MARGE_X, get_viewport_rect().size.x - ZoneEcran.MARGE_X - large)
	var accent: float = Charte.accent(pseudo, titre[1])
	return {"rect": Rect2(x, Y_GAGNANT - HAUTEUR_GAGNANT * 0.5 - accent, large, HAUTEUR_GAGNANT + accent), "fond": Charte.fond_joueur(scene.rangee[i]["couleur"]),
		"pseudo": pseudo, "police": titre[0], "taille": titre[1], "large": l_nom, "valeur": valeur, "plus_un": plus_un}


func _dessiner_carte() -> void:
	var c: Dictionary = _carte.get_meta(&"place")
	var r: Rect2 = Rect2(Vector2.ZERO, _carte.size)
	Charte.carte(_carte, r, c["fond"])
	var y: float = r.size.y - (HAUTEUR_GAGNANT + Charte.TRANCHE) * 0.5 + 3.0
	Charte.ecrire(_carte, c["pseudo"], Vector2(40.0, y), c["police"], c["taille"])
	Charte.ecrire(_carte, c["valeur"], Vector2(68.0 + float(c["large"]), y + 2.0), _police, TAILLE_VALEUR)
	var saut: float = Charte.ressort(clampf((float(_e["dans"]) - FilantsTemps.GAGNANT - PLUS_UN_S) / 0.5, 0.0, 1.0))
	if saut < 0.05:
		return
	var demi: Vector2 = Vector2(float(c["plus_un"]), HAUTEUR_PLUS_UN) * 0.5
	_carte.draw_set_transform(Vector2(r.end.x - 18.0 - demi.x, y), 0.0, Vector2(saut, saut))
	Charte.pastille(_carte, Rect2(-demi, demi * 2.0), Charte.PAPIER)
	Charte.ecrire(_carte, "+1", Vector2(24.0 - demi.x, 0.0), _titre, TAILLE_PLUS_UN)
	_carte.draw_texture_rect(_oeil, Rect2(demi.x - 100.0, -32.0, 86.0, 86.0 * 0.7), false)
	_carte.draw_set_transform(Vector2.ZERO)


# ---------------------------------------------------------------- le trio de tête

## Une ligne : son pseudo, sa valeur, et `deja` s’il avait mieux fait que le gagnant.
func _ecrire_trio(top: Array) -> void:
	var lignes: Array[Dictionary] = []
	var large: float = 700.0
	var gagne: bool = top.is_empty() or not top.any(func(l: Dictionary) -> bool: return bool(l["gagne"]))
	for i: int in range(3):
		_pions[i].visible = i < top.size()
		if i >= top.size():
			continue
		var l: Dictionary = (top[i] as Dictionary).duplicate()
		gagne = gagne or bool(l["gagne"])
		l["deja"] = "" if gagne else "en a déjà un"
		l["fond"] = Charte.fond_joueur(l["couleur"])
		l["l_pseudo"] = Charte.large(str(l["pseudo"]), _police, TAILLE_LIGNE)
		var suite: float = Charte.large(str(l["deja"]), _police, TAILLE_NOTE) + 90.0 if l["deja"] != "" else 0.0
		large = maxf(large, 160.0 + float(l["l_pseudo"]) + suite + 60.0 + Charte.large(str(l["valeur"]), _police, TAILLE_LIGNE) + 28.0)
		lignes.append(l)
		for j: Dictionary in scene.rangee:
			if (j["couleur"] as Color).is_equal_approx(l["couleur"]):
				_pions[i].montrer(PictosPions.texture(str(j["astre"]), j["couleur"]))
	if lignes.is_empty():
		_trio.remove_meta(&"lignes")
		return
	_trio.set_meta(&"lignes", lignes)
	_trio.size = Vector2(large + 2.0 * MARGES_TRIO.x, lignes.size() * HAUTEUR_RANG + MARGES_TRIO.y + MARGES_TRIO.z + Charte.TRANCHE)
	_trio.position = Vector2((get_viewport_rect().size.x - _trio.size.x) * 0.5, Y_TRIO)
	for i: int in range(lignes.size()):
		_pions[i].size = Vector2(COTE_PION, COTE_PION)
		_pions[i].position = Vector2(MARGES_TRIO.x + 72.0, MARGES_TRIO.y + (i + 0.5) * HAUTEUR_RANG - COTE_PION * 0.5)
	_trio.queue_redraw()


func _dessiner_trio() -> void:
	var lignes: Array[Dictionary] = _trio.get_meta(&"lignes")
	Charte.carte(_trio, Rect2(Vector2.ZERO, _trio.size), Charte.PAPIER, Charte.PANNEAU)
	for i: int in range(lignes.size()):
		var l: Dictionary = lignes[i]
		var r: Rect2 = Rect2(MARGES_TRIO.x, MARGES_TRIO.y + i * HAUTEUR_RANG, _trio.size.x - 2.0 * MARGES_TRIO.x, HAUTEUR_RANG)
		var y: float = r.get_center().y
		if bool(l["gagne"]):
			Charte.carte(_trio, r, l["fond"], Charte.TOUCHE, 0.0)
		Charte.ecrire(_trio, str(l["rang"]), Vector2(r.position.x + 42.0, y), _police, TAILLE_LIGNE, Charte.ENCRE, 0.5)
		Charte.ecrire(_trio, l["pseudo"], Vector2(r.position.x + 150.0, y), _police, TAILLE_LIGNE)
		Charte.ecrire(_trio, l["valeur"], Vector2(r.end.x - 28.0, y), _police, TAILLE_LIGNE, Charte.ENCRE, 1.0)
		if l["deja"] != "":
			var x: float = r.position.x + 164.0 + float(l["l_pseudo"])
			Charte.ecrire(_trio, l["deja"], Vector2(x, y + 2.0), _police, TAILLE_NOTE, Charte.ENCRE_DOUCE)
			_trio.draw_texture_rect(_oeil, Rect2(x + Charte.large(l["deja"], _police, TAILLE_NOTE) + 12.0, y - 24.0, 64.0, 64.0 * 0.7), false)
