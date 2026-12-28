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
const SECTEUR: float = 0.80                             # clarté de la part de table d’un duo
const CHOCOLAT: Array[float] = [1.75, 1.45, 1.30]       # grossissement des traces, de la première à la troisième rafle

var convives: Array[Convive] = []      # dans l’ordre du cercle ; `indice` : la place de cette manche
var coffres: Array[CoffrePomme] = []
var vue: Dictionary = {}
var etape: String = "intro"
var mode: String = ""
var coup: int = -1
var t: float = 0.0
var duree: float = 0.0
var figee: bool = false
var focus: float = 0.0                 # pour les textes : 0 toute la table, 1 seulement `concernes`
var arrivee: float = 1.0        # 0 à 1 : la caméra est posée devant ceux dont on parle ; leurs plaques attendent qu’elle y soit
var concernes: Array[String] = []
var devoiles: Array[Dictionary] = []   # {id, groupe, rang, a, choix, tenue, gain}, dans l’ordre des cloches
var groupes: Array[Dictionary] = []    # {membres, coffre, debut, issue, reste, reponse}

var _racine: Node3D
var _lieu: LieuRoulette
var _camera: Camera3D
var _marque: Node3D
var _projecteur: Projecteur
var _textes: TextesPomme
var _volet: StationVolet
var _bras: Dictionary = {}             # id -> BrasPomme
var _pieces: Array[Node3D] = []
var _secteurs: Array[MeshInstance3D] = []    # une part de table éclairée par duo
var _joueurs: Dictionary = {}
var _promis: Dictionary = {}
var _choisi: Array = []
var _avant: float = 0.0
var _t_scene: float = 0.0
var _image_a: int = 0            # heure de l’image d’avant (ms)
var _prepares: int = 0
var _camera_depart: Transform3D
var _fondu: float = 0.0
var _ferme: bool = false
var _dedans: bool = false
var _change: bool = false              # on change de place au début de cette annonce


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
	var meme: bool = not vue.is_empty() and e == etape and m == mode and c == coup
	vue = v
	_suivre_les_telephones(meme)
	if meme:
		if d > 0.0 and absf(ecoule - t) > ECART_TOLERE:
			t = ecoule
			_avant = ecoule
			duree = d
		return
	etape = e
	mode = m
	coup = c
	var en_retard: bool = ecoule > 0.6
	t = ecoule if en_retard else 0.0
	_avant = t
	duree = d if en_retard else maxf(d - ecoule, 0.1)
	_commencer(en_retard)


static func dico(v: Variant) -> Dictionary:
	return v if typeof(v) == TYPE_DICTIONARY else {}


## Les promesses qui viennent d’arriver, et qui vient de choisir (jamais quoi) : le pion sautille, toujours pareil.
func _suivre_les_telephones(meme: bool) -> void:
	var promis: Dictionary = {}
	for p: Variant in vue.get("promesses", []):
		promis[str(dico(p).get("joueurId", ""))] = str(dico(p).get("promesse", ""))
	var choisi: Array = vue.get("ontChoisi", [])
	if meme:
		for c: Convive in convives:
			if promis.get(c.id) != _promis.get(c.id) or choisi.has(c.id) and not _choisi.has(c.id):
				c.pion.rebondir()
				Sons.jouer("clic")
	_promis = promis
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
	for i: int in range(n):
		var c: Convive = Convive.new()
		_racine.add_child(c)
		c.asseoir(connus[i], i, n)
		_au_chocolat(c)
		convives.append(c)
		var b: BrasPomme = BrasPomme.new()
		_racine.add_child(b)
		b.preparer(connus[i]["couleur"])
		b.cacher()
		_bras[c.id] = b
	for k: int in range(PIECES):
		var p: Node3D = ModelesPomme.piece("piece")
		p.visible = false
		_racine.add_child(p)
		_pieces.append(p)
	_asseoir(convives.map(func(x: Convive) -> String: return x.id), false)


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


