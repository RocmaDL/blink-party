class_name MarquesEvenement
extends Node3D
## Ce qui reste posé sur le plateau tant qu’un événement compte (Floraison, Grand arrosage, Jour de trêve…), pour qu’on
## comprenne le tour sans avoir vu l’annonce. Refait depuis `EtatPublic.evenement` : une télé rechargée le retrouve.
## Tout est au sol ou plus bas qu’un pion, à côté des cases : ni symbole ni pion caché.
## Un code pour toutes les marques : anneau argent, des pièces à prendre ; saumon qui bat, danger ; jaune, une place
## possible du Blink.

const TURQUOISE: Color = Color("7BFFE8")
const JAUNE: Color = Color("FFD23F")
const SAUMON: Color = Color("FF6B4A")
const ARGENT: Color = Color("DCE3FF")
const NUIT: Color = Color("0E1652")
const EAU: Color = Color("4FA8FF")
const LAMPE: Color = Color("FFF3D6")
const ROSE_FLEUR: Color = Color("F7699F")
const COLIS: String = "res://assets/modeles/paquet.glb"
const DE: String = "res://assets/modeles/de.glb"
const CITROUILLE: String = "res://assets/modeles/citrouille.glb"
const PIECE: String = "res://assets/pictos/piece.svg"
const Formes = preload("res://scripts/plateau/formes.gd")
## Anneau autour d’une case, un peu au-dessus de celui des navettes (1,30 à 1,48 m) : les deux se voient.
const ANNEAU_INT: float = 1.06
const ANNEAU_EXT: float = 1.36
const RAYON_EAU: float = 1.42
## La citrouille géante pousse derrière le Potager, au fond de l’image : ni la Clairière ni une case ne passent derrière elle.
const TAILLE_CITROUILLE: float = 6.4
const RECUL_CITROUILLE: float = 10.6    # m derrière la case la plus lointaine
const ECART_CITROUILLE: float = 2.0     # m à droite du milieu de la carte
## Le petit Potager a une Serre au milieu du bord du fond : la citrouille pousse à sa droite, contre l’île.
const PIED_CITROUILLE: Dictionary = {"potager": Vector3(11.5, -3.0, -20.5)}
const NOMS_QUARTIERS: Dictionary = {"potager": "Potager", "observatoire": "Observatoire", "port": "Port", "verger": "Verger", "clairiere": "Clairière",
	"grue": "Quai de la Grue", "lanternes": "Quai des Lanternes", "caisses": "Quai aux Caisses", "jetee": "Jetée"}

static var _courante: MarquesEvenement = null

var plateau: Plateau
var donnees: Dictionary = {}
var cle: String = ""
## Faux pendant qu’une scène montre elle-même ces objets en grand. À part de `visible`, que le plateau remet à vrai
## pour tous ses enfants quand il remplace le quai.
var suivis_visibles: bool = true:
	set(v):
		suivis_visibles = v
		_process(0.0)
var _suivis: Array[Dictionary] = []       # [{ noeud, id ("" : joueur actif), cote }]
var _cases_bleues: Array[String] = []     # cases rouges passées au bleu
var _anneaux: Array[MultiMeshInstance3D] = []
var _fleurs: MultiMeshInstance3D = null
var _poses_fleurs: Array[Transform3D] = []
var _eau: MultiMeshInstance3D = null
var _objets: Array[Node3D] = []


## Pose les marques de `ev` (`EvenementPublic` ou `DonneesSceneEvenement`), ou retire celles qui restent si `ev` est
## vide. Sans effet si rien ne change : l’état est réappliqué souvent. Renvoie les marques en place, ou null.
static func actualiser(p: Plateau, ev: Dictionary) -> MarquesEvenement:
	var ancienne: MarquesEvenement = _courante if is_instance_valid(_courante) and _courante.plateau == p else null
	var voulue: String = _cle(ev)
	if ancienne != null and ancienne.cle == voulue:
		return ancienne
	if ancienne != null:
		ancienne.retirer()
	_courante = null
	if voulue == "" or p.donnees == null or not p.complet:
		return null
	var m: MarquesEvenement = MarquesEvenement.new()
	m.name = "MarquesEvenement"
	m.plateau = p
	m.donnees = ev
	m.cle = voulue
	p.add_child(m)
	m._construire()
	_courante = m
	return m


static func _cle(ev: Dictionary) -> String:
	if ev.is_empty():
		return ""
	return "%s|%s|%s|%s|%s" % [ev.get("id", ""), ev.get("quartier", ""), ev.get("cases", []), ev.get("joueurs", []), ev.get("valeur", "")]


## Cases visées, celles que ce plateau connaît.
func cases_visees() -> Array[String]:
	var res: Array[String] = []
	var l: Variant = donnees.get("cases", [])
	if typeof(l) == TYPE_ARRAY:
		for c: Variant in (l as Array):
			if plateau.donnees.a_case(str(c)):
				res.append(str(c))
	return res


