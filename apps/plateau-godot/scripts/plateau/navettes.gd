class_name Navettes
extends Node3D
## Les trois navettes. Rien ne vole au-dessus du plateau (décision du 22/12/2026) : un quai au sol par quartier, un
## vaisseau par ligne, et sous chaque quai une trappe. Navette ouverte : son vaisseau est posé sur son quai de départ,
## feu allumé. Navette fermée : le quai seul, feu éteint. Un trajet plonge dans la planète et ressort au quai
## d’arrivée (`TrajetNavette`) ; pour le plateau, c’est un lien direct, un seul pas.
##
## Tout mouvement passe par `poser(num, quai, u)` : u = 0, le vaisseau est posé ; u = 1, il est sous la trappe refermée.
## Le vaisseau rétrécit pour passer dans la trappe, et ne monte jamais plus haut que posé.

const MODELES: String = "res://assets/modeles/"
## Vaisseau de chaque ligne : tous différents, pour se reconnaître de loin. Avant vers +X.
const VAISSEAUX: Dictionary = {1: "arrosoir", 2: "longue_vue", 3: "conserve"}
const OUVERT: Color = Color("7BFFE8")
const ETEINT: Color = Color("5A5F9E")
const PLANCHE: Color = Color("D98A55")
const RAYON_CASE: float = 1.05
## Hauteur (m) du plus haut vaisseau posé, au-dessus de l’aire de pose (testée sur les modèles).
const HAUT_VAISSEAU: float = 2.2
const NUIT: Color = Color("0E1652")
const BRUME: Color = Color("B9C2F0")
## Un vaisseau sort de sa trappe ou s’y enfonce, quand une navette ouvre ou ferme (s).
const DUREE_TRAPPE: float = 0.8
## Trappe ouverte : rayon du disque et de son liseré, hauteur au-dessus de l’aire de pose du quai (m).
const RAYON_TRAPPE: float = 1.3
const LISERE: float = 0.12
const HAUT_TRAPPE: float = 0.02
## Taille du vaisseau quand il passe la trappe, puis au fond.
const ECHELLE_PASSAGE: float = 0.46
const ECHELLE_FOND: float = 0.38
## Profondeur du fond (m) : le vaisseau et son passager y sont entièrement sous la trappe.
const PROFONDEUR: float = 1.35
const TREMBLEMENT: float = 0.05

var donnees: DonneesPlateau
var ouvertes: Array[int] = []
var quais: Dictionary = {}         # id du quai -> Node3D
var vaisseaux: Dictionary = {}     # navette -> Node3D (posé à quai, visible si la navette est ouverte)
var _postes: Dictionary = {}       # id du quai -> Vector3 (aire de pose)
var _trappes: Dictionary = {}      # id du quai -> Node3D (disque et liseré, échelle = ouverture)
var _sieges: Dictionary = {}       # navette -> Vector3 (ancre « Pion », repère du vaisseau)
var _feux: Dictionary = {}         # navette -> StandardMaterial3D du feu du quai de départ
var _anneaux: Dictionary = {}      # navette -> MeshInstance3D autour de la case d’embarquement
var _mouvements: Dictionary = {}   # navette -> Tween


## Courbe d’un objet léger dans les airs (l’œil du Blink qui change de place).
static func point_courbe(a: Vector3, b: Vector3, levee: float, t: float) -> Vector3:
	var ctrl: Vector3 = (a + b) * 0.5 + Vector3(0, 2.0 * levee, 0)
	var u: float = 1.0 - t
	return a * (u * u) + ctrl * (2.0 * u * t) + b * (t * t)


## Coroutine (voir `Tranches`).
func construire(d: DonneesPlateau, terrain: Terrain) -> void:
	donnees = d
	for q: Dictionary in d.quais:
		await Tranches.ceder(self)
		_quai(q, terrain)
	for n: Dictionary in d.navettes:
		await Tranches.ceder(self)
		_vaisseau(int(n["id"]))
		_anneau(int(n["id"]), str(n["de"]))
	afficher_ouvertes([], false)


