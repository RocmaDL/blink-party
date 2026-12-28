class_name TextesRoulette
extends Control
## L’interface de la roulette à tartes, écrite par-dessus la 3D. Peu de choses, chacune à sa place :
## en haut à gauche la manche, en haut au milieu à qui de tirer et sur qui, en haut à droite les dix dernières secondes ;
## près de chaque pion son nom et ses vies, sur sa couleur quand c’est à lui ; en bas, combien de projectiles
## contient le canon, ce qu’il y a à faire et la phrase du moment.

const NUIT: Color = Color("0E1652")
const LAMPE: Color = Color("FFF3D6")
const BRUME: Color = Color("B9C2F0")
const TRAIT: Color = Color("6D78C8")
const CORAIL: Color = Color("FF6B4A")
const TURQUOISE: Color = Color("33D69F")
const ROSE: Color = Color("FF6FD8")
const TAILLE_NOM: int = 36
const TAILLE_PHRASE: int = 44
const TAILLE_CONSIGNE: int = 52
const TAILLE_COMPTE: int = 120
const TAILLE_RESTE: int = 100       # un chiffre de 70 px : lu à trois mètres
const TAILLE_ONOMATOPEE: int = 150
const LARGEUR_NOM: float = 330.0
const LARGEUR_NOM_A_HUIT: float = 222.0    # à sept et huit, les places du bord sont près de l’écran : plus long, le nom couvrirait le visage
const HAUTEUR_PLAQUE: float = 94.0
## La bande du haut, « à qui de jouer » : les mots et la place de `BandeauTour`, le composant des téléphones et de la télé de secours.
const HAUT_BANDE: float = 96.0
const TAILLE_BANDE: int = 52
const PAS_POINT: float = 40.0
## Dans la bande : « Au tour de », et le pseudo en grand.
const TAILLE_AVANT: int = 48
const TAILLE_QUI: int = 76
## Les vies se comptent à trois mètres.
const COTE_VIE: float = 46.0
const PAS_VIE: float = 56.0
const HAUTEUR_VIES: float = 112.0
const TAILLE_CANON: int = 64
const PAS_ROND: float = 34.0
const DOUBLE_CREME: String = "Double crème"

var scene: SceneRoulette
var _nom: Font = Polices.texte(700)
var _chiffre: Font = Polices.titre(800)
var _titre: Font = Polices.titre(600)
var _vies_vues: Dictionary = {}     # id -> vies à l’image d’avant
var _battement: Dictionary = {}     # id -> instant du dernier changement
var _t: float = 0.0
var _tireur: String = ""           # à qui la bande donnait la main à l’image d’avant
var _tour_depuis: float = -9.0


func _init() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	set_anchors_preset(Control.PRESET_FULL_RECT)


func _process(delta: float) -> void:
	_t += delta


func _draw() -> void:
	if scene == null or not is_instance_valid(scene) or scene.canon == null or not scene._dedans or scene.etape == "resultats":
		return
	if scene.mode == "charge":
		_compte()
	for p: Dictionary in plaques():
		_plaque(p)
	_banc()
	_dans_le_canon()
	_haut()
	if scene.onomatopee != "" and scene.age_onomatopee < 1.15 and scene.sujet != null:
		_onomatopee()
	_phrase()
	_consigne()


func ecran() -> Vector2:
	return get_viewport_rect().size if is_inside_tree() else ZoneEcran.TAILLE_REF


func _vers_ecran(monde: Vector3) -> Vector2:
	return scene._camera.unproject_position(monde)


# ---------------------------------------------------------------- les plaques des joueurs