func _construire() -> void:
	match str(donnees.get("id", "")):
		"floraison":
			_poser_anneaux(cases_visees(), ARGENT)
			_poser_fleurs(cases_visees())
		"grand_arrosage":
			_poser_anneaux(cases_visees(), SAUMON, true)
		"colis_perdu":
			_poser_anneaux(cases_visees(), ARGENT)
			for c: String in cases_visees():
				_poser_colis(c)
		"vote_blink":
			_poser_anneaux(cases_visees(), JAUNE)
			_nommer(cases_visees())
		"blink_brade":
			_poser_prix()
		"jour_bleu":
			_cases_bleues = cases_rouges(plateau.donnees)
			colorer(plateau, _cases_bleues, "bleue")
		"vent_dans_le_dos":
			for id: Variant in donnees.get("joueurs", []):
				var paire: Node3D = Node3D.new()
				for i: int in range(2):
					var d: Node3D = _petit_de(0.48, 5 if i == 0 else 3)
					d.position = Vector3(0.34 - 0.62 * i, 0.0, -0.2 * i)
					paire.add_child(d)
				_suivre(paire, str(id), 1.32)
		"un_de_pour_tous":
			_suivre(_petit_de(0.62, int(donnees.get("valeur", 1))), "", 1.35)
		"citrouille_geante":
			var c: Node3D = OutilsMesh.modele(CITROUILLE, true, 4.0)
			c.position = pied_citrouille(plateau.donnees)
			c.rotation.y = 0.5
			c.scale = Vector3.ONE * TAILLE_CITROUILLE
			_ajouter(c)


## Les cases viennent de reprendre leur visage (`Plateau.montrer_nouveautes`) : une trêve en cours repasse les rouges au bleu.
static func repeindre(p: Plateau) -> void:
	if is_instance_valid(_courante) and _courante.plateau == p and str(_courante.donnees.get("id", "")) == "jour_bleu" and _courante.cle != "-":
		_courante._cases_bleues = cases_rouges(p.donnees)
		colorer(p, _courante._cases_bleues, "bleue")


## Cases rouges en ce moment, dans l’ordre des cases : aucune tant que leur palier n’est pas ouvert.
static func cases_rouges(d: DonneesPlateau) -> Array[String]:
	var res: Array[String] = []
	for cid: String in d.ordre_ids:
		if d.navette_de_case(cid) == 0 and d.type_visible(cid) == "rouge":
			res.append(cid)
	return res


static func pied_citrouille(d: DonneesPlateau) -> Vector3:
	if PIED_CITROUILLE.has(d.id):
		return PIED_CITROUILLE[d.id]
	var carte: Rect2 = d.etendue()
	return Vector3(carte.get_center().x + ECART_CITROUILLE, -6.0, carte.position.y - RECUL_CITROUILLE)


# ---------------------------------------------------------------- pose

func _ajouter(n: Node3D) -> void:
	add_child(n)
	_objets.append(n)


## Un seul nœud par couleur pour tout un quartier : un liseré nuit dessous, l’anneau dessus.
func _poser_anneaux(cases: Array[String], couleur: Color, bat: bool = false) -> void:
	if cases.is_empty():
		return
	for couche: int in range(2):
		var tor: TorusMesh = TorusMesh.new()
		tor.inner_radius = ANNEAU_INT - (0.05 if couche == 0 else 0.0)
		tor.outer_radius = ANNEAU_EXT + (0.05 if couche == 0 else 0.0)
		tor.rings = 40
		tor.ring_segments = 6
		var mat: StandardMaterial3D = StandardMaterial3D.new()
		mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		mat.albedo_color = NUIT if couche == 0 else couleur
		var poses: Array[Transform3D] = []
		for cid: String in cases:
			var large: float = 1.22 if cid == plateau.case_blink else 1.0
			poses.append(Transform3D(Basis.from_scale(Vector3(large, 0.35, large)), plateau.donnees.position_case(cid) + Vector3(0, 0.05 + 0.03 * couche, 0)))
		var m: MultiMeshInstance3D = _multi(tor, mat, poses)
		_anneaux.append(m)
		if bat and couche == 1:
			var t: Tween = m.create_tween().set_loops()
			t.tween_property(mat, "albedo_color", Color("FFB39E"), 0.7).set_trans(Tween.TRANS_SINE)
			t.tween_property(mat, "albedo_color", couleur, 0.7).set_trans(Tween.TRANS_SINE)