## Altitude d’un quai : juste au-dessus de la plus haute bosse du sol, pour qu’aucune touffe de terre ne le traverse.
func _altitude(q: Dictionary, terrain: Terrain) -> float:
	var haut: float = -1e9
	for r: float in [0.0, 1.0, 1.7]:
		for i: int in range(8):
			var p: Vector2 = Vector2(float(q["x"]), float(q["y"])) + Vector2.from_angle(TAU * i / 8.0) * r
			if terrain.dans_ile(p):
				haut = maxf(haut, terrain.hauteur_maillage(p.x, p.y))
	return haut if haut > -1e8 else float(q["z"])


## Un quai : sa rampe descend vers le chemin, et une passerelle de planches mène à chaque case desservie.
func _quai(q: Dictionary, terrain: Terrain) -> void:
	var c: Vector3 = Vector3(float(q["x"]), _altitude(q, terrain), float(q["y"]))
	var cases: Array[Vector3] = []
	for role: String in ["depart", "arrivee"]:
		if q.has(role):
			cases.append(donnees.position_case(str((q[role] as Dictionary)["case"])))
	var vise: Vector3 = Vector3.ZERO
	for p: Vector3 in cases:
		vise += p / cases.size()
	var quai: Node3D = OutilsMesh.modele(MODELES + "quai.glb", true, 3.0)
	quai.name = "Quai_%s" % str(q["id"]).capitalize()
	quai.position = c
	quai.rotation.y = atan2(vise.x - c.x, vise.z - c.z)
	add_child(quai)
	quais[str(q["id"])] = quai
	_postes[str(q["id"])] = _ancre(quai, "Navette", Vector3(0, 0.42, 0))
	_trappe(str(q["id"]))
	var pied: Vector3 = _ancre(quai, "Embarquement", Vector3(0, 0.05, 2.75))
	for p: Vector3 in cases:
		_passerelle(pied, p)
	if q.has("depart"):
		_feu(int((q["depart"] as Dictionary)["navette"]), _ancre(quai, "Feu", Vector3(1.18, 2.42, -1.18)))


## Position (repère du plateau) d’une ancre du modèle ; `secours`, dans le repère du modèle, si elle manque.
func _ancre(modele: Node3D, nom_ancre: String, secours: Vector3) -> Vector3:
	var a: Node3D = modele.find_child(nom_ancre, true, false) as Node3D
	var local: Vector3 = secours
	if a != null:
		local = Vector3.ZERO
		var n: Node3D = a
		while n != null and n != modele:
			local = n.transform * local
			n = n.get_parent() as Node3D
	return modele.transform * local


func _passerelle(pied: Vector3, case_: Vector3) -> void:
	var axe: Vector3 = Vector3(pied.x - case_.x, 0, pied.z - case_.z)
	var bord: Vector3 = case_ + axe.normalized() * RAYON_CASE + Vector3(0, 0.02, 0)
	var n: int = maxi(2, roundi(bord.distance_to(pied) / 0.36))
	for i: int in range(n):
		var boite: BoxMesh = BoxMesh.new()
		boite.size = Vector3(0.9, 0.12, 0.26)
		var m: MeshInstance3D = OutilsMesh.primitive(boite, PLANCHE, true, 2.5)
		m.position = bord.lerp(pied, (float(i) + 0.5) / n)
		m.rotation.y = atan2(axe.x, axe.z)
		add_child(m)


func _feu(num: int, p: Vector3) -> void:
	var s: SphereMesh = SphereMesh.new()
	s.radius = 0.2
	s.height = 0.4
	s.radial_segments = 16
	s.rings = 8
	var m: MeshInstance3D = OutilsMesh.primitive(s, ETEINT, true, 2.5)
	var mat: StandardMaterial3D = StandardMaterial3D.new()
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.albedo_color = ETEINT
	m.material_override = mat
	m.position = p
	m.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(m)
	_feux[num] = mat


func _vaisseau(num: int) -> void:
	var v: Node3D = OutilsMesh.modele("%s%s.glb" % [MODELES, VAISSEAUX.get(num, "arrosoir")], true, 3.0)
	v.name = "Vaisseau_%d" % num
	add_child(v)
	vaisseaux[num] = v
	_sieges[num] = _ancre(v, "Pion", Vector3(0, 1.18, 0))


