class_name SceneRoulette
extends SceneSpeciale
## « La roulette à tartes », jouée par Godot : ce que la télé montre pendant tout ce mini-jeu. Un lieu à part, comme la Station
## et le podium, avec sa caméra ; le plateau, hors champ, n’est plus dessiné.
##
## La page passe chaque vue du serveur (`VueTeleRoulette`). Une vue est un petit film de `dureeMs`, réglé d’après l’heure
## (`_regler`) : la scène s’ouvre donc au bon endroit si la télé est rechargée au milieu, et se met en pause sans se perdre.
## Seuls les sons, les éclaboussures et les bonds partent au passage de leur instant (`_passe`), jamais deux fois.
## `joueurs` porte l’état d’après l’effet : jusqu’à l’impact, la scène montre encore l’état d’avant (`vies_de`).

const ID: String = "roulette-a-tartes"
const LIEU: Vector3 = Vector3(0, 1200, 0)
const GROUPE: StringName = &"roulette"
const OMBRE: float = 0.30
const OMBRE_TIR: float = 0.66
## Pendant le choix, un rond de lumière sur qui tire : on voit de loin à qui c’est.
const OMBRE_CHOIX: float = 0.52
## Écart d’horloge (s) sous lequel une vue répétée ne corrige rien : la corriger ferait un à-coup.
const ECART_TOLERE: float = 0.4

var convives: Array[Convive] = []
var canon: CanonTartes
var vue: Dictionary = {}
var etape: String = "intro"
var mode: String = ""
var coup: int = -1
var t: float = 0.0                 # temps écoulé dans la vue (s)
var duree: float = 0.0
var figee: bool = false
## Pour les textes : 0 toute la table, 1 gros plan sur `sujet`.
var gros_plan: float = 0.0
var sujet: Convive = null
var compte_tartes: int = 0         # déjà entrés dans le canon, pendant la charge
var compte_confettis: int = 0
var onomatopee: String = ""
var age_onomatopee: float = 0.0

var _racine: Node3D
var _lieu: LieuRoulette
var _camera: Camera3D
var _marque: Node3D                # sujet du projecteur
var _projecteur: Projecteur
var _prepares: int = 0           # points de vue déjà calculés, un par image
var _textes: TextesRoulette
var _volet: StationVolet
var _avant: float = 0.0
var _joueurs: Dictionary = {}      # id -> JoueurRoulette de la vue en cours
var _angle_depart: float = PI
var _facon: float = 0.0            # comment la cible attend, la même au tir et au verdict
var _camera_depart: Transform3D
var _fondu: float = 0.0            # durée du raccord de caméra au début de la vue
var _projectiles: Array[Node3D] = []
var _tarte: Node3D
var _objet: Node3D
var _goutte: MeshInstance3D
var _ferme: bool = false
var _dedans: bool = false          # la caméra du lieu est à l’écran
var _t_scene: float = 0.0
var _image_a: int = 0            # heure de l’image d’avant (ms)


## Message `miniJeu` de la page, branché dans `Partie` : ouvre, met à jour ou ferme la scène.
static func recevoir(p: Plateau, donnees: Dictionary) -> void:
	var scene: SceneRoulette = en_cours(p.get_tree())
	if donnees.get("id") == null or str(donnees["id"]) != ID:
		if scene != null:
			scene.fermer()
		return
	var v: Variant = donnees.get("vue")
	if typeof(v) != TYPE_DICTIONARY:
		return
	if scene == null:
		scene = SceneRoulette.new()
		p.add_child(scene)
		scene.ouvrir(p, v, float(donnees.get("maintenant", 0.0)), bool(donnees.get("pause", false)))
	else:
		scene.actualiser(v, float(donnees.get("maintenant", 0.0)), bool(donnees.get("pause", false)))


static func en_cours(arbre: SceneTree) -> SceneRoulette:
	for n: Node in arbre.get_nodes_in_group(GROUPE):
		return n as SceneRoulette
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
	_textes = TextesRoulette.new()
	_textes.scene = self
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
		print("[roulette] scène prête")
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
	print("[roulette] scène rendue")    # la page et les essais de bout en bout le lisent dans la console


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

## Nouvelle vue, ou la même répétée (paris posés, pause, télé rechargée) : dans ce cas on se recale sans rien rejouer.
func actualiser(v: Dictionary, maintenant: float = 0.0, pause: bool = false) -> void:
	figee = pause
	var e: String = str(v.get("etape", "intro"))
	var m: String = str(v.get("mode", ""))
	var c: int = int(v.get("coup", (_dico(v.get("manche"))).get("numero", 0)))
	var d: float = maxf(float(v.get("dureeMs", 0.0)) / 1000.0, 0.0)
	var ecoule: float = 0.0
	if v.get("finA") != null and maintenant > 0.0 and d > 0.0:
		ecoule = clampf(d - (float(v["finA"]) - maintenant) / 1000.0, 0.0, d)
	var liste: Variant = v.get("joueurs")
	if typeof(liste) == TYPE_ARRAY:
		_joueurs = {}
		for j: Variant in liste:
			_joueurs[str(_dico(j).get("joueurId", ""))] = _dico(j)
		if convives.is_empty():
			_attabler(liste)
	# l’essai et la vraie partie commencent tous deux par la charge n° 1 : ce ne sont pas les mêmes projectiles
	var meme: bool = not vue.is_empty() and e == etape and m == mode and c == coup and _essai(v) == _essai(vue)
	vue = v
	if meme:
		if d > 0.0:
			if mode != "choix" and absf(ecoule - t) > ECART_TOLERE:
				t = ecoule
				_avant = ecoule
			duree = t + d - ecoule    # la fin du choix se rapproche quand la cible est choisie : le film, lui, continue
		_poser_etat()
		return
	etape = e
	mode = m
	coup = c
	# un léger retard du réseau se rattrape en raccourcissant le film ; un grand, en sautant au bon endroit
	var en_retard: bool = ecoule > 0.6
	t = ecoule if en_retard else 0.0
	_avant = t
	duree = d if en_retard else maxf(d - ecoule, 0.1)
	_commencer(en_retard)


