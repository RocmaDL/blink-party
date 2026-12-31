class_name OmbresPeintes
extends RefCounted
## Ombres du décor immobile, calculées une seule fois puis lues comme une image par le sol, le chemin et les cases
## (`shaders/toon_commun.gdshaderinc`). Le soleil ne bouge pas : en qualités moyenne et basse, l’ombre du décor reste donc
## exacte, sans refaire chaque image le rendu des ombres. Ce qui bouge (pions, vaisseaux) n’y figure pas : les pions
## gardent leur disque d’ombre.

## Le plateau est photographié en TUILES × TUILES carrés : une photo d’un seul tenant demandait 50 Mo de plus au moteur.
const TUILES: int = 2
const ATLAS: int = 2048
## Plus haut que cela (m), un objet de la place de départ projette une ombre mais n’en reçoit pas : vu du dessus, il
## cacherait le sol qui est derrière lui.
const HAUT_RECEPTEUR: float = 1.2
const BLANC: String = """shader_type spatial;
render_mode specular_disabled, ambient_light_disabled, fog_disabled;
void fragment() { ALBEDO = vec3(1.0); }
void light() { DIFFUSE_LIGHT += vec3(ATTENUATION); }
"""

static var _image: ImageTexture = null


static func pretes() -> bool:
	return _image != null


## Le plateau change : l’image de l’ancien ne vaut plus rien, elle sera refaite sur le nouveau.
static func oublier() -> void:
	_image = null
	activer(false)


## Montre ou cache les ombres peintes (elles restent en mémoire).
static func activer(oui: bool) -> void:
	var cadre: Vector4 = _cadre if oui and _image != null else Vector4.ZERO
	RenderingServer.global_shader_parameter_set("ombres_cadre", cadre)


static var _cadre: Vector4 = Vector4.ZERO