## Disque de nuit cerné de brume, posé sur le quai : ce qui passe dessous disparaît, sans percer le modèle.
func _trappe(quai_id: String) -> void:
	var t: Node3D = Node3D.new()
	t.name = "Trappe_%s" % quai_id.capitalize()
	for couche: Array in [[RAYON_TRAPPE + LISERE, BRUME, 0.0], [RAYON_TRAPPE, NUIT, 0.008]]:
		var c: CylinderMesh = CylinderMesh.new()
		c.top_radius = float(couche[0])
		c.bottom_radius = float(couche[0])
		c.height = 0.01
		c.radial_segments = 40
		var m: MeshInstance3D = MeshInstance3D.new()
		m.mesh = c
		var mat: StandardMaterial3D = StandardMaterial3D.new()
		mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		mat.albedo_color = couche[1]
		m.material_override = mat
		m.position.y = float(couche[2])
		m.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		t.add_child(m)
	t.position = (_postes[quai_id] as Vector3) + Vector3(0, HAUT_TRAPPE, 0)
	t.visible = false
	add_child(t)
	_trappes[quai_id] = t


func _anneau(num: int, case_id: String) -> void:
	var tor: TorusMesh = TorusMesh.new()
	tor.inner_radius = 1.3
	tor.outer_radius = 1.48
	tor.rings = 36
	tor.ring_segments = 6
	var a: MeshInstance3D = MeshInstance3D.new()
	a.mesh = tor
	var mat: StandardMaterial3D = StandardMaterial3D.new()
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.albedo_color = OUVERT
	a.material_override = mat
	a.position = donnees.position_case(case_id) + Vector3(0, 0.05, 0)
	a.scale = Vector3(1, 0.3, 1)
	a.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	a.visible = false
	add_child(a)
	_anneaux[num] = a


# ---------------------------------------------------------------- repères

func quai_depart(num: int) -> String:
	return str(_ligne(num).get("quaiDepart", ""))


func quai_arrivee(num: int) -> String:
	return str(_ligne(num).get("quaiArrivee", ""))


func _ligne(num: int) -> Dictionary:
	for n: Dictionary in donnees.navettes:
		if int(n["id"]) == num:
			return n
	return {}


## Aire de pose d’un quai (repère du plateau).
func poste(quai_id: String) -> Vector3:
	return _postes[quai_id]


## Pied de la rampe d’un quai, là où le pion prend son élan.
func embarcadere(quai_id: String) -> Vector3:
	return _ancre(quais[quai_id], "Embarquement", Vector3(0, 0.05, 2.75))


## Place du passager, là où le vaisseau se trouve en ce moment.
func siege(num: int) -> Vector3:
	return (vaisseaux[num] as Node3D).transform * (_sieges[num] as Vector3)


## Navette ouverte dont le vaisseau attend à ce quai (0 : le quai est libre).
func au_quai(quai_id: String) -> int:
	for num: int in ouvertes:
		if quai_depart(num) == quai_id:
			return num
	return 0


func _cap(quai_id: String) -> float:
	for q: Dictionary in donnees.quais:
		if str(q["id"]) == quai_id:
			return float(q["cap"])
	return 0.0


# ---------------------------------------------------------------- mouvement

## Place du vaisseau à l’étape `u` de sa plongée (fonction pure, testée) : { ouverture de la trappe, echelle, descente
## (m), tremblement }. La trappe s’ouvre, le vaisseau rétrécit jusqu’à y tenir, descend, puis la trappe se referme.
static func etape(u: float) -> Dictionary:
	var ouverture: float = smoothstep(0.0, 0.25, u) * (1.0 - smoothstep(0.86, 1.0, u))
	var passage: float = smoothstep(0.12, 0.42, u)
	var chute: float = clampf((u - 0.40) / 0.46, 0.0, 1.0)
	chute *= chute    # il part doucement, puis tombe
	return {
		"ouverture": ouverture,
		"echelle": lerpf(lerpf(1.0, ECHELLE_PASSAGE, passage), ECHELLE_FOND, chute),
		"descente": PROFONDEUR * chute,
		"tremblement": TREMBLEMENT * smoothstep(0.0, 0.08, u) * (1.0 - smoothstep(0.3, 0.45, u)),
	}