static func _essai(v: Dictionary) -> bool:
	return str(_dico(v.get("manche")).get("titre", "")) == "Essai"


static func _dico(v: Variant) -> Dictionary:
	return v if typeof(v) == TYPE_DICTIONARY else {}


## Les pions s’assoient, dans l’ordre du cercle. Un joueur que la télé ne connaît pas encore est ignoré.
func _attabler(liste: Array) -> void:
	var connus: Array = []
	for j: Variant in liste:
		var trouve: Dictionary = plateau.joueur(str(_dico(j).get("joueurId", "")))
		if not trouve.is_empty():
			connus.append(trouve)
	if connus.is_empty():
		return
	_lieu = LieuRoulette.new()
	_racine.add_child(_lieu)
	_lieu.construire(connus)
	canon = CanonTartes.new()
	canon.position = Vector3(0, RegieRoulette.HAUT_TABLE, 0)
	canon.scale = Vector3.ONE * RegieRoulette.ECHELLE_CANON
	canon.elargir(RegieRoulette.largeur(connus.size()) / RegieRoulette.ECHELLE_CANON)
	_racine.add_child(canon)
	for i: int in range(connus.size()):
		var c: Convive = Convive.new()
		_racine.add_child(c)
		c.asseoir(connus[i], i, connus.size())
		convives.append(c)
	_tarte = ModelesRoulette.piece("tarte")
	_tarte.visible = false
	_racine.add_child(_tarte)
	_goutte = ModelesRoulette.poser(_racine, ModelesRoulette.grappe([Vector4(0, 0, 0, 0.11), Vector4(0, 0.11, 0, 0.06)], 10), ModelesRoulette.CREME)
	_goutte.visible = false


## Où est le canon, à l’écran, par rapport au visage du sujet : positif à droite.
func _vers_canon() -> float:
	return _camera.unproject_position(canon.bouche.global_position).x - _camera.unproject_position(sujet.visage()).x


## De quel côté un joueur tient son gadget : vers le milieu de la table (1 : à droite de l’image).
func cote_libre(c: Convive) -> float:
	return 1.0 if RegieRoulette.angle_place(c.indice, c.nombre) <= 0.0 else -1.0


func convive(id: Variant) -> Convive:
	for c: Convive in convives:
		if id != null and c.id == str(id):
			return c
	return null


func verdict() -> Dictionary:
	return _dico(vue.get("verdict")) if mode == "verdict" else {}


func instant_impact() -> float:
	return RegieRoulette.impact(coup, duree, str(verdict().get("projectile", "")) == "tarte")


## Le canon s’est arrêté sur sa cible : on peut la nommer. Avant, ce serait gâcher le suspense.
func cible_connue() -> bool:
	return mode == "verdict" or mode == "tir" and t >= RegieRoulette.arret(duree)


func _degats(id: String) -> int:
	var v: Dictionary = verdict()
	return int(v.get("degats", 0)) if str(v.get("cibleId", "")) == id else 0


func _instant_retour() -> float:
	return instant_impact() + 1.0


## Vies à afficher en ce moment : le serveur donne déjà celles d’après, la table ne doit pas les voir avant l’impact.
func vies_de(id: String) -> int:
	var j: Dictionary = _joueurs.get(id, {})
	var vies: int = int(j.get("vies", 0))
	var au_plus: int = int(j.get("viesMax", 3))
	if mode == "verdict":
		if _degats(id) > 0 and t < instant_impact():
			vies = mini(vies + _degats(id), au_plus)
		if str(verdict().get("revenantId", "")) == id and t < _instant_retour():
			vies = 0
	elif mode == "gadget" and _type_gadget() == "serviette" and str(vue.get("actifId", "")) == id and t < duree * 0.6:
		vies = maxi(vies - 1, 1)
	return vies


func joueur(id: String) -> Dictionary:
	return _joueurs.get(id, {})


func _type_gadget() -> String:
	return str(_dico(vue.get("gadget")).get("type", ""))


func phrase() -> String:
	if mode == "verdict" and t < instant_impact() + 0.15:
		return ""
	return str(vue.get("phrase", vue.get("regle", "")))


