class_name TextesPomme
extends TextesRoulette
## L’interface de « Tout pour ma pomme » : mêmes lettres et mêmes plaques que la roulette. En haut, une seule grande chose à la
## fois : ce qu’il y a dans le coffre, qui a choisi, ou le verdict. Près de chaque pion son œil : son nom sur la paupière et, dans le blanc,
## une seule chose : ses pièces, ou ce qu’il avait sous sa cloche.

const TAILLE_MONTANT: int = 132
const TAILLE_VERDICT: int = 124
const TAILLE_COFFRE: int = 60
const TAILLE_GAIN: int = 42
const HAUTEUR_PLAQUE: float = 104.0
const HAUTEUR_COFFRE: float = 84.0
const HAUT_VERDICT: float = 164.0
const HAUT_MONTANT: float = 176.0
const MARGE_VERDICT: float = 64.0
const COTE_PIECE: float = 42.0
const GESTES: Dictionary = {"partage": "Partage", "rafle": "Rafle", "": "N’a rien choisi"}
const MENTHE: Color = Color("8AE8C4")
const TEINTES: Dictionary = {"partage": MENTHE, "rafle": CORAIL, "": Charte.CREUX}
## Pendant le choix, les quatre lignes de la règle, chacune REGLE_S secondes : un voisin sans téléphone comprend l’enjeu.
const REGLE_S: float = 4.0

var pomme: ScenePomme
var _piece: Texture2D = Charte.image(Charte.PIECE)


func _draw() -> void:
	if pomme == null or not is_instance_valid(pomme) or pomme.convives.is_empty() or not pomme._dedans or pomme.etape != "jeu":
		return
	for p: Dictionary in plaques():
		_plaque(p)
	_haut()
	if pomme.mode in ["choix", "revelation"]:
		_etiquette_du_coffre()
	_carte_du_bas("consigne", consigne(), _titre, TAILLE_CONSIGNE, HAUTEUR_CONSIGNE)
	_carte_du_bas("phrase", _a_lire(), _corps, TAILLE_PHRASE, _hauteur_phrase(_a_lire()))


func _vers_ecran(monde: Vector3) -> Vector2:
	return pomme._camera.unproject_position(monde)


# ---------------------------------------------------------------- les plaques

## Une plaque par joueur : {convive, rect, alpha}. À l’annonce, personne : on regarde le coffre. En gros plan, il ne reste que celle de
## la dernière cloche.
func plaques() -> Array[Dictionary]:
	var res: Array[Dictionary] = []
	if pomme.mode == "annonce":
		return res
	var haut_zone: float = (cadre_bande().end.y if pomme.mode == "choix" else cadre_verdict().end.y if pomme.mode == "bilan" else ZoneEcran.MARGE_HAUT + 60.0) + 12.0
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
			if absf(angle) < AU_FOND:
				r.position.x = tete.x - 70.0 if angle > 0.0 else tete.x + 70.0 - t.x
			else:
				r.position = Vector2(milieu.x + demi if angle > 0.0 else milieu.x - demi - t.x, milieu.y - t.y * 0.5 - levee(angle, c.nombre))
		var centre: Vector2 = ZoneEcran.borner(r.get_center(), t * 0.5, zone)
		if c.nombre <= 5 and centre.y > r.get_center().y + 12.0 and absf(angle) < AU_FOND:    # plus la place au-dessus de sa tête : à côté du visage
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


## La seule chose dite sous le nom : {texte, fond du blanc}. Ses pièces, puis ce qu’il avait sous sa cloche.
func dessous(c: Convive) -> Dictionary:
	if pomme.mode == "revelation" and pomme.est_leve(c.id):
		var m: Dictionary = pomme.main_de(c.id)
		var geste: String = str(m["choix"]) if m["choisi"] else ""
		return {"texte": GESTES.get(geste, ""), "fond": TEINTES.get(geste, Charte.CREUX)}
	return {"texte": str(pomme.pieces_de(c.id)), "fond": Charte.PAPIER}


func _combien() -> int:
	return pomme.convives.size()


func titre_tous() -> String:
	return "Tout le monde joue"


func titre_manche() -> String:
	return str(pomme.manche().get("titre", ""))


