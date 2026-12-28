class_name BalayageCamera
extends Node
## Outil de contrôle (hors production) : pose la caméra de suivi sur chaque case d’une liste,
## comme le jeu le ferait pour un pion arrêté dessus, enregistre l’image et mesure la part de
## pixels « aplat opaque » (grande surface d’une seule teinte qui cacherait la vue).
## Option : `--balayage=<base>:P20,P21,N1c` (avec `--fixe`, sans `--actif`). Écrit `<base>-<case>.png`.
## À lancer sous xvfb (`outils/capturer.sh`), jamais avec --headless.

var plateau: Plateau


## `yaws` : si non vide, essaie aussi ces angles (degrés), comme pendant un changement de quartier
## où la caméra tourne en douceur ; sinon, seulement l’angle prévu pour la case.
func balayer(p: Plateau, base: String, ids: PackedStringArray, yaws: PackedFloat32Array = PackedFloat32Array()) -> void:
	plateau = p
	var cible: Node3D = Node3D.new()
	plateau.add_child(cible)
	await get_tree().create_timer(1.5).timeout
	for cid: String in ids:
		cible.position = plateau.donnees.position_case(cid)
		var angles: Array[float] = [plateau.yaw_pour_case(cid)]
		for y: float in yaws:
			angles.append(y)
		for a: float in angles:
			plateau.camera.regler_yaw(a)
			plateau.camera.suivre(cible)
			plateau.camera.snap()
			for _i: int in range(3):
				await get_tree().process_frame
			var img: Image = get_viewport().get_texture().get_image()
			var chemin: String = "%s-%s-%d.png" % [base, cid, int(a)]
			img.save_png(chemin)
			print("[balayage] %s yaw=%d vert_opaque=%.3f  %s" % [cid, int(a), part_aplat_vert(img), chemin])
	get_tree().quit()


## Part de l’image couverte par des pixels verts saturés (hors bandeau d’interface du bas).
static func part_aplat_vert(img: Image) -> float:
	var n: int = 0
	var total: int = 0
	var h: int = int(img.get_height() * 0.78)
	for y: int in range(0, h, 4):
		for x: int in range(0, img.get_width(), 4):
			var c: Color = img.get_pixel(x, y)
			total += 1
			if c.g > c.r + 0.18 and c.g > c.b + 0.10 and c.g > 0.45:
				n += 1
	return float(n) / maxf(total, 1)


## Surveille la marche réelle (option `--marche`) : toutes les 0,15 s, mesure la part d’aplat vert et
## enregistre l’image si elle dépasse `seuil`. Affiche le pire instant à la fin.
func surveiller(p: Plateau, base: String, secondes: float, seuil: float = 0.3) -> void:
	plateau = p
	var pire: float = 0.0
	var t: float = 0.0
	while t < secondes:
		await get_tree().create_timer(0.15).timeout
		t += 0.15
		var img: Image = get_viewport().get_texture().get_image()
		var part: float = part_aplat_vert(img)
		var pion: Pion = plateau.pions.get(plateau.actif_id) as Pion
		var ou: String = pion.case_id if pion != null else "-"
		if part > seuil:
			img.save_png("%s-%04d.png" % [base, int(t * 100)])
		pire = maxf(pire, part)
		print("[surveille] t=%.2f case=%s vert=%.3f yaw=%d dist=%.1f" % [t, ou, part, int(plateau.camera.yaw_courant_deg()), plateau.camera._distance_effective])
	print("[surveille] pire=%.3f" % pire)
	get_tree().quit()
