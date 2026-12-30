class_name EtiquettesPions
extends Control
## Calque des pseudos, du compteur de cases et des bulles de pièces, dessiné à l’écran au-dessus des pions.
## Avant : des Label3D dans le monde, qui se chevauchaient, passaient sous le panneau de tour et sortaient de
## l’image quand la caméra se rapprochait. Ici chaque étiquette est rangée par `ZoneEcran.ranger` : à taille
## constante (36 px au moins), jamais l’une sur l’autre, jamais hors de la zone d’action.
## Pendant un tour, la carte vedette dit déjà qui joue : au-dessus des pions, il ne reste que le compteur de cases et
## les gains. Les noms se montrent quand personne ne joue, et sur un joueur qui gagne ou perd pendant le tour d’un autre.
## Un nom est à la couleur de son joueur ; un nombre est de papier. Tout s’ouvre comme une paupière, et ce qui change cligne.

const TAILLE_PSEUDO: int = 38
const TAILLE_COMPTEUR: int = 76
const TAILLE_BULLE: int = 56
const HAUTEUR_PSEUDO: float = 52.0
const HAUTEUR_BULLE: float = 74.0
const HAUTEUR_PANNEAU: float = 60.0
const COTE_COMPTEUR: float = 108.0
## Le numéro de l’ordre de passage, aux pieds du pion.
const TAILLE_RANG: int = 96
const COTE_RANG: float = 128.0
const COTE_IMAGE: float = 54.0
const MARGE_TEXTE: float = 20.0
## Le téléphone barré d’un joueur déconnecté, à côté de son nom.
const COTE_TELEPHONE: float = 38.0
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
var _panneaux_tenus: Dictionary = {}     # texte -> { cote, ecart, temps } : de quel côté de sa flèche il est, et où il en est de son trajet
var _decalages: Dictionary = {}    # id -> Vector2 : écart lissé entre la place voulue et la place donnée
var _tailles: Array = []           # taille de chaque bloc et ordre de rangement, à l’image précédente
var _gardes: Array[String] = []
var _bulles: Dictionary = {}       # id -> { texte, couleur, fin, debut }
## Les duellistes : le titre et la colonne disent leur gain. Une bulle de plus, coincée sous les dés, tomberait sur leurs yeux.
var sans_bulle: Array[String] = []
## Ordre de passage : id -> { rang, debut, fin }.
var rangs: Dictionary = {}
var _bulles_fixes: Dictionary = {}    # clé -> { texte, couleur, fin, debut, image, point, rect }
var _police: Font
var _police_chiffre: Font
var _piece: Texture2D
var _temps: float = 0.0
var _compte: int = -1             # dernier nombre de cases écrit au-dessus du pion, et depuis quand
var _compte_depuis: float = 0.0


func _ready() -> void:
	set_anchors_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	_police = Polices.titre()
	_police_chiffre = Polices.titre()
	_piece = Charte.image(Charte.PIECE)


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


## Ce pion se voit-il en ce moment ? Sinon, son gain se lit sur sa ligne, dans la colonne.
func a_l_image(id: String) -> bool:
	var pion: Pion = plateau.pions.get(id) as Pion if plateau != null else null
	var camera: Camera3D = plateau.camera if pion != null else null
	if camera == null or not camera.is_inside_tree() or not pion.is_visible_in_tree() or not is_visible_in_tree():
		return false
	return _devant(camera, pion) and get_viewport_rect().has_point(point_tete(camera, pion))


## Bulle « +4 » ou « −2 » au-dessus du pion, pendant `duree` secondes, avec une pièce (ou l’image donnée).
func bulle(id: String, delta: int, couleur: Color, duree: float, image: Texture2D = null) -> void:
	if id in sans_bulle:
		return
	var signe: String = "+" if delta >= 0 else "\u2212"
	_bulles[id] = {"texte": "%s%d" % [signe, absi(delta)], "couleur": couleur, "debut": _temps, "fin": _temps + duree, "image": image if image != null else _piece}


