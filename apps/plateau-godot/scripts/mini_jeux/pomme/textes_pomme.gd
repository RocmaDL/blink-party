class_name TextesPomme
extends TextesRoulette
## L’interface de « Tout pour ma pomme » : mêmes lettres et mêmes plaques que la roulette. En haut à gauche la manche, au milieu
## ce qu’il y a dans le coffre, à droite les dix dernières secondes ; près de chaque pion son nom et, dessous, une seule chose :
## ses pièces, ce qu’il promet, ou ce qu’il avait sous sa cloche.

const CUIVRE: Color = Color("C96F45")
const TAILLE_MONTANT: int = 116
const TAILLE_TAMPON: int = 60
## Où essayer un tampon ou un bruit, en pixels autour de son sujet : dessous d’abord, puis de plus en plus loin.
const AUTOUR: Array[Vector2] = [Vector2(0, 230), Vector2(0, 290), Vector2(-260, 260), Vector2(260, 260), Vector2(0, 350), Vector2(-420, 120), Vector2(420, 120), Vector2(-520, 0), Vector2(520, 0),
	Vector2(-560, 300), Vector2(560, 300), Vector2(0, -260), Vector2(-420, -200), Vector2(420, -200), Vector2(0, -360), Vector2(-700, 150), Vector2(700, 150)]
const TAILLE_BRUIT: int = 120
const PROMESSES: Dictionary = {"partage": "Je partage", "rafle": "Je rafle", "mystere": "Mystère"}
const BRUITS: Dictionary = {"partage": "MIAM\u00A0!", "rafle": "RAFLE\u00A0!", "bagarre": "BONG\u00A0!"}
## Première manche : les trois fins possibles, redites pendant qu’on se parle. Chacune reste ISSUE_S secondes.
const ISSUES: PackedStringArray = ["Tout le monde partage\u00A0: une part chacun", "Une seule main rafle\u00A0: elle prend tout", "Plusieurs mains raflent\u00A0: rien pour elles"]
const ISSUE_S: float = 4.5
const COUPS: Dictionary = {"fuite": "Une fuite", "silence": "Silence", "double": "Coffre double"}

var pomme: ScenePomme
var _places: Dictionary = {}    # place choisie pour un tampon ou un bruit : elle ne change plus une fois trouvée


func _draw() -> void:
	if pomme == null or not is_instance_valid(pomme) or pomme.convives.is_empty() or not pomme._dedans or pomme.etape != "jeu":
		return
	_haut()
	for p: Dictionary in plaques():
		_plaque(p)
	if pomme.mode == "annonce":
		_montant()
	elif pomme.mode == "revelation":
		_tampon()
		_bruit()
	_phrase()
	_consigne()


func _vers_ecran(monde: Vector3) -> Vector2:
	return pomme._camera.unproject_position(monde)


# ---------------------------------------------------------------- les plaques

func plaques() -> Array[Dictionary]:
	var res: Array[Dictionary] = []
	var haut_zone: float = 200.0 if pomme.mode == "annonce" else 122.0    # sous le nombre de pièces
	var zone: Rect2 = Rect2(ZoneEcran.MARGE_X, haut_zone, ecran().x - 2.0 * ZoneEcran.MARGE_X, ecran().y - haut_zone - (260.0 if consigne() != "" else 150.0))
	var g: float = pomme.focus
	for c: Convive in pomme.convives:
		var sujet: bool = pomme.concernes.has(c.id)
		var alpha: float = smoothstep(0.8, 1.0, g) * pomme.arrivee if sujet and g >= 0.5 else 1.0 - smoothstep(0.0, 0.15, g)
		if alpha <= 0.01 or c.en_trajet():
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
		elif sujet and g >= 0.5:
			r.position += _ecart_plaque(c, t, zone)
		var centre: Vector2 = ZoneEcran.borner(r.get_center(), t * 0.5, zone)
		res.append({"convive": c, "rect": Rect2(centre - t * 0.5, t), "alpha": alpha})
	return res


