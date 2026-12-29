class_name SceneFilants
extends SceneSpeciale
## La remise des Blinks filants, juste avant le podium et au même endroit : les marches sont vides, tout le monde attend sur la
## terrasse, dans l’ordre des joueurs. Aucun score, aucun rang : le classement reste secret jusqu’au podium.
## Un prix : son nom et sa raison, un projecteur qui passe sur chacun, un Blink qui hésite d’une tête à l’autre puis se pose,
## et les trois premiers avec leur valeur, pour que la table comprenne pourquoi.
##
## Tout est calculé d’après l’heure (`regler`), rien ne s’enchaîne : la scène peut s’ouvrir au milieu, se mettre en pause ou se
## recaler. Seuls le bond du gagnant, ses étincelles et les sons partent au passage de leur instant.

const PION: String = "res://scenes/pion/Pion.tscn"
const FOV: float = 40.0
const PLONGEE: float = 6.0
## Rangée devant les pastilles du podium, sur la terrasse.
const PIEDS: float = -1.70
const PROFONDEUR: float = 4.6
const LARGEUR: float = 13.4
const PAS_MAX: float = 3.0
## Point visé et distance : la rangée prend toute la largeur sûre, en bas de l’image.
const REGARD: Vector3 = Vector3(0, 1.33, PROFONDEUR)
const DISTANCE: float = 13.4
const ECHELLE_OEIL: float = 0.75
## Entre la tête et le Blink posé, puis quand il plane.
const AIR: float = 0.10
const PLANE: float = 0.85
const OMBRE: float = Projecteur.OMBRE
## Le « pop » de `blink_filant` arrive une seconde après le début du son (mesuré).
const SON_AVANCE: float = 1.0

## {categorie, libelle, regle, gagnants: indices dans `rangee`, top: [{pseudo, couleur, valeur, rang, gagne}]}.
var prix: Array[Dictionary] = []
## Dans l’ordre des joueurs : {id, pseudo, couleur, pion, x, tete}.
var rangee: Array[Dictionary] = []
## Catégorie -> pourquoi ce joueur gagne (`EtatPublic` ne la porte pas, elle vient de l’événement) : se remplit même scène ouverte.
var phrases: Dictionary = {}
var tirage: bool = false
var figee: bool = false
var temps: float = 0.0
var echelle: float = 1.0

var _avant: float = 0.0
var _racine: Node3D
var _camera: Camera3D
var _yeux: Array[Node3D] = []
var _marque: Node3D
var _projecteur: Projecteur
var _textes: FilantsTextes
var _enchaine: bool = false


## `resultat` : `EtatPublic.fin`. `reste` : secondes avant la fin de la phase, négatif si on ne le sait pas.
func ouvrir(p: Plateau, resultat: Dictionary, reste: float = -1.0, en_pause: bool = false) -> void:
	plateau = p
	tirage = bool(resultat.get("tirage", false))
	_racine = Node3D.new()
	_racine.position = ScenePodium.LIEU
	add_child(_racine)
	_racine.add_child(OutilsMesh.modele(ScenePodium.MODELE))
	rangee = lire_joueurs(resultat, plateau.joueurs)
	prix = lire_prix(resultat, rangee)
	_aligner()
	var yeux: int = 1
	for x: Dictionary in prix:
		yeux = maxi(yeux, (x["gagnants"] as Array).size())
	for i: int in range(yeux if not prix.is_empty() else 0):
		var oeil: Node3D = OutilsMesh.modele(ScenePodium.MODELE_OEIL)
		oeil.visible = false
		_racine.add_child(oeil)
		_yeux.append(oeil)
	_camera = Camera3D.new()
	_camera.fov = FOV
	_camera.add_to_group(Pion.CAMERA_A_PART)
	_camera.transform = cadrage()
	_racine.add_child(_camera)
	_camera.make_current()
	_marque = Node3D.new()
	_racine.add_child(_marque)
	_textes = FilantsTextes.new()
	_textes.scene = self
	plateau.interface.masquer_jeu(true)
	plateau.interface.ajouter(_textes)
	_projecteur = Projecteur.poser(plateau, _marque, 1.1 * echelle + 0.25, 0.8 * echelle, _camera)
	_projecteur.rayons_au_dessus()
	figee = en_pause
	temps = maxf(duree() - reste, 0.0) if reste >= 0.0 else 0.0
	_avant = temps
	if temps < 0.6:
		Sons.jouer("transition")
	regler(temps)