## Une plaque par joueur à table : {convive, rect, alpha}. Au fond, au-dessus de la tête ; sur les côtés, vers l’extérieur.
## En gros plan, il ne reste que celle du sujet, du côté où le canon n’est pas.
func plaques() -> Array[Dictionary]:
	var res: Array[Dictionary] = []
	var haut_zone: float = ZoneEcran.MARGE_HAUT + (HAUT_BANDE if scene.mode in ["choix", "gadget", "tir", "verdict"] else 56.0) + 12.0
	var zone: Rect2 = Rect2(ZoneEcran.MARGE_X, haut_zone, ecran().x - 2.0 * ZoneEcran.MARGE_X, ecran().y - haut_zone - (260.0 if consigne() != "" else 150.0))
	var g: float = scene.gros_plan
	for c: Convive in scene.convives:
		var vient_de_perdre: bool = c == scene.sujet and scene.mode == "verdict" and not c.au_banc    # le temps de voir son cœur partir
		if c.au_banc and not c.en_trajet() or scene.vies_de(c.id) <= 0 and not vient_de_perdre:
			continue
		var alpha: float = 1.0 if c == scene.sujet else clampf(1.0 - 2.2 * g, 0.0, 1.0)
		if c == scene.sujet and g > 0.0 and g < 1.0:
			alpha = absf(g - 0.5) * 2.0    # elle change de place : elle s’efface au passage
		if alpha <= 0.01:
			continue
		var t: Vector2 = Vector2(largeur_plaque(c), HAUTEUR_VIES)
		var r: Rect2
		var tete: Vector2 = _vers_ecran(c.global_position + Vector3(0, 1.72 * c.pion._echelle_base, 0))
		var milieu: Vector2 = _vers_ecran(c.global_position + Vector3(0, 0.75 * c.pion._echelle_base, 0))
		var demi: float = absf(_vers_ecran(c.global_position + scene._camera.global_basis.x * 0.80 * c.pion._echelle_base).x - _vers_ecran(c.global_position).x)
		if c == scene.sujet and g >= 0.5:
			r = Rect2(Vector2(milieu.x - demi - 24.0 - t.x if _canon_a_droite() else milieu.x + demi + 24.0, milieu.y + 20.0), t)
		else:
			var angle: float = RegieRoulette.angle_place(c.indice, c.nombre)
			if absf(angle) < 0.10:
				r = Rect2(Vector2(tete.x - t.x * 0.5, tete.y - t.y), t)
			elif absf(angle) < 0.62:    # au fond : au-dessus, poussée vers l’extérieur pour laisser la place au voisin
				r = Rect2(Vector2(tete.x - 70.0 if angle > 0.0 else tete.x + 70.0 - t.x, tete.y - t.y), t)
			else:
				r = Rect2(Vector2(milieu.x + demi if angle > 0.0 else milieu.x - demi - t.x, milieu.y - t.y * 0.5), t)
		var centre: Vector2 = ZoneEcran.borner(r.get_center(), t * 0.5, zone)
		res.append({"convive": c, "rect": Rect2(centre - t * 0.5, t), "alpha": alpha})
	return res


## Ce qui se passe à droite du visage, en gros plan : le canon pendant le tir, l’objet en main sinon. La plaque et le bruit de
## bande dessinée vont de l’autre côté.
func _canon_a_droite() -> bool:
	return scene._vers_canon() >= 0.0 if scene.mode in ["tir", "verdict"] else scene.cote_libre(scene.sujet) > 0.0


func nom_court(pseudo: String) -> String:
	var n: String = pseudo
	var large: float = LARGEUR_NOM if _combien() < 7 else LARGEUR_NOM_A_HUIT
	while n.length() > 3 and _large(n, _nom, TAILLE_NOM) > large:
		n = n.left(n.length() - (1 if n == pseudo else 2)).strip_edges() + "…"
	return n


func _combien() -> int:
	return scene.convives.size()


func largeur_plaque(c: Convive) -> float:
	var j: Dictionary = scene.joueur(c.id)
	var bas: float = PAS_VIE * float(int(j.get("viesMax", 3))) + (46.0 if _a_parie(c) else 0.0)
	return maxf(_large(nom_court(c.pseudo), _nom, TAILLE_NOM), maxf(bas, _large(_gain(c), _chiffre, TAILLE_NOM) + bas + 14.0 if _gain(c) != "" else 0.0)) + 36.0