## Même bulle, posée sur un point du monde (une Pousse, un arbre) au lieu d’un pion. Une pastille à la couleur du joueur dit à qui elle
## est. `cle` : une seule bulle par clé.
func bulle_fixe(cle: String, point: Vector3, delta: int, couleur: Color, duree: float, image: Texture2D = null) -> void:
	var texte: String = "%s%d" % ["+" if delta >= 0 else "\u2212", absi(delta)]
	var deja: Dictionary = _bulles_fixes.get(cle, {})
	var debut: float = float(deja["debut"]) if deja.get("texte", "") == texte else _temps    # la même bulle ne rebondit pas deux fois
	_bulles_fixes[cle] = {"texte": texte, "couleur": couleur, "a_qui": true, "debut": debut, "fin": _temps + duree, "image": image if image != null else _piece, "point": point}


func effacer_fixe(cle: String) -> void:
	_bulles_fixes.erase(cle)


func effacer_bulles() -> void:
	_bulles.clear()
	_bulles_fixes.clear()


## Le pion saute, et son numéro s’ouvre à ses pieds.
func donner_un_rang(id: String) -> void:
	rangs[id] = {"rang": rangs.size() + 1, "debut": _temps, "fin": INF}
	(plateau.pions[id] as Pion).rebondir()


func fermer_les_rangs() -> void:
	for r: Dictionary in rangs.values():
		r["fin"] = minf(r["fin"], _temps + Charte.FERMER_S)


func _process(delta: float) -> void:
	_temps += delta
	if plateau == null or not is_visible_in_tree():
		return
	for table: Dictionary in [_bulles, _bulles_fixes, rangs]:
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
			# compteur ou bulle : jamais abandonné ; plus loin, au bout de son trait, et au pire contre le bord de la zone
			var pris: Array[Rect2] = interdits.duplicate()
			pris.append_array(rangees.slice(i + 1))
			place = ZoneEcran.ranger([souhaits[i]] as Array[Rect2], pris, zone, ECART, zone.size.x)[0]
			if not place.has_area():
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
	_ranger_panneaux(camera, interdits, zone, delta)


## « Détour », « Route principale » : contre chaque flèche, avec les mots du téléphone. Un panneau ne couvre ni une flèche,
## ni le joueur qui choisit. Il garde son côté tant que la place y est libre, et glisse quand il en change : la caméra arrive encore.
func _ranger_panneaux(camera: Camera3D, interdits: Array[Rect2], zone: Rect2, delta: float) -> void:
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
		var haut: float = e.position.y - t.y - ECART
		var cotes: Dictionary = {
			"dessus": Vector2(c.x - t.x * 0.5, haut), "dessus_droite": Vector2(e.position.x, haut), "dessus_gauche": Vector2(e.end.x - t.x, haut),
			"droite": Vector2(e.end.x + ECART, c.y - t.y * 0.5), "gauche": Vector2(e.position.x - t.x - ECART, c.y - t.y * 0.5),
			"dessous": Vector2(c.x - t.x * 0.5, e.end.y + ECART),
		}
		# une flèche qui descend à l’écran a la place à côté d’elle ; les autres, au-dessus
		var sens: Vector2 = camera.unproject_position((f["point"] as Vector3) + (f["vers"] as Vector3) * 0.5) - c
		var devant: String = "droite" if sens.x >= 0.0 else "gauche"
		var derriere: String = "gauche" if sens.x >= 0.0 else "droite"
		var essais: Array[String] = ["dessus", "dessus_" + devant, devant, "dessous", derriere]
		if sens.y > absf(sens.x) * 0.4:
			essais = [devant, "dessous", derriere, "dessus"]
		var tenu: Dictionary = _panneaux_tenus.get(texte, {}) if delta >= 0.0 else {}
		if tenu.is_empty() or _temps - float(tenu["temps"]) > 0.1:    # il n’était pas là à l’image d’avant
			tenu = {}
		elif tenu["cote"] != "":
			essais.push_front(tenu["cote"])
		var place: Rect2 = Rect2()
		var cote: String = ""
		for essai: String in essais:
			var r: Rect2 = Rect2(cotes[essai], t)
			if zone.encloses(r) and not interdits.any(func(i: Rect2) -> bool: return i.intersects(r)):
				place = r
				cote = essai
				break
		if not place.has_area():
			place = _au_plus_pres(texte, e, t, interdits, zone)
		if place.has_area():
			interdits.append(place)
			if not tenu.is_empty():
				place.position = c + (tenu["ecart"] as Vector2).lerp(place.position - c, 1.0 - exp(-10.0 * delta))
			_panneaux_tenus[texte] = {"cote": cote, "ecart": place.position - c, "temps": _temps}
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
	return 14.0 + COTE_TELEPHONE + 6.0 + Charte.large(str(prix), _police, TAILLE_PSEUDO)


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