## En gros plan, la plaque est au-dessus de la tête, ou d’un côté si elle y couvrirait le visage de l’autre joueur du duo. Le choix se
## fait sur le plan où la caméra s’arrête : il ne change pas pendant qu’elle y va.
func _ecart_plaque(c: Convive, t: Vector2, zone: Rect2) -> Vector2:
	var cle: String = "p%d/%s" % [pomme.coup, c.id]
	if not _places.has(cle):
		var cadre: Transform3D = pomme.cadre_serre(c)
		var visages: Array[Array] = []    # (visage, poids)
		var mien: Vector3 = Vector3.ZERO
		for autre: Convive in pomme.convives:
			var v: Vector3 = RegiePomme.en_pixels(RegiePomme._disque(cadre, RegiePomme.boule_pion(autre.indice, pomme.convives.size())))
			visages.append([Rect2(v.x - v.z * 0.72, v.y - v.z * 0.72, v.z * 1.44, v.z * 1.44), 1.0 if pomme.concernes.has(autre.id) else 0.35])
			if autre == c:
				mien = v
		var mieux: Dictionary = {"gene": INF, "ecart": Vector2.ZERO, "a": -9.0, "rect": Rect2()}
		for e: Vector2 in [Vector2.ZERO, Vector2(0, -26), Vector2(-mien.z * 0.82 - t.x * 0.5, mien.z), Vector2(mien.z * 0.82 + t.x * 0.5, mien.z), Vector2(-mien.z * 0.7 - t.x * 0.5, mien.z * 0.4), Vector2(mien.z * 0.7 + t.x * 0.5, mien.z * 0.4),
				Vector2(-mien.z * 0.82 - t.x * 0.5, mien.z * 1.6), Vector2(mien.z * 0.82 + t.x * 0.5, mien.z * 1.6)]:
			var centre: Vector2 = ZoneEcran.borner(Vector2(mien.x, mien.y - mien.z * 1.15 - t.y * 0.5) + e, t * 0.5, zone)
			var r: Rect2 = Rect2(centre - t * 0.5, t)
			var gene: float = 0.0
			for v: Array in visages:
				gene += r.intersection(v[0]).get_area() * float(v[1])
			if gene < float(mieux["gene"]) - 60.0:
				mieux = {"gene": gene, "ecart": e, "a": -9.0, "rect": Rect2()}
		_places[cle] = mieux
	return _places[cle]["ecart"]


## La seule chose dite sous le nom : {texte, fond, encre}. Sans fond, ce sont les pièces.
func dessous(c: Convive) -> Dictionary:
	if pomme.est_leve(c.id) and pomme.mode == "revelation":
		var rafle: bool = pomme.devoile(c.id).get("choix") == "rafle"
		return {"texte": "Rafle" if rafle else "Partage", "fond": CORAIL if rafle else TURQUOISE, "encre": NUIT}
	var dite: String = pomme.promesse(c.id)
	if pomme.mode in ["parole", "choix", "revelation"] and PROMESSES.has(dite):
		return {"texte": PROMESSES[dite], "fond": {"partage": TURQUOISE, "rafle": CORAIL}.get(dite, BRUME), "encre": NUIT}
	return {"texte": str(pomme.pieces_de(c.id)), "fond": Color.TRANSPARENT, "encre": LAMPE}


func _combien() -> int:
	return pomme.convives.size()


func largeur_plaque(c: Convive) -> float:
	var d: Dictionary = dessous(c)
	var bas: float = _large(d["texte"], _nom, TAILLE_NOM) + (28.0 if d["fond"] != Color.TRANSPARENT else 48.0)
	if _gain(c) != "":
		bas += _large(_gain(c), _chiffre, TAILLE_NOM) + 16.0
	return maxf(_large(nom_court(c.pseudo), _nom, TAILLE_NOM), bas) + 36.0


func _gain(c: Convive) -> String:
	return "+%d" % pomme.gain_de(c.id) if pomme.mode == "bilan" and pomme.t > 0.5 and pomme.gain_de(c.id) > 0 else ""


func _plaque(p: Dictionary) -> void:
	var c: Convive = p["convive"]
	var r: Rect2 = p["rect"]
	var a: float = p["alpha"]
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
	if _gain(c) != "":
		_ecrire(_gain(c), Vector2(x + 8.0, y), _chiffre, TAILLE_NOM, Color(TURQUOISE, a))


