class_name ScenePomme
extends SceneSpeciale
## « Tout pour ma pomme », jouée par Godot : un coffre de pièces en chocolat, une cloche devant chacun, et à la révélation une
## petite assiette ou une main à ressort. Même table, mêmes convives et même guinguette que la roulette à tartes.
##
## Une vue du serveur (`VueTelePomme`) est un petit film de `dureeMs`, réglé d’après l’heure (`_regler`) : la scène s’ouvre au
## bon endroit si la télé est rechargée, et se met en pause sans se perdre. Seuls les sons et les bonds partent au passage de
## leur instant (`_passe`), jamais deux fois.
##
## Secret : avant qu’une cloche se lève, rien ici ne dépend du choix de son joueur, même si la vue `revelation` les contient
## tous. Les pas encore dévoilés ont tous la même tête, le même regard et la même cloche.

const ID: String = "tout-pour-ma-pomme"
const LIEU: Vector3 = Vector3(0, 1200, 0)
const GROUPE: StringName = &"pomme"
const ECART_TOLERE: float = 0.4
const OMBRE: float = 0.30
const OMBRE_CLOCHE: float = 0.52
const PIECES: int = 18
const CHOCOLAT: Array[float] = [1.75, 1.45, 1.30]       # grossissement des traces, de la première à la troisième rafle

var convives: Array[Convive] = []      # dans l’ordre du cercle, le même toute la partie
var coffre: CoffrePomme
var vue: Dictionary = {}
var etape: String = "intro"
var mode: String = ""
var coup: int = -1
var t: float = 0.0
var duree: float = 0.0
var figee: bool = false
var focus: float = 0.0                 # pour les textes : 0 toute la table, 1 seulement `concernes`
var arrivee: float = 1.0        # 0 à 1 : la caméra est posée devant celui dont on parle ; sa plaque attend qu’elle y soit
var concernes: Array[String] = []
var mains: Array[Dictionary] = []      # {id, a, choix, choisi, gain}, dans l’ordre des cloches

var _racine: Node3D
var _lieu: LieuRoulette
var _camera: Camera3D
var _marque: Node3D
var _projecteur: Projecteur
var _textes: TextesPomme
var _volet: StationVolet
var _bras: Dictionary = {}             # id -> BrasPomme
var _pieces: Array[Node3D] = []
var _joueurs: Dictionary = {}
var _choisi: Array = []
var _avant: float = 0.0
var _t_scene: float = 0.0
var _image_a: int = 0            # heure de l’image d’avant (ms)
var _prepares: int = 0
var _camera_depart: Transform3D
var _centre: Vector3             # ce que le projecteur éclaire, dans quel rayon, et ce qu’il laisse dans l’ombre
var _rayon: float = 0.0
var _ombre: float = OMBRE
var _fondu: float = 0.0
var _ferme: bool = false
var _dedans: bool = false


# ---------------------------------------------------------------- ouvrir, fermer

## Message `miniJeu` de la page : ouvre, met à jour ou ferme la scène.
static func recevoir(p: Plateau, donnees: Dictionary) -> void:
	var scene: ScenePomme = en_cours(p.get_tree())
	if donnees.get("id") == null or str(donnees["id"]) != ID:
		if scene != null:
			scene.fermer()
		return
	var v: Variant = donnees.get("vue")
	if typeof(v) != TYPE_DICTIONARY:
		return
	if scene == null:
		scene = ScenePomme.new()
		p.add_child(scene)
		scene.ouvrir(p, v, float(donnees.get("maintenant", 0.0)), bool(donnees.get("pause", false)))
	else:
		scene.actualiser(v, float(donnees.get("maintenant", 0.0)), bool(donnees.get("pause", false)))


static func en_cours(arbre: SceneTree) -> ScenePomme:
	for n: Node in arbre.get_nodes_in_group(GROUPE):
		return n as ScenePomme
	return null


