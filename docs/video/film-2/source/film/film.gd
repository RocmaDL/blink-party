extends Node
## Chef d’orchestre : `-- --plan=p01` joue res://film/p01.gd ; `--images=<base>:t1,t2` enregistre des images et quitte ;
## sinon (avec --write-movie), quitte à la fin du plan et écrit dans la sortie le nombre d’images à couper au début.

var plan: PlanFilm
var _images: Array = []
var _base: String = ""
var _debut: int = -1
var _duree: float = -1.0
var _t0: int = 0
var _paupieres: Paupieres


func _ready() -> void:
	seed(20261231)
	var nom: String = "p01"
	for a: String in OS.get_cmdline_user_args():
		if a.begins_with("--plan="):
			nom = a.trim_prefix("--plan=")
		elif a.begins_with("--images="):
			var m: PackedStringArray = a.trim_prefix("--images=").split(":")
			_base = m[0]
			for x: String in m[1].split(","):
				_images.append(float(x))
		elif a.begins_with("--duree="):
			_duree = float(a.trim_prefix("--duree="))
	get_viewport().msaa_3d = Viewport.MSAA_4X
	RenderingServer.directional_shadow_atlas_set_size(4096, true)
	plan = (load("res://film/%s.gd" % nom) as GDScript).new() as PlanFilm
	add_child(plan)
	await plan.preparer()
	var c: CanvasLayer = CanvasLayer.new()
	c.layer = 90
	c.set_meta("film", true)
	add_child(c)
	_paupieres = Paupieres.new()
	c.add_child(_paupieres)
	plan.t = -plan.chauffe
	plan.pret = true
	_t0 = Time.get_ticks_msec()


func _process(dt: float) -> void:
	if plan == null or not plan.pret:
		return
	plan.t += dt
	if plan.t >= -0.0001 and _debut < 0:
		_debut = Engine.get_frames_drawn()
		print("FILM_DEBUT %d" % _debut)
	plan.image(plan.t, dt)
	_paupieres.ouverture = Paupieres.cycle(plan.t, _duree if _duree > 0.0 else plan.duree(), plan.ouvre, plan.ferme)
	if not _images.is_empty():
		if plan.t >= _images[0] - 0.0001:
			await RenderingServer.frame_post_draw
			if _images.is_empty():
				return
			var chemin: String = "%s-%05.2f.png" % [_base, _images[0]]
			_images.remove_at(0)
			get_viewport().get_texture().get_image().save_png(chemin)
			print("IMAGE ", chemin)
			if _images.is_empty():
				get_tree().quit()
		return
	if _base == "" and plan.t >= (_duree if _duree > 0.0 else plan.duree()):
		print("FILM_FIN %d images en %.1f s" % [Engine.get_frames_drawn() - _debut, (Time.get_ticks_msec() - _t0) / 1000.0])
		get_tree().quit()