func en_duos() -> bool:
	return str(manche().get("format", "table")) == "duo" and groupes.size() > 1


func devoile(id: String) -> Dictionary:
	for d: Dictionary in devoiles:
		if d["id"] == id:
			return d
	return {}


## Sa cloche est-elle levée, en ce moment ? Tout ce qui parle d’un choix passe par ici.
func est_leve(id: String) -> bool:
	var d: Dictionary = devoile(id)
	return not d.is_empty() and (mode == "bilan" or mode == "revelation" and t >= float(d["a"]))


func promesse(id: String) -> String:
	return str(_promis.get(id, ""))


func a_choisi(id: String) -> bool:
	return mode == "choix" and _choisi.has(id)


## Pièces à afficher : celles d’avant pendant la révélation, puis elles montent au bilan.
func pieces_de(id: String) -> int:
	var total: int = int(dico(_joueurs.get(id)).get("pieces", 0))
	if mode == "bilan":
		return total - int(round(float(gain_de(id)) * (1.0 - smoothstep(0.5, 1.4, t))))
	return total


func gain_de(id: String) -> int:
	return int(devoile(id).get("gain", 0))


func rafles_de(id: String) -> int:
	var r: int = int(dico(_joueurs.get(id)).get("rafles", 0))
	var d: Dictionary = devoile(id)
	if mode == "revelation" and d.get("choix") == "rafle" and t >= float(groupes[d["groupe"]]["reponse"]) + 0.3:
		r += 1
	return r


func phrase() -> String:
	if mode == "revelation" and (devoiles.is_empty() or t > float(devoiles[0]["a"]) - 0.2):
		return ""
	return str(vue.get("phrase", ""))


# ---------------------------------------------------------------- début d’une vue

func _commencer(en_retard: bool) -> void:
	_camera_depart = _camera.transform
	_fondu = 0.0 if en_retard or not _dedans else 0.45
	devoiles.clear()
	groupes.clear()
	if convives.is_empty():
		return
	var cercle: Array = convives.map(func(x: Convive) -> String: return x.id)
	var recus: Array = vue.get("groupes", [])
	var places: Array = RegiePomme.ordre(cercle, recus)
	_change = places != _places()
	_asseoir(places, mode == "annonce" and not en_retard and _dedans)
	_lire_les_groupes(recus, places)
	_poser_les_secteurs()
	_lire_les_cloches()
	_poser_les_coffres()
	for p: Node3D in _pieces:
		p.visible = false
	for c: Convive in convives:
		c.regler_creme(rafles_de(c.id))
		c.pion.attente(mode == "choix" and not en_retard)
		if not (mode in ["choix", "revelation"]):
			(_bras[c.id] as BrasPomme).cacher()
	if etape == "jeu":
		Sons.musique("musique_plateau")
		Sons.tension(mode in ["choix", "revelation"])
	if not en_retard and mode == "choix":
		Sons.jouer("notification")


func _places() -> Array:
	var res: Array = convives.duplicate()
	res.sort_custom(func(a: Convive, b: Convive) -> bool: return a.indice < b.indice)
	return res.map(func(x: Convive) -> String: return x.id)


## Chacun à sa place de la manche, avec son assiette et sa cloche. `en_sautant` : tout le monde change de chaise d’un bond.
func _asseoir(places: Array, en_sautant: bool) -> void:
	var n: int = convives.size()
	for k: int in range(n):
		var c: Convive = convives[k]
		var p: int = maxi(places.find(c.id), 0)
		var bouge: bool = c.indice != p
		c.indice = p
		var a: Node3D = _lieu.assiettes[k]
		a.position = RegieRoulette.place(p, n) - Vector3(0, RegieRoulette.HAUT_PLACE, 0)
		a.rotation.y = RegieRoulette.lacet(RegieRoulette.angle_place(p, n))
		var b: BrasPomme = _bras[c.id]
		b.position = RegiePomme.place_cloche(p, n)
		b.echappe = RegiePomme.echappee(p, n)
		if not bouge:
			continue
		if not en_sautant:
			c.installer(false)
			continue
		var depart: Vector3 = c.position
		var arrivee: Vector3 = RegieRoulette.place(p, n)
		var saut: Tween = c._neuf()
		saut.tween_interval(0.01 + 0.03 * p)
		saut.tween_method(func(x: float) -> void: c.position = depart.lerp(arrivee, x) + Vector3(0, 2.4 * sin(PI * x), 0), 0.0, 1.0, 0.5)
		saut.tween_callback(c.choquer.bind(0.15))