func ouvrir(p: Plateau, premiere: Dictionary, maintenant: float = 0.0, pause: bool = false) -> void:
	plateau = p
	add_to_group(GROUPE)
	_racine = Node3D.new()
	_racine.position = LIEU
	add_child(_racine)
	_camera = Camera3D.new()
	_camera.fov = RegieRoulette.FOV
	_camera.add_to_group(Pion.CAMERA_A_PART)
	_racine.add_child(_camera)
	_marque = Node3D.new()
	_racine.add_child(_marque)
	_textes = TextesPomme.new()
	_textes.pomme = self
	_projecteur = Projecteur.poser(plateau, _marque, 7.0, 0.0, _camera)
	plateau.interface.ajouter_au_mini_jeu(_projecteur)
	plateau.interface.ajouter_au_mini_jeu(_textes)
	_volet = StationVolet.new()
	plateau.interface.ajouter_au_mini_jeu(_volet)
	_textes.modulate.a = 0.0
	actualiser(premiere, maintenant, pause)
	_camera.transform = _cadre_large()
	_volet.passer(_entrer)
	_annoncer_pret()


## La page garde son écran de secours tant que la scène n’est pas dessinée.
func _annoncer_pret() -> void:
	while is_inside_tree() and not _dedans:
		await get_tree().process_frame
	if not is_inside_tree():
		return
	if DisplayServer.get_name() != "headless":
		await RenderingServer.frame_post_draw
	if is_inside_tree() and not _ferme:
		print("[pomme] scène prête")
		Pont.envoyer("miniJeuPret", {"id": ID})


func _entrer() -> void:
	if _ferme:
		return
	_dedans = true
	_camera.make_current()
	plateau.interface.montrer_mini_jeu(true)
	create_tween().tween_property(_textes, "modulate:a", 1.0, 0.3).set_delay(0.2)


func fermer() -> void:
	if _ferme:
		return
	_ferme = true
	remove_from_group(GROUPE)
	if plateau.interface != null and is_instance_valid(plateau.interface):
		plateau.interface.couper_les_annonces(false)
	if _volet == null or not _volet.is_inside_tree():
		queue_free()
		return
	_volet.passer(_sortir, queue_free)


func _sortir() -> void:
	_rendre_le_plateau()
	_racine.visible = false
	_textes.visible = false
	if is_instance_valid(_projecteur):
		_projecteur.visible = false


func _exit_tree() -> void:
	_rendre_le_plateau()
	for c: Control in [_textes, _volet, _projecteur]:
		if is_instance_valid(c):
			c.queue_free()
	ModelesRoulette.oublier()
	EffetsRoulette.oublier()
	RegiePomme.oublier()
	print("[pomme] scène rendue")


func _rendre_le_plateau() -> void:
	if not _dedans:
		return
	_dedans = false
	if plateau == null or not is_instance_valid(plateau) or not plateau.is_inside_tree():
		return
	Sons.tension(false)
	if plateau.interface != null and is_instance_valid(plateau.interface):
		plateau.interface.montrer_mini_jeu(false)
	if _camera != null and _camera.current and plateau.camera != null and plateau.camera.is_inside_tree():
		plateau.camera.make_current()


# ---------------------------------------------------------------- les vues du serveur

