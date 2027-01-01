class_name TextesRoulette
extends Control
## L’interface de la roulette à tartes, écrite par-dessus la 3D. Peu de choses, chacune à sa place :
## en haut à gauche la manche, en haut au milieu à qui de tirer et sur qui, en haut à droite les dix dernières secondes ;
## près de chaque pion sa plaque, un œil : la paupière à sa couleur porte son nom, le blanc montre ses vies, et tout l’œil prend sa couleur
## quand c’est à lui ; en bas, combien de projectiles contient le canon, puis une seule phrase : ce qu’il y a à faire, ou ce qui vient
## d’arriver. Ce qui arrive s’ouvre, ce qui change cligne, ce qui part se referme.

const CORAIL: Color = Color("FF6B4A")
const PECHE: Color = Color("FFC8A3")
const ROSE: Color = Color("FFC0E2")
const ROSE_VIF: Color = Color("FF6FD8")
const TAILLE_NOM: int = 36
const TAILLE_PHRASE: int = 50
const TAILLE_CONSIGNE: int = 66
const TAILLE_COMPTE: int = 150
const TAILLE_RESTE: int = 100       # un chiffre de 75 px : lu à trois mètres
const TAILLE_ONOMATOPEE: int = 150
const TAILLE_ANNONCE: int = 120
const LARGEUR_NOM: float = 330.0
const LARGEUR_NOM_A_HUIT: float = 256.0    # à sept et plus, les places du bord sont près de l’écran : plus long, le nom couvrirait le visage
const MARGE_PLAQUE: float = 18.0
const AU_FOND: float = 0.70    # jusqu’à cet angle, la plaque est au-dessus de la tête ; ensuite, à côté du visage
const PAUPIERE_PLAQUE: float = 52.0
const LARGEUR_PHRASE: float = 1440.0
## La bande du haut, « à qui de jouer » : les mots de `BandeauTour`, le composant des téléphones et de la télé de secours.
const HAUT_BANDE: float = 110.0
const TAILLE_BANDE: int = 60
## Dans la bande : « Au tour de », et le pseudo en grand.
const TAILLE_AVANT: int = 48
const TAILLE_QUI: int = 84
const MARGE_CIBLE: float = 24.0     # la cible tient dans une pupille à sa couleur
## Les vies se comptent à trois mètres.
const COTE_VIE: float = 44.0
const PAS_VIE: float = 56.0
const HAUTEUR_VIES: float = 112.0
const HAUTEUR_CANON: float = 88.0
const HAUTEUR_CONSIGNE: float = 116.0
const HAUTEUR_GAGNANT: float = 168.0
const DIAMETRE_RESTE: float = 156.0
const ECART: float = 22.0
const DOUBLE_CREME: String = "Double crème"

var scene: SceneRoulette
var _corps: Font = Polices.texte(700)
var _titre: Font = Polices.titre()
var _vus: Dictionary = {}          # clé -> [ce qu’on montre, depuis quand, ce qu’on montrait avant]
var _mises_en_lignes: Dictionary = {}
var _t: float = 0.0


func _init() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	set_anchors_preset(Control.PRESET_FULL_RECT)
	texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS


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
	_bas()


func ecran() -> Vector2:
	return get_viewport_rect().size if is_inside_tree() else ZoneEcran.TAILLE_REF


func _vers_ecran(monde: Vector3) -> Vector2:
	return scene._camera.unproject_position(monde)


# ---------------------------------------------------------------- les plaques des joueurs

## Une plaque par joueur à table : {convive, rect, alpha}. Au fond, au-dessus de la tête ; sur les côtés, vers l’extérieur.
## En gros plan, il ne reste que celle du sujet, du côté où le canon n’est pas. À la fin d’une manche, la carte du bas dit tout.
func plaques() -> Array[Dictionary]:
	var res: Array[Dictionary] = []
	if scene.etape == "manche":
		return res
	var haut_zone: float = (cadre_bande().end.y if scene.mode in ["choix", "gadget", "tir", "verdict"] else ZoneEcran.MARGE_HAUT + 56.0) + 12.0
	var zone: Rect2 = Rect2(ZoneEcran.MARGE_X, haut_zone, ecran().x - 2.0 * ZoneEcran.MARGE_X, ecran().y - haut_zone - (260.0 if consigne() != "" else 170.0))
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
				r = Rect2(Vector2(tete.x - t.x * 0.5, tete.y - t.y - levee(angle, c.nombre)), t)
			elif absf(angle) < AU_FOND:    # au fond : au-dessus, poussée vers l’extérieur pour laisser la place au voisin
				var mord: float = mord_sur_la_tete(angle, c.nombre)
				r = Rect2(Vector2(tete.x - mord if angle > 0.0 else tete.x + mord - t.x, tete.y - t.y - levee(angle, c.nombre)), t)
			else:
				r = Rect2(Vector2(milieu.x + demi if angle > 0.0 else milieu.x - demi - t.x, milieu.y - t.y * 0.5 - levee(angle, c.nombre)), t)
		var centre: Vector2 = ZoneEcran.borner(r.get_center(), t * 0.5, zone)
		res.append({"convive": c, "rect": Rect2(centre - t * 0.5, t), "alpha": alpha})
	return res


