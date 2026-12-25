class_name EtiquettesPions
extends Control
## Calque des pseudos, du compteur de cases et des bulles de pièces, dessiné à l’écran au-dessus des pions.
## Avant : des Label3D dans le monde, qui se chevauchaient, passaient sous le panneau de tour et sortaient de
## l’image quand la caméra se rapprochait. Ici chaque étiquette est rangée par `ZoneEcran.ranger` : à taille
## constante (36 px au moins), jamais l’une sur l’autre, jamais hors de la zone d’action.
## Pendant un tour, la carte vedette dit déjà qui joue : au-dessus des pions, il ne reste que le compteur de cases et
## les gains. Les noms se montrent quand personne ne joue, et sur un joueur qui gagne ou perd pendant le tour d’un autre.

const NUIT: Color = Color("0E1652")
const LAMPE: Color = Color("FFF3D6")
const ARGENT: Color = Color("DCE3FF")
const TAILLE_PSEUDO: int = 36
const TAILLE_COMPTEUR: int = 64
const TAILLE_BULLE: int = 44
const HAUTEUR_PSEUDO: float = 50.0
const HAUTEUR_BULLE: float = 64.0
const HAUTEUR_PANNEAU: float = 58.0
const COTE_COMPTEUR: float = 108.0
const MARGE_TEXTE: float = 18.0
const ECART: float = 6.0
## Déplacement accepté (px) avant de renoncer à montrer un pseudo : plus loin, on ne sait plus à qui il est.
const PORTEE: float = 190.0
## Au-delà de cet écart (px), un trait relie l’étiquette au pion.
const DISTANCE_TRAIT: float = 34.0
## Un pion plus loin que cela (px) à côté de la zone d’action n’est pas encore à l’image : son compteur attend.
const RECUL_MAX: float = 160.0

## Autour du carrefour, les cases dont le symbole doit rester lisible (m) : distance au joueur, rayon du symbole.
const PORTEE_CASES_M: float = 9.0
const RAYON_CASE_M: float = 0.98
const RAYON_CITERNE_M: float = 1.3

var plateau: Plateau = null
var interface: Interface = null
## Dernier rangement, pour les tests et les mesures : { id: { bloc, rect (le pseudo), compteur, bulle } }.
var places: Dictionary = {}
## Panneaux des routes au choix, rangés après le joueur actif : [{ rect, texte, point }].
var panneaux: Array[Dictionary] = []
var _ecarts_panneaux: Dictionary = {}    # texte -> { ecart, point, temps }, voir `_au_plus_pres`
var _decalages: Dictionary = {}    # id -> Vector2 : écart lissé entre la place voulue et la place donnée
var _tailles: Array = []           # taille de chaque bloc et ordre de rangement, à l’image précédente
var _gardes: Array[String] = []
var _bulles: Dictionary = {}       # id -> { texte, couleur, fin, debut }
## Les duellistes : le titre et la colonne disent leur gain. Une bulle de plus, coincée sous les dés, tomberait sur leurs yeux.
var sans_bulle: Array[String] = []
var _bulles_fixes: Dictionary = {}    # clé -> { texte, couleur, fin, debut, image, point, rect }
var _police: Font
var _police_chiffre: Font
var _piece: Texture2D
var _temps: float = 0.0


func _ready() -> void:
	set_anchors_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	_police = Polices.texte(700)
	_police_chiffre = Polices.titre(800)
	_piece = load("res://assets/pictos/piece.svg") as Texture2D


## Au retour des étiquettes, leur dernier dessin date d’avant : la caméra a pu bouger, et les noms seraient loin de leurs pions
## le temps d’une image.
func _notification(quoi: int) -> void:
	if quoi != NOTIFICATION_VISIBILITY_CHANGED or not is_node_ready():
		return
	places.clear()
	panneaux.clear()
	if plateau != null and is_visible_in_tree():
		ranger(-1.0)
	queue_redraw()


