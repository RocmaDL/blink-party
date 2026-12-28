class_name Cage
extends Node3D
## La prison du Chaos : des barreaux autour du pion, qui restent jusqu’au tour qu’il passe (effet « prison » de l’état). Un seul
## maillage une fois posée ; les barreaux ne sont séparés que le temps de tomber.

const NOM: String = "Cage"
const FER: Color = Color("3A3F5C")
const RAYON: float = 0.98
const HAUT: float = 2.25
const BARREAUX: int = 7
const HAUT_CHUTE: float = 9.0

static var _fondu: ArrayMesh
var _entiere: MeshInstance3D
var _en_chute: Array[MeshInstance3D] = []


static func de(pion: Pion) -> Cage:
	var c: Node = pion.get_node_or_null(NOM)
	return c as Cage if c != null and not c.is_queued_for_deletion() else null


## Met la cage d’accord avec l’état : posée ou retirée, d’un coup quand la télé vient d’être rechargée.
static func regler(pion: Pion, enferme: bool, anime: bool) -> void:
	var c: Cage = de(pion)
	if enferme and c == null:
		poser(pion, false)
	elif not enferme and c != null:
		c.ouvrir(anime)


## `tombe` : les barreaux tombent un à un, puis le couvercle ; environ une demi-seconde.
static func poser(pion: Pion, tombe: bool) -> Cage:
	var c: Cage = de(pion)
	if c != null:
		return c
	c = Cage.new()
	c.name = NOM
	pion.add_child(c)
	if tombe:
		c._tomber()
	return c


func _init() -> void:
	if _fondu == null:
		var st: SurfaceTool = SurfaceTool.new()
		for i: int in range(BARREAUX):
			st.append_from(_barreau(), 0, Transform3D(Basis.IDENTITY, _place(i)))
		st.append_from(_cercle(), 0, Transform3D(Basis.IDENTITY, Vector3(0, HAUT, 0)))
		_fondu = st.commit()
	_entiere = OutilsMesh.primitive(_fondu, FER, true, 3.0)
	add_child(_entiere)


static func _barreau() -> CylinderMesh:
	var m: CylinderMesh = CylinderMesh.new()
	m.top_radius = 0.06
	m.bottom_radius = 0.06
	m.height = HAUT
	m.radial_segments = 7
	m.rings = 1
	return m


static func _cercle() -> TorusMesh:
	var m: TorusMesh = TorusMesh.new()
	m.inner_radius = RAYON - 0.1
	m.outer_radius = RAYON + 0.1
	m.rings = 26
	m.ring_segments = 6
	return m


## Sept barreaux, un nombre impair décalé d’un demi-pas : son visage (+Z) tombe toujours entre deux.
static func _place(i: int) -> Vector3:
	var a: float = TAU * (i + 0.5) / BARREAUX + PI * 0.5
	return Vector3(cos(a) * RAYON, HAUT * 0.5, sin(a) * RAYON)


func _tomber() -> void:
	_entiere.visible = false
	for i: int in range(BARREAUX):
		var b: MeshInstance3D = OutilsMesh.primitive(_barreau(), FER, true, 3.0)
		add_child(b)
		_en_chute.append(b)
		b.position = _place(i) + Vector3(0, HAUT_CHUTE, 0)
		var t: Tween = b.create_tween()
		t.tween_interval(0.03 * i)
		t.tween_property(b, "position:y", HAUT * 0.5, 0.2).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)
		if i % 2 == 0:    # sept fois le même coup en un quart de seconde ferait une crécelle
			t.tween_callback(Sons.jouer.bind("prison_barreau"))
	var couvercle: MeshInstance3D = OutilsMesh.primitive(_cercle(), FER, true, 3.0)
	add_child(couvercle)
	_en_chute.append(couvercle)
	couvercle.position.y = HAUT + HAUT_CHUTE
	var c: Tween = couvercle.create_tween()
	c.tween_interval(0.34)
	c.tween_property(couvercle, "position:y", HAUT, 0.18).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)
	c.tween_callback(Sons.jouer.bind("prison_barreau"))
	c.tween_callback(_fermer)


func _fermer() -> void:
	for b: MeshInstance3D in _en_chute:
		b.queue_free()
	_en_chute.clear()
	_entiere.visible = true


## La peine est faite : la cage s’envole d’un trait.
func ouvrir(anime: bool = true) -> void:
	_fermer()
	name = NOM + "_ouverte"    # une autre peut se poser aussitôt
	if not anime:
		queue_free()
		return
	Sons.jouer("prison_barreau")
	var t: Tween = create_tween()
	t.tween_property(self, "position:y", -0.12, 0.1)
	t.tween_property(self, "position:y", 12.0, 0.5).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)
	t.tween_callback(queue_free)