## De combien une plaque du fond dépasse sa tête vers le milieu : moins à neuf, plus du tout à dix, où celle du voisin prend la place.
static func mord_sur_la_tete(angle: float, n: int) -> float:
	return 70.0 if n < 9 or absf(angle) < 0.3 else 40.0 if n == 9 else -50.0


## À neuf ou dix, les voisins se serrent : tout au fond, une plaque monte au-dessus de celles de ses voisins ; sur les côtés, un peu,
## au-dessus du visage de devant.
static func levee(angle: float, n: int) -> float:
	if n < 9 or absf(angle) > 1.3:
		return 0.0
	return HAUTEUR_VIES * 0.7 if absf(angle) < 0.3 else 50.0 if absf(angle) >= AU_FOND else 0.0


## Ce qui se passe à droite du visage, en gros plan : le canon pendant le tir, l’objet en main sinon. La plaque et le bruit de
## bande dessinée vont de l’autre côté.
func _canon_a_droite() -> bool:
	return scene._vers_canon() >= 0.0 if scene.mode in ["tir", "verdict"] else scene.cote_libre(scene.sujet) > 0.0


func nom_court(pseudo: String) -> String:
	var n: String = pseudo
	var large: float = LARGEUR_NOM if _combien() < 7 else LARGEUR_NOM_A_HUIT
	while n.length() > 3 and _large(n, _titre, TAILLE_NOM) > large:
		n = n.left(n.length() - (1 if n == pseudo else 2)).strip_edges() + "…"
	return n


func _combien() -> int:
	return scene.convives.size()


func largeur_plaque(c: Convive) -> float:
	var bas: float = PAS_VIE * float(int(scene.joueur(c.id).get("viesMax", 3)))
	if _gain(c) != "":
		bas += 14.0 + _large(_gain(c), _titre, TAILLE_NOM)
	return maxf(_large(nom_court(c.pseudo), _titre, TAILLE_NOM), bas) + 2.0 * MARGE_PLAQUE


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


## L’œil d’un joueur : sa paupière colorée, son nom dessus, et le blanc (`blanc`) où se lit la suite. Renvoie le milieu du blanc.
func _oeil(r: Rect2, c: Convive, blanc: Color, a: float) -> float:
	var fond: Color = Charte.fond_joueur(c.couleur)
	Charte.carte(self, r, Color(blanc, a), Charte.TOUCHE, 5.0)
	if blanc != fond:
		Charte.remplir(self, _paupiere_de_plaque(r, PAUPIERE_PLAQUE + 5.0), Color(Charte.PAPIER, a))    # un liseré : deux couleurs voisines ne se touchent pas
		Charte.remplir(self, _paupiere_de_plaque(r, PAUPIERE_PLAQUE), Color(fond, a))
	Charte.ecrire(self, nom_court(c.pseudo), Vector2(r.position.x + MARGE_PLAQUE, r.position.y + PAUPIERE_PLAQUE * 0.5 + 3.0), _titre, TAILLE_NOM, Color(Charte.ENCRE, a))
	return (r.position.y + PAUPIERE_PLAQUE + r.end.y - 5.0) * 0.5


## Le haut de la plaque jusqu’à `haute` px, au bord un peu bombé.
func _paupiere_de_plaque(r: Rect2, haute: float) -> PackedVector2Array:
	var p: PackedVector2Array = Charte.paupiere(r, Charte.TOUCHE).slice(0, 33)
	for i: int in range(13):
		p.append(Vector2(lerpf(r.end.x, r.position.x, i / 12.0), r.position.y + haute - 5.0 + 5.0 * sin(PI * i / 12.0)))
	return p