func largeur_plaque(c: Convive) -> float:
	var d: Dictionary = dessous(c)
	var bas: float = _large(d["texte"], _titre, TAILLE_NOM) + (COTE_PIECE + 8.0 if d["fond"] == Charte.PAPIER else 0.0)
	if _gain(c) != "":
		bas += _large(_gain(c), _titre, TAILLE_GAIN) + 40.0
	return maxf(_large(nom_court(c.pseudo), _titre, TAILLE_NOM), bas) + 2.0 * MARGE_PLAQUE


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
	var d: Dictionary = dessous(c)
	var encre: Color = Color(Charte.ENCRE, a)
	var geste: bool = d["fond"] != Charte.PAPIER
	_ouvrir(r.get_center().y, _depuis("geste " + c.id, geste))    # la cloche se lève : l’œil cligne
	var y: float = _oeil(r, c, d["fond"], a)
	var x: float = r.position.x + MARGE_PLAQUE
	if geste:
		Charte.ecrire(self, d["texte"], Vector2(r.get_center().x, y), _titre, TAILLE_NOM, encre, 0.5)
	else:
		draw_texture_rect(_piece, Rect2(x - 2.0, y - COTE_PIECE * 0.5, COTE_PIECE, COTE_PIECE), false, Color(1.0, 1.0, 1.0, a))
		Charte.ecrire(self, d["texte"], Vector2(x + COTE_PIECE + 6.0, y), _titre, TAILLE_NOM, encre)
	draw_set_transform(Vector2.ZERO)
	var gain: String = _gain(c)
	if gain != "":
		var place: Rect2 = Rect2(0.0, 0.0, _large(gain, _titre, TAILLE_GAIN) + 28.0, 46.0)
		draw_set_transform(Vector2(r.end.x - 10.0 - place.size.x * 0.5, y), 0.0, Vector2.ONE * Charte.ressort(_depuis("gain " + c.id, gain) / 0.5))
		if gain.begins_with("+"):
			Charte.pastille(self, Rect2(-place.size * 0.5, place.size), Color(MENTHE, a))
		Charte.ecrire(self, gain, Vector2.ZERO, _titre, TAILLE_GAIN, encre if gain.begins_with("+") else Color(Charte.PERTE, a), 0.5)
		draw_set_transform(Vector2.ZERO)
	else:
		_depuis("gain " + c.id, "")
	_coche(r, _depuis("pari " + c.id, pomme.a_choisi(c.id)), pomme.a_choisi(c.id), a)


# ---------------------------------------------------------------- haut de l’écran

func _haut() -> void:
	match pomme.mode:
		"bilan":
			_verdict()    # seul en haut : tout le monde doit le lire d’un coup
		"annonce":
			_montant()    # le titre du coffre est dans l’œil, avec ce qu’il contient
		"choix":
			_titre_manche()
			_bande_tous(cadre_bande(), pomme._choisi.size(), _attendus())
			var reste: float = pomme.duree - pomme.t
			if ceili(reste) <= 10 and reste >= 0.0 and not pomme.choix_ferme():
				_dessiner_le_reste(ceili(reste), reste)
		_:
			_titre_manche()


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


## Place de ce qui est écrit à l’annonce, au milieu du haut. L’œil, lui, déborde de tous les côtés.
func cadre_montant() -> Rect2:
	var large: float = maxf(_large(_en_pieces(pomme.montant()), _titre, TAILLE_MONTANT) + 130.0, _large(titre_manche(), _titre, 46))
	return Rect2((ecran().x - large) * 0.5, ZoneEcran.MARGE_HAUT, large, HAUT_MONTANT)


## À l’annonce : quel coffre, et combien de pièces dedans, en très grand au-dessus de lui. L’œil s’ouvre avec le couvercle.
func _montant() -> void:
	var ouvre: float = Charte.ressort(clampf((pomme.t - ScenePomme.OUVERTURE) / 0.5, 0.0, 1.0)) * (1.0 - smoothstep(pomme.duree - 0.5, pomme.duree - 0.25, pomme.t))
	if ouvre <= 0.02:
		return
	var r: Rect2 = cadre_montant()
	var oeil: Vector2 = Vector2(r.size.x * 1.5 + 260.0, 238.0)
	draw_set_transform(r.get_center(), 0.0, Vector2(1.0, ouvre))
	Charte.remplir(self, Charte.amande(Rect2(-oeil * 0.5, oeil)), Charte.PAPIER)
	Charte.ecrire(self, titre_manche(), Vector2(0.0, -66.0), _titre, 46, Charte.ENCRE, 0.5)
	draw_texture_rect(_piece, Rect2(-r.size.x * 0.5, -34.0, 108.0, 108.0), false)
	Charte.ecrire(self, _en_pieces(pomme.montant()), Vector2(r.size.x * 0.5, 20.0), _titre, TAILLE_MONTANT, Charte.ENCRE, 1.0)
	draw_set_transform(Vector2.ZERO)


