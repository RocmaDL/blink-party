class_name Decoupe
extends RefCounted
## Un personnage de mini-jeu en découpe de bois peint : la silhouette de son dessin, épaisse, avec un liseré crème et la tranche en
## bois. Les dessins sont ceux de la page (`donnees/personnages.json`, écrit par `npm run personnages` dans apps/web) : ils sont
## tracés à l’exécution, le projet ne pèse donc pas une image de plus.

const Formes = preload("res://scripts/plateau/formes.gd")
const CHEMIN: String = "res://donnees/personnages.json"
const INCONNU: String = ""
const MIRA: String = "mira"
const LISERE: Color = Color("FFF3D6")
const TRANCHE: Color = Color("C96F45")
## Liseré autour du dessin et épaisseur du bois, en part du côté.
const BORD: float = 0.030
const EPAISSEUR: float = 0.085
## Finesse du dessin, assez pour le grand plan ; la silhouette, elle, se lit sur un petit tracé.
const COTE: int = 640
const COTE_SILHOUETTE: int = 144
## Deux points plus proches que cela (cm) n’en font qu’un : sinon, la découpe a des triangles trop minces et des fentes.
const PAS_CONTOUR: float = 0.45
## Coin de l’image peint couleur bois : la tranche et le dos y prennent leur teinte.
const COIN: float = 0.05

static var _dessins: Dictionary = {}
static var _formes: Dictionary = {}
static var _images: Dictionary = {}


static func dessin(id: String) -> Dictionary:
	if _dessins.is_empty():
		var lu: Variant = JSON.parse_string(FileAccess.get_file_as_string(CHEMIN))
		_dessins = lu if typeof(lu) == TYPE_DICTIONARY else {}
	return _dessins.get(id, _dessins.get(INCONNU, {}))


static func teinte(id: String) -> Color:
	return Color(str(dessin(id).get("teinte", "#FFF3D6")))


static func connus() -> Array[String]:
	dessin(INCONNU)
	var res: Array[String] = []
	res.assign(_dessins.keys())
	return res


## La découpe, d’un mètre de côté, debout dans le plan (x, y), le dessin vers +Z.
static func piece(id: String, contour_px: float = 3.0) -> MeshInstance3D:
	var m: MeshInstance3D = MeshInstance3D.new()
	m.mesh = forme(id)
	m.material_override = OutilsMesh.toon(Color.WHITE, true, image(id), contour_px)
	return m


static func forme(id: String) -> ArrayMesh:
	if not _formes.has(id):
		var f: RefCounted = Formes.new()
		for contour: PackedVector2Array in silhouette(id):
			f.plaque(contour, -EPAISSEUR * 0.5, EPAISSEUR * 0.5, Color.WHITE, Color.BLACK)
		_formes[id] = pour_contour(_mailler(f))
	return _formes[id]


static func image(id: String) -> Texture2D:
	if not _images.has(id):
		var fond: Image = Image.create(COTE, COTE, false, Image.FORMAT_RGBA8)
		fond.fill(LISERE)
		var trace: Image = _tracer(id, COTE)
		if trace != null:
			fond.blend_rect(trace, Rect2i(Vector2i.ZERO, trace.get_size()), Vector2i.ZERO)
		fond.fill_rect(Rect2i(0, 0, int(COTE * COIN), int(COTE * COIN)), TRANCHE)
		fond.generate_mipmaps()
		_images[id] = ImageTexture.create_from_image(fond)
	return _images[id]


## Taille les découpes une à une, `pause` secondes entre deux gestes : d’un bloc, elles figeraient l’écran à l’arrivée de la roue
## (0,4 s sur le PC, davantage dans un navigateur).
static func preparer(arbre: SceneTree, pause: float) -> void:
	for id: String in connus():
		for geste: Callable in [forme.bind(id), image.bind(id)]:
			await arbre.create_timer(pause).timeout
			geste.call()


## Contours extérieurs du dessin et de son liseré, en mètres, le milieu à l’origine et y vers le haut.
static func silhouette(id: String) -> Array[PackedVector2Array]:
	var res: Array[PackedVector2Array] = []
	var petit: Image = _tracer(id, COTE_SILHOUETTE)
	if petit == null:
		return res
	var plein: BitMap = BitMap.new()
	plein.create_from_image_alpha(petit, 0.3)
	for brut: PackedVector2Array in plein.opaque_to_polygons(Rect2i(Vector2i.ZERO, petit.get_size()), 0.7):
		var points: PackedVector2Array = PackedVector2Array()
		for p: Vector2 in brut:
			points.append(Vector2(p.x / COTE_SILHOUETTE - 0.5, 0.5 - p.y / COTE_SILHOUETTE) * 100.0)    # en centimètres : Geometry2D arrondit au centième
		for large: PackedVector2Array in Geometry2D.offset_polygon(points, BORD * 100.0, Geometry2D.JOIN_ROUND):
			if not Geometry2D.is_polygon_clockwise(large):
				_reunir(res, large)
	for i: int in range(res.size()):
		res[i] = _alleger(res[i])
	return res