func duree() -> float:
	return FilantsTemps.duree(prix.size(), tirage)


## À chaque état reçu : l’heure du serveur fait foi. Un petit écart ne se corrige pas, il ferait un à-coup.
func actualiser(reste: float, en_pause: bool) -> void:
	figee = en_pause
	if reste < 0.0:
		return
	var voulu: float = maxf(duree() - reste, 0.0)
	if absf(voulu - temps) > 0.4:
		temps = voulu
		_avant = voulu


## `vers_podium` : le podium est déjà ouvert au même endroit, il garde l’affichage de jeu caché et sa caméra.
func fermer(vers_podium: bool = false) -> void:
	_enchaine = vers_podium
	queue_free()


# ---------------------------------------------------------------- lecture du résultat

## Les joueurs classés, dans l’ordre de la partie : l’ordre du classement vendrait la mèche.
static func lire_joueurs(resultat: Dictionary, joueurs: Array) -> Array[Dictionary]:
	var classes: Array[String] = []
	var liste: Variant = resultat.get("classement", [])
	if typeof(liste) == TYPE_ARRAY:
		for c: Variant in liste:
			if typeof(c) == TYPE_DICTIONARY:
				classes.append(str((c as Dictionary).get("joueurId", "")))
	var res: Array[Dictionary] = []
	for j: Dictionary in joueurs:
		if classes.is_empty() or str(j["id"]) in classes:
			res.append({"id": str(j["id"]), "pseudo": str(j["pseudo"]), "astre": str(j["astre"]), "couleur": j["couleur"]})
	return res


static func lire_prix(resultat: Dictionary, joueurs: Array[Dictionary]) -> Array[Dictionary]:
	var res: Array[Dictionary] = []
	var liste: Variant = resultat.get("blinksFilants", [])
	if typeof(liste) != TYPE_ARRAY:
		return res
	for b: Variant in liste:
		if typeof(b) != TYPE_DICTIONARY:
			continue
		var bd: Dictionary = b
		var categorie: String = str(bd.get("categorie", ""))
		var gagnants: Array[int] = []
		var ids: Variant = bd.get("gagnants", [])
		if typeof(ids) == TYPE_ARRAY:
			for id: Variant in ids:
				var k: int = _rang_de(joueurs, str(id))
				if k >= 0 and k not in gagnants:
					gagnants.append(k)
		var top: Array[Dictionary] = []
		var premiers: Variant = bd.get("top", [])
		if typeof(premiers) == TYPE_ARRAY:
			for x: Variant in premiers:
				if typeof(x) != TYPE_DICTIONARY:
					continue
				var k: int = _rang_de(joueurs, str((x as Dictionary).get("joueurId", "")))
				if k < 0:
					continue
				var v: float = float((x as Dictionary).get("valeur", 0.0))
				var egal: bool = not top.is_empty() and is_equal_approx(float(top[-1]["brut"]), v)
				top.append({"pseudo": joueurs[k]["pseudo"], "couleur": joueurs[k]["couleur"], "brut": v, "valeur": RecitFilants.valeur(categorie, v),
					"rang": top[-1]["rang"] if egal else top.size() + 1, "gagne": k in gagnants})
		var regle: Variant = bd.get("statistique", "")
		res.append({"categorie": categorie, "libelle": str(bd.get("libelle", "")), "regle": str(regle) if regle != null else "", "gagnants": gagnants, "top": top})
	return res


static func _rang_de(joueurs: Array[Dictionary], id: String) -> int:
	for i: int in range(joueurs.size()):
		if joueurs[i]["id"] == id:
			return i
	return -1