func _multi(maillage: Mesh, mat: Material, poses: Array[Transform3D]) -> MultiMeshInstance3D:
	var mm: MultiMesh = MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.mesh = maillage
	mm.instance_count = poses.size()
	for i: int in range(poses.size()):
		mm.set_instance_transform(i, poses[i])
	var m: MultiMeshInstance3D = MultiMeshInstance3D.new()
	m.multimesh = mm
	m.material_override = mat
	m.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(m)
	return m


## Deux bouquets par case, du côté opposé à la caméra : ni la case ni un pion n’est derrière eux.
func _poser_fleurs(cases: Array[String]) -> void:
	for cid: String in cases:
		var c: Vector3 = plateau.donnees.position_case(cid)
		var yaw: float = _yaw(cid)
		for cote: float in [-1.0, 1.0]:
			var ang: float = yaw + PI + cote * deg_to_rad(38.0)
			var p: Vector3 = c + Vector3(sin(ang), 0, cos(ang)) * 1.52
			p.y = _sol(p, c.y)
			_poses_fleurs.append(Transform3D(Basis(Vector3.UP, ang * 3.0).scaled(Vector3.ONE * 1.35), p))
	var mat: ShaderMaterial = OutilsMesh.toon(Color.WHITE, false)
	mat.set_shader_parameter("couleur_sommet", true)
	_fleurs = _multi(Formes.fleurs(ROSE_FLEUR, LAMPE), mat, _poses_fleurs)


## Les fleurs poussent l’une après l’autre le long du chemin.
func pousser(u: float) -> void:
	if _fleurs == null:
		return
	var n: int = _poses_fleurs.size()
	for i: int in range(n):
		var v: float = clampf(u * 1.8 - 0.8 * float(i) / maxf(n - 1, 1), 0.0, 1.0)
		var e: float = maxf(1.0 - pow(1.0 - v, 3.0) + 0.18 * sin(v * PI), 0.01)
		_fleurs.multimesh.set_instance_transform(i, _poses_fleurs[i].scaled_local(Vector3.ONE * e))


func _poser_colis(cid: String) -> void:
	var c: Node3D = OutilsMesh.modele(COLIS, true, 3.5)
	var yaw: float = _yaw(cid)
	var p: Vector3 = plateau.donnees.position_case(cid) + Vector3(sin(yaw + PI + 0.62), 0, cos(yaw + PI + 0.62)) * 1.5
	p.y = _sol(p, p.y)
	c.position = p
	c.rotation.y = yaw + 0.3
	c.scale = Vector3.ONE * 0.95
	_ajouter(c)


## Nom du quartier de chaque case, celui que proposent les téléphones. `EtiquettesPions` l’écrit à l’écart, au bout d’un trait : posé
## devant la case, il couvrait le plateau et le Blink.
func _nommer(cases: Array[String]) -> void:
	for cid: String in cases:
		plateau.interface.etiquettes.lieux.append({"texte": str(NOMS_QUARTIERS.get(plateau.donnees.quartier(cid), "")), "case": cid})


## Remise au pied du Blink, devant sa case : « −8 » et une pièce.
func _poser_prix() -> void:
	if not plateau.donnees.a_case(plateau.case_blink):
		return
	var yaw: float = _yaw(plateau.case_blink)
	var n: Node3D = Node3D.new()
	n.position = plateau.donnees.position_case(plateau.case_blink) + Vector3(sin(yaw), 0, cos(yaw)) * 2.0 + Vector3(0, 0.45, 0)
	n.rotation.y = yaw
	var l: Label3D = Label3D.new()
	l.text = "\u2212%d" % int(donnees.get("valeur", 0))
	l.font = Polices.titre(800)
	l.font_size = 150
	l.pixel_size = 0.0062
	l.outline_size = 44
	l.modulate = LAMPE
	l.outline_modulate = NUIT
	l.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	l.position = Vector3(0.12, 0, 0)
	n.add_child(l)
	var s: Sprite3D = Sprite3D.new()
	s.texture = load(PIECE) as Texture2D
	s.pixel_size = 0.72 / maxf(float(s.texture.get_width()), 1.0)
	s.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
	s.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	s.position = Vector3(0.56, 0, 0)
	n.add_child(s)
	_ajouter(n)


## Change l’habit d’une liste de cases. Les cases rouges deviennent bleues le temps du Jour de trêve : le « +4 » se lit
## sur la case, sans rien à retenir.
static func colorer(p: Plateau, liste: Array, type: String, rebond: bool = false) -> void:
	for cid: String in liste:
		var c: CasePlateau = p.cases.get(cid) as CasePlateau
		if c == null or c.type_case == type:
			continue
		if cid == p.case_blink:
			c.type_case = type      # l’habit du Blink reste ; la case prendra le bon à son départ
			continue
		c.configurer(type, p.donnees.angle(cid))
		if rebond:
			c.arret()