## Qui est à table, qui est sur le banc, la crème et la ficelle : d’après le serveur, sans animation.
func _poser_etat() -> void:
	for c: Convive in convives:
		var j: Dictionary = joueur(c.id)
		if j.is_empty():
			continue
		var avant_impact: bool = mode == "verdict" and t < instant_impact()
		var banc: bool = vies_de(c.id) <= 0
		if mode == "verdict" and bool(verdict().get("elimine", false)) and _degats(c.id) > 0 and t < instant_impact() + 0.85:
			banc = false    # il part tout à l’heure, en glissade
		if c.au_banc != banc:
			c.installer(banc)
		c.regler_creme(maxi(int(j.get("tartes", 0)) - (1 if avant_impact and _degats(c.id) > 0 else 0), 0))
		c.regler_ficelle(bool(j.get("ficele", false)) and not (mode == "gadget" and _type_gadget() == "ficelle" and _victime() == c and t < duree * 0.42))


func _victime() -> Convive:
	return convive(_dico(vue.get("gadget")).get("victimeId"))


# ---------------------------------------------------------------- début d’une vue

func _commencer(en_retard: bool) -> void:
	_angle_depart = canon.angle if canon != null and not en_retard else PI
	_camera_depart = _camera.transform
	_fondu = 0.0 if en_retard or not _dedans else 0.5
	onomatopee = ""
	if mode == "tir" or en_retard:
		_facon = RegieRoulette.de_du_coup(coup, 5)
	compte_tartes = 0
	compte_confettis = 0
	for n: Node3D in _projectiles:
		n.queue_free()
	_projectiles.clear()
	if _objet != null:
		_objet.queue_free()
		_objet = null
	if canon == null:
		return
	_tarte.visible = false
	_goutte.visible = false
	for c: Convive in convives:
		c.montrer_creme(0.0)
		c.pion.attente(false)
	_poser_etat()
	if etape == "jeu":
		Sons.musique("musique_plateau")
		Sons.tension(str(_dico(vue.get("manche")).get("titre", "")).begins_with("Dernière") or _debout().size() <= 2)
	else:
		Sons.tension(false)    # le classement final se lit au calme
	match mode:
		"charge":
			_preparer_charge()
		"choix":
			var a: Convive = convive(vue.get("actifId"))
			if a != null:
				a.pion.attente(true)
				if not en_retard:
					a.pion.rebondir()
					Sons.jouer("tour_joueur")
		"gadget":
			_objet = ModelesRoulette.piece(_type_gadget())
			_objet.visible = false
			_racine.add_child(_objet)
			if not en_retard:
				Sons.jouer("objet_utilise")


func _debout() -> Array[Convive]:
	return convives.filter(func(c: Convive) -> bool: return vies_de(c.id) > 0)


func _preparer_charge() -> void:
	var ch: Dictionary = _dico(vue.get("charge"))
	var tartes: int = int(ch.get("tartes", 0))
	var total: int = tartes + int(ch.get("confettis", 0))
	for k: int in range(total):
		var n: Node3D = ModelesRoulette.piece("tarte" if k < tartes else "boite_confettis")
		n.visible = false
		_racine.add_child(n)
		_projectiles.append(n)


# ---------------------------------------------------------------- à chaque image

func _process(delta_moteur: float) -> void:
	var delta: float = RegieRoulette.temps_reel(delta_moteur, _image_a)
	_image_a = Time.get_ticks_msec()
	if _racine == null or _ferme and not _dedans:
		return
	_t_scene += delta
	age_onomatopee += delta
	# le changement de phase rend la main à la caméra du plateau : la scène la reprend tant qu’elle est ouverte
	if _dedans and not _ferme and not _camera.current and not plateau.quai.visible:
		_camera.make_current()
	if canon != null:
		if not figee:
			t += delta
		_regler()
		_avant = t
	_textes.queue_redraw()


## Vrai une seule fois : quand le temps vient de franchir cet instant.
func _passe(instant: float) -> bool:
	return _avant < instant and t >= instant


