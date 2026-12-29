class_name TextesPomme
extends TextesRoulette
## L’interface de « Tout pour ma pomme » : mêmes lettres et mêmes plaques que la roulette. En haut, une seule grande chose à la
## fois : ce qu’il y a dans le coffre, qui a choisi, ou le verdict. Près de chaque pion son nom et, dessous, une seule chose : ses
## pièces, ou ce qu’il avait sous sa cloche.

const CUIVRE: Color = Color("C96F45")
const TAILLE_MONTANT: int = 116
const TAILLE_VERDICT: int = 124
const TAILLE_COFFRE: int = 56
const HAUT_VERDICT: float = 156.0
const HAUT_MONTANT: float = 134.0
const GESTES: Dictionary = {"partage": "Partage", "rafle": "Rafle", "": "N’a rien choisi"}
const TEINTES: Dictionary = {"partage": TURQUOISE, "rafle": CORAIL, "": BRUME}
## Pendant le choix, les quatre lignes de la règle, chacune REGLE_S secondes : un voisin sans téléphone comprend l’enjeu.
const REGLE_S: float = 4.0

var pomme: ScenePomme


func _draw() -> void:
	if pomme == null or not is_instance_valid(pomme) or pomme.convives.is_empty() or not pomme._dedans or pomme.etape != "jeu":
		return
	for p: Dictionary in plaques():
		_plaque(p)
	_haut()
	if pomme.mode in ["choix", "revelation"]:
		_etiquette_du_coffre()
	_phrase()
	_consigne()


func _vers_ecran(monde: Vector3) -> Vector2:
	return pomme._camera.unproject_position(monde)


# ---------------------------------------------------------------- les plaques

## Une plaque par joueur : {convive, rect, alpha}. En gros plan, il ne reste que celle de la dernière cloche.
func plaques() -> Array[Dictionary]:
	var res: Array[Dictionary] = []
	var haut_zone: float = ZoneEcran.MARGE_HAUT + {"annonce": HAUT_MONTANT, "choix": HAUT_BANDE, "bilan": HAUT_VERDICT}.get(pomme.mode, 56.0) + 12.0
	var zone: Rect2 = Rect2(ZoneEcran.MARGE_X, haut_zone, ecran().x - 2.0 * ZoneEcran.MARGE_X, ecran().y - haut_zone - (260.0 if consigne() != "" else 150.0))
	var g: float = pomme.focus
	var visages: Array[Rect2] = []
	for c: Convive in pomme.convives:
		visages.append(yeux(c))
	for c: Convive in pomme.convives:
		var sujet: bool = pomme.concernes.has(c.id)
		var alpha: float = smoothstep(0.8, 1.0, g) * pomme.arrivee if sujet and g >= 0.5 else 1.0 - smoothstep(0.0, 0.15, g)
		if pomme.mode == "bilan":
			alpha *= smoothstep(0.7, 1.0, pomme.t)    # d’abord le verdict, seul ; les comptes ensuite, une fois la caméra posée
		if alpha <= 0.01:
			continue
		var t: Vector2 = Vector2(largeur_plaque(c), HAUTEUR_PLAQUE)
		var haut: float = c.pion._echelle_base
		var tete: Vector2 = _vers_ecran(c.global_position + Vector3(0, 1.72 * haut, 0))
		var milieu: Vector2 = _vers_ecran(c.global_position + Vector3(0, 0.75 * haut, 0))
		var demi: float = absf(_vers_ecran(c.global_position + pomme._camera.global_basis.x * 0.80 * haut).x - _vers_ecran(c.global_position).x)
		var angle: float = RegieRoulette.angle_place(c.indice, c.nombre)
		var r: Rect2 = Rect2(Vector2(tete.x - t.x * 0.5, tete.y - t.y), t)
		if not (sujet and g >= 0.5) and absf(angle) >= 0.10:
			if absf(angle) < 0.62:
				r.position.x = tete.x - 70.0 if angle > 0.0 else tete.x + 70.0 - t.x
			else:
				r.position = Vector2(milieu.x + demi if angle > 0.0 else milieu.x - demi - t.x, milieu.y - t.y * 0.5)
		var centre: Vector2 = ZoneEcran.borner(r.get_center(), t * 0.5, zone)
		if c.nombre <= 5 and centre.y > r.get_center().y + 12.0 and absf(angle) < 0.62:    # plus la place au-dessus de sa tête : à côté du visage
			r.position = Vector2(milieu.x + demi if angle >= 0.0 else milieu.x - demi - t.x, tete.y)
			centre = ZoneEcran.borner(r.get_center(), t * 0.5, zone)
		if pomme.mode == "revelation":    # la caméra bouge : une plaque qui passerait sur un visage s’efface le temps du passage
			for v: Rect2 in visages:
				alpha *= 1.0 - smoothstep(0.15, 0.30, Rect2(centre - t * 0.5, t).intersection(v).get_area() / maxf(v.get_area(), 1.0))
			if alpha <= 0.01:
				continue
		res.append({"convive": c, "rect": Rect2(centre - t * 0.5, t), "alpha": alpha})
	return res