func actualiser(v: Dictionary, maintenant: float = 0.0, pause: bool = false) -> void:
	figee = pause
	var e: String = str(v.get("etape", "intro"))
	var m: String = str(v.get("mode", ""))
	var c: int = int(v.get("coup", 0))
	var d: float = maxf(float(v.get("dureeMs", 0.0)) / 1000.0, 0.0)
	var ecoule: float = 0.0
	if v.get("finA") != null and maintenant > 0.0 and d > 0.0:
		ecoule = clampf(d - (float(v["finA"]) - maintenant) / 1000.0, 0.0, d)
	var liste: Variant = v.get("joueurs")
	if typeof(liste) == TYPE_ARRAY:
		_joueurs = {}
		for j: Variant in liste:
			_joueurs[str(dico(j).get("joueurId", ""))] = dico(j)
		if convives.is_empty():
			_attabler(liste)
	# l’essai et la vraie partie commencent tous deux par l’annonce n° 1 : ce n’est pas le même coffre
	var meme: bool = not vue.is_empty() and e == etape and m == mode and c == coup and bool(v.get("entrainement", false)) == bool(vue.get("entrainement", false))
	vue = v
	_suivre_les_telephones(meme)
	if meme:
		if d > 0.0:
			if absf(ecoule - t) > ECART_TOLERE:
				t = ecoule
				_avant = ecoule
			duree = t + d - ecoule    # tout le monde a choisi : la fin s’est rapprochée
		return
	etape = e
	mode = m
	coup = c
	var en_retard: bool = ecoule > 0.6
	t = ecoule if en_retard else 0.0
	_avant = t
	duree = d if en_retard else maxf(d - ecoule, 0.1)
	_commencer(en_retard, duree / d if d > 0.0 else 1.0)


static func dico(v: Variant) -> Dictionary:
	return v if typeof(v) == TYPE_DICTIONARY else {}


## Qui vient de choisir, jamais quoi : le pion sautille, toujours pareil.
func _suivre_les_telephones(meme: bool) -> void:
	var choisi: Array = vue.get("ontChoisi", [])
	if meme:
		for c: Convive in convives:
			if choisi.has(c.id) and not _choisi.has(c.id):
				c.pion.rebondir()
				Sons.jouer("clic")
	_choisi = choisi.duplicate()


func _attabler(liste: Array) -> void:
	var connus: Array = []
	for j: Variant in liste:
		var trouve: Dictionary = plateau.joueur(str(dico(j).get("joueurId", "")))
		if not trouve.is_empty():
			connus.append(trouve)
	if connus.is_empty():
		return
	_lieu = LieuRoulette.new()
	_racine.add_child(_lieu)
	_lieu.construire(connus)
	var n: int = connus.size()
	var plateau_tournant: Node3D = ModelesPomme.plateau_tournant()
	plateau_tournant.position = Vector3(0, RegieRoulette.HAUT_TABLE - 0.05, 0)
	plateau_tournant.scale = Vector3(RegieRoulette.largeur(n), 1.0, RegieRoulette.largeur(n))
	_racine.add_child(plateau_tournant)
	coffre = CoffrePomme.new()
	coffre.position = RegiePomme.COFFRE
	_racine.add_child(coffre)
	for i: int in range(n):
		var c: Convive = Convive.new()
		_racine.add_child(c)
		c.asseoir(connus[i], i, n)
		_au_chocolat(c)
		convives.append(c)
		var b: BrasPomme = BrasPomme.new()
		b.position = RegiePomme.place_cloche(i, n)
		b.echappe = RegiePomme.echappee(i, n)
		_racine.add_child(b)
		b.preparer(connus[i]["couleur"])
		b.cacher()
		_bras[c.id] = b
	for k: int in range(PIECES):
		var p: Node3D = ModelesPomme.piece("piece")
		p.visible = false
		_racine.add_child(p)
		_pieces.append(p)


## Les traces de crème de la roulette deviennent du chocolat autour de la bouche.
func _au_chocolat(c: Convive) -> void:
	for ancienne: Node in c._traces.get_children():
		c._traces.remove_child(ancienne)
		ancienne.free()
	for k: int in range(3):
		var trace: Node3D = ModelesPomme.piece("chocolat_%d" % (k + 1))
		trace.visible = false
		# plus gros que le modèle, autour de la bouche : il dit de loin qui a déjà raflé
		var g: float = CHOCOLAT[k]
		trace.scale = Vector3(g, g, 1.12)
		trace.position.y = (0.38 if k < 2 else 0.50) * (g - 1.0)
		c._traces.add_child(trace)


func convive(id: Variant) -> Convive:
	for c: Convive in convives:
		if id != null and c.id == str(id):
			return c
	return null


func manche() -> Dictionary:
	return dico(vue.get("manche"))