func _regler() -> void:
	_humeurs_au_repos()
	var cadre: Transform3D = _cadre_large()
	gros_plan = 0.0
	sujet = null
	var ombre: float = OMBRE
	var centre: Vector3 = Vector3(0, 1.2, -0.6)
	var rayon: float = RegieRoulette.RAYON_TABLE * RegieRoulette.largeur(convives.size()) + 3.4
	canon.gonfle = move_toward(canon.gonfle, 1.0 if bool(vue.get("doubleCreme", false)) else 0.0, 0.05)
	canon.secousse = 0.0
	canon.regard = 0.0
	canon.ferme = 0.0
	match mode:
		"charge":
			cadre = _regler_charge()
		"choix":
			_canon_au_repos()
			_regler_choix()
		"gadget":
			_canon_au_repos()
			cadre = _regler_gadget()
		"tir":
			cadre = _regler_tir()
		"verdict":
			cadre = _regler_verdict()
		_:
			_canon_au_repos()
			if etape == "manche":
				cadre = _regler_manche()
	for c: Convive in convives:
		c.ecart = RegieRoulette.ecart(c.indice, sujet.indice, convives.size()) * gros_plan if sujet != null else 0.0
	if mode != "tir" and mode != "verdict":
		RegieRoulette.preparer(_prepares, convives.size())
		_prepares += 1
	if sujet != null and mode in ["tir", "verdict"]:
		ombre = lerpf(OMBRE, OMBRE_TIR, gros_plan)
		# la visée : le visage et la bouche du canon ; après le choc, le visage seul
		var visage: Vector3 = sujet.position + Vector3(0, 0.80 * sujet.pion._echelle_base, 0)
		var bouche: Vector3 = RegieRoulette.bouche(sujet.indice, convives.size())
		var serre: float = smoothstep(instant_impact(), instant_impact() + 0.4, t) if mode == "verdict" else 0.0
		centre = centre.lerp(visage.lerp(bouche, 0.5 * (1.0 - serre)), gros_plan)
		rayon = lerpf(rayon, lerpf(visage.distance_to(bouche) * 0.5 + 1.5, 2.0 * sujet.pion._echelle_base, serre), gros_plan)
	elif mode == "choix" and convive(vue.get("actifId")) != null:
		var actif: Convive = convive(vue.get("actifId"))
		var entre: float = smoothstep(0.0, 0.6, t)
		ombre = lerpf(OMBRE, OMBRE_CHOIX, entre)
		centre = centre.lerp(actif.position + Vector3(0, 0.9 * actif.pion._echelle_base, 0), entre)
		rayon = lerpf(rayon, 2.1 * actif.pion._echelle_base, entre)
	_marque.position = centre
	_projecteur.rayon_m = rayon
	_projecteur.regler(ombre, 0.0)
	if _fondu > 0.0 and t < _fondu:
		cadre = RegieRoulette.melanger(_camera_depart, cadre, smoothstep(0.0, _fondu, t))
	if sujet != null:
		cadre.origin.y += 0.9 * sujet.bond() * gros_plan
	_camera.transform = cadre


func _cadre_large() -> Transform3D:
	var c: Transform3D = RegieRoulette.ensemble(convives.size(), 0.0)
	c.origin += Vector3(0.22 * sin(_t_scene * 0.23), 0.10 * sin(_t_scene * 0.31), 0)
	return c


## Au repos : les pions regardent celui qui joue, et jettent un œil au canon de temps en temps.
func _humeurs_au_repos() -> void:
	var actif: Convive = convive(vue.get("actifId"))
	for c: Convive in convives:
		for h: String in Convive.HUMEURS:
			c.set(h, 0.0)
		var au_canon: bool = actif == null or c == actif or (c.indice + int(_t_scene / 2.3)) % 3 == 0
		c.regard = canon.bouche if au_canon else actif


func _canon_au_repos() -> void:
	var u: float = smoothstep(0.0, 1.3, t)
	canon.angle = lerp_angle(_angle_depart, PI, u) + 0.42 * sin(_t_scene * 0.7) * u
	canon.bascule = CanonTartes.REPOS + 3.0 * sin(_t_scene * 0.9)
	canon.regard = sin(_t_scene * 1.3)


# ---------------------------------------------------------------- la charge

func _regler_charge() -> Transform3D:
	var total: int = _projectiles.size()
	var ch: Dictionary = _dico(vue.get("charge"))
	var tartes: int = int(ch.get("tartes", 0))
	var temps: Array[float] = RegieRoulette.charge(duree, total)
	var bas: Vector3 = _racine.to_local(canon.entonnoir.global_position)
	canon.angle = lerp_angle(_angle_depart, PI, smoothstep(0.0, 0.8, t))
	canon.bascule = lerpf(CanonTartes.REPOS, -4.0, smoothstep(0.0, 0.5, t))
	compte_tartes = 0
	compte_confettis = 0
	for k: int in range(total):
		var n: Node3D = _projectiles[k]
		var part: float = temps[0] + temps[1] * k
		var rang: Vector3 = Vector3((float(k) - float(total - 1) * 0.5) * minf(0.98, 6.0 / total), bas.y + 1.45 + 0.05 * sin(_t_scene * 2.0 + k), bas.z)
		var u: float = clampf((t - part) / 0.40, 0.0, 1.0)
		n.visible = u < 1.0
		n.position = rang.lerp(bas, u) + Vector3(0, 1.1 * sin(PI * u), 0)
		var pousse: float = smoothstep(0.0, 1.0, (t - 0.15 - 0.05 * k) / 0.25)
		n.scale = Vector3.ONE * maxf(pousse * lerpf(0.92, 0.45, u * u), 0.001)
		n.rotation = Vector3(0.35, _t_scene * 0.8 + k, 0)
		if u >= 1.0:
			if k < tartes:
				compte_tartes += 1
			else:
				compte_confettis += 1
		if _passe(part + 0.40):
			canon.hoqueter(0.9)
			Sons.jouer("saut_case_%d" % (1 + k % 4) if k < tartes else "compteur_tic", k)
	var m: float = smoothstep(temps[2], temps[2] + 0.2, t) * (1.0 - smoothstep(temps[3] - 0.25, temps[3], t))
	canon.secousse = m
	canon.ferme = m
	canon.angle += TAU * smoothstep(temps[2], temps[3], t)
	if _passe(temps[2]):
		Sons.jouer("case_chaos")
	for k: int in range(3):
		if _passe(temps[2] + 0.18 + 0.32 * k):
			EffetsRoulette.fumee(_racine, canon.entonnoir.global_position, Vector3.UP, 8)
	for c: Convive in convives:
		c.regard = canon.entonnoir
		c.surprise = 0.6 * m
		c.recul = 0.35 * m
	var u_camera: float = smoothstep(0.0, 0.7, t) * (1.0 - smoothstep(temps[3] - 0.1, duree, t))
	gros_plan = u_camera
	return RegieRoulette.melanger(_cadre_large(), RegieRoulette.sur_canon(clampf(t / maxf(temps[3], 0.1), 0.0, 1.0)), u_camera)