## Pourquoi ce prix va à ce joueur : la phrase du serveur ; sinon (télé rechargée au milieu) celle qu’on déduit des trois premiers.
func pourquoi(index: int) -> String:
	var x: Dictionary = prix[index]
	var dite: String = str(phrases.get(x["categorie"], ""))
	if dite != "" or (x["gagnants"] as Array).size() != 1:
		return dite
	var devant: Array[String] = []
	for l: Dictionary in x["top"]:
		if bool(l["gagne"]):
			return RecitFilants.pourquoi(str(l["pseudo"]), str(x["libelle"]), devant)
		devant.append(str(l["pseudo"]))
	return ""


# ---------------------------------------------------------------- mise en place

static func pas_pour(n: int) -> float:
	return minf(LARGEUR / maxi(n - 1, 1), PAS_MAX)


static func echelle_pour(n: int) -> float:
	return minf(pas_pour(n) * 0.47, 1.25)


static func cadrage() -> Transform3D:
	var base: Basis = Basis(Vector3.RIGHT, deg_to_rad(-PLONGEE))
	return Transform3D(base, REGARD + base.z * DISTANCE)


func _aligner() -> void:
	var n: int = rangee.size()
	echelle = echelle_pour(n)
	for i: int in range(n):
		var l: Dictionary = rangee[i]
		var x: float = (i - (n - 1) * 0.5) * pas_pour(n)
		var pion: Pion = (load(PION) as PackedScene).instantiate() as Pion
		_racine.add_child(pion)
		pion.configurer(l["astre"], l["couleur"])
		pion.regler_echelle(echelle)
		pion.position = Vector3(x, PIEDS, PROFONDEUR)
		pion.rotation = Vector3(deg_to_rad(ScenePodium.PENCHE), deg_to_rad(-clampf(x * 2.0, -12.0, 12.0)), 0)
		pion.fige = true
		l["pion"] = pion
		l["x"] = x
		var haut: float = OutilsMesh.boite_modele("res://assets/modeles/pion_%s.glb" % l["astre"]).end.y * echelle
		# il se penche vers le salon : sa tête est un peu plus bas et un peu plus près
		l["tete"] = Vector3(x, PIEDS + haut * cos(deg_to_rad(ScenePodium.PENCHE)), PROFONDEUR + haut * sin(deg_to_rad(ScenePodium.PENCHE)))


# ---------------------------------------------------------------- la scène à un instant donné

func _process(delta: float) -> void:
	if _racine == null:
		return
	# le changement de phase rend la main à la caméra du plateau : la scène la reprend tant qu’elle est ouverte
	if not _enchaine and not _camera.current and not plateau.quai.visible:
		_camera.make_current()
	if not figee:
		temps += delta
	regler(temps)
	_au_passage(_avant, temps)
	_avant = temps


func regler(t: float) -> void:
	var e: Dictionary = FilantsTemps.etape(t, prix.size(), tirage)
	var dans: float = e["dans"]
	var ombre: float = 0.0
	var rayons: float = 0.0
	_marque.position = Vector3(_balayage(dans), PIEDS, PROFONDEUR)
	_projecteur.rayon_m = 1.1 * echelle + 0.25
	_projecteur.hauteur = 0.8 * echelle
	for oeil: Node3D in _yeux:
		oeil.visible = false
	match str(e["moment"]):
		"tirage":
			ombre = OMBRE * (smoothstep(0.0, 0.6, dans) if prix.is_empty() else 1.0)
		"prix":
			ombre = OMBRE * (smoothstep(0.0, 0.6, dans) if int(e["index"]) == 0 else 1.0)
			var gagnants: Array = prix[e["index"]]["gagnants"]
			_voler(int(e["index"]), dans, t)
			if gagnants.size() > 1:    # le cercle ne peut pas les prendre tous : la lumière revient
				ombre = lerpf(ombre, 0.0, smoothstep(FilantsTemps.VOL, FilantsTemps.VOL + 0.8, dans) * (1.0 - smoothstep(FilantsTemps.RANGE, FilantsTemps.RANGE + 0.6, dans)))
			elif dans >= FilantsTemps.VOL and not _yeux.is_empty():
				_eclairer_le_blink(smoothstep(FilantsTemps.VOL, FilantsTemps.VOL + 1.0, dans) * (1.0 - smoothstep(FilantsTemps.RANGE, FilantsTemps.RANGE + 0.6, dans)))
				if gagnants.is_empty():
					ombre *= 1.0 - smoothstep(FilantsTemps.GAGNANT - 0.6, FilantsTemps.GAGNANT, dans)
				else:
					rayons = 0.9 * smoothstep(FilantsTemps.GAGNANT, FilantsTemps.GAGNANT + 0.4, dans) * (1.0 - smoothstep(FilantsTemps.RANGE - 0.3, FilantsTemps.RANGE + 0.3, dans))
	_projecteur.regler(ombre, rayons)
	_projecteur._suivre()    # tout de suite : sinon le cercle a une image de retard sur le Blink
	_textes.regler(e, t)


