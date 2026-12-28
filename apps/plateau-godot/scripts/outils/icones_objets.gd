extends Node3D
## Outil (hors production) : photographie les objets de la Station en PNG transparents de 256 px, pour le téléphone.
##   xvfb-run -a godot --audio-driver Dummy --path apps/plateau-godot --rendering-driver opengl3 \
##     res://scenes/outils/IconesObjets.tscn -- --sortie=<dossier>
## À relancer quand un modèle `objet_*.glb` ou `paquet.glb` change.

const COTE: int = 256
const Lumiere = preload("res://scripts/outils/lumiere.gd")


func _ready() -> void:
	var sortie: String = ""
	for a: String in OS.get_cmdline_user_args():
		if a.begins_with("--sortie="):
			sortie = a.trim_prefix("--sortie=")
	if sortie == "":
		push_error("--sortie=<dossier> manquant")
		get_tree().quit(1)
		return
	DirAccess.make_dir_recursive_absolute(sortie)
	var vue: SubViewport = SubViewport.new()
	vue.size = Vector2i(COTE * 2, COTE * 2)    # rendu en double puis réduit : bords nets
	vue.transparent_bg = true
	vue.own_world_3d = true
	vue.msaa_3d = Viewport.MSAA_4X
	vue.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	add_child(vue)
	vue.add_child(Lumiere.soleil(false))
	var camera: Camera3D = Camera3D.new()
	camera.projection = Camera3D.PROJECTION_ORTHOGONAL
	vue.add_child(camera)
	var noms: Array = SceneStation.OBJETS.keys()
	noms.append("paquet")
	for nom: String in noms:
		var chemin: String = SceneStation.MODELE_PAQUET if nom == "paquet" else SceneStation.MODELE_OBJET % nom
		var modele: Node3D = OutilsMesh.modele(chemin, true, 7.0)
		vue.add_child(modele)
		var boite: AABB = OutilsMesh.boite_modele(chemin)
		var centre: Vector3 = boite.get_center()
		camera.size = maxf(maxf(boite.size.x, boite.size.y), boite.size.z * 0.6) * 1.16
		camera.position = centre + Vector3(0, 0.7, 5.0)
		camera.look_at(centre)
		for i: int in range(4):
			await get_tree().process_frame
		await RenderingServer.frame_post_draw
		var image: Image = vue.get_texture().get_image()
		image.resize(COTE, COTE, Image.INTERPOLATE_LANCZOS)
		image.save_png(sortie.path_join(nom + ".png"))
		modele.free()
	print("icônes : %d" % noms.size())
	get_tree().quit()