# ---------------------------------------------------------------- le choix

func _regler_choix() -> void:
	var actif: Convive = convive(vue.get("actifId"))
	if actif == null:
		return
	# il hésite : il se penche vers le canon, se redresse
	actif.recul = -0.35 - 0.25 * sin(t * 1.3)
	if duree > 5.0 and _passe(duree - 3.2):
		Sons.jouer("minuteur_fin")


# ---------------------------------------------------------------- le tir

func _regler_tir() -> Transform3D:
	var cible: Convive = convive(vue.get("cibleId"))
	if cible == null:
		_canon_au_repos()
		return _cadre_large()
	var n: int = convives.size()
	var fin: float = RegieRoulette.arret(duree)
	var u: float = t / fin
	var avant: float = canon.angle
	canon.angle = RegieRoulette.angle_canon(u, _angle_depart, cible.indice, n, coup, duree)
	canon.bascule = lerpf(CanonTartes.REPOS, CanonTartes.VISE, smoothstep(0.0, 0.6, t))
	var lent: float = smoothstep(0.35, 0.85, u)
	if u > 0.70 and u < 0.88:    # il hésite : ses yeux trichent, ils vont déjà vers l’un, puis vers l’autre
		canon.regard = signf(sin((u - 0.70) * 70.0))
	canon.ferme = smoothstep(fin + 0.3, duree, t) * 0.55    # il vise
	for c: Convive in convives:
		c.regard = canon.bouche
		if vies_de(c.id) <= 0:
			c.bouche = 0.6 * lent    # sur le banc, on se régale
			continue
		var ecart: float = absf(angle_difference(canon.angle, RegieRoulette.angle_place(c.indice, n)))
		var frole: float = 1.0 - smoothstep(0.10, 0.50, ecart)
		c.peur = frole * lerpf(0.45, 1.0, lent)
		c.surprise = frole * lent
		var a_avant: float = angle_difference(avant, RegieRoulette.angle_place(c.indice, n))
		var a_ici: float = angle_difference(canon.angle, RegieRoulette.angle_place(c.indice, n))
		if t > _avant and u < 1.0 and absf(a_avant) < 0.8 and signf(a_avant) != signf(a_ici) and absf(a_ici) < 0.8:
			Sons.jouer("compteur_tic", c.indice)
	if _passe(fin):
		Sons.jouer("de_stop")
		Sons.baisser(26.0, maxf(duree - fin, 0.3) + 0.4)    # le silence
	if u >= 0.97:
		_tendre(cible, smoothstep(fin, duree, t))
	gros_plan = smoothstep(fin * 0.84, fin + 0.22, t)
	sujet = cible
	var pres: Transform3D = RegieRoulette.sur_convive(cible.indice, n, RegieRoulette.APPROCHE_VISEE * smoothstep(fin, duree, t))
	return RegieRoulette.melanger(RegieRoulette.ensemble(n, 0.8 * smoothstep(0.0, fin * 0.84, t)), pres, gros_plan)


## La cible attend le verdict : mains devant les yeux, dents serrées, ou tête rentrée. `u` : de l’arrêt au tir.
func _tendre(cible: Convive, u: float) -> void:
	cible.peur = 1.0
	if _facon < 0.45:
		cible.mains = 1.0
		cible.guette = smoothstep(0.55, 0.75, u)
	elif _facon < 0.8:
		cible.fermes = 1.0
		cible.dents = 1.0
	else:
		cible.surprise = 1.0
		cible.dents = 1.0
		cible.recul = 0.6
	for c: Convive in convives:
		if c != cible:
			c.regard = cible
			if vies_de(c.id) > 0:
				c.peur = 0.0
				c.surprise = 0.5


# ---------------------------------------------------------------- le verdict