func verdict() -> Dictionary:
	return dico(vue.get("verdict"))


## Pièces annoncées dans le coffre de cette manche.
func montant() -> int:
	return int(vue.get("coffre", 0))


func main_de(id: String) -> Dictionary:
	for m: Dictionary in mains:
		if m["id"] == id:
			return m
	return {}


## Sa cloche est-elle levée, en ce moment ? Tout ce qui parle d’un choix passe par ici.
func est_leve(id: String) -> bool:
	var m: Dictionary = main_de(id)
	return not m.is_empty() and (mode == "bilan" or mode == "revelation" and t >= float(m["a"]))


func a_choisi(id: String) -> bool:
	return mode == "choix" and _choisi.has(id)


## Tout le monde a choisi : le compte à rebours n’a plus rien à dire.
func choix_ferme() -> bool:
	return mode == "choix" and _choisi.size() >= int(vue.get("attendus", 99))


## Quand le coffre s’ouvre et que les pièces volent, dans le bilan : après le choc, si les mains se cognent.
func depart_des_pieces() -> float:
	return RegiePomme.REPONSE + (RegiePomme.CHOC if _se_cognent() else 0.0)


func _se_cognent() -> bool:
	return str(verdict().get("issue", "")) in ["voleurs", "personne"]


## Pièces à afficher : celles d’avant tant que les pièces volent, puis le compte change.
func pieces_de(id: String) -> int:
	var total: int = int(dico(_joueurs.get(id)).get("pieces", 0))
	if mode != "bilan":
		return total
	var x: float = smoothstep(0.0, RegiePomme.MONTEE, t - depart_des_pieces() - RegiePomme.COMPTES)
	return total - int(round(float(gain_de(id)) * (1.0 - x)))


func gain_de(id: String) -> int:
	return int(main_de(id).get("gain", 0))


## Le chocolat autour de la bouche attend que le coffre ait répondu.
func rafles_de(id: String) -> int:
	var r: int = int(dico(_joueurs.get(id)).get("rafles", 0))
	return r - 1 if mode == "bilan" and t < RegiePomme.REPONSE + 0.3 and main_de(id).get("choix") == "rafle" else r


## La phrase du serveur. À la révélation, elle s’efface devant la première cloche ; au bilan, elle attend le verdict.
func phrase() -> String:
	if mode == "revelation" and (mains.is_empty() or t > float(mains[0]["a"]) - 0.2) or mode == "bilan" and t < RegiePomme.REPONSE:
		return ""
	return str(vue.get("phrase", ""))


# ---------------------------------------------------------------- début d’une vue

func _commencer(en_retard: bool, vitesse: float) -> void:
	_camera_depart = _camera.transform
	_fondu = 0.0 if en_retard or not _dedans else 0.45
	mains.clear()
	if convives.is_empty():
		return
	for x: Variant in verdict().get("mains", []):
		var m: Dictionary = dico(x)
		mains.append({"id": str(m.get("joueurId", "")), "a": float(m.get("leveeMs", 0.0)) / 1000.0 * vitesse, "choix": str(m.get("choix", "")),
			"choisi": bool(m.get("aChoisi", true)), "gain": int(m.get("gain", 0))})
	coffre.position = RegiePomme.COFFRE
	coffre.visible = true
	coffre.plein = CoffrePomme.tas_pour(montant())
	for p: Node3D in _pieces:
		p.visible = false
	for c: Convive in convives:
		c.regler_creme(rafles_de(c.id))
		c.pion.attente(mode == "choix" and not en_retard)
		if not (mode in ["choix", "revelation", "bilan"]):
			(_bras[c.id] as BrasPomme).cacher()
	if etape == "jeu":
		Sons.musique("musique_plateau")
		Sons.tension(mode in ["choix", "revelation"])
	else:
		Sons.tension(false)
	if not en_retard and mode == "choix":
		Sons.jouer("notification")


# ---------------------------------------------------------------- à chaque image