## Le cercle suit le Blink et prend aussi le joueur qu’il survole : on voit qui il regarde. `part` : de 0 (balayage) à 1.
func _eclairer_le_blink(part: float) -> void:
	var oeil: Vector3 = _yeux[0].position
	var haut: float = clampf(oeil.y - PIEDS + 0.55, 0.0, 1.9 * echelle + PLANE + 1.0)
	_marque.position.x = lerpf(_marque.position.x, oeil.x, part)
	_projecteur.hauteur = lerpf(_projecteur.hauteur, haut * 0.5, part)
	_projecteur.rayon_m = lerpf(_projecteur.rayon_m, haut * 0.5 + 0.3, part)


## Le projecteur va et vient d’un bout à l’autre de la rangée, en trois secondes ; il part de la gauche et y revient.
func _balayage(dans: float) -> float:
	return -(rangee.size() - 1) * 0.5 * pas_pour(rangee.size()) * cos(PI * dans / 3.0)


## Place les Blinks du prix `index`. Un seul gagnant : le Blink hésite au-dessus de deux autres têtes avant de choisir.
func _voler(index: int, dans: float, t: float) -> void:
	var gagnants: Array = prix[index]["gagnants"]
	if gagnants.size() <= 1:
		if dans < FilantsTemps.VOL or _yeux.is_empty() or rangee.is_empty():
			return
		var g: int = gagnants[0] if not gagnants.is_empty() else -1
		_yeux[0].visible = g >= 0 or dans < FilantsTemps.GAGNANT + 0.6
		_poser_oeil(_yeux[0], g, _en_vol(index, g, dans), dans, t)
		return
	var arrivees: Array[float] = FilantsTemps.arrivees(gagnants.size())
	for k: int in range(gagnants.size()):
		var debut: float = arrivees[k] - 1.4
		if dans < debut:
			continue
		var tete: Vector3 = rangee[gagnants[k]]["tete"]
		var part: float = clampf((dans - debut) / 1.4, 0.0, 1.0)
		var doux: float = 1.0 - pow(1.0 - part, 3.0)
		_yeux[k].visible = true
		_poser_oeil(_yeux[k], gagnants[k], (tete + Vector3(-5.0, 7.5, 0)).lerp(tete + Vector3(0, AIR, 0), doux), dans, t + k * 0.7)


func _poser_oeil(oeil: Node3D, gagnant: int, ou: Vector3, dans: float, t: float) -> void:
	var taille: float = ECHELLE_OEIL
	if gagnant >= 0:
		ou.y += (rangee[gagnant]["pion"] as Pion)._corps.position.y * echelle    # posé sur sa tête, il saute avec lui
		var fin: float = smoothstep(FilantsTemps.RANGE, FilantsTemps.RANGE + 0.6, dans)    # puis il le range : on sait où il va
		ou.y -= 0.7 * fin
		taille *= 1.0 - fin
	oeil.position = ou + Vector3(0, 0.05 * sin(t * 1.9), 0)
	oeil.rotation.y = 0.35 * sin(t * 0.9)
	oeil.scale = Vector3.ONE * maxf(taille, 0.001)