## Sommet de la tête d’un pion, en pixels du canevas. Derrière la caméra : le milieu de l’écran.
static func point_tete(camera: Camera3D, pion: Pion) -> Vector2:
	var p: Vector3 = pion.global_position + Vector3.UP * pion.hauteur * pion.scale.y
	if camera.is_position_behind(p):
		return camera.get_viewport().get_visible_rect().size * 0.5
	return camera.unproject_position(p)


static func _devant(camera: Camera3D, pion: Pion) -> bool:
	return not camera.is_position_behind(pion.global_position + Vector3.UP * pion.hauteur * pion.scale.y)


## Bulle « +4 » ou « −2 » au-dessus du pion, pendant `duree` secondes, avec une pièce (ou l’image donnée).
func bulle(id: String, delta: int, couleur: Color, duree: float, image: Texture2D = null) -> void:
	if id in sans_bulle:
		return
	var signe: String = "+" if delta >= 0 else "\u2212"
	_bulles[id] = {"texte": "%s%d" % [signe, absi(delta)], "couleur": couleur, "debut": _temps, "fin": _temps + duree, "image": image if image != null else _piece}


## Même bulle, posée sur un point du monde (une Pousse, un arbre) au lieu d’un pion. Le bord dit à qui elle est ; un gain reste
## écrit en argent, sinon le « +3 » d’un joueur rouge se lirait comme une perte. `cle` : une seule bulle par clé.
func bulle_fixe(cle: String, point: Vector3, delta: int, couleur: Color, duree: float, image: Texture2D = null) -> void:
	var texte: String = "%s%d" % ["+" if delta >= 0 else "\u2212", absi(delta)]
	var deja: Dictionary = _bulles_fixes.get(cle, {})
	var debut: float = float(deja["debut"]) if deja.get("texte", "") == texte else _temps    # la même bulle ne rebondit pas deux fois
	_bulles_fixes[cle] = {"texte": texte, "couleur": couleur, "chiffre": ARGENT if delta >= 0 else couleur, "debut": debut, "fin": _temps + duree, "image": image if image != null else _piece, "point": point}


func effacer_fixe(cle: String) -> void:
	_bulles_fixes.erase(cle)


func effacer_bulles() -> void:
	_bulles.clear()
	_bulles_fixes.clear()


func _process(delta: float) -> void:
	_temps += delta
	if plateau == null or not is_visible_in_tree():
		return
	for table: Dictionary in [_bulles, _bulles_fixes]:
		for id: String in table.keys():
			if float((table[id] as Dictionary)["fin"]) <= _temps:
				table.erase(id)
	ranger(delta)
	queue_redraw()