func _plaque(p: Dictionary) -> void:
	var c: Convive = p["convive"]
	var r: Rect2 = p["rect"]
	var a: float = p["alpha"]
	var a_lui: bool = str(scene.vue.get("actifId", "")) == c.id and scene.etape == "jeu"
	var y: float = _oeil(r, c, Charte.fond_joueur(c.couleur) if a_lui else Charte.PAPIER, a)
	var vies: int = scene.vies_de(c.id)
	var bat: float = 1.0 + 0.8 * maxf(0.0, 1.0 - _depuis("vies " + c.id, vies) / 0.5)
	var x: float = r.position.x + MARGE_PLAQUE + COTE_VIE * 0.5
	for k: int in range(int(scene.joueur(c.id).get("viesMax", 3))):
		_coeur(Vector2(x, y), COTE_VIE * (bat if k == vies or k == vies - 1 else 1.0), k < vies, a, a_lui)
		x += PAS_VIE
	if _gain(c) != "":
		Charte.ecrire(self, _gain(c), Vector2(r.end.x - MARGE_PLAQUE, y), _titre, TAILLE_NOM, Color(Charte.ENCRE, a), 1.0)
	_coche(r, _depuis("pari " + c.id, _a_parie(c)), _a_parie(c), a)


## Ceux du banc n’ont plus de nom à l’écran, seulement leurs paris justes de suite, sur leur assiette vide : trois, et ils s’y rassoient.
func _banc() -> void:
	if scene.gros_plan > 0.45:
		return
	for c: Convive in scene.convives:
		var serie: Variant = scene.joueur(c.id).get("serie")
		if serie == null or not c.au_banc or c.en_trajet():
			continue
		var r: Rect2 = Rect2(_vers_ecran(scene._racine.to_global(RegieRoulette.place(c.indice, c.nombre))), Vector2.ZERO).grow_individual(74.0, 26.0, 74.0, 26.0)
		Charte.pastille(self, r, Charte.PAPIER)
		_ronds(r.position + Vector2(14.0, 26.0), 40.0, int(serie), 3, _depuis("serie " + c.id, int(serie)))
		_coche(r, _depuis("pari " + c.id, _a_parie(c)), _a_parie(c), 1.0)


# ---------------------------------------------------------------- haut et bas de l’écran

func _haut() -> void:
	if scene.mode in ["choix", "gadget", "tir", "verdict"]:
		_titre_manche()
	if derniers_paris():
		_bande_tous(cadre_bande(), (scene.vue.get("parieurs", []) as Array).size(), int(scene.vue.get("attendus", 0)))
	elif scene.mode in ["choix", "gadget", "tir", "verdict"]:
		_bande_du_tour()
	if reste_visible() >= 0:
		_dessiner_le_reste(reste_visible(), scene.duree - scene.t)


## Secondes à montrer, ou −1 : le compte à rebours ne paraît que dans les dix dernières.
func reste_visible() -> int:
	var reste: int = ceili(scene.duree - scene.t)
	return reste if scene.mode == "choix" and reste <= 10 and reste >= 0 else -1


## Les dix dernières secondes, en haut à droite : un œil dont la paupière descend. Les trois dernières, il passe à l’encre et il bat.
## Avant, aucun compte à rebours.
func _dessiner_le_reste(reste: int, precis: float) -> void:
	var fin: bool = reste <= 3
	var r: float = DIAMETRE_RESTE * 0.5
	draw_set_transform(Vector2(ecran().x - ZoneEcran.MARGE_X - r, ZoneEcran.MARGE_HAUT + r), 0.0, Vector2.ONE * (1.0 + (0.16 if fin else 0.06) * exp(-6.0 * _depuis("reste", reste))))
	draw_circle(Vector2.ZERO, r, Charte.ENCRE if fin else Charte.PAPIER, true, -1.0, true)
	var bord: float = clampf(lerpf(1.0, -1.0, precis / 10.0), -0.98, 0.98)
	var coin: float = asin(bord)
	var paupiere: PackedVector2Array = PackedVector2Array()
	for i: int in range(25):
		paupiere.append(Vector2.from_angle(lerpf(PI - coin, TAU + coin, i / 24.0)) * r)
	for i: int in range(1, 8):
		paupiere.append(Vector2(cos(coin) * r * (1.0 - i / 4.0), bord * r + 0.14 * cos(coin) * r * sin(PI * i / 8.0)))
	Charte.remplir(self, paupiere, Charte.PERTE if fin else Charte.TRAIT)
	Charte.ecrire(self, str(reste), Vector2(0.0, 2.0), _titre, TAILLE_RESTE, Charte.PAPIER if fin else Charte.ENCRE, 0.5)
	draw_set_transform(Vector2.ZERO)


func titre_manche() -> String:
	return str(SceneRoulette._dico(scene.vue.get("manche")).get("titre", ""))


## Le titre de la manche, en haut à gauche. À l’essai, rien : la page le dit déjà, sur le bord du cadre.
func titre_du_coin() -> String:
	var t: String = titre_manche()
	return "" if t == "Essai" else t


## Bord droit de ce titre : rien ne vient le toucher.
func bord_pastille() -> float:
	return ZoneEcran.MARGE_X + _large(titre_du_coin(), _titre, 40) + 48.0 if titre_du_coin() != "" else 0.0