## Au bilan : « Léa rafle tout ! », aussi grand que la place le permet.
func taille_verdict() -> int:
	return Charte.taille_pour(str(pomme.verdict().get("titre", "")), _titre, TAILLE_VERDICT, ecran().x - 2.0 * ZoneEcran.MARGE_X - 2.0 * MARGE_VERDICT)


func cadre_verdict() -> Rect2:
	var large: float = _large(str(pomme.verdict().get("titre", "")), _titre, taille_verdict()) + 2.0 * MARGE_VERDICT
	return Rect2((ecran().x - large) * 0.5, ZoneEcran.MARGE_HAUT, large, HAUT_VERDICT + Charte.accent(str(pomme.verdict().get("titre", "")), taille_verdict()))


## Qui a tout pris le dit sur sa couleur ; un partage est frais, des voleurs sont chauds.
func _couleur_du_verdict() -> Color:
	match str(pomme.verdict().get("issue", "")):
		"rafle":
			for m: Dictionary in pomme.verdict().get("mains", []):
				if str(m.get("choix", "")) == "rafle" and pomme.convive(m["joueurId"]) != null:
					return Charte.fond_joueur(pomme.convive(m["joueurId"]).couleur)
		"partage":
			return MENTHE
	return CORAIL


func _verdict() -> void:
	var texte: String = str(pomme.verdict().get("titre", ""))
	var age: float = pomme.t - RegiePomme.VERDICT
	if texte == "" or age <= 0.0:
		return
	var r: Rect2 = cadre_verdict()
	_ouvrir(r.get_center().y, age)
	Charte.carte(self, r, _couleur_du_verdict(), Charte.PANNEAU)
	Charte.ecrire(self, texte, Vector2(r.get_center().x, r.end.y - (HAUT_VERDICT + Charte.TRANCHE) * 0.5 + 6.0), _titre, taille_verdict(), Charte.ENCRE, 0.5)
	draw_set_transform(Vector2.ZERO)


# ---------------------------------------------------------------- le coffre et la règle

## « 8 pièces », devant le coffre, au-dessus de la consigne : l’enjeu reste sous les yeux pendant qu’on choisit.
func cadre_coffre() -> Rect2:
	var large: float = _large(_en_pieces(pomme.montant()), _titre, TAILLE_COFFRE) + 142.0
	var p: Vector2 = _vers_ecran(pomme.coffre.to_global(Vector3(0, -0.10, 1.30)))
	return Rect2(p.x - large * 0.5, minf(p.y + 6.0, _haut_consigne() - ECART - HAUTEUR_COFFRE), large, HAUTEUR_COFFRE)


func _etiquette_du_coffre() -> void:
	var a: float = 1.0 - smoothstep(0.0, 0.15, pomme.focus)
	if a <= 0.01:
		return
	var r: Rect2 = cadre_coffre()
	var y: float = r.position.y + (HAUTEUR_COFFRE - 5.0) * 0.5 + 3.0
	Charte.carte(self, r, Color(Charte.PAPIER, a), Charte.TOUCHE, 5.0)
	draw_texture_rect(_piece, Rect2(r.position.x + 28.0, y - 31.0, 62.0, 62.0), false, Color(1.0, 1.0, 1.0, a))
	Charte.ecrire(self, _en_pieces(pomme.montant()), Vector2(r.end.x - 36.0, y), _titre, TAILLE_COFFRE, Color(Charte.ENCRE, a), 1.0)


func _en_pieces(n: int) -> String:
	return "%d\u00A0%s" % [n, "pièces" if n > 1 else "pièce"]


## La règle, avec les vrais nombres de cette manche.
func regles() -> PackedStringArray:
	return PackedStringArray(["Partager ou rafler\u00A0? Choisissez en secret", "Tout le monde partage\u00A0: %s chacun" % _en_pieces(pomme.montant() / _combien()),
		"Une seule main rafle\u00A0: %s pour elle" % _en_pieces(pomme.montant()), "Plusieurs mains raflent\u00A0: elles perdent %s" % _en_pieces(int(pomme.vue.get("mise", 0)))])


func consigne() -> String:
	if pomme.mode == "choix":
		var toutes: PackedStringArray = regles()
		return toutes[int(pomme.t / REGLE_S) % toutes.size()]
	return ""


## Le haut de ce qui est écrit en bas de l’écran.
func _haut_consigne() -> float:
	return ecran().y - ZoneEcran.MARGE_BAS - (HAUTEUR_CONSIGNE if consigne() != "" else 0.0)


## Au bilan, la phrase du serveur dit qui a gagné quoi. Les autres sont pour la voix.
func _a_lire() -> String:
	return pomme.phrase() if pomme.mode == "bilan" else ""