func _piece(centre: Vector2, r: float, a: float = 1.0) -> void:
	draw_circle(centre, r, Color(CUIVRE, a))
	draw_arc(centre, r * 0.66, 0.0, TAU, 24, Color(LAMPE, a), maxf(r * 0.16, 2.0), true)


# ---------------------------------------------------------------- haut et bas de l’écran

func _haut() -> void:
	var m: Dictionary = pomme.manche()
	var titre: String = str(m.get("titre", ""))
	if titre != "":
		_pastille(titre, Vector2(ZoneEcran.MARGE_X, ZoneEcran.MARGE_HAUT), LAMPE, NUIT)
		var coup: String = special()
		if coup != "":
			var gauche: float = ZoneEcran.MARGE_X + _large(titre, _titre, TAILLE_NOM) + 58.0
			_pastille(coup, Vector2(gauche, ZoneEcran.MARGE_HAUT), ROSE, NUIT)
	if pomme.mode in ["parole", "choix"] and not pomme.groupes.is_empty():
		var texte: String = "%d pièces %s" % [pomme.groupes[0]["coffre"], "par coffre" if pomme.en_duos() else "dans le coffre"]
		var large: float = _large(texte, _nom, TAILLE_NOM) + 92.0
		var r: Rect2 = Rect2(maxf((ecran().x - large) * 0.5, bord_pastilles() + 28.0), ZoneEcran.MARGE_HAUT, large, 60.0)
		_fond(r, NUIT, 0.92, 24)
		_piece(Vector2(r.position.x + 38.0, r.get_center().y), 17.0)
		_ecrire(texte, Vector2(r.position.x + 68.0, r.get_center().y), _nom, TAILLE_NOM, LAMPE)
	var reste: int = ceili(pomme.duree - pomme.t)
	if pomme.mode in ["parole", "choix"] and reste <= 10 and reste >= 0:
		var large: float = maxf(_large(str(reste), _chiffre, TAILLE_RESTE) + 56.0, 150.0)
		var r: Rect2 = Rect2(ecran().x - ZoneEcran.MARGE_X - large, ZoneEcran.MARGE_HAUT, large, 120.0)
		_fond(r, NUIT, 0.94, 28, CORAIL if reste <= 3 else TRAIT, 4)
		_centrer(str(reste), r.get_center(), _chiffre, TAILLE_RESTE, CORAIL if reste <= 3 else LAMPE)


## Bord droit des pastilles d’en haut à gauche : le nombre de pièces ne vient jamais les toucher.
func bord_pastilles() -> float:
	var titre: String = str(pomme.manche().get("titre", ""))
	if titre == "":
		return 0.0
	var bord: float = ZoneEcran.MARGE_X + _large(titre, _titre, TAILLE_NOM) + 44.0
	return bord if special() == "" else bord + 14.0 + _large(special(), _titre, TAILLE_NOM) + 44.0


## Place du grand nombre de l’annonce : au milieu, sauf si le titre de la manche va jusque-là.
func cadre_montant() -> Rect2:
	var large: float = _large(str(pomme.groupes[0]["coffre"]), _chiffre, TAILLE_MONTANT) + _large(_suite(), _titre, TAILLE_CONSIGNE) + 110.0
	return Rect2(maxf((ecran().x - large) * 0.5, bord_pastilles() + 28.0), ZoneEcran.MARGE_HAUT, large, 134.0)


func _suite() -> String:
	return "pièces par coffre" if pomme.en_duos() else "pièces en chocolat"


## De 0 à 1 : le nombre de pièces en très grand, à l’annonce.
func visible_montant() -> float:
	if pomme.mode != "annonce" or pomme.groupes.is_empty():
		return 0.0
	var ouvre: float = pomme.arrivee_coffre(pomme.groupes.size() - 1) + 0.35
	return smoothstep(ouvre, ouvre + 0.2, pomme.t) * (1.0 - smoothstep(pomme.duree - 0.5, pomme.duree - 0.25, pomme.t))


## Le coup de la manche (« Coffre double »…), ou "". Il s’efface sous le grand nombre de l’annonce : la consigne le dit déjà.
func special() -> String:
	return "" if visible_montant() > 0.01 else str(COUPS.get(pomme.manche().get("coup"), ""))