func _poser_les_secteurs() -> void:
	for s: MeshInstance3D in _secteurs:
		s.queue_free()
	_secteurs.clear()
	if groupes.size() < 2:
		return
	var n: int = convives.size()
	var marge: float = RegieRoulette.angle_place(1, n) - RegieRoulette.angle_place(0, n)
	for g: Dictionary in groupes:
		var debut: int = g["debut"]
		var s: MeshInstance3D = ModelesPomme.secteur(RegieRoulette.angle_place(debut, n) - marge * 0.41, RegieRoulette.angle_place(debut + (g["membres"] as Array).size() - 1, n) + marge * 0.41, RegieRoulette.largeur(n), ModelesRoulette.LAMPE if _secteurs.size() % 2 == 0 else ModelesRoulette.BRUME)
		_racine.add_child(s)
		_secteurs.append(s)


func _lire_les_groupes(recus: Array, places: Array) -> void:
	for g: Variant in recus:
		var membres: Array = (dico(g).get("membres", []) as Array).map(func(x: Variant) -> String: return str(x))
		groupes.append({"membres": membres, "coffre": int(dico(g).get("coffre", 0)), "debut": maxi(places.find(membres[0] if not membres.is_empty() else ""), 0), "issue": "", "reste": 0, "reponse": INF})


func _lire_les_cloches() -> void:
	var verdicts: Array = vue.get("verdicts", [])
	var total: int = 0
	for v: Variant in verdicts:
		total += (dico(v).get("devoiles", []) as Array).size()
	var rang: int = 0
	for v: Variant in verdicts:
		var membres: Array = (dico(v).get("membres", []) as Array).map(func(x: Variant) -> String: return str(x))
		var g: int = 0
		for k: int in range(groupes.size()):
			if groupes[k]["membres"] == membres:
				g = k
		for d: Variant in dico(v).get("devoiles", []):
			devoiles.append({"id": str(dico(d).get("joueurId", "")), "groupe": g, "rang": rang, "a": RegiePomme.levee(rang, total, duree),
				"choix": str(dico(d).get("choix", "")), "tenue": dico(d).get("tenue"), "gain": int(dico(d).get("gain", 0))})
			rang += 1
		if g < groupes.size():
			groupes[g]["issue"] = str(dico(v).get("issue", ""))
			groupes[g]["reste"] = int(dico(v).get("reste", 0))
			groupes[g]["reponse"] = RegiePomme.levee(maxi(rang - 1, 0), total, duree) + RegiePomme.REPONSE