## Calcule la place de chaque étiquette. `delta` négatif : tout de suite, sans lissage (tests).
func ranger(delta: float) -> void:
	places.clear()
	var camera: Camera3D = plateau.camera
	if camera == null or not camera.is_inside_tree():
		return
	var ecran: Vector2 = get_viewport_rect().size
	var zone: Rect2 = interface.zone_etiquettes() if interface != null else ZoneEcran.etiquettes(ecran)
	var interdits: Array[Rect2] = interface.rects_occupes() if interface != null else ([] as Array[Rect2])
	if plateau.de != null and plateau.de.en_jeu:
		interdits.append(plateau.de.rect_ecran(ecran))
	var ids: Array[String] = _ordre_priorite()
	var souhaits: Array[Rect2] = []
	var gardes: Array[String] = []
	for id: String in ids:
		var pion: Pion = plateau.pions[id]
		pion.etiquette_externe = true
		var bloc: Vector2 = _taille_bloc(id, pion)
		if bloc == Vector2.ZERO:
			_decalages.erase(id)
			continue
		var tete: Vector2 = point_tete(camera, pion)
		# le compteur du pion que la caméra suit s’impose toujours ; un joueur hors de l’image (ou derrière la caméra,
		# que `point_tete` ramène au milieu) n’a pas d’étiquette, son gain se lit sur sa ligne, à gauche
		if not (pion.compteur_visible and camera.suit(pion)) and not (_devant(camera, pion) and Rect2(Vector2.ZERO, ecran).has_point(tete)):
			_decalages.erase(id)
			continue
		# la caméra revient de loin (nouveau Blink) : le compteur attend que le pion soit rentré dans l’image, sinon il
		# s’affiche à part, au bout d’un trait
		if pion.compteur_visible and not _bulles.has(id) and (tete.x < zone.position.x - RECUL_MAX or tete.x > zone.end.x + RECUL_MAX):
			_decalages.erase(id)
			continue
		souhaits.append(Rect2(tete - Vector2(bloc.x * 0.5, bloc.y + 8.0), bloc))
		gardes.append(id)
	var tailles: Array = souhaits.map(func(r: Rect2) -> Vector2: return r.size)
	var regroupe: bool = tailles != _tailles or gardes != _gardes
	_tailles = tailles
	_gardes = gardes
	var rangees: Array[Rect2] = ZoneEcran.ranger(souhaits, interdits, zone, ECART, PORTEE)
	for i: int in range(gardes.size()):
		var id: String = gardes[i]
		var pion: Pion = plateau.pions[id]
		var place: Rect2 = rangees[i]
		if not place.has_area():
			if not (pion.compteur_visible or _bulles.has(id)):
				_decalages.erase(id)
				continue
			# compteur ou bulle : jamais abandonné, au pire contre le bord de la zone
			var demi: Vector2 = souhaits[i].size * 0.5
			place = Rect2(ZoneEcran.borner(souhaits[i].get_center(), demi, zone) - demi, souhaits[i].size)
		var voulu: Vector2 = place.position - souhaits[i].position
		var ecart: Vector2 = voulu
		# une bulle ou un compteur qui arrive change la taille des blocs : tout de suite en place, sinon deux
		# étiquettes se croisent le temps du lissage
		if delta >= 0.0 and not regroupe and _decalages.has(id):
			ecart = (_decalages[id] as Vector2).lerp(voulu, 1.0 - exp(-10.0 * delta))
		_decalages[id] = ecart
		var d: Vector2 = souhaits[i].size * 0.5
		var pose: Vector2 = ZoneEcran.borner(souhaits[i].position + ecart + d, d, zone) - d
		places[id] = _decouper(id, pion, Rect2(pose, souhaits[i].size))
		interdits.append(Rect2(pose, souhaits[i].size))
	for b: Dictionary in _bulles_fixes.values():
		var t: Vector2 = Vector2(_largeur_texte_bulle(str(b["texte"])), HAUTEUR_BULLE)
		b["rect"] = Rect2()
		if not camera.is_position_behind(b["point"]):
			var ou: Vector2 = camera.unproject_position(b["point"])
			if Rect2(Vector2.ZERO, ecran).has_point(ou):
				b["rect"] = ZoneEcran.ranger([Rect2(ou - Vector2(t.x * 0.5, t.y), t)] as Array[Rect2], interdits, zone, ECART, PORTEE)[0]
				interdits.append(b["rect"])
	_ranger_panneaux(camera, interdits, zone)