func _largeur_pseudo(pion: Pion) -> float:
	return _largeur(pion.pseudo, _police, TAILLE_PSEUDO) + (COTE_TELEPHONE + 8.0 if pion.en_orbite else 0.0)


func _largeur(texte: String, police: Font, taille: int) -> float:
	return ceilf(Charte.large(texte, police, taille)) + 2.0 * MARGE_TEXTE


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
		Vector2(_largeur_pseudo(pion), HAUTEUR_PSEUDO) if _nomme(id, pion) else Vector2.ZERO,
		Vector2(COTE_COMPTEUR, COTE_COMPTEUR) if pion.compteur_visible else Vector2.ZERO,
		Vector2(_largeur_bulle(id), HAUTEUR_BULLE) if _bulles.has(id) else Vector2.ZERO,
	]:
		if partie != Vector2.ZERO:
			t = Vector2(maxf(t.x, partie.x), t.y + partie.y + (ECART if t.y > 0.0 else 0.0))
	return t


func _largeur_bulle(id: String) -> float:
	return _largeur_texte_bulle(str((_bulles[id] as Dictionary)["texte"]))


func _largeur_texte_bulle(texte: String) -> float:
	return ceilf(Charte.large(texte, _police_chiffre, TAILLE_BULLE)) + COTE_IMAGE + 10.0 + 2.0 * MARGE_TEXTE


## Du bas vers le haut : pseudo, compteur, bulle.
func _decouper(id: String, pion: Pion, bloc: Rect2) -> Dictionary:
	var x: float = bloc.get_center().x
	var bas: float = bloc.end.y
	var res: Dictionary = {"bloc": bloc, "tete": point_tete(plateau.camera, pion)}
	if _nomme(id, pion):
		var l: float = _largeur_pseudo(pion)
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
		var pied: Vector2 = Vector2(r.get_center().x, r.end.y - 4.0)
		if pied.distance_to(tete) > DISTANCE_TRAIT:
			var pion: Pion = plateau.pions.get(id) as Pion
			if pion == null:    # joueur retiré depuis le dernier rangement
				continue
			draw_line(pied, tete, Charte.fond_joueur(pion.couleur) if p.has("rect") else Charte.PAPIER, 7.0, true)
	for f: Dictionary in panneaux:
		if bool(f["trait"]):
			draw_line(f["bout"], f["point"], Charte.PAPIER, 7.0, true)
	for f: Dictionary in panneaux:
		_dessiner_panneau(f)
	var ids: Array = places.keys()
	ids.reverse()    # le premier rangé (l’actif) est dessiné en dernier
	for id: String in ids:
		if plateau.pions.has(id):
			_dessiner(id, places[id])
	for b: Dictionary in _bulles_fixes.values():
		if b.has("rect") and (b["rect"] as Rect2).has_area():
			_dessiner_bulle(b, b["rect"])
	for id: String in rangs:
		if plateau.pions.has(id):
			_dessiner_le_rang(rangs[id], place_du_rang(plateau.pions[id]))


## Le nom d’une route, et ce qu’elle coûte.
func _dessiner_panneau(f: Dictionary) -> void:
	var r: Rect2 = f["rect"]
	var milieu: float = r.get_center().y - 1.0
	Charte.carte(self, r, Charte.PAPIER, Charte.TOUCHE, 4.0)
	Charte.ecrire(self, str(f["texte"]), Vector2(r.position.x + MARGE_TEXTE + 4.0, milieu), _police, TAILLE_PSEUDO)
	var prix: int = int(f["prix"])
	if prix > 0:
		var x: float = r.end.x - MARGE_TEXTE - 4.0
		Charte.ecrire(self, str(prix), Vector2(x, milieu), _police, TAILLE_PSEUDO, Charte.ENCRE, 1.0)
		x -= Charte.large(str(prix), _police, TAILLE_PSEUDO) + 6.0 + COTE_TELEPHONE
		draw_texture_rect(_piece, Rect2(x, milieu - COTE_TELEPHONE * 0.5, COTE_TELEPHONE, COTE_TELEPHONE), false)