func _poser_les_coffres() -> void:
	while coffres.size() < maxi(groupes.size(), 1):
		var neuf: CoffrePomme = CoffrePomme.new()
		_racine.add_child(neuf)
		coffres.append(neuf)
	var n: int = convives.size()
	for k: int in range(coffres.size()):
		var c: CoffrePomme = coffres[k]
		c.visible = k < maxi(groupes.size(), 1)
		if k >= groupes.size():
			c.position = Vector3(0, RegiePomme.HAUT_PLATEAU, 0)
			continue
		var g: Dictionary = groupes[k]
		var seul: bool = groupes.size() == 1
		c.taille = 1.0 if seul else RegiePomme.ECHELLE_DUO
		c.position = RegiePomme.place_coffre(g["debut"], (g["membres"] as Array).size(), n, seul)
		c.plein = CoffrePomme.tas_pour(g["coffre"], (g["membres"] as Array).size())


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
		for c: CoffrePomme in coffres:
			c.regler(delta)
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
	concernes = []
	var n: int = convives.size()
	var centre: Vector3 = Vector3(0, 1.2, -0.6)
	var rayon: float = RegieRoulette.RAYON_TABLE * RegieRoulette.largeur(n) + 3.4
	for c: Convive in convives:
		for h: String in Convive.HUMEURS:
			c.set(h, 0.0)
		c.regard = coffres[_groupe_de(c.id)]
		c.regler_creme(rafles_de(c.id))
	_eclairer_les_duos()
	for k: int in range(coffres.size()):
		var c: CoffrePomme = coffres[k]
		c.ouverture = 0.0
		c.tremble = 0.0
		c.ecrase = 0.0
		c.regard = Vector3.INF
		c.rotation.y = _lacet_coffre(k)
	var cadre: Transform3D = _cadre_large()
	match mode:
		"annonce": cadre = _regler_annonce()
		"parole": cadre = _regler_parole()
		"choix": cadre = _regler_choix()
		"revelation": cadre = _regler_revelation()
		"bilan": cadre = _regler_bilan()
	if mode != "revelation":
		_preparer_un_plan()
	if focus > 0.0 and mode == "revelation" and not concernes.is_empty():
		var c: Convive = convive(concernes[0])
		var p: Vector3 = coffres[_groupe_de(c.id)].position
		var place: Vector3 = RegieRoulette.direction(RegieRoulette.angle_place(c.indice, n)) * RegieRoulette.rayon(n) + Vector3(0, 1.5, 0)
		if en_duos():
			place = RegieRoulette.direction(atan2(p.x, -p.z)) * RegieRoulette.rayon(n) + Vector3(0, 1.5, 0)
		centre = centre.lerp(place.lerp(p, 0.5), focus)
		rayon = lerpf(rayon, place.distance_to(p) * 0.5 + (2.9 if en_duos() else 2.0), focus)
	_marque.position = centre
	_projecteur.rayon_m = rayon
	_projecteur.regler(lerpf(OMBRE, OMBRE_CLOCHE, focus if mode == "revelation" else 0.0), 0.0)
	if _fondu > 0.0 and t < _fondu:
		cadre = RegieRoulette.melanger(_camera_depart, cadre, smoothstep(0.0, _fondu, t))
	for id: String in concernes:
		cadre.origin.y += 0.8 * convive(id).bond() * focus / concernes.size()
	_camera.transform = cadre


func _groupe_de(id: String) -> int:
	for k: int in range(groupes.size()):
		if (groupes[k]["membres"] as Array).has(id):
			return k
	return 0


## Au milieu, le coffre fait face au salon et tourne un peu la tête ; en duos, chacun regarde un peu vers les siens.
func _lacet_coffre(k: int) -> float:
	var flane: float = 0.16 * sin(_t_scene * 0.8 + k * 1.7)
	if groupes.size() < 2:
		return flane
	var p: Vector3 = coffres[k].position
	return -0.35 * atan2(p.x, -p.z) + flane


## Le coffre dont on lève les cloches se tourne vers la caméra : on voit ses yeux, puis ce qu’il contient.
func _tourner_les_coffres(seconde: float, oeil: Vector3) -> void:
	for k: int in range(groupes.size()):
		var a: float = INF
		var suivant: float = INF
		for d: Dictionary in devoiles:
			if d["groupe"] == k:
				a = minf(a, d["a"])
		for d: Dictionary in devoiles:
			if d["groupe"] != k and float(d["a"]) > a:
				suivant = minf(suivant, d["a"])
		var part: float = smoothstep(a - 0.45 * seconde, a - 0.08, t) * (1.0 - smoothstep(suivant - 0.45 * seconde, suivant - 0.08, t))
		if part <= 0.0:
			continue
		var c: CoffrePomme = coffres[k]
		c.rotation.y = lerp_angle(c.rotation.y, atan2(oeil.x - c.position.x, oeil.z - c.position.z), part)