## Met la navette `num` au quai `quai_id`, à l’étape `u` de sa plongée.
func poser(num: int, quai_id: String, u: float) -> void:
	var e: Dictionary = etape(u)
	var v: Node3D = vaisseaux[num]
	var tremble: float = float(e["tremblement"])
	v.position = (_postes[quai_id] as Vector3) + Vector3(sin(u * 190.0) * tremble, -float(e["descente"]), cos(u * 230.0) * tremble)
	v.rotation_degrees.y = _cap(quai_id) + 200.0 * smoothstep(0.35, 0.9, u)
	v.scale = Vector3.ONE * float(e["echelle"])
	v.visible = u < 0.99
	var t: Node3D = _trappes[quai_id]
	var o: float = float(e["ouverture"])
	t.visible = o > 0.01
	t.scale = Vector3(maxf(o, 0.01), 1.0, maxf(o, 0.01))


## Plongée (`de` 0, `a` 1) ou sortie (`de` 1, `a` 0) en `duree` secondes, après `delai`.
func bouger(num: int, quai_id: String, de: float, a: float, duree: float, delai: float = 0.0) -> Tween:
	arreter(num)
	var t: Tween = create_tween()
	_mouvements[num] = t
	if delai > 0.0:
		t.tween_interval(delai)
	t.tween_method(func(u: float) -> void: poser(num, quai_id, u), de, a, duree)
	return t


func arreter(num: int) -> void:
	if _mouvements.has(num) and (_mouvements[num] as Tween).is_valid():
		(_mouvements[num] as Tween).kill()
	_mouvements.erase(num)


## Met les vaisseaux des navettes `liste` à leur quai de départ, et fait plonger les autres. Sans effet si rien ne
## change : l’état du serveur est réappliqué souvent. `animer` faux : ils sont posés ou retirés d’un coup.
func afficher_ouvertes(liste: Array[int], animer: bool = true) -> void:
	for num: int in vaisseaux.keys():
		var ouverte: bool = liste.has(num)
		(_feux[num] as StandardMaterial3D).albedo_color = OUVERT if ouverte else ETEINT
		(_anneaux[num] as Node3D).visible = ouverte
		if ouverte != ouvertes.has(num) or not animer:
			if animer and is_inside_tree():
				bouger(num, quai_depart(num), 1.0 if ouverte else 0.0, 0.0 if ouverte else 1.0, DUREE_TRAPPE)
			else:
				_ranger(num, ouverte)
	ouvertes = liste.duplicate()


## Vaisseau posé à son quai de départ, visible ou non, trappe fermée.
func _ranger(num: int, visible_: bool) -> void:
	arreter(num)
	poser(num, quai_depart(num), 0.0)
	(vaisseaux[num] as Node3D).visible = visible_


## Remet tout en place d’un coup : un trajet a été interrompu.
func retablir() -> void:
	for t: Node3D in _trappes.values():
		t.visible = false
	for num: int in vaisseaux.keys():
		_ranger(num, ouvertes.has(num))


## Fin d’un trajet : le vaisseau replonge au quai d’arrivée, et chaque navette ouverte ressort à son quai de départ.
func rentrer(num: int, chasse: int) -> void:
	var arrivee: String = quai_arrivee(num)
	var t: Tween = bouger(num, arrivee, 0.0, 1.0, DUREE_TRAPPE, 0.2)
	if ouvertes.has(num):
		t.tween_method(func(u: float) -> void: poser(num, quai_depart(num), u), 1.0, 0.0, DUREE_TRAPPE)
	if chasse != 0:
		bouger(chasse, arrivee, 1.0, 0.0, DUREE_TRAPPE, 0.2 + DUREE_TRAPPE + 0.1)