func _regler_verdict() -> Transform3D:
	var v: Dictionary = verdict()
	var cible: Convive = convive(v.get("cibleId"))
	if cible == null:
		return _cadre_large()
	sujet = cible
	var tarte: bool = str(v.get("projectile", "")) == "tarte"
	var part: float = RegieRoulette.depart_coup(coup, duree)
	var choc: float = instant_impact()
	var elimine: bool = bool(v.get("elimine", false))
	var n: int = convives.size()
	canon.angle = RegieRoulette.angle_place(cible.indice, n)
	canon.bascule = CanonTartes.VISE
	canon.ferme = 1.0 if t > part and t < choc + 0.5 else (0.55 if t < part else 0.0)
	var fausse: bool = RegieRoulette.fausse_alerte(coup, duree) > 0.0
	if t < choc:
		_tendre(cible, 1.0)
		if fausse and t > 0.22 and t < part + 0.12:    # « ouf »… non
			cible.peur = 0.15
			cible.mains = 0.0
			cible.dents = 0.0
			cible.fermes = 0.0
			cible.recul = -0.3
			cible.bouche = 0.7
	if fausse and _passe(0.10):
		canon.hoqueter(1.6)
		EffetsRoulette.fumee(_racine, canon.bouche.global_position, RegieRoulette.direction(canon.angle), 6)
		Sons.jouer("clic_retour")
	if _passe(part):
		canon.tirer()
		EffetsRoulette.fumee(_racine, canon.bouche.global_position, RegieRoulette.direction(canon.angle), 14)
		Sons.jouer("saut_case_1")
		if not tarte:
			var vers: Vector3 = (cible.visage() - canon.bouche.global_position).normalized()
			EffetsRoulette.confettis(_racine, canon.bouche.global_position, vers + Vector3(0, 0.25, 0))
	var apres: float = t - choc
	if tarte:
		_faire_voler(cible, part, choc)
		_barbouiller(cible, apres, elimine)
	elif apres >= 0.0:
		_soulager(cible, apres)
	if _passe(choc):
		cible.choquer(1.0 if tarte else 0.35)
		if tarte:
			EffetsRoulette.creme(_racine, cible.visage() + cible.face() * 0.2, cible.face() + Vector3(0, 0.5, 0), 16 if int(v.get("degats", 1)) > 1 else 14)
			Sons.jouer("case_rouge")
		else:
			EffetsRoulette.confettis(_racine, cible.tete() + Vector3(0, 0.4, 0), Vector3.UP, 40)
			Sons.jouer("case_cadeau")
		onomatopee = ("DOUBLE SPLAF\u00A0!" if int(v.get("degats", 1)) > 1 else "SPLAF\u00A0!") if tarte else "POUF\u00A0!"
		age_onomatopee = 0.0
		_poser_etat()
	if elimine and _passe(choc + 1.15):
		cible.glisser_au_banc()
		Sons.jouer("blink_vol")
	if v.get("revenantId") != null and _passe(_instant_retour()):
		var revenant: Convive = convive(v["revenantId"])
		if revenant != null:
			revenant.revenir()
			Sons.jouer("pret")
	# le plan de réaction, puis toute la table ; plus tôt s’il y a quelque chose à y voir
	var retour: float = choc + 1.05 if elimine else (choc + 0.75 if v.get("revenantId") != null else maxf(choc + 1.45, duree - 1.0))
	gros_plan = 1.0 - smoothstep(retour, retour + 0.55, t)
	var pres: Transform3D = RegieRoulette.sur_convive(cible.indice, n, lerpf(RegieRoulette.APPROCHE_VISEE, 0.9, smoothstep(part + 0.25, choc + 0.5, t)))
	if apres >= 0.0 and apres < 0.35 and tarte:    # un seul tremblement, court
		var f: float = (1.0 - apres / 0.35) * 0.09
		pres.origin += pres.basis.x * f * sin(t * 70.0) + pres.basis.y * f * cos(t * 57.0)
	return RegieRoulette.melanger(_cadre_large(), pres, gros_plan)


## La tarte traverse la table au ralenti, s’écrase, reste collée un instant, puis l’assiette glisse et tombe.
func _faire_voler(cible: Convive, part: float, choc: float) -> void:
	var apres: float = t - choc
	_tarte.visible = t >= part and apres < 0.95
	if not _tarte.visible:
		return
	var depart: Vector3 = _racine.to_local(canon.bouche.global_position)
	var visage: Vector3 = _racine.to_local(cible.visage() + cible.face() * 0.34)
	var vers: Vector3 = (visage - depart).normalized()
	var base: Basis = Basis(Quaternion(Vector3.UP, vers))    # la crème en avant
	if apres < 0.0:
		var u: float = clampf((t - part) / (choc - part), 0.0, 1.0)
		# vite, puis presque arrêtée devant le nez, puis l’impact
		var x: float = lerpf(1.0 - pow(1.0 - u, 2.4), pow(u, 6.0), smoothstep(0.55, 1.0, u)) if u > 0.55 else 1.0 - pow(1.0 - u, 2.4)
		_tarte.position = depart.lerp(visage, x) + Vector3(0, 0.35 * sin(PI * x), 0)
		_tarte.basis = base.rotated(vers, t * 7.0).scaled(Vector3.ONE * lerpf(0.6, 1.0, minf(x * 2.0, 1.0)))
		return
	var chute: float = maxf(apres - 0.30, 0.0)
	_tarte.position = visage + Vector3(0, -2.6 * chute * chute - 0.25 * chute, 0) + cible.face() * chute * 0.5
	_tarte.basis = Basis(Quaternion(Vector3.UP, -cible.face())).rotated(cible.global_basis.x, -chute * 2.4).scaled(Vector3(1.0, 0.55, 1.0))