func _a_parie(c: Convive) -> bool:
	return scene.mode == "choix" and (scene.vue.get("parieurs", []) as Array).has(c.id)


## « +40 » : ce que ce coup ou cette manche vient de rapporter, une fois l’effet passé.
func _gain(c: Convive) -> String:
	var liste: Array = []
	if scene.mode == "verdict" and scene.t > scene.instant_impact() + 0.9:
		liste = scene.verdict().get("gains", [])
	elif scene.etape == "manche" and scene.t > 1.0:
		liste = scene.vue.get("gains", [])
	for g: Variant in liste:
		if typeof(g) == TYPE_DICTIONARY and str(g.get("joueurId", "")) == c.id and int(g.get("gain", 0)) > 0:
			return "+%d" % int(g["gain"])
	return ""


func _plaque(p: Dictionary) -> void:
	var c: Convive = p["convive"]
	var r: Rect2 = p["rect"]
	var a: float = p["alpha"]
	var a_lui: bool = str(scene.vue.get("actifId", "")) == c.id and scene.etape == "jeu"
	_fond(r, c.couleur if a_lui else NUIT, a if a_lui else 0.90 * a, 18, Color(LAMPE, a) if a_lui else Color.TRANSPARENT, 4 if a_lui else 0)
	var encre: Color = NUIT if a_lui else LAMPE
	_ecrire(nom_court(c.pseudo), Vector2(r.position.x + 18.0, r.position.y + 28.0), _nom, TAILLE_NOM, Color(encre, a))
	var j: Dictionary = scene.joueur(c.id)
	var vies: int = scene.vies_de(c.id)
	if int(_vies_vues.get(c.id, vies)) != vies:
		_battement[c.id] = _t
	_vies_vues[c.id] = vies
	var age: float = _t - float(_battement.get(c.id, -9.0))
	var x: float = r.position.x + 18.0 + PAS_VIE * 0.5 - 4.0
	var y: float = r.position.y + 78.0
	for k: int in range(int(j.get("viesMax", 3))):
		var bat: float = 1.0 + 0.7 * maxf(0.0, 1.0 - age / 0.5) * (1.0 if k == vies or k == vies - 1 else 0.0)
		_coeur(Vector2(x, y), COTE_VIE * bat, k < vies, a, a_lui)
		x += PAS_VIE
	x += 4.0 - PAS_VIE * 0.5
	if _a_parie(c):
		_coche(Vector2(x + 18.0, y), a)
	var gain: String = _gain(c)
	if gain != "":
		_ecrire(gain, Vector2(x + 10.0, y), _chiffre, TAILLE_NOM, Color(NUIT if a_lui else TURQUOISE, a))


## Ceux du banc n’ont plus de nom à l’écran, seulement leurs paris justes de suite : trois, et ils reviennent.
func _banc() -> void:
	if scene.gros_plan > 0.45:
		return
	for c: Convive in scene.convives:
		if not c.au_banc or c.en_trajet():
			continue
		var p: Vector2 = _vers_ecran(c.global_position + Vector3(0, -0.02, 0.5)) + Vector2(0, 26.0)
		var serie: Variant = scene.joueur(c.id).get("serie")
		if serie != null:
			for k: int in range(3):
				var q: Vector2 = p + Vector2((k - 1) * 30.0, 0)
				draw_circle(q, 13.0, NUIT)
				draw_circle(q, 9.0, TURQUOISE if k < int(serie) else TRAIT)
		if _a_parie(c):
			_coche(p + Vector2(0, 34.0 if serie != null else 0.0), 1.0)


# ---------------------------------------------------------------- haut et bas de l’écran

func _haut() -> void:
	if titre_manche() != "":
		_pastille(titre_manche(), Vector2(ZoneEcran.MARGE_X, ZoneEcran.MARGE_HAUT), LAMPE, NUIT)
	if derniers_paris():
		_bande_tous(cadre_bande(), (scene.vue.get("parieurs", []) as Array).size(), int(scene.vue.get("attendus", 0)))
	elif scene.mode in ["choix", "gadget", "tir", "verdict"]:
		_bande_du_tour()
	if reste_visible() >= 0:
		_dessiner_le_reste(reste_visible())