func _titre_manche() -> void:
	if titre_du_coin() == "":
		return
	var r: Rect2 = Rect2(ZoneEcran.MARGE_X, ZoneEcran.MARGE_HAUT, bord_pastille() - ZoneEcran.MARGE_X, 60.0)
	Charte.pastille(self, r, Charte.PAPIER)
	Charte.ecrire(self, titre_du_coin(), r.get_center(), _titre, 40, Charte.ENCRE, 0.5)


## Une bande de cette largeur au milieu du haut, entre le titre de la manche et la place du compte à rebours.
func _entre_les_coins(large: float) -> Rect2:
	var gauche: float = bord_pastille() + 24.0
	return Rect2(maxf(minf((ecran().x - large) * 0.5, ecran().x - ZoneEcran.MARGE_X - DIAMETRE_RESTE - 24.0 - large), gauche), ZoneEcran.MARGE_HAUT, large, HAUT_BANDE)


# ---------------------------------------------------------------- la bande du haut : à qui de jouer

## Le tireur a choisi, en secret : on n’attend plus que des paris.
func derniers_paris() -> bool:
	return scene.mode == "choix" and bool(scene.vue.get("cibleChoisie", false)) and int(scene.vue.get("attendus", 0)) > 0


## Qui tire, et sur qui : [texte, taille] à la suite, plus sa couleur pour la cible. Elle n’est nommée qu’une fois le canon arrêté sur elle.
func mots_du_tour() -> Array[Array]:
	var actif: Convive = scene.convive(scene.vue.get("actifId"))
	if actif == null:
		return []
	var cible: Convive = scene.convive(scene.vue.get("cibleId"))
	if cible == null or not scene.cible_connue():
		return [[Recit.de(actif.pseudo).trim_suffix(actif.pseudo).insert(0, "Au tour "), TAILLE_AVANT], [actif.pseudo, TAILLE_QUI]]
	if cible == actif:
		return [[actif.pseudo, TAILLE_QUI], [" se vise", TAILLE_AVANT]]
	return [[actif.pseudo, TAILLE_QUI], [" vise ", TAILLE_AVANT], [cible.pseudo, TAILLE_QUI, Charte.fond_joueur(cible.couleur)]]


func _large_du_tour(echelle: float) -> float:
	var large: float = 0.0
	for m: Array in mots_du_tour():
		large += _large(m[0], _titre, int(m[1] * echelle)) + (2.0 * MARGE_CIBLE if m.size() > 2 else 0.0)
	return large


## De 0 à 1 : deux pseudos très larges se serrent pour tenir entre la manche et le compte à rebours.
func _echelle_du_tour() -> float:
	return minf(1.0, (ecran().x - ZoneEcran.MARGE_X - DIAMETRE_RESTE - bord_pastille() - 48.0 - 80.0 - 2.0 * MARGE_CIBLE) / maxf(_large_du_tour(1.0), 1.0))


func cadre_bande() -> Rect2:
	if derniers_paris():
		return _entre_les_coins(largeur_bande_tous(int(scene.vue.get("attendus", 0))))
	var r: Rect2 = _entre_les_coins(80.0 + _large_du_tour(_echelle_du_tour()))
	for m: Array in mots_du_tour():
		r.size.y = maxf(r.size.y, HAUT_BANDE + Charte.accent(m[0], m[1]))
	return r


## Sur la couleur de qui tire. Elle s’ouvre quand la main change, cligne quand la cible est connue.
func _bande_du_tour() -> void:
	var actif: Convive = scene.convive(scene.vue.get("actifId"))
	if actif == null:
		return
	var r: Rect2 = cadre_bande()
	_ouvrir(r.get_center().y, _depuis("bande", "%s %d" % [actif.id, mots_du_tour().size()]))
	Charte.carte(self, r, Charte.fond_joueur(actif.couleur))
	var y: float = r.end.y - (HAUT_BANDE + Charte.TRANCHE) * 0.5 + 4.0
	var x: float = r.position.x + 40.0
	for m: Array in mots_du_tour():
		var taille: int = int(m[1] * _echelle_du_tour())
		var large: float = _large(m[0], _titre, taille)
		if m.size() > 2:
			var accent: float = Charte.accent(m[0], taille)
			Charte.pastille(self, Rect2(x, y - 41.0 - accent, large + 2.0 * MARGE_CIBLE, 80.0 + accent), m[2])
			x += MARGE_CIBLE
		Charte.ecrire(self, m[0], Vector2(x, y), _titre, taille)
		x += large
	draw_set_transform(Vector2.ZERO)