## À l’annonce : combien de pièces, en très grand, au-dessus du coffre.
func _montant() -> void:
	if pomme.groupes.is_empty():
		return
	var a: float = visible_montant()
	if a <= 0.01:
		return
	var texte: String = str(pomme.groupes[0]["coffre"])
	var suite: String = _suite()
	var l1: float = _large(texte, _chiffre, TAILLE_MONTANT)
	var l2: float = _large(suite, _titre, TAILLE_CONSIGNE)
	var r: Rect2 = cadre_montant()
	var x: float = r.position.x + 40.0
	_fond(r, NUIT, 0.94 * a, 30, Color(CUIVRE, a), 5)
	_centrer(texte, Vector2(x + l1 * 0.5, r.get_center().y), _chiffre, TAILLE_MONTANT, Color(LAMPE, a))
	_centrer(suite, Vector2(x + l1 + 30.0 + l2 * 0.5, r.get_center().y + 8.0), _titre, TAILLE_CONSIGNE, Color(LAMPE, a))


## Ce qu’il faut faire, ou ce qui vient d’arriver, en toutes lettres.
func consigne() -> String:
	var m: Dictionary = pomme.manche()
	match pomme.mode:
		"annonce":
			if bool(m.get("derniere", false)):
				return "Coffre double, pour toute la table"
			return {"fuite": "On verra combien de mains visent le coffre", "silence": "Pas un mot, pas une promesse", "double": "Deux fois plus de pièces"}.get(m.get("coup"), _par_coffre() if pomme.en_duos() else "Un coffre pour toute la table")
		"parole":
			if int(m.get("numero", 0)) == 1:
				var rang: int = int(pomme.t / ISSUE_S)
				return ISSUES[rang] if rang < ISSUES.size() else "Parle, promets… ou bluffe"
			var prime: int = int(ScenePomme.dico(pomme.vue.get("primes")).get("partage", 0))
			if prime > 0 and int(pomme.t / 5.0) % 2 == 1:    # une phrase puis l’autre, jamais les deux
				return "Partage promis et tenu\u00A0: %d pièces de plus" % prime
			return "Parle, promets… ou bluffe"
		"choix":
			var fuite: Variant = pomme.vue.get("fuite")
			if fuite == null:
				return "Partager ou rafler\u00A0? Choisis en secret"
			return ["Aucune main ne vise le coffre", "1 main vise le coffre"][int(fuite)] if int(fuite) < 2 else "%d mains visent le coffre" % int(fuite)
		"revelation":
			return _issue()
	return ""


func _par_coffre() -> String:
	return "Deux ou trois par coffre" if pomme.groupes.any(func(g: Dictionary) -> bool: return (g["membres"] as Array).size() > 2) else "Deux par coffre"


## L’issue du coffre qu’on regarde, une fois toutes ses cloches levées.
func _issue() -> String:
	var g: Dictionary = _groupe_montre()
	if g.is_empty():
		return ""
	match g["issue"]:
		"partage":
			return "Le coffre est partagé"
		"rafle":
			var qui: Convive = pomme.convive(pomme._rafleur(g))
			return "%s rafle %d pièces" % [qui.pseudo if qui != null else "", g["coffre"]]
	for id: String in g["membres"]:
		if pomme.devoile(id).get("choix") == "partage":
			return "Les mains se cognent, l’assiette ramasse"
	return "Les mains se cognent, personne n’a rien"


func _groupe_montre() -> Dictionary:
	if pomme.concernes.is_empty() or pomme.groupes.is_empty():
		return {}
	var g: Dictionary = pomme.groupes[pomme._groupe_de(pomme.concernes[0])]
	return g if pomme.t >= float(g["reponse"]) else {}


func _consigne() -> void:
	var texte: String = consigne()
	if texte == "":
		return
	var large: float = _large(texte, _titre, TAILLE_CONSIGNE) + 80.0
	var phrase: String = pomme.phrase()
	var bas: float = ecran().y - ZoneEcran.MARGE_BAS - (82.0 * couper(phrase, 1440.0).size() + 14.0 if phrase != "" else 0.0)
	var r: Rect2 = Rect2((ecran().x - large) * 0.5, bas - 84.0, large, 84.0)
	_fond(r, LAMPE, 1.0, 26, CUIVRE, 5)
	_centrer(texte, r.get_center(), _titre, TAILLE_CONSIGNE, NUIT)