## Secondes à montrer, ou −1 : le compte à rebours ne paraît que dans les dix dernières.
func reste_visible() -> int:
	var reste: int = ceili(scene.duree - scene.t)
	return reste if scene.mode == "choix" and reste <= 10 and reste >= 0 else -1


## Les dix dernières secondes, en haut à droite. Avant, aucun compte à rebours.
func _dessiner_le_reste(reste: int) -> void:
	var texte: String = str(reste)
	var large: float = maxf(_large(texte, _chiffre, TAILLE_RESTE) + 56.0, 150.0)
	var r: Rect2 = Rect2(ecran().x - ZoneEcran.MARGE_X - large, ZoneEcran.MARGE_HAUT, large, 120.0)
	_fond(r, NUIT, 0.94, 28, CORAIL if reste <= 3 else TRAIT, 4)
	_centrer(texte, r.get_center(), _chiffre, TAILLE_RESTE, CORAIL if reste <= 3 else LAMPE)


func titre_manche() -> String:
	return str(SceneRoulette._dico(scene.vue.get("manche")).get("titre", ""))


## Bord droit du titre de la manche, en haut à gauche : rien ne vient le toucher.
func bord_pastille() -> float:
	return ZoneEcran.MARGE_X + _large(titre_manche(), _titre, TAILLE_NOM) + 44.0 if titre_manche() != "" else 0.0


## Une bande de cette largeur au milieu du haut, entre le titre de la manche et la place du compte à rebours.
func _entre_les_coins(large: float) -> Rect2:
	var gauche: float = bord_pastille() + 24.0
	return Rect2(maxf(minf((ecran().x - large) * 0.5, ecran().x - ZoneEcran.MARGE_X - 174.0 - large), gauche), ZoneEcran.MARGE_HAUT, large, HAUT_BANDE)


## Les ronds se serrent à grande table.
func _pas_point(attendus: int) -> float:
	return PAS_POINT if attendus <= 4 else 28.0


# ---------------------------------------------------------------- la bande du haut : à qui de jouer

## Le tireur a choisi, en secret : on n’attend plus que des paris.
func derniers_paris() -> bool:
	return scene.mode == "choix" and bool(scene.vue.get("cibleChoisie", false)) and int(scene.vue.get("attendus", 0)) > 0


## Qui tire, et sur qui : [texte, taille] à la suite. La cible n’est nommée qu’une fois le canon arrêté sur elle.
func mots_du_tour() -> Array[Array]:
	var actif: Convive = scene.convive(scene.vue.get("actifId"))
	if actif == null:
		return []
	var cible: Convive = scene.convive(scene.vue.get("cibleId"))
	if cible == null or not scene.cible_connue():
		return [[Recit.de(actif.pseudo).trim_suffix(actif.pseudo).insert(0, "Au tour "), TAILLE_AVANT], [actif.pseudo, TAILLE_QUI]]
	if cible == actif:
		return [[actif.pseudo, TAILLE_QUI], [" se vise", TAILLE_AVANT]]
	return [[actif.pseudo, TAILLE_QUI], [" vise ", TAILLE_AVANT], [cible.pseudo, TAILLE_QUI]]


## De 0 à 1 : deux pseudos très larges se serrent pour tenir entre la manche et le compte à rebours.
func _echelle_du_tour() -> float:
	var large: float = 0.0
	for m: Array in mots_du_tour():
		large += _large(m[0], _chiffre, m[1])
	return minf(1.0, (ecran().x - ZoneEcran.MARGE_X - 174.0 - bord_pastille() - 24.0 - 80.0) / maxf(large, 1.0))