## « Derniers paris », un rond par réponse attendue.
func largeur_bande_tous(attendus: int) -> float:
	return 48.0 + _large(titre_tous(), _titre, TAILLE_BANDE) + 28.0 + _pas_rond(attendus) * attendus + 40.0


## Les ronds se serrent à grande table.
func _pas_rond(attendus: int) -> float:
	return 52.0 if attendus <= 4 else 40.0


func titre_tous() -> String:
	return "Derniers paris"


func _bande_tous(r: Rect2, fait: int, attendus: int) -> void:
	var tous: bool = fait >= attendus
	_ouvrir(r.get_center().y, _depuis("bande", "tous %s" % tous))
	Charte.carte(self, r, Charte.PAPIER)
	var y: float = r.position.y + (HAUT_BANDE - Charte.TRANCHE) * 0.5 + 4.0
	if tous:
		Charte.ecrire(self, "C’est choisi\u00A0!", Vector2(r.get_center().x, y), _titre, TAILLE_BANDE, Charte.ENCRE, 0.5)
	else:
		Charte.ecrire(self, titre_tous(), Vector2(r.position.x + 48.0, y), _titre, TAILLE_BANDE)
		_ronds(Vector2(r.position.x + 76.0 + _large(titre_tous(), _titre, TAILLE_BANDE), y), _pas_rond(attendus), fait, attendus, _depuis("fait", fait))
	draw_set_transform(Vector2.ZERO)


# ---------------------------------------------------------------- ce qui reste dans le canon

## Combien de projectiles encore, en grand : un rond par projectile, sans dire lequel. À chacun de compter.
func restants() -> int:
	var n: int = int(scene.vue.get("restants", 0))
	return n + 1 if scene.mode == "verdict" and scene.t < scene.instant_impact() else n


## Au-dessus de ce qui est écrit en bas : jamais dessous.
func cadre_canon() -> Rect2:
	var large: float = 72.0 + _large(_mots_du_canon(), _titre, 46)
	if restants() > 0:
		large += _large(str(restants()), _titre, 76) + 16.0
	if _double_creme():
		large += 20.0 + _large(DOUBLE_CREME, _titre, 40) + 40.0
	return Rect2((ecran().x - large) * 0.5, _haut_des_phrases() - ECART - HAUTEUR_CANON, large, HAUTEUR_CANON)


## Le haut de ce qui est écrit en bas de l’écran.
func _haut_des_phrases() -> float:
	var bas: float = ecran().y - ZoneEcran.MARGE_BAS
	if consigne() != "":
		return bas - HAUTEUR_CONSIGNE
	return bas - _hauteur_phrase(_a_lire()) if _a_lire() != "" else bas + ECART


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
	_ouvrir(r.get_center().y, _depuis("canon", n))
	Charte.carte(self, r, Color(Charte.PAPIER, a), Charte.TOUCHE, 5.0)
	var y: float = r.get_center().y
	var x: float = r.position.x + 36.0
	if n > 0:
		Charte.ecrire(self, str(n), Vector2(x, y), _titre, 76, Color(Charte.ENCRE, a))
		x += _large(str(n), _titre, 76) + 16.0
	Charte.ecrire(self, _mots_du_canon(), Vector2(x, y + 2.0), _titre, 46, Color(Charte.ENCRE, a))
	if _double_creme():
		x += _large(_mots_du_canon(), _titre, 46) + 20.0
		Charte.pastille(self, Rect2(x, y - 29.0, _large(DOUBLE_CREME, _titre, 40) + 40.0, 58.0), Color(ROSE_VIF, a))
		Charte.ecrire(self, DOUBLE_CREME, Vector2(x + 20.0, y), _titre, 40, Color(Charte.ENCRE, a))
	draw_set_transform(Vector2.ZERO)