func _dessiner(id: String, p: Dictionary) -> void:
	var pion: Pion = plateau.pions[id]
	if p.has("rect"):
		dessiner_nom(self, p["rect"], pion.pseudo, pion.couleur, pion.en_orbite, _police, TAILLE_PSEUDO)
	if p.has("compteur"):
		var c: Rect2 = p["compteur"]
		_compter(pion.compteur_valeur)
		Charte.pastille(self, c, Charte.PAPIER)
		_paupiere(c, Charte.ressort((_temps - _compte_depuis) / 0.36))
		Charte.ecrire(self, str(pion.compteur_valeur), c.get_center(), _police_chiffre, TAILLE_COMPTEUR, Charte.ENCRE, 0.5)
		draw_set_transform(Vector2.ZERO)
	if p.has("bulle") and _bulles.has(id):
		_dessiner_bulle(_bulles[id], p["bulle"])


## Le nom d’un joueur, à sa couleur ; déconnecté, un téléphone barré le suit. Le quai du lobby dessine les siens pareil.
static func dessiner_nom(ci: CanvasItem, r: Rect2, pseudo: String, couleur: Color, deconnecte: bool, police: Font, taille: int) -> void:
	var fond: Color = Charte.fond_joueur(couleur)
	Charte.pastille(ci, r, fond)
	Charte.ecrire(ci, pseudo, Vector2(r.position.x + MARGE_TEXTE, r.get_center().y), police, taille)
	if deconnecte:
		Charte.telephone_barre(ci, Rect2(r.end.x - MARGE_TEXTE - COTE_TELEPHONE + 4.0, r.get_center().y - COTE_TELEPHONE * 0.5, COTE_TELEPHONE, COTE_TELEPHONE), fond)


## Sous le socle du pion, devant lui.
func place_du_rang(pion: Pion) -> Rect2:
	var pied: Vector2 = plateau.camera.unproject_position(pion.global_position)
	var socle: float = _emprise(plateau.camera, pion.global_position, RAYON_CASE_M).size.y * 0.5
	return Rect2(pied + Vector2(-COTE_RANG * 0.5, socle * 0.62), Vector2(COTE_RANG, COTE_RANG))


func _dessiner_le_rang(r: Dictionary, place: Rect2) -> void:
	_paupiere(place, _ouverture(r))
	Charte.pastille(self, place, Charte.PAPIER)
	Charte.ecrire(self, str(r["rang"]), place.get_center(), _police_chiffre, TAILLE_RANG, Charte.ENCRE, 0.5)
	draw_set_transform(Vector2.ZERO)


## De 0 (fermé) à 1 : ce qui a un début et une fin s’ouvre avec ressort et se referme court.
func _ouverture(x: Dictionary) -> float:
	var reste: float = float(x["fin"]) - _temps
	return Charte.ressort((_temps - float(x["debut"])) / 0.42) if reste > Charte.FERMER_S else maxf(reste / Charte.FERMER_S, 0.02)


## Une case de moins : le nombre cligne.
func _compter(valeur: int) -> void:
	if valeur != _compte:
		_compte = valeur
		_compte_depuis = _temps


## Ce qui suit se dessine dans une paupière ouverte à `ouverte`.
func _paupiere(r: Rect2, ouverte: float) -> void:
	draw_set_transform(Vector2(0.0, r.get_center().y * (1.0 - ouverte)), 0.0, Vector2(1.0, ouverte))


func _dessiner_bulle(b: Dictionary, r: Rect2) -> void:
	_paupiere(r, _ouverture(b))
	Charte.pastille(self, r, Charte.PAPIER)
	var milieu: float = r.get_center().y
	draw_texture_rect(b["image"] as Texture2D, Rect2(r.position.x + MARGE_TEXTE - 6.0, milieu - COTE_IMAGE * 0.5, COTE_IMAGE, COTE_IMAGE), false)
	if b.get("a_qui", false):
		var c: Vector2 = Vector2(r.position.x + 12.0, r.position.y + 12.0)
		draw_circle(c, 17.0, Charte.PAPIER, true, -1.0, true)
		draw_circle(c, 12.0, Charte.fond_joueur(b["couleur"]), true, -1.0, true)
	var perte: bool = str(b["texte"]).begins_with("\u2212")
	Charte.ecrire(self, str(b["texte"]), Vector2(r.end.x - MARGE_TEXTE, milieu), _police_chiffre, TAILLE_BULLE, Charte.PERTE if perte else Charte.ENCRE, 1.0)
	draw_set_transform(Vector2.ZERO)