## « Détour », « Route principale » : contre chaque flèche, avec les mots du téléphone. Un panneau ne couvre ni une flèche,
## ni le joueur qui choisit.
func _ranger_panneaux(camera: Camera3D, interdits: Array[Rect2], zone: Rect2) -> void:
	panneaux.clear()
	if plateau.fleches == null or plateau.fleches.panneaux.is_empty():
		return
	var actif: Pion = plateau.pions.get(plateau.actif_id) as Pion
	if actif != null and _devant(camera, actif):
		interdits.append(_emprise(camera, actif.global_position + Vector3.UP * actif.hauteur * 0.5, actif.hauteur * 0.5))
	interdits.append_array(_cases_voisines(camera))
	var visibles: Array[Dictionary] = []
	for f: Dictionary in plateau.fleches.panneaux:
		if str(f["texte"]) == "" or camera.is_position_behind(f["point"]):
			continue
		var emprise: Rect2 = _emprise(camera, f["point"], FlechesEmbranchement.DEMI_LONGUEUR)
		interdits.append(emprise)
		visibles.append({"fleche": f, "emprise": emprise})
	for v: Dictionary in visibles:
		var f: Dictionary = v["fleche"]
		var e: Rect2 = v["emprise"]
		var c: Vector2 = e.get_center()
		var texte: String = str(f["texte"])
		texte = texte.left(1).to_upper() + texte.substr(1)
		var prix: int = int(f.get("prix", 0))
		var t: Vector2 = Vector2(_largeur(texte, _police, TAILLE_PSEUDO) + 8.0 + (_largeur_prix(prix) if prix > 0 else 0.0), HAUTEUR_PANNEAU)
		# une flèche qui descend à l’écran a la place à côté d’elle ; les autres, au-dessus
		var sens: Vector2 = camera.unproject_position((f["point"] as Vector3) + (f["vers"] as Vector3) * 0.5) - c
		var dessus: Rect2 = Rect2(Vector2(c.x - t.x * 0.5, e.position.y - t.y - ECART), t)
		var decale: Rect2 = Rect2(Vector2(e.position.x if sens.x >= 0.0 else e.end.x - t.x, dessus.position.y), t)
		var dessous: Rect2 = Rect2(Vector2(c.x - t.x * 0.5, e.end.y + ECART), t)
		var droite: Rect2 = Rect2(Vector2(e.end.x + ECART, c.y - t.y * 0.5), t)
		var gauche: Rect2 = Rect2(Vector2(e.position.x - t.x - ECART, c.y - t.y * 0.5), t)
		var devant: Rect2 = droite if sens.x >= 0.0 else gauche
		var derriere: Rect2 = gauche if sens.x >= 0.0 else droite
		var essais: Array[Rect2] = [dessus, decale, devant, dessous, derriere]
		if sens.y > absf(sens.x) * 0.4:
			essais = [devant, dessous, derriere, dessus]
		var place: Rect2 = Rect2()
		for essai: Rect2 in essais:
			if zone.encloses(essai) and not interdits.any(func(r: Rect2) -> bool: return r.intersects(essai)):
				place = essai
				break
		if not place.has_area():
			place = _au_plus_pres(texte, e, t, interdits, zone)
		if place.has_area():
			interdits.append(place)
			# un trait la relie au bord de la flèche, sans passer dessus
			var bout: Vector2 = c.clamp(place.position, place.end)
			var bord: Vector2 = c + (bout - c).limit_length(e.size.x * 0.36)
			panneaux.append({"rect": place, "texte": texte, "point": bord, "bout": bout, "trait": bout.distance_to(bord) > 30.0, "prix": prix})


## La place libre la plus proche de la flèche `e`, tout autour. Gardée tant que la caméra ne bouge pas ; pendant qu’elle bouge,
## on ne cherche que cinq fois par seconde, et l’étiquette ne saute pas d’un côté à l’autre.
func _au_plus_pres(texte: String, e: Rect2, t: Vector2, interdits: Array[Rect2], zone: Rect2) -> Rect2:
	var c: Vector2 = e.get_center()
	var genes: Array[Rect2] = interdits.filter(func(r: Rect2) -> bool: return r.intersects(e.grow_individual(t.x + PORTEE, t.y + PORTEE, t.x + PORTEE, t.y + PORTEE)))
	var libre: Callable = func(r: Rect2) -> bool: return zone.encloses(r) and not genes.any(func(g: Rect2) -> bool: return g.intersects(r))
	var deja: Dictionary = _ecarts_panneaux.get(texte, {})
	if not deja.is_empty() and (c.distance_to(deja["point"]) < 2.0 or absf(_temps - float(deja["temps"])) < 0.2):
		var garde: Rect2 = Rect2(c + (deja["ecart"] as Vector2), t)
		if libre.call(garde):
			return garde
	var mieux: Rect2 = Rect2()
	var cout_min: float = INF
	var y: float = e.position.y - t.y - PORTEE
	while y <= e.end.y + PORTEE:
		var dy: float = maxf(maxf(e.position.y - y - t.y, y - e.end.y), 0.0)
		var x: float = e.position.x - t.x - PORTEE
		while x <= e.end.x + PORTEE:
			var dx: float = maxf(maxf(e.position.x - x - t.x, x - e.end.x), 0.0)
			var cout: float = Vector2(dx, dy).length() + 0.1 * absf(x + t.x * 0.5 - c.x)
			if cout < cout_min and libre.call(Rect2(x, y, t.x, t.y)):
				cout_min = cout
				mieux = Rect2(x, y, t.x, t.y)
			x += 16.0
		y += 12.0
	if mieux.has_area():
		_ecarts_panneaux[texte] = {"ecart": mieux.position - c, "point": c, "temps": _temps}
	return mieux