func _process(delta_moteur: float) -> void:
	var delta: float = RegieRoulette.temps_reel(delta_moteur, _image_a)
	_image_a = Time.get_ticks_msec()
	if _racine == null or _ferme and not _dedans:
		return
	_t_scene += delta
	if _dedans and not _ferme and not _camera.current and not plateau.quai.visible:
		_camera.make_current()
	if not convives.is_empty():
		if not figee:
			t += delta
		_regler()
		coffre.regler(delta)
		_avant = t
	_textes.queue_redraw()


## Vrai une seule fois : quand le temps vient de franchir cet instant.
func _passe(instant: float) -> bool:
	return _avant < instant and t >= instant


func _cadre_large(approche: float = 0.0) -> Transform3D:
	var c: Transform3D = RegieRoulette.ensemble(convives.size(), approche)
	c.origin += Vector3(0.22 * sin(_t_scene * 0.23), 0.10 * sin(_t_scene * 0.31), 0)
	return c


func _regler() -> void:
	focus = 0.0
	arrivee = 1.0
	concernes = []
	var n: int = convives.size()
	_centre = Vector3(0, 1.2, -0.6)
	_rayon = RegieRoulette.RAYON_TABLE * RegieRoulette.largeur(n) + 3.4
	_ombre = OMBRE
	for c: Convive in convives:
		for h: String in Convive.HUMEURS:
			c.set(h, 0.0)
		c.regard = coffre
		c.regler_creme(rafles_de(c.id))
	coffre.ouverture = 0.0
	coffre.tremble = 0.0
	coffre.ecrase = 0.0
	coffre.regard = Vector3.INF
	coffre.rotation.y = 0.16 * sin(_t_scene * 0.8)    # il fait face au salon et tourne un peu la tête
	var cadre: Transform3D = _cadre_large()
	match mode:
		"annonce": cadre = _regler_annonce()
		"choix": cadre = _regler_choix()
		"revelation": cadre = _regler_revelation()
		"bilan": cadre = _regler_bilan()
	if mode != "revelation":
		_preparer_un_plan()
	_marque.position = _centre
	_projecteur.rayon_m = _rayon
	_projecteur.regler(_ombre, 0.0)
	if _fondu > 0.0 and t < _fondu:
		cadre = RegieRoulette.melanger(_camera_depart, cadre, smoothstep(0.0, _fondu, t))
	for id: String in concernes:
		cadre.origin.y += 0.8 * convive(id).bond() * focus
	_camera.transform = cadre


## Les points de vue de la révélation, cherchés un par image avant qu’on en ait besoin. Ils ne dépendent que des places.
func _preparer_un_plan() -> void:
	RegiePomme.vue_cloche(_prepares % convives.size(), convives.size())
	_prepares += 1


# ---------------------------------------------------------------- annonce et choix

const ARRIVEE_COFFRE: float = 0.45
const OUVERTURE: float = 0.80


## Le coffre tombe sur la table, s’ouvre, et montre ce qu’il contient.
func _regler_annonce() -> Transform3D:
	var chute: float = clampf((t - ARRIVEE_COFFRE + 0.32) / 0.32, 0.0, 1.0)
	coffre.visible = chute > 0.0
	coffre.position.y = RegiePomme.HAUT_PLATEAU + 9.0 * (1.0 - chute * chute)
	var depuis: float = t - ARRIVEE_COFFRE
	coffre.ecrase = maxf(exp(-6.0 * depuis) * cos(15.0 * depuis), 0.0) if depuis >= 0.0 else 0.0
	coffre.ouverture = RegiePomme.ressort((t - OUVERTURE) / 0.4) * (1.0 - smoothstep(duree - 0.6, duree - 0.3, t)) if t > OUVERTURE else 0.0
	if _passe(ARRIVEE_COFFRE):
		Sons.jouer("de_stop")
		for x: Convive in convives:
			x.choquer(0.14)
	if _passe(OUVERTURE):
		Sons.jouer("case_cadeau" if bool(manche().get("derniere", false)) else "objet_utilise")
	for c: Convive in convives:
		c.surprise = 0.7 * smoothstep(OUVERTURE, OUVERTURE + 0.3, t)
		c.bouche = 0.7 * smoothstep(OUVERTURE, OUVERTURE + 0.3, t) * (1.0 - smoothstep(OUVERTURE + 1.0, OUVERTURE + 1.5, t))
	return RegieRoulette.melanger(RegiePomme.annonce(convives.size(), smoothstep(0.1, 0.8, t)), _cadre_large(), smoothstep(duree - 0.6, duree, t))