func _phrase() -> void:
	var texte: String = pomme.phrase()
	if texte == "":
		return
	var lignes: PackedStringArray = couper(texte, 1440.0)
	var large: float = 0.0
	for l: String in lignes:
		large = maxf(large, _large(l, _nom, TAILLE_PHRASE))
	var haute: float = 54.0 * lignes.size() + 28.0
	var r: Rect2 = Rect2((ecran().x - large) * 0.5 - 40.0, ecran().y - ZoneEcran.MARGE_BAS - haute, large + 80.0, haute)
	_fond(r, NUIT, 0.94, 22, TRAIT, 3)
	for i: int in range(lignes.size()):
		_centrer(lignes[i], Vector2(ecran().x * 0.5, r.position.y + 41.0 + 54.0 * i), _nom, TAILLE_PHRASE, LAMPE)


# ---------------------------------------------------------------- tampon et bruits

## Autour de `point`, le premier des `ecarts` (en pixels) où un texte de demi-taille `demi` ne couvre ni un visage, ni une plaque, ni
## un autre texte ; à défaut, celui qui gêne le moins. Choisi une fois par `cle`, puis il suit le point.
func _place_libre(cle: String, point: Vector3, ecarts: Array, demi: Vector2) -> Vector2:
	var zone: Rect2 = Rect2(ZoneEcran.MARGE_X, 122.0, ecran().x - 2.0 * ZoneEcran.MARGE_X, ecran().y - 122.0 - 170.0)
	var ici: Vector2 = _vers_ecran(point)
	if not _places.has(cle):
		var pris: Array[Rect2] = occupes()
		for autre: String in _places:    # le tampon et le bruit du même instant
			if autre.get_slice("/", 0).right(-1) == str(pomme.coup) and pomme.t - float(_places[autre]["a"]) < 1.0:
				pris.append(_places[autre]["rect"])
		var mieux: Dictionary = {"gene": INF}
		for e: Vector2 in ecarts:
			var r: Rect2 = Rect2(ZoneEcran.borner(ici + e, demi, zone) - demi, demi * 2.0)
			var gene: float = 0.0
			for o: Rect2 in pris:
				gene += r.intersection(o).get_area()
			if gene < float(mieux["gene"]) - 1.0:
				mieux = {"gene": gene, "ecart": e, "rect": r, "a": pomme.t}
		_places[cle] = mieux
	return ZoneEcran.borner(ici + (_places[cle]["ecart"] as Vector2), demi, zone)


## Ce qu’un texte ne doit pas couvrir : les visages à l’image et les plaques affichées.
func occupes() -> Array[Rect2]:
	var res: Array[Rect2] = []
	for c: Convive in pomme.convives:
		var haut: float = c.pion._echelle_base
		var p: Vector2 = _vers_ecran(c.global_position + Vector3(0, 0.80 * haut, 0))
		var r: float = absf(_vers_ecran(c.global_position + Vector3(0, 0.80 * haut, 0) + pomme._camera.global_basis.x * (0.74 if pomme.concernes.has(c.id) else 0.58) * haut).x - p.x)
		for fois: int in range(4 if pomme.concernes.has(c.id) else 1):    # le visage de celui dont on parle compte plus que le reste
			res.append(Rect2(p - Vector2(r, r), Vector2(r, r) * 2.0))
	for id: String in pomme.concernes.slice(0, 1):    # les yeux du coffre, eux aussi
		var coffre: CoffrePomme = pomme.coffres[pomme._groupe_de(id)]
		var o: Vector2 = _vers_ecran(coffre.to_global(Vector3(0, 0.62, 0.85) * coffre.taille))
		var l: float = absf(_vers_ecran(coffre.to_global(Vector3(0, 0.62, 0.85) * coffre.taille) + pomme._camera.global_basis.x * 0.55 * coffre.taille).x - o.x)
		res.append(Rect2(o - Vector2(l, l * 0.7), Vector2(l * 2.0, l * 1.4)))
	for d: Dictionary in plaques():
		if float(d["alpha"]) > 0.4:
			res.append(d["rect"])
	return res