## Les yeux et la bouche d’un joueur, en pixels.
func yeux(c: Convive) -> Rect2:
	var res: Rect2 = Rect2()
	for k: int in range(4):
		var coin: Vector3 = Vector3(0.42 if k & 1 else -0.42, 1.24 if k & 2 else 0.66, 0.0)
		var p: Vector2 = _vers_ecran(c.global_position + coin * c.pion._echelle_base)
		res = Rect2(p, Vector2.ZERO) if k == 0 else res.expand(p)
	return res


## La seule chose dite sous le nom : {texte, fond, encre}. Sans fond, ce sont les pièces.
func dessous(c: Convive) -> Dictionary:
	if pomme.mode == "revelation" and pomme.est_leve(c.id):
		var m: Dictionary = pomme.main_de(c.id)
		var geste: String = str(m["choix"]) if m["choisi"] else ""
		return {"texte": GESTES.get(geste, ""), "fond": TEINTES.get(geste, BRUME), "encre": NUIT}
	return {"texte": str(pomme.pieces_de(c.id)), "fond": Color.TRANSPARENT, "encre": LAMPE}


func _combien() -> int:
	return pomme.convives.size()


func titre_tous() -> String:
	return "Tout le monde joue"


func titre_manche() -> String:
	return str(pomme.manche().get("titre", ""))


func largeur_plaque(c: Convive) -> float:
	var d: Dictionary = dessous(c)
	var bas: float = _large(d["texte"], _nom, TAILLE_NOM) + (28.0 if d["fond"] != Color.TRANSPARENT else 48.0)
	if _gain(c) != "":
		bas += _large(_gain(c), _chiffre, TAILLE_NOM) + 16.0
	return maxf(_large(nom_court(c.pseudo), _nom, TAILLE_NOM), bas) + 36.0


## « +8 » ou « −2 », dès que les pièces arrivent.
func _gain(c: Convive) -> String:
	var gain: int = pomme.gain_de(c.id)
	if pomme.mode != "bilan" or gain == 0 or pomme.t < pomme.depart_des_pieces() + 0.55:
		return ""
	return ("+%d" if gain > 0 else "−%d") % absi(gain)


func _plaque(p: Dictionary) -> void:
	var c: Convive = p["convive"]
	var r: Rect2 = p["rect"]
	var a: float = p["alpha"]
	var gain: String = _gain(c)
	_fond(r, NUIT, 0.92 * a, 18, Color(c.couleur, a), 4)
	_ecrire(nom_court(c.pseudo), Vector2(r.position.x + 18.0, r.position.y + 27.0), _nom, TAILLE_NOM, Color(LAMPE, a))
	var d: Dictionary = dessous(c)
	var x: float = r.position.x + 18.0
	var y: float = r.position.y + 68.0
	var large: float = _large(d["texte"], _nom, TAILLE_NOM)
	if d["fond"] != Color.TRANSPARENT:
		_fond(Rect2(x - 6.0, y - 21.0, large + 28.0, 42.0), d["fond"], a, 14)
		_ecrire(d["texte"], Vector2(x + 8.0, y), _nom, TAILLE_NOM, Color(d["encre"], a))
		x += large + 28.0
	else:
		_piece(Vector2(x + 15.0, y), 15.0, a)
		_ecrire(d["texte"], Vector2(x + 40.0, y), _nom, TAILLE_NOM, Color(LAMPE, a))
		x += large + 48.0
	if pomme.a_choisi(c.id):
		_coche(Vector2(r.end.x - 6.0, r.position.y + 6.0), a)    # à cheval sur le coin : la plaque ne s’élargit pas
	if gain != "":
		_ecrire(gain, Vector2(x + 8.0, y), _chiffre, TAILLE_NOM, Color(TURQUOISE if gain.begins_with("+") else CORAIL, a))