## Le contour en mètres, sans les points qui n’apportent rien.
static func _alleger(contour: PackedVector2Array) -> PackedVector2Array:
	var garde: PackedVector2Array = PackedVector2Array()
	for p: Vector2 in contour:
		if garde.is_empty() or garde[garde.size() - 1].distance_to(p) > PAS_CONTOUR:
			garde.append(p)
	while garde.size() > 3 and garde[0].distance_to(garde[garde.size() - 1]) <= PAS_CONTOUR:
		garde.remove_at(garde.size() - 1)
	var i: int = 0
	while i < garde.size() and garde.size() > 3:    # un point au milieu d’une ligne droite
		var avant: Vector2 = garde[posmod(i - 1, garde.size())]
		var apres: Vector2 = garde[(i + 1) % garde.size()]
		if Geometry2D.get_closest_point_to_segment(garde[i], avant, apres).distance_to(garde[i]) < 0.06:
			garde.remove_at(i)
		else:
			i += 1
	for k: int in range(garde.size()):
		garde[k] *= 0.01
	return garde


## Deux morceaux dont les liserés se touchent n’en font qu’un.
static func _reunir(tous: Array[PackedVector2Array], nouveau: PackedVector2Array) -> void:
	var courant: PackedVector2Array = nouveau
	for i: int in range(tous.size() - 1, -1, -1):
		if Geometry2D.intersect_polygons(tous[i], courant).is_empty():
			continue
		for m: PackedVector2Array in Geometry2D.merge_polygons(tous[i], courant):
			if not Geometry2D.is_polygon_clockwise(m):    # les trous restent bouchés par le liseré
				courant = m
				break
		tous.remove_at(i)
	tous.append(courant)


static func _tracer(id: String, cote: int) -> Image:
	var svg: String = str(dessin(id).get("svg", ""))
	var image_: Image = Image.new()
	var large: float = maxf(float(svg.get_slice(" width=\"", 1).get_slice("\"", 0)), 1.0) if svg.contains(" width=\"") else 1.0
	if svg == "" or image_.load_svg_from_string(svg, cote / large) != OK:
		push_warning("Personnage de mini-jeu illisible : %s" % id)
		return null
	image_.convert(Image.FORMAT_RGBA8)
	if image_.get_width() != cote or image_.get_height() != cote:
		image_.resize(cote, cote, Image.INTERPOLATE_LANCZOS)
	return image_


## Le devant lit l’image à sa place ; la tranche et le dos lisent le coin couleur bois.
static func _mailler(f: RefCounted) -> ArrayMesh:
	var sommets: PackedVector3Array = f._sommets
	var normales: PackedVector3Array = f._normales
	var uv: PackedVector2Array = PackedVector2Array()
	for i: int in range(sommets.size()):
		if normales[i].z > 0.9:
			uv.append(Vector2(clampf(sommets[i].x + 0.5, 0.004, 0.996), clampf(0.5 - sommets[i].y, 0.004, 0.996)))
		else:
			uv.append(Vector2.ONE * COIN * 0.5)
	var arr: Array = []
	arr.resize(Mesh.ARRAY_MAX)
	arr[Mesh.ARRAY_VERTEX] = sommets
	arr[Mesh.ARRAY_NORMAL] = normales
	arr[Mesh.ARRAY_TEX_UV] = uv
	var m: ArrayMesh = ArrayMesh.new()
	m.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
	return m


## Copie du maillage dont le contour suit bien une planche mince. `OutilsMesh` pèse les normales par la surface des faces : sur
## une planche, la grande face l’emporte et le trait disparaît du bord. Ici, c’est l’angle de chaque face au sommet qui compte.
static func pour_contour(src: ArrayMesh) -> ArrayMesh:
	var arr: Array = src.surface_get_arrays(0)
	var sommets: PackedVector3Array = arr[Mesh.ARRAY_VERTEX]
	var sommes: Dictionary = {}
	for t: int in range(0, sommets.size(), 3):
		var a: Vector3 = sommets[t]
		var b: Vector3 = sommets[t + 1]
		var c: Vector3 = sommets[t + 2]
		var n: Vector3 = (c - a).cross(b - a).normalized()
		for coin: Array in [[a, b, c], [b, c, a], [c, a, b]]:
			var cle: Vector3i = Vector3i(((coin[0] as Vector3) * 1000.0).round())
			var angle: float = ((coin[1] as Vector3) - (coin[0] as Vector3)).angle_to((coin[2] as Vector3) - (coin[0] as Vector3))
			sommes[cle] = (sommes.get(cle, Vector3.ZERO) as Vector3) + n * angle
	var lisses: PackedVector3Array = PackedVector3Array()
	for v: Vector3 in sommets:
		lisses.append((sommes[Vector3i((v * 1000.0).round())] as Vector3).normalized())
	arr[Mesh.ARRAY_CUSTOM0] = lisses.to_byte_array().to_float32_array()
	var m: ArrayMesh = ArrayMesh.new()
	m.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr, [], {}, OutilsMesh.FORMAT_LISSE)
	return m