## Une part de table éclairée relie les deux pions et leur coffre ; pendant la révélation, seule celle du moment reste vive.
func _eclairer_les_duos() -> void:
	for k: int in range(_secteurs.size()):
		var force: float = SECTEUR
		if mode == "annonce":
			force *= smoothstep(arrivee_coffre(k) - 0.25, arrivee_coffre(k) + 0.1, t)
		elif mode == "revelation" and not devoiles.is_empty():
			var actuel: int = devoiles[0]["groupe"]
			for d: Dictionary in devoiles:
				if t >= float(d["a"]) - 0.42:
					actuel = d["groupe"]
			force *= 1.0 if k == actuel else 0.35
		for s: int in range(2):
			(_secteurs[k].get_surface_override_material(s) as StandardMaterial3D).albedo_color.a = force


## Les points de vue de la révélation, cherchés un par image avant qu’on en ait besoin. Ils ne dépendent que des places.
func _preparer_un_plan() -> void:
	var n: int = convives.size()
	if en_duos():
		var g: Dictionary = groupes[_prepares % groupes.size()]
		RegiePomme.vue_groupe(g["debut"], (g["membres"] as Array).size(), n)
	else:
		RegiePomme.vue_cloche(_prepares % n, n)
	_prepares += 1


# ---------------------------------------------------------------- annonce

func arrivee_coffre(k: int) -> float:
	return (0.75 if _change else 0.45) + 0.28 * k


func _regler_annonce() -> Transform3D:
	var n_: int = convives.size()
	var dernier: float = arrivee_coffre(maxi(groupes.size() - 1, 0))
	var ouvre: float = dernier + 0.35
	for k: int in range(groupes.size()):
		var c: CoffrePomme = coffres[k]
		var pose: float = arrivee_coffre(k)
		var chute: float = clampf((t - pose + 0.32) / 0.32, 0.0, 1.0)
		c.visible = chute > 0.0
		c.position.y = RegiePomme.HAUT_PLATEAU + 9.0 * (1.0 - chute * chute)
		var depuis: float = t - pose
		c.ecrase = maxf(exp(-6.0 * depuis) * cos(15.0 * depuis), 0.0) if depuis >= 0.0 else 0.0
		c.ouverture = RegiePomme.ressort((t - ouvre) / 0.4) * (1.0 - smoothstep(duree - 0.6, duree - 0.3, t)) if t > ouvre else 0.0
		if _passe(pose):
			Sons.jouer("de_stop")
			for x: Convive in convives:
				x.choquer(0.14)
	if _passe(ouvre):
		Sons.jouer("case_cadeau" if str(manche().get("coup", "")) == "double" or bool(manche().get("derniere", false)) else "objet_utilise")
	for c: Convive in convives:
		c.surprise = 0.7 * smoothstep(ouvre, ouvre + 0.3, t)
		c.bouche = 0.7 * smoothstep(ouvre, ouvre + 0.3, t) * (1.0 - smoothstep(ouvre + 1.0, ouvre + 1.5, t))
	return RegieRoulette.melanger(RegiePomme.annonce(n_, smoothstep(0.1, 0.8, t)), _cadre_large(), smoothstep(duree - 0.6, duree, t))


# ---------------------------------------------------------------- parole et choix