func _piece(centre: Vector2, r: float, a: float = 1.0) -> void:
	draw_circle(centre, r, Color(CUIVRE, a))
	draw_arc(centre, r * 0.66, 0.0, TAU, 24, Color(LAMPE, a), maxf(r * 0.16, 2.0), true)


# ---------------------------------------------------------------- haut de l’écran

func _haut() -> void:
	if pomme.mode == "bilan":
		_verdict()    # seul en haut : tout le monde doit le lire d’un coup
		return
	if titre_manche() != "":
		_pastille(titre_manche(), Vector2(ZoneEcran.MARGE_X, ZoneEcran.MARGE_HAUT), LAMPE, NUIT)
	match pomme.mode:
		"annonce":
			_montant()
		"choix":
			_bande_tous(cadre_bande(), pomme._choisi.size(), _attendus())
			var reste: int = ceili(pomme.duree - pomme.t)
			if reste <= 10 and reste >= 0 and not pomme.choix_ferme():
				_dessiner_le_reste(reste)


func _attendus() -> int:
	return int(pomme.vue.get("attendus", _combien()))


## La bande « Tout le monde joue ».
func cadre_bande() -> Rect2:
	return _entre_les_coins(largeur_bande_tous(_attendus()))


## De 0 à 1 : le nombre de pièces en très grand, à l’annonce.
func visible_montant() -> float:
	if pomme.mode != "annonce":
		return 0.0
	return smoothstep(ScenePomme.OUVERTURE, ScenePomme.OUVERTURE + 0.2, pomme.t) * (1.0 - smoothstep(pomme.duree - 0.5, pomme.duree - 0.25, pomme.t))


func _suite() -> String:
	return "pièces dans le coffre"


## Place du grand nombre de l’annonce : au milieu, sauf si le titre de la manche va jusque-là.
func cadre_montant() -> Rect2:
	var large: float = _large(str(pomme.montant()), _chiffre, TAILLE_MONTANT) + _large(_suite(), _titre, TAILLE_CONSIGNE) + 110.0
	return Rect2(maxf((ecran().x - large) * 0.5, bord_pastille() + 28.0), ZoneEcran.MARGE_HAUT, large, HAUT_MONTANT)


## À l’annonce : combien de pièces, en très grand, au-dessus du coffre.
func _montant() -> void:
	var a: float = visible_montant()
	if a <= 0.01:
		return
	var texte: String = str(pomme.montant())
	var l1: float = _large(texte, _chiffre, TAILLE_MONTANT)
	var l2: float = _large(_suite(), _titre, TAILLE_CONSIGNE)
	var r: Rect2 = cadre_montant()
	var x: float = r.position.x + 40.0
	_fond(r, NUIT, 0.94 * a, 30, Color(CUIVRE, a), 5)
	_centrer(texte, Vector2(x + l1 * 0.5, r.get_center().y), _chiffre, TAILLE_MONTANT, Color(LAMPE, a))
	_centrer(_suite(), Vector2(x + l1 + 30.0 + l2 * 0.5, r.get_center().y + 8.0), _titre, TAILLE_CONSIGNE, Color(LAMPE, a))


## Au bilan : « Léa rafle tout ! », aussi grand que la place le permet.
func taille_verdict() -> int:
	var large: float = _large(str(pomme.verdict().get("titre", "")), _chiffre, TAILLE_VERDICT)
	return mini(TAILLE_VERDICT, int(TAILLE_VERDICT * (ecran().x - 2.0 * ZoneEcran.MARGE_X - 130.0) / maxf(large, 1.0)))


func cadre_verdict() -> Rect2:
	var large: float = _large(str(pomme.verdict().get("titre", "")), _chiffre, taille_verdict()) + 110.0
	return Rect2((ecran().x - large) * 0.5, ZoneEcran.MARGE_HAUT, large, HAUT_VERDICT)


func _verdict() -> void:
	var texte: String = str(pomme.verdict().get("titre", ""))
	var age: float = pomme.t - RegiePomme.VERDICT
	if texte == "" or age <= 0.0:
		return
	var r: Rect2 = cadre_verdict()
	var bord: Color = TURQUOISE if str(pomme.verdict().get("issue", "")) == "partage" else CORAIL
	# il arrive un peu petit et prend sa taille d’un rebond : jamais plus grand que sa place
	draw_set_transform(r.get_center(), 0.0, Vector2.ONE * clampf(1.0 - 0.5 * exp(-9.0 * age) * cos(age * 14.0), 0.4, 1.0))
	_fond(Rect2(-r.size * 0.5, r.size), NUIT, 0.95, 34, bord, 8)
	_centrer(texte, Vector2.ZERO, _chiffre, taille_verdict(), LAMPE)
	draw_set_transform(Vector2.ZERO)