func cadre_bande() -> Rect2:
	if derniers_paris():
		return _entre_les_coins(largeur_bande_tous(int(scene.vue.get("attendus", 0))))
	var large: float = 80.0
	for m: Array in mots_du_tour():
		large += _large(m[0], _chiffre, int(m[1] * _echelle_du_tour()))
	return _entre_les_coins(large)


## Sur la couleur de qui tire. Elle grossit un instant quand la main change.
func _bande_du_tour() -> void:
	var actif: Convive = scene.convive(scene.vue.get("actifId"))
	if actif == null:
		return
	if actif.id != _tireur:
		_tireur = actif.id
		_tour_depuis = _t
	var r: Rect2 = cadre_bande()
	var age: float = _t - _tour_depuis
	draw_set_transform(r.get_center(), 0.0, Vector2.ONE * (1.0 + 0.12 * exp(-7.0 * age) * cos(age * 14.0)))
	_fond(Rect2(-r.size * 0.5, r.size), actif.couleur, 1.0, 28, LAMPE, 6)
	var x: float = 40.0 - r.size.x * 0.5
	for m: Array in mots_du_tour():
		var taille: int = int(m[1] * _echelle_du_tour())
		_ecrire(m[0], Vector2(x, 0.0), _chiffre, taille, NUIT)
		x += _large(m[0], _chiffre, taille)
	draw_set_transform(Vector2.ZERO)


## « Tout le monde joue », un rond par réponse attendue, « 2 sur 4 ».
func largeur_bande_tous(attendus: int) -> float:
	return 40.0 + _large(titre_tous(), _chiffre, TAILLE_BANDE) + 32.0 + _pas_point(attendus) * attendus + 12.0 + _large("%d sur %d" % [attendus, attendus], _nom, TAILLE_PHRASE) + 40.0


func titre_tous() -> String:
	return "Derniers paris"


func _bande_tous(r: Rect2, fait: int, attendus: int) -> void:
	_fond(r, NUIT, 0.94, 28, TRAIT, 4)
	var y: float = r.get_center().y
	var x: float = r.position.x + 40.0
	var tous: bool = fait >= attendus
	_ecrire(titre_tous() if not tous else "C’est choisi !", Vector2(x, y), _chiffre, TAILLE_BANDE, LAMPE)
	x += _large(titre_tous(), _chiffre, TAILLE_BANDE) + 32.0
	var pas: float = _pas_point(attendus)
	for k: int in range(attendus):
		var p: Vector2 = Vector2(x + pas * (k + 0.5), y)
		draw_circle(p, pas * 0.38, LAMPE if k < fait else TRAIT)
		if k >= fait:
			draw_circle(p, pas * 0.28, NUIT)
	x += pas * attendus + 12.0
	_ecrire("%d sur %d" % [mini(fait, attendus), attendus], Vector2(x, y), _nom, TAILLE_PHRASE, LAMPE)


# ---------------------------------------------------------------- ce qui reste dans le canon

## Combien de projectiles encore, en grand : un rond par projectile, sans dire lequel. À chacun de compter.
func restants() -> int:
	var n: int = int(scene.vue.get("restants", 0))
	return n + 1 if scene.mode == "verdict" and scene.t < scene.instant_impact() else n


## Sur une ligne, au-dessus de la consigne et de la phrase : jamais dessous.
func cadre_canon() -> Rect2:
	var n: int = restants()
	var large: float = 64.0 + _large(_mots_du_canon(), _nom, TAILLE_PHRASE)
	if n > 0:
		large += _large(str(n), _chiffre, TAILLE_CANON) + 16.0 + 24.0 + PAS_ROND * n
	if _double_creme():
		large += 20.0 + _large(DOUBLE_CREME, _titre, TAILLE_NOM) + 44.0
	return Rect2((ecran().x - large) * 0.5, _haut_des_phrases() - 8.0 - 78.0, large, 78.0)