## On parle : les pions se regardent, un voisin puis l’autre ; le coffre écoute.
func _regler_parole() -> Transform3D:
	var n: int = convives.size()
	var quand: int = int(_t_scene / 1.7)
	var silence: bool = str(manche().get("coup", "")) == "silence"
	for c: Convive in convives:
		var siens: Array = groupes[_groupe_de(c.id)]["membres"] if not groupes.is_empty() else []
		var autre: Convive = convive(siens[(siens.find(c.id) + 1 + (quand + c.indice) % maxi(siens.size() - 1, 1)) % siens.size()]) if siens.size() > 1 else null
		if autre != null and (quand + c.indice * 2) % 4 != 0:
			c.regard = autre
		if not silence and (quand + c.indice) % maxi(n / 2, 2) == 0:
			c.bouche = 0.45 + 0.45 * absf(sin(_t_scene * 7.0 + c.indice))
	for k: int in range(coffres.size()):
		coffres[k].tremble = 0.5 * maxf(sin(_t_scene * 0.9 + k) - 0.93, 0.0) * 14.0
	_sonner_le_temps()
	return _cadre_large()


## On choisit : une cloche tombe devant chacun, et plus personne ne laisse rien voir.
func _regler_choix() -> Transform3D:
	for c: Convive in convives:
		var b: BrasPomme = _bras[c.id]
		var pose: float = 0.25 + 0.04 * c.indice
		b.fermer()
		b.visible = t > pose - 0.25
		b.position.y = RegieRoulette.HAUT_TABLE + 0.02 + 2.5 * pow(1.0 - clampf((t - pose + 0.25) / 0.25, 0.0, 1.0), 2.0)
	if _passe(0.25):
		Sons.jouer("saut_case_1")
	var fuite: Variant = vue.get("fuite")
	coffres[0].tremble = 0.12 * float(int(fuite)) / float(convives.size()) * 3.0 if fuite != null else 0.0
	_sonner_le_temps()
	return _cadre_large(smoothstep(0.0, 1.5, t))


func _sonner_le_temps() -> void:
	for s: int in range(1, 4):
		if _passe(duree - s):
			Sons.jouer("compteur_tic_%d" % (4 - s))


# ---------------------------------------------------------------- révélation

func _regler_revelation() -> Transform3D:
	var n: int = convives.size()
	var large: Transform3D = _cadre_large(1.0)
	var cadre: Transform3D = large
	if devoiles.is_empty():
		return large
	var actuel: Dictionary = devoiles[0]
	var seconde: float = RegiePomme.vitesse(duree, devoiles.size())
	for d: Dictionary in devoiles:
		var a: float = d["a"]
		if t >= a - 0.42 * seconde:
			actuel = d
		var c: Convive = convive(d["id"])
		if c == null:
			continue
		var g: Dictionary = groupes[d["groupe"]]
		if en_duos():
			if d["rang"] == 0 or devoiles[int(d["rang"]) - 1]["groupe"] != d["groupe"]:
				cadre = RegieRoulette.melanger(cadre, cadre_serre(c), smoothstep(a - 0.45 * seconde, a - 0.08, t))
				if actuel == d:
					arrivee = smoothstep(a - 0.25 * seconde, a - 0.08, t)
		else:
			cadre = RegieRoulette.melanger(cadre, cadre_serre(c), smoothstep(a - 0.45 * seconde, a - 0.08, t))
			if actuel == d:
				arrivee = smoothstep(a - 0.25 * seconde, a - 0.08, t)
		_regler_cloche(d, c, g)
	if t >= float(devoiles[0]["a"]) - 0.5:    # il surveille la cloche du moment, la même quel que soit le choix
		coffres[actuel["groupe"]].regard = (_bras[actuel["id"]] as BrasPomme).global_position + Vector3(0, 0.5, 0)
	focus = smoothstep(float(devoiles[0]["a"]) - 0.45, float(devoiles[0]["a"]) - 0.08, t)
	concernes.assign(groupes[actuel["groupe"]]["membres"] if en_duos() else [actuel["id"]])
	var fini: float = float(groupes[devoiles[-1]["groupe"]]["reponse"])
	for k: int in range(groupes.size()):
		_repondre(k)
	# les pas encore dévoilés : tous la même tête, tournée vers la cloche du moment
	for c: Convive in convives:
		if not est_leve(c.id):
			c.peur = 0.35
			c.regard = _bras[actuel["id"]]
	var retour: float = smoothstep(fini + 0.62, fini + 1.1, t)
	focus *= 1.0 - retour
	cadre = RegieRoulette.melanger(cadre, large, retour)
	_tourner_les_coffres(seconde, cadre.origin)
	return cadre