## Pendant la charge : ce qui est entré, compté en grand dans les deux coins du haut, loin des visages. En bas, la manche, puis le mélange.
func _compte() -> void:
	var ch: Dictionary = SceneRoulette._dico(scene.vue.get("charge"))
	var temps: Array[float] = RegieRoulette.charge(scene.duree, int(ch.get("tartes", 0)) + int(ch.get("confettis", 0)))
	var parti: float = smoothstep(scene.duree - 0.3, scene.duree - 0.1, scene.t)
	for cote: int in range(2):
		var combien: int = scene.compte_tartes if cote == 0 else scene.compte_confettis
		var r: Rect2 = Rect2(ZoneEcran.MARGE_X if cote == 0 else ecran().x - ZoneEcran.MARGE_X - 290.0, ZoneEcran.MARGE_HAUT, 290.0, 250.0)
		var ouvre: float = Charte.ressort(clampf((scene.t - 0.24 - 0.09 * cote) / Charte.OUVRIR_S, 0.0, 1.0)) * (1.0 - parti)
		if ouvre < 0.03:
			continue
		var saute: float = 1.0 + 0.16 * exp(-7.0 * _depuis("compte %d" % cote, combien))
		draw_set_transform(r.get_center(), 0.0, Vector2(1.0, ouvre))
		Charte.carte(self, Rect2(-r.size * 0.5, r.size), PECHE if cote == 0 else ROSE, Charte.PANNEAU)
		Charte.ecrire(self, "confettis" if cote == 1 else ("tarte" if combien < 2 else "tartes"), Vector2(0.0, 76.0), _titre, 50, Charte.ENCRE, 0.5)
		draw_set_transform(r.get_center() + Vector2(0.0, -26.0 * ouvre), 0.0, Vector2(saute, saute * ouvre))
		Charte.ecrire(self, str(combien), Vector2.ZERO, _titre, TAILLE_COMPTE, Charte.ENCRE, 0.5)
		draw_set_transform(Vector2.ZERO)
	_annonce(Vector2(ecran().x * 0.5, 926.0), "" if parti > 0.0 or scene.t < 0.3 else ("On mélange\u00A0!" if scene.t > temps[2] else titre_manche()))


## Une annonce : un œil qui s’ouvre sur quelques mots, et se referme.
func _annonce(centre: Vector2, texte: String) -> void:
	var vu: Array = _paupiere("annonce", texte)
	if vu[1] <= 0.02:
		return
	var large: float = _large(vu[0], _titre, TAILLE_ANNONCE)
	var oeil: Vector2 = Vector2(large * 1.5 + 260.0, 230.0)
	draw_set_transform(centre, 0.0, Vector2(1.0, vu[1]))
	Charte.remplir(self, Charte.amande(Rect2(-oeil * 0.5, oeil)), Charte.PAPIER)
	Charte.ecrire(self, vu[0], Vector2(0.0, 2.0), _titre, TAILLE_ANNONCE, Charte.ENCRE, 0.5)
	draw_set_transform(Vector2.ZERO)


## Ce qu’il y a à faire pendant qu’un joueur vise ; à la fin d’une manche, qui l’a gagnée.
func consigne() -> String:
	if scene.etape == "manche":
		var gagnant: Convive = scene.convive(scene.vue.get("gagnantId"))
		return "%s gagne la manche" % gagnant.pseudo if gagnant != null and scene.t > 0.35 else ""
	return "Les autres, pariez\u00A0: tarte ou confettis\u00A0?" if scene.mode == "choix" and not derniers_paris() and _paris_manquants() else ""


func _paris_manquants() -> bool:
	return (scene.vue.get("parieurs", []) as Array).size() < int(scene.vue.get("attendus", 0))


## La phrase du serveur, seulement quand elle raconte ce qui vient d’arriver. Les autres sont pour la voix.
func _a_lire() -> String:
	return scene.phrase() if scene.mode in ["gadget", "verdict"] else ""


## Une seule phrase à la fois, en bas.
func _bas() -> void:
	if scene.etape == "manche":
		_gagnant_de_la_manche()
		return
	_carte_du_bas("consigne", consigne(), _titre, TAILLE_CONSIGNE, HAUTEUR_CONSIGNE)
	_carte_du_bas("phrase", _a_lire(), _corps, TAILLE_PHRASE, _hauteur_phrase(_a_lire()))


## Une carte de papier au milieu du bas : elle s’ouvre sur son texte et se referme quand il s’en va.
func _carte_du_bas(cle: String, texte: String, police: Font, taille: int, haute: float) -> void:
	var vu: Array = _paupiere(cle, texte)
	if vu[1] <= 0.02:
		return
	var m: Dictionary = _en_lignes(vu[0], police, taille)
	var lignes: PackedStringArray = m["lignes"]
	if texte == "":
		haute = _hauteur_phrase(vu[0]) if police == _corps else haute
	var large: float = (m["boite"] as Vector2).x + 96.0
	var r: Rect2 = Rect2((ecran().x - large) * 0.5, ecran().y - ZoneEcran.MARGE_BAS - haute, large, haute)
	var pas: float = (m["boite"] as Vector2).y / lignes.size()
	draw_set_transform(Vector2(0.0, r.get_center().y * (1.0 - vu[1])), 0.0, Vector2(1.0, vu[1]))
	Charte.carte(self, r, Charte.PAPIER)
	for i: int in range(lignes.size()):
		Charte.ecrire(self, lignes[i], Vector2(r.get_center().x, r.position.y + 5.0 + (haute - Charte.TRANCHE) * 0.5 + pas * (i + 0.5 - lignes.size() * 0.5)), police, int(m["taille"]), Charte.ENCRE, 0.5)
	draw_set_transform(Vector2.ZERO)