## On choisit : une cloche tombe devant chacun, et plus personne ne laisse rien voir. Pendant ce temps, on se surveille.
func _regler_choix() -> Transform3D:
	var n: int = convives.size()
	var quand: int = int(_t_scene / 1.9)
	for c: Convive in convives:
		var b: BrasPomme = _bras[c.id]
		var pose: float = 0.25 + 0.04 * c.indice
		b.fermer()
		b.visible = t > pose - 0.25
		b.position.y = RegieRoulette.HAUT_TABLE + 0.02 + 2.5 * pow(1.0 - clampf((t - pose + 0.25) / 0.25, 0.0, 1.0), 2.0)
		if (quand + c.indice * 2) % 3 == 0:    # un coup d’œil au voisin, le même que l’on ait choisi ou non
			c.regard = convives[(c.indice + 1 + (quand + c.indice) % (n - 1)) % n]
	if _passe(0.25):
		Sons.jouer("saut_case_1")
	for s: int in range(1, 4):
		if _passe(duree - s) and not choix_ferme():
			Sons.jouer("compteur_tic_%d" % (4 - s))
	return _cadre_large(smoothstep(0.0, 1.5, t))


# ---------------------------------------------------------------- révélation

## Toute la table reste à l’image : la lumière passe d’un joueur à l’autre, et ce qu’il avait sous sa cloche reste écrit près de
## lui. La caméra ne s’approche que de la dernière, quoi qu’il y ait dessous.
func _regler_revelation() -> Transform3D:
	var large: Transform3D = _cadre_large(1.0)
	if mains.is_empty():
		return large
	var actuel: Dictionary = mains[0]
	for m: Dictionary in mains:
		var c: Convive = convive(m["id"])
		if c == null:
			continue
		var a: float = m["a"]
		if t >= a - RegiePomme.APPROCHE:
			actuel = m
		_eclairer(c, smoothstep(a - RegiePomme.APPROCHE, a - 0.05, t))
		_regler_main(m, c, t - a)
		if t < a:
			continue
		if _passe(a):
			Sons.jouer("clic_retour")
			c.choquer(0.10)
		var rafle: bool = m["choix"] == "rafle"
		if m["choisi"] and _passe(a + RegiePomme.MAIN_PART + 0.02):
			Sons.jouer("saut_case_4" if rafle else "pret")
		if rafle:
			c.recul = -0.7
			c.bouche = 0.55
			coffre.tremble = minf(coffre.tremble + 0.35, 1.0)
		elif not m["choisi"]:
			c.fermes = 1.0    # il dormait
	for c: Convive in convives:    # les pas encore dévoilés : tous la même tête, tournée vers la cloche du moment
		if not est_leve(c.id):
			c.peur = 0.35
			c.regard = _bras.get(actuel["id"])
	if t >= float(mains[0]["a"]) - 0.5:    # le coffre surveille la cloche du moment, la même quel que soit le choix
		coffre.regard = (_bras[actuel["id"]] as BrasPomme).global_position + Vector3(0, 0.5, 0)
	var derniere: float = float(mains[-1]["a"])
	focus = smoothstep(derniere - RegiePomme.GROS_PLAN, derniere - 0.08, t)
	arrivee = smoothstep(derniere - 0.25, derniere - 0.08, t)
	var dernier: Convive = convive(mains[-1]["id"])
	if focus <= 0.0 or dernier == null:
		return large
	concernes = [dernier.id]
	var cadre: Transform3D = RegieRoulette.melanger(large, cadre_serre(dernier), focus)
	coffre.rotation.y = lerp_angle(coffre.rotation.y, atan2(cadre.origin.x, cadre.origin.z), focus)    # on voit ses yeux
	return cadre