# ---------------------------------------------------------------- le coffre et la règle

## « 8 pièces », devant le coffre, au-dessus de la consigne : l’enjeu reste sous les yeux pendant qu’on choisit.
func cadre_coffre() -> Rect2:
	var large: float = _large(_en_pieces(pomme.montant()), _chiffre, TAILLE_COFFRE) + 116.0
	var p: Vector2 = _vers_ecran(pomme.coffre.to_global(Vector3(0, -0.10, 1.30)))
	return Rect2(p.x - large * 0.5, minf(p.y + 6.0, _haut_consigne() - 8.0 - 78.0), large, 78.0)


func _etiquette_du_coffre() -> void:
	var a: float = 1.0 - smoothstep(0.0, 0.15, pomme.focus)
	if a <= 0.01:
		return
	var r: Rect2 = cadre_coffre()
	_fond(r, NUIT, 0.92 * a, 26, Color(CUIVRE, a), 5)
	_piece(Vector2(r.position.x + 48.0, r.get_center().y), 25.0, a)
	_ecrire(_en_pieces(pomme.montant()), Vector2(r.position.x + 88.0, r.get_center().y), _chiffre, TAILLE_COFFRE, Color(LAMPE, a))


func _en_pieces(n: int) -> String:
	return "%d\u00A0%s" % [n, "pièces" if n > 1 else "pièce"]


## La règle, avec les vrais nombres de cette manche.
func regles() -> PackedStringArray:
	return PackedStringArray(["Partager ou rafler\u00A0? Choisis en secret", "Tout le monde partage\u00A0: %s chacun" % _en_pieces(pomme.montant() / _combien()),
		"Une seule main rafle\u00A0: %s pour elle" % _en_pieces(pomme.montant()), "Plusieurs mains raflent\u00A0: elles perdent %s" % _en_pieces(int(pomme.vue.get("mise", 0)))])


func consigne() -> String:
	if pomme.mode == "choix":
		var toutes: PackedStringArray = regles()
		return toutes[int(pomme.t / REGLE_S) % toutes.size()]
	return ""


func _consigne() -> void:
	var texte: String = consigne()
	if texte == "":
		return
	var large: float = _large(texte, _titre, TAILLE_CONSIGNE) + 80.0
	var r: Rect2 = Rect2((ecran().x - large) * 0.5, _haut_consigne(), large, 84.0)
	_fond(r, LAMPE, 1.0, 26, CUIVRE, 5)
	_centrer(texte, r.get_center(), _titre, TAILLE_CONSIGNE, NUIT)


## Le haut de ce qui est écrit en bas de l’écran, phrase et consigne comprises.
func _haut_consigne() -> float:
	return ecran().y - ZoneEcran.MARGE_BAS - _haut_phrase() - (84.0 if consigne() != "" else 0.0)


func _haut_phrase() -> float:
	var phrase: String = pomme.phrase()
	return 82.0 * couper(phrase, 1440.0).size() + 14.0 if phrase != "" else 0.0


## La phrase du serveur. Au bilan, elle dit qui a gagné quoi : elle prend la place et la couleur de la consigne.
func _phrase() -> void:
	var texte: String = pomme.phrase()
	if texte == "":
		return
	var bilan: bool = pomme.mode == "bilan"
	var lignes: PackedStringArray = couper(texte, 1440.0)
	var large: float = 0.0
	for l: String in lignes:
		large = maxf(large, _large(l, _nom, TAILLE_PHRASE))
	var haute: float = 54.0 * lignes.size() + 28.0
	var r: Rect2 = Rect2((ecran().x - large) * 0.5 - 40.0, ecran().y - ZoneEcran.MARGE_BAS - haute, large + 80.0, haute)
	_fond(r, LAMPE if bilan else NUIT, 1.0 if bilan else 0.94, 22, CUIVRE if bilan else TRAIT, 5 if bilan else 3)
	for i: int in range(lignes.size()):
		_centrer(lignes[i], Vector2(ecran().x * 0.5, r.position.y + 41.0 + 54.0 * i), _nom, TAILLE_PHRASE, NUIT if bilan else LAMPE)