## Le plan où la caméra se pose quand on lève la cloche de ce joueur.
func cadre_serre(c: Convive) -> Transform3D:
	var n: int = convives.size()
	if en_duos():
		var g: Dictionary = groupes[_groupe_de(c.id)]
		return RegiePomme.vue_groupe(g["debut"], (g["membres"] as Array).size(), n)
	return RegieRoulette.melanger(_cadre_large(1.0), RegiePomme.vue_cloche(c.indice, n), 0.72 if n <= 4 else 0.62)


func _regler_cloche(d: Dictionary, c: Convive, g: Dictionary) -> void:
	var b: BrasPomme = _bras[c.id]
	b.position.y = RegieRoulette.HAUT_TABLE + 0.02
	var u: float = t - float(d["a"])
	if u < 0.0:
		b.fermer()
		return
	var coffre: CoffrePomme = coffres[d["groupe"]]
	var rafle: bool = d["choix"] == "rafle"
	var tendu: float = RegiePomme.ressort((u - RegiePomme.MAIN_PART) / (RegiePomme.MAIN_ARRIVE - RegiePomme.MAIN_PART)) if u > RegiePomme.MAIN_PART else 0.0
	var tremble: float = 0.0
	var apres: float = t - float(g["reponse"])
	if apres >= 0.0 and g["issue"] == "bagarre":
		tendu = lerpf(1.0, 0.60, RegiePomme.ressort(apres / 0.3))
		tremble = 5.0 * exp(-3.0 * apres) * sin(apres * 38.0)
	elif apres >= 0.0 and rafle:
		tendu = 1.0 - smoothstep(0.35, 0.8, apres)
	b.taille_main = 0.78 if en_duos() else 1.0
	b.montrer(smoothstep(0.0, 0.42, u), rafle, tendu, coffre.prise(b.global_position), tremble)
	if _passe(float(d["a"])):
		Sons.jouer("clic_retour")
		c.choquer(0.10)
	if _passe(float(d["a"]) + RegiePomme.MAIN_PART + 0.02):
		Sons.jouer("saut_case_4" if rafle else "pret")
	if rafle:
		c.recul = -0.7
		c.bouche = 0.55
		if apres < 0.0:
			coffre.tremble = minf(coffre.tremble + 0.35, 1.0)
	else:
		c.regard = coffre


## Le coffre répond une fois toutes ses cloches levées : on partage, un seul prend tout, ou les mains se cognent.
func _repondre(k: int) -> void:
	var g: Dictionary = groupes[k]
	var apres: float = t - float(g["reponse"])
	if apres < 0.0:
		return
	var coffre: CoffrePomme = coffres[k]
	var issue: String = g["issue"]
	coffre.ouverture = RegiePomme.ressort(apres / 0.3) * (1.0 if issue != "bagarre" else 0.30)
	coffre.ecrase = maxf(exp(-5.0 * apres) * cos(16.0 * apres), 0.0) * (1.0 if issue == "bagarre" else 0.4)
	if apres > 0.45:
		coffre.plein = CoffrePomme.tas_pour(g["reste"], (g["membres"] as Array).size())
	if _passe(float(g["reponse"])):
		Sons.jouer({"partage": "case_cadeau", "rafle": "case_rouge", "bagarre": "piege"}.get(issue, "clic"))
		if issue == "bagarre":
			EffetsRoulette.fumee(_racine, coffre.milieu() + Vector3(0, 0.6, 0), Vector3.UP, 12)
	var recoit: Array[Convive] = []
	for id: String in g["membres"]:
		var c: Convive = convive(id)
		if c == null:
			continue
		var rafle: bool = devoile(id).get("choix") == "rafle"
		match issue:
			"partage":
				c.bouche = 0.9
				recoit.append(c)
				if _passe(float(g["reponse"]) + 0.25 + 0.05 * c.indice):
					c.pion.rebondir()
			"rafle":
				if rafle:
					recoit.append(c)
					c.bouche = 1.0
					c.recul = 0.0
					if _passe(float(g["reponse"]) + 0.3):
						c.pion.feter(1)
				else:
					c.surprise = 1.0
					c.bouche = 0.8 if apres < 0.7 else 0.0
					c.dents = smoothstep(0.7, 0.9, apres)
					c.regard = convive(_rafleur(g))
			"bagarre":
				if rafle:
					c.recul = 0.4
					c.bouche = 0.0
					c.fermes = 1.0 if apres < 0.6 else 0.0
					c.dents = 1.0 if apres > 0.15 else 0.0
					if _passe(float(g["reponse"])):
						c.choquer(0.9)
				else:
					recoit.append(c)
					c.bouche = 1.0
	_faire_pleuvoir(coffre, recoit, apres)