## Qui vient de rompre sa promesse, pour le tampon : {} s’il n’y a personne.
func parjure() -> Dictionary:
	for d: Dictionary in pomme.devoiles:
		var u: float = pomme.t - float(d["a"])
		if d["tenue"] == false and u > 0.42 and u < 1.25 and pomme.concernes.has(d["id"]):
			return d
	return {}


func _tampon() -> void:
	var d: Dictionary = parjure()
	if d.is_empty():
		return
	var u: float = pomme.t - float(d["a"]) - 0.42
	var a: float = 1.0 - smoothstep(0.68, 0.83, u)
	var texte: String = "Promesse rompue"
	var large: float = _large(texte, _titre, TAILLE_TAMPON) + 60.0
	var p: Vector2 = _place_tampon(d)
	draw_set_transform(p, deg_to_rad(-7.0), Vector2.ONE * (1.0 + 0.22 * exp(-16.0 * u)))
	_fond(Rect2(-large * 0.5, -46.0, large, 92.0), LAMPE, a, 14, Color(CORAIL, a), 7)
	_centrer(texte, Vector2.ZERO, _titre, TAILLE_TAMPON, Color(NUIT, a))
	draw_set_transform(Vector2.ZERO)


## Le bruit du coffre, au-dessus de lui.
func _bruit() -> void:
	var g: Dictionary = _groupe_montre()
	if g.is_empty() or not BRUITS.has(g["issue"]):
		return
	var age: float = pomme.t - float(g["reponse"])
	if age > 1.0:
		return
	var texte: String = BRUITS[g["issue"]]
	var taille: int = TAILLE_BRUIT
	var p: Vector2 = _place_bruit()
	draw_set_transform(p, deg_to_rad(-6.0), Vector2.ONE * maxf(1.0 + 1.1 * exp(-9.0 * age) * cos(age * 20.0) - exp(-26.0 * age), 0.05))
	_centrer(texte, Vector2.ZERO, _chiffre, taille, Color(TURQUOISE if g["issue"] == "partage" else LAMPE, 1.0 - smoothstep(0.8, 1.0, age)), true, 30)
	draw_set_transform(Vector2.ZERO)


## Où sont le tampon et le bruit en ce moment (vides s’il n’y en a pas).
func cadre_tampon() -> Rect2:
	var d: Dictionary = parjure()
	return Rect2() if d.is_empty() else _cadre(_place_tampon(d), _demi_tampon())


func cadre_bruit() -> Rect2:
	var g: Dictionary = _groupe_montre()
	return Rect2() if g.is_empty() or pomme.mode != "revelation" or pomme.t - float(g["reponse"]) > 1.0 else _cadre(_place_bruit(), _demi_bruit(g))


func _cadre(p: Vector2, demi: Vector2) -> Rect2:
	return Rect2(p - demi, demi * 2.0)


func _demi_tampon() -> Vector2:
	return Vector2(_large("Promesse rompue", _titre, TAILLE_TAMPON) * 0.5 + 42.0, 88.0)


func _demi_bruit(g: Dictionary) -> Vector2:
	# penché de 6°, contour de 15 px compris, au plus fort du rebond (1,26) : il reste dans la zone sûre d’un bout à l’autre
	var large: float = _large(BRUITS[g["issue"]], _chiffre, TAILLE_BRUIT) * 0.5 + 15.0
	return Vector2(large * cos(deg_to_rad(6.0)) + 58.0 * sin(deg_to_rad(6.0)), 58.0 * cos(deg_to_rad(6.0)) + large * sin(deg_to_rad(6.0))) * 1.26


func _place_tampon(d: Dictionary) -> Vector2:
	var c: Convive = pomme.convive(d["id"])
	return _place_libre("t%d/%s" % [pomme.coup, c.id], c.global_position + Vector3(0, 0.75 * c.pion._echelle_base, 0),
		AUTOUR, _demi_tampon())


func _place_bruit() -> Vector2:
	var coffre: CoffrePomme = pomme.coffres[pomme._groupe_de(pomme.concernes[0])]
	return _place_libre("b%d/%s" % [pomme.coup, pomme.concernes[0]], coffre.milieu(),
		AUTOUR, _demi_bruit(_groupe_montre()))