## Une route qui se paie (le Tournesol) : la pièce et le prix, au bout du nom.
func _largeur_prix(prix: int) -> float:
	return 14.0 + 38.0 + 6.0 + _police_chiffre.get_string_size(str(prix), HORIZONTAL_ALIGNMENT_LEFT, -1, TAILLE_PSEUDO).x


## Les cases voisines du carrefour, et la Citerne : un panneau posé sur « −2 » se lisait comme un prix, et cachait la case.
func _cases_voisines(camera: Camera3D) -> Array[Rect2]:
	var res: Array[Rect2] = []
	var actif: Pion = plateau.pions.get(plateau.actif_id) as Pion
	if actif == null:
		return res
	for c: CasePlateau in plateau.cases.values():
		if c.position.distance_to(actif.position) < PORTEE_CASES_M and not camera.is_position_behind(c.global_position):
			var e: Rect2 = _emprise(camera, c.global_position, RAYON_CASE_M)
			e = Rect2(e.position + Vector2(0, e.size.y * 0.13), Vector2(e.size.x, e.size.y * 0.74))    # la case est vue de haut : une ellipse
			res.append(e)
	var citerne: Node3D = plateau.ancre_attraction("citerne")
	var ardoise: Node3D = citerne.find_child("Ardoise", true, false) as Node3D if citerne != null and citerne.is_inside_tree() else null
	if ardoise != null and ardoise.global_position.distance_to(actif.position) < PORTEE_CASES_M and not camera.is_position_behind(ardoise.global_position):
		res.append(_emprise(camera, ardoise.global_position, 0.72))    # son total se lit
		res.append(_emprise(camera, citerne.global_position + Vector3(0, 0.9, 0), RAYON_CITERNE_M))    # et ses pièces se voient
	return res


## Carré de l’écran qui contient une boule du monde.
func _emprise(camera: Camera3D, centre: Vector3, rayon: float) -> Rect2:
	var c: Vector2 = camera.unproject_position(centre)
	var r: float = c.distance_to(camera.unproject_position(centre + camera.global_basis.x * rayon))
	return Rect2(c - Vector2(r, r), Vector2(r, r) * 2.0)


## Actif d’abord, puis ceux qui ont une bulle, puis les autres dans l’ordre des joueurs.
func _ordre_priorite() -> Array[String]:
	var res: Array[String] = []
	var reste: Array[String] = []
	for j: Variant in plateau.joueurs:
		var id: String = str((j as Dictionary).get("id", ""))
		if not plateau.pions.has(id) or not (plateau.pions[id] as Pion).is_visible_in_tree():
			continue
		if (plateau.pions[id] as Pion).compteur_visible or id == plateau.actif_id:
			res.push_front(id)
		elif _bulles.has(id):
			res.append(id)
		else:
			reste.append(id)
	res.append_array(reste)
	return res


func _texte_pseudo(pion: Pion) -> String:
	return pion.pseudo + (" en orbite" if pion.en_orbite else "")