## Le haut de ce qui est écrit en bas de l’écran, phrase et consigne comprises.
func _haut_des_phrases() -> float:
	var y: float = ecran().y - ZoneEcran.MARGE_BAS
	if scene.phrase() != "":
		y -= 54.0 * couper(scene.phrase(), 1440.0).size() + 28.0 + (14.0 if consigne() != "" else 0.0)
	return y - (84.0 if consigne() != "" else 0.0)


func _mots_du_canon() -> String:
	return "dans le canon" if restants() > 0 else "Canon vide"


func _double_creme() -> bool:
	return bool(scene.vue.get("doubleCreme", false))


func _dans_le_canon() -> void:
	var a: float = clampf(1.0 - 4.0 * scene.gros_plan, 0.0, 1.0)
	if a <= 0.01 or not scene.mode in ["choix", "gadget", "tir", "verdict"]:
		return
	var n: int = restants()
	var r: Rect2 = cadre_canon()
	var y: float = r.get_center().y
	_fond(r, NUIT, 0.94 * a, 26, Color(ROSE if _double_creme() else TRAIT, a), 4)
	var x: float = r.position.x + 32.0
	if n > 0:
		_ecrire(str(n), Vector2(x, y), _chiffre, TAILLE_CANON, Color(LAMPE, a))
		x += _large(str(n), _chiffre, TAILLE_CANON) + 16.0
	_ecrire(_mots_du_canon(), Vector2(x, y), _nom, TAILLE_PHRASE, Color(LAMPE, a))
	x += _large(_mots_du_canon(), _nom, TAILLE_PHRASE)
	if n > 0:
		x += 24.0
		for k: int in range(n):
			draw_circle(Vector2(x + PAS_ROND * (k + 0.5), y), 13.0, Color(LAMPE, a))
		x += PAS_ROND * n
	if _double_creme():
		_pastille(DOUBLE_CREME, Vector2(x + 20.0, y - 25.0), Color(ROSE, a), Color(NUIT, a))


## Pendant la charge : ce qui est entré, compté en grand dans les deux coins du haut, loin des visages.
func _compte() -> void:
	var ch: Dictionary = SceneRoulette._dico(scene.vue.get("charge"))
	var temps: Array[float] = RegieRoulette.charge(scene.duree, int(ch.get("tartes", 0)) + int(ch.get("confettis", 0)))
	var a: float = smoothstep(0.2, 0.5, scene.t) * (1.0 - smoothstep(scene.duree - 0.45, scene.duree - 0.1, scene.t))
	var y: float = 252.0
	for cote: int in range(2):
		var combien: int = scene.compte_tartes if cote == 0 else scene.compte_confettis
		var mot: String = ("tarte" if cote == 0 else "confettis") + ("s" if cote == 0 and combien > 1 else "")
		var r: Rect2 = Rect2(ZoneEcran.MARGE_X if cote == 0 else ecran().x - ZoneEcran.MARGE_X - 280.0, y - 122.0, 280.0, 236.0)
		_fond(r, NUIT, 0.92 * a, 32, Color(LAMPE if cote == 0 else ROSE, a), 6)
		_centrer(str(combien), r.position + Vector2(140.0, 86.0), _chiffre, TAILLE_COMPTE, Color(LAMPE if cote == 0 else ROSE, a))
		_centrer(mot, r.position + Vector2(140.0, 190.0), _nom, TAILLE_PHRASE, Color(LAMPE, a))
	if scene.t > temps[2]:
		_centrer("On mélange\u00A0!", Vector2(ecran().x * 0.5, 160.0), _chiffre, 80, Color(LAMPE, a), true)


## Ce qu’il y a à faire pendant qu’un joueur vise ; à la fin d’une manche, qui l’a gagnée.
func consigne() -> String:
	if scene.etape == "manche":
		var gagnant: Convive = scene.convive(scene.vue.get("gagnantId"))
		return "%s gagne la manche" % gagnant.pseudo if gagnant != null and scene.t > 0.35 else ""
	var actif: Convive = scene.convive(scene.vue.get("actifId"))
	if scene.mode != "choix" or actif == null or derniers_paris():
		return ""
	return "Les autres, pariez\u00A0: tarte ou confettis\u00A0?" if _paris_manquants() else "%s choisit sa cible" % actif.pseudo