## Le plan où la caméra se pose quand on lève la cloche de ce joueur.
func cadre_serre(c: Convive) -> Transform3D:
	var n: int = convives.size()
	return RegieRoulette.melanger(_cadre_large(1.0), RegiePomme.vue_cloche(c.indice, n), 0.72 if n <= 4 else 0.62)


## Le projecteur glisse vers ce joueur et le coffre ; le reste de la table s’assombrit.
func _eclairer(c: Convive, part: float) -> void:
	if part <= 0.0:
		return
	var n: int = convives.size()
	var place: Vector3 = RegieRoulette.direction(RegieRoulette.angle_place(c.indice, n)) * RegieRoulette.rayon(n) + Vector3(0, 1.5, 0)
	_centre = _centre.lerp(place.lerp(RegiePomme.COFFRE, 0.5), part)
	_rayon = lerpf(_rayon, place.distance_to(RegiePomme.COFFRE) * 0.5 + 2.0, part)
	_ombre = lerpf(_ombre, OMBRE_CLOCHE, part)


## La cloche et ce qu’elle cachait. `u` : temps depuis qu’elle s’est levée. `apres` : depuis que le coffre a répondu, au bilan.
func _regler_main(m: Dictionary, c: Convive, u: float, apres: float = -1.0) -> void:
	var b: BrasPomme = _bras[c.id]
	b.position.y = RegieRoulette.HAUT_TABLE + 0.02
	if u < 0.0:
		b.fermer()
		return
	var tendu: float = RegiePomme.ressort((u - RegiePomme.MAIN_PART) / (RegiePomme.MAIN_ARRIVE - RegiePomme.MAIN_PART)) if u > RegiePomme.MAIN_PART else 0.0
	var tremble: float = 0.0
	if apres >= 0.0 and _se_cognent():
		tendu = lerpf(1.0, 0.60, RegiePomme.ressort(apres / 0.3)) * (1.0 - smoothstep(1.0, 1.35, apres))
		tremble = 5.0 * exp(-3.0 * apres) * sin(apres * 38.0)
	elif apres >= 0.0:
		tendu = 1.0 - smoothstep(0.35, 0.8, apres)
	b.montrer(smoothstep(0.0, 0.42, u), str(m["choix"]) if m["choisi"] else "", tendu, coffre.prise(b.global_position), tremble)


# ---------------------------------------------------------------- bilan