func _largeur(texte: String, police: Font, taille: int) -> float:
	return ceilf(police.get_string_size(texte, HORIZONTAL_ALIGNMENT_LEFT, -1, taille).x) + 2.0 * MARGE_TEXTE


func _est_actif(id: String) -> bool:
	return id == plateau.actif_id


## Faut-il écrire le nom de ce joueur au-dessus de son pion ?
func _nomme(id: String, pion: Pion) -> bool:
	if plateau.actif_id == "":
		return pion.pseudo_visible
	return not _est_actif(id) and _bulles.has(id)


## Taille du bloc (pseudo, compteur et bulle empilés) ; `Vector2.ZERO` : rien à montrer.
func _taille_bloc(id: String, pion: Pion) -> Vector2:
	var t: Vector2 = Vector2.ZERO
	for partie: Vector2 in [
		Vector2(_largeur(_texte_pseudo(pion), _police, TAILLE_PSEUDO), HAUTEUR_PSEUDO) if _nomme(id, pion) else Vector2.ZERO,
		Vector2(COTE_COMPTEUR, COTE_COMPTEUR) if pion.compteur_visible else Vector2.ZERO,
		Vector2(_largeur_bulle(id), HAUTEUR_BULLE) if _bulles.has(id) else Vector2.ZERO,
	]:
		if partie != Vector2.ZERO:
			t = Vector2(maxf(t.x, partie.x), t.y + partie.y + (ECART if t.y > 0.0 else 0.0))
	return t


func _largeur_bulle(id: String) -> float:
	return _largeur_texte_bulle(str((_bulles[id] as Dictionary)["texte"]))


func _largeur_texte_bulle(texte: String) -> float:
	return _police_chiffre.get_string_size(texte, HORIZONTAL_ALIGNMENT_LEFT, -1, TAILLE_BULLE).x + 46.0 + 8.0 + 2.0 * MARGE_TEXTE


## Du bas vers le haut : pseudo, compteur, bulle.
func _decouper(id: String, pion: Pion, bloc: Rect2) -> Dictionary:
	var x: float = bloc.get_center().x
	var bas: float = bloc.end.y
	var res: Dictionary = {"bloc": bloc, "tete": point_tete(plateau.camera, pion)}
	if _nomme(id, pion):
		var l: float = _largeur(_texte_pseudo(pion), _police, TAILLE_PSEUDO)
		res["rect"] = Rect2(x - l * 0.5, bas - HAUTEUR_PSEUDO, l, HAUTEUR_PSEUDO)
		bas -= HAUTEUR_PSEUDO + ECART
	if pion.compteur_visible:
		res["compteur"] = Rect2(x - COTE_COMPTEUR * 0.5, bas - COTE_COMPTEUR, COTE_COMPTEUR, COTE_COMPTEUR)
		bas -= COTE_COMPTEUR + ECART
	if _bulles.has(id):
		var l: float = _largeur_bulle(id)
		res["bulle"] = Rect2(x - l * 0.5, bas - HAUTEUR_BULLE, l, HAUTEUR_BULLE)
	return res