func _hauteur_phrase(texte: String) -> float:
	return (_en_lignes(texte, _corps, TAILLE_PHRASE)["boite"] as Vector2).y + 34.0


## Une phrase sur une ligne, ou deux. Gardée : le calcul est long, et l’écran se redessine à chaque image.
func _en_lignes(texte: String, police: Font, taille: int) -> Dictionary:
	if not _mises_en_lignes.has(texte):
		_mises_en_lignes[texte] = CadreTexte.mesurer(texte, police, taille, LARGEUR_PHRASE, 2)
	return _mises_en_lignes[texte]


## Son nom en très grand, sur sa couleur, et ce que la manche lui rapporte.
func _gagnant_de_la_manche() -> void:
	var gagnant: Convive = scene.convive(scene.vue.get("gagnantId"))
	if gagnant == null or consigne() == "":
		return
	var suite: String = "gagne la manche"
	var l_suite: float = _large(suite, _titre, 60)
	var gain: String = _gain(gagnant)
	var l_gain: float = _large("+000", _titre, 64) + 56.0 if not (scene.vue.get("gains", []) as Array).is_empty() else 0.0
	var titre: Array = Charte.titre_pour(gagnant.pseudo, TAILLE_ANNONCE, 1640.0 - l_suite - l_gain - 140.0)
	var l_nom: float = _large(gagnant.pseudo, titre[0], titre[1])
	var large: float = 64.0 + l_nom + 26.0 + l_suite + (28.0 + l_gain - 24.0 if l_gain > 0.0 else 0.0) + 64.0
	var haut: float = HAUTEUR_GAGNANT + Charte.accent(gagnant.pseudo, titre[1])
	var r: Rect2 = Rect2((ecran().x - large) * 0.5, ecran().y - ZoneEcran.MARGE_BAS - haut, large, haut)
	_ouvrir(r.get_center().y, scene.t - 0.35)
	Charte.carte(self, r, Charte.fond_joueur(gagnant.couleur), Charte.PANNEAU)
	var y: float = r.end.y - (HAUTEUR_GAGNANT + Charte.TRANCHE) * 0.5 + 8.0
	Charte.ecrire(self, gagnant.pseudo, Vector2(r.position.x + 64.0, y - 4.0), titre[0], titre[1])
	Charte.ecrire(self, suite, Vector2(r.position.x + 90.0 + l_nom, y + 6.0), _titre, 60)
	if gain != "":
		var saute: float = Charte.ressort(clampf((scene.t - 1.0) / 0.5, 0.0, 1.0))
		draw_set_transform(Vector2(r.end.x - 40.0 - l_gain * 0.5, y), 0.0, Vector2.ONE * saute)
		Charte.pastille(self, Rect2(-l_gain * 0.5, -44.0, l_gain, 88.0), Charte.PAPIER)
		Charte.ecrire(self, gain, Vector2.ZERO, _titre, 64, Charte.ENCRE, 0.5)
	draw_set_transform(Vector2.ZERO)


## Le bruit de bande dessinée, de travers, au-dessus du visage, du côté libre.
func _onomatopee() -> void:
	var age: float = scene.age_onomatopee
	var pousse: float = 1.0 + 1.1 * exp(-9.0 * age) * cos(age * 20.0) - exp(-26.0 * age)
	var a: float = 1.0 - smoothstep(0.85, 1.15, age)
	var centre: Vector2 = cadre_onomatopee().get_center()
	draw_set_transform(centre, deg_to_rad(-9.0), Vector2.ONE * maxf(pousse, 0.05))
	var couleur: Color = ROSE_VIF if scene.onomatopee.begins_with("POUF") or scene.onomatopee.begins_with("ATCH") else Charte.LAMPE
	var taille: int = _taille_onomatopee()
	var p: Vector2 = Vector2(-_large(scene.onomatopee, _titre, taille) * 0.5, (_titre.get_ascent(taille) - _titre.get_descent(taille)) * 0.5)
	draw_string_outline(_titre, p, scene.onomatopee, HORIZONTAL_ALIGNMENT_LEFT, -1, taille, 34, Color(Charte.ENCRE, a))
	draw_string(_titre, p, scene.onomatopee, HORIZONTAL_ALIGNMENT_LEFT, -1, taille, Color(couleur, a))
	draw_set_transform(Vector2.ZERO)


func _taille_onomatopee() -> int:
	return TAILLE_ONOMATOPEE if scene.onomatopee.length() < 9 else 108    # « DOUBLE SPLAF ! » laisse voir le visage