func _petit_de(cote: float, valeur: int) -> Node3D:
	var pivot: Node3D = Node3D.new()
	var d: Node3D = OutilsMesh.modele(DE, true, 3.0)
	d.scale = Vector3.ONE * cote / De3D.TAILLE
	d.position.y = cote * 0.5
	d.quaternion = orientation_de(valeur)
	pivot.add_child(d)
	return pivot


## La face `valeur` sur le dessus, un peu tournée vers la caméra : c’est la face qu’on voit d’en haut.
static func orientation_de(valeur: int) -> Quaternion:
	var n: Vector3 = De3D.FACES[clampi(valeur, 1, 6)]
	return Quaternion(Vector3.UP, 0.3) * _tourner(n, Vector3(0.0, 0.94, 0.34).normalized())


static func _tourner(a: Vector3, b: Vector3) -> Quaternion:
	return Quaternion(Vector3.RIGHT, PI) if a.dot(b) < -0.999 else Quaternion(a, b)


## `noeud` reste au pied du pion `id` (vide : le joueur dont c’est le tour), à `cote` mètres sur sa droite.
func _suivre(noeud: Node3D, id: String, cote: float) -> void:
	_ajouter(noeud)
	_suivis.append({"noeud": noeud, "id": id, "cote": cote})
	_process(0.0)


func _process(_delta: float) -> void:
	for s: Dictionary in _suivis:
		var n: Node3D = s["noeud"]
		var pion: Pion = plateau.pions.get(str(s["id"]) if str(s["id"]) != "" else plateau.actif_id) as Pion
		n.visible = suivis_visibles and pion != null and pion.visible and plateau.camera != null
		if not n.visible:
			continue
		var yaw: float = plateau.camera.global_rotation.y
		var a: float = minf(pion.scale.x, 1.0)
		var p: Vector3 = pion.position + Vector3(cos(yaw), 0, -sin(yaw)) * float(s["cote"]) * a + Vector3(sin(yaw), 0, cos(yaw)) * 0.35
		n.position = p
		n.rotation.y = yaw
		n.scale = Vector3.ONE * a


# ---------------------------------------------------------------- vie des marques

## Objet principal (colis, étiquette, citrouille), pour que la scène l’anime.
func objet() -> Node3D:
	return _objets[0] if not _objets.is_empty() else null


## L’eau du Grand arrosage : une nappe sous chaque case du quartier, `u` de 0 (rien) à 1 (haute).
func monter_l_eau(u: float) -> void:
	var cases: Array[String] = cases_visees()
	if _eau == null:
		var disque: CylinderMesh = CylinderMesh.new()
		disque.top_radius = RAYON_EAU
		disque.bottom_radius = RAYON_EAU
		disque.height = 0.05
		disque.radial_segments = 32
		disque.rings = 0
		var mat: StandardMaterial3D = StandardMaterial3D.new()
		mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		mat.albedo_color = EAU
		var poses: Array[Transform3D] = []
		for cid: String in cases:
			poses.append(Transform3D.IDENTITY)
		_eau = _multi(disque, mat, poses)
	for i: int in range(cases.size()):
		var large: float = maxf(u, 0.01) * (1.0 + 0.03 * sin(u * 20.0 + i))
		_eau.multimesh.set_instance_transform(i, Transform3D(Basis.from_scale(Vector3(large, 1, large)), plateau.donnees.position_case(cases[i]) + Vector3(0, 0.02 + 0.10 * u, 0)))


## Tout se range en 0,4 s, puis les cases retrouvent leur couleur.
func retirer() -> void:
	cle = "-"
	if is_instance_valid(plateau.interface):
		plateau.interface.etiquettes.lieux.clear()
	if _courante == self:
		_courante = null
	for cid: String in _cases_bleues:
		colorer(plateau, [cid], plateau.donnees.type_visible(cid), true)
	_cases_bleues.clear()
	_suivis.clear()
	if not is_inside_tree():
		queue_free()
		return
	var t: Tween = create_tween().set_parallel(true)
	t.tween_interval(0.4)
	for o: Node3D in _objets:
		if is_instance_valid(o):
			t.tween_property(o, "scale", Vector3.ONE * 0.01, 0.35).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_IN)
	for m: MultiMeshInstance3D in _anneaux:
		t.tween_property(m, "position:y", -0.4, 0.35)
	if _fleurs != null:
		t.tween_method(func(u: float) -> void: pousser(u), 1.0, 0.0, 0.4)
	if _eau != null:
		t.tween_method(func(u: float) -> void: monter_l_eau(u), 1.0, 0.0, 0.4)
	t.chain().tween_callback(queue_free)


# ---------------------------------------------------------------- repères

func _yaw(cid: String) -> float:
	return deg_to_rad(plateau.donnees.angle(cid))


func _sol(p: Vector3, defaut: float) -> float:
	return plateau.terrain.hauteur_maillage(p.x, p.z) if plateau.terrain != null else defaut