func _draw() -> void:
	if plateau == null:
		return
	# traits d’abord : aucune étiquette n’est barrée
	for id: String in places.keys():
		var p: Dictionary = places[id]
		var tete: Vector2 = p["tete"]
		var r: Rect2 = p["bloc"]
		var pied: Vector2 = Vector2(r.get_center().x, r.end.y)
		if pied.distance_to(tete) > DISTANCE_TRAIT:
			var pion: Pion = plateau.pions.get(id) as Pion
			if pion == null:    # joueur retiré depuis le dernier rangement
				continue
			draw_line(pied, tete, NUIT, 10.0, true)
			draw_line(pied, tete, pion.couleur, 5.0, true)
	for f: Dictionary in panneaux:
		if bool(f["trait"]):
			draw_line(f["bout"], f["point"], NUIT, 8.0, true)
	for f: Dictionary in panneaux:
		var r: Rect2 = f["rect"]
		draw_style_box(_style(NUIT, LAMPE, 4, 16), r)
		var prix: int = int(f["prix"])
		if prix <= 0:
			_ecrire(str(f["texte"]), r, _police, TAILLE_PSEUDO, LAMPE)
			continue
		var l: float = _largeur_prix(prix)
		_ecrire(str(f["texte"]), Rect2(r.position, r.size - Vector2(l, 0)), _police, TAILLE_PSEUDO, LAMPE)
		var x: float = r.end.x - l - 4.0
		draw_texture_rect(_piece, Rect2(x, r.position.y + 10.0, 38, 38), false)
		_ecrire(str(prix), Rect2(x + 38.0, r.position.y, r.end.x - x - 48.0, r.size.y), _police_chiffre, TAILLE_PSEUDO, ARGENT)
	var ids: Array = places.keys()
	ids.reverse()    # le premier rangé (l’actif) est dessiné en dernier
	for id: String in ids:
		if plateau.pions.has(id):
			_dessiner(id, places[id])
	for b: Dictionary in _bulles_fixes.values():
		if b.has("rect") and (b["rect"] as Rect2).has_area():
			_dessiner_bulle(b, b["rect"])


func _dessiner(id: String, p: Dictionary) -> void:
	var pion: Pion = plateau.pions[id]
	if p.has("rect"):
		var r: Rect2 = p["rect"]
		draw_style_box(_style(Color(pion.couleur, maxf(pion.opacite, 0.4)), NUIT, 3, int(r.size.y * 0.5)), r)
		_ecrire(_texte_pseudo(pion), r, _police, TAILLE_PSEUDO, NUIT)
	if p.has("compteur"):
		var c: Rect2 = p["compteur"]
		draw_style_box(_style(NUIT, LAMPE, 6, int(c.size.y * 0.5)), c)
		_ecrire(str(pion.compteur_valeur), c, _police_chiffre, TAILLE_COMPTEUR, LAMPE)
	if p.has("bulle") and _bulles.has(id):
		_dessiner_bulle(_bulles[id], p["bulle"])


func _dessiner_bulle(b: Dictionary, rb: Rect2) -> void:
	var t: float = clampf((_temps - float(b["debut"])) / 0.22, 0.0, 1.0)
	var e: float = 0.7 + 0.3 * (1.0 - pow(1.0 - t, 3.0))
	draw_set_transform(rb.get_center() * (1.0 - e), 0.0, Vector2.ONE * e)
	draw_style_box(_style(NUIT, b["couleur"], 5, 32), rb)
	draw_texture_rect(b["image"] as Texture2D, Rect2(rb.position + Vector2(MARGE_TEXTE - 4.0, 9.0), Vector2(46, 46)), false)
	_ecrire(str(b["texte"]), Rect2(rb.position + Vector2(MARGE_TEXTE + 46.0, 0), rb.size - Vector2(MARGE_TEXTE * 2.0 + 42.0, 0)), _police_chiffre, TAILLE_BULLE, b.get("chiffre", b["couleur"]))
	draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)


func _ecrire(texte: String, r: Rect2, police: Font, taille: int, couleur: Color) -> void:
	var l: float = police.get_string_size(texte, HORIZONTAL_ALIGNMENT_LEFT, -1, taille).x
	var y: float = r.get_center().y + (police.get_ascent(taille) - police.get_descent(taille)) * 0.5
	draw_string(police, Vector2(r.get_center().x - l * 0.5, y), texte, HORIZONTAL_ALIGNMENT_LEFT, -1, taille, couleur)


func _style(fond: Color, bord: Color, epaisseur: int, rayon: int) -> StyleBoxFlat:
	var s: StyleBoxFlat = StyleBoxFlat.new()
	s.bg_color = fond
	s.border_color = bord
	s.set_border_width_all(epaisseur)
	s.set_corner_radius_all(rayon)
	return s