## Après le SPLAF : le visage disparaît sous la crème, puis les yeux reviennent, un clignement, une dernière goutte.
func _barbouiller(cible: Convive, apres: float, elimine: bool) -> void:
	if apres < 0.0:
		return
	for c: Convive in convives:
		if c != cible:
			c.regard = cible
			c.surprise = 0.7 * (1.0 - smoothstep(0.4, 0.8, apres))
			c.bouche = smoothstep(0.45, 0.7, apres) * 0.9
	cible.montrer_creme(1.35 * smoothstep(0.0, 0.08, apres) * (1.0 - 0.28 * smoothstep(0.08, 0.3, apres)) * (1.0 - smoothstep(1.7, 2.3, apres)))
	cible.fermes = 1.0 if apres < 0.62 or (apres > 0.86 and apres < 0.98) else 0.0
	cible.surprise = 1.0 if apres >= 0.62 and apres < 1.6 else 0.0
	var tombe: float = apres - 1.15
	_goutte.visible = RegieRoulette.goutte(coup) and not elimine and tombe >= 0.0 and tombe < 0.55
	if _goutte.visible:
		var haut: Vector3 = _racine.to_local(cible.tete() + cible.face() * 0.45)
		_goutte.position = haut + Vector3(0, 0.25 - 3.4 * tombe * tombe, 0)
	if RegieRoulette.goutte(coup) and not elimine:
		if _passe(instant_impact() + 1.55):
			Sons.jouer("compteur_tic", 2)
			cible.choquer(0.12)
		if tombe > 0.38 and tombe < 0.55:
			cible.fermes = 1.0


## Des confettis seulement : il ouvre un œil, comprend, et saute de joie ; la table rit.
func _soulager(cible: Convive, apres: float) -> void:
	cible.fermes = 1.0 if apres < 0.35 else 0.0
	cible.surprise = 0.8 if apres >= 0.35 and apres < 0.75 else 0.0
	cible.bouche = smoothstep(0.6, 0.8, apres)
	if _passe(instant_impact() + 0.75):
		cible.pion.feter(1)
	for c: Convive in convives:
		if c == cible:
			continue
		c.regard = cible
		c.bouche = smoothstep(0.3, 0.6, apres) * 0.9
		if _passe(instant_impact() + 0.5 + 0.13 * c.indice):
			c.pion.rebondir()


# ---------------------------------------------------------------- les gadgets

func _regler_gadget() -> Transform3D:
	var actif: Convive = convive(vue.get("actifId"))
	if actif == null or _objet == null:
		return _cadre_large()
	var n: int = convives.size()
	var type: String = _type_gadget()
	var fin: float = duree - 0.55
	var u: float = clampf((t - 0.45) / maxf(fin - 0.45, 0.3), 0.0, 1.0)    # le gag lui-même
	var la: float = smoothstep(0.1, 0.35, t) * (1.0 - smoothstep(fin - 0.15, fin + 0.1, t))
	var visage: Vector3 = _racine.to_local(actif.visage())
	var face: Vector3 = actif.face()
	var droite: Vector3 = actif._visage.global_basis.x.normalized()
	var tenu: Vector3 = visage + face * 0.55 + droite * 0.75 * cote_libre(actif) - Vector3(0, 0.25, 0)
	sujet = actif
	_objet.visible = la > 0.02
	_objet.position = tenu
	_objet.rotation = Vector3(0, actif.pion.rotation.y, 0)
	_objet.scale = Vector3.ONE * maxf(la, 0.001) * actif.pion._echelle_base
	for c: Convive in convives:
		if c != actif:
			c.regard = actif
	var cadre: Transform3D = RegieRoulette.portrait(actif.indice, n, u)
	match type:
		"loupe":
			var pose: float = smoothstep(0.0, 0.18, u)
			_objet.position = tenu.lerp(_racine.to_local(actif.pion._yeux[1].global_position) - face * 0.04 - Vector3(0, 0.17 * actif.pion._echelle_base, 0), pose)
			actif.grand_oeil = pose * (1.0 - smoothstep(0.88, 1.0, u))
			actif.recul = -0.8 * pose
			actif.regard = canon.bouche
			actif.bouche = 0.8 if u > 0.55 and u < 0.88 else 0.0
			canon.angle = lerp_angle(canon.angle, RegieRoulette.angle_place(actif.indice, n), smoothstep(0.0, 0.5, t))
		"serviette":
			_objet.position = tenu.lerp(visage + face * 0.42 + droite * 0.34 * sin(t * 15.0), smoothstep(0.0, 0.12, u) * (1.0 - smoothstep(0.62, 0.75, u)))
			actif.fermes = 1.0 if u < 0.66 else 0.0
			if u > 0.5:
				actif.regler_creme(0)
			if _passe(duree * 0.6):
				EffetEtincelles.jaillir(_racine, visage, ModelesRoulette.LAMPE, 16)
				Sons.jouer("case_bleue")
			actif.bouche = smoothstep(0.7, 0.8, u)
		"gouteur":
			cadre = _gag_gouteur(actif, u, tenu, visage, face)
		"double_creme":
			var dessus: Vector3 = _racine.to_local(canon.entonnoir.global_position) + Vector3(0, 1.0, 0)
			_objet.position = tenu.lerp(dessus, smoothstep(0.0, 0.25, u))
			var presse: float = absf(sin(u * PI * 3.0)) * smoothstep(0.25, 0.35, u)
			_objet.rotation.x = PI * smoothstep(0.05, 0.3, u)    # tête en bas au-dessus de l’entonnoir
			_objet.scale *= Vector3(1.3 - 0.3 * presse, 1.3 + 0.2 * presse, 1.3 - 0.3 * presse)
			if u < 0.35:
				canon.gonfle = 0.0
			for k: int in range(3):
				if _passe(0.45 + (fin - 0.45) * (0.34 + 0.2 * k)):
					canon.hoqueter(1.2)
					EffetsRoulette.creme(_racine, canon.entonnoir.global_position + Vector3(0, 0.3, 0), Vector3.UP, 10)
					Sons.jouer("saut_case_%d" % (k + 1))
			actif.bouche = 0.9
			for c: Convive in convives:
				if c != actif and vies_de(c.id) > 0:
					c.surprise = 0.9 * smoothstep(0.3, 0.5, u)
			sujet = null
			cadre = RegieRoulette.sur_canon(u)
		"ficelle":
			cadre = _gag_ficelle(actif, tenu, n)
	gros_plan = smoothstep(0.0, 0.5, t) * (1.0 - smoothstep(fin, duree, t))
	return RegieRoulette.melanger(_cadre_large(), cadre, gros_plan)