## Le coffre répond : on partage, un seul prend tout, ou les mains se cognent. Les pièces volent, puis les comptes changent.
func _regler_bilan() -> Transform3D:
	var apres: float = t - RegiePomme.REPONSE
	var part: float = depart_des_pieces()
	var issue: String = str(verdict().get("issue", ""))
	var choc: bool = _se_cognent()
	var gagnants: Array[Convive] = []
	var perdants: Array[Convive] = []
	var voleur: Convive = null
	for m: Dictionary in mains:
		var c: Convive = convive(m["id"])
		if c == null:
			continue
		_regler_main(m, c, INF, apres)
		if int(m["gain"]) > 0:
			gagnants.append(c)
		elif int(m["gain"]) < 0:
			perdants.append(c)
		if m["choix"] == "rafle":
			voleur = c
	if not gagnants.is_empty():
		coffre.ouverture = RegiePomme.ressort((t - part) / 0.3) if t > part else 0.0
		if t > part + 0.45:
			coffre.plein = CoffrePomme.tas_pour(int(verdict().get("reste", 0)))
	if apres < 0.0:
		coffre.tremble = 1.0 if voleur != null else 0.4
	else:
		coffre.ecrase = maxf(exp(-5.0 * apres) * cos(16.0 * apres), 0.0) * (1.0 if choc else 0.4)
	if _passe(RegiePomme.REPONSE):
		Sons.jouer({"partage": "case_cadeau", "rafle": "case_rouge"}.get(issue, "piege") if not gagnants.is_empty() or choc else "erreur_douce")
		if choc:
			EffetsRoulette.fumee(_racine, coffre.milieu() + Vector3(0, 0.6, 0), Vector3.UP, 12)
	for m: Dictionary in mains:
		var c: Convive = convive(m["id"])
		if c == null:
			continue
		if not m["choisi"]:
			c.fermes = 1.0 if apres < 0.4 else 0.0
			c.surprise = 0.6 if apres >= 0.4 else 0.0
		elif apres < 0.0:
			c.peur = 0.35
		elif int(m["gain"]) > 0:
			c.bouche = 0.95 if t < 3.6 else 0.4
			if _passe(part + 0.3 + 0.05 * c.indice):
				c.pion.feter(1)
		elif m["choix"] == "rafle":    # pris la main dans le coffre
			c.recul = 0.4 if apres < 1.6 else 0.0
			c.fermes = 1.0 if apres < 0.6 else 0.0
			c.dents = 1.0 if apres > 0.15 else 0.0
			if _passe(RegiePomme.REPONSE):
				c.choquer(0.9)
		elif voleur != null:    # il partageait, un autre a tout pris
			c.surprise = 1.0 if apres < 1.4 else 0.0
			c.bouche = 0.8 if apres < 0.7 else 0.0
			c.dents = smoothstep(0.7, 0.9, apres)
			c.regard = voleur
	if (not gagnants.is_empty() or not perdants.is_empty()) and _passe(part + RegiePomme.COMPTES):
		Sons.jouer("achat_objet" if not gagnants.is_empty() else "erreur_douce")
	_faire_pleuvoir(gagnants, perdants, t - part)
	return _cadre_large(1.0 - smoothstep(0.0, 1.2, t))


## Les pièces des voleurs tombent derrière eux, perdues ; celles du coffre sautent vers ceux qui les gagnent.
func _faire_pleuvoir(gagnants: Array[Convive], perdants: Array[Convive], depuis: float) -> void:
	var de: Vector3 = _racine.to_local(coffre.milieu())
	var perdues: int = perdants.size() * (2 if perdants.size() < 5 else 1)
	for k: int in range(PIECES):
		var p: Node3D = _pieces[k]
		var perdue: bool = k < perdues
		var x: float = (depuis - 0.05 - RegiePomme.PAS_VOL * k) / RegiePomme.VOL
		p.visible = (perdue or not gagnants.is_empty()) and x > 0.0 and x < 1.0
		if not p.visible:
			continue
		var tour: float = k * 2.39996
		var c: Convive = perdants[k % perdants.size()] if perdue else gagnants[(k - perdues) % gagnants.size()]
		var haut: float = c.pion._echelle_base
		if perdue:
			var dehors: Vector3 = RegieRoulette.direction(RegieRoulette.angle_place(c.indice, c.nombre))
			var tete: Vector3 = c.position + Vector3(0, 1.1 * haut, 0)
			p.position = tete.lerp(c.position + dehors * 2.0 + Vector3(cos(tour) * 0.8, -1.4, 0), x) + Vector3(0, 1.7 * sin(PI * x), 0)
		else:
			var vers: Vector3 = c.position + Vector3(cos(tour) * 0.25, 0.55 * haut, sin(tour) * 0.25)
			p.position = de.lerp(vers, x) + Vector3(cos(tour) * 0.5, 0, sin(tour) * 0.5) * sin(PI * x) + Vector3(0, (1.9 + 0.7 * sin(k * 1.9)) * sin(PI * x), 0)
		p.rotation = Vector3(t * 7.0 + k, t * 9.0 + k * 2.0, 0)
		p.scale = Vector3.ONE * lerpf(1.0, 0.65, x)