## La place qu’il occupe, penché compris : jamais sur la plaque du sujet, qui montre au même moment la vie perdue.
func cadre_onomatopee() -> Rect2:
	var visage: Vector2 = _vers_ecran(scene.sujet.visage())
	var large: float = _large(scene.onomatopee, _titre, _taille_onomatopee()) * cos(deg_to_rad(9.0)) + 60.0
	var haut: float = 140.0 + large * sin(deg_to_rad(9.0))
	var x: float = clampf(visage.x + (-460.0 if _canon_a_droite() else 460.0), ZoneEcran.MARGE_X + large * 0.5, ecran().x - large * 0.5 - ZoneEcran.MARGE_X)
	var y: float = maxf(visage.y - 300.0, cadre_bande().end.y + 16.0 + haut * 0.5)
	for p: Dictionary in plaques():
		if p["convive"] == scene.sujet:
			y = minf(y, (p["rect"] as Rect2).position.y - 12.0 - haut * 0.5)
	return Rect2(Vector2(x - large * 0.5, y - haut * 0.5), Vector2(large, haut))


# ---------------------------------------------------------------- gestes et dessin

## Secondes depuis que ce qu’on montre sous ce nom a changé. Ce qu’on voit pour la première fois est là depuis toujours.
func _depuis(cle: String, valeur: Variant) -> float:
	var v: Array = _vus.get(cle, [valeur, -9.0, valeur])
	if v[0] != valeur:
		v = [valeur, _t, v[0]]
	_vus[cle] = v
	return _t - float(v[1])


## Le texte à montrer et son ouverture, de 0 à 1 (un peu plus au rebond) : il s’ouvre en arrivant, se referme avant de disparaître.
func _paupiere(cle: String, texte: String) -> Array:
	if not _vus.has(cle):
		_vus[cle] = ["", -9.0, ""]
	var age: float = _depuis(cle, texte)
	if texte != "":
		return [texte, Charte.ressort(age / Charte.OUVRIR_S)]
	return [str(_vus[cle][2]), 1.0 - smoothstep(0.0, Charte.FERMER_S, age)]


## Ce qui suit se dessine dans une paupière ouverte depuis `age` secondes, autour de la ligne `y`.
func _ouvrir(y: float, age: float) -> void:
	var h: float = maxf(Charte.ressort(age / Charte.OUVRIR_S), 0.02)
	draw_set_transform(Vector2(0.0, y * (1.0 - h)), 0.0, Vector2(1.0, h))


func _large(texte: String, police: Font, taille: int) -> float:
	return Charte.large(texte, police, taille)


## Une pupille par réponse attendue : creuse, puis pleine ; la dernière arrivée saute.
func _ronds(gauche: Vector2, pas: float, faits: int, sur: int, age: float) -> void:
	for k: int in range(sur):
		var saute: float = 1.0 + 0.5 * exp(-6.0 * age) if k == faits - 1 else 1.0
		draw_circle(gauche + Vector2(pas * (k + 0.5), 0.0), pas * 0.36 * saute, Charte.ENCRE if k < faits else Charte.TRAIT, true, -1.0, true)


## Une vie : un cœur plein, ou son contour vide. La forme le dit, pas seulement la couleur.
func _coeur(centre: Vector2, cote: float, plein: bool, alpha: float, sur_couleur: bool) -> void:
	var pts: PackedVector2Array = PackedVector2Array()
	for i: int in range(28):
		var a: float = TAU * i / 28.0
		pts.append(centre + Vector2(16.0 * pow(sin(a), 3.0), -(13.0 * cos(a) - 5.0 * cos(2.0 * a) - 2.0 * cos(3.0 * a) - cos(4.0 * a))) * cote / 32.0)
	if plein:
		Charte.remplir(self, pts, Color(CORAIL if not sur_couleur else Charte.ENCRE, alpha))
	else:
		pts.append(pts[0])
		draw_polyline(pts, Color(Charte.ENCRE, 0.45 * alpha), 4.0, true)


## « A répondu » : une coche qui saute, à cheval sur le coin de la plaque ; ni la plaque ni le nom n’en pâtissent.
func _coche(plaque: Rect2, age: float, oui: bool, alpha: float) -> void:
	if not oui:
		return
	draw_set_transform(Vector2(plaque.end.x + 6.0, plaque.position.y + 4.0), 0.0, Vector2.ONE * Charte.ressort(age / 0.5))
	draw_circle(Vector2.ZERO, 22.0, Color(Charte.ENCRE, alpha), true, -1.0, true)
	draw_polyline(PackedVector2Array([Vector2(-10, 0), Vector2(-3, 8), Vector2(11, -8)]), Color(Charte.PAPIER, alpha), 6.0, true)
	draw_set_transform(Vector2.ZERO)