## Photographie le plateau du dessus, en noir et blanc, soleil et ombres allumés. Rien ne change à l’écran : la
## fenêtre principale n’est pas redessinée pendant ce temps. `cote_px` : côté de l’image gardée.
static func peindre(plateau: Node3D, cote_px: int = 2048) -> bool:
	if DisplayServer.get_name() == "headless" or plateau.terrain == null:
		return false
	var decor: Node3D = plateau._racine_decor
	var soleil: DirectionalLight3D = plateau.soleil
	var remettre: Array[Callable] = []
	var changer: Callable = func(o: Object, p: StringName, v: Variant) -> void:
		var avant: Variant = o.get(p)
		remettre.append(func() -> void: o.set(p, avant))
		o.set(p, v)
	# seuls restent le décor immobile et le soleil
	for n: Node in plateau.get_children():
		if n is Node3D:
			changer.call(n, "visible", n == decor or n == soleil)
	for n: Node3D in _mobiles(plateau):
		changer.call(n, "visible", false)
	var blanc: ShaderMaterial = ShaderMaterial.new()
	blanc.shader = Shader.new()
	blanc.shader.code = BLANC
	var sol: Array[Node] = [plateau.terrain, plateau.chemins]
	sol.append_array(plateau.cases.values())
	var bas: Array[Node] = [plateau.place_depart]    # reçoit aussi, sauf ce qui y est haut (l’arche)
	var recepteurs: Array[MeshInstance3D] = []
	var boite: AABB = AABB()
	for n: Node in decor.find_children("*", "GeometryInstance3D", true, false):
		var g: GeometryInstance3D = n as GeometryInstance3D
		if not g.is_visible_in_tree():
			continue
		var place: AABB = g.global_transform * g.get_aabb()
		if _fait_partie(g, sol) or (place.size.y < HAUT_RECEPTEUR and _fait_partie(g, bas)):
			changer.call(g, "material_override", blanc)
			boite = place if recepteurs.is_empty() else boite.merge(place)
			if g is MeshInstance3D:
				recepteurs.append(g)
		elif g.cast_shadow == GeometryInstance3D.SHADOW_CASTING_SETTING_OFF:
			changer.call(g, "visible", false)
		else:
			changer.call(g, "cast_shadow", GeometryInstance3D.SHADOW_CASTING_SETTING_SHADOWS_ONLY)
	var cote: float = maxf(boite.size.x, boite.size.z) + 1.0
	var centre: Vector3 = boite.get_center()
	changer.call(soleil, "shadow_enabled", true)
	changer.call(soleil, "directional_shadow_max_distance", boite.size.y + 24.0)
	changer.call(soleil, "directional_shadow_fade_start", 1.0)
	var vue: SubViewport = SubViewport.new()
	vue.size = Vector2i(cote_px, cote_px) / TUILES
	vue.msaa_3d = Viewport.MSAA_DISABLED
	var camera: Camera3D = Camera3D.new()
	camera.projection = Camera3D.PROJECTION_ORTHOGONAL
	camera.size = cote / TUILES
	camera.near = 0.1
	camera.far = boite.size.y + 24.0
	camera.environment = Environment.new()
	camera.environment.background_mode = Environment.BG_COLOR
	camera.environment.background_color = Color.WHITE
	vue.add_child(camera)
	plateau.add_child(vue)
	camera.current = true
	RenderingServer.directional_shadow_atlas_set_size(ATLAS, true)
	var ecran: RID = plateau.get_viewport().get_viewport_rid()
	RenderingServer.viewport_set_update_mode(ecran, RenderingServer.VIEWPORT_UPDATE_DISABLED)
	var photo: Image = Image.create_empty(cote_px, cote_px, false, Image.FORMAT_L8)
	for i: int in range(TUILES * TUILES):
		var t: Vector2i = Vector2i(i % TUILES, i / TUILES)
		var decalage: Vector2 = (Vector2(t) + Vector2(0.5, 0.5) - Vector2.ONE * TUILES * 0.5) * cote / TUILES
		camera.global_transform = Transform3D(Basis(Vector3.RIGHT, -PI / 2.0), Vector3(centre.x + decalage.x, boite.end.y + 12.0, centre.z + decalage.y))
		camera.force_update_transform()    # sinon la position ne part qu’à l’image suivante
		vue.render_target_update_mode = SubViewport.UPDATE_ONCE
		RenderingServer.force_draw(false)
		var tuile: Image = vue.get_texture().get_image()
		if tuile == null or tuile.is_empty():
			photo = null
			break
		tuile.convert(Image.FORMAT_L8)
		photo.blit_rect(tuile, Rect2i(Vector2i.ZERO, tuile.get_size()), t * tuile.get_size())
	RenderingServer.viewport_set_update_mode(ecran, RenderingServer.VIEWPORT_UPDATE_WHEN_VISIBLE)
	remettre.reverse()
	for r: Callable in remettre:
		r.call()
	plateau.remove_child(vue)
	vue.free()
	if photo == null:
		return false
	_image = ImageTexture.create_from_image(photo)
	_cadre = Vector4(centre.x - cote * 0.5, centre.z - cote * 0.5, 1.0 / cote, 1.0)
	RenderingServer.global_shader_parameter_set("ombres_sol", _image)
	for mi: MeshInstance3D in recepteurs:
		recevoir(mi)
	return true


## Le matériau de ce maillage lit les ombres peintes.
static func recevoir(mi: MeshInstance3D) -> void:
	if mi.mesh == null:
		return
	for s: int in range(mi.mesh.get_surface_count()):
		var mat: ShaderMaterial = mi.get_active_material(s) as ShaderMaterial
		if mat != null and mat.shader == OutilsMesh.TOON:
			mat.set_shader_parameter("ombre_peinte", true)


static func _fait_partie(g: Node, racines: Array[Node]) -> bool:
	return racines.any(func(r: Node) -> bool: return r != null and (r == g or r.is_ancestor_of(g)))


## Ce qui bouge sur le plateau : leur ombre n’est pas peinte.
static func _mobiles(plateau: Node3D) -> Array[Node3D]:
	var res: Array[Node3D] = []
	if plateau.fleches != null:
		res.append(plateau.fleches)
	if plateau.marqueur_blink() != null:
		res.append(plateau.marqueur_blink())
	if plateau.navettes != null and "vaisseaux" in plateau.navettes:
		for v: Node3D in (plateau.navettes.vaisseaux as Dictionary).values():
			res.append(v)
	# le Tournesol change de côté, les Pousses naissent et fanent : leur ombre peinte resterait derrière elles
	for cle: String in plateau.quartiers:
		var plante: Node = (plateau.quartiers[cle] as Node).find_child("Plante", true, false)
		if plante != null:
			res.append(plante)
	if plateau.pousses != null:
		res.append(plateau.pousses)
	return res