func _paris_manquants() -> bool:
	return (scene.vue.get("parieurs", []) as Array).size() < int(scene.vue.get("attendus", 0))


func _couleur_consigne() -> Color:
	var qui: Convive = scene.convive(scene.vue.get("gagnantId") if scene.etape == "manche" else scene.vue.get("actifId"))
	return LAMPE if qui == null or scene.etape != "manche" and _paris_manquants() else qui.couleur


func _consigne() -> void:
	var texte: String = consigne()
	if texte == "":
		return
	var large: float = _large(texte, _titre, TAILLE_CONSIGNE) + 80.0
	var r: Rect2 = Rect2((ecran().x - large) * 0.5, _haut_des_phrases(), large, 84.0)
	_fond(r, _couleur_consigne(), 1.0, 26, LAMPE if _couleur_consigne() != LAMPE else CORAIL, 5)
	_centrer(texte, r.get_center(), _titre, TAILLE_CONSIGNE, NUIT)


func _phrase() -> void:
	var texte: String = scene.phrase()
	if texte == "" or scene.etape == "intro":
		return
	var lignes: PackedStringArray = couper(texte, 1440.0)
	var large: float = 0.0
	for l: String in lignes:
		large = maxf(large, _large(l, _nom, TAILLE_PHRASE))
	var haute: float = 54.0 * lignes.size() + 28.0
	var r: Rect2 = Rect2((ecran().x - large) * 0.5 - 40.0, ecran().y - ZoneEcran.MARGE_BAS - haute, large + 80.0, haute)
	_fond(r, NUIT, 0.94, 22, TRAIT, 3)
	for i: int in range(lignes.size()):
		_centrer(lignes[i], Vector2(ecran().x * 0.5, r.position.y + 14.0 + 27.0 + 54.0 * i), _nom, TAILLE_PHRASE, LAMPE)


## La phrase sur une ligne, ou deux coupées à un espace ordinaire.
func couper(texte: String, au_plus: float) -> PackedStringArray:
	var res: PackedStringArray = PackedStringArray([""])
	for mot: String in texte.split(" "):
		var essai: String = mot if res[-1] == "" else res[-1] + " " + mot
		if res[-1] != "" and res.size() < 2 and _large(essai, _nom, TAILLE_PHRASE) > au_plus:
			res.append(mot)
		else:
			res[-1] = essai
	return res


## Le bruit de bande dessinée, de travers, au-dessus du visage, du côté libre.
func _onomatopee() -> void:
	var age: float = scene.age_onomatopee
	var pousse: float = 1.0 + 1.1 * exp(-9.0 * age) * cos(age * 20.0) - exp(-26.0 * age)
	var a: float = 1.0 - smoothstep(0.85, 1.15, age)
	var centre: Vector2 = cadre_onomatopee().get_center()
	draw_set_transform(centre, deg_to_rad(-9.0), Vector2.ONE * maxf(pousse, 0.05))
	var couleur: Color = ROSE if scene.onomatopee.begins_with("POUF") or scene.onomatopee.begins_with("ATCH") else LAMPE
	_centrer(scene.onomatopee, Vector2.ZERO, _chiffre, _taille_onomatopee(), Color(couleur, a), true, 34)
	draw_set_transform(Vector2.ZERO)


func _taille_onomatopee() -> int:
	return TAILLE_ONOMATOPEE if scene.onomatopee.length() < 9 else 108    # « DOUBLE SPLAF ! » laisse voir le visage