func _rafleur(g: Dictionary) -> String:
	for id: String in g["membres"]:
		if devoile(id).get("choix") == "rafle":
			return id
	return ""


## Les pièces sautent du coffre vers ceux qui les gagnent ; si personne ne gagne, elles retombent dedans.
func _faire_pleuvoir(coffre: CoffrePomme, recoit: Array[Convive], apres: float) -> void:
	if apres > 1.35:
		return
	var de: Vector3 = _racine.to_local(coffre.milieu())
	var utiles: int = PIECES if groupes.size() == 1 else (6 if recoit.is_empty() else 10)    # quatre bagarres à la fois tiennent dans le budget
	for k: int in range(PIECES):
		var p: Node3D = _pieces[k]
		var x: float = (apres - 0.05 - 0.028 * k) / 0.62
		p.visible = k < utiles and x > 0.0 and x < 1.0
		if not p.visible:
			continue
		var tour: float = k * 2.39996
		var vers: Vector3 = de + Vector3(cos(tour) * 0.5, -0.1, sin(tour) * 0.5)
		if not recoit.is_empty():
			var c: Convive = recoit[k % recoit.size()]
			vers = c.position + Vector3(cos(tour) * 0.25, 0.55 * c.pion._echelle_base, sin(tour) * 0.25)
		p.position = de.lerp(vers, x) + Vector3(cos(tour) * 0.5, 0, sin(tour) * 0.5) * sin(PI * x) + Vector3(0, (1.9 + 0.7 * sin(k * 1.9)) * sin(PI * x), 0)
		p.rotation = Vector3(t * 7.0 + k, t * 9.0 + k * 2.0, 0)
		p.scale = Vector3.ONE * lerpf(1.0, 0.65, x)


# ---------------------------------------------------------------- bilan

func _regler_bilan() -> Transform3D:
	var mieux: int = 0
	for d: Dictionary in devoiles:
		mieux = maxi(mieux, d["gain"])
	for k: int in range(groupes.size()):
		coffres[k].plein = CoffrePomme.tas_pour(groupes[k]["reste"], (groupes[k]["membres"] as Array).size())
	for c: Convive in convives:
		var d: Dictionary = devoile(c.id)
		if d.is_empty():
			continue
		if mieux > 0 and int(d["gain"]) == mieux:
			c.bouche = 0.9
			if _passe(0.6 + 0.06 * c.indice):
				c.pion.feter(1)
		elif d["tenue"] == false:
			c.dents = 1.0 if t < 1.8 else 0.0    # pris la main dans le coffre
			c.regard = null
		elif int(d["gain"]) == 0:
			c.fermes = 0.6 if t < 1.4 else 0.0
	if _passe(0.5):
		Sons.jouer("achat_objet")
	return _cadre_large(1.0 - smoothstep(0.0, 1.2, t))
