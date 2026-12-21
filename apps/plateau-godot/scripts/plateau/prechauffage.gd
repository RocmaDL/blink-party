class_name Prechauffage
extends RefCounted
## Pré-chauffe des shaders toon et contour : deux micro-maillages (un par format de sommets que le
## plateau utilise : couleurs de sommet pour le terrain, normales lissées dans CUSTOM0 pour les
## modèles à contour) sont dessinés pendant la construction progressive, tant que le quai est
## seul visible. Le premier affichage du plateau ne compile alors plus ces variantes d’un coup.
## Les maillages font quelques centièmes de mètre, loin devant la caméra, et disparaissent après
## quelques images : le rendu visible ne change pas.

const IMAGES_VISIBLES: int = 3
const TAILLE_M: float = 0.02
const DISTANCE_M: float = 6.0


## Coroutine : ajoute les maillages sous `racine`, attend quelques images, les retire.
static func lancer(racine: Node3D, camera: Camera3D) -> void:
	if racine == null or camera == null or not racine.is_inside_tree():
		return
	var devant: Vector3 = camera.global_position - camera.global_transform.basis.z * DISTANCE_M
	var noeuds: Array[MeshInstance3D] = []
	noeuds.append(_terrain(devant))
	if OutilsMesh.contours_actifs:
		noeuds.append(_modele_contour(devant))
	for n: MeshInstance3D in noeuds:
		racine.add_child(n)
	for _i: int in range(IMAGES_VISIBLES):
		await racine.get_tree().process_frame
	for n: MeshInstance3D in noeuds:
		if is_instance_valid(n):
			n.queue_free()


static func _quad(avec_custom: bool) -> ArrayMesh:
	var arr: Array = []
	arr.resize(Mesh.ARRAY_MAX)
	arr[Mesh.ARRAY_VERTEX] = PackedVector3Array([Vector3(-1, 0, -1), Vector3(1, 0, -1), Vector3(1, 0, 1), Vector3(-1, 0, 1)])
	arr[Mesh.ARRAY_NORMAL] = PackedVector3Array([Vector3.UP, Vector3.UP, Vector3.UP, Vector3.UP])
	arr[Mesh.ARRAY_COLOR] = PackedColorArray([Color.WHITE, Color.WHITE, Color.WHITE, Color.WHITE])
	arr[Mesh.ARRAY_INDEX] = PackedInt32Array([0, 1, 2, 0, 2, 3])
	var fmt: int = 0
	if avec_custom:
		var cols: PackedFloat32Array = PackedFloat32Array()
		for _i: int in range(4):
			cols.append_array(PackedFloat32Array([0.0, 1.0, 0.0, 1.0]))
		arr[Mesh.ARRAY_CUSTOM0] = cols
		fmt = Mesh.ARRAY_CUSTOM_RGBA_FLOAT << Mesh.ARRAY_FORMAT_CUSTOM0_SHIFT
	var m: ArrayMesh = ArrayMesh.new()
	m.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr, [], {}, fmt)
	return m


static func _terrain(pos: Vector3) -> MeshInstance3D:
	var mi: MeshInstance3D = MeshInstance3D.new()
	mi.name = "PrechauffageTerrain"
	mi.mesh = _quad(false)
	var mat: ShaderMaterial = OutilsMesh.toon(Color.WHITE, false)
	mat.set_shader_parameter("couleur_sommet", true)
	mat.set_shader_parameter("sillons", true)
	mat.set_shader_parameter("sillons_par_alpha", true)
	mi.material_override = mat
	mi.position = pos
	mi.scale = Vector3.ONE * TAILLE_M
	return mi


static func _modele_contour(pos: Vector3) -> MeshInstance3D:
	var mi: MeshInstance3D = MeshInstance3D.new()
	mi.name = "PrechauffageContour"
	mi.mesh = _quad(true)
	mi.material_override = OutilsMesh.toon(Color.WHITE, true)
	mi.position = pos + Vector3(0.1, 0, 0)
	mi.scale = Vector3.ONE * TAILLE_M
	return mi