## La cuillère plonge dans le canon, ressort avec le projectile, et il goûte : miam, ou éternuement de confettis.
func _gag_gouteur(actif: Convive, u: float, tenu: Vector3, visage: Vector3, face: Vector3) -> Transform3D:
	var n: int = convives.size()
	canon.angle = lerp_angle(canon.angle, RegieRoulette.angle_place(actif.indice, n), smoothstep(0.0, 0.5, t))
	canon.bascule = CanonTartes.VISE
	var trou: Vector3 = _racine.to_local(canon.bouche.global_position)
	var va: float = smoothstep(0.05, 0.25, u) * (1.0 - smoothstep(0.35, 0.55, u))
	var bouche: Vector3 = visage + face * 0.45 - Vector3(0, 0.35, 0)
	_objet.position = tenu.lerp(bouche, smoothstep(0.35, 0.55, u)).lerp(trou, va)
	var tarte: bool = str(_dico(vue.get("gadget")).get("montre", "")) == "tarte"
	_tarte.visible = tarte and u > 0.30 and u < 0.60
	if _tarte.visible:
		_tarte.position = _objet.position + Vector3(0, 0.55, 0)
		_tarte.basis = Basis.IDENTITY.scaled(Vector3.ONE * 0.55)
	actif.bouche = 1.0 if u > 0.42 and u < 0.60 else 0.0
	var gobe: float = 0.45 + (duree - 0.55 - 0.45) * 0.60
	if _passe(gobe):
		if tarte:
			Sons.jouer("case_bleue")
			EffetsRoulette.creme(_racine, actif.visage() - Vector3(0, 0.3, 0), actif.face(), 10)
		else:
			Sons.jouer("case_cadeau")
			actif.choquer(0.5)
			EffetsRoulette.confettis(_racine, actif.visage() - Vector3(0, 0.3, 0), actif.face(), 50)
		onomatopee = "MIAM\u00A0!" if tarte else "ATCHOUM\u00A0!"
		age_onomatopee = 0.0
	if t > gobe:
		actif.fermes = 1.0 if t < gobe + 0.5 else 0.0
		if tarte:
			actif.montrer_creme(0.42)
	return RegieRoulette.portrait(actif.indice, n, u * 0.6)


## La pelote part en cloche, et la victime se retrouve saucissonnée.
func _gag_ficelle(actif: Convive, tenu: Vector3, n: int) -> Transform3D:
	var victime: Convive = _victime()
	if victime == null:
		return _cadre_large()
	var arrive: float = duree * 0.42
	var x: float = smoothstep(0.4, arrive, t)
	var but: Vector3 = _racine.to_local(victime.visage())
	_objet.visible = t < arrive and t > 0.1
	_objet.position = tenu.lerp(but, x) + Vector3(0, 2.0 * sin(PI * x), 0)
	_objet.rotation = Vector3(t * 9.0, t * 5.0, 0)
	if _passe(arrive):
		victime.ligoter()
		victime.choquer(0.4)
		Sons.jouer("piege")
	if t > arrive:
		victime.surprise = 1.0 if t < arrive + 0.6 else 0.0
		victime.dents = 1.0 if t > arrive + 0.6 else 0.0
		actif.bouche = 0.9
	victime.regard = _objet if t < arrive else actif
	sujet = victime
	return RegieRoulette.portrait(victime.indice, n, 0.4)


# ---------------------------------------------------------------- fin de manche

func _regler_manche() -> Transform3D:
	var gagnant: Convive = convive(vue.get("gagnantId"))
	if gagnant == null:
		return _cadre_large()
	sujet = gagnant
	for c: Convive in convives:
		c.regard = gagnant
		c.bouche = 0.8 if c == gagnant or t > 1.0 else 0.0
		if c != gagnant and _passe(1.2 + 0.15 * c.indice):
			c.pion.rebondir()
	if _passe(0.35):
		Sons.jouer("victoire_manche")
		gagnant.pion.feter(2)
		EffetsRoulette.confettis(_racine, gagnant.tete() + Vector3(0, 0.6, 0), Vector3.UP, 70)
	if _passe(2.4):
		gagnant.pion.feter(1)
	gros_plan = smoothstep(0.0, 0.8, t) * (1.0 - smoothstep(maxf(duree - 1.4, 2.6), maxf(duree - 0.7, 3.2), t))
	return RegieRoulette.melanger(_cadre_large(), RegieRoulette.portrait(gagnant.indice, convives.size(), smoothstep(0.5, 3.0, t)), gros_plan)