## Trajet du Blink seul : il arrive de la gauche, plane au-dessus de deux joueurs, puis du gagnant, et se pose. Sans gagnant
## (`g` négatif), il repart comme il est venu.
func _en_vol(index: int, g: int, dans: float) -> Vector3:
	var haut: Vector3 = Vector3(0, AIR + PLANE, 0)
	var e: Array[int] = escales(rangee.size(), index, g)
	var entree: Vector3 = Vector3(-LARGEUR * 0.5 - 4.5, PIEDS + 5.0, PROFONDEUR)
	var sortie: Vector3 = Vector3(LARGEUR * 0.5 + 4.5, PIEDS + 6.0, PROFONDEUR)
	var but: Vector3 = (rangee[g]["tete"] as Vector3) if g >= 0 else sortie
	var points: Array[Vector3] = [entree, (rangee[e[0]]["tete"] as Vector3) + haut, (rangee[e[1]]["tete"] as Vector3) + haut, but + (haut if g >= 0 else Vector3.ZERO)]
	var u: float = dans - FilantsTemps.VOL
	# départ et arrivée de chaque trajet : le même temps d’arrêt partout, rien ne trahit le gagnant
	var trajets: Array[Array] = [[0.0, 1.3], [1.7, 2.7], [3.1, 4.2]]
	var ou: Vector3 = points[0]
	for i: int in range(trajets.size()):
		if u >= float(trajets[i][0]):
			var k: float = smoothstep(float(trajets[i][0]), float(trajets[i][1]), u)
			ou = points[i].lerp(points[i + 1], k) + Vector3(0, 0.6 * sin(PI * k), 0)
	if g >= 0 and u > 4.6:
		ou = ou.lerp(but + Vector3(0, AIR, 0), smoothstep(4.6, FilantsTemps.GAGNANT - FilantsTemps.VOL, u))
	return ou


## Deux joueurs survolés avant le gagnant, toujours les mêmes pour un prix donné. À deux joueurs, il fait l’aller et retour.
static func escales(n: int, index: int, gagnant: int) -> Array[int]:
	var autres: Array[int] = []
	for i: int in range(n):
		if i != gagnant:
			autres.append(i)
	if autres.is_empty():
		return [0, 0]
	var a: int = autres[(index * 3 + n - 2) % autres.size()]
	var b: int = autres[(index * 5 + 1) % autres.size()]
	if a == b:
		b = autres[(autres.find(a) + 1) % autres.size()] if autres.size() > 1 else gagnant
	return [a, maxi(b, 0)]


# ---------------------------------------------------------------- ce qui part au passage

func _au_passage(avant: float, apres: float) -> void:
	if apres <= avant or apres - avant > 0.6 or figee:
		return
	for i: int in range(prix.size()):
		var debut: float = FilantsTemps.INTRO + i * FilantsTemps.PAR_PRIX
		if avant < debut and apres >= debut:
			Sons.jouer("transition")
		var gagnants: Array = prix[i]["gagnants"]
		var arrivees: Array[float] = FilantsTemps.arrivees(gagnants.size())
		for k: int in range(gagnants.size()):
			var pose: float = debut + arrivees[k]
			# à plusieurs, seuls le premier et le dernier sonnent
			if (k == 0 or k == gagnants.size() - 1) and avant < pose - SON_AVANCE and apres >= pose - SON_AVANCE:
				Sons.jouer("blink_filant")
			if avant < pose and apres >= pose:
				var l: Dictionary = rangee[gagnants[k]]
				EffetEtincelles.jaillir(_racine, (l["tete"] as Vector3) + Vector3(0, 0.2, 0.3), l["couleur"], 30 if gagnants.size() == 1 else 12)
				(l["pion"] as Pion).feter(1)


## Quoi qu’il arrive (nouvelle partie, plateau reconstruit), le jeu retrouve sa caméra et son affichage.
func _exit_tree() -> void:
	if is_instance_valid(_textes):
		_textes.queue_free()
	if is_instance_valid(_projecteur):
		_projecteur.queue_free()
	if _enchaine or plateau == null or not is_instance_valid(plateau) or not plateau.is_inside_tree():
		return
	if plateau.interface != null and is_instance_valid(plateau.interface):
		plateau.interface.masquer_jeu(false)
	if _camera != null and _camera.current and plateau.camera != null and plateau.camera.is_inside_tree():
		plateau.camera.make_current()