## La place qu’il occupe, penché compris : jamais sur la plaque du sujet, qui montre au même moment la vie perdue.
func cadre_onomatopee() -> Rect2:
	var visage: Vector2 = _vers_ecran(scene.sujet.visage())
	var large: float = _large(scene.onomatopee, _chiffre, _taille_onomatopee()) * cos(deg_to_rad(9.0)) + 60.0
	var haut: float = 140.0 + large * sin(deg_to_rad(9.0))
	var x: float = clampf(visage.x + (-460.0 if _canon_a_droite() else 460.0), ZoneEcran.MARGE_X + large * 0.5, ecran().x - large * 0.5 - ZoneEcran.MARGE_X)
	var y: float = maxf(visage.y - 300.0, ZoneEcran.MARGE_HAUT + HAUT_BANDE + 16.0 + haut * 0.5)
	for p: Dictionary in plaques():
		if p["convive"] == scene.sujet:
			y = minf(y, (p["rect"] as Rect2).position.y - 12.0 - haut * 0.5)
	return Rect2(Vector2(x - large * 0.5, y - haut * 0.5), Vector2(large, haut))


# ---------------------------------------------------------------- dessin

func _large(texte: String, police: Font, taille: int) -> float:
	return police.get_string_size(texte, HORIZONTAL_ALIGNMENT_LEFT, -1, taille).x


func _ecrire(texte: String, p: Vector2, police: Font, taille: int, couleur: Color) -> void:
	draw_string(police, Vector2(p.x, p.y + (police.get_ascent(taille) - police.get_descent(taille)) * 0.5), texte, HORIZONTAL_ALIGNMENT_LEFT, -1, taille, couleur)


func _centrer(texte: String, centre: Vector2, police: Font, taille: int, couleur: Color, contour: bool = false, epais: int = 22) -> void:
	var p: Vector2 = centre + Vector2(-_large(texte, police, taille) * 0.5, (police.get_ascent(taille) - police.get_descent(taille)) * 0.5)
	if contour:
		draw_string_outline(police, p, texte, HORIZONTAL_ALIGNMENT_LEFT, -1, taille, epais, Color(NUIT, couleur.a))
	draw_string(police, p, texte, HORIZONTAL_ALIGNMENT_LEFT, -1, taille, couleur)


func _fond(r: Rect2, couleur: Color, alpha: float, rayon: int, bord: Color = Color.TRANSPARENT, epais: int = 0) -> void:
	var s: StyleBoxFlat = StyleBoxFlat.new()
	s.bg_color = Color(couleur, alpha)
	s.set_corner_radius_all(rayon)
	s.border_color = bord
	s.set_border_width_all(epais)
	draw_style_box(s, r)


func _pastille(texte: String, p: Vector2, fond: Color, encre: Color) -> void:
	var r: Rect2 = Rect2(p, Vector2(_large(texte, _titre, TAILLE_NOM) + 44.0, 50.0))
	_fond(r, fond, 1.0, 24)
	_centrer(texte, r.get_center(), _titre, TAILLE_NOM, encre)


## Une vie : un cœur plein, ou son contour vide. La forme le dit, pas seulement la couleur.
func _coeur(centre: Vector2, cote: float, plein: bool, alpha: float, sur_couleur: bool) -> void:
	var pts: PackedVector2Array = PackedVector2Array()
	for i: int in range(28):
		var a: float = TAU * i / 28.0
		pts.append(centre + Vector2(16.0 * pow(sin(a), 3.0), -(13.0 * cos(a) - 5.0 * cos(2.0 * a) - 2.0 * cos(3.0 * a) - cos(4.0 * a))) * cote / 32.0)
	if plein:
		draw_colored_polygon(pts, Color(CORAIL if not sur_couleur else NUIT, alpha))
	else:
		pts.append(pts[0])
		draw_polyline(pts, Color(TRAIT if not sur_couleur else NUIT, alpha), 3.0, true)


## « A parié » : une coche dans un rond turquoise.
func _coche(p: Vector2, alpha: float) -> void:
	draw_circle(p, 17.0, Color(TURQUOISE, alpha))
	draw_polyline(PackedVector2Array([p + Vector2(-8, 0), p + Vector2(-2, 7), p + Vector2(9, -7)]), Color(NUIT, alpha), 5.0, true)
